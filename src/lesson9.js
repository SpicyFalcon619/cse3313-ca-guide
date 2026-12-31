/* Chapter F0, "From zero": the video player that can stop after every step, and the small tools beside each video.
   The data at the top (TRACE, FORMATS, CONTROL_Q, BOXES) is checked against src/datapath.js in tests/lesson9.test.js. */
(function (root) {
  'use strict';
  const D = root.Datapath || (typeof require === 'function' ? require('./datapath.js') : null);
  const VIDEOS = root.LESSON9 || (typeof require === 'function' ? require('./lesson9data.js') : null);

  /* ================= 1. drawing an instruction one wire at a time =================
     q: the question to ask, a: the answer, w: wires drawn now, c: control values written now,
     v: numbers on those wires as [text, kind]; kinds: r register number, v value, a address, c control. */
  const fetch = (op, name) => [
    { q: 'Where does every instruction start?', a: 'At the PC. It holds 1000, the address of this instruction. Draw the short wire from the PC to Read address. People forget it because it is so short.', w: ['pcim'], v: { pcim: ['1000', 'a'] }, p: ['PC', 'IM'] },
    { q: 'What is the address of the next line?', a: 'The PC also goes up to the small Add, together with 4. Out comes 1004. It waits at the top until the very end.', w: ['pcadd', 'four', 'pc4'], v: { pc4: ['1004', 'a'] }, p: ['ADD4'] },
    { q: 'What does Control need to know?', a: 'Only op, bits 31–26. It carries ' + op + ', so Control knows this is ' + name + '.', w: ['instr', 'op'], v: { op: [String(op), 'r'] }, p: ['CTL'] }
  ];
  const next = { q: 'Where does the PC go now?', a: 'To the next line. The top MUX takes its input 0, and 1004 goes up, all the way left, and down into the PC. This is not a branch, so Branch is 0.', w: ['npc'], c: { Branch: 0 }, v: { npc: ['1004', 'a'] }, p: ['M4'] };
  const TRACE = {
    add: {
      eq: '$t0 = $s0 + $s1', given: '$s0 holds 10, $s1 holds 20', bits: [['op', 0, 6], ['rs', 16, 5], ['rt', 17, 5], ['rd', 8, 5], ['shamt', 0, 5], ['funct', 32, 6]],
      steps: fetch(0, 'an R-type').concat([
        { q: 'Which register is read first?', a: '$s0. It is box 16, and that number is in rs, bits 25–21. It goes to Read register 1.', w: ['rs'], v: { rs: ['16', 'r'] }, p: ['REG'] },
        { q: 'Is a second register read?', a: 'Yes, $s1. It is box 17, in rt, bits 20–16. It goes to Read register 2. These are box numbers, not 10 and 20. Not yet.', w: ['rt'], v: { rt: ['17', 'r'] } },
        { q: 'Which box will be written?', a: '$t0, because it is on the left of the equation. Its number, 8, is in rd, bits 15–11. That wire arrives at input 1 of the MUX, so RegDst is 1.', w: ['rd', 'wreg'], c: { RegDst: 1 }, v: { rd: ['8', 'r'], wreg: ['8', 'r'] }, p: ['M1'] },
        { q: 'What comes out at Read data 1?', a: 'What is inside box 16: the value 10. Draw it to the top input of the ALU.', w: ['rd1', 'rd1b'], v: { rd1: ['10', 'v'] }, p: ['ALU'] },
        { q: 'What is the second value for the ALU?', a: 'The value of $s1, which is 20. It comes from a register, so it uses input 0 of the MUX. ALUSrc is 0.', w: ['rd2', 'rd2b', 'b'], c: { ALUSrc: 0 }, v: { rd2: ['20', 'v'], b: ['20', 'v'] }, p: ['M2'] },
        { q: 'Who tells the ALU to add?', a: 'funct, bits 5–0. It is 32, and 32 means add. Write the word: ALUOp is ADD, and the wire from the ALU control to the ALU is ADD too.', w: ['funct', 'aluctl'], c: { ALUOp: 'ADD' }, v: { funct: ['32', 'r'], aluctl: ['ADD', 'c'] }, p: ['AC'] },
        { q: 'Does the answer go through data memory?', a: 'No. The equation has no memory in it. So 30 goes around the memory, to input 0 of the last MUX. MemtoReg is 0. MemRead and MemWrite are 0 too.', w: ['alu2'], c: { MemtoReg: 0, MemRead: 0, MemWrite: 0 }, v: { alu2: ['30', 'v'] }, p: ['M3'] },
        { q: 'How does 30 get into $t0?', a: 'Along the long wire: down, all the way left, and up into Write data. Writing needs permission, so RegWrite is 1. Now $t0 is 30.', w: ['wb'], c: { RegWrite: 1 }, v: { wb: ['30 goes into $t0', 'v'] } },
        next])
    },
    lw: {
      eq: '$t0 = Memory[$s0 + 8]', given: '$s0 holds 2000, and Memory[2008] is 50', bits: [['op', 35, 6], ['rs', 16, 5], ['rt', 8, 5], ['constant', 8, 16]],
      steps: fetch(35, 'lw').concat([
        { q: 'Which registers are read?', a: 'Only $s0, the one on the right of the equation. It is box 16, in rs. It goes to Read register 1. Nothing is drawn to Read register 2.', w: ['rs'], v: { rs: ['16', 'r'] }, p: ['REG'] },
        { q: 'Which box will be written?', a: '$t0, box 8. But lw has no rd, because the constant took that place. The 8 is in rt, so follow the branch of the rt wire down to input 0 of the MUX. RegDst is 0.', w: ['rt', 'rtmux', 'wreg'], c: { RegDst: 0 }, v: { rt: ['8', 'r'], wreg: ['8', 'r'] }, p: ['M1'] },
        { q: 'What comes out at Read data 1?', a: 'What is inside box 16: 2000. It goes to the top input of the ALU.', w: ['rd1', 'rd1b'], v: { rd1: ['2000', 'v'] }, p: ['ALU'] },
        { q: 'What is the second value for the ALU?', a: 'The constant 8, from bits 15–0. Sign extend makes it 32 bits long, and the value is still 8. It uses input 1 of the MUX, so ALUSrc is 1.', w: ['imm', 'sx', 'sxm', 'b'], c: { ALUSrc: 1 }, v: { imm: ['8', 'v'], sx: ['8', 'v'], b: ['8', 'v'] }, p: ['SX', 'M2'] },
        { q: 'Who tells the ALU to add?', a: 'lw has no funct, so Control says it directly. ALUOp is ADD, and so is the wire from the ALU control to the ALU.', w: ['aluctl'], c: { ALUOp: 'ADD' }, v: { aluctl: ['ADD', 'c'] }, p: ['AC'] },
        { q: '2000 + 8 = 2008. Is that the answer?', a: 'No, it is only an address. It tells us where the answer is. Send it to Address of the data memory.', w: ['alu'], v: { alu: ['2008', 'a'] }, p: ['DM'] },
        { q: 'What does the memory do?', a: 'It is read, so MemRead is 1 and MemWrite is 0. The value at 2008, which is 50, comes out. It is at input 1 of the last MUX, on top, so MemtoReg is 1.', w: ['mem'], c: { MemRead: 1, MemWrite: 0, MemtoReg: 1 }, v: { mem: ['50', 'v'] }, p: ['M3'] },
        { q: 'How does 50 get into $t0?', a: 'Along the same long wire as in add, into Write data. A register is written, so RegWrite is 1.', w: ['wb'], c: { RegWrite: 1 }, v: { wb: ['50 goes into $t0', 'v'] } },
        next])
    },
    sw: {
      eq: 'Memory[$s0 + 8] = $t0', given: '$s0 holds 2000, $t0 holds 50', bits: [['op', 43, 6], ['rs', 16, 5], ['rt', 8, 5], ['constant', 8, 16]],
      steps: fetch(43, 'sw').concat([
        { q: 'Which register is read for the address?', a: '$s0. Box 16, in rs, goes to Read register 1.', w: ['rs'], v: { rs: ['16', 'r'] }, p: ['REG'] },
        { q: 'Is $t0 read or written this time?', a: 'Read. It is on the right of the equation. So rt, box 8, goes straight to Read register 2. Write register gets nothing. No box is written, so RegWrite is 0 and RegDst is X.', w: ['rt'], c: { RegWrite: 0, RegDst: 'X' }, v: { rt: ['8', 'r'] } },
        { q: 'What comes out at Read data 1?', a: '2000, the value inside box 16. It goes to the top input of the ALU.', w: ['rd1', 'rd1b'], v: { rd1: ['2000', 'v'] }, p: ['ALU'] },
        { q: 'What is the second value for the ALU?', a: 'The constant 8, exactly like lw. It goes through Sign extend and input 1 of the MUX. ALUSrc is 1.', w: ['imm', 'sx', 'sxm', 'b'], c: { ALUSrc: 1 }, v: { imm: ['8', 'v'], sx: ['8', 'v'], b: ['8', 'v'] }, p: ['SX', 'M2'] },
        { q: 'Who tells the ALU to add?', a: 'Control, directly, like in lw. ALUOp is ADD, and the ALU control passes it on.', w: ['aluctl'], c: { ALUOp: 'ADD' }, v: { aluctl: ['ADD', 'c'] }, p: ['AC'] },
        { q: 'Where will the value be stored?', a: 'At 2000 + 8 = 2008. Send 2008 to Address.', w: ['alu'], v: { alu: ['2008', 'a'] }, p: ['DM'] },
        { q: 'What will be stored there?', a: 'The value of $t0, which is 50. It leaves at Read data 2, goes down at the dot, and right to Write data of the memory. Only sw uses this wire. MemWrite is 1, MemRead is 0.', w: ['rd2', 'rd2mem'], c: { MemWrite: 1, MemRead: 0 }, v: { rd2: ['50', 'v'], rd2mem: ['50', 'v'] } },
        { q: 'Does anything go back to the registers?', a: 'No. There is no long orange wire in sw. So the last MUX does not matter, and MemtoReg is X.', w: [], c: { MemtoReg: 'X' }, v: {} },
        next])
    },
    beq: {
      eq: 'if $t1 = $t2, PC = LABEL', given: 'both registers hold 10, and LABEL is at 1016', bits: [['op', 4, 6], ['rs', 9, 5], ['rt', 10, 5], ['offset', 3, 16]],
      steps: fetch(4, 'beq').concat([
        { q: 'Which registers are read?', a: 'Both. $t1 is box 9 and $t2 is box 10. Nothing is written, so RegWrite is 0, and RegDst and MemtoReg are X.', w: ['rs', 'rt'], c: { RegWrite: 0, RegDst: 'X', MemtoReg: 'X' }, v: { rs: ['9', 'r'], rt: ['10', 'r'] }, p: ['REG'] },
        { q: 'Which two values go to the ALU?', a: 'The two register values, 10 and 10. The second one comes from a register, so ALUSrc is 0, even though beq has a constant.', w: ['rd1', 'rd1b', 'rd2', 'rd2b', 'b'], c: { ALUSrc: 0 }, v: { rd1: ['10', 'v'], rd2: ['10', 'v'], b: ['10', 'v'] }, p: ['ALU', 'M2'] },
        { q: 'How does the ALU check if they are equal?', a: 'It subtracts. So ALUOp is SUB, and the wire from the ALU control to the ALU is SUB too.', w: ['aluctl'], c: { ALUOp: 'SUB' }, v: { aluctl: ['SUB', 'c'] }, p: ['AC'] },
        { q: '10 − 10 = 0. What does the Zero output say?', a: 'The result is 0, so Zero is 1. It means “yes, the result is zero”. The wire goes up to the AND gate.', w: ['zero'], v: { zero: ['Zero = 1', 'c'] }, p: ['AND'] },
        { q: 'At the same time: how far away is LABEL?', a: 'The offset is 3 lines. It goes through Sign extend and then up, not to the ALU. Shift left 2 multiplies by 4, so 3 lines become 12 bytes.', w: ['imm', 'sx', 'sxsh', 'sh'], v: { imm: ['3', 'v'], sx: ['3', 'v'], sh: ['12', 'v'] }, p: ['SX', 'SH2'] },
        { q: 'What is the address of LABEL?', a: 'The second adder takes 1004 from the top and 12 from below. 1004 + 12 = 1016. It waits at input 1 of the top MUX.', w: ['pc4br', 'br'], v: { br: ['1016', 'a'] }, p: ['ADDB', 'M4'] },
        { q: 'Who decides: 1004 or 1016?', a: 'The AND gate. Branch is 1 and Zero is 1, so it gives 1.', w: ['and'], c: { Branch: 1 }, v: { and: ['1', 'c'] } },
        { q: 'So where does the PC go?', a: 'The MUX takes input 1, and the PC becomes 1016. Memory was not used, so MemRead and MemWrite are 0.', w: ['npc'], c: { MemRead: 0, MemWrite: 0 }, v: { npc: ['1016', 'a'] } }])
    },
    addi: {
      eq: '$t0 = $t1 + 20', given: '$t1 holds 10', bits: [['op', 8, 6], ['rs', 9, 5], ['rt', 8, 5], ['constant', 20, 16]],
      steps: fetch(8, 'addi').concat([
        { q: 'Which register is read?', a: 'Only $t1. Box 9, in rs, goes to Read register 1.', w: ['rs'], v: { rs: ['9', 'r'] }, p: ['REG'] },
        { q: 'Which box will be written?', a: '$t0, box 8. There is no rd in an I-type, so it is in rt, like lw. RegDst is 0.', w: ['rt', 'rtmux', 'wreg'], c: { RegDst: 0 }, v: { rt: ['8', 'r'], wreg: ['8', 'r'] }, p: ['M1'] },
        { q: 'Which two values go to the ALU?', a: '10 from the register and the constant 20 through Sign extend. The second one is a constant, so ALUSrc is 1.', w: ['rd1', 'rd1b', 'imm', 'sx', 'sxm', 'b'], c: { ALUSrc: 1 }, v: { rd1: ['10', 'v'], imm: ['20', 'v'], sx: ['20', 'v'], b: ['20', 'v'] }, p: ['ALU', 'SX', 'M2'] },
        { q: 'Who tells the ALU to add?', a: 'There is no funct, so Control says it directly: ALUOp is ADD.', w: ['aluctl'], c: { ALUOp: 'ADD' }, v: { aluctl: ['ADD', 'c'] }, p: ['AC'] },
        { q: 'The ALU gives 30. Is this an address?', a: 'No. This time it is the answer. From here it goes like add: around the memory, to input 0 of the last MUX. MemtoReg, MemRead and MemWrite are 0.', w: ['alu2'], c: { MemtoReg: 0, MemRead: 0, MemWrite: 0 }, v: { alu2: ['30', 'v'] }, p: ['M3'] },
        { q: 'How does 30 get into $t0?', a: 'The long wire back to Write data. RegWrite is 1. addi begins like lw and ends like add.', w: ['wb'], c: { RegWrite: 1 }, v: { wb: ['30 goes into $t0', 'v'] } },
        next])
    },
    j: {
      eq: 'PC = LABEL', given: 'LABEL is at 2000, so 2000 ÷ 4 = 500 is stored', bits: [['op', 2, 6], ['address', 500, 26]],
      steps: fetch(2, 'j').concat([
        { q: 'Where are the bits for LABEL?', a: 'Bits 25–0, all that is left after op. They hold 500. They go up to a new Shift left 2, which gives 2000.', w: ['j26'], v: { j26: ['500', 'r'] }, p: ['JSH'] },
        { q: 'That is 28 bits. Where do the last 4 come from?', a: 'From the top 4 bits of PC + 4. Now the jump address has 32 bits: 2000.', w: ['jtop', 'jaddr'], v: { jtop: ['0000', 'r'], jaddr: ['2000', 'a'] } },
        { q: 'How does it reach the PC?', a: 'Through one more MUX. Input 1 is the jump address, and here 1 is on top. Jump is 1, so the PC becomes 2000.', w: ['npcj'], c: { Jump: 1 }, v: { npcj: ['2000', 'a'] }, p: ['MJ'] },
        { q: 'What about all the other signals?', a: 'Nothing else is used. The permissions must be 0: RegWrite, MemRead, MemWrite and Branch. The switches do not matter, so RegDst, ALUSrc, MemtoReg and ALUOp are X.', w: [], c: { RegWrite: 0, MemRead: 0, MemWrite: 0, Branch: 0, RegDst: 'X', ALUSrc: 'X', MemtoReg: 'X', ALUOp: 'X' }, v: {} }])
    }
  };
  const NAME = { add: 'add $t0, $s0, $s1', lw: 'lw $t0, 8($s0)', sw: 'sw $t0, 8($s0)', beq: 'beq $t1, $t2, LABEL', addi: 'addi $t0, $t1, 20', j: 'j LABEL' };

  /* ================= 2. cutting the 32 bits into pieces ================= */
  const FORMATS = {
    R: { ex: 'add $t0, $s0, $s1', parts: [['op', 6, 0, 'the kind of instruction'], ['rs', 5, 16, 'first register we read'], ['rt', 5, 17, 'second register we read'], ['rd', 5, 8, 'register we write'], ['shamt', 5, 0, 'shift amount, 0 here'], ['funct', 6, 32, 'which R-type: add']] },
    I: { ex: 'lw $t0, 8($s0)', parts: [['op', 6, 35, 'lw'], ['rs', 5, 16, 'register in the bracket'], ['rt', 5, 8, 'register we write in lw'], ['constant', 16, 8, 'the 8 typed in the code']] },
    J: { ex: 'j LABEL (at 2000)', parts: [['op', 6, 2, 'jump'], ['address', 26, 500, '2000 ÷ 4']] }
  };
  function ranges(type) { let hi = 31; return FORMATS[type].parts.map(p => { const r = { name: p[0], size: p[1], value: p[2], note: p[3], hi, lo: hi - p[1] + 1 }; hi = r.lo - 1; return r; }); }

  /* ================= 3. the control questions ================= */
  const FACT = {
    add: { reg: ['rd', '$t0 is on the left, and an R-type names it in rd'], second: 'register', back: 'ALU', alu: ['ADD', 'the equation adds two registers, and funct says add'] },
    lw: { reg: ['rt', '$t0 is on the left, and an I-type has no rd, so it is in rt'], memRead: 1, second: 'constant', back: 'memory', alu: ['ADD', 'the ALU makes an address, so it adds'] },
    sw: { memWrite: 1, second: 'constant', alu: ['ADD', 'the ALU makes an address, so it adds'] },
    beq: { branch: 1, second: 'register', alu: ['SUB', 'to compare two numbers, subtract them'] },
    addi: { reg: ['rt', '$t0 is on the left, and an I-type has no rd, so it is in rt'], second: 'constant', back: 'ALU', alu: ['ADD', 'the equation adds the constant'] },
    j: { alu: ['X', 'the ALU is not used at all'] }
  };
  const CONTROL_Q = [
    ['RegWrite', 'Is a register written?', f => f.reg ? [1, 'Yes: ' + f.reg[1] + '.'] : [0, 'No register is on the left of the equation. This is a permission, so it must be a clear 0, never X.']],
    ['MemRead', 'Is data memory read?', f => f.memRead ? [1, 'Yes. Memory is on the right of the equation.'] : [0, 'Memory is not on the right of the equation. A permission is never X.']],
    ['MemWrite', 'Is data memory written?', f => f.memWrite ? [1, 'Yes. Memory is on the left of the equation.'] : [0, 'Memory is not on the left of the equation. A 1 here would destroy something in memory.']],
    ['Branch', 'Is it a branch?', f => f.branch ? [1, 'Yes. It may go to LABEL.'] : [0, 'No. It never asks “are they equal?”.']],
    ['RegDst', 'Which box is written? 0 = rt, 1 = rd', f => f.reg ? [f.reg[0] === 'rd' ? 1 : 0, 'The number is in ' + f.reg[0] + ': ' + f.reg[1] + '.'] : ['X', 'RegWrite is 0, so nobody cares which box.']],
    ['ALUSrc', 'Second value for the ALU? 0 = register, 1 = constant', (f, k) => f.second === 'register' ? [0, k === 'beq' ? 'The ALU compares two registers. The offset goes to the other adder.' : 'Both values come from registers.'] : f.second ? [1, 'The second value is the constant inside the instruction.'] : ['X', 'The ALU is not used.']],
    ['MemtoReg', 'What goes back to the register? 0 = ALU, 1 = memory', f => f.back ? [f.back === 'ALU' ? 0 : 1, f.back === 'ALU' ? 'The ALU result is the answer.' : 'The answer is the value found in memory.'] : ['X', 'RegWrite is 0, so nothing goes back.']],
    ['ALUOp', 'What should the ALU do? Write the word', f => [f.alu[0], f.alu[1].charAt(0).toUpperCase() + f.alu[1].slice(1) + '.']]
  ];
  const answer = (k, row) => row[2](FACT[k], k);

  /* ================= 4. registers and memory by hand ================= */
  const BOXES = {
    add: { eq: '$t0 = $s0 + $s1', reg: { $t0: 0, $s0: 10, $s1: 20 }, steps: [
      ['Turn the instruction into an equation. $t0 is on the left, so it will be written.', {}],
      ['Open box 16, which is $s0. Inside is 10.', { read: '$s0' }], ['Open box 17, which is $s1. Inside is 20.', { read: '$s1' }],
      ['Add them: 10 + 20 = 30.', {}], ['Put 30 into box 8, which is $t0. Boxes 16 and 17 did not change, because reading does not empty a box.', { write: ['$t0', 30] }]] },
    lw: { eq: '$t0 = Memory[$s0 + 8]', reg: { $t0: 0, $s0: 2000 }, mem: { 2000: 7, 2004: 12, 2008: 50, 2012: 9 }, steps: [
      ['The part inside the bracket is an address. Work it out first.', {}], ['Open box 16, which is $s0. Inside is 2000.', { read: '$s0' }],
      ['Add the constant: 2000 + 8 = 2008. This is where to look, not the answer.', {}], ['Go to address 2008 in memory. We find 50.', { read: 2008 }],
      ['Put 50 into box 8, which is $t0. Memory was read, and a register was written.', { write: ['$t0', 50] }]] },
    sw: { eq: 'Memory[$s0 + 8] = $t0', reg: { $t0: 50, $s0: 2000 }, mem: { 2000: 7, 2004: 12, 2008: 0, 2012: 9 }, steps: [
      ['The equation is turned around. Memory is on the left, so memory will be written.', {}], ['Open box 16, which is $s0. Inside is 2000.', { read: '$s0' }],
      ['Add the constant: 2000 + 8 = 2008.', {}], ['Open box 8, which is $t0. Inside is 50.', { read: '$t0' }],
      ['Put 50 at address 2008. No register changed.', { write: [2008, 50] }]] }
  };
  const NUMBER = { $t0: 8, $t1: 9, $t2: 10, $s0: 16, $s1: 17, $s2: 18 };

  /* ================= 5. the parts, one at a time ================= */
  const PARTS = [
    ['PC', 'The program counter', ['PC'], 'The next address', 'The address of this instruction, 1000', 'It remembers one number: which line of the program we are on.', { pcim: ['1000', 'a'] }],
    ['Instruction memory', 'Where the program is stored', ['IM'], 'An address, 1000', 'The 32 bits stored there', 'It looks up the address and gives out the instruction. That is why the label says [31–0].', { pcim: ['1000', 'a'], instr: ['32 bits', 'r'] }],
    ['Add', 'The small adder at the top', ['ADD4'], 'The PC and the number 4', 'PC + 4, so 1004', 'It finds the next line. The step is 4 because one instruction is 32 bits, which is 4 bytes.', { pcadd: 0, four: 0, pc4: ['1004', 'a'] }],
    ['Registers', 'The 32 boxes', ['REG'], 'Three box numbers, and one value (Write data)', 'Two values', 'Read register 1 and 2 say which boxes to open, and their values come out on the right. Write register says which box will be written, and Write data is the value for it.', { rs: ['16', 'r'], rt: ['17', 'r'], wreg: ['8', 'r'], wb: ['30', 'v'], rd1: ['10', 'v'], rd2: ['20', 'v'] }],
    ['ALU', 'The calculator', ['ALU'], 'Two values and a 4-bit code', 'One result, and Zero', 'Inside, 0010 means add and 0110 means subtract. On the sheet you write the word, ADD or SUB. Zero is 1 only when the result is 0.', { rd1b: 0, b: ['20', 'v'], aluctl: ['ADD', 'c'], alu: ['30', 'v'], zero: ['Zero = 0', 'c'] }],
    ['Sign extend', 'Makes 16 bits into 32', ['SX'], 'The 16-bit constant', 'The same value with 32 bits', 'It copies the leftmost bit 16 more times, so 8 stays 8 and −4 stays −4.', { imm: ['8', 'v'], sx: ['8', 'v'] }],
    ['Data memory', 'The long street of addresses', ['DM'], 'An address, and for sw a value to store', 'For lw, the value found there', 'MemRead = 1 reads. MemWrite = 1 writes. Only lw and sw use it.', { alu: ['2008', 'a'], rd2mem: ['for sw', 'v'], mem: ['for lw', 'v'] }],
    ['MUX', 'A switch', ['M1', 'M2', 'M3', 'M4'], 'Two wires, and one control signal', 'One of the two', 'Signal 0 lets the wire at 0 through. Signal 1 lets the wire at 1 through. Read the small numbers, because on the third one 1 is on top.', { RegDst: 0, ALUSrc: 0, MemtoReg: 0 }],
    ['Control', 'The manager', ['CTL'], 'op, bits 31–26', 'Eight signals', 'It knows from op what the instruction is, and gives the orders. It never carries data.', { op: ['0', 'r'], RegDst: 0, Branch: 0, MemRead: 0, MemtoReg: 0, ALUOp: 0, MemWrite: 0, ALUSrc: 0, RegWrite: 0 }],
    ['ALU control', 'The manager’s helper', ['AC'], 'ALUOp (2 bits) and funct (6 bits)', 'The 4-bit code for the ALU', 'All R-types have op 0, so op alone cannot say add or sub. The helper looks at funct.', { ALUOp: 0, funct: ['32', 'r'], aluctl: ['ADD', 'c'] }]
  ];
  const MUXES = {
    RegDst: ['Which box is written?', ['rt', 'bits 20–16', 'lw, addi'], ['rd', 'bits 15–11', 'add']],
    ALUSrc: ['What is the second value for the ALU?', ['Read data 2', 'a register', 'add, beq'], ['Sign extend', 'the constant', 'lw, sw, addi']],
    MemtoReg: ['What goes back to the register?', ['ALU result', 'around the memory', 'add, addi'], ['Read data', 'from memory', 'lw']]
  };

  const api = { TRACE, NAME, FORMATS, ranges, CONTROL_Q, FACT, answer, BOXES, NUMBER, PARTS, MUXES, VIDEOS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ================= 6. the widgets ================= */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const pick = (keys, label, name) => '<div class="dppick" role="group" aria-label="' + label + '">' + keys.map(k => '<button type="button" data-k="' + k + '">' + esc(name ? name(k) : k) + '</button>').join('') + '</div>';
  const press = (el, k) => el.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const kinds = v => { const val = {}, kind = {}; Object.keys(v).forEach(w => { if (v[w]) { val[w] = v[w][0]; kind[w] = v[w][1]; } }); return { val, kind }; };
  const LEGEND = '<p class="l9legend"><span class="kr">register number</span><span class="kv">value</span><span class="ka">address</span><span class="kc">control</span></p>';
  const nav = (back, fwd) => '<div class="dpnav"><button type="button" class="btn" data-m="-1">' + back + '</button><span class="l9count"></span><button type="button" class="btn pri" data-m="1">' + fwd + '</button></div>';

  /* on a narrow screen, slide the drawing sideways so that the current wire is in view */
  function follow(wrap) {
    if (wrap.scrollWidth <= wrap.clientWidth + 4) return;
    const marks = wrap.querySelectorAll('.tag.now').length ? wrap.querySelectorAll('.tag.now') : wrap.querySelectorAll('.w.cur'); if (!marks.length) return;
    const box = wrap.getBoundingClientRect(), xs = [...marks].map(m => { const r = m.getBoundingClientRect(); return r.left + r.width / 2; });
    wrap.scrollLeft += xs.reduce((a, b) => a + b, 0) / xs.length - box.left - box.width / 2;
  }

  /* the video: native controls, plus "stop after every step" */
  const players = {};
  function video(el) {
    const n = +el.dataset.part, d = VIDEOS[n], file = 'videos/part' + String(n).padStart(2, '0'), steps = d.steps;
    let cur = -1, armed = -1, raf = 0, stopping = store('cse3313-stepstop') === '1';
    el.classList.add('l9video');
    el.innerHTML = '<header>Video ' + n + ' of 10 · ' + clock(d.len) + '</header><div>' +
      '<video controls preload="none" playsinline width="1920" height="1080" poster="' + file + '.jpg" src="' + file + '.mp4" aria-label="Video ' + n + ': ' + esc(d.title) + '"></video>' +
      '<div class="l9ctl"><button type="button" class="btn l9stop" data-a="stop"></button><div class="l9move"><button type="button" class="btn" data-a="back">Previous step</button><button type="button" class="btn" data-a="again">Repeat</button><button type="button" class="btn pri" data-a="next">Next step</button></div>' +
      '<div class="l9speed" role="group" aria-label="Speed">' + [0.75, 1, 1.25].map(r => '<button type="button" data-r="' + r + '">' + r + '×</button>').join('') + '</div></div>' +
      '<p class="l9line"></p><h4>Jump to</h4><div class="l9scenes">' + d.scenes.map((s, i) => '<button type="button" data-t="' + i + '"><i>' + clock(s[0]) + '</i>' + esc(s[2]) + '</button>').join('') + '</div>' +
      '<details class="check l9text"><summary>Read every line, and click one to go there</summary><div class="ans">' + d.scenes.map((s, i) => '<h4>' + esc(s[2]) + '</h4><p>' + steps.map((x, j) => x[3] === i ? '<button type="button" data-l="' + j + '">' + esc(x[2]) + '</button>' : '').join(' ') + '</p>').join('') + '</div></details></div>';
    const v = el.querySelector('video'), line = el.querySelector('.l9line'), q = s => el.querySelector(s);
    const at = t => { let i = 0; while (i + 1 < steps.length && steps[i + 1][0] <= t + 0.05) i++; return i; };
    function paint() {
      const i = at(v.currentTime), waiting = stopping && v.paused && !v.ended && v.currentTime > 0 && v.currentTime >= steps[i][1] - 0.1;
      line.innerHTML = '<b>Step ' + (i + 1) + ' of ' + steps.length + '</b> ' + esc(steps[i][2]) + (waiting ? ' <em>Stopped. Do this step on paper, then press Next step.</em>' : '');
      if (i !== cur) {
        cur = i;
        el.querySelectorAll('[data-t]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === steps[i][3])));
        el.querySelectorAll('[data-l]').forEach((b, k) => b.classList.toggle('cur', k === i));
      }
    }
    function settings() {
      const b = q('.l9stop'); b.setAttribute('aria-pressed', String(stopping)); b.textContent = 'Stop after every step: ' + (stopping ? 'on' : 'off');
      el.querySelectorAll('[data-r]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.r === v.playbackRate)));
    }
    const arm = () => { const t = v.currentTime; armed = steps.findIndex(s => s[1] > t + 0.12); };
    const shown = () => v.getClientRects().length > 0 || document.pictureInPictureElement === v;
    function watch() {
      if (v.paused) return;
      if (!shown()) { v.pause(); return; }
      if (stopping && armed > -1 && v.currentTime >= steps[armed][1]) { v.pause(); return; }
      paint(); raf = requestAnimationFrame(watch);
    }
    function play() { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    function seek(t, run) { v.currentTime = t; arm(); paint(); if (run) play(); }
    v.addEventListener('play', () => { document.querySelectorAll('.l9video video').forEach(o => { if (o !== v) o.pause(); }); arm(); cancelAnimationFrame(raf); raf = requestAnimationFrame(watch); });
    v.addEventListener('pause', paint); v.addEventListener('seeked', () => { arm(); paint(); }); v.addEventListener('ratechange', settings);
    v.addEventListener('error', () => { line.innerHTML = '<b>The video did not load.</b> Check the connection and reload the page. The lines below still work as notes.'; });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const i = at(v.currentTime), x = b.dataset;
      if (x.a === 'stop') { stopping = !stopping; store('cse3313-stepstop', stopping ? '1' : '0'); arm(); settings(); paint(); }
      else if (x.a === 'next') { if (v.paused && v.currentTime >= steps[i][1] - 0.1 && !v.ended || v.currentTime < 0.1) play(); else if (i + 1 < steps.length) seek(steps[i + 1][0], true); }
      else if (x.a === 'again') seek(steps[i][0], true);
      else if (x.a === 'back') seek(steps[Math.max(0, i - 1)][0], true);
      else if (x.r) v.playbackRate = v.defaultPlaybackRate = +x.r;
      else if (x.t) seek(d.scenes[+x.t][0] + 0.05, true);
      else if (x.l) { seek(steps[+x.l][0], true); v.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });
    /* the choice is shared by all ten players */
    el.addEventListener('l9show', () => { stopping = store('cse3313-stepstop') === '1'; settings(); });
    v.addEventListener('pointerenter', () => el.dispatchEvent(new Event('l9show')));
    players[n] = scene => { const s = d.scenes.filter(x => x[1] === scene)[0]; if (s) seek(s[0] + 0.05, false); };
    window.addEventListener('hashchange', () => { stopping = store('cse3313-stepstop') === '1'; settings(); });
    settings(); paint();
  }

  /* one wire at a time */
  function trace(el) {
    const keys = el.dataset.list.split(','); let k = keys[0], i = 0, quiz = false, open = true;
    el.innerHTML = '<header>' + esc(el.dataset.name || 'Draw it, one wire at a time') + '</header><div>' + (keys.length > 1 ? pick(keys, 'Instruction', x => NAME[x]) : '') +
      '<p class="dpgiven"></p><div class="bits l9bits"></div><div class="l9ask" aria-live="polite"></div>' + nav('Back', 'Next wire') +
      '<div class="dpwrap" tabindex="0" aria-label="Datapath diagram, scrolls sideways on a small screen"></div>' + LEGEND + '<h4>Control values so far</h4><div class="sigs"></div></div>';
    const q = s => el.querySelector(s);
    function paint() {
      const t = TRACE[k], shown = t.steps.slice(0, i + (open ? 1 : 0)), now = open ? t.steps[i] : { w: [], c: {} }, on = new Set(), used = new Set(), ctl = {}, v = {}, jump = k === 'j' ? 1 : 0;
      shown.forEach(s => { s.w.forEach(w => on.add(w)); (s.p || []).forEach(p => used.add(p)); Object.assign(ctl, s.c); Object.keys(s.c || {}).forEach(c => { if (s.c[c] !== 'X') on.add(c); }); Object.assign(v, s.v); });
      const cur = new Set(now.w.concat(Object.keys(now.c || {}).filter(c => now.c[c] !== 'X'))), kv = kinds(v), step = t.steps[i], last = i === t.steps.length - 1;
      q('.dpgiven').innerHTML = '<code>' + esc(NAME[k]) + '</code> <span>means <b>' + esc(t.eq) + '</b>. Say ' + esc(t.given) + '.</span>';
      let hi = 31; q('.l9bits').style.gridTemplateColumns = t.bits.map(b => 'minmax(0,' + Math.max(b[2], 4.5) + 'fr)').join(' ');
      q('.l9bits').innerHTML = t.bits.map(b => { const lo = hi - b[2] + 1, h = '<div><small>' + b[0] + ' · ' + hi + '–' + lo + '</small><b>' + b[1] + '</b></div>'; hi = lo - 1; return h; }).join('');
      q('.l9ask').innerHTML = '<p class="l9q">' + esc(step.q) + '</p>' + (open ? '<p>' + esc(step.a) + (last ? ' <b>Finished.</b>' : '') + '</p>' : '<p><button type="button" class="btn" data-show>Show the wire</button></p>') + '<label class="l9quiz"><input type="checkbox"' + (quiz ? ' checked' : '') + '> Ask me first, then show the wire</label>';
      q('.dpwrap').innerHTML = D.draw({ ctl, jump, trace: { on, cur }, used, val: kv.val, kind: kv.kind, seen: () => true, label: NAME[k] + ', step ' + (i + 1) }); follow(q('.dpwrap'));
      q('.sigs').innerHTML = D.CONTROL.concat(jump ? ['Jump'] : []).map(c => '<div class="' + (ctl[c] === undefined ? 'wait' : ctl[c] === 'X' ? 'x' : /1/.test(ctl[c]) ? 'one' : '') + (now.c && now.c[c] !== undefined ? ' new' : '') + '"><small>' + c + '</small><b>' + (ctl[c] === undefined ? '?' : ctl[c]) + '</b></div>').join('');
      q('.l9count').textContent = (i + 1) + ' / ' + t.steps.length; press(el, k);
      q('[data-m="-1"]').disabled = i === 0; q('[data-m="1"]').disabled = last && open;
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.k) { k = b.dataset.k; i = 0; open = !quiz; }
      else if ('show' in b.dataset) open = true;
      else if (b.dataset.m === '1') { if (!open) open = true; else { i++; open = !quiz; } }
      else if (b.dataset.m) { i--; open = true; }
      paint();
      if ('show' in b.dataset) q('[data-m="1"]').focus({ preventScroll: true });
    });
    el.addEventListener('change', e => { if (e.target.type === 'checkbox') { quiz = e.target.checked; if (quiz && i === 0) open = false; if (!quiz) open = true; paint(); q('.l9quiz input').focus(); } });
    paint();
  }

  /* cutting the row of 32 bits */
  function count(el) {
    let type = 'R', i = -1;
    el.innerHTML = '<header>Cut the 32 bits yourself</header><div>' + pick(['R', 'I', 'J'], 'Type', k => k + '-type') + '<p class="dpgiven"></p><div class="l9scroll" tabindex="0" aria-label="The 32 bits, scrolls sideways on a small screen"><div class="l9row"></div><div class="l9names"></div></div><div class="l9ask" aria-live="polite"></div>' + nav('Back', 'Count the next piece') + '</div>';
    const q = s => el.querySelector(s);
    function paint() {
      const r = ranges(type), f = FORMATS[type], now = r[i], left = 32 - r.slice(0, i + 1).reduce((n, x) => n + x.size, 0);
      q('.dpgiven').innerHTML = '<code>' + esc(f.ex) + '</code> <span>sizes to remember: <b>' + r.map(x => x.size).join(', ') + '</b></span>';
      let h = ''; for (let b = 31; b >= 0; b--) { const p = r.findIndex(x => b <= x.hi && b >= x.lo), done = p <= i, bit = Math.floor(r[p].value / 2 ** (b - r[p].lo)) % 2; h += '<div class="' + (done ? 'p' + p + (p === i ? ' cur' : '') : '') + '" style="--d:' + (p === i ? (r[p].hi - b) * (r[p].size > 10 ? 35 : 110) : 0) + 'ms"><small>' + b + '</small><b>' + (done ? bit : '') + '</b></div>'; }
      q('.l9row').innerHTML = h;
      q('.l9names').innerHTML = r.map((x, p) => '<div class="' + (p <= i ? 'p' + p : 'wait') + '" style="grid-column:span ' + x.size + '">' + (p <= i ? '<b>' + x.name + '</b><span>' + x.hi + '–' + x.lo + '</span>' : '') + '</div>').join('');
      const list = now ? Array.from({ length: now.size }, (_, n) => now.hi - n) : [], shown = list.length > 8 ? list.slice(0, 4).join(', ') + ', … ' + list.slice(-3).join(', ') : list.join(', ');
      q('.l9ask').innerHTML = now ? '<p class="l9q">' + now.name + ' needs ' + now.size + ' bits. Start at ' + now.hi + ' and count ' + now.size + ' boxes.</p><p>' + shown + '. So <b>' + now.name + ' is ' + now.hi + '–' + now.lo + '</b>. Quick way: ' + now.hi + ' − ' + now.size + ' + 1 = ' + now.lo + '. It holds ' + now.value + ' (' + esc(now.note) + ').</p><p class="l9next">' + (left ? 'The next piece starts one box to the right, at ' + (now.lo - 1) + '. ' + left + ' bits are left.' : 'We finished exactly at 0, so there is no mistake.') + '</p>'
        : '<p class="l9q">The far left box is 31, because we count from 0.</p><p>Every piece is cut from the left. Before you press the button, say where the first piece ends.</p>';
      q('.l9count').textContent = Math.max(0, i + 1) + ' / ' + r.length; press(el, type);
      q('[data-m="-1"]').disabled = i < 0; q('[data-m="1"]').disabled = i === r.length - 1;
    }
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.k) { type = b.dataset.k; i = -1; } else i += +b.dataset.m; paint(); });
    paint();
  }

  /* registers and memory by hand */
  function boxes(el) {
    let k = 'add', i = 0;
    el.innerHTML = '<header>Do it by hand, like the processor</header><div>' + pick(['add', 'lw', 'sw'], 'Instruction', x => NAME[x]) + '<p class="dpgiven"></p><div class="l9boxes"></div><div class="l9ask" aria-live="polite"></div>' + nav('Back', 'Next step') + '</div>';
    const q = s => el.querySelector(s);
    function paint() {
      const b = BOXES[k], reg = Object.assign({}, b.reg), mem = Object.assign({}, b.mem), now = b.steps[i][1];
      b.steps.slice(0, i + 1).forEach(s => { const w = s[1].write; if (w) (w[0] in reg ? reg : mem)[w[0]] = w[1]; });
      const mark = x => String(now.read) === String(x) ? ' read' : now.write && String(now.write[0]) === String(x) ? ' write' : '';
      q('.dpgiven').innerHTML = '<code>' + esc(NAME[k]) + '</code> <span>means <b>' + esc(b.eq) + '</b></span>';
      q('.l9boxes').innerHTML = '<div><h4>Registers</h4><div class="l9set">' + Object.keys(reg).map(r => '<div class="l9box' + mark(r) + '"><small>' + r + ' is box <b class="kr">' + NUMBER[r] + '</b></small><strong class="kv">' + reg[r] + '</strong></div>').join('') + '</div></div>' +
        (b.mem ? '<div><h4>Memory</h4><div class="l9set">' + Object.keys(mem).map(a => '<div class="l9box' + mark(a) + '"><small>address <b class="ka">' + a + '</b></small><strong class="kv">' + mem[a] + '</strong></div>').join('') + '</div></div>' : '');
      q('.l9ask').innerHTML = '<p>' + esc(b.steps[i][0]) + '</p>'; q('.l9count').textContent = (i + 1) + ' / ' + b.steps.length; press(el, k);
      q('[data-m="-1"]').disabled = i === 0; q('[data-m="1"]').disabled = i === b.steps.length - 1;
    }
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.k) { k = b.dataset.k; i = 0; } else i += +b.dataset.m; paint(); });
    paint();
  }

  /* the parts of the circuit */
  function parts(el) {
    let i = 0;
    el.innerHTML = '<header>Meet the parts, one at a time</header><div><div class="dppick" role="group" aria-label="Part">' + PARTS.map((p, n) => '<button type="button" class="plain" data-k="' + n + '">' + p[0] + '</button>').join('') + '</div><div class="l9ask" aria-live="polite"></div>' + nav('Back', 'Next part') + '<div class="dpwrap" tabindex="0" aria-label="Datapath diagram, scrolls sideways on a small screen"></div>' + LEGEND + '</div>';
    const q = s => el.querySelector(s);
    function paint() {
      const p = PARTS[i], kv = kinds(p[6]), on = new Set(Object.keys(p[6]));
      q('.l9ask').innerHTML = '<p class="l9q">' + p[0] + ': ' + p[1].charAt(0).toLowerCase() + p[1].slice(1) + '</p><dl><dt>Goes in</dt><dd>' + esc(p[3]) + '</dd><dt>Comes out</dt><dd>' + esc(p[4]) + '</dd><dt>What it does</dt><dd>' + esc(p[5]) + '</dd></dl>';
      q('.dpwrap').innerHTML = D.draw({ ctl: {}, jump: 0, trace: { on: new Set(), cur: on }, used: new Set(p[2]), freshParts: new Set(p[2]), val: kv.val, kind: kv.kind, seen: () => true, label: 'The datapath with ' + p[0] + ' marked' }); follow(q('.dpwrap'));
      q('.l9count').textContent = (i + 1) + ' / ' + PARTS.length; press(el, String(i));
      q('[data-m="-1"]').disabled = i === 0; q('[data-m="1"]').disabled = i === PARTS.length - 1;
    }
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; i = b.dataset.k ? +b.dataset.k : i + +b.dataset.m; paint(); });
    paint();
  }

  /* one switch */
  function mux(el) {
    let k = 'RegDst', s = 0;
    el.innerHTML = '<header>Flip the switch</header><div>' + pick(Object.keys(MUXES), 'MUX') + '<div class="l9ask" aria-live="polite"></div></div>';
    const q = x => el.querySelector(x);
    function paint(refocus) {
      const m = MUXES[k], order = k === 'MemtoReg' ? [1, 0] : [0, 1], y = [44, 116], sel = order.indexOf(s);
      q('.l9ask').innerHTML = '<p class="l9q">' + m[0] + '</p><svg class="l9mux" viewBox="0 0 560 190" role="img" aria-label="' + k + ' = ' + s + ' lets ' + m[1 + s][0] + ' through">' +
        order.map((o, n) => '<path class="' + (o === s ? 'go' : 'no') + '" d="M190 ' + y[n] + 'H262"/><text class="e' + (o === s ? '' : ' no') + '" x="180" y="' + (y[n] - 1) + '">' + m[1 + o][0] + '</text><text class="e sm' + (o === s ? '' : ' no') + '" x="180" y="' + (y[n] + 17) + '">' + m[1 + o][1] + '</text>').join('') +
        '<rect x="262" y="14" width="56" height="132" rx="28"/><path class="go" d="M284 ' + y[sel] + 'L296 80H372"/>' + order.map((o, n) => '<text class="n" x="275" y="' + (y[n] + 6) + '">' + o + '</text>').join('') +
        '<path class="ct" d="M290 176V146"/><text class="ct" x="302" y="174">' + k + ' = ' + s + '</text><text x="380" y="86">' + m[1 + s][0] + '</text></svg>' +
        '<div class="l9sw"><button type="button" class="btn" data-s="0" aria-pressed="' + (s === 0) + '">Set ' + k + ' to 0</button><button type="button" class="btn" data-s="1" aria-pressed="' + (s === 1) + '">Set ' + k + ' to 1</button></div><p>With ' + s + ', <b>' + m[1 + s][0] + '</b> goes through. Used by ' + m[1 + s][2] + '.' + (k === 'MemtoReg' ? ' On your sheet this MUX has 1 on top and 0 at the bottom.' : '') + '</p>';
      press(el, k); if (refocus) q('[data-s="' + s + '"]').focus({ preventScroll: true });
    }
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) k = b.dataset.k; else s = +b.dataset.s; paint(!b.dataset.k); });
    paint();
  }

  /* the eight questions */
  function control(el) {
    const keys = el.dataset.list.split(','); let k = keys[0]; const given = {};
    el.innerHTML = '<header>Answer the eight questions</header><div>' + pick(keys, 'Instruction', x => NAME[x]) + '<p class="dpgiven"></p><div class="l9quizrows"></div><p class="l9score" aria-live="polite"></p></div>';
    const q = s => el.querySelector(s);
    function paint() {
      const g = given[k] || (given[k] = {}), t = TRACE[k];
      q('.dpgiven').innerHTML = '<code>' + esc(NAME[k]) + '</code> <span>means <b>' + esc(t.eq) + '</b></span>';
      q('.l9quizrows').innerHTML = CONTROL_Q.map((r, n) => {
        const a = answer(k, r), mine = g[n], opts = r[0] === 'ALUOp' ? ['ADD', 'SUB', 'X'] : n < 4 ? ['0', '1'] : ['0', '1', 'X'], ok = mine !== undefined && mine === String(a[0]);
        return '<div class="l9r"><div><b>' + r[0] + '</b><span>' + esc(r[1]) + '</span></div><div class="l9opts" role="group" aria-label="' + r[0] + '">' + opts.map(o => '<button type="button" data-n="' + n + '" data-v="' + o + '"' + (mine === o ? ' class="' + (ok ? 'ok' : 'bad') + '" aria-pressed="true"' : ' aria-pressed="false"') + '>' + o + '</button>').join('') + '</div>' + (mine === undefined ? '' : '<p class="' + (ok ? 'ok' : 'bad') + '">' + (ok ? 'Right. ' + esc(a[1]) : 'Not ' + mine + '. Look at the equation again: ' + esc(t.eq) + '.') + '</p>') + '</div>';
      }).join('');
      const right = CONTROL_Q.filter((r, n) => g[n] === String(answer(k, r)[0])).length;
      q('.l9score').textContent = right + ' of 8 right' + (right === 8 ? '. That is the whole control part for this instruction.' : ''); press(el, k);
    }
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) k = b.dataset.k; else given[k][b.dataset.n] = b.dataset.v; const n = b.dataset.n, v = b.dataset.v; paint(); if (n) q('[data-n="' + n + '"][data-v="' + v + '"]').focus({ preventScroll: true }); });
    paint();
  }

  /* where is LABEL */
  function offset(el) {
    const at = 1008; let to = 1024, equal = true;
    el.innerHTML = '<header>Click a line to put LABEL there</header><div class="l9off"><div class="l9lines" role="group" aria-label="Lines of the program"></div><div class="l9ask" aria-live="polite"></div></div>';
    const q = s => el.querySelector(s), minus = n => String(n).replace('-', '−');
    function paint() {
      const n = (to - at - 4) / 4; let h = '';
      for (let a = 1000; a <= 1032; a += 4) h += a === at ? '<div class="here"><i>' + a + '</i>beq $t1, $t2, LABEL</div>' : '<button type="button" data-to="' + a + '" aria-pressed="' + (a === to) + '"><i>' + a + '</i>' + (a === to ? 'LABEL' : a === at + 4 ? 'next line: count from here' : '') + '<span>' + (n > 0 && a > at + 4 && a <= to || n < 0 && a >= to && a < at + 4 ? minus((a - at - 4) / 4) : '') + '</span></button>';
      q('.l9lines').innerHTML = h;
      q('.l9ask').innerHTML = '<p class="l9q">The offset is ' + minus(n) + '</p><p>Count from the next line, ' + (at + 4) + ', to LABEL, ' + to + '.</p><p>(' + to + ' − ' + (at + 4) + ') ÷ 4 = ' + minus(to - at - 4) + ' ÷ 4 = <b>' + minus(n) + '</b></p><p>The circuit goes the other way: ' + minus(n) + ' × 4 = ' + minus(n * 4) + ', and ' + (at + 4) + (n < 0 ? ' − ' : ' + ') + Math.abs(n * 4) + ' = ' + to + '.</p>' +
        '<label class="l9quiz"><input type="checkbox"' + (equal ? ' checked' : '') + '> $t1 and $t2 are equal</label><p>Zero is ' + (equal ? 1 : 0) + ', so the branch is <b>' + (equal ? 'taken' : 'not taken') + '</b>. The next PC is <b>' + (equal ? to : at + 4) + '</b>.</p>' + (n < 0 ? '<p>LABEL is above the beq, so the offset is negative. This is how a loop goes back.</p>' : '');
    }
    el.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (!b) return; to = +b.dataset.to; paint(); q('[data-to="' + to + '"]').focus({ preventScroll: true }); });
    el.addEventListener('change', e => { equal = e.target.checked; paint(); q('.l9quiz input').focus({ preventScroll: true }); });
    paint();
  }

  api.follow = follow;
  api.widgets = { l9video: video, l9trace: trace, l9count: count, l9boxes: boxes, l9parts: parts, l9mux: mux, l9control: control, l9offset: offset };
  api.cue = (part, scene) => { if (players[part]) players[part](scene); };
  root.Lesson9 = api;
})(typeof window !== 'undefined' ? window : globalThis);
