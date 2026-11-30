'use strict';
/* A small MIPS interpreter for the instructions Tasmin Sanjida's slides use.
   assemble(text, base) -> { list, labels, byAddr }   run(program, init) -> { trace, regs, mem, status } */
(function (root) {
  const NAMES = 'zero at v0 v1 a0 a1 a2 a3 t0 t1 t2 t3 t4 t5 t6 t7 s0 s1 s2 s3 s4 s5 s6 s7 t8 t9 k0 k1 gp sp fp ra'.split(' ');

  function reg(token) {
    const t = String(token).trim().replace(/^\$/, '').toLowerCase();
    const i = NAMES.indexOf(t === 's8' ? 'fp' : t);
    if (i !== -1) return i;
    if (/^\d+$/.test(t) && +t < 32) return +t;
    throw new Error('Unknown register ' + token);
  }

  function num(token) {
    const t = String(token).trim().toLowerCase();
    const m = /^([+-]?)(0x[0-9a-f]+|\d+)$/.exec(t);
    if (!m) throw new Error('Not a number: ' + token);
    return (m[1] === '-' ? -1 : 1) * Number(m[2]);
  }

  const THREE = new Set(['add', 'sub', 'and', 'or', 'nor', 'slt']);
  const IMM = new Set(['addi', 'andi', 'ori', 'slti']);
  const SHIFT = new Set(['sll', 'srl']);
  const MEM = new Set(['lw', 'sw']);
  const BRANCH = new Set(['beq', 'bne']);
  const JUMP = new Set(['j', 'jal']);

  function assemble(text, base) {
    let addr = base || 0;
    const list = [], labels = {}, byAddr = {};
    String(text).split(/\r?\n/).forEach((raw, lineNo) => {
      let line = raw.replace(/(#|\/\/).*$/, '').trim();
      if (!line) return;
      const org = /^\.org\s+(\S+)$/i.exec(line);
      if (org) { addr = num(org[1]); return; }
      const lab = /^([A-Za-z_][\w]*)\s*:\s*(.*)$/.exec(line);
      if (lab) { labels[lab[1].toLowerCase()] = addr; line = lab[2].trim(); if (!line) return; }
      const m = /^([a-z]+)\s*(.*)$/i.exec(line);
      if (!m) throw new Error('Line ' + (lineNo + 1) + ': cannot read "' + raw.trim() + '"');
      const op = m[1].toLowerCase();
      const args = m[2] ? m[2].split(',').map(s => s.trim()) : [];
      const ins = { addr, op, args, src: line, lineNo };
      list.push(ins); byAddr[addr] = ins; addr += 4;
    });
    list.forEach(ins => {
      try { link(ins, labels); } catch (e) { throw new Error('Line ' + (ins.lineNo + 1) + ' (' + ins.src + '): ' + e.message); }
    });
    return { list, labels, byAddr };
  }

  function target(token, labels) {
    const key = token.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(labels, key)) return labels[key];
    return num(token);
  }

  function link(ins, labels) {
    const { op, args } = ins;
    const need = n => { if (args.length !== n || args.some(a => !a)) throw new Error(op + ' needs ' + n + ' operands'); };
    if (THREE.has(op)) { need(3); ins.rd = reg(args[0]); ins.rs = reg(args[1]); ins.rt = reg(args[2]); }
    else if (IMM.has(op)) { need(3); ins.rt = reg(args[0]); ins.rs = reg(args[1]); ins.imm = num(args[2]); }
    else if (SHIFT.has(op)) { need(3); ins.rd = reg(args[0]); ins.rt = reg(args[1]); ins.shamt = num(args[2]); }
    else if (MEM.has(op)) {
      need(2);
      const m = /^(.*)\(\s*(\$?\w+)\s*\)$/.exec(args[1]);
      if (!m) throw new Error('use offset($register), for example 20($s0)');
      ins.rt = reg(args[0]); ins.rs = reg(m[2]); ins.imm = m[1].trim() ? num(m[1]) : 0;
    }
    else if (BRANCH.has(op)) { need(3); ins.rs = reg(args[0]); ins.rt = reg(args[1]); ins.target = target(args[2], labels); }
    else if (JUMP.has(op)) { need(1); ins.target = target(args[0], labels); }
    else if (op === 'jr') { need(1); ins.rs = reg(args[0]); }
    else if (op === 'nop') { need(0); }
    else throw new Error('unsupported instruction ' + op);
  }

  const i32 = v => v | 0;

  function parseInit(str) {
    const regs = {}, mem = {};
    String(str || '').split(/[\s,]+/).filter(Boolean).forEach(pair => {
      const [k, v] = pair.split('=');
      const m = /^mem\[(.+)\]$/i.exec(k);
      if (m) mem[num(m[1])] = num(v); else regs[reg(k)] = num(v);
    });
    return { regs, mem };
  }

  function run(program, init, options) {
    const maxSteps = (options && options.maxSteps) || 5000;
    const regs = new Array(32).fill(0);
    const mem = {};
    let start = (init && init.entry != null) ? init.entry : (program.list[0] && program.list[0].addr);
    if (typeof start === 'string') {
      const key = start.toLowerCase();
      start = Object.prototype.hasOwnProperty.call(program.labels, key) ? program.labels[key] : num(start);
    }
    if (init) {
      Object.keys(init.regs || {}).forEach(k => { regs[+k] = i32(init.regs[k]); });
      Object.keys(init.mem || {}).forEach(k => { mem[+k] = i32(init.mem[k]); });
    }
    const initialRegs = regs.slice(), initialMem = Object.assign({}, mem);
    const trace = [];
    let pc = start, status = 'finished', steps = 0;
    while (true) {
      const ins = program.byAddr[pc];
      if (!ins) { status = 'finished'; break; }
      if (steps++ >= maxSteps) { status = 'step limit'; break; }
      const before = regs.slice();
      const rec = { pc, text: ins.src, line: ins.lineNo, note: '', memWrite: null, memRead: null };
      let next = pc + 4;
      try {
        switch (ins.op) {
          case 'add': regs[ins.rd] = i32(regs[ins.rs] + regs[ins.rt]); break;
          case 'sub': regs[ins.rd] = i32(regs[ins.rs] - regs[ins.rt]); break;
          case 'and': regs[ins.rd] = regs[ins.rs] & regs[ins.rt]; break;
          case 'or': regs[ins.rd] = regs[ins.rs] | regs[ins.rt]; break;
          case 'nor': regs[ins.rd] = ~(regs[ins.rs] | regs[ins.rt]); break;
          case 'slt': regs[ins.rd] = regs[ins.rs] < regs[ins.rt] ? 1 : 0; break;
          case 'slti': regs[ins.rt] = regs[ins.rs] < ins.imm ? 1 : 0; break;
          case 'addi': regs[ins.rt] = i32(regs[ins.rs] + ins.imm); break;
          case 'andi': regs[ins.rt] = regs[ins.rs] & (ins.imm & 0xffff); break;
          case 'ori': regs[ins.rt] = regs[ins.rs] | (ins.imm & 0xffff); break;
          case 'sll': regs[ins.rd] = i32(regs[ins.rt] << ins.shamt); break;
          case 'srl': regs[ins.rd] = i32(regs[ins.rt] >>> ins.shamt); break;
          case 'lw': {
            const a = i32(regs[ins.rs] + ins.imm);
            if (a % 4) throw new Error('lw address ' + a + ' is not a multiple of 4');
            regs[ins.rt] = mem[a] || 0; rec.memRead = a; break;
          }
          case 'sw': {
            const a = i32(regs[ins.rs] + ins.imm);
            if (a % 4) throw new Error('sw address ' + a + ' is not a multiple of 4');
            rec.memWrite = { addr: a, old: mem[a] || 0, value: regs[ins.rt] }; mem[a] = regs[ins.rt]; break;
          }
          case 'beq': if (regs[ins.rs] === regs[ins.rt]) next = ins.target; break;
          case 'bne': if (regs[ins.rs] !== regs[ins.rt]) next = ins.target; break;
          case 'j': next = ins.target; break;
          case 'jal': regs[31] = pc + 4; next = ins.target; break;
          case 'jr': next = regs[ins.rs]; break;
          case 'nop': break;
        }
      } catch (e) { rec.error = e.message; trace.push(rec); status = 'error: ' + e.message; break; }
      regs[0] = 0;
      rec.changes = [];
      for (let r = 1; r < 32; r++) if (regs[r] !== before[r]) rec.changes.push({ r, old: before[r], value: regs[r] });
      rec.regs = regs.slice();
      rec.mem = Object.assign({}, mem);
      rec.next = next;
      trace.push(rec);
      pc = next;
    }
    return { trace, regs, mem, status, initialRegs, initialMem, start };
  }

  function regName(i) { return '$' + NAMES[i]; }

  const api = { assemble, run, parseInit, regName, NAMES, reg, num };
  if (typeof module !== 'undefined') module.exports = api; else root.MipsRun = api;
})(typeof window !== 'undefined' ? window : globalThis);
