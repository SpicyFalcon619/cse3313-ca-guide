lesson({
  id: 'parts', title: 'What each part does', minutes: 10, needs: ['cycle'], probe: 'number',
  can: 'Follow an instruction through the parts, and keep numbers, values and addresses apart.',
  terms: { PC: 'Program counter: the register that holds the address of the current instruction.', 'register file': 'The 32 registers. It can read two and write one in the same cycle.', 'sign extension': 'Filling the 16 new bits with copies of the leftmost bit, so the value stays the same.' },
  steps: [
    { move: 'try', title: 'Five bits or thirty-two?',
      text: 'For add $t0, $t1, $t2 the [[register file]] is told which registers to read. $t1 is register number 9, and it holds 10.',
      ask: pick({ prompt: 'What goes into “Read register 1”?', options: [
        { t: '9, the register’s number', ok: true, why: 'The input says which register, in 5 bits. The value 10 comes out on the other side.' },
        { t: '10, the register’s value', why: 'The value is what you get out. To ask for it you send the register’s number.' },
        { t: '1000, the address', why: 'Registers have numbers, not memory addresses.' }] }) },

    { move: 'idea', title: 'Every instruction starts the same way',
      text: 'The [[PC]] sends its address to instruction memory. At the same moment an adder works out PC + 4.',
      show: flow({ nodes: { pc: 'PC', im: 'Instruction memory', ad: 'Adder, + 4' }, links: ['pc>im', 'pc>ad'], mark: { pc: 'on' } }),
      ask: number({ card: 'fetch', q: 'The PC holds 1000. What does it hold in the next cycle if there’s no branch?', num: 1004, wrong: { 1001: 'Memory counts bytes, and an instruction is 4 bytes long.', 1032: 'An instruction has 32 bits, which is 4 bytes. Addresses count bytes.' }, else: 'Add the length of one instruction in bytes.', why: 'One instruction is 32 bits, or 4 bytes: 1000 + 4 = 1004.' }) },

    { move: 'work', title: 'Follow a load',
      text: 'lw $t0, 8($s0) with $s0 = 2000. Memory holds 50 at address 2008.',
      show: datapath('none', ['rd1']),
      ask: play({ frames: [
        { say: 'The registers give the value of $s0, which is 2000. The 8 comes from the instruction.', ask: { q: 'What does the ALU work out?', card: 'address', num: 2008, wrong: { 50: 'That’s what is stored there. The ALU only finds the address.', 2032: 'The offset counts bytes already, so don’t multiply it by 4.' }, else: 'Add the offset to the base.' } },
        { set: { only: ['rd1', 'imm', 'b', 'addr'] }, say: '2008 goes to data memory as an address.', ask: { q: 'What comes out of memory?', card: 'address', num: 50, wrong: { 2008: 'That’s where to look. Memory answers with what is stored there.' }, else: 'Look at what memory holds at 2008.' } },
        { set: { only: ['rd1', 'imm', 'b', 'addr', 'load', 'wb'] }, say: '50 travels back and is written into $t0.' }], end: '2008 says where. 50 is what is there.' }) },

    { move: 'problem', title: 'Sixteen bits into thirty-two',
      text: 'The ALU takes 32 bits, but the immediate has only 16. [[Sign extension]] copies its leftmost bit into the new places.',
      show: table({ head: ['Value', 'Leftmost bit', 'Filled with'], rows: [['8', '0', '16 zeros'], ['−8', '1', '16 ones']] }),
      ask: pick({ card: 'extend', prompt: 'What goes wrong if −8 is filled with zeros?', options: [
        { t: 'It turns into 65528', ok: true, why: 'The bits no longer say minus. 65536 − 8 = 65528, a big positive number.' },
        { t: 'It turns into +8', why: 'The lower 16 bits stay the same, and they aren’t the bits of 8.' },
        { t: 'Nothing, zeros add no value', why: 'For a positive number that’s true. A negative number needs ones on the left.' }] }) },

    { move: 'when', title: 'Who uses data memory?',
      ask: sort({ card: 'memory', prompt: 'What does it do with data memory?', bins: ['Reads', 'Writes', 'Neither'], items: [
        { t: 'lw $t0, 8($s0)', bin: 'Reads', why: 'A load brings a value from memory into a register.', not: { Writes: 'Load goes from memory to register, so memory is read.', Neither: 'The brackets mean a memory address, and load reads it.' } },
        { t: 'sw $t0, 8($s0)', bin: 'Writes', why: 'A store sends a register’s value into memory.', not: { Reads: 'Store goes from register to memory, so memory is written.', Neither: 'The brackets mean a memory address, and store writes it.' } },
        { t: 'addi $t0, $t1, 20', bin: 'Neither', why: 'The 20 sits in the instruction itself.', not: { Reads: 'The 20 is part of the instruction, not of data memory.', Writes: 'The result goes to a register.' } },
        { t: 'beq $t1, $t2, L', bin: 'Neither', why: 'It compares two registers and may change the PC.', not: { Reads: 'Both values come from registers.', Writes: 'It writes nothing at all, except maybe the PC.' } }], end: 'Only loads and stores touch data memory.' }) },

    { move: 'words', title: 'The five stages in order',
      text: 'The exam names five stages. In a single-cycle processor they all happen within one cycle.',
      ask: order({ card: 'stages', prompt: 'Tap the stages of lw in order.', items: [
        { t: 'IF: read the instruction', why: '-' }, { t: 'ID: split it, read the registers', why: 'There’s no instruction to split yet.' }, { t: 'EX: the ALU finds the address', why: 'The ALU needs the register’s value first.' }, { t: 'MEM: read data memory', why: 'Memory needs the address from the ALU.' }, { t: 'WB: write the register', why: 'The value has to come out of memory first.' }], end: 'An add skips MEM. A sw skips WB.' }) },

    { move: 'check', title: 'Quick check', text: 'Choose, then say how sure you are.', ask: cards(['number', 'address', 'extend']) }
  ],
  cards: {
    number: { point: 'A register’s number has 5 bits, its value has 32',
      q: '$t2 is register 10 and holds 20. add $t0, $t1, $t2 runs. What are “Read register 2” and “Read data 2”?', options: [
        { t: '10 and 20', ok: true, why: 'The number goes in, and the value comes out.' },
        { t: '20 and 10', why: 'That’s the wrong way round. You ask with the number and get the value.' },
        { t: '20 and 20', why: 'The input is 5 bits that name the register, so it’s 10.' }] },
    fetch: { point: 'The next instruction is 4 bytes further on',
      make: r => { const a = 4 * (100 + Math.floor(r() * 400)), k = 2 + Math.floor(r() * 5); return { q: `The PC is ${a}. ${k} instructions run, and none of them is a branch or a jump. What’s in the PC now?`, num: a + 4 * k, wrong: { [a + k]: 'Each instruction takes 4 addresses, not 1.' }, else: 'Every instruction moves the PC by 4.', why: `${a} + 4 × ${k} = ${a + 4 * k}.` }; } },
    address: { point: 'For lw and sw the ALU adds base and offset to get an address',
      make: r => { const b = 1000 + 100 * Math.floor(r() * 30), o = 4 * (1 + Math.floor(r() * 9)), v = 5 + Math.floor(r() * 90); return { q: `$s0 holds ${b}, and memory holds ${v} at address ${b + o}. For lw $t0, ${o}($s0), what does the ALU put out?`, num: b + o, wrong: { [v]: 'That’s the loaded value. It comes out of memory, not out of the ALU.', [b + 4 * o]: 'The offset is in bytes already. Only branches multiply by 4.' }, else: 'Add the offset to the base.', why: `${b} + ${o} = ${b + o}. The value ${v} comes later, from memory.` }; } },
    extend: { point: 'Sign extension copies the leftmost bit, zero extension fills with zeros',
      q: 'The 16-bit immediate is 1111 1111 1111 0000. What does sign extension put in front of it?', options: [
        { t: '16 ones', ok: true, why: 'The leftmost bit is 1, so it’s copied. The value stays −16.' },
        { t: '16 zeros', why: 'That’s zero extension, used by andi and ori. It would make the number positive.' },
        { t: 'The same 16 bits again', why: 'Only the leftmost bit is copied, 16 times.' }] },
    memory: { point: 'Only loads and stores use data memory',
      q: 'Which of these instructions sends a register’s value into data memory?', options: [
        { t: 'sw $t0, 4($s1)', ok: true, why: 'Store writes the value of $t0 to the address $s1 + 4.' },
        { t: 'lw $t0, 4($s1)', why: 'Load goes the other way, from memory into $t0.' },
        { t: 'add $t0, $s1, $t0', why: 'Its result goes into a register. Memory isn’t used.' }] },
    stages: { point: 'IF, ID, EX, MEM, WB, and not every instruction needs all of them',
      q: 'Which stage does add skip, compared with lw?', options: [
        { t: 'MEM', ok: true, why: 'Its result comes from the ALU, so there’s nothing to fetch from data memory.' },
        { t: 'WB', why: 'It writes its sum into a register, so it needs WB. A store skips it.' },
        { t: 'EX', why: 'The ALU does the adding, so EX is where the work happens.' }] }
  },
  recall: [
    ['Register number or value?', 'The number is 5 bits and says which register. The value is 32 bits and is what’s inside.'],
    ['Why PC + 4?', 'An instruction is 32 bits, or 4 bytes, and every byte has its own address.'],
    ['Sign and zero extension', 'Sign copies the leftmost bit: addi, lw, sw, beq. Zero fills with 0: andi, ori.'],
    ['Five stages', 'IF fetch, ID decode, EX execute, MEM data memory, WB write back.']],
  notes: [
    ['Kept: the lw example', 'Lecture 9 slides 26 and 30', 'Same numbers: base 2000, offset 8, value 50.'],
    ['Kept: −8 and 0xFFF0', 'Lecture 9 slides 29 and 97', 'The value 65528 was worked out to show the damage.'],
    ['Moved: zero extension', 'Lecture 9 slides 97 to 99', 'It’s on the cram sheet and in a card here, next to sign extension. The lecture adds a one-bit signal called ExtOp to choose between them.']]
});
