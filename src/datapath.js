/* The single-cycle MIPS datapath: a small model that executes one instruction and reports every wire and control
   signal, and an SVG drawing that shows it stage by stage. The model has no DOM code, so the tests can run it in Node. */
(function (root) {
  'use strict';

  /* ================= 1. the model ================= */
  const REG = { $zero: 0, $t0: 8, $t1: 9, $t2: 10, $s0: 16, $s1: 17, $s2: 18, $ra: 31 };
  const FUNCT = { add: 32, sub: 34, and: 36, or: 37, nor: 39, slt: 42 };
  const OPCODE = { lw: 35, sw: 43, beq: 4, bne: 5, addi: 8, andi: 12, ori: 13, j: 2 };
  const ALU_BITS = { ADD: '0010', SUB: '0110', AND: '0000', OR: '0001', NOR: '1100', SLT: '0111' };
  const CONTROL = ['RegDst', 'Branch', 'MemRead', 'MemtoReg', 'ALUOp', 'MemWrite', 'ALUSrc', 'RegWrite'];
  const alu = (op, a, b) => ({ ADD: a + b, SUB: a - b, AND: a & b, OR: a | b, NOR: ~(a | b), SLT: a < b ? 1 : 0 })[op] | 0;
  const X = 'X';

  /* the eight signals of the main control unit, in the order the slides list them */
  function control(name) {
    const row = (RegDst, Branch, MemRead, MemtoReg, ALUOp, MemWrite, ALUSrc, RegWrite) => ({ RegDst, Branch, MemRead, MemtoReg, ALUOp, MemWrite, ALUSrc, RegWrite });
    if (FUNCT[name]) return row(1, 0, 0, 0, '10', 0, 0, 1);
    return {
      lw: row(0, 0, 1, 1, '00', 0, 1, 1), sw: row(X, 0, 0, X, '00', 1, 1, 0),
      beq: row(X, 1, 0, X, '01', 0, 0, 0), bne: row(X, 1, 0, X, '01', 0, 0, 0),
      addi: row(0, 0, 0, 0, 'ADD', 0, 1, 1), andi: row(0, 0, 0, 0, 'AND', 0, 1, 1), ori: row(0, 0, 0, 0, 'OR', 0, 1, 1),
      j: row(X, 0, 0, X, X, 0, X, 0)
    }[name];
  }
  function aluOperation(name) {
    if (FUNCT[name]) return name.toUpperCase();
    return { lw: 'ADD', sw: 'ADD', addi: 'ADD', beq: 'SUB', bne: 'SUB', andi: 'AND', ori: 'OR', j: X }[name];
  }

  /* run one instruction. s = { regs: {$t1: 10}, mem: {2008: 50}, pc } */
  function execute(ins, s) {
    const c = control(ins.op), pc = s.pc === undefined ? 1000 : s.pc, get = r => (s.regs && s.regs[r]) || 0;
    const o = { ctl: c, pc, pc4: pc + 4, aluOp: aluOperation(ins.op) };
    if (ins.op === 'j') {
      o.field = ins.target / 4;
      o.nextPc = ((o.pc4 & 0xF0000000) | (o.field << 2)) >>> 0;
      return o;
    }
    const signed = v => (v << 16) >> 16;
    o.rd1 = get(ins.rs); o.rd2 = get(ins.rt);
    if (ins.imm !== undefined) o.ext = ins.op === 'andi' || ins.op === 'ori' ? ins.imm & 0xFFFF : signed(ins.imm);
    o.b = c.ALUSrc === 1 ? o.ext : o.rd2;
    o.alu = alu(o.aluOp, o.rd1, o.b);
    o.zero = o.alu === 0 ? 1 : 0;
    o.target = ins.op === 'beq' || ins.op === 'bne' ? o.pc4 + o.ext * 4 : undefined;
    const cond = ins.op === 'bne' ? 1 - o.zero : o.zero;
    o.and = c.Branch & cond;
    o.nextPc = o.and ? o.target : o.pc4;
    if (c.MemRead) o.memOut = (s.mem && s.mem[o.alu]) || 0;
    if (c.MemWrite) o.store = { address: o.alu, value: o.rd2 };
    if (c.RegWrite) o.write = { reg: c.RegDst === 1 ? ins.rd : ins.rt, value: c.MemtoReg === 1 ? o.memOut : o.alu };
    return o;
  }
  function word(ins) {
    const n = r => REG[r];
    if (FUNCT[ins.op]) return ((n(ins.rs) << 21) | (n(ins.rt) << 16) | (n(ins.rd) << 11) | FUNCT[ins.op]) >>> 0;
    if (ins.op === 'j') return ((2 << 26) | (ins.target / 4)) >>> 0;
    return ((OPCODE[ins.op] << 26) | (n(ins.rs) << 21) | (n(ins.rt) << 16) | (ins.imm & 0xFFFF)) >>> 0;
  }
  const hex = v => '0x' + v.toString(16).toUpperCase().padStart(8, '0');

  /* ================= 2. the drawing: parts and wires =================
     Every wire has a stage: the step in which it does its work. */
  const WIRES = {
    pcim: ['if', 'M80 291H131', 1], pcadd: ['if', 'M95 291V36H178', 1], four: ['if', 'M157 83H178', 1],
    pc4: ['if', 'M231 59H700V37H978', 1], instr: ['if', 'M237 322H258', 0],
    op: ['id', 'M258 322V191H394', 1], rs: ['id', 'M258 322V276H452', 1], rt: ['id', 'M258 306H452', 1],
    rtmux: ['id', 'M381 306V318H396', 1], rd: ['id', 'M258 322V353H396', 1], wreg: ['id', 'M421 336H452', 1],
    imm: ['id', 'M258 322V423H485', 1], sx: ['ex', 'M547 423H660V368', 0], sxm: ['ex', 'M660 368H752', 1], funct: ['ex', 'M456 423V466H750V430H768', 1],
    rd1: ['ex', 'M598 288H676', 0], rd1b: ['ex', 'M676 288H800', 1], rd2: ['ex', 'M598 339H640', 0], rd2b: ['ex', 'M640 339H752', 1], b: ['ex', 'M777 354H800', 1],
    aluctl: ['ex', 'M842 430H858V361', 1, 'c'], alu: ['mem', 'M903 334H1020', 1], rd2mem: ['mem', 'M640 339V405H1020', 1],
    alu2: ['wb', 'M912 334V436H1172V368H1183', 1], mem: ['wb', 'M1165 340H1183', 1],
    wb: ['wb', 'M1208 354H1224V500H440V366H452', 1],
    pc4br: ['pc', 'M700 59H821', 1], sxsh: ['pc', 'M660 368V106H750', 1], sh: ['pc', 'M794 106H821', 1], br: ['pc', 'M908 83H978', 1],
    zero: ['pc', 'M903 306H922V153H938', 1, 'c'], and: ['pc', 'M972 146H990V101', 1, 'c'],
    npc: ['pc', 'M1003 60H1024V-16H30V291H45', 1],
    njin: ['pc', 'M1003 60H1060', 1], npcj: ['pc', 'M1085 45H1110V-16H30V291H45', 1], npcq: ['pc', 'M1085 45H1200', 0], npcp: ['pc', 'M1218 45H1236V-16H30V291H45', 1],
    j26: ['pc', 'M258 191V88H304', 1], jtop: ['pc', 'M510 59V26H560', 0], jaddr: ['pc', 'M340 88H560V8H1040V30H1060', 1]
  };
  const CWIRES = {
    RegDst: ['id', 'M463 137V113H247V379H408V368'], Branch: ['pc', 'M466 152H905V139H938'], MemRead: ['mem', 'M468 169H1244V452H1093V421'],
    MemtoReg: ['wb', 'M468 186H1196V326'], ALUOp: ['ex', 'M468 202H612V484H805V452'], MemWrite: ['mem', 'M467 219H1093V305'],
    ALUSrc: ['ex', 'M464 235H764V320'], RegWrite: ['wb', 'M460 251H525V260'], Jump: ['pc', 'M431 121V-6H1072V16']
  };
  const DOTS = { pcim: [95, 291], pc4: [700, 59], instr: [258, 322], rt: [[258, 306], [381, 306]], rs: [258, 276], imm: [456, 423], sx: [660, 368], rd2: [640, 339], alu: [912, 334] };
  /* what each build step adds */
  const BUILD = [
    { t: 'Fetch', parts: ['PC', 'IM', 'ADD4'], wires: ['pcim', 'pcadd', 'four', 'pc4', 'instr'], c: [], note: 'The PC sends the address to instruction memory, which returns the 32-bit instruction. At the same time the adder works out PC + 4.' },
    { t: 'Registers and RegDst', parts: ['REG', 'M1'], wires: ['rs', 'rt', 'rtmux', 'rd', 'wreg'], c: ['RegDst', 'RegWrite'], note: 'Bits [25–21] and [20–16] choose the two registers to read. The destination is rd for R-type and rt for lw, so a MUX picks one: that is RegDst.' },
    { t: 'ALU, sign extend and ALUSrc', parts: ['SX', 'M2', 'ALU'], wires: ['imm', 'sx', 'sxm', 'rd1', 'rd1b', 'rd2', 'rd2b', 'b'], c: ['ALUSrc'], note: 'The second ALU input is a register for add but the immediate for lw, so ALUSrc picks one. The 16-bit immediate is sign-extended to 32 bits first.' },
    { t: 'Data memory', parts: ['DM'], wires: ['alu', 'rd2mem'], c: ['MemRead', 'MemWrite'], note: 'The ALU result is the address. sw also needs a value to store: Read data 2 goes straight to Write data.' },
    { t: 'Write back and MemtoReg', parts: ['M3'], wires: ['alu2', 'mem', 'wb'], c: ['MemtoReg'], note: 'The value written to the register is the ALU result for add and the memory output for lw. Watch the order on this MUX: 1 is on top.' },
    { t: 'Branch target', parts: ['SH2', 'ADDB'], wires: ['pc4br', 'sxsh', 'sh', 'br'], c: [], note: 'The branch offset counts instructions, so it is shifted left by 2 (times 4) and added to PC + 4.' },
    { t: 'Branch decision and next PC', parts: ['AND', 'M4'], wires: ['zero', 'and', 'npc'], c: ['Branch'], note: 'The branch is taken only when Branch = 1 and Zero = 1. The AND gate drives the MUX that picks PC + 4 or the branch target.' },
    { t: 'Main control unit', parts: ['CTL'], wires: ['op'], c: [], note: 'The opcode, bits [31–26], goes to the control unit, which sets all eight signals.' },
    { t: 'ALU control', parts: ['AC'], wires: ['funct', 'aluctl'], c: ['ALUOp'], note: 'ALUOp (2 bits) and the function code (6 bits) together give the 4-bit ALU operation.' }
  ];

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const mux = (x, y, h, a, b, cls) => '<rect class="bx ' + (cls || '') + '" x="' + x + '" y="' + y + '" width="25" height="' + h + '" rx="12"/><text class="s" x="' + (x + 12.5) + '" y="' + a[1] + '">' + a[0] + '</text><text class="s" x="' + (x + 12.5) + '" y="' + b[1] + '">' + b[0] + '</text><text class="mx" x="' + (x + 12.5) + '" y="' + (y + h / 2 + 4) + '">Mux</text>';
  const T = (x, y, s, cls) => '<text' + (cls ? ' class="' + cls + '"' : '') + ' x="' + x + '" y="' + y + '">' + s + '</text>';
  const PARTS = {
    PC: '<rect class="bx f1" x="45" y="253" width="35" height="75"/>' + T(62.5, 296, 'PC', 'b'),
    IM: '<rect class="bx f2" x="131" y="264" width="106" height="112"/>' + T(137, 286, 'Read', 'l') + T(137, 300, 'address', 'l') + T(232, 319, 'Instruction', 'r') + T(232, 333, '[31–0]', 'r') + T(184, 353, 'Instruction', 'b') + T(184, 368, 'memory', 'b'),
    ADD4: '<path class="bx f3" d="M178 22L231 41V77L178 97V69L187 59L178 50Z"/>' + T(208, 64, 'Add', 'b') + T(150, 88, '4', 'b'),
    REG: '<rect class="bx f4" x="452" y="260" width="146" height="124"/>' + T(457, 274, 'Read', 'l') + T(457, 287, 'register 1', 'l') + T(457, 304, 'Read', 'l') + T(457, 317, 'register 2', 'l') + T(457, 334, 'Write', 'l') + T(457, 347, 'register', 'l') + T(457, 364, 'Write', 'l') + T(457, 377, 'data', 'l') + T(593, 285, 'Read', 'r') + T(593, 298, 'data 1', 'r') + T(593, 336, 'Read', 'r') + T(593, 349, 'data 2', 'r') + T(593, 376, 'Registers', 'r b'),
    M1: mux(396, 307, 61, [0, 322], [1, 358]),
    SX: '<ellipse class="bx f5" cx="516" cy="423" rx="31" ry="23"/>' + T(516, 420, 'Sign', 'b') + T(516, 434, 'extend', 'b') + T(471, 415, '16', 'sm') + T(566, 415, '32', 'sm'),
    M2: mux(752, 320, 60, [0, 335], [1, 373]),
    ALU: '<path class="bx f6" d="M800 262L903 292V350L800 380V337L816 321L800 305Z"/>' + T(842, 326, 'ALU', 'b') + T(899, 310, 'Zero', 'r ct') + T(899, 331, 'ALU', 'r') + T(899, 344, 'result', 'r'),
    DM: '<rect class="bx f7" x="1020" y="305" width="145" height="116"/>' + T(1026, 338, 'Address', 'l') + T(1160, 337, 'Read', 'r') + T(1160, 350, 'data', 'r') + T(1026, 402, 'Write', 'l') + T(1026, 415, 'data', 'l') + T(1160, 396, 'Data', 'r b') + T(1160, 411, 'memory', 'r b'),
    M3: mux(1183, 326, 56, [1, 340], [0, 377]),
    SH2: '<circle class="bx f8" cx="772" cy="106" r="22"/>' + T(772, 103, 'Shift', 'b2') + T(772, 115, 'left 2', 'b2'),
    ADDB: '<path class="bx f3" d="M821 45L908 65V101L821 121V92L832 83L821 74Z"/>' + T(853, 88, 'Add', 'b') + T(903, 80, 'ALU', 'r') + T(903, 93, 'result', 'r'),
    AND: '<path class="bx f9" d="M938 129H954A18 17 0 0 1 954 163H938Z"/>',
    M4: mux(978, 20, 81, [0, 42], [1, 90]),
    CTL: '<ellipse class="bx f9" cx="431" cy="191" rx="37" ry="70"/>' + T(431, 196, 'Control', 'b ct'),
    AC: '<ellipse class="bx f9" cx="805" cy="430" rx="37" ry="22"/>' + T(805, 427, 'ALU', 'b ct') + T(805, 441, 'control', 'b ct'),
    JSH: '<circle class="bx f8" cx="322" cy="88" r="18"/>' + T(322, 86, 'Shift', 'b2') + T(322, 97, 'left 2', 'b2'),
    MJ: mux(1060, 16, 60, [1, 32], [0, 71])
  };
  const WTEXT = {
    op: T(264, 186, 'Instruction [31–26]', 'l'), rs: T(264, 271, 'Instruction [25–21]', 'l'), rt: T(264, 301, 'Instruction [20–16]', 'l'), rd: T(264, 348, 'Instruction [15–11]', 'l'),
    imm: T(264, 418, 'Instruction [15–0]', 'l'), funct: T(462, 480, 'Instruction [5–0]', 'l'), j26: T(264, 140, 'Instruction [25–0]', 'l'), jtop: T(505, 30, 'PC+4 [31–28]', 'r'), jaddr: T(700, 21, 'Jump address [31–0]', 'l')
  };
  const CTEXTY = { RegDst: 128, Branch: 148, MemRead: 165, MemtoReg: 182, ALUOp: 198, MemWrite: 215, ALUSrc: 231, RegWrite: 247 };
  /* where a value label sits on each wire: [x, y, anchor] */
  const SPOT = {
    pcim: [106, 282], instr: [184, 252], pc4: [262, 50], op: [372, 206], rs: [436, 293], rt: [366, 322], rd: [374, 368], wreg: [436, 330], imm: [372, 438], sx: [606, 414], funct: [650, 461],
    rd1: [700, 280], rd2: [700, 333], b: [788, 398], alu: [966, 326], aluctl: [886, 386], zero: [944, 300], rd2mem: [960, 420], mem: [1174, 312], wb: [800, 516], alu2: [1060, 452],
    sh: [806, 134], br: [944, 76], and: [1012, 128], npc: [330, -22], npcj: [330, -22], npcp: [330, -22], j26: [282, 80], jtop: [535, 47], jaddr: [640, 24], sxsh: [672, 126]
  };

  /* extra hardware for the instructions the plain datapath cannot run. Coordinates share the drawing above. */
  const nw = d => '<path class="nw" d="' + d + '"/>', nc = d => '<path class="nw nd" d="' + d + '"/>';
  const nmux = (x, y, h, a, b) => '<rect class="nb" x="' + x + '" y="' + y + '" width="18" height="' + h + '" rx="9"/><text class="s" x="' + (x + 9) + '" y="' + (a + 4) + '">0</text><text class="s" x="' + (x + 9) + '" y="' + (b + 4) + '">1</text>';
  const ncirc = (x, y, r, a, b) => '<circle class="nb" cx="' + x + '" cy="' + y + '" r="' + r + '"/>' + T(x, y - 1, a, 'b3') + T(x, y + 9, b, 'b3');
  const tag = (x, y, s, cls) => { const w = Math.round(String(s).length * 6.7 + 12); return '<g class="tag ' + (cls || '') + '"><rect x="' + (x - w / 2) + '" y="' + (y - 12) + '" width="' + w + '" height="17" rx="4"/><text x="' + x + '" y="' + y + '">' + esc(s) + '</text></g>'; };
  const shift = way => [['ex', nw('M640 339V405H950V475H986M1014 475H1030') + ncirc(1000, 475, 14, 'Shift', way)], ['wb', nmux(1030, 426, 60, 436, 475) + nw('M1048 456H1172V368H1183') + nc('M1039 414V426') + tag(1039, 396, 'ShiftWB = 1', 'n') + tag(905, 495, 'bits 10–6', 'n') + nw('M944 487H991')]];
  const EXTRA = {
    sll: shift('left'), srl: shift('right'),
    jr: [['ex', nw('M676 288H735V262') + tag(735, 258, 'Read data 1', 'n')], ['pc', '<rect class="nb" x="1060" y="16" width="25" height="60" rx="12"/>' + T(1072.5, 34, '1', 's') + T(1072.5, 68, '0', 's') + nw('M1028 5H1044V30H1060') + tag(985, 9, 'Read data 1', 'n') + nc('M1072 94V76') + tag(1072, 107, 'JumpReg = 1', 'n')]],
    link: [['id', nw('M351 370H366') + tag(337, 374, '31', 'n') + nmux(366, 344, 34, 353, 370) + nc('M375 392V378') + tag(368, 405, 'Link = 1', 'n')]],
    link2: [['wb', '<path class="w on" d="M1000 500H440V366H452" marker-end="url(#dpa)"/>' + nw('M1042 484H1018') + tag(1072, 488, 'PC + 4', 'n') + nmux(1000, 474, 38, 501, 484) + nc('M1009 465V474') + tag(1009, 461, 'Link = 1', 'n')]],
    bne: [['pc', nw('M922 292H955V283M955 268V262') + '<path class="nb" d="M946 284H964L955 270Z"/>' + '<rect class="nb" x="912" y="244" width="56" height="18" rx="9"/>' + T(922, 257, '0', 's') + T(955, 257, '1', 's') + nc('M1000 253H968') + tag(1042, 257, 'BranchNE = 1', 'n') + tag(1006, 282, 'NOT Zero', 'n')]],
    ext: [['ex', '<ellipse class="nb" cx="516" cy="423" rx="31" ry="23"/>' + T(516, 420, 'Imm.', 'b2') + T(516, 432, 'extend', 'b2') + nc('M516 390V400') + tag(516, 398, 'ExtOp = 1', 'n')]],
    cat: [['ex', nw('M676 288V262H680M708 262H718') + ncirc(694, 262, 14, 'Shift', 'left 3') + nw('M736 288H800') + nmux(718, 250, 52, 288, 262) + nc('M727 312V302') + tag(710, 320, 'ShiftA = 1', 'n')],
      ['mem', nw('M950 405V350H975') + nw('M993 334H1020') + nmux(975, 320, 42, 334, 350) + nw('M932 334V424H975M993 405H1020') + nmux(975, 392, 44, 405, 424) + nc('M984 308V320') + tag(984, 306, 'MemAddrSrc = 1', 'n') + nc('M984 450V436') + tag(984, 463, 'MemWriteDataSrc = 1', 'n')]],
    div: [['ex', nw('M672 368V388H681M707 388H722') + ncirc(694, 388, 13, 'Shift', '&gt;&gt; 6') + nw('M740 368H752') + nmux(722, 356, 42, 368, 388) + nc('M731 412V398') + tag(718, 425, 'DivOff = 1', 'n')]],
    max: [['ex', nw('M676 288V303H690M676 339V324H690') + nmux(690, 294, 40, 303, 324) + nc('M699 350V334') + tag(696, 360, 'ALU result [0]', 'n')],
      ['wb', nw('M708 314H724V475H986M1014 475H1030M1048 436H1172V368H1183') + ncirc(1000, 475, 14, 'Shift', 'left 3') + nmux(1030, 426, 60, 436, 475) + nc('M1039 414V426') + tag(1039, 396, 'ShiftWB = 1', 'n')]],
    cspc: [['wb', nw('M676 288V475H986M1014 475H1030M1048 436H1172V368H1183') + ncirc(1000, 475, 14, 'Shift', 'left 3') + nmux(1030, 426, 60, 436, 475) + nc('M1039 414V426') + tag(1039, 396, 'ShiftWB = 1', 'n')],
      ['pc', nmux(1200, 34, 44, 45, 66) + nw('M1184 66H1200') + tag(1146, 70, 'Read data 2', 'n') + nw('M640 339H712V326') + tag(720, 319, 'Read data 2', 'n') + nc('M1209 92V78') + tag(1190, 104, 'PCFromReg2 = 1', 'n')]],
    js: [['pc', '<path class="nb" d="M620 12L660 22V48L620 58V41L627 35L620 29Z"/>' + T(643, 39, 'Add', 'b3') + nw('M602 21H620M560 88H604V49H620M660 34H684V28H900') + nw('M340 88H560M918 8H1040V30H1060') + nmux(900, -3, 40, 8, 28) + tag(586, 20, 'PC', 'n') + nc('M909 52V37') + tag(866, 60, 'JumpRel = 1', 'n') + tag(604, 104, '0000 added in front', 'n')]],
    sum64: [['mem', nw('M903 334H930V372H934M962 372H975M993 334H1020') + ncirc(948, 372, 14, 'Shift', 'left 6') + nmux(975, 320, 66, 334, 372) + nc('M984 308V320') + tag(984, 306, 'ShiftAddr = 1', 'n')]],
    mask: [['ex', nw('M714 388H722M740 368H752') + nmux(722, 356, 42, 368, 388) + tag(674, 392, '0x55555555', 'n') + nc('M731 412V398') + tag(718, 425, 'MaskSrc = 1', 'n')]],
    twice: [['ex', nw('M676 288V262H680M708 262H718M736 288H800') + ncirc(694, 262, 14, 'Shift', 'left 1') + nmux(718, 250, 52, 288, 262) + nw('M640 339H662V355H677M703 355H718M736 339H752') + ncirc(690, 355, 13, 'Shift', 'left 1') + nmux(718, 329, 38, 339, 355) + nc('M727 302V308M727 323V329') + tag(711, 319, 'Double = 1', 'n')]],
    aj: [['mem', nmux(975, 322, 44, 334, 352) + nw('M960 352H975M993 334H1020') + tag(914, 356, 'Jump address', 'n') + nc('M984 308V322') + tag(984, 306, 'AJ = 1', 'n')],
      ['pc', nw('M1165 340H1174V322') + tag(1174, 318, 'B', 'n') + nmux(1200, 34, 44, 45, 66) + nw('M1184 66H1200') + tag(1138, 70, 'Jump address', 'n') + '<rect class="nb" x="1000" y="128" width="76" height="24" rx="4"/>' + T(1038, 144, 'B > PC + 4?', 'b3') + nw('M1076 140H1110') + '<path class="nb" d="M1110 134H1122A11 11 0 0 1 1122 156H1110Z"/>' + nc('M1098 150H1110') + tag(1076, 169, 'AJ = 1', 'n') + nw('M1133 145H1209V78')]],
    cp: [['ex', nw('M640 339H672V314H677M703 314H716') + ncirc(690, 314, 13, 'Shift', 'left') + tag(726, 318, 'A', 'n') + nw('M690 301V276') + tag(690, 270, 'Instruction [10–6] = 5', 'n')],
      ['mem', nmux(975, 322, 44, 334, 352) + nw('M954 352H975M993 334H1020') + tag(916, 356, 'Read data 1', 'n') + nc('M984 308V322') + tag(984, 306, 'CP = 1', 'n')],
      ['pc', nw('M1165 340H1174V322') + tag(1174, 318, 'B', 'n') + '<path class="nb" d="M1120 84L1160 94V116L1120 126V111L1127 105L1120 99Z"/>' + T(1144, 109, 'Sub', 'b3') + tag(1100, 96, 'A', 'n') + tag(1100, 121, 'B', 'n') + nw('M1110 92H1120M1110 117H1120M1160 105H1184V66H1200') + tag(1206, 116, 'A − B', 'n') +
        nmux(1200, 34, 44, 45, 66) + '<rect class="nb" x="1028" y="128" width="48" height="24" rx="4"/>' + T(1052, 144, 'A > B?', 'b3') + nw('M1076 140H1110') + '<path class="nb" d="M1110 134H1122A11 11 0 0 1 1122 156H1110Z"/>' + nc('M1098 150H1110') + tag(1076, 163, 'CP = 1', 'n') + nw('M1133 145H1240V92H1209V78')]]
  };

  /* o: { parts, wires, ctl (values), jump: 0|1|2, on: Set of active wires, cur: Set, val: {wire: text}, extra, stage, showCtl } */
  function draw(o) {
    const has = p => !o.parts || o.parts.has(p), hasW = w => !o.parts || o.wires.has(w);
    const traced = w => o.trace.cur.has(w) ? 'cur' : o.trace.on.has(w) ? 'on' : 'off';
    const cls = (w, st) => (o.trace ? traced(w) : o.fresh ? (o.fresh.has(w) ? 'cur' : '') : o.on ? (o.on.has(w) ? (o.stage === st ? 'cur' : o.seen(st) ? 'on' : 'off') : 'off') : '');
    let g = '';
    const names = Object.keys(WIRES).filter(w => {
      if (w === 'npc') return !o.jump; if (w === 'npcj') return o.jump === 1 || o.jump === 3; if (w === 'npcp' || w === 'npcq') return o.jump === 2;
      if (w === 'njin') return !!o.jump; if (/^j/.test(w)) return !!o.jump && o.jump !== 3; return true;
    }).filter(hasW);
    /* faded wires first, so that active ones lie on top */
    const rank = w => ({ off: 0, '': 1, on: 2, cur: 3 })[cls(w, WIRES[w][0])];
    const all = names.map(w => ({ w, k: rank(w), s: '<path class="w ' + (WIRES[w][3] ? 'c ' : '') + cls(w, WIRES[w][0]) + '" d="' + WIRES[w][1] + '"' + (WIRES[w][2] ? ' marker-end="url(#dpa)"' : '') + '/>' }));
    Object.keys(CWIRES).forEach(c => {
      if (c === 'Jump' ? !o.jump || o.jump === 3 : !hasW(c)) return;
      const st = CWIRES[c][0], v = o.ctl ? o.ctl[c] : undefined;
      let k = o.trace ? traced(c) : o.fresh ? (o.fresh.has(c) ? 'cur' : '') : o.ctl ? (v === X || !o.seen(st) ? 'off' : o.stage === st ? 'cur' : 'on') : '';
      all.push({ w: c, k: { off: 0, '': 1, on: 2, cur: 3 }[k] - .5, s: '<path class="w c ' + k + (c === 'ALUOp' ? ' thick' : '') + '" d="' + CWIRES[c][1] + '" marker-end="url(#dpa)"/>' });
    });
    all.sort((a, b) => a.k - b.k).forEach(x => { g += x.s; });
    names.forEach(w => { [].concat(DOTS[w] ? (Array.isArray(DOTS[w][0]) ? DOTS[w] : [DOTS[w]]) : []).forEach(p => { g += '<circle class="dot' + (cls(w, WIRES[w][0]) === 'off' ? ' dim' : '') + '" cx="' + p[0] + '" cy="' + p[1] + '" r="3.2"/>'; }); if (WTEXT[w]) g += '<g class="' + (cls(w, WIRES[w][0]) === 'off' ? 'dim' : '') + '">' + WTEXT[w] + '</g>'; });
    const used = o.used;
    Object.keys(PARTS).forEach(p => {
      if ((p === 'JSH' || p === 'MJ') && (!o.jump || o.jump === 3)) return;
      if (!has(p)) return;
      g += '<g class="' + (used && !used.has(p) ? 'dim' : '') + (o.freshParts && o.freshParts.has(p) ? ' newp' : '') + '">' + PARTS[p] + '</g>';
    });
    const showC = c => c === 'Jump' ? o.jump : hasW(c);
    Object.keys(CTEXTY).forEach(c => {
      if (!showC(c)) return;
      const v = o.ctl ? o.ctl[c] : undefined, off = o.ctl && !o.seen('id');
      g += '<text class="l cn' + (v === X ? ' x' : '') + '" x="474" y="' + CTEXTY[c] + '">' + c + (v !== undefined && !off && (o.trace || c !== 'ALUOp') ? ' <tspan class="cv">= ' + v + '</tspan>' : '') + '</text>';
    });
    if (o.jump && o.jump !== 3) g += '<text class="l cn" x="437" y="10">Jump' + (o.ctl && o.ctl.Jump !== undefined && o.seen('id') ? ' <tspan class="cv">= ' + o.ctl.Jump + '</tspan>' : '') + '</text>';
    (o.extra || []).forEach(name => EXTRA[name].forEach(e => { g += '<g class="ex' + (o.seen && !o.seen(e[0]) ? ' dim' : '') + '">' + e[1] + '</g>'; }));
    Object.keys(o.val || {}).forEach(w => {
      const st = WIRES[w][0]; if (!o.seen(st) || o.val[w] === undefined) return;
      g += tag(SPOT[w][0], SPOT[w][1], o.val[w], (/^(op|rs|rt|rd|wreg|imm|instr|funct|j26)$/.test(w) ? 'f ' : '') + (o.kind ? 'k' + o.kind[w] + (o.trace.cur.has(w) ? ' now' : '') : o.stage === st ? 'now' : ''));
    });
    (o.tags || []).forEach(t => { g += tag(t[0], t[1], t[2], 'k' + t[3] + (t[4] ? ' now' : '')); });
    return '<svg class="dp" viewBox="16 -38 1240 562" role="img" aria-label="' + esc(o.label || 'Single-cycle MIPS datapath') + '"><defs><marker id="dpa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L10 5L0 9z" fill="context-stroke"/></marker></defs>' + g + '</svg>';
  }

  /* ================= 3. the instructions shown in the guide ================= */
  const STAGES = [['if', 'Fetch'], ['id', 'Decode'], ['ex', 'Execute'], ['mem', 'Memory'], ['wb', 'Write back'], ['pc', 'Next PC']];
  const ABC = { regs: { $t1: 10, $t2: 20 } };
  const std = {
    add: [{ op: 'add', rd: '$t0', rs: '$t1', rt: '$t2' }, ABC], sub: [{ op: 'sub', rd: '$t0', rs: '$t1', rt: '$t2' }, ABC], and: [{ op: 'and', rd: '$t0', rs: '$t1', rt: '$t2' }, ABC],
    or: [{ op: 'or', rd: '$t0', rs: '$t1', rt: '$t2' }, ABC], nor: [{ op: 'nor', rd: '$t0', rs: '$t1', rt: '$t2' }, ABC],
    sw: [{ op: 'sw', rt: '$t0', rs: '$s0', imm: 8 }, { regs: { $s0: 2000, $t0: 50 } }], lw: [{ op: 'lw', rt: '$t0', rs: '$s0', imm: 8 }, { regs: { $s0: 2000 }, mem: { 2008: 50 } }],
    beq: [{ op: 'beq', rs: '$t1', rt: '$t2', imm: 3 }, { regs: { $t1: 10, $t2: 10 } }], beqno: [{ op: 'beq', rs: '$t1', rt: '$t2', imm: 3 }, ABC],
    bne: [{ op: 'bne', rs: '$t1', rt: '$t2', imm: 3 }, ABC], addi: [{ op: 'addi', rt: '$t0', rs: '$t1', imm: 20 }, ABC], andi: [{ op: 'andi', rt: '$t0', rs: '$t1', imm: 20 }, ABC], ori: [{ op: 'ori', rt: '$t0', rs: '$t1', imm: 20 }, ABC],
    j: [{ op: 'j', target: 2000 }, {}]
  };
  const text = i => FUNCT[i.op] ? i.op + ' ' + i.rd + ', ' + i.rs + ', ' + i.rt : i.op === 'lw' || i.op === 'sw' ? i.op + ' ' + i.rt + ', ' + i.imm + '(' + i.rs + ')' : i.op === 'beq' || i.op === 'bne' ? i.op + ' ' + i.rs + ', ' + i.rt + ', LABEL' : i.op === 'j' ? 'j LABEL' : i.op + ' ' + i.rt + ', ' + i.rs + ', ' + i.imm;
  const num = v => v === undefined ? undefined : String(v).replace('-', '−');
  const reg = r => REG[r] + ' (' + r + ')';
  const SIGN = { ADD: '+', SUB: '−', AND: 'AND', OR: 'OR' };

  function standard(key) {
    const [i, s] = std[key], r = execute(i, s), c = Object.assign({}, r.ctl), isR = !!FUNCT[i.op], br = i.op === 'beq' || i.op === 'bne', w = word(i);
    const on = ['pcim', 'pcadd', 'four', 'pc4', 'instr', 'op'], used = ['PC', 'IM', 'ADD4', 'CTL'], val = { pcim: '1000', instr: hex(w), pc4: '1004' };
    const jump = i.op === 'j' ? 1 : 0;
    c.Jump = jump;
    if (jump) {
      on.push('j26', 'jtop', 'jaddr', 'npcj'); used.push('JSH', 'MJ');
      Object.assign(val, { op: '2', j26: '500', jtop: '0000', jaddr: '2000', npcj: 'Next PC = 2000' });
      return { key, title: text(i), given: 'PC = 1000, LABEL = 2000', ctl: c, on, used, val, jump: 1, aluOp: X, result: 'Next PC = 2000. No register and no memory location changes.', r,
        notes: {
          if: 'PC = 1000, so instruction memory returns <code>' + hex(w) + '</code>. The adder still works out 1004.',
          id: 'Opcode 2 is <code>j</code>, so the control unit sets <b>Jump = 1</b>. There are no registers to read: bits [25–0] hold 500.',
          ex: 'Nothing for the ALU to do. ALUSrc and the ALU operation are don’t care.', mem: 'Data memory is not used: MemRead = 0 and MemWrite = 0.', wb: 'No register is written: RegWrite = 0.',
          pc: 'Shift 500 left by 2 to get 2000 (28 bits), and put the top 4 bits of PC + 4 (0000) in front. Jump = 1 sends that address to the PC: <b>next PC = 2000</b>.'
        } };
    }
    on.push('rs', 'rd1', 'rd1b', 'aluctl'); used.push('REG', 'ALU', 'AC');
    Object.assign(val, { op: num(isR ? 0 : OPCODE[i.op]), rs: num(REG[i.rs]), rd1: num(r.rd1), aluctl: r.aluOp, alu: num(r.alu) });
    const rtRead = isR || br || i.op === 'sw';
    on.push('rt'); val.rt = num(REG[i.rt]);
    if (rtRead) { val.rd2 = num(r.rd2); on.push('rd2'); if (i.op !== 'sw') on.push('rd2b'); }
    if (isR) { on.push('rd', 'funct'); val.rd = num(REG[i.rd]); val.funct = FUNCT[i.op].toString(2).padStart(6, '0'); }
    else { on.push('imm'); used.push('SX'); val.imm = num(i.imm); val.sx = num(r.ext); on.push('sx'); if (!br) on.push('sxm'); }
    used.push('M2'); on.push('b');
    if (c.RegWrite) { on.push('wreg', 'wb'); used.push('M1', 'M3'); val.wreg = num(REG[r.write.reg]); val.wb = 'Write data = ' + num(r.write.value); if (c.RegDst === 0) on.push('rtmux'); on.push(c.MemtoReg ? 'mem' : 'alu2'); }
    if (c.MemRead || c.MemWrite) { on.push('alu'); used.push('DM'); }
    if (c.MemRead) val.mem = num(r.memOut);
    if (c.MemWrite) { on.push('rd2mem'); val.rd2mem = num(r.rd2); }
    used.push('M4', 'AND'); on.push('zero', 'and', 'npc'); val.zero = 'Zero = ' + r.zero; val.and = num(r.and); val.npc = 'Next PC = ' + r.nextPc;
    if (br) { on.push('pc4br', 'sxsh', 'sh', 'br'); used.push('SH2', 'ADDB'); val.sh = num(r.ext * 4); val.br = num(r.target); }
    const calc = r.aluOp === 'NOR' ? 'NOT (10 OR 20) = −31' : num(r.rd1) + ' ' + SIGN[r.aluOp] + ' ' + num(r.b) + ' = ' + num(r.alu);
    const second = c.ALUSrc ? '<b>ALUSrc = 1</b> picks the ' + (i.op === 'andi' || i.op === 'ori' ? 'zero' : 'sign') + '-extended immediate (' + r.ext + ') as the second input.' : '<b>ALUSrc = 0</b> picks Read data 2 (' + r.rd2 + ') as the second input.';
    const notes = {
      if: 'PC = 1000, so instruction memory returns <code>' + hex(w) + '</code>. At the same time the adder works out 1000 + 4 = 1004.',
      id: 'rs = ' + reg(i.rs) + ' is read and gives ' + r.rd1 + '. ' + (rtRead ? 'rt = ' + reg(i.rt) + ' is read and gives ' + r.rd2 + '. ' : 'rt = ' + reg(i.rt) + ' is the destination here, not a source. ') + (c.RegDst === 1 ? '<b>RegDst = 1</b> picks rd, so the result will go to ' + i.rd + '.' : c.RegDst === 0 ? '<b>RegDst = 0</b> picks rt, so the result will go to ' + i.rt + '.' : 'Nothing will be written to a register, so <b>RegDst = X</b>.'),
      ex: second + ' The ALU does ' + r.aluOp + ': ' + calc + (c.MemRead || c.MemWrite ? ', which is the <b>memory address</b>.' : '.') + ' Zero = ' + r.zero + '.',
      mem: c.MemRead ? '<b>MemRead = 1</b>. Address 2008 is read and gives 50.' : c.MemWrite ? '<b>MemWrite = 1</b>. Read data 2 (50) is stored at address 2008.' : 'Data memory is not used: MemRead = 0 and MemWrite = 0.',
      wb: c.RegWrite ? '<b>MemtoReg = ' + c.MemtoReg + '</b> picks the ' + (c.MemtoReg ? 'memory output' : 'ALU result') + ' (' + num(r.write.value) + ') and <b>RegWrite = 1</b> writes it into ' + r.write.reg + '.' : 'No register is written: <b>RegWrite = 0</b>, so <b>MemtoReg = X</b>.',
      pc: br ? 'Target = 1004 + 3 × 4 = 1016. ' + (i.op === 'bne' ? 'BranchNE = 1 sends NOT Zero to the AND gate: 1 AND ' + (1 - r.zero) : 'Branch AND Zero = 1 AND ' + r.zero) + ' = ' + r.and + ', so the branch is <b>' + (r.and ? 'taken: next PC = 1016' : 'not taken: next PC = 1004') + '</b>.' : 'Branch = 0, so the AND gate gives 0' + (r.zero ? ' <b>even though Zero = 1</b>' : '') + ' and the MUX picks PC + 4: <b>next PC = 1004</b>.'
    };
    const given = br ? '$t1 = ' + r.rd1 + ', $t2 = ' + r.rd2 + ', PC = 1000, LABEL = 1016' : i.op === 'lw' ? '$s0 = 2000, Memory[2008] = 50, PC = 1000' : i.op === 'sw' ? '$s0 = 2000, $t0 = 50, PC = 1000' : isR ? '$t1 = 10, $t2 = 20, PC = 1000' : '$t1 = 10, PC = 1000';
    const result = (r.write ? r.write.reg + ' = ' + num(r.write.value) + '. ' : r.store ? 'Memory[' + r.store.address + '] = ' + r.store.value + '. ' : 'No register or memory location changes. ') + 'Next PC = ' + r.nextPc + '.';
    const extra = i.op === 'bne' ? ['bne'] : i.op === 'andi' || i.op === 'ori' ? ['ext'] : [];
    return { key, title: text(i) + (key === 'beq' ? '  (equal)' : key === 'beqno' ? '  (not equal)' : ''), given, ctl: c, on, used, val, jump: 0, aluOp: r.aluOp, result, notes, extra, news: i.op === 'bne' ? { BranchNE: 1 } : extra.length ? { ExtOp: 1 } : null, r };
  }

  /* the past-final instructions: 252, 253 and 261 are worked on Lecture 9 slides 103 to 118; 243 and 251 are this guide's own */
  const row = (a, b, c, d, e, f, g, h, Jump) => ({ RegDst: a, Branch: b, MemRead: c, MemtoReg: d, ALUOp: e, MemWrite: f, ALUSrc: g, RegWrite: h, Jump });
  const FETCH = ['pcim', 'pcadd', 'four', 'pc4', 'instr', 'op'], BASE = ['PC', 'IM', 'ADD4', 'CTL'];
  const F0 = 'Instruction memory returns the instruction and the adder works out PC + 4, as always.', PC4 = 'Branch = 0 and Jump = 0, so <b>next PC = PC + 4</b>.';
  const custom = {
    dsadd: { title: 'ds $s0, $s1, 1024', given: '$s0 = $s1 + 1024', jump: 1, aluOp: 'ADD', ctl: row(0, 0, 0, 0, 'ADD', 0, 1, 1, 0),
      on: FETCH.concat(['rs', 'rt', 'rtmux', 'wreg', 'imm', 'sx', 'sxm', 'rd1', 'rd1b', 'b', 'aluctl', 'alu2', 'wb', 'njin', 'npcj']), used: BASE.concat(['REG', 'M1', 'SX', 'M2', 'ALU', 'AC', 'M3', 'M4', 'MJ']),
      val: { op: 'ds', rs: '$s1', rt: '$s0', wreg: '$s0', imm: '1024', sx: '1024', rd1: '$s1', aluctl: 'ADD', wb: 'Write data = $s1 + 1024', npcj: 'Next PC = PC + 4' },
      notes: { if: F0, id: 'rs holds $s1 and is read. rt holds $s0, the destination, so <b>RegDst = 0</b>.', ex: '<b>ALUSrc = 1</b> picks the sign-extended 1024. The ALU does ADD: $s1 + 1024.', mem: 'Data memory is not used: MemRead = 0, MemWrite = 0.', wb: '<b>MemtoReg = 0</b> picks the ALU result and <b>RegWrite = 1</b> writes it into $s0.', pc: PC4 },
      result: '$s0 = $s1 + 1024. This is addi under another name, so no new hardware is needed.' },
    cat: { title: 'cat $s0, $s1, 1024', given: 'Memory[$s0] = ($s1 × 8) + 1024', jump: 1, aluOp: 'ADD', extra: ['cat'], news: { ShiftA: 1, MemAddrSrc: 1, MemWriteDataSrc: 1 }, ctl: row(X, 0, 0, X, 'ADD', 1, 1, 0, 0),
      on: FETCH.concat(['rs', 'rt', 'imm', 'sx', 'sxm', 'rd1', 'rd2', 'b', 'aluctl', 'alu', 'rd2mem', 'njin', 'npcj']), used: BASE.concat(['REG', 'SX', 'M2', 'ALU', 'AC', 'DM', 'M4', 'MJ']),
      val: { op: 'cat', rs: '$s1', rt: '$s0', imm: '1024', sx: '1024', aluctl: 'ADD', npcj: 'Next PC = PC + 4' },
      notes: { if: F0, id: 'rs gives $s1 and rt gives $s0. Here $s0 is <b>read</b> (it holds the address), so nothing is written: <b>RegDst = X</b>.', ex: 'New: a shift left 3 and a MUX on the first ALU input. <b>ShiftA = 1</b> picks $s1 × 8. ALUSrc = 1 picks 1024. ALU: ADD.', mem: 'New: two MUXes, because address and data have swapped places compared with sw. <b>MemAddrSrc = 1</b> uses Read data 2 ($s0) as the address and <b>MemWriteDataSrc = 1</b> stores the ALU result. <b>MemWrite = 1</b>.', wb: '<b>RegWrite = 0</b>, so <b>MemtoReg = X</b>.', pc: PC4 },
      result: 'Memory[$s0] = ($s1 × 8) + 1024. No register changes.' },
    dsdiv: { title: 'ds $s0, $s1, 255', given: '$s0 = Memory[$s1 − 255 ÷ 64]', jump: 1, aluOp: 'SUB', extra: ['div'], news: { DivOff: 1 }, ctl: row(0, 0, 1, 1, 'SUB', 0, 1, 1, 0),
      on: FETCH.concat(['rs', 'rt', 'rtmux', 'wreg', 'imm', 'sx', 'rd1', 'rd1b', 'b', 'aluctl', 'alu', 'mem', 'wb', 'njin', 'npcj']), used: BASE.concat(['REG', 'M1', 'SX', 'M2', 'ALU', 'AC', 'DM', 'M3', 'M4', 'MJ']),
      val: { op: 'ds', rs: '$s1', rt: '$s0', wreg: '$s0', imm: '255', sx: '255', rd1: '$s1', b: '3', aluctl: 'SUB', alu: '$s1 − 3', wb: 'Write data = Memory[$s1 − 3]', npcj: 'Next PC = PC + 4' },
      notes: { if: F0, id: 'rs gives $s1. rt holds $s0, the destination, so <b>RegDst = 0</b>.', ex: '64 = 2<sup>6</sup>, so dividing by 64 is a <b>shift right by 6</b>: 255 → 3. New: that shifter and a MUX, with <b>DivOff = 1</b>. ALUSrc = 1 and the ALU does SUB: $s1 − 3.', mem: 'The result is an address. <b>MemRead = 1</b> reads Memory[$s1 − 3].', wb: '<b>MemtoReg = 1</b> picks the memory output and <b>RegWrite = 1</b> writes it into $s0.', pc: PC4 },
      result: '$s0 = Memory[$s1 − 3]. It is lw with a divided offset and a subtraction.' },
    csmax: { title: 'cs $s0, $s1, $s2', given: '$s0 = max($s1, $s2) × 8', jump: 1, aluOp: 'SLT', extra: ['max'], news: { ShiftWB: 1 }, ctl: row(1, 0, 0, 0, '10', 0, 0, 1, 0),
      on: FETCH.concat(['rs', 'rt', 'rd', 'wreg', 'rd1', 'rd1b', 'rd2', 'rd2b', 'b', 'aluctl', 'funct', 'wb', 'njin', 'npcj']), used: BASE.concat(['REG', 'M1', 'M2', 'ALU', 'AC', 'M3', 'M4', 'MJ']),
      val: { op: 'cs', rs: '$s1', rt: '$s2', rd: '$s0', wreg: '$s0', aluctl: 'SLT', wb: 'Write data = max($s1, $s2) × 8', npcj: 'Next PC = PC + 4' },
      notes: { if: F0, id: 'R-type: rs gives $s1, rt gives $s2, and <b>RegDst = 1</b> picks rd ($s0).', ex: 'ALUSrc = 0 and the ALU does <b>SLT</b>: 1 if $s1 < $s2, otherwise 0. New: a MUX that uses <b>that ALU result bit</b> as its select, so 0 gives $s1 and 1 gives $s2. The control unit does not drive it.', mem: 'Data memory is not used: MemRead = 0, MemWrite = 0.', wb: 'New: a shift left 3 (× 8) and a MUX, with <b>ShiftWB = 1</b>. MemtoReg = 0 and RegWrite = 1 write it into $s0.', pc: PC4 },
      result: '$s0 = max($s1, $s2) × 8.' },
    cspc: { title: 'cs $s0, $s1, $s2', given: '$s0 = $s1 × 8, then PC = $s2', jump: 2, aluOp: X, extra: ['cspc'], news: { ShiftWB: 1, PCFromReg2: 1 }, ctl: row(1, 0, 0, 0, X, 0, X, 1, 0),
      on: ['pcim', 'instr', 'op', 'rs', 'rt', 'rd', 'wreg', 'rd1', 'wb', 'npcp'], used: ['PC', 'IM', 'CTL', 'REG', 'M1', 'M3'],
      val: { op: 'cs', rs: '$s1', rt: '$s2', rd: '$s0', wreg: '$s0', wb: 'Write data = $s1 × 8', npcp: 'Next PC = $s2' },
      notes: { if: 'Instruction memory returns the instruction.', id: 'R-type: rs gives $s1, rt gives $s2, and <b>RegDst = 1</b> picks rd ($s0).', ex: 'The ALU is not needed. Multiplying by 8 is a shift, done by new hardware, so <b>ALUSrc = X</b> and the ALU operation is X.', mem: 'Data memory is not used: MemRead = 0, MemWrite = 0.', wb: 'New: a shift left 3 on Read data 1 and a MUX, with <b>ShiftWB = 1</b>. MemtoReg = 0 and RegWrite = 1 write $s1 × 8 into $s0.', pc: 'New: one more MUX just before the PC. <b>PCFromReg2 = 1</b> picks Read data 2, so <b>next PC = $s2</b>.' },
      result: '$s0 = $s1 × 8 and next PC = $s2, in the same clock cycle.' },
    js: { title: 'js 1024', given: 'PC = PC + 1024 × 4', jump: 1, aluOp: X, extra: ['js'], news: { JumpRel: 1 }, ctl: row(X, 0, 0, X, X, 0, X, 0, 1),
      on: ['pcim', 'instr', 'op', 'j26', 'npcj'], used: ['PC', 'IM', 'CTL', 'JSH', 'MJ'],
      val: { op: 'js', j26: '1024', npcj: 'Next PC = PC + 4096' },
      notes: { if: 'Instruction memory returns the instruction.', id: 'J-type: the only operand is the 26-bit constant, 1024. No registers are read.', ex: 'The ALU is not needed.', mem: 'Data memory is not used: MemRead = 0, MemWrite = 0.', wb: 'No register is written: <b>RegWrite = 0</b>.', pc: 'Reuse the jump path’s shift left 2: 1024 × 4 = 4096. New: an adder that adds it to the <b>current PC</b>, not PC + 4, and a MUX with <b>JumpRel = 1</b>. Jump = 1 sends it to the PC.' },
      result: 'Next PC = PC + 4096. No register or memory location changes.' },
    sum64: { title: 'cat $s0, $s1, $s2', given: '$s0 = Memory[($s1 + $s2) × 64]', jump: 1, aluOp: 'ADD', extra: ['sum64'], news: { ShiftAddr: 1 }, ctl: row(1, 0, 1, 1, 'ADD', 0, 0, 1, 0),
      on: FETCH.concat(['rs', 'rt', 'rd', 'wreg', 'rd1', 'rd1b', 'rd2', 'rd2b', 'b', 'aluctl', 'mem', 'wb', 'njin', 'npcj']), used: BASE.concat(['REG', 'M1', 'M2', 'ALU', 'AC', 'DM', 'M3', 'M4', 'MJ']),
      val: { op: 'cat', rs: '$s1', rt: '$s2', rd: '$s0', wreg: '$s0', rd1: '$s1', rd2: '$s2', aluctl: 'ADD', wb: 'Write data = Memory[($s1 + $s2) × 64]', npcj: 'Next PC = PC + 4' },
      notes: { if: F0, id: 'R-type layout: rs gives $s1, rt gives $s2, and <b>RegDst = 1</b> picks rd ($s0).', ex: '<b>ALUSrc = 0</b> picks $s2. The ALU does ADD: $s1 + $s2.', mem: '64 = 2<sup>6</sup>, so × 64 is a <b>shift left by 6</b>. New: that shifter on the ALU result and a MUX before the memory address, with <b>ShiftAddr = 1</b>. <b>MemRead = 1</b> reads that address.', wb: '<b>MemtoReg = 1</b> picks the memory output and <b>RegWrite = 1</b> writes it into $s0.', pc: PC4 },
      result: '$s0 = Memory[($s1 + $s2) × 64]. It is lw with two registers making the address.' },
    mask: { title: 'fa $s1, $s0', given: '$s1 = $s0 with every odd bit made 0', jump: 1, aluOp: 'AND', extra: ['mask'], news: { MaskSrc: 1 }, ctl: row(0, 0, 0, 0, 'AND', 0, 1, 1, 0),
      on: FETCH.concat(['rs', 'rt', 'rtmux', 'wreg', 'rd1', 'rd1b', 'b', 'aluctl', 'alu2', 'wb', 'njin', 'npcj']), used: BASE.concat(['REG', 'M1', 'M2', 'ALU', 'AC', 'M3', 'M4', 'MJ']),
      val: { op: 'fa', rs: '$s0', rt: '$s1', wreg: '$s1', rd1: '$s0', aluctl: 'AND', wb: 'Write data = $s0 AND 0x55555555', npcj: 'Next PC = PC + 4' },
      notes: { if: F0, id: 'rs gives $s0. The paper puts rd in the <b>second</b> 5-bit field, bits [20–16], which is where rt normally sits. So <b>RegDst = 0</b> is what picks $s1.', ex: 'New: the constant 0x55555555 and a MUX, with <b>MaskSrc = 1</b>. <b>ALUSrc = 1</b> passes it on and the ALU does AND, which keeps the even bits and clears the odd ones.', mem: 'Data memory is not used: MemRead = 0, MemWrite = 0.', wb: '<b>MemtoReg = 0</b> picks the ALU result and <b>RegWrite = 1</b> writes it into $s1.', pc: PC4 },
      result: '$s1 = $s0 AND 0x55555555. It is andi with a fixed 32-bit constant.' },
    twice: { title: 'powerload $s0, $s1, $s2', given: '$s0 = Memory[2 × $s1 + 2 × $s2]', jump: 1, aluOp: 'ADD', extra: ['twice'], news: { Double: 1 }, ctl: row(1, 0, 1, 1, 'ADD', 0, 0, 1, 0),
      on: FETCH.concat(['rs', 'rt', 'rd', 'wreg', 'rd1', 'rd2', 'b', 'aluctl', 'alu', 'mem', 'wb', 'njin', 'npcj']), used: BASE.concat(['REG', 'M1', 'M2', 'ALU', 'AC', 'DM', 'M3', 'M4', 'MJ']),
      val: { rs: '$s1', rt: '$s2', rd: '$s0', wreg: '$s0', aluctl: 'ADD', wb: 'Write data = Memory[2$s1 + 2$s2]', npcj: 'Next PC = PC + 4' },
      notes: { if: F0, id: 'R-type layout: rs gives $s1 (a), rt gives $s2 (b), and <b>RegDst = 1</b> picks rd ($s0).', ex: '× 2 is a <b>shift left by 1</b>. New: a shifter and a MUX on each register value. One signal can drive both MUXes, <b>Double = 1</b>. ALUSrc = 0 and the ALU does ADD: 2a + 2b.', mem: 'The sum is an address. <b>MemRead = 1</b> reads it.', wb: '<b>MemtoReg = 1</b> picks the memory output and <b>RegWrite = 1</b> writes it into $s0.', pc: PC4 },
      result: '$s0 = Memory[2 × $s1 + 2 × $s2].' },
    aj: { title: 'aj 1024', given: 'if Memory[1024] > PC + 4 then PC = 1024', jump: 2, aluOp: X, extra: ['aj'], news: { AJ: 1 }, ctl: row(X, 0, 1, X, X, 0, X, 0, 0),
      on: FETCH.concat(['j26', 'jtop', 'jaddr', 'njin', 'npcq', 'npcp']), used: BASE.concat(['DM', 'M4', 'JSH', 'MJ']),
      val: { op: 'aj', j26: '256', npcp: 'Next PC = 1024 or PC + 4' },
      notes: { if: F0 + ' Here PC + 4 is needed twice: for the comparison, and as the next PC if there is no jump.', id: 'J-type: no registers. As with <code>j</code>, the field holds 1024 ÷ 4 = <b>256</b>, and the shift left 2 turns it back into 1024.', ex: 'The ALU is not needed.', mem: 'New: a MUX on the memory address, with <b>AJ = 1</b>, so the address is the jump address, 1024. <b>MemRead = 1</b> gives B = Memory[1024].', wb: 'No register is written: <b>RegWrite = 0</b>, so RegDst and MemtoReg are X.', pc: 'New: a comparator (is B > PC + 4?), an AND gate with AJ, and a MUX before the PC. True: <b>next PC = 1024</b>. False: Jump = 0 lets PC + 4 through.' },
      result: 'Next PC = 1024 if Memory[1024] > PC + 4, otherwise PC + 4. Memory is only read.' },
    cp: { title: 'cp $s0, $s1, 5', given: 'A = $s1 << 5, B = Memory[$s0]; if A > B then PC = A − B', jump: 2, aluOp: X, extra: ['cp'], news: { CP: 1 }, ctl: row(X, 0, 1, X, X, 0, X, 0, 0),
      on: FETCH.concat(['rs', 'rt', 'rd1', 'rd2', 'njin', 'npcq', 'npcp']), used: BASE.concat(['REG', 'DM', 'M4', 'MJ']),
      val: { op: '0', rs: '16', rt: '17', npcp: 'Next PC = A − B or PC + 4' },
      notes: { if: F0, id: 'The numbers given put $s0 (16) in <b>rs</b> and $s1 (17) in <b>rt</b>. So Read data 1 is the address and Read data 2 is the value to shift. rd is not used.', ex: 'New: a shifter on Read data 2, with the amount from <b>shamt, bits [10–6] = 5</b>. Its output is A = $s1 × 32. The ALU is not used.', mem: 'New: a MUX on the memory address, with <b>CP = 1</b>, so the address is $s0. <b>MemRead = 1</b> gives B.', wb: 'No register is written: <b>RegWrite = 0</b>, so RegDst and MemtoReg are X.', pc: 'New: a subtractor (A − B), a comparator (is A > B?), an AND gate and a MUX before the PC. If A > B then <b>next PC = A − B</b>, otherwise next PC = PC + 4.' },
      result: 'Next PC = A − B if A > B, otherwise PC + 4. Memory is only read.' }
  };
  function spec(key) { return std[key] ? standard(key) : Object.assign({ key }, custom[key]); }

  const api = { execute, control, aluOperation, word, hex, spec, STD: Object.keys(std), CUSTOM: Object.keys(custom), std, CONTROL, ALU_BITS, WIRES, PARTS, EXTRA, SPOT, BUILD, STAGES, draw };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.Datapath = api;

  /* ================= 4. the page widgets ================= */
  const order = STAGES.map(s => s[0]);
  function picture(sp, stage) {
    const k = stage === 'all' ? 99 : order.indexOf(stage), on = new Set(sp.on);
    return draw({ ctl: sp.ctl, jump: sp.jump, on, used: new Set(sp.used), val: sp.val, extra: sp.extra, stage, seen: st => order.indexOf(st) <= k, label: sp.title + ' on the single-cycle datapath' });
  }
  function signals(sp) {
    const cells = CONTROL.map(c => [c, c === 'ALUOp' ? sp.aluOp : sp.ctl[c]]).map(p => p[0] === 'ALUOp' ? ['ALU operation', p[1]] : p);
    if (sp.jump) cells.push(['Jump', sp.ctl.Jump]);
    Object.keys(sp.news || {}).forEach(n => cells.push([n, sp.news[n], 1]));
    return '<div class="sigs">' + cells.map(c => '<div class="' + (c[2] ? 'n' : c[1] === X ? 'x' : c[1] === 1 ? 'one' : '') + '"><small>' + c[0] + '</small><b>' + c[1] + '</b></div>').join('') + '</div>';
  }
  function player(el) {
    const keys = el.dataset.list.split(','), hide = el.dataset.hide === '1';
    let sp, step;
    el.innerHTML = '<header>' + esc(el.dataset.name || 'Watch it on the datapath') + '</header><div>' +
      (keys.length > 1 ? '<div class="dppick" role="group" aria-label="Instruction">' + keys.map(k => '<button type="button" data-k="' + k + '">' + esc(spec(k).title) + '</button>').join('') + '</div>' : '') +
      '<p class="dpgiven"></p><div class="dpsteps" role="group" aria-label="Stage"></div><div class="dpwrap" tabindex="0" aria-label="Datapath diagram, scrolls sideways on a small screen"></div><p class="dpnote" aria-live="polite"></p><div class="dpnav"><button type="button" class="btn" data-m="-1">Back</button><button type="button" class="btn pri" data-m="1">Next stage</button></div><div class="dpout"></div></div>';
    const q = s => el.querySelector(s), steps = STAGES.concat([['all', 'Whole picture']]);
    q('.dpsteps').innerHTML = steps.map((s, i) => '<button type="button" data-s="' + i + '">' + (i < 6 ? '<i>' + (i + 1) + '</i>' : '') + s[1] + '</button>').join('');
    function paint() {
      const id = steps[step][0];
      q('.dpgiven').innerHTML = '<code>' + esc(sp.title) + '</code> <span>' + esc(sp.given) + '</span>';
      q('.dpwrap').innerHTML = picture(sp, id);
      q('.dpnote').innerHTML = id === 'all' ? '<b>Result:</b> ' + esc(sp.result) : sp.notes[id];
      q('.dpout').innerHTML = id === 'all' ? '<h4>Control signals to write on the sheet</h4>' + signals(sp) : '';
      el.querySelectorAll('[data-s]').forEach((b, i) => { b.setAttribute('aria-pressed', String(i === step)); });
      el.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === sp.key)));
      q('[data-m="-1"]').disabled = step === 0; q('[data-m="1"]').disabled = step === steps.length - 1;
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.k) { sp = spec(b.dataset.k); }
      else if (b.dataset.s) step = +b.dataset.s;
      else if (b.dataset.m) step += +b.dataset.m;
      paint();
    });
    sp = spec(keys[0]); step = hide || el.dataset.start === '0' ? 0 : steps.length - 1; paint();
  }
  function buildPicture(n, fresh) {
    const parts = new Set(), wires = new Set();
    BUILD.slice(0, n + 1).forEach(b => { b.parts.forEach(p => parts.add(p)); b.wires.concat(b.c).forEach(w => wires.add(w)); });
    const f = BUILD[n];
    return draw({ parts, wires, jump: 0, fresh: new Set(fresh ? f.wires.concat(f.c) : []), freshParts: new Set(fresh ? f.parts : []), seen: () => true, label: 'The datapath after adding: ' + f.t });
  }
  function builder(el) {
    let n = 0;
    el.innerHTML = '<header>Build the datapath, one piece at a time</header><div><div class="dpsteps"></div><div class="dpwrap" tabindex="0" aria-label="Datapath diagram, scrolls sideways on a small screen"></div><p class="dpnote" aria-live="polite"></p><div class="dpnav"><button type="button" class="btn" data-m="-1">Back</button><button type="button" class="btn pri" data-m="1">Add the next piece</button></div></div>';
    const q = s => el.querySelector(s);
    q('.dpsteps').innerHTML = BUILD.map((b, i) => '<button type="button" data-s="' + i + '"><i>' + (i + 1) + '</i>' + b.t + '</button>').join('');
    function paint() {
      q('.dpwrap').innerHTML = buildPicture(n, true); q('.dpnote').textContent = BUILD[n].note;
      el.querySelectorAll('[data-s]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
      q('[data-m="-1"]').disabled = n === 0; q('[data-m="1"]').disabled = n === BUILD.length - 1;
    }
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; n = b.dataset.s ? +b.dataset.s : n + +b.dataset.m; paint(); });
    paint();
  }
  api.widgets = { datapath: player, dpbuild: builder };
  api.figures = function () {
    document.querySelectorAll('[data-dpfig]').forEach(el => { if (el.dataset.ready) return; el.dataset.ready = '1'; const cap = el.innerHTML; el.innerHTML = '<div class="dpwrap" tabindex="0" aria-label="Datapath diagram, scrolls sideways on a small screen">' + buildPicture(+el.dataset.dpfig, true) + '</div><figcaption>' + cap + '</figcaption>'; });
  };
})(typeof window !== 'undefined' ? window : globalThis);
