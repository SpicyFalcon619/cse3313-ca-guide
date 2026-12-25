const T = { IF: 100, ID: 120, EX: 200, MEM: 180, WB: 150 };
lesson({
  id: 'cycle', title: 'One long clock cycle', minutes: 9, needs: [], probe: 'clock',
  can: 'Find the clock cycle and the running time of a program on a single-cycle processor.',
  terms: { 'clock cycle': 'The time between two ticks of the clock. A register can change once per tick.', 'single-cycle': 'Every instruction starts and finishes within one clock cycle.' },
  steps: [
    { move: 'try', title: 'One clock for everyone',
      text: 'In a [[single-cycle]] processor every instruction gets exactly one [[clock cycle]]. An add needs 570 ns. A lw needs 750 ns.',
      show: bars({ rows: [{ n: 'beq', v: 420 }, { n: 'add', v: 570 }, { n: 'sw', v: 600 }, { n: 'lw', v: 750, kind: 'on' }], unit: 'ns' }),
      ask: pick({ prompt: 'How long must the clock cycle be?', options: [
        { t: '570 ns', why: 'Then lw would be cut off before its value reaches the register.' },
        { t: '750 ns', ok: true, why: 'The slowest instruction has to fit. Everything faster waits for the rest of the cycle.' },
        { t: '585 ns', why: 'That’s the average. A lw still wouldn’t fit.' }] }) },

    { move: 'idea', title: 'Slowest instruction, then multiply',
      text: 'The clock fits the slowest instruction, usually lw, because it uses every stage. All instructions cost that much.',
      show: html('<p class="formula">{{"time" = "instructions" xx "cycle"}}</p>'),
      ask: solve({ card: 'time', given: 0, q: 'IF takes 100 ns, ID 120, EX 200, MEM 180 and WB 150. A program runs 10 instructions. How long does it take?', steps: [
        { name: 'Clock cycle', work: '100 + 120 + 200 + 180 + 150 = 750', num: 750, unit: 'ns', wrong: { 570: 'That’s an add, without MEM. The clock has to fit lw.', 200: 'That’s the longest stage, which sets the clock of a pipeline. Here one cycle holds all stages.' }, else: 'Add up every stage that lw uses.' },
        { name: 'Running time', work: '10 × 750 = 7500', num: 7500, unit: 'ns', else: 'Multiply the instructions by the clock cycle.' }],
        end: 'It stays 750 ns even if the program has no lw. The hardware must be ready for one.',
        make: r => { const s = [100, 120, 200, 160, 140].map(x => x + 10 * Math.floor(r() * 5)), n = 4 + Math.floor(r() * 9), c = s.reduce((a, b) => a + b, 0); return { q: `IF ${s[0]} ns, ID ${s[1]}, EX ${s[2]}, MEM ${s[3]}, WB ${s[4]}. ${n} instructions run. How long does it take?`, steps: [{ name: 'Clock cycle', work: `${s.join(' + ')} = ${c}`, num: c, unit: 'ns', else: 'Add up every stage that lw uses.' }, { name: 'Running time', work: `${n} × ${c} = ${n * c}`, num: n * c, unit: 'ns', else: 'Multiply the instructions by the clock cycle.' }] }; } }) },

    { move: 'problem', title: 'Why so many adders?',
      text: 'While lw runs, the processor needs PC + 4 and also the address, base plus offset.',
      ask: pick({ card: 'hardware', prompt: 'Why can’t the ALU do both?', options: [
        { t: 'Both are needed in the same cycle', ok: true, why: 'One unit gives one result per cycle. So PC + 4 gets an adder of its own.' },
        { t: 'The ALU can’t add addresses', why: 'It can. For lw it adds the base and the offset, which is an address.' },
        { t: 'PC + 4 is too large for it', why: 'Both are 32-bit numbers, and the ALU works on 32 bits.' }] }) },

    { move: 'when', title: 'Three ways to run instructions',
      ask: sort({ card: 'styles', prompt: 'Which kind of processor is it?', bins: ['Single-cycle', 'Multi-cycle', 'Pipelined'], items: [
        { t: 'One ALU finds PC + 4 first, and the address in a later cycle', bin: 'Multi-cycle', why: 'Short steps in separate cycles let one unit be used again.', not: { 'Single-cycle': 'It has only one cycle, so it needs a separate unit for each job.', Pipelined: 'Its stages are all busy at once, so they can’t share one ALU this way.' } },
        { t: 'While one instruction executes, the next is being decoded', bin: 'Pipelined', why: 'Instructions overlap, each in a different stage.', not: { 'Single-cycle': 'The next instruction starts only after this one is finished.', 'Multi-cycle': 'It also finishes one instruction before the next one starts.' } },
        { t: 'A beq takes exactly as long as a lw', bin: 'Single-cycle', why: 'Every instruction takes one cycle, as long as the slowest.', not: { 'Multi-cycle': 'There a beq uses fewer steps, so it finishes earlier.', Pipelined: 'What makes a pipeline special is the overlap. One long cycle for everything is the single-cycle design.' } }], end: 'Single-cycle is the simplest to design and wastes the most time.' }) },

    { move: 'solved', title: 'A past final: which lines run?',
      text: 'From Fall 2025, Q2(c). Count the instructions that really run.',
      show: code({ text: 'addi $s1, $zero, 16\naddi $s2, $zero, 1\naddi $s3, $zero, 0\nLOOP:\nslt $t0, $s1, $s2\nbeq $t0, $zero, END\nadd $t1, $t0, $s0\nsw $t1, 0($s3)\nsll $s2, $s2, 1\nsrl $s1, $s1, 1\nEND:\nsw $s3, 0($t4)' }),
      ask: solve({ card: 'count', given: 0, q: 'lw needs 100 + 120 + 120 + 220 + 160 + 190 ns in this paper.', steps: [
        { name: 'Value of $t0', work: '16 < 1 is false, so 0', q: 'What does slt put in $t0?', num: 0, wrong: { 1: 'slt asks if $s1 is less than $s2. 16 isn’t less than 1.' }, else: 'slt gives 1 or 0.' },
        { name: 'Instructions that run', work: '3 + 2 + 1 = 6', num: 6, wrong: { 10: 'The branch is taken, so the four lines after it never run.', 7: 'A label isn’t an instruction.', 5: 'The sw after END runs too.' }, else: 'Three before the loop, then follow the branch.' },
        { name: 'Clock cycle', work: '100 + 120 + 120 + 220 + 160 + 190 = 910', num: 910, unit: 'ns', else: 'Add the six stages of lw.' },
        { name: 'Running time', work: '6 × 910 = 5460', num: 5460, unit: 'ns', else: 'Multiply the instructions by the clock cycle.' }],
        end: 'It looks like a loop, but nothing ever jumps back to it.' }) },

    { move: 'mistake', title: 'Find the wrong step',
      ask: spot({ card: 'clock', prompt: 'IF 100, ID 100, EX 200, memory read 150, memory write 160, WB 100. All in ns.', lines: ['sw uses 100 + 100 + 200 + 160 = 560', 'lw uses 100 + 100 + 200 + 150 + 100 = 650', 'Clock = all six stages = 810'], wrong: 2,
        head: 'No instruction uses both memory stages.', why: 'lw reads and sw writes. The slowest single instruction is lw, so the clock is 650.', check: { 0: 'sw writes memory and has no write back.', 1: 'lw reads memory and writes back to a register.' } }) },

    { move: 'check', title: 'Quick check', text: 'Choose, then say how sure you are.', ask: cards(['clock', 'count', 'time']) }
  ],
  cards: {
    clock: { point: 'The clock cycle of a single-cycle processor fits the slowest instruction',
      q: 'A program on a single-cycle processor contains only add instructions. What sets the clock cycle?', options: [
        { t: 'The time that lw would need', ok: true, why: 'The clock is part of the hardware, which must be able to run lw at any moment.' },
        { t: 'The time that add needs', why: 'The clock doesn’t change with the program. It’s built for the slowest instruction.' },
        { t: 'The time of the longest stage', why: 'That’s the rule for a pipeline. Here one cycle holds all the stages.' }] },
    time: { point: 'Running time is instructions that run times the clock cycle',
      make: r => { const n = 5 + Math.floor(r() * 16), c = 600 + 50 * Math.floor(r() * 7); return { q: `A single-cycle processor needs ${c} ns for lw and ${c - 200} ns for add. A program runs ${n} add instructions. How many ns does it take?`, num: n * c, wrong: { [n * (c - 200)]: 'Each add still waits for the full clock cycle, set by lw.' }, else: 'Multiply the instructions by the clock cycle, which is set by lw.', why: `${n} × ${c} = ${n * c}.` }; } },
    count: { point: 'Count the instructions that run, not the lines on the page',
      make: r => { const b = 2 + Math.floor(r() * 3), k = 3 + Math.floor(r() * 3), n = 2 + Math.floor(r() * 4); return { q: `A program has ${b} instructions, then a loop of ${k} instructions that runs ${n} times, then 1 more instruction. How many instructions run?`, num: b + k * n + 1, wrong: { [b + k + 1]: 'That counts each line once. The loop body runs again each round.' }, else: 'Lines before the loop, plus body times rounds, plus the last one.', why: `${b} + ${k} × ${n} + 1 = ${b + k * n + 1}.` }; } },
    hardware: { point: 'Work done in the same cycle needs separate units',
      q: 'Why does the single-cycle datapath have separate instruction and data memories?', options: [
        { t: 'lw needs both in the same cycle', ok: true, why: 'It fetches the instruction and reads its data before the cycle ends.' },
        { t: 'Data doesn’t fit into the first one', why: 'Size isn’t the reason. Real programs keep both in one main memory.' },
        { t: 'Instructions are longer than data', why: 'Both are 32 bits wide here. The reason is timing.' }] },
    styles: { point: 'Single-cycle, multi-cycle and pipelined differ in how work is spread over cycles',
      q: 'In which design are several instructions in progress at the same moment?', options: [
        { t: 'Pipelined', ok: true, why: 'Each stage works on a different instruction.' },
        { t: 'Multi-cycle', why: 'It splits an instruction into steps, but finishes it before starting the next.' },
        { t: 'Single-cycle', why: 'One instruction has the whole processor for the whole cycle.' }] }
  },
  recall: [
    ['Clock of a single-cycle processor', 'The time of the slowest instruction, usually lw, even if the program never uses it.'],
    ['Running time', 'Instructions that really run, times the clock cycle.'],
    ['Three designs', 'Single: one long cycle. Multi: several short cycles, hardware reused. Pipelined: stages overlap.']],
  notes: [
    ['Added: running time questions', 'Lecture 9 slide 3', 'The slide says all instructions take the same time. Every one of the five latest finals asks you to calculate with it, so it’s here.'],
    ['Question for your teacher', 'Fall 2025, Q2(c)', 'Some solutions add up each instruction’s own stages, which gives a smaller number. This lesson follows the lecture: every instruction costs the full cycle.'],
    ['Mine, not your teacher’s: the stage times', 'Lecture 9 slides 3 to 8', 'The first times are from the Spring 2026 final. The times in “Find the wrong step” are made up.']]
});
