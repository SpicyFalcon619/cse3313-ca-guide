/* one table for the whole lesson: value and reason for every signal */
const SIG = {
  lw: { RegDst: ['0', 'Its destination is in rt.'], ALUSrc: ['1', 'It adds the offset from the instruction.'], MemtoReg: ['1', 'The value comes out of memory.'], RegWrite: ['1', 'It writes a register.'], MemRead: ['1', 'It reads memory.'], MemWrite: ['0', 'It must not change memory.'], Branch: ['0', 'It isn’t a branch.'] },
  sw: { RegDst: ['X', 'It writes no register, so the field doesn’t matter.'], ALUSrc: ['1', 'It adds the offset from the instruction.'], MemtoReg: ['X', 'It writes no register, so the value doesn’t matter.'], RegWrite: ['0', 'It must not change a register.'], MemRead: ['0', 'It writes memory and doesn’t read it.'], MemWrite: ['1', 'It writes memory.'], Branch: ['0', 'It isn’t a branch.'] },
  beq: { RegDst: ['X', 'It writes no register, so the field doesn’t matter.'], ALUSrc: ['0', 'It compares two registers.'], MemtoReg: ['X', 'It writes no register, so the value doesn’t matter.'], RegWrite: ['0', 'It must not change a register.'], MemRead: ['0', 'It doesn’t use memory.'], MemWrite: ['0', 'It must not change memory.'], Branch: ['1', 'It is a branch.'] }
};
const R_TYPE = { RegDst: '1', ALUSrc: '0', MemtoReg: '0', RegWrite: '1', MemRead: '0', MemWrite: '0', Branch: '0' };
const gap = (ins, s) => { const [v, why] = SIG[ins][s]; return { q: `${s} for ${ins}?`, why, options: (['RegDst', 'MemtoReg'].includes(s) ? ['0', '1', 'X'] : ['0', '1']).map(t => ({ t, ok: t === v, why: t === v ? '' : why })) }; };
const opGap = (name, ok, why) => ({ q: `What does the ALU do for ${name}?`, why, options: ['ADD', 'SUB', 'AND'].map(t => ({ t, ok: t === ok, why: t === ok ? '' : why })) });

lesson({
  id: 'control', title: 'The control unit’s table', minutes: 15, needs: ['mux'], probe: 'table',
  can: 'Write down every control signal for R-type, lw, sw and beq, with the right X.',
  terms: { opcode: 'Bits 31 to 26, the first 6 bits of an instruction.', 'don’t care': 'Written X. Either value would give the same result.', 'function code': 'Bits 5 to 0 of an R-type instruction. They say which operation it is.' },
  steps: [
    { move: 'try', title: 'One wrong bit',
      text: 'sw $t0, 8($s0) runs, but RegWrite is 1 by mistake. Everything else is right.',
      show: datapath('sw'),
      ask: pick({ prompt: 'What happens?', options: [
        { t: 'A register is overwritten too', ok: true, why: 'RegWrite = 1 lets whatever is on the write input into a register. The program breaks later, somewhere else.' },
        { t: 'The store is cancelled', why: 'MemWrite is still 1, so memory is written as planned.' },
        { t: 'Nothing, sw has no destination', why: 'The hardware doesn’t know that. Some field still names a register, and it gets written.' }] }) },

    { move: 'problem', title: 'Somebody has to set them all',
      text: 'The main control unit reads the [[opcode]] and nothing else. From those 6 bits it sets every signal at once.',
      ask: pick({ card: 'opcode', prompt: 'add and sub have the same opcode, 0. Can main control tell them apart?', options: [
        { t: 'No, both look the same to it', ok: true, why: 'So add and sub get identical signals. A second unit reads the function code to settle the operation.' },
        { t: 'Yes, by their registers', why: 'Main control gets only the opcode bits. The register fields go to the register file.' },
        { t: 'Yes, by the ALU result', why: 'The signals have to be set before the ALU can work.' }] }) },

    { move: 'idea', title: 'Four questions give seven signals',
      text: 'Ask the four questions below. X means [[don’t care]]: either value gives the same result.',
      show: table({ head: ['Question', 'Signals'], rows: [['Is a register written? Which, with what?', 'RegWrite, RegDst, MemtoReg'], ['What is the second ALU input?', 'ALUSrc'], ['Is memory used?', 'MemRead, MemWrite'], ['Can the PC change?', 'Branch']] }),
      ask: pick({ card: 'dontcare', prompt: 'An instruction has RegWrite = 0. Which signals can you mark X straight away?', options: [
        { t: 'RegDst and MemtoReg', ok: true, why: 'They choose where and what to write. With no writing, neither choice matters.' },
        { t: 'MemRead and MemWrite', why: 'Those act on memory, whatever the registers do. They need a real 0 or 1.' },
        { t: 'ALUSrc and Branch', why: 'The ALU may still find an address, and Branch can still move the PC.' }] }) },

    { move: 'solved', title: 'Fill in lw',
      text: 'The R-type column is done. Think of the path of lw: address, memory, register.',
      ask: fill({ card: 'table', head: ['Signal', 'R-type', 'lw'], rows: Object.keys(R_TYPE).map(s => [s, R_TYPE[s], gap('lw', s)]), end: 'lw is the busiest instruction: only MemWrite, Branch and RegDst are 0.' }) },

    { move: 'solved', title: 'Now sw',
      text: 'It finds an address like lw, but nothing comes back to the registers.',
      ask: fill({ card: 'table', head: ['Signal', 'lw', 'sw'], rows: Object.keys(R_TYPE).map(s => [s, SIG.lw[s][0], gap('sw', s)]), end: 'Two X, and both belong to the write back that doesn’t happen.' }) },

    { move: 'alone', title: 'beq on your own',
      text: 'Write the seven values on paper first, then choose them here.',
      ask: fill({ card: 'table', head: ['Signal', 'beq'], rows: Object.keys(R_TYPE).map(s => [s, gap('beq', s)]), end: 'Its only effect is on the PC, so Branch is the only 1.' }) },

    { move: 'work', title: 'The ALU gets its own small control',
      text: 'Main control sends two bits, ALUOp: 00 add, 01 subtract, 10 “read the [[function code]]”. On your sheet, write the word instead, as the solved slides do.',
      show: html('<p class="formula">ALUOp + function code -> ALU operation</p>'),
      ask: fill({ card: 'aluop', head: ['', 'ALUOp', 'Funct', 'ALU does'], rows: [['add', '10', '100000', 'ADD'],
        ['sub', '10', '100010', opGap('sub', 'SUB', 'ALUOp 10 means the function code decides, and 100010 is subtract.')],
        ['lw', '00', 'none', opGap('lw', 'ADD', 'ALUOp 00 means add: base plus offset.')],
        ['beq', '01', 'none', opGap('beq', 'SUB', 'ALUOp 01 means subtract. A result of 0 shows that both registers are equal.')],
        ['and', '10', '100100', opGap('and', 'AND', 'ALUOp 10 means the function code decides, and 100100 is AND.')]], end: 'lw and beq have no function code. Those bits belong to their immediate.' }) },

    { move: 'words', title: 'Two names that sound alike',
      show: pairs([['2 bits, from main control', 'ALUOp'], ['4 bits, from ALU control', 'ALU operation'], ['first 6 bits of an instruction', 'opcode'], ['last 6 bits of an R-type', 'function code'], ['either value is fine', 'don’t care, X']], { cover: 'Cover the exam words and test yourself' }),
      ask: pick({ card: 'aluop', prompt: 'Which unit reads the function code?', options: [
        { t: 'The ALU control unit', ok: true, why: 'Together with ALUOp, it turns those 6 bits into the 4-bit ALU operation.' },
        { t: 'The main control unit', why: 'It reads the opcode only. For R-type it sends ALUOp = 10 and leaves the rest to ALU control.' },
        { t: 'The ALU itself', why: 'The ALU just follows its 4-bit operation input.' }] }) },

    { move: 'mistake', title: 'An X in the wrong place',
      ask: spot({ card: 'dontcare', prompt: 'A student’s signals for beq.', lines: ['RegDst = X', 'MemtoReg = X', 'MemWrite = X', 'Branch = 1'], wrong: 2,
        head: 'MemWrite can never be X.', why: 'If it happened to be 1, beq would overwrite memory. It has to be 0.', check: { 0: 'No register is written, so the field doesn’t matter.', 1: 'No register is written, so the value doesn’t matter.', 3: 'beq is the branch.' } }) },

    { move: 'when', title: 'X, or a real value?',
      ask: sort({ card: 'dontcare', prompt: 'May this be X?', bins: ['X is fine', 'Needs 0 or 1'], items: [
        { t: 'MemtoReg in sw', bin: 'X is fine', why: 'It picks a value for a write that never happens.', not: { 'Needs 0 or 1': 'RegWrite is 0 in sw, so nobody uses the picked value.' } },
        { t: 'RegWrite in beq', bin: 'Needs 0 or 1', why: 'A 1 would overwrite a register, so it must be 0.', not: { 'X is fine': 'If the X became 1, a register would be overwritten.' } },
        { t: 'Branch in add', bin: 'Needs 0 or 1', why: 'If the sum is 0, Zero is 1. A Branch of 1 would then jump.', not: { 'X is fine': 'An add with result 0 would suddenly jump somewhere.' } },
        { t: 'RegDst in beq', bin: 'X is fine', why: 'It names a destination that is never written.', not: { 'Needs 0 or 1': 'RegWrite is 0 in beq, so the destination has no effect.' } }], end: 'Signals that change something need a value: RegWrite, MemWrite, MemRead, Branch.' }) },

    { move: 'check', title: 'Quick check', text: 'Choose, then say how sure you are.', ask: cards(['table', 'dontcare', 'aluop']) }
  ],
  cards: {
    opcode: { point: 'Main control reads only the opcode',
      q: 'Which signals differ between add and sub at the output of the main control unit?', options: [
        { t: 'None of them', ok: true, why: 'Both have opcode 0, so main control treats them the same. ALU control tells them apart.' },
        { t: 'Only ALUOp', why: 'ALUOp is 10 for both. The function code makes the difference later.' },
        { t: 'ALUOp and RegWrite', why: 'Both write a register, and both get ALUOp = 10.' }] },
    table: { point: 'The signals of an instruction follow from what it does',
      q: 'ALUSrc = 1, MemWrite = 1, RegWrite = 0, Branch = 0. Which instruction is running?', options: [
        { t: 'sw', ok: true, why: 'It adds an offset and writes memory, and no register changes.' },
        { t: 'lw', why: 'A load has MemRead = 1 and RegWrite = 1.' },
        { t: 'beq', why: 'A branch has Branch = 1 and ALUSrc = 0.' }] },
    dontcare: { point: 'X is allowed only for a choice that has no effect',
      q: 'Why can MemWrite never be X?', options: [
        { t: 'A 1 there would change memory', ok: true, why: 'So the control unit has to say 0 clearly for everything except a store.' },
        { t: 'Every instruction uses memory', why: 'Only loads and stores do. The others need MemWrite = 0 to leave it alone.' },
        { t: 'X is only used for 2-bit signals', why: 'RegDst and MemtoReg are 1-bit signals, and they’re X in sw.' }] },
    aluop: { point: 'ALUOp says add, subtract, or look at the function code',
      q: 'beq has no function code. How does the ALU know that it should subtract?', options: [
        { t: 'Main control sends ALUOp = 01', ok: true, why: '01 means subtract, whatever the last 6 bits are.' },
        { t: 'Its last 6 bits say subtract', why: 'In beq those bits are part of the immediate. They can be anything.' },
        { t: 'The ALU always subtracts first', why: 'It does one operation per cycle, the one ALU control tells it.' }] }
  },
  keep: 'R-type: RegDst 1, RegWrite 1, rest 0. lw: ALUSrc, MemtoReg, RegWrite, MemRead 1. sw: ALUSrc, MemWrite 1. beq: Branch 1.',
  recall: [
    ['Which signals can be X?', 'RegDst and MemtoReg, when RegWrite is 0. Never RegWrite, MemWrite, MemRead or Branch.'],
    ['ALUOp', '00 add for lw and sw, 01 subtract for beq, 10 read the function code for R-type. On your sheet, write the word: ADD, SUB, AND, OR or SLT.'],
    ['ALUOp or ALU operation?', 'ALUOp is 2 bits from main control. The ALU operation is 4 bits from ALU control.'],
    ['What main control reads', 'Only the opcode, bits 31 to 26.']],
  notes: [
    ['Added: four questions', 'Lecture 9 slides 63 and 64', 'The lecture lists the signals one by one. The questions are a way to find the values without learning the table by heart.'],
    ['Explained: X', 'Lecture 9 slides 89 and 92', 'The slides write X without a rule. The rule here: X only where the choice can’t change anything.'],
    ['Kept: ALUOp and function codes', 'Lecture 9 slides 65 and 66', 'Same codes. The 4-bit ALU operations are 0010 for ADD, 0110 for SUB and 0000 for AND.'],
    ['Word or bits on the sheet?', 'Lecture 9 slides 80 to 119', 'The solved slides write the operation as a word, and slide 119 says “Represent ALU operations symbolically”. So write ADD, SUB or X, and learn the bits for theory questions.']]
});
