guide({
  id: 'cse3313-final', title: 'Architecture final lessons', page: 'CSE 3313 final lessons', source: 'slides',
  about: 'The single-cycle datapath, from the clock to made-up instructions. You predict first, then see why.',
  exam: {
    about: 'Real past questions where it says so, and new ones in the same style. Do them on paper first.',
    questions: [
      { id: 'time', name: 'Running time of a loop', from: 'Spring 2026, Question 2(a)', lesson: 'cycle',
        q: 'IF takes 100 ns, ID 120, EX 200, MEM 180 and WB 150. The array {5, 8, 16} starts at the address in $s1. Find the running time on a single-cycle processor.',
        show: code({ text: 'addi $s0, $zero, 2\naddi $s1, $zero, 1000\nLOOP:\nsll $s0, $s0, 1\nlw $t0, 0($s1)\naddi $s1, $s1, 4\nbne $s0, $t0, LOOP' }),
        model: 'The clock fits lw: 100 + 120 + 200 + 180 + 150 = 750 ns. Before the loop, 2 instructions run. In round 1, $s0 = 4 and $t0 = 5, so the loop goes on. In round 2, $s0 = 8 and $t0 = 8, so it stops. That’s 2 + 4 × 2 = 10 instructions, and 10 × 750 = 7500 ns.',
        points: [['Clock cycle 750 ns, from lw', 1], ['10 instructions run', 1], ['7,500 ns', 1]] },
      { id: 'signals', name: 'Signals with reasons', from: 'Written for this guide', lesson: 'control',
        q: 'Give RegDst, ALUSrc, MemtoReg, RegWrite, MemRead, MemWrite and Branch for sw $t0, 8($s0). Explain every X.',
        model: 'RegDst = X, ALUSrc = 1, MemtoReg = X, RegWrite = 0, MemRead = 0, MemWrite = 1, Branch = 0. RegDst chooses the destination register and MemtoReg chooses the value written into it. sw writes no register, so neither choice has any effect.',
        points: [['ALUSrc 1 and MemWrite 1', 1], ['RegWrite, MemRead and Branch 0', 1], ['RegDst and MemtoReg X, because no register is written', 2]] },
      { id: 'offset', name: 'A branch offset', from: 'Fall 2025, Question 1(d)(i)', lesson: 'branch',
        q: 'A beq is at 440. If the condition is true, the instruction at 1004 runs next. Write the branch instruction and explain.',
        model: 'The next instruction is at 444. The offset is (1004 − 444) ÷ 4 = 140. The instruction is beq $t0, $t1, LABEL, with LABEL at 1004 and 140 in the immediate field. The question names no registers, so $t0 and $t1 are an assumption. Check: 444 + 140 × 4 = 1004.',
        points: [['Counts from 444, the next instruction', 1], ['Offset 140', 1], ['The instruction, with the registers stated as an assumption', 1]] },
      { id: 'ds', name: 'A made-up load', from: 'Spring 2026, Question 1(b)', lesson: 'invent',
        q: 'ds $s0, $s1, 255: divide the offset by 64 and subtract the result from $s1. Read the value at that address into $s0. $s0 is in rt, $s1 in rs. Give the new hardware and the control values.',
        model: '$s0 = Mem[$s1 − 3], because 255 ÷ 64 is 3 with the rest dropped. New: a shift right by 6 on the extended immediate, and a MUX with a new signal DivOff = 1. RegDst = 0, ALUSrc = 1, MemtoReg = 1, RegWrite = 1, MemRead = 1, MemWrite = 0, Branch = 0. The ALU does SUB, and the next PC is PC + 4.',
        points: [['Shift right by 6', 1], ['A MUX with a new signal, set to 1', 1], ['The ALU subtracts', 1], ['The remaining signals as for lw', 2]] },
      { id: 'cat', name: 'A made-up load with registers', from: 'Fall 2024, Question 1(a)', lesson: 'invent',
        q: 'cat $s0, $s1, $s2: add $s1 and $s2, multiply the sum by 64, and read the value at that address into $s0. $s1, $s2 and $s0 are in rs, rt and rd. Give the new hardware and the control values.',
        model: '$s0 = Mem[($s1 + $s2) × 64]. New: a shift left by 6 behind the ALU, and a MUX in front of the memory address with a new signal, for example ShiftAddr = 1. RegDst = 1, ALUSrc = 0, MemtoReg = 1, RegWrite = 1, MemRead = 1, MemWrite = 0, Branch = 0. The ALU does ADD, and the next PC is PC + 4.',
        points: [['Shift left by 6 behind the ALU', 1], ['A MUX at the memory address with a new signal', 1], ['RegDst 1 and ALUSrc 0', 1], ['MemRead, MemtoReg and RegWrite 1, the rest 0', 2]] }]
  },
  notes: {
    lead: 'Every fix and addition, with its slide. The numbers in Lecture 9 that are used here all check out.',
    list: [
      ['Left out: titles and repeats', 'Lecture 9, eight slides', 'Slides 1, 15, 31, 68, 81, 82, 94 and 95 announce a topic, or ask for practice that the lessons cover.'],
      ['Left out: every wire of add, step by step', 'Lecture 9 slides 70 to 80', 'The Instructions chapter of this guide already lights up each stage on the full diagram. Use it next to these lessons.'],
      ['Still to come: pipelining and cache', 'past finals, Questions 2 and 3', 'They’ll be added after those lectures.']],
    sources: 'The lessons follow Lecture 9 by Mabsur Fatin Bin Hossain and Final Content 01 by Tasmin Sanjida, both UIU. The slides follow <i>Computer Organization and Design</i> by Patterson and Hennessy.'
  }
});
