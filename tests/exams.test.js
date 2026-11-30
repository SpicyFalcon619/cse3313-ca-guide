'use strict';
/* Midterms 251, 252, 253, 261 and Class Tests 1 and 2: the numbers and encodings printed in the exam chapters. */
const test = require('node:test');
const assert = require('node:assert/strict');
const perf = require('../src/perf.js');
const arith = require('../src/arith.js');
const { encodeMips } = require('../src/mips.js');

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), a + ' vs ' + b);
const f = (asm, pc) => encodeMips(asm, pc).fields.map(x => x.value);
const bits = n => Math.ceil(Math.log2(n));
const ns = (cycles, hz) => cycles / hz * 1e9;

test('Midterm 251 Q1: affected and unaffected time, improvement factor, class C count', () => {
  const p1 = 100 * 2 + 110 * 1.5 + 116 * 2.2, p2 = 112 * 2 + 100 * 1.5 + 40 * 2.2;
  near(p1, 620.2); near(p2, 462);
  near(ns(p1, 2e9), 310.1); near(ns(p2, 2e9), 231);
  near(450 - ns(p1, 2e9), 139.9); near(450 - ns(p2, 2e9), 219);
  near(perf.requiredSpeedup(310.1, 139.9, 450 / 3), 30.70297, 1e-5);
  assert.equal(perf.requiredSpeedup(231, 219, 450 / 3), Infinity);
  near((p1 - (112 * 2 + 100 * 1.5)) / 2.2, 111.909, 1e-5);
});

test('Midterm 251 Q2: machine code of the first eight lines, shamt limit, beq field', () => {
  assert.deepEqual(f('addi $s0, $zero, 15', 100), [8, 0, 16, 15]);
  assert.deepEqual(f('srl $t0, $s0, 3', 104), [0, 0, 16, 8, 3, 2]);
  assert.deepEqual(f('sll $t0, $t0, 3', 108), [0, 0, 8, 8, 3, 0]);
  assert.deepEqual(f('sub $t0, $s0, $t0', 112), [0, 16, 8, 8, 0, 34]);
  assert.deepEqual(f('or $t0, $t0, $a0', 116), [0, 8, 4, 8, 0, 37]);
  assert.deepEqual(f('nor $t1, $a1, $zero', 120), [0, 5, 0, 9, 0, 39]);
  assert.deepEqual(f('and $s1, $t0, $t1', 124), [0, 8, 9, 17, 0, 36]);
  assert.deepEqual(f('jr $ra', 128), [0, 31, 0, 0, 0, 8]);
  assert.throws(() => encodeMips('sll $t0, $s1, 40'), /Shift amount/);
  const field = 32 - 6 - 2 * bits(256);
  assert.equal(field, 10); assert.equal(2 ** (field - 1) - 1, 511); assert.equal(511 * 4, 2044);
});

test('Midterm 251 Q3: 7 x 9 with the optimised multiplier, and the product register size', () => {
  const r = arith.multiplyOptimized(7, 9, 4);
  assert.equal(r.product, 63); assert.equal(r.product.toString(2).padStart(8, '0'), '00111111');
  assert.equal(2 * 5, 10);
});

test('Midterm 252 Q1: table cycles, CPI of B, improvement factor', () => {
  const cycles = 4 * 2 + 4 * 1 + 2 * 4 + 1 * 4 + 2 * 3 + 2 * 4 + 3 * 2 + 2 * 8, ic = 4 + 4 + 2 + 1 + 2 + 2 + 3 + 2;
  assert.equal(cycles, 60); assert.equal(ic, 20);
  near(ns(cycles, 2e9), 30);
  near(15e-9 * 10e9 / ic, 7.5);
  near(perf.requiredSpeedup(30 * 0.65, 30 * 0.35, 15), 13 / 3, 1e-9);
});

test('Midterm 252 Q2: machine code with labels, MIPS 3313 constant field, widths', () => {
  assert.deepEqual(f('slt $t3, $t5, $s1', 104), [0, 13, 17, 11, 0, 42]);
  assert.deepEqual(f('bne $t3, $zero, 124', 108), [5, 11, 0, 3]);
  assert.deepEqual(f('sw $t5, 20($s4)', 112), [43, 20, 13, 20]);
  assert.deepEqual(f('j 100', 116), [2, 25]);
  assert.deepEqual(f('andi $t2, $s3, 30', 120), [12, 19, 10, 30]);
  assert.deepEqual(f('sub $t2, $a0, $s3', 128), [0, 4, 19, 10, 0, 34]);
  const constant = 16 - 3 - 2 * bits(16);
  assert.equal(constant, 5); assert.equal(2 ** (constant - 1) - 1, 15); assert.equal(2 ** constant - 1, 31);
  assert.equal(arith.multiplyOptimized(5, 6, 4).product, 30);
  assert.equal(9 + 14, 23); assert.equal(23 + 23, 46);
});

test('Midterm 253 Q1: affected and unaffected time, clock for half the time, improvement', () => {
  assert.equal(10 * 3, 30); assert.equal(5 * 6, 30); assert.equal(4 * 2, 8);
  near(ns(30, 2e9), 15); near(50 - 15, 35);
  near(50e-9 * 2e9 / 25e-9 / 1e9, 4);
  near(perf.improvedTime(15, 35, 2), 42.5); near(50 / 42.5, 1.17647, 1e-5);
});

test('Midterm 253 Q2: machine code with labels, field size and the two errors', () => {
  assert.deepEqual(f('bne $s0, $t8, 120', 104), [5, 16, 24, 3]);
  assert.deepEqual(f('sub $t3, $s1, $s5', 108), [0, 17, 21, 11, 0, 34]);
  assert.deepEqual(f('ori $t2, $t7, 42', 112), [13, 15, 10, 42]);
  assert.deepEqual(f('lw $t1, 20($t2)', 116), [35, 10, 9, 20]);
  assert.deepEqual(f('slt $t1, $s2, $s5', 124), [0, 18, 21, 9, 0, 42]);
  assert.deepEqual(f('j 100', 128), [2, 25]);
  const field = 32 - 6 - 2 * bits(256);
  assert.equal(field, 10);
  assert.ok(1024 > 2 ** field - 1);          // 1024 does not fit in an unsigned 10-bit andi constant
  assert.ok(300 * 4 > 2 ** (field - 1) - 1); // arr[300] is beyond a signed 10-bit load offset
});

test('Midterm 253 Q3: 13 / 6 with the restoring divider', () => {
  const r = arith.divide(13, 6, 4);
  assert.equal(r.quotient, 2); assert.equal(r.remainder, 1);
  assert.deepEqual(r.steps.map(s => [s.A, s.Q]), [[1, 10], [3, 4], [0, 9], [1, 2]]);
});

test('Midterm 261 Q1: delay by class, speedup and the class C count for Q', () => {
  const a = 100 * 2, b = 110 * 1, c = 116 * 3;
  assert.deepEqual([a, b, c], [200, 110, 348]); assert.ok(c > a && c > b);
  near(ns(a + b + c, 2e9), 329);
  near(perf.improvedTime(174, 155, 3), 213); near(329 / 213, 1.5446, 1e-4);
  const x = (329 * 200 - 163 * 280) / (3 * 163 - 329);
  near(x, 126);
  near((80 * 2 + 120 * 1 + 126 * 3) / (80 + 120 + 126), 658 / 326);
});

test('Midterm 261 Q2: machine code with labels, field sizes, andi range', () => {
  assert.deepEqual(f('slt $t0, $s1, $s2', 104), [0, 17, 18, 8, 0, 42]);
  assert.deepEqual(f('beq $t0, $zero, 124', 108), [4, 8, 0, 3]);
  assert.deepEqual(f('lw $t1, 32($s0)', 112), [35, 16, 9, 32]);
  assert.deepEqual(f('sll $t2, $t1, 10', 116), [0, 0, 9, 10, 10, 0]);
  assert.deepEqual(f('j 100', 120), [2, 25]);
  assert.deepEqual(f('add $v0, $a0, $ra', 128), [0, 4, 31, 2, 0, 32]);
  assert.equal(bits(1000), 10);
  const constant = 32 - 6 - 2 * bits(1000);
  assert.equal(constant, 6);
  assert.equal(2 ** (constant - 1) - 2, 30); assert.equal(2 ** constant - 2, 62);
  assert.ok(1023 > 2 ** constant - 1);
});

test('Midterm 261 Q3: 9 x 8 with the basic multiplier', () => {
  const r = arith.multiply(9, 8, 4);
  assert.equal(r.product, 72); assert.equal(r.product.toString(2).padStart(8, '0'), '01001000');
  assert.deepEqual(r.steps.map(s => s.bit), [0, 0, 0, 1]);
});

test('Class Test 1: cycles, times, CPI and Amdahl', () => {
  const cycles = 4 * 1 + 2 * 3 + 2 * 4 + 2 * 2;
  assert.equal(cycles, 22); near(ns(cycles, 2e9), 11);
  near(5.5e-9 * 10e9 / 10, 5.5);
  near(ns(8 + 4, 2e9), 6); near(ns(4 + 6, 2e9), 5);
  near(perf.improvedTime(6, 5, 2), 8); near(11 / 8, 1.375);
});

test('Class Test 2: the instructor key', () => {
  assert.deepEqual(f('slt $t3, $s2, $s6', 204), [0, 18, 22, 11, 0, 42]);
  assert.deepEqual(f('bne $t3, $zero, 224', 208), [5, 11, 0, 3]);
  assert.deepEqual(f('sw $t5, 28($s4)', 212), [43, 20, 13, 28]);
  assert.deepEqual(f('srl $t2, $t1, 3', 216), [0, 0, 9, 10, 3, 2]);
  assert.deepEqual(f('j 200', 220), [2, 50]);
  assert.deepEqual(f('sub $v0, $a1, $s3', 228), [0, 5, 19, 2, 0, 34]);
  const constant = 20 - 6 - 2 * bits(10);
  assert.equal(bits(10), 4); assert.equal(constant, 6);
  assert.equal(2 ** constant - 1 - 2, 61);
  assert.ok(50 <= 2 ** constant - 1);
  assert.deepEqual(f('ori $t0, $t1, 50', 100), [13, 9, 8, 50]);
});
