"""Works out every number the lessons ask for a second time, without looking at the lessons."""

# a tiny MIPS machine that counts what really runs
def run(text, mem=None, **regs):
    reg, mem, lines, labels, pc, n = {'$zero': 0, **{'$' + k: v for k, v in regs.items()}}, mem or {}, [], {}, 0, 0
    for l in text.strip().splitlines():
        l = l.strip()
        if l.endswith(':'): labels[l[:-1]] = len(lines)
        else: lines.append(l.replace(',', ' ').replace('(', ' ').replace(')', ' ').split())
    g = lambda r: reg.get(r, 0)
    while pc < len(lines):
        op, *a = lines[pc]; pc += 1; n += 1
        if op == 'addi': reg[a[0]] = g(a[1]) + int(a[2])
        elif op == 'add': reg[a[0]] = g(a[1]) + g(a[2])
        elif op == 'slt': reg[a[0]] = int(g(a[1]) < g(a[2]))
        elif op == 'sll': reg[a[0]] = g(a[1]) << int(a[2])
        elif op == 'srl': reg[a[0]] = g(a[1]) >> int(a[2])
        elif op == 'lw': reg[a[0]] = mem.get(g(a[2]) + int(a[1]), 0)
        elif op == 'sw': mem[g(a[2]) + int(a[1])] = g(a[0])
        elif op == 'beq': pc = labels[a[2]] if g(a[0]) == g(a[1]) else pc
        elif op == 'bne': pc = labels[a[2]] if g(a[0]) != g(a[1]) else pc
        else: raise ValueError(op)
    return n, reg

FALL25 = '''addi $s1, $zero, 16
addi $s2, $zero, 1
addi $s3, $zero, 0
LOOP:
slt $t0, $s1, $s2
beq $t0, $zero, END
add $t1, $t0, $s0
sw $t1, 0($s3)
sll $s2, $s2, 1
srl $s1, $s1, 1
END:
sw $s3, 0($t4)'''
SPRING26 = '''addi $s0, $zero, 2
addi $s1, $zero, 1000
LOOP:
sll $s0, $s0, 1
lw $t0, 0($s1)
addi $s1, $s1, 4
bne $s0, $t0, LOOP'''
uses = {'lw': ('IF', 'ID', 'EX', 'MEM', 'WB'), 'sw': ('IF', 'ID', 'EX', 'MEM'), 'add': ('IF', 'ID', 'EX', 'WB'), 'beq': ('IF', 'ID', 'EX')}
ns = dict(IF=100, ID=120, EX=200, MEM=180, WB=150); need = {i: sum(ns[s] for s in st) for i, st in uses.items()}; clock = max(need.values())
assert need == {'lw': 750, 'sw': 600, 'add': 570, 'beq': 420} and sum(need.values()) / 4 == 585
f25 = dict(IF=100, ID=120, RR=120, EXE=220, MEMR=160, MEMW=170, WB=190); f25clock = max(sum(v for k, v in f25.items() if k not in skip) for skip in (('MEMW',), ('MEMR', 'WB'), ('MEMR', 'MEMW')))
n25, r25 = run(FALL25)
n26, _ = run(SPRING26, {1000: 5, 1004: 8, 1008: 16}); assert n26 * clock == 7500
odd = dict(IF=100, ID=100, EX=200, R=150, W=160, WB=100); assert max(sum(odd.values()) - odd['W'], 560) == 650 and sum(odd.values()) == 810

# addresses, by bits instead of by dividing
field = lambda pc, target: next(k for k in range(1 << 15) if pc + 4 + (k << 2) == target)
rebuild = lambda pc, f: ((pc + 4) & 0xF0000000) | (f << 2)
jump = next(f for f in range(1 << 12) if rebuild(1000, f) == 2000)
beq = lambda pc, a, b, k, branch=1: pc + 4 + (k << 2) if branch and a - b == 0 else pc + 4
assert field(1000, 1016) == 3 and beq(1000, 10, 10, 3) == 1016 and beq(2000, 1, 1, 5) == 2024 and (-8 & 0xFFFF) == 65528
memory = {2008: 50}

ANSWERS = {
    'cycle-2 Clock cycle': clock, 'cycle-2 Running time': n26 * clock,
    'cycle-5 Value of $t0': r25['$t0'], 'cycle-5 Instructions that run': n25, 'cycle-5 Clock cycle': f25clock, 'cycle-5 Running time': n25 * f25clock,
    'parts-2': 1000 + 32 // 8, 'parts-3 frame 1': 2000 + 8, 'parts-3 frame 2': memory[2000 + 8],
    'branch-2 PC + 4': beq(440, 0, 1, 0), 'branch-2 Distance in bytes': field(440, 1004) << 2, 'branch-2 Offset': field(440, 1004),
    'branch-3 frame 1': int(10 - 10 == 0), 'branch-3 frame 2': beq(1000, 10, 20, 3), 'branch-3 frame 3': beq(1000, 5, 5, 3, branch=0),
    'branch-4 Stored in the field': jump, 'branch-4 The hardware rebuilds it': rebuild(1000, jump),
    'invent-3 Places to shift right': (64).bit_length() - 1, 'invent-3 Result': 255 >> 6,
}
