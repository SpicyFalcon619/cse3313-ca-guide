lesson({
  id: 'branch', title: 'Where does the PC go next?', minutes: 10, needs: ['control'], probe: 'target',
  can: 'Work out branch offsets, branch targets and jump targets, and say whether a branch is taken.',
  terms: { offset: 'The distance to the target, counted in instructions from PC + 4.', Zero: 'An ALU output that is 1 when the result is 0.' },
  steps: [
    { move: 'try', title: 'Counting to the label',
      text: 'The branch sits at 1000 and its label at 1016. The hardware counts from the <b>next</b> instruction, at 1004.',
      show: cells({ items: ['beq', 'add', 'sub', 'or', 'L: lw'], index: false, mark: { 0: 'on', 4: 'done' } }),
      ask: pick({ prompt: 'Which number does the branch store?', options: [
        { t: '3', ok: true, why: 'From 1004 to 1016 is 12 bytes, which is 3 instructions.' },
        { t: '4', why: 'That counts from the branch itself. By then the PC already points to 1004.' },
        { t: '12', why: 'That’s the distance in bytes. It’s stored in instructions, so divide by 4.' }] }) },

    { move: 'idea', title: 'Store the distance, not the address',
      text: 'The assembler stores the [[offset]]. The hardware turns it back into an address. This one is Fall 2025, Q1(d).',
      show: html('<p class="formula">{{"offset" = ("target" - ("PC" + 4))/4}}</p>'),
      ask: solve({ card: 'offset', given: 0, q: 'A beq at address 440 goes to the instruction at 1004. Find the offset.', steps: [
        { name: 'PC + 4', work: '440 + 4 = 444', num: 444, else: 'Add 4 to the address of the branch.' },
        { name: 'Distance in bytes', work: '1004 − 444 = 560', num: 560, wrong: { 564: 'That’s measured from the branch. Measure from PC + 4.' }, else: 'Take PC + 4 away from the target.' },
        { name: 'Offset', work: '560 ÷ 4 = 140', num: 140, wrong: { 141: 'That’s measured from the branch. Measure from PC + 4.', 2240: 'That multiplies by 4. The assembler divides.' }, else: 'Divide the bytes by 4.' }],
        end: 'Check it: 444 + 140 × 4 = 1004.',
        make: r => { const p = 4 * (50 + Math.floor(r() * 300)), k = 3 + Math.floor(r() * 60), t = p + 4 + 4 * k; return { q: `A beq at address ${p} goes to address ${t}. Find the offset.`, steps: [{ name: 'PC + 4', work: `${p} + 4 = ${p + 4}`, num: p + 4, else: 'Add 4 to the address of the branch.' }, { name: 'Offset', work: `(${t} − ${p + 4}) ÷ 4 = ${k}`, num: k, wrong: { [k + 1]: 'That’s measured from the branch. Measure from PC + 4.' }, else: 'Take PC + 4 away from the target, then divide by 4.' }] }; } }) },

    { move: 'work', title: 'Two conditions, one gate',
      text: 'beq subtracts the registers. The branch is taken only if Branch <b>and</b> [[Zero]] are both 1.',
      show: table({ head: ['', '$t1', '$t2'], rows: [['Case 1', '10', '10'], ['Case 2', '10', '20']] }),
      ask: play({ frames: [
        { say: 'Case 1: the ALU works out 10 − 10.', ask: { q: 'What’s Zero?', card: 'taken', num: 1, wrong: { 0: 'The result is 0, and that makes Zero 1. Read it as “is the result zero?”' } } },
        { say: 'Branch AND Zero is 1, so the next PC is the target, 1016. Now case 2: 10 − 20.', ask: { q: 'The beq is at 1000. What’s the next PC?', card: 'taken', num: 1004, wrong: { 1016: 'The result is −10, so Zero is 0 and the branch isn’t taken.' }, else: 'Zero is 0, so the PC just moves on.' } },
        { say: 'Now an add at 1000 whose result happens to be 0.', ask: { q: 'What’s the next PC?', card: 'taken', num: 1004, wrong: { 1016: 'Zero is 1, but Branch is 0 for add. The gate needs both.' }, else: 'Look at both inputs of the gate.' } }], end: 'The target is always worked out. The gate decides whether it’s used.' }) },

    { move: 'work', title: 'A jump stores more of the address',
      text: 'j has a 26-bit field. It leaves out the last two bits, because instruction addresses always end in 00.',
      ask: solve({ card: 'jump', given: 0, q: 'j LABEL sits at 1000, and LABEL is 2000.', steps: [
        { name: 'Stored in the field', work: '2000 ÷ 4 = 500', num: 500, wrong: { 249: 'That’s a branch offset. A jump doesn’t count from PC + 4.', 2000: 'The last two bits are left out, so divide by 4.' }, else: 'Divide the target by 4.' },
        { name: 'The hardware rebuilds it', work: '500 × 4 = 2000', num: 2000, else: 'Shifting left by 2 multiplies by 4.' }],
        end: 'That makes 28 bits. The top 4 bits are copied from PC + 4.' }) },

    { move: 'when', title: 'Which path does the PC take?',
      ask: sort({ card: 'next', prompt: 'How is the next PC found?', bins: ['PC + 4', 'PC + 4 + offset × 4', 'Field × 4'], items: [
        { t: 'beq with unequal registers', bin: 'PC + 4', why: 'Zero is 0, so the branch isn’t taken.', not: { 'PC + 4 + offset × 4': 'That’s for a branch that is taken. Here Zero is 0.', 'Field × 4': 'That’s how j does it.' } },
        { t: 'bne with unequal registers', bin: 'PC + 4 + offset × 4', why: 'bne branches when Zero is 0.', not: { 'PC + 4': 'bne is the opposite of beq: it branches when they differ.', 'Field × 4': 'bne is I-type. It has an offset, not a jump field.' } },
        { t: 'j LABEL', bin: 'Field × 4', why: 'And the top 4 bits come from PC + 4.', not: { 'PC + 4': 'A jump has no condition. It always goes.', 'PC + 4 + offset × 4': 'A jump rebuilds an address instead of adding a distance.' } },
        { t: 'sw $t0, 8($s0)', bin: 'PC + 4', why: 'It’s neither a branch nor a jump.', not: { 'PC + 4 + offset × 4': 'Its offset is for a data address, not for the PC.', 'Field × 4': 'Only a jump has that field.' } }], end: 'bne needs one extra piece: Zero has to be turned around before the gate.' }) },

    { move: 'mistake', title: 'Off by one',
      ask: spot({ card: 'target', prompt: 'A beq at address 2000 has offset 5 and is taken.', lines: ['Offset in bytes: 5 × 4 = 20', 'Target: 2000 + 20 = 2020'], wrong: 1,
        head: 'It starts from the branch itself.', why: 'The distance counts from PC + 4: 2004 + 20 = 2024.', check: { 0: 'The offset counts instructions of 4 bytes.' } }) },

    { move: 'check', title: 'Quick check', text: 'Choose, then say how sure you are.', ask: cards(['target', 'taken', 'jump']) }
  ],
  cards: {
    offset: { point: 'Offset is the distance from PC + 4, divided by 4',
      make: r => { const p = 4 * (100 + Math.floor(r() * 200)), k = 2 + Math.floor(r() * 30); return { q: `A beq is at ${p} and its label is at ${p + 4 + 4 * k}. What’s in the immediate field?`, num: k, wrong: { [k + 1]: 'That’s measured from the branch. Measure from PC + 4.', [4 * k]: 'That’s in bytes. Divide by 4.' }, else: 'Take PC + 4 away from the label, then divide by 4.', why: `(${p + 4 + 4 * k} − ${p + 4}) ÷ 4 = ${k}.` }; } },
    target: { point: 'Branch target is PC + 4 plus offset times 4',
      make: r => { const p = 4 * (100 + Math.floor(r() * 200)), k = 2 + Math.floor(r() * 20); return { q: `A beq at address ${p} has offset ${k}, and the branch is taken. What’s the next PC?`, num: p + 4 + 4 * k, wrong: { [p + 4 * k]: 'Count from PC + 4, not from the branch.', [p + 4 + k]: 'The offset counts instructions. Multiply it by 4.' }, else: 'PC + 4, plus 4 times the offset.', why: `${p} + 4 + ${k} × 4 = ${p + 4 + 4 * k}.` }; } },
    taken: { point: 'A branch is taken when Branch AND Zero is 1',
      q: 'sub $t0, $t1, $t2 gives 0, so Zero is 1. Why doesn’t the processor jump?', options: [
        { t: 'Branch is 0 for sub', ok: true, why: 'The AND gate needs both inputs to be 1.' },
        { t: 'Zero is ignored in R-type', why: 'Zero still reaches the gate. It’s Branch = 0 that stops it.' },
        { t: 'No target is worked out', why: 'The branch adder always works something out. The result just isn’t used.' }] },
    jump: { point: 'j stores the target divided by 4 and copies the top 4 bits of PC + 4',
      make: r => { const t = 4 * (300 + Math.floor(r() * 700)); return { q: `What number does j store in its 26-bit field to reach address ${t}? The jump itself is at 1000.`, num: t / 4, wrong: { [(t - 1004) / 4]: 'That’s a branch offset. A jump doesn’t count from PC + 4.', [t]: 'The last two bits are always 00, so they’re left out.' }, else: 'Divide the target by 4.', why: `${t} ÷ 4 = ${t / 4}.` }; } },
    next: { point: 'bne is taken when Zero is 0',
      q: 'bne $t1, $t2, L runs with $t1 = 10 and $t2 = 10. What happens?', options: [
        { t: 'It’s not taken: PC + 4', ok: true, why: 'The registers are equal, so Zero is 1, and bne needs 0.' },
        { t: 'It’s taken, because Zero is 1', why: 'That’s the rule for beq. bne branches when the registers differ.' },
        { t: 'It’s taken, because Branch is 1', why: 'Branch alone isn’t enough. The comparison has to agree.' }] }
  },
  recall: [
    ['Branch offset', 'Target minus (PC + 4), divided by 4.'],
    ['Branch target', 'PC + 4, plus the offset times 4.'],
    ['When is beq taken?', 'When Branch AND Zero is 1. For bne, Zero has to be 0.'],
    ['Jump target', 'Top 4 bits of PC + 4, then the 26-bit field, then 00.']],
  notes: [
    ['Kept: both worked examples', 'Lecture 9 slides 54 to 105', 'The branch from 1000 to 1016, the jump to 2000 and the Fall 2025 question use the lecture’s numbers.'],
    ['Added: an add with result 0', 'Lecture 9 slides 58 to 62', 'It shows why the gate needs Branch as well as Zero.'],
    ['Explained: bne', 'Lecture 9 slide 93', 'The lecture adds a signal called BranchNE. It’s 1 for bne and picks the turned-around Zero.'],
    ['Mine, not your teacher’s: the instructions between', 'Lecture 9 slide 54', 'The add, sub and or between the branch and its label are only there to be counted.']]
});
