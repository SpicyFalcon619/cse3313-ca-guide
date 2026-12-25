const FIELDS = ['op', 'rs', 'rt', 'rd', 'rest'];
lesson({
  id: 'mux', title: 'Three switches in the datapath', minutes: 10, needs: ['parts'], probe: 'alusrc',
  can: 'Set RegDst, ALUSrc and MemtoReg for any instruction, and say why.',
  terms: { MUX: 'Multiplexer: a switch that passes one of its inputs. A control signal of 0 passes input 0, and 1 passes input 1.', rt: 'Bits 20 to 16 of the instruction, the second register field.', rd: 'Bits 15 to 11 of the instruction, the third register field.' },
  steps: [
    { move: 'try', title: 'One input, two candidates',
      text: 'add needs a register as the second ALU input. lw needs the number from the instruction. There’s only one input on the ALU.',
      show: datapath('none'),
      ask: pick({ prompt: 'What solves this?', options: [
        { t: 'A switch in front of the ALU', ok: true, why: 'It lets one of the two through, and a control signal tells it which.' },
        { t: 'Joining both wires', why: 'Two values on one wire would clash, and the ALU would read nonsense.' },
        { t: 'A second ALU for lw', why: 'It would work, but it costs far more than a switch.' }] }) },

    { move: 'idea', title: '0 passes input 0, and 1 passes input 1',
      text: 'The switch is called a [[MUX]]. ALUSrc picks the second ALU input: 0 is the register, 1 is the extended immediate.',
      show: datapath('add'),
      ask: play({ frames: [
        { say: 'This is add $t0, $t1, $t2.', ask: { q: 'What’s ALUSrc?', card: 'alusrc', options: [{ t: '0', ok: true, why: 'Both operands are registers.' }, { t: '1', why: 'That would pick the immediate, and add doesn’t have one.' }] } },
        { set: { at: 'lw' }, say: 'Now it’s lw $t0, 8($s0).', ask: { q: 'What’s ALUSrc?', card: 'alusrc', options: [{ t: '1', ok: true, why: 'The 8 comes from the instruction.' }, { t: '0', why: 'That would add a register instead of the offset 8.' }] } },
        { set: { at: 'beq' }, say: 'And beq $t1, $t2, L.', ask: { q: 'What’s ALUSrc?', card: 'alusrc', options: [{ t: '0', ok: true, why: 'It compares two registers. The immediate is only for the branch address.' }, { t: '1', why: 'beq has an immediate, but the ALU has to compare the two registers.' }] } }], end: 'Ask what the ALU needs, not whether an immediate exists.' }) },

    { move: 'work', title: 'Where does the result go?',
      text: 'RegDst picks the field with the destination: 0 is [[rt]], 1 is [[rd]]. An R-type instruction has rd. An I-type has only rs and rt.',
      show: cells({ items: FIELDS, index: false, mark: { 2: 'on', 3: 'on' } }),
      ask: sort({ card: 'regdst', prompt: 'What’s RegDst?', bins: ['0', '1', 'X'], items: [
        { t: 'add $t0, $t1, $t2', bin: '1', why: 'It’s R-type, and its destination is in rd.', not: { 0: 'rt holds $t2 here, which is an operand.', X: 'It writes a register, so the choice matters.' } },
        { t: 'lw $t0, 8($s0)', bin: '0', why: 'It’s I-type, and $t0 is in rt.', not: { 1: 'An I-type instruction has no rd. Those bits belong to the immediate.', X: 'It writes a register, so the choice matters.' } },
        { t: 'sw $t0, 8($s0)', bin: 'X', why: 'It writes no register, so the destination doesn’t matter.', not: { 0: 'It would do no harm, but nothing is written. The exam wants X.', 1: 'It would do no harm, but nothing is written. The exam wants X.' } }], end: 'X means don’t care. It’s only for choices that can’t have an effect.' }) },

    { move: 'work', title: 'What is written back?',
      text: 'MemtoReg picks the value for the register: 0 is the ALU result, 1 is what memory gave.',
      show: datapath('lw'),
      ask: pick({ card: 'memtoreg', prompt: 'lw runs with MemtoReg = 0 by mistake. $s0 is 2000 and the offset is 8. What lands in $t0?', options: [
        { t: '2008, the address', ok: true, why: 'The ALU result goes straight to the register. The value from memory is ignored.' },
        { t: 'The value stored at 2008', why: 'That needs MemtoReg = 1, which passes the output of memory.' },
        { t: 'Nothing, $t0 keeps its value', why: 'RegWrite decides whether something is written. It’s still 1.' }] }) },

    { move: 'solved', title: 'All three for four instructions',
      text: 'add is done for you.',
      ask: fill({ card: 'memtoreg', head: ['', 'RegDst', 'ALUSrc', 'MemtoReg'], rows: [['add', '1', '0', '0'],
        ...[['lw', '0', '1', '1', 'It writes rt.', 'It adds the offset.', 'The value comes from memory.'], ['addi', '0', '1', '0', 'It’s I-type and writes rt.', 'It adds the immediate.', 'The sum comes from the ALU.'], ['sw', 'X', '1', 'X', 'It writes no register.', 'It adds the offset.', 'It writes no register.']].map(([n, a, b, c, wa, wb, wc]) => [n, ...[[a, wa, 'RegDst'], [b, wb, 'ALUSrc'], [c, wc, 'MemtoReg']].map(([v, w, s]) => ({ q: `${s} for ${n}?`, why: w, options: (s === 'ALUSrc' ? ['0', '1'] : ['0', '1', 'X']).map(t => ({ t, ok: t === v, why: t === v ? '' : w })) }))])], end: 'addi is lw without the trip to memory.' }) },

    { move: 'mistake', title: 'One value is wrong',
      ask: spot({ card: 'regdst', prompt: 'A student sets the signals for lw $t0, 8($s0).', lines: ['ALUSrc = 1, for the offset 8', 'RegDst = 1, because $t0 is written', 'MemtoReg = 1, the value is from memory'], wrong: 1,
        head: 'RegDst isn’t “write yes or no”.', why: 'It only chooses the field. In lw, $t0 is in rt, so RegDst = 0. Writing at all is RegWrite’s job.', check: { 0: 'The ALU adds the base and the immediate.', 2: 'Memory’s output has to reach the register.' } }) },

    { move: 'check', title: 'Quick check', text: 'Choose, then say how sure you are.', ask: cards(['alusrc', 'regdst', 'memtoreg']) }
  ],
  cards: {
    alusrc: { point: 'ALUSrc is 1 when the second ALU input is the immediate',
      q: 'Which instruction needs ALUSrc = 0, although it has an immediate field?', options: [
        { t: 'beq', ok: true, why: 'The ALU compares two registers. The immediate goes to the branch adder.' },
        { t: 'sw', why: 'It adds the offset to the base, so the immediate goes into the ALU: 1.' },
        { t: 'addi', why: 'It adds the immediate itself, so ALUSrc is 1.' }] },
    regdst: { point: 'RegDst chooses rt or rd as the destination field',
      q: 'addi $t0, $t1, 20 should write $t0. What’s RegDst?', options: [
        { t: '0, because $t0 is in rt', ok: true, why: 'I-type instructions keep their destination in rt.' },
        { t: '1, because a register is written', why: 'Writing is RegWrite. RegDst only says which field names the destination.' },
        { t: 'X, because there is no rd field', why: 'It does write a register, so the choice matters. It has to be rt.' }] },
    memtoreg: { point: 'MemtoReg chooses between the ALU result and memory for the write back',
      q: 'Which instruction needs MemtoReg = 1?', options: [
        { t: 'lw', ok: true, why: 'It’s the one that writes a value from memory into a register.' },
        { t: 'sw', why: 'It writes to memory. No register is written, so MemtoReg is X.' },
        { t: 'add', why: 'Its result comes from the ALU, so MemtoReg is 0.' }] }
  },
  recall: [
    ['RegDst', '0 picks rt, 1 picks rd. R-type uses 1, lw and addi use 0.'],
    ['ALUSrc', '0 picks the register, 1 picks the extended immediate. beq uses 0.'],
    ['MemtoReg', '0 writes the ALU result, 1 writes the memory output. Only lw uses 1.'],
    ['When is a signal X?', 'When its choice can’t have an effect, like RegDst in an instruction that writes no register.']],
  notes: [
    ['Explained: why beq uses ALUSrc = 0', 'Lecture 9 slides 42 to 44 and 92', 'It has an immediate, which makes many people choose 1. The immediate goes to the branch adder instead.'],
    ['Left out of the picture: upside-down input', 'Lecture 9 slide 50', 'In the lecture’s drawing the MemtoReg MUX has 1 on top and 0 below. My small picture has 0 on top. Copy the lecture’s version in the exam.'],
    ['Mine, not your teacher’s: the small drawing', 'Lecture 9 slide 69', 'It shows only the middle of the datapath, so that it fits on a phone.']]
});
