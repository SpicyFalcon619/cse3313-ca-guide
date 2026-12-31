'use strict';
/* The datapath simulator against the datapath model, the encoder and the guide's drawings, with many random numbers. */
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/sim.js');
const D = require('../src/datapath.js');
const { encodeMips, mipsR, mipsI, mipsJ } = require('../src/mips.js');
let seed = 3313; const rnd = (lo, hi) => { seed = (seed * 48271) % 2147483647; return lo + seed % (hi - lo + 1); };
const pick = l => l[rnd(0, l.length - 1)];

function random(op) {
  const s = S.defaults(op), u = S.uses(op), pool = ['$t0', '$t1', '$t2', '$s0', '$s1', '$s2', '$zero']; s.pc = rnd(0, 5000) * 4;
  for (const k of ['rd', 'rs', 'rt']) if (u.includes(k)) s[k] = pick(pool);
  for (const r of pool) s.regs[r] = r === '$zero' ? 0 : pick([rnd(-50, 50), rnd(-2147483648, 2147483647), 0]);
  s.shamt = rnd(0, 31); s.imm = ['andi', 'ori'].includes(op) ? rnd(0, 65535) : rnd(-32768, 32767); s.mem = rnd(-99, 99);
  if (op === 'lw' || op === 'sw') { s.rs = '$s0'; s.regs.$s0 = 40000 + 4 * rnd(0, 999); s.imm = 4 * rnd(-8000, 8000); if (s.rt === '$s0' && op === 'sw') s.rt = '$t0'; }
  if (op === 'jr') { s.rs = '$s1'; s.regs.$s1 = 4 * rnd(0, 9999); }
  s.label = u.includes('label') && op[0] === 'b' ? Math.max(0, s.pc + 4 * rnd(-200, 200)) : 4 * rnd(0, 99999);
  if (op[0] === 'b' && rnd(0, 1)) s.regs[s.rt] = s.regs[s.rs];  s.regs.$zero = 0;
  return s;
}
const text = s => { const m = S.build(s); return m.asm.replace('LABEL', String(s.label)); };

test('every instruction of the course tables is there, except the HI/LO ones that need other hardware', () => {
  assert.deepEqual(Object.keys(S.OPS).sort(), Object.keys({ ...mipsR, ...mipsI, ...mipsJ }).filter(k => !['mfhi', 'mflo', 'div'].includes(k)).sort());
});

test('machine code equals the encoder, 40 random cases for each instruction', () => {
  for (const op in S.OPS) for (let i = 0; i < 40; i++) { const s = random(op); assert.equal(S.problem(s), '', op); assert.equal(S.build(s).machine, encodeMips(text(s), s.pc).binary, text(s)); }
});

test('results, next PC, wires and control values equal the datapath model', () => {
  for (const op of ['add', 'sub', 'and', 'or', 'nor', 'slt', 'lw', 'sw', 'beq', 'bne', 'addi', 'andi', 'ori', 'j']) for (let i = 0; i < 40; i++) {
    const s = random(op), m = S.build(s), addr = op === 'lw' ? s.regs.$s0 + s.imm : 0;
    const ins = { op, rd: s.rd, rs: s.rs, rt: s.rt, imm: op[0] === 'b' ? (s.label - s.pc - 4) / 4 : s.imm, target: s.label };
    const r = D.execute(ins, { regs: s.regs, mem: { [addr]: s.mem }, pc: s.pc });
    assert.equal(m.nextPc, r.nextPc, text(s)); if (r.write) assert.deepEqual([m.dst, m.back], [r.write.reg, r.write.value], text(s)); else assert.equal(m.dst, null);
    if (r.store) assert.deepEqual([m.result, s.regs[s.rt] || 0], [r.store.address, r.store.value]);
    for (const c of D.CONTROL) if (!(c === 'ALUOp' && op === 'addi')) assert.equal(String(m.ctl[c]), String(r.ctl[c]), op + ' ' + c);
  }
  for (const op of D.STD.filter(k => S.OPS[k])) { const w = S.build(S.defaults(op)).steps.flatMap(x => x.w); assert.equal(new Set(w).size, w.length, op); assert.deepEqual(w.sort(), [...D.spec(op).on].filter(x => /^b/.test(op) || !['zero', 'and'].includes(x)).sort(), op); }
});

test('shifts, slti, jr and jal: values and control', () => {
  const run = (op, x) => { const s = S.defaults(op); Object.assign(s.regs, x.regs); delete x.regs; return S.build(Object.assign(s, x)); };
  assert.equal(run('sll', { regs: { $t1: 5 }, shamt: 3 }).back, 40); assert.equal(run('srl', { regs: { $t1: 40 }, shamt: 3 }).back, 5);
  assert.equal(run('srl', { regs: { $t1: -8 }, shamt: 1 }).back, 2147483644); assert.equal(run('sll', { regs: { $t1: 1 }, shamt: 31 }).back, -2147483648);
  assert.equal(run('slti', { regs: { $s0: -5 }, imm: -4 }).back, 1); assert.equal(run('slti', { regs: { $s0: 20 }, imm: 20 }).back, 0);
  assert.equal(run('jr', { regs: { $ra: 2000 } }).nextPc, 2000); const jal = run('jal', { label: 2000 }); assert.deepEqual([jal.dst, jal.back, jal.nextPc], ['$ra', 1004, 2000]);
  const ctl = (op, o) => { const c = S.build(S.defaults(op)).ctl; return D.CONTROL.map(k => c[k]).join(' '); };
  assert.equal(ctl('sll'), '1 0 0 0 10 0 X 1'); assert.equal(ctl('srl'), '1 0 0 0 10 0 X 1'); assert.equal(ctl('slt'), '1 0 0 0 10 0 0 1'); assert.equal(ctl('slti'), '0 0 0 0 11 0 1 1'); assert.equal(ctl('jr'), 'X 0 0 X 10 0 X 0'); assert.equal(ctl('jal'), '1 0 0 X X 0 X 1');
});

test('every step is explained and can be drawn', () => {
  for (const op in S.OPS) for (let i = 0; i < 10; i++) {
    const m = S.build(i ? random(op) : S.defaults(op));
    assert.deepEqual(Object.keys(m.reason).slice(0, 8).sort(), [...D.CONTROL].sort());
    for (const c of D.CONTROL) assert.notEqual(m.ctl[c], undefined, op + ' ' + c);
    for (const x of m.steps) {
      assert.ok(x.q && x.a && !/undefined|NaN|null/.test(x.q + x.a), op + ': ' + x.a);
      for (const w in x.v) assert.ok(D.SPOT[w] && D.WIRES[w] && x.w.includes(w), op + ' ' + w); for (const p of x.p || []) assert.ok(D.PARTS[p]); for (const e of x.x || []) assert.ok(D.EXTRA[e], e);
    }
  }
});

test('numbers that cannot work are refused with a reason', () => {
  const bad = (op, x) => S.problem(Object.assign(S.defaults(op), x));
  assert.match(bad('add', { pc: 1002 }), /multiple of 4/); assert.match(bad('sll', { shamt: 32 }), /0 to 31/); assert.match(bad('addi', { imm: 40000 }), /16 bits/); assert.match(bad('andi', { imm: -1 }), /65535/);
  assert.match(bad('lw', { imm: 3 }), /multiple of 4/); assert.match(bad('beq', { label: 1000000 }), /too far/); assert.match(bad('j', { label: 2001 }), /multiple of 4/); assert.match(bad('add', { pc: NaN }), /PC/);
});
