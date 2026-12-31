'use strict';
/* The single-cycle datapath: results, machine code and control values printed in Lecture 9 and in chapters F1 to F3. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../src/datapath.js');
const { encodeMips } = require('../src/mips.js');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

test('results match the slides', () => {
  const r = k => D.spec(k).r;
  for (const [k, v, z] of [['add', 30, 0], ['sub', -10, 0], ['and', 0, 1], ['or', 30, 0], ['nor', -31, 0], ['addi', 30, 0], ['andi', 0, 1], ['ori', 30, 0]]) {
    assert.deepEqual(r(k).write, { reg: '$t0', value: v }, k); assert.equal(r(k).zero, z, k); assert.equal(r(k).nextPc, 1004, k);
  }
  assert.deepEqual(r('lw').write, { reg: '$t0', value: 50 });
  assert.deepEqual(r('sw').store, { address: 2008, value: 50 }); assert.equal(r('sw').write, undefined);
  assert.equal(r('beq').nextPc, 1016); assert.equal(r('beqno').nextPc, 1004); assert.equal(r('bne').nextPc, 1016); assert.equal(r('j').nextPc, 2000);
});

test('machine code matches the slides', () => {
  const want = { add: '0x012A4020', and: '0x012A4024', or: '0x012A4025', nor: '0x012A4027', sub: '0x012A4022', sw: '0xAE080008', lw: '0x8E080008', beq: '0x112A0003', addi: '0x21280014', andi: '0x31280014', ori: '0x35280014', j: '0x080001F4' };
  for (const k in want) assert.equal(D.hex(D.word(D.std[k][0])), want[k], k);
  assert.deepEqual(encodeMips('lw $t0, 8($s0)').fields.map(x => x.value), [35, 16, 8, 8]);
});

test('every spec uses wires, parts, labels and extras that exist, and explains every stage', () => {
  for (const k of D.STD.concat(D.CUSTOM)) {
    const s = D.spec(k);
    for (const w of s.on) assert.ok(D.WIRES[w], k + ' wire ' + w);
    for (const p of s.used) assert.ok(D.PARTS[p], k + ' part ' + p);
    for (const w in s.val) assert.ok(D.SPOT[w] && D.WIRES[w], k + ' label ' + w);
    for (const e of s.extra || []) assert.ok(D.EXTRA[e], k + ' extra ' + e);
    for (const [id] of D.STAGES) assert.ok(s.notes[id], k + ' note ' + id);
    for (const c of D.CONTROL) assert.ok(s.ctl[c] !== undefined, k + ' ' + c);
    for (const c of ['RegWrite', 'MemRead', 'MemWrite', 'Branch', 'Jump']) assert.notEqual(s.ctl[c], 'X', k + ' ' + c + ' must be 0 or 1');
    if (!s.ctl.RegWrite) assert.equal(s.ctl.RegDst + '' + s.ctl.MemtoReg, 'XX', k);
  }
});

test('the control table in F2 agrees with the model', () => {
  const rows = [...read('f02.html').matchAll(/<tr data-op="(\w+)">(.*?)<\/tr>/g)];
  assert.equal(rows.length, 8);
  for (const [, op, html] of rows) {
    const got = [...html.matchAll(/<td class="n">(\w)<\/td>/g)].map(m => m[1]), c = D.control(op);
    assert.deepEqual(got, ['RegDst', 'ALUSrc', 'MemtoReg', 'RegWrite', 'MemRead', 'MemWrite', 'Branch'].map(x => String(c[x])).concat(op === 'j' ? '1' : '0'), op);
  }
});

test('the arithmetic in the past finals and self-checks', () => {
  assert.equal((1004 - 444) / 4, 140); assert.equal((2040 - 2004) / 4, 9); assert.equal(255 >> 6, 3); assert.equal(1024 * 4, 4096);
  const max8 = (a, b) => (D.execute({ op: 'slt', rd: '$s0', rs: '$s1', rt: '$s2' }, { regs: { $s1: a, $s2: b } }).alu ? b : a) << 3;
  assert.equal(max8(3, 7), 56); assert.equal(max8(9, 7), 72);
  assert.equal(D.execute({ op: 'andi', rt: '$t0', rs: '$t1', imm: 0x8000 }, {}).ext, 32768);
  assert.equal(D.execute({ op: 'addi', rt: '$t0', rs: '$t1', imm: 0x8000 }, {}).ext, -32768);
  assert.equal(D.execute({ op: 'beq', rs: '$t1', rt: '$t2', imm: 10 }, { regs: { $t1: 5, $t2: 7 }, pc: 400 }).nextPc, 404);
});

test('every datapath player names a known instruction, and in-page links resolve', () => {
  const all = ['f00.html', 'f01.html', 'f02.html', 'f03.html', 'sim.html'].map(read).join('');
  for (const m of all.matchAll(/data-list="([^"]+)"/g)) for (const k of m[1].split(',')) assert.ok(D.spec(k).title, k);
  for (const m of all.matchAll(/href="#([^"]+)"/g)) assert.ok(all.includes('id="' + m[1] + '"'), m[1]);
});

/* stage times printed in Question 2 of each paper: IF, ID, RR, EXE, memory read, memory write, WB (0 where the paper has no such stage) */
const STAGE_NS = { 261: [100, 120, 0, 200, 180, 180, 150], 253: [100, 120, 120, 220, 160, 170, 190], 252: [120, 150, 150, 180, 190, 190, 170], 251: [120, 150, 0, 180, 190, 200, 170], 243: [120, 70, 150, 180, 190, 200, 170] };
test('the single-cycle time answers in F3 come from running the code', () => {
  const M = require('../src/mipsrun.js'), html = read('f03.html');
  const secs = [...html.matchAll(/<section class="topic" id="f03-(\d+)t"[\s\S]*?<\/section>/g)];
  assert.equal(secs.length, 5);
  for (const [sec, paper] of secs) {
    const tag = /<pre class="code"([^>]*)>([\s\S]*?)<\/pre>/.exec(sec), at = n => (new RegExp(' data-' + n + '="([^"]*)"').exec(tag[1]) || [])[1] || '';
    const mem = at('mem').split(/\s+/).filter(Boolean).map(p => 'mem[' + p.split('=')[0] + ']=' + p.split('=')[1]).join(' ');
    const res = M.run(M.assemble(tag[2], 1000), M.parseInit(at('init') + ' ' + mem));
    assert.equal(res.status, 'finished', paper);
    for (const pair of at('expect').split(' ')) { const [k, v] = pair.split('='), m = /^mem\[(\d+)\]$/.exec(k); assert.equal(m ? res.mem[m[1]] : res.regs[M.reg(k)], Number(v), paper + ' ' + k); }
    const [IF, ID, RR, EX, MR, MW, WB] = STAGE_NS[paper];
    const own = op => op === 'j' ? IF + ID : IF + ID + RR + EX + (op === 'lw' ? MR + WB : op === 'sw' ? MW : /^b/.test(op) ? 0 : WB);
    const clock = Math.max(own('lw'), own('sw')), n = res.trace.length, sum = res.trace.reduce((t, r) => t + own(r.text.trim().split(/\s+/)[0]), 0);
    assert.deepEqual([at('steps'), at('clock'), at('own')].map(Number), [n, clock, sum], paper);
    assert.ok(sec.includes('<b>' + (n * clock).toLocaleString('en-US') + ' ns</b>') && sec.includes('<b>' + sum.toLocaleString('en-US') + ' ns</b>'), paper);
  }
});

test('the 243 and 251 instructions: masks, shifts and format', () => {
  assert.equal(15 & 0x55555555, 5); assert.equal(2 ** 6, 64); assert.equal(1024 / 4, 256);
  let m = 0; for (let b = 0; b < 32; b += 2) m += 2 ** b; assert.equal(m, 0x55555555);
  assert.equal(D.spec('mask').ctl.RegDst, 0); assert.equal(D.spec('sum64').ctl.MemtoReg, 1); assert.equal(D.spec('twice').ctl.MemRead, 1); assert.equal(D.spec('aj').ctl.RegWrite, 0);
});
