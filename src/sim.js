/* The datapath simulator: pick a type, an instruction, registers and numbers, and follow it from the row of 32 bits
   to the finished circuit. build() has no DOM code; tests/sim.test.js compares it with src/datapath.js and src/mips.js. */
(function (root) {
  'use strict';
  const D = root.Datapath || (typeof require === 'function' ? require('./datapath.js') : null);
  const REGS = '$zero $at $v0 $v1 $a0 $a1 $a2 $a3 $t0 $t1 $t2 $t3 $t4 $t5 $t6 $t7 $s0 $s1 $s2 $s3 $s4 $s5 $s6 $s7 $t8 $t9 $k0 $k1 $gp $sp $fp $ra'.split(' ');
  const OFFERED = REGS.filter(r => !/\$(at|k0|k1|gp|fp)/.test(r));
  const num = r => REGS.indexOf(r), minus = v => String(v).replace('-', '−');

  /* op: opcode or function code; alu: what the ALU does and its 4-bit code */
  const R3 = (funct, sign, word, code) => ({ type: 'R', funct, sign, word, code, args: 'rd rs rt' });
  const OPS = {
    add: R3(32, '+', 'add', '0010'), sub: R3(34, '−', 'subtract', '0110'), and: R3(36, 'and', 'and', '0000'), or: R3(37, 'or', 'or', '0001'), nor: R3(39, 'nor', 'nor', '1100'), slt: R3(42, '<', 'set on less than', '0111'),
    sll: { type: 'R', funct: 0, args: 'rd rt shamt' }, srl: { type: 'R', funct: 2, args: 'rd rt shamt' }, jr: { type: 'R', funct: 8, args: 'rs' },
    lw: { type: 'I', op: 35, args: 'rt imm(rs)', word: 'add', code: '0010', note: '00' }, sw: { type: 'I', op: 43, args: 'rt imm(rs)', word: 'add', code: '0010', note: '00' },
    beq: { type: 'I', op: 4, args: 'rs rt label', word: 'subtract', code: '0110', note: '01' }, bne: { type: 'I', op: 5, args: 'rs rt label', word: 'subtract', code: '0110', note: '01' },
    addi: { type: 'I', op: 8, args: 'rt rs imm', sign: '+', word: 'add', code: '0010', note: '00' }, slti: { type: 'I', op: 10, args: 'rt rs imm', sign: '<', word: 'set on less than', code: '0111', note: '11' },
    andi: { type: 'I', op: 12, args: 'rt rs imm', sign: 'and', word: 'and', code: '0000', note: 'AND' }, ori: { type: 'I', op: 13, args: 'rt rs imm', sign: 'or', word: 'or', code: '0001', note: 'OR' },
    j: { type: 'J', op: 2, args: 'label' }, jal: { type: 'J', op: 3, args: 'label' }
  };
  const TYPES = {
    R: ['R-type', 'It works only with registers', [['op', 6], ['rs', 5], ['rt', 5], ['rd', 5], ['shamt', 5], ['funct', 6]]],
    I: ['I-type', 'It has a constant, or a label it may branch to', [['op', 6], ['rs', 5], ['rt', 5], ['constant', 16]]],
    J: ['J-type', 'It has only a label to jump to', [['op', 6], ['address', 26]]]
  };
  const DEFAULTS = {
    '': { rd: '$t0', rs: '$s0', rt: '$s1', shamt: 3, imm: 20, label: 1016, pc: 1000, mem: 50, regs: { $s0: 10, $s1: 20, $t0: 0, $t1: 10, $t2: 10, $ra: 2000 } },
    sll: { rt: '$t1', regs: { $t1: 5 } }, srl: { rt: '$t1', regs: { $t1: 40 } }, jr: { rs: '$ra' },
    lw: { rt: '$t0', imm: 8, regs: { $s0: 2000 } }, sw: { rt: '$t0', imm: 8, regs: { $s0: 2000, $t0: 50 } },
    beq: { rs: '$t1', rt: '$t2' }, bne: { rs: '$t1', rt: '$t2', regs: { $t2: 20 } },
    addi: { rt: '$t0' }, slti: { rt: '$t0' }, andi: { rt: '$t0' }, ori: { rt: '$t0' }, j: { label: 2000 }, jal: { label: 2000 }
  };
  function defaults(op) { const a = DEFAULTS[''], b = DEFAULTS[op] || {}; return Object.assign({ op }, a, b, { regs: Object.assign({}, a.regs, b.regs) }); }
  const uses = op => OPS[op].args.split(/[ ()]+/).filter(Boolean);
  /* the registers whose old value matters */
  function sources(s) { const u = uses(s.op), dst = u[0], list = []; if (u.includes('rs')) list.push(s.rs); if (u.includes('rt') && (dst !== 'rt' || s.op === 'sw')) list.push(s.rt); return list.filter((r, i) => list.indexOf(r) === i); }

  /* say what is wrong with the numbers the user typed, or return '' */
  function problem(s) {
    const o = OPS[s.op], whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, val = r => r === '$zero' ? 0 : s.regs[r];
    if (!whole(s.pc, 0, 0x0FFFFFF0) || s.pc % 4) return 'The PC must be a multiple of 4, because every instruction is 4 bytes long.';
    for (const r of sources(s)) if (!whole(val(r), -2147483648, 2147483647)) return 'The value of ' + r + ' must be a whole number that fits in 32 bits.';
    if (uses(s.op).includes('shamt') && !whole(s.shamt, 0, 31)) return 'The shift amount has 5 bits, so it must be from 0 to 31.';
    if (uses(s.op).includes('imm')) {
      const logic = s.op === 'andi' || s.op === 'ori';
      if (!whole(s.imm, logic ? 0 : -32768, logic ? 65535 : 32767)) return logic ? 'The constant has 16 bits and is not negative here, so it must be from 0 to 65535.' : 'The constant has 16 bits, so it must be from −32768 to 32767.';
      if (s.op === 'lw' || s.op === 'sw') {
        const a = val(s.rs) + s.imm;
        if (a < 0 || a > 2147483644 || a % 4) return s.rs + ' + constant = ' + minus(a) + '. For ' + s.op + ' the address must be a multiple of 4 and not negative.';
        if (s.op === 'lw' && !whole(s.mem, -2147483648, 2147483647)) return 'The value in memory must be a whole number that fits in 32 bits.';
      }
    }
    if (uses(s.op).includes('label')) {
      if (!whole(s.label, 0, 0x0FFFFFFC) || s.label % 4) return 'LABEL must be a multiple of 4, because every instruction address is.';
      if (o.type === 'I' && !whole((s.label - s.pc - 4) / 4, -32768, 32767)) return 'LABEL is too far away. The offset has only 16 bits.';
    }
    if (s.op === 'jr' && (val(s.rs) < 0 || val(s.rs) % 4)) return 'The value in ' + s.rs + ' becomes the PC, so it must be a multiple of 4 and not negative.';
    return '';
  }

  const bin = (v, n) => { let t = ''; for (let i = n - 1; i >= 0; i--) t += Math.floor((v < 0 ? v + 2 ** n : v) / 2 ** i) % 2; return t; };

  function build(s) {
    const o = OPS[s.op], op = s.op, R = o.type === 'R', u = uses(op), val = r => r === '$zero' ? 0 : s.regs[r];
    const shift = op === 'sll' || op === 'srl', branch = op === 'beq' || op === 'bne', load = op === 'lw', stor = op === 'sw', logic = op === 'andi' || op === 'ori', mem = load || stor, calc = !!o.sign;
    const pc4 = s.pc + 4, a = u.includes('rs') ? val(s.rs) : 0, b = u.includes('rt') ? val(s.rt) : 0;
    const imm = branch ? (s.label - pc4) / 4 : u.includes('imm') ? s.imm : 0, second = R || branch ? b : imm;
    const table = { '0010': a + second, '0110': a - second, '0000': a & second, '0001': a | second, '1100': ~(a | second), '0111': a < second ? 1 : 0 };
    const result = shift ? (op === 'sll' ? b << s.shamt : (b >>> s.shamt) | 0) : o.code ? table[o.code] | 0 : undefined, zero = result === 0 ? 1 : 0;
    const taken = branch && (op === 'beq' ? zero === 1 : zero === 0);
    const dst = op === 'jal' ? '$ra' : stor || branch || op === 'j' || op === 'jr' ? null : R ? s.rd : s.rt;
    const back = op === 'jal' ? pc4 : load ? s.mem : dst ? result : undefined;
    const nextPc = taken || op === 'j' || op === 'jal' ? s.label : op === 'jr' ? a : pc4;
    const asm = op + ' ' + (calc && R ? s.rd + ', ' + s.rs + ', ' + s.rt : shift ? s.rd + ', ' + s.rt + ', ' + s.shamt : op === 'jr' ? s.rs : mem ? s.rt + ', ' + s.imm + '(' + s.rs + ')' : branch ? s.rs + ', ' + s.rt + ', LABEL' : calc ? s.rt + ', ' + s.rs + ', ' + s.imm : 'LABEL');
    const plusImm = s.imm < 0 ? ' − ' + -s.imm : ' + ' + s.imm;
    const eq = calc ? dst + ' = ' + (o.sign === '<' ? '1 if ' + s.rs + ' < ' + (R ? s.rt : minus(s.imm)) + ', else 0' : s.rs + (o.sign === '+' && !R ? plusImm : ' ' + o.sign + ' ' + (R ? s.rt : s.imm))) : shift ? s.rd + ' = ' + s.rt + (op === 'sll' ? ' × ' : ' ÷ ') + 2 ** s.shamt
      : op === 'jr' ? 'PC = ' + s.rs : load ? s.rt + ' = Memory[' + s.rs + plusImm + ']' : stor ? 'Memory[' + s.rs + plusImm + '] = ' + s.rt : branch ? 'if ' + s.rs + (op === 'beq' ? ' = ' : ' ≠ ') + s.rt + ', PC = LABEL' : op === 'jal' ? '$ra = PC + 4, and PC = LABEL' : 'PC = LABEL';

    /* ---- the row of 32 bits ---- */
    const field = { op: R ? 0 : o.op, rs: u.includes('rs') ? num(s.rs) : 0, rt: u.includes('rt') ? num(s.rt) : 0, rd: u.includes('rd') ? num(s.rd) : 0, shamt: shift ? s.shamt : 0, funct: o.funct, constant: imm, address: s.label / 4 };
    let hi = 31;
    const bits = TYPES[o.type][2].map(f => { const r = { name: f[0], size: f[1], hi, lo: hi - f[1] + 1, value: field[f[0]], binary: bin(field[f[0]], f[1]) }; hi = r.lo - 1; return r; });
    const machine = bits.map(f => f.binary).join('');
    const isNo = r => r + ' is register number ' + num(r);
    const WHY = {
      op: R ? 'Every R-type has op 0. The last piece, funct, will say which one it is.' : 'The table gives op ' + o.op + ' for ' + op + '.',
      rs: !u.includes('rs') ? (shift ? 'A shift reads only one register, and that one is in rt. So rs is not used, and it is 0.' : 'Not used, so 0.') : mem ? 'rs is the register in the bracket. ' + isNo(s.rs) + '.' : op === 'jr' ? 'rs is the register that holds the address. ' + isNo(s.rs) + '.' : 'rs is the first register we read. ' + isNo(s.rs) + '.',
      rt: !u.includes('rt') ? 'Not used, so 0.' : R ? (shift ? 'The register that is shifted is in rt, not in rs. ' : 'rt is the second register we read. ') + isNo(s.rt) + '.' : branch ? 'rt is the second register we compare. ' + isNo(s.rt) + '.' : stor ? 'rt is the register whose value we store. ' + isNo(s.rt) + '.' : 'There is no rd in an I-type. So the register we write goes into rt. ' + isNo(s.rt) + '.',
      rd: u.includes('rd') ? 'rd is the register we write. It is first in the code, but it comes third in the bits. ' + isNo(s.rd) + '.' : 'Nothing is written, so 0.',
      shamt: shift ? 'This is where a shift keeps its amount: ' + s.shamt + '.' : 'Only shifts use it, so 0.',
      funct: 'The table gives funct ' + o.funct + ' for ' + op + '.',
      constant: branch ? 'The offset: how many lines from the next line, ' + pc4 + ', to LABEL, ' + s.label + '. (' + s.label + ' − ' + pc4 + ') ÷ 4 = ' + minus(imm) + '.' + (imm < 0 ? ' It is negative because LABEL is above.' : '') : 'The constant typed in the code: ' + minus(imm) + '.' + (imm < 0 ? ' A negative number is stored in two’s complement.' : ''),
      address: 'Addresses are multiples of 4, so the two zeros at the end are not stored: ' + s.label + ' ÷ 4 = ' + s.label / 4 + '.'
    };
    const st = [], add = x => st.push(Object.assign({ w: [], c: {}, v: {} }, x));
    const reads = sources(s);
    add({ phase: 'bits', upto: 0, q: 'What does ' + op + ' do?', a: 'Write it as an equation: ' + eq + '. Left of the equals sign is written, right is read. So ' + (dst ? dst + ' is written' : stor ? 'memory is written and no register is' : 'no register is written, only the PC can change') + (reads.length ? ', and ' + reads.join(' and ') + (load ? ' and memory are' : reads.length > 1 ? ' are' : ' is') + ' read.' : ', and no register is read.') });
    add({ phase: 'bits', upto: 0, q: 'Which type is it, and how is the row cut?', a: TYPES[o.type][1] + ', so it is ' + TYPES[o.type][0] + '. The sizes are ' + bits.map(f => f.size).join(', ') + '. We start at 31 and cut from the left.' + (op === 'jr' ? ' jr looks like a jump, but it needs a register, and J-type has no room for one.' : '') });
    bits.forEach((f, i) => {
      const list = Array.from({ length: f.size }, (_, k) => f.hi - k), text = list.length > 8 ? list.slice(0, 3).join(', ') + ', … ' + list.slice(-3).join(', ') : list.join(', ');
      add({ phase: 'bits', upto: i + 1, q: f.name + ': ' + f.size + ' bits. Where does it start and stop?', a: 'Start at ' + f.hi + ' and count ' + f.size + ': ' + text + '. So ' + f.name + ' is ' + f.hi + '–' + f.lo + '. ' + WHY[f.name] + (f.size < 7 ? ' In ' + f.size + ' bits: ' + f.binary + '.' : '') });
    });
    add({ phase: 'bits', upto: bits.length, q: 'The row is full. What now?', a: 'We ended exactly at bit 0, so the pieces are right. The instruction is 0x' + parseInt(machine, 2).toString(16).toUpperCase().padStart(8, '0') + '. It is stored in instruction memory at address ' + s.pc + '. Now the circuit reads it.' });

    /* ---- the circuit ---- */
    const go = x => add(Object.assign({ phase: 'circuit', upto: bits.length }, x)), V = (t, k) => [minus(t), k];
    go({ q: 'Where does the circuit start?', a: 'At the PC. It holds ' + s.pc + ', the address of this instruction. It goes to Read address.', w: ['pcim'], v: { pcim: V(s.pc, 'a') }, p: ['PC', 'IM'] });
    if (op !== 'jr') go({ q: 'What is the address of the next line?', a: 'The small Add makes ' + s.pc + ' + 4 = ' + pc4 + '. The step is 4 because one instruction is 4 bytes.' + (op === 'jal' ? ' We need it twice: for the jump address, and to save it in $ra.' : ' It waits at the top.'), w: ['pcadd', 'four', 'pc4'], v: { pc4: V(pc4, 'a') }, p: ['ADD4'] });
    go({ q: 'What tells Control which instruction this is?', a: 'op, bits 31–26. It is ' + field.op + '. ' + (R ? 'That only says R-type.' : 'Now Control knows it is ' + op + '.'), w: ['instr', 'op'], v: { op: V(field.op, 'r') }, p: ['CTL'] });
    if (u.includes('rs')) go({ q: 'What goes to Read register 1?', a: 'rs, the number ' + field.rs + '. It opens box ' + field.rs + ', which is ' + s.rs + '. It is a box number, not the value.', w: ['rs'], v: { rs: V(field.rs, 'r') }, p: ['REG'] });
    if (u.includes('rt') && (R || branch || stor)) go({ q: 'What goes to Read register 2?', a: 'rt, the number ' + field.rt + ', because ' + s.rt + ' is on the right of the equation.' + (stor ? ' In lw this register was written. In sw it is read.' : '') + (shift ? ' For a shift, rs has nothing useful, so Read register 1 is not drawn.' : ''), w: ['rt'], v: { rt: V(field.rt, 'r') }, p: ['REG'] });
    if (dst && op !== 'jal') go(R ? { q: 'Which box will be written?', a: dst + ', box ' + num(dst) + '. Its number is in rd, which arrives at input 1 of the MUX. So RegDst is 1. With 0, the number in rt would be used instead.', w: ['rd', 'wreg'], c: { RegDst: 1 }, v: { rd: V(field.rd, 'r'), wreg: V(field.rd, 'r') }, p: ['M1', 'REG'] }
      : { q: 'Which box will be written?', a: dst + ', box ' + num(dst) + '. An I-type has no rd, so the number is in rt, at input 0 of the MUX. So RegDst is 0. With 1, bits 15–11 would be used, and they are part of the constant.', w: ['rt', 'rtmux', 'wreg'], c: { RegDst: 0 }, v: { rt: V(field.rt, 'r'), wreg: V(field.rt, 'r') }, p: ['M1'] });
    if (!dst) go({ q: 'Will any register be written?', a: 'No. Nothing on the left of the equation is a register. RegWrite is 0. Then it does not matter which box (RegDst) or what goes back (MemtoReg), so both are X.', c: { RegWrite: 0, RegDst: 'X', MemtoReg: 'X' } });

    if (op === 'jr') {
      go({ q: 'What comes out of the registers?', a: 'The value inside ' + s.rs + ': ' + a + '. This time the value is an address.', w: ['rd1'], v: { rd1: V(a, 'a') } });
      go({ q: 'Is there a wire from a register to the PC?', a: 'No. So we draw one, from Read data 1. The PC now has two possible sources, the old next address and this one. Two sources need a new MUX, and a MUX needs a new signal: JumpReg = 1. The name “Read data 1” at both ends means it is the same wire.', w: ['npcj'], x: ['jr'], n: { JumpReg: 1 }, v: { npcj: V(a, 'a') } });
    } else if (shift) {
      go({ q: 'What comes out of the registers?', a: 'The value inside ' + s.rt + ', which is ' + minus(b) + '. It is in rt, so it comes out at Read data 2.', w: ['rd2'], v: { rd2: V(b, 'v') } });
      go({ q: 'Can the ALU on this sheet shift by ' + s.shamt + '?', a: 'No, and no wire brings bits 10–6 anywhere. So we draw a new Shift ' + (op === 'sll' ? 'left' : 'right') + ' unit. It gets ' + minus(b) + ' and the shift amount ' + s.shamt + '. One shift to the ' + (op === 'sll' ? 'left doubles the number' : 'right halves the number') + ', so ' + s.shamt + ' shifts are ' + (op === 'sll' ? '× ' : '÷ ') + 2 ** s.shamt + '. Out comes ' + minus(result) + '.' + (op === 'srl' && b < 0 ? ' srl puts zeros in on the left, so a negative number becomes a large positive one.' : op === 'sll' && b * 2 ** s.shamt !== result ? ' Bits that leave on the left are lost.' : op === 'srl' && b % 2 ** s.shamt ? ' The remainder is lost.' : ''), x: [op], n: { ShiftWB: 1 }, t: [[1100, 474, minus(result), 'v']] });
      go({ q: 'Why the second new part, a MUX?', a: 'The way back to the registers already carries the ALU result, and add still needs it. Two sources, so a MUX. ShiftWB = 1 lets the shifted value through.', n: { ShiftWB: 1 } });
      go({ q: 'What about the ALU?', a: 'Nothing uses its result, so its second value does not matter: ALUSrc is X. ALUOp is still 10, because op is 0 and Control sends the same note for every R-type.', c: { ALUSrc: 'X', ALUOp: '10' } });
    } else if (o.type !== 'J') {
      go({ q: 'What comes out at Read data 1?', a: 'The value inside ' + s.rs + ': ' + minus(a) + '. It goes straight to the top input of the ALU.', w: ['rd1', 'rd1b'], v: { rd1: V(a, 'v') }, p: ['ALU'] });
      if (R || branch) go({ q: 'What is the second value for the ALU?', a: 'The value inside ' + s.rt + ': ' + minus(b) + '. It comes from a register, at input 0 of the MUX, so ALUSrc is 0.' + (branch ? ' The constant is not used here. It goes to another adder.' : ''), w: ['rd2', 'rd2b', 'b'], c: { ALUSrc: 0 }, v: { rd2: V(b, 'v'), b: V(b, 'v') }, p: ['M2'] });
      else {
        go({ q: 'The constant has 16 bits, the ALU needs 32. What fills the gap?', a: logic ? 'Zeros. andi and ori work on single bits, so the 16 new bits must be 0. The old Sign extend can only copy the left bit, so it is replaced by a part that can do both. The new signal ExtOp is 1 for zeros.' : 'Sign extend copies the leftmost bit 16 times, so the value stays ' + minus(imm) + '.' + (imm < 0 ? ' The left bit is 1, so ones are added.' : ' The left bit is 0, so zeros are added.'), w: ['imm', 'sx'], v: { imm: V(imm, 'v'), sx: V(imm, 'v') }, p: ['SX'], x: logic ? ['ext'] : [], n: logic ? { ExtOp: 1 } : {} });
        go({ q: 'What is the second value for the ALU?', a: 'The constant, ' + minus(imm) + '. It is at input 1 of the MUX, so ALUSrc is 1. With 0, the ALU would get a register value instead.', w: ['sxm', 'b'], c: { ALUSrc: 1 }, v: { b: V(imm, 'v') }, p: ['M2'] });
      }
      go({ q: 'Who tells the ALU what to do?', a: R ? 'Control sees only op 0, so it sends the note ALUOp = 10: look at funct. funct is ' + o.funct + ', so the ALU control sends ' + o.code + ', which means ' + o.word + '.'
        : 'An I-type has no funct, so Control must say it directly. ' + (o.note === '00' ? 'ALUOp = 00 means add.' : o.note === '01' ? 'ALUOp = 01 means subtract, because subtracting is how we compare.' : o.note === '11' ? 'The notes 00, 01 and 10 are taken, so we give the free one a meaning: ALUOp = 11 means set on less than.' : 'The three normal notes cannot say “' + o.word + '”, so the lecture simply writes the word ' + o.note + ' as ALUOp.') + ' The ALU control sends ' + o.code + '.', w: (R ? ['funct'] : []).concat('aluctl'), c: { ALUOp: R ? '10' : o.note }, v: Object.assign(R ? { funct: V(o.funct, 'r') } : {}, { aluctl: V(o.code, 'c') }), p: ['AC'] });
      const small = a >= 0 && second >= 0 && a < 256 && second < 256, n = small ? Math.max(4, a.toString(2).length, second.toString(2).length) : 0;
      const math = o.word === 'add' ? minus(a) + (second < 0 ? ' − ' + -second : ' + ' + second) + ' = ' + minus(result) : o.word === 'subtract' ? minus(a) + ' − ' + (second < 0 ? '(' + minus(second) + ')' : second) + ' = ' + minus(result) : o.word === 'set on less than' ? 'Is ' + minus(a) + ' < ' + minus(second) + '? ' + (result ? 'Yes, so the result is 1' : 'No, so the result is 0')
        : 'It works bit by bit. ' + (small ? minus(a) + ' is ' + bin(a, n) + ' and ' + second + ' is ' + bin(second, n) + '. ' : '') + minus(a) + ' ' + o.word + ' ' + minus(second) + ' = ' + minus(result);
      if (calc) go({ q: 'What does the ALU give, and is it the answer?', a: math + '. This is the answer. The equation has no memory in it, so it goes around the data memory. MemRead and MemWrite are 0.', w: ['alu2'], c: { MemRead: 0, MemWrite: 0 }, v: { alu2: V(result, 'v') } });
      if (mem) go({ q: 'What does the ALU give, and is it the answer?', a: math + '. No, this is only an address. It tells memory where to ' + (load ? 'look' : 'store') + '.', w: ['alu'], v: { alu: V(result, 'a') }, p: ['DM'] });
      if (load) go({ q: 'What does the data memory do?', a: 'We read it, so MemRead is 1. We do not change it, so MemWrite is 0. At address ' + result + ' it finds ' + minus(s.mem) + '.', w: ['mem'], c: { MemRead: 1, MemWrite: 0 }, v: { mem: V(s.mem, 'v') } });
      if (stor) go({ q: 'What is stored there?', a: 'The value inside ' + s.rt + ': ' + minus(b) + '. It comes out at Read data 2 and takes the lower road to Write data. It cannot use the ALU MUX, because that one is set to the constant. MemWrite is 1, MemRead is 0.', w: ['rd2', 'rd2mem'], c: { MemWrite: 1, MemRead: 0 }, v: { rd2: V(b, 'v'), rd2mem: V(b, 'v') } });
      if (branch) {
        go({ q: 'Are they equal? What does Zero say?', a: math + '. The result is ' + (zero ? '' : 'not ') + '0, so Zero is ' + zero + '. Zero = 1 means “yes, the result is zero”.', w: ['zero'], v: { zero: V('Zero = ' + zero, 'c') } });
        go({ q: 'How far away is LABEL, in bytes?', a: 'The offset is ' + minus(imm) + (Math.abs(imm) === 1 ? ' line' : ' lines') + '. Sign extend makes it 32 bits, and Shift left 2 multiplies by 4: ' + minus(imm * 4) + ' bytes.', w: ['imm', 'sx', 'sxsh', 'sh'], v: { imm: V(imm, 'v'), sx: V(imm, 'v'), sh: V(imm * 4, 'v') }, p: ['SX', 'SH2'] });
        go({ q: 'What is the address of LABEL?', a: 'The second adder makes ' + pc4 + (imm < 0 ? ' − ' + -imm * 4 : ' + ' + imm * 4) + ' = ' + s.label + '. It is a separate adder because the ALU is busy comparing.', w: ['pc4br', 'br'], v: { br: V(s.label, 'a') }, p: ['ADDB', 'M4'] });
        if (op === 'bne') go({ q: 'bne should jump when they are NOT equal. Can the AND gate use Zero?', a: 'No, Zero says the opposite of what we need. So we draw a NOT gate, which turns ' + zero + ' into ' + (1 - zero) + '. beq still needs the normal Zero, so a new MUX picks one. BranchNE = 1 picks the opposite.', x: ['bne'], n: { BranchNE: 1 } });
        go({ q: 'Jump or not?', a: 'The AND gate needs two 1s. Branch is 1, because this is a branch. ' + (op === 'bne' ? 'The opposite of Zero is ' + (1 - zero) : 'Zero is ' + zero) + '. So it gives ' + (taken ? 1 : 0) + ', and the branch is ' + (taken ? 'taken.' : 'not taken. ' + s.label + ' was worked out, but nobody uses it.'), w: ['and'], c: { Branch: 1, MemRead: 0, MemWrite: 0 }, v: { and: V(taken ? 1 : 0, 'c') }, p: ['AND'] });
      }
    } else {
      go({ q: 'How do 26 bits become an address?', a: 'Bits 25–0 hold ' + field.address + '. A second Shift left 2 at the top shifts it, which puts back the two zeros: ' + field.address + ' × 4 = ' + s.label + '.', w: ['j26'], v: { j26: V(field.address, 'r') }, p: ['JSH'] });
      go({ q: 'That is 28 bits. Where do the last 4 come from?', a: 'From the top 4 bits of PC + 4. They are 0000 here. Now the jump address has 32 bits: ' + s.label + '.', w: ['jtop', 'jaddr'], v: { jtop: V('0000', 'r'), jaddr: V(s.label, 'a') } });
      if (op === 'jal') {
        go({ q: 'jal also saves the way back. Which box is written?', a: '$ra, box 31. But the number 31 is nowhere in the bits. So we draw a small MUX that can put 31 in the place of rd, with the new signal Link = 1. RegDst is 1, so this input goes through.', w: ['wreg'], c: { RegDst: 1 }, x: ['link'], n: { Link: 1 }, v: { wreg: V(31, 'r') }, p: ['REG', 'M1'] });
        go({ q: 'What is written into $ra?', a: 'PC + 4 = ' + pc4 + ', the line after the jal, so the function can come back. It is not on the normal way back, so a second new MUX puts it there, also with Link = 1. The old MUX before it does not matter: MemtoReg is X. RegWrite is 1.', w: [], c: { RegWrite: 1, MemtoReg: 'X' }, x: ['link2'], n: { Link: 1 }, t: [[720, 516, pc4 + ' goes into $ra', 'a']] });
      }
      go({ q: 'What about the ALU and the data memory?', a: 'Nobody uses them. So ALUSrc and ALUOp are X. MemRead, MemWrite and Branch are permissions, so they must be a clear 0.', c: { ALUSrc: 'X', ALUOp: 'X', MemRead: 0, MemWrite: 0, Branch: 0 } });
    }
    if (dst && op !== 'jal') go({ q: 'How does ' + minus(back) + ' get into ' + dst + '?', a: (load ? 'The memory value is at input 1 of the last MUX, on top, so MemtoReg is 1. ' : 'The ' + (shift ? 'shifted value' : 'ALU result') + ' is at input 0 of the last MUX, at the bottom, so MemtoReg is 0. ') + 'Then the long way back to Write data. RegWrite is 1, which is the permission to write.' + (dst === '$zero' ? ' But $zero always stays 0, so this write changes nothing.' : ''), w: ['wb'], c: { MemtoReg: load ? 1 : 0, RegWrite: 1 }, v: { wb: V(minus(back) + ' goes into ' + dst, 'v') }, p: ['M3'] });
    const rest = {}; if (shift || op === 'jr') { rest.MemRead = 0; rest.MemWrite = 0; }
    if (op === 'jr') go({ q: 'What about the ALU, the memory and Branch?', a: 'Nothing uses the ALU, so ALUSrc is X. ALUOp is still 10, because op is 0. MemRead, MemWrite and Branch are permissions: 0.', c: Object.assign({ ALUSrc: 'X', ALUOp: '10', Branch: 0 }, rest) });
    else if (o.type === 'J') go({ q: 'Where does the PC go now?', a: 'The last MUX takes the jump address, so Jump is 1. The PC becomes ' + s.label + '.', w: ['npcj'], c: { Jump: 1 }, v: { npcj: V(s.label, 'a') }, p: ['MJ'] });
    else go({ q: 'Where does the PC go now?', a: branch ? 'The top MUX takes input ' + (taken ? '1' : '0') + '. The PC becomes ' + nextPc + (taken ? ', which is LABEL.' : ', the next line.') : 'This is not a branch, so Branch is 0 and the top MUX takes input 0. The PC becomes ' + pc4 + ', the next line.' + (shift ? ' Data memory is not used: MemRead and MemWrite are 0.' : ''), w: ['npc'], c: branch ? {} : Object.assign({ Branch: 0 }, rest), v: { npc: V(nextPc, 'a') }, p: ['M4'] });

    /* ---- the end ---- */
    const ctl = {}, news = {}; st.forEach(x => { Object.assign(ctl, x.c); Object.assign(news, x.n); });
    const changed = [dst && dst !== '$zero' ? dst + ' is now ' + minus(back) : '', stor ? 'Memory[' + result + '] is now ' + minus(b) : '', 'the PC is now ' + nextPc].filter(Boolean).join(', and ');
    add({ phase: 'end', upto: bits.length, q: 'What changed?', a: changed.charAt(0).toUpperCase() + changed.slice(1) + '. Everything else is as before.' + (Object.keys(news).length ? ' New signals on your sheet: ' + Object.keys(news).map(k => k + ' = 1').join(', ') + ' (0 for every old instruction).' : '') + (Object.keys(news).length && op !== 'jal' ? '' : op === 'slti' ? ' No new wires were needed, only the new meaning of ALUOp 11.' : o.type === 'J' ? ' The second Shift left 2, the Jump MUX and the signal Jump are not on every sheet. If yours does not have them, draw them too.' : ' No new hardware was needed.') });
    const reason = {
      RegWrite: dst ? dst + ' is on the left of the equation, so a register is written.' : 'No register is on the left of the equation.',
      RegDst: !dst ? 'No register is written, so it does not matter which one.' : op === 'jal' ? 'The input for rd is used, where the new MUX puts 31.' : R ? 'The register we write is in rd.' : 'There is no rd. The register we write is in rt.',
      MemtoReg: !dst ? 'Nothing goes back to the registers.' : op === 'jal' ? 'PC + 4 joins after this MUX, so its choice does not matter.' : load ? 'The memory value goes back.' : 'The ' + (shift ? 'shifted value uses the place of the ALU result.' : 'ALU result goes back.'),
      MemRead: load ? 'Memory is on the right of the equation.' : 'Data memory is not read.', MemWrite: stor ? 'Memory is on the left of the equation.' : 'Data memory is not written.',
      Branch: branch ? 'It is a branch.' : 'It is not a branch.',
      ALUSrc: !o.code ? 'The ALU result is not used.' : R || branch ? 'The second value comes from a register.' : 'The second value is the constant.',
      ALUOp: o.type === 'J' ? 'The ALU is not used.' : R ? 'It is an R-type: look at funct.' : o.note === '00' ? 'Just add.' : o.note === '01' ? 'Subtract, to compare.' : 'Control says it directly: ' + o.word + '.'
    };
    const jump = o.type === 'J' ? 1 : op === 'jr' ? 3 : 0;
    if (jump === 1) reason.Jump = 'It always jumps.';
    return { s, asm, eq, type: o.type, bits, machine, steps: st, ctl, news, reason, jump, dst, back, result, nextPc, taken, changed };
  }

  const api = { OPS, TYPES, REGS, defaults, uses, sources, problem, build };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ================= the page ================= */
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const PHASE = { bits: 'The 32 bits', circuit: 'The circuit', end: 'The end' };
  let cue = null;
  function sim(el) {
    const mine = {}; let op = 'add', s = defaults(op), m = build(s), i = 0, quiz = false, open = true;
    el.innerHTML = '<header>Datapath simulator</header><div><div class="simtop"><fieldset><legend>1. Type</legend><div class="dppick simtype">' + Object.keys(TYPES).map(t => '<button type="button" class="plain" data-type="' + t + '">' + TYPES[t][0] + '</button>').join('') + '</div></fieldset><fieldset><legend>2. Instruction</legend><div class="dppick simop"></div></fieldset></div>' +
      '<fieldset class="simform"><legend>3. Your registers and numbers</legend><div class="simfields"></div></fieldset><p class="simerr" role="alert"></p>' +
      '<div class="simrun"><p class="dpgiven"></p><div class="simphase" role="group" aria-label="Go to a part">' + Object.keys(PHASE).map(p => '<button type="button" data-p="' + p + '">' + PHASE[p] + '</button>').join('') + '</div>' +
      '<div class="l9scroll" tabindex="0" aria-label="The 32 bits, scrolls sideways on a small screen"><div class="l9row"></div><div class="l9names"></div></div>' +
      '<div class="l9ask" aria-live="polite"></div><div class="dpnav"><button type="button" class="btn" data-m="-1">Back</button><span class="l9count"></span><button type="button" class="btn pri" data-m="1">Next step</button></div>' +
      '<div class="simcircuit"><div class="dpwrap" tabindex="0" aria-label="Datapath diagram, scrolls sideways on a small screen"></div><p class="l9legend"><span class="kr">register number</span><span class="kv">value</span><span class="ka">address</span><span class="kc">control</span><span class="kn">new hardware</span></p><h4>Control values so far</h4><div class="sigs"></div></div><div class="simend"></div></div></div>';
    const q = x => el.querySelector(x), all = x => [...el.querySelectorAll(x)];
    const NAMES = { rd: 'rd, written', rs: 'rs, read', rt: 'rt', shamt: 'Shift amount', imm: 'Constant', label: 'Address of LABEL', pc: 'PC (address of this line)' };
    function form() {
      const u = uses(op), role = { rd: 'Register to write', rs: op === 'lw' || op === 'sw' ? 'Register in the bracket' : 'First register to read', rt: ['lw', 'addi', 'slti', 'andi', 'ori'].includes(op) ? 'Register to write' : op === 'sw' ? 'Register to store' : op === 'sll' || op === 'srl' ? 'Register to shift' : 'Second register to read' };
      if (op === 'jr') role.rs = 'Register with the address';
      const box = (k, label, v) => '<label>' + label + '<input type="number" inputmode="numeric" data-f="' + k + '" value="' + v + '"></label>';
      q('.simfields').innerHTML = u.filter(k => role[k]).map(k => '<label>' + role[k] + '<select data-f="' + k + '">' + OFFERED.map(r => '<option' + (r === s[k] ? ' selected' : '') + '>' + r + '</option>').join('') + '</select></label>').join('') +
        u.filter(k => !role[k]).map(k => box(k, NAMES[k], s[k])).join('') + sources(s).filter(r => r !== '$zero').map(r => box('val:' + r, 'Value in ' + r, s.regs[r] === undefined ? (s.regs[r] = 0) : s.regs[r])).join('') +
        (op === 'lw' ? box('mem', 'Value in memory there', s.mem) : '') + box('pc', NAMES.pc, s.pc) + '<div class="simact"><button type="button" class="btn" data-act="random">Other numbers</button><button type="button" class="btn" data-act="reset">Reset</button></div>';
      q('.simop').innerHTML = Object.keys(OPS).filter(k => OPS[k].type === OPS[op].type).map(k => '<button type="button" data-op="' + k + '" aria-pressed="' + (k === op) + '">' + k + '</button>').join('');
      all('[data-type]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === OPS[op].type)));
    }
    function paint() {
      const bad = problem(s); q('.simerr').textContent = bad; q('.simrun').hidden = !!bad; if (bad) return;
      const step = m.steps[i], shown = m.steps.slice(0, i + (open ? 1 : 0)), now = open ? step : { w: [], c: {} }, last = i === m.steps.length - 1;
      const on = new Set(), used = new Set(), ctl = {}, news = {}, val = {}, kind = {}, extra = [], tags = [];
      shown.forEach(x => { x.w.forEach(w => on.add(w)); (x.p || []).forEach(p => used.add(p)); Object.assign(ctl, x.c); Object.assign(news, x.n); Object.keys(x.c).forEach(c => { if (x.c[c] !== 'X') on.add(c); }); Object.keys(x.v).forEach(w => { val[w] = x.v[w][0]; kind[w] = x.v[w][1]; }); extra.push(...(x.x || [])); (x.t || []).forEach(t => tags.push(t.concat(x === step))); });
      const cur = new Set(now.w.concat(Object.keys(now.c).filter(c => now.c[c] !== 'X'))), upto = shown.length ? shown[shown.length - 1].upto : 0, fresh = step.phase === 'bits' && open && i > 1 && upto && step.upto !== m.steps[i - 1].upto ? upto - 1 : -1;
      q('.dpgiven').innerHTML = '<code>' + esc(m.asm) + '</code> <span>means <b>' + esc(m.eq) + '</b>' + (OPS[op].args.includes('label') ? ', LABEL is at ' + s.label : '') + '</span>';
      let h = ''; for (let b = 31; b >= 0; b--) { const p = m.bits.findIndex(x => b <= x.hi && b >= x.lo), done = p < upto; h += '<div class="' + (done ? 'p' + p + (p === fresh ? ' cur' : '') : '') + '" style="--d:' + (p === fresh ? (m.bits[p].hi - b) * (m.bits[p].size > 10 ? 35 : 110) : 0) + 'ms"><small>' + b + '</small><b>' + (done ? m.machine[31 - b] : '') + '</b></div>'; }
      q('.l9row').innerHTML = h;
      q('.l9names').innerHTML = m.bits.map((x, p) => '<div class="' + (p < upto ? 'p' + p : 'wait') + '" style="grid-column:span ' + x.size + '">' + (p < upto ? '<b>' + x.name + '</b><span>' + x.hi + '–' + x.lo + '</span><span>' + minus(x.value) + '</span>' : '') + '</div>').join('');
      q('.l9ask').innerHTML = '<p class="l9q">' + esc(step.q) + '</p>' + (open ? '<p>' + esc(step.a) + '</p>' : '<p><button type="button" class="btn" data-show>Show the answer</button></p>') + '<label class="l9quiz"><input type="checkbox"' + (quiz ? ' checked' : '') + '> Ask me first, then show the answer</label>';
      q('.l9count').textContent = (i + 1) + ' / ' + m.steps.length;
      all('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === step.phase)));
      q('[data-m="-1"]').disabled = i === 0; q('[data-m="1"]').disabled = last && open;
      const circuit = step.phase !== 'bits'; q('.simcircuit').hidden = !circuit;
      if (circuit) {
        const left = q('.simcircuit .dpwrap').scrollLeft;
        q('.simcircuit .dpwrap').innerHTML = D.draw({ ctl, jump: m.jump, trace: { on, cur }, used, val, kind, extra, tags, seen: () => true, label: m.asm + ', step ' + (i + 1) });
        q('.simcircuit .dpwrap').scrollLeft = left; root.Lesson9.follow(q('.simcircuit .dpwrap'));
        q('.sigs').innerHTML = D.CONTROL.concat(m.jump === 1 ? ['Jump'] : []).map(c => '<div class="' + (ctl[c] === undefined ? 'wait' : ctl[c] === 'X' ? 'x' : ctl[c] !== 0 && ctl[c] !== '00' ? 'one' : '') + (now.c[c] !== undefined ? ' new' : '') + '"><small>' + c + '</small><b>' + (ctl[c] === undefined ? '?' : ctl[c]) + '</b></div>').join('') + Object.keys(news).map(c => '<div class="n"><small>' + c + '</small><b>' + news[c] + '</b></div>').join('');
      }
      q('.simend').innerHTML = step.phase === 'end' && open ? '<h4>Every control value, and why</h4><table class="t"><thead><tr><th>Signal</th><th>Value</th><th>Why</th></tr></thead><tbody>' + Object.keys(m.reason).map(c => '<tr><td><b>' + c + '</b></td><td class="n">' + m.ctl[c] + '</td><td>' + esc(m.reason[c]) + '</td></tr>').join('') + Object.keys(m.news).map(c => '<tr><td><b>' + c + '</b></td><td class="n">1</td><td>New signal. It picks the way that was added for ' + op + '.</td></tr>').join('') + '</tbody></table>' : '';
    }
    function rebuild(keep) { if (!problem(s)) { const p = i; m = build(s); i = keep ? Math.min(p, m.steps.length - 1) : 0; } if (!keep) open = !quiz; paint(); }
    function choose(k) { mine[op] = s; op = k; s = mine[k] || defaults(k); form(); rebuild(false); }
    function random() {
      const pickOne = l => l[Math.floor(Math.random() * l.length)], n = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1)), pool = OFFERED.filter(r => /^\$[ts]\d/.test(r)), u = uses(op);
      s = defaults(op); s.pc = n(100, 900) * 4;
      ['rd', 'rs', 'rt'].forEach(k => { if (u.includes(k) && op !== 'jr') { const r = pickOne(pool.filter(x => ![s.rd, s.rs, s.rt].includes(x))); s[k] = r; s.regs[r] = n(1, 60); } });
      if (u.includes('shamt')) s.shamt = n(1, 4); if (op === 'srl') s.regs[s.rt] = n(1, 9) * 2 ** s.shamt;
      if (u.includes('imm')) s.imm = n(1, 60);
      if (op === 'lw' || op === 'sw') { s.imm = n(0, 12) * 4; s.regs[s.rs] = n(500, 900) * 4; s.mem = n(1, 99); }
      if (op === 'jr') s.regs[s.rs] = n(500, 900) * 4;
      if (u.includes('label')) s.label = OPS[op].type === 'J' ? n(1000, 2000) * 4 : s.pc + 4 * (n(2, 12) * (Math.random() < .25 ? -1 : 1));
      if ((op === 'beq' || op === 'bne') && Math.random() < .5) s.regs[s.rt] = s.regs[s.rs];
      form(); rebuild(false);
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const x = b.dataset;
      if (x.type) { choose(Object.keys(OPS).find(k => OPS[k].type === x.type)); q('[data-type="' + x.type + '"]').focus(); return; }
      if (x.op) { choose(x.op); q('[data-op="' + x.op + '"]').focus(); return; }
      if (x.act === 'random') { random(); q('[data-act="random"]').focus(); return; }
      if (x.act === 'reset') { s = defaults(op); form(); rebuild(false); q('[data-act="reset"]').focus(); return; }
      if (x.p) { i = m.steps.findIndex(t => t.phase === x.p); open = !quiz; }
      else if ('show' in x) open = true;
      else if (x.m === '1') { if (!open) open = true; else { i++; open = !quiz; } }
      else if (x.m) { i--; open = true; }
      paint(); if ('show' in x) q('[data-m="1"]').focus({ preventScroll: true });
    });
    el.addEventListener('input', e => {
      const f = e.target.dataset.f; if (!f || e.target.tagName !== 'INPUT') return;
      const v = e.target.value.trim() === '' ? NaN : Number(e.target.value);
      if (f.indexOf('val:') === 0) s.regs[f.slice(4)] = v; else s[f] = v;
      rebuild(true);
    });
    el.addEventListener('change', e => {
      if (e.target.type === 'checkbox') { quiz = e.target.checked; open = !quiz; paint(); q('.l9quiz input').focus({ preventScroll: true }); return; }
      if (e.target.tagName === 'SELECT') { const f = e.target.dataset.f; s[f] = e.target.value; form(); rebuild(true); q('[data-f="' + f + '"]').focus(); }
    });
    cue = k => { if (OPS[k]) choose(k); };
    form(); paint();
  }
  api.widget = sim; api.cue = k => { if (cue) cue(k); };
  root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
