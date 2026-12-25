lesson({
  id: 'invent', title: 'The made-up instruction question', minutes: 13, needs: ['control', 'branch'], probe: 'start',
  can: 'Take an instruction you’ve never seen, and work out its hardware and its control signals.',
  terms: { shifter: 'Hardware that moves all bits left or right. Each place doubles or halves the number.' },
  steps: [
    { move: 'try', title: 'ds $s0, $s1, 1024. What is that?',
      text: 'From Fall 2025: “Add the value in $s1 and the offset, and store the result in $s0.” $s0 is in rt, $s1 in rs.',
      ask: pick({ prompt: 'What new hardware does it need?', options: [
        { t: 'None at all', ok: true, why: 'Register plus offset into rt is exactly addi. The strange name is the only new thing.' },
        { t: 'A second ALU', why: 'There’s one addition, and the ALU does it.' },
        { t: 'A path into data memory', why: '“Store in $s0” means a register here. Memory isn’t mentioned.' }] }) },

    { move: 'idea', title: 'Turn the sentence into one equation',
      text: 'Spring 2026: “Divide the offset, 255, by 64. Subtract the result from $s1. Read the value at that address into $s0.”',
      ask: pick({ card: 'start', prompt: 'Which equation says that?', options: [
        { t: '$s0 = Mem[$s1 − 255 ÷ 64]', ok: true, why: 'The brackets hold the address, and the value found there goes into $s0.' },
        { t: '$s0 = $s1 − Mem[255 ÷ 64]', why: 'That uses 255 ÷ 64 as the address. The address is the result of the subtraction.' },
        { t: 'Mem[$s0] = $s1 − 255 ÷ 64', why: 'That writes memory. The sentence reads memory and writes $s0.' }] }) },

    { move: 'work', title: 'Powers of two are shifts',
      text: 'Compare with lw: the address is almost the same, only the offset is divided first. A [[shifter]] can divide by 2, 4, 8 and so on.',
      ask: solve({ card: 'shift', given: 0, q: 'Work out 255 ÷ 64 the way the hardware does.', steps: [
        { name: 'Places to shift right', work: '64 = 2^6, so 6', num: 6, wrong: { 32: 'Halving 64 gives 32, but you need the power: 2 to which power is 64?', 8: '8 × 8 is 64, but shifting works with powers of two.' }, else: 'Count how often you can halve 64 until you reach 1.' },
        { name: 'Result', work: '3, and the rest is dropped', num: 3, wrong: { 3.98: 'A shift drops the remainder, so there are no decimals.', 4: 'A shift rounds down, never up.' }, else: 'How many whole times does 64 fit into 255?' }],
        end: 'So the address is $s1 − 3.' }) },

    { move: 'problem', title: 'Don’t break the old instructions',
      text: 'You put the shifter on the wire from the extended immediate to the ALU.',
      show: datapath('lw'),
      ask: pick({ card: 'newmux', prompt: 'What happens to lw $t0, 8($s0)?', options: [
        { t: 'Its offset is divided by 64 too', ok: true, why: 'The 8 becomes 0. So add a MUX that can go around the shifter, with a new control signal.' },
        { t: 'Nothing, lw doesn’t use that wire', why: 'It does. The offset takes exactly this way into the ALU.' },
        { t: 'It’s only a little slower', why: 'The value itself changes, so lw reads the wrong address.' }] }) },

    { move: 'solved', title: 'Now the signals for this ds',
      text: '$s0 = Mem[$s1 − 3]. The new signal is called DivOff: 1 uses the divided offset.',
      ask: fill({ card: 'signals', whole: true, head: ['Signal', 'lw', 'ds'], rows: [['RegDst', '0', '0', 'Its destination, $s0, is in rt.'], ['ALUSrc', '1', '1', 'The second input comes from the offset.'], ['MemtoReg', '1', '1', 'The value comes from memory.'], ['RegWrite', '1', '1', '$s0 is written.'], ['MemWrite', '0', '0', 'Memory is only read.'], ['DivOff', '0', '1', 'It needs the divided offset.']].map(([n, a, v, why]) => [n, a, { q: `${n} for ds?`, why, options: ['0', '1'].map(t => ({ t, ok: t === v, why: t === v ? '' : why })) }]).concat([['ALU does', 'ADD', { q: 'What does the ALU do for ds?', why: 'The divided offset is subtracted from $s1.', options: [{ t: 'ADD', why: 'lw adds. This one subtracts the divided offset.' }, { t: 'SUB', ok: true, why: '' }] }]]), end: 'Only two things differ from lw: DivOff and the ALU operation.' }) },

    { move: 'words', title: 'The recipe for all of them',
      ask: order({ card: 'start', prompt: 'Tap the steps in order.', items: [
        { t: 'Write the sentence as an equation', why: '-' },
        { t: 'Find the real instruction closest to it', why: 'You need the equation before you can compare.' },
        { t: 'List what is different', why: 'You need something to compare it with.' },
        { t: 'Add one part and a MUX for each difference', why: 'You don’t know the differences yet.' },
        { t: 'Name the new signals and fill in all values', why: 'The new parts come first, because each MUX brings a signal.' }],
        extra: [{ t: 'Draw a new datapath from nothing', why: 'You get the normal datapath. Change as little of it as you can.' }], end: 'The marks are for the new parts, the marked wires and the signals.' }) },

    { move: 'when', title: 'Which part do you need?',
      ask: sort({ card: 'part', prompt: 'What does the question need?', bins: ['Shift left', 'Shift right', 'MUX at the PC'], items: [
        { t: 'Multiply $s1 by 8 first', bin: 'Shift left', why: '8 is 2 to the power 3, so shift left by 3.', not: { 'Shift right': 'A right shift divides.', 'MUX at the PC': 'The PC isn’t involved in this part.' } },
        { t: 'Divide the offset by 4', bin: 'Shift right', why: '4 is 2 to the power 2, so shift right by 2.', not: { 'Shift left': 'A left shift multiplies.', 'MUX at the PC': 'The offset is a number for the ALU here.' } },
        { t: 'Then continue at the address in $s2', bin: 'MUX at the PC', why: 'The PC needs a new source, a register.', not: { 'Shift left': 'The address is ready to use, so nothing is multiplied.', 'Shift right': 'The address is ready to use, so nothing is divided.' } },
        { t: 'Multiply the sum by 64', bin: 'Shift left', why: '64 is 2 to the power 6. It goes behind the ALU.', not: { 'Shift right': 'A right shift divides.', 'MUX at the PC': 'The sum is data or an address for memory.' } }], end: 'Each new part comes with a MUX, so the old path still works.' }) },

    { move: 'mistake', title: 'An answer that loses marks',
      ask: spot({ card: 'newmux', prompt: '$s0 = Mem[($s1 + $s2) × 64], all three in registers, $s0 in rd.', lines: ['Closest real instruction: lw', 'Shift left by 6 behind the ALU, plus a MUX', 'RegDst = 0, as in lw'], wrong: 2,
        head: 'Read where the question puts $s0.', why: 'It’s in rd here, so RegDst = 1. ALUSrc is 0 as well, because both operands are registers.', check: { 0: 'It loads from an address, like lw.', 1: '64 is 2 to the power 6, and the sum is multiplied after the addition.' } }) },

    { move: 'alone', title: 'A new one, written out',
      text: 'xs $s0, $s1, $s2. Multiply $s1 by 4 and add $s2. Store the result in $s0. $s0 is in rd, $s1 in rs, $s2 in rt.',
      ask: write({ q: 'Write the equation, the new hardware and the control signals.', source: 'Mine, in the style of the past finals.', model: '$s0 = $s1 × 4 + $s2. The closest instruction is add. New: a shift left by 2 on Read data 1 and a MUX in front of the first ALU input, with a new signal, for example ShiftA = 1. RegDst = 1, ALUSrc = 0, MemtoReg = 0, RegWrite = 1, MemRead = 0, MemWrite = 0, Branch = 0. The ALU does ADD, and the next PC is PC + 4.',
        points: ['Equation: $s0 = $s1 × 4 + $s2, closest to add.', 'Shift left by 2 on the way from $s1 to the ALU.', 'A MUX around the shifter, with its own signal set to 1.', 'RegDst 1, ALUSrc 0, MemtoReg 0, RegWrite 1, the rest 0, ALU: ADD.'] }) },

    { move: 'check', title: 'Quick check', text: 'Choose, then say how sure you are.', ask: cards(['shift', 'newmux', 'signals']) }
  ],
  cards: {
    start: { point: 'Start by writing the instruction as one equation',
      q: '“Add $s1 and $s2. Read the value at that address and write it into $s0.” Which real instruction is closest?', options: [
        { t: 'lw', ok: true, why: 'It also reads memory at a calculated address and writes a register.' },
        { t: 'add', why: 'It adds two registers, but the sum itself would be written. Here it’s an address.' },
        { t: 'sw', why: 'That writes memory. This one reads it.' }] },
    shift: { point: 'Multiplying or dividing by a power of two is a shift',
      make: r => { const k = 1 + Math.floor(r() * 6), up = r() < .5; return { q: `An instruction has to ${up ? 'multiply' : 'divide'} a value by ${2 ** k}. By how many places do you shift it ${up ? 'left' : 'right'}?`, num: k, wrong: k > 2 ? { [2 ** k / 2]: `Shifting by ${2 ** (k - 1)} places would be far too much. Find the power of two.` } : {}, else: `2 to which power is ${2 ** k}?`, why: `2^${k} = ${2 ** k}.` }; } },
    newmux: { point: 'New hardware gets a MUX, so that old instructions still work',
      q: 'You add a shifter before the first ALU input for a new instruction. Why do you need a MUX as well?', options: [
        { t: 'So other instructions can go around it', ok: true, why: 'With the new signal at 0, the unshifted value still reaches the ALU.' },
        { t: 'So the shifter knows how far to shift', why: 'The shift is fixed in the hardware. The MUX chooses between shifted and unshifted.' },
        { t: 'So the ALU gets both values at once', why: 'A MUX passes only one of its inputs.' }] },
    signals: { point: 'The signals follow from the equation, field by field',
      q: 'A new instruction does Mem[$s0] = $s1 + 1024, and nothing else. What’s RegWrite?', options: [
        { t: '0', ok: true, why: 'The result goes to memory, so no register may change.' },
        { t: '1', why: '$s0 only holds the address. The value lands in memory.' },
        { t: 'X', why: 'RegWrite is never X. A 1 by accident would overwrite a register.' }] },
    part: { point: 'If the PC gets a new source, add a MUX in front of it',
      q: 'A made-up instruction ends with “the PC is updated with the address in $s2”. What do you add?', options: [
        { t: 'A MUX before the PC, fed by $s2', ok: true, why: 'With the new signal at 1, the register’s value becomes the next PC.' },
        { t: 'A shift left by 2 on $s2', why: 'That’s for branch offsets and jump fields. A register already holds a full address.' },
        { t: 'Nothing, Branch = 1 does that', why: 'Branch picks PC + 4 plus an offset. It can’t bring in a register’s value.' }] }
  },
  recall: [
    ['First step for a made-up instruction', 'Write it as one equation, then find the closest real instruction.'],
    ['× 8 and ÷ 64 in hardware', 'Shift left by 3, shift right by 6. The remainder is dropped.'],
    ['Why a MUX with every new part?', 'So the old instructions can go around it. Its new signal is 0 for them.'],
    ['Three things to write down', 'The new hardware, the marked wires and all control signals, with X where nothing is written.']],
  notes: [
    ['Kept: both ds questions', 'Lecture 9 slides 103 to 110', 'Same names, but two different instructions in two papers. The answers follow the lecture’s solutions.'],
    ['Added: a recipe', 'Lecture 9 slides 103 to 118', 'The lecture solves each question. The five steps are what the solutions have in common.'],
    ['Left out on purpose: Assignment 01', 'Lecture 9 slide 119', 'It’s still open, so none of its instructions are solved here.'],
    ['Mine, not your teacher’s: xs', 'Lecture 9 slides 103 to 118', 'Made up, so that you have one you haven’t seen solved.']]
});
