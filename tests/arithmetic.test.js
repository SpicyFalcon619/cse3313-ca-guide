'use strict';
/* Content 09: the multiplication and division practice problems and the step tables in the guide. */
const test = require('node:test');
const assert = require('node:assert/strict');
const arith = require('../src/arith.js');

const bits = (v, w) => v.toString(2).padStart(w, '0');

test('Content 09 slide 3: 1000 x 1001 = 1001000', () => {
  assert.equal(bits(arith.multiply(0b1000, 0b1001, 4).product, 7), '1001000');
});

test('Content 09 slides 5 and 8: the two practice products, both algorithms', () => {
  for (const mult of [arith.multiply, arith.multiplyOptimized]) {
    assert.equal(bits(mult(0b0110, 0b0111, 4).product, 6), '101010');
    assert.equal(bits(mult(0b1110, 0b1010, 4).product, 8), '10001100');
  }
});

test('Content 09: basic multiplier step table for 0110 x 0111 matches the guide', () => {
  const rows = arith.multiply(6, 7, 4).steps.map(s => [s.bit, bits(s.multiplicand, 8), bits(s.multiplier, 4), bits(s.product, 8)]);
  assert.deepEqual(rows, [
    [1, '00001100', '0011', '00000110'],
    [1, '00011000', '0001', '00010010'],
    [1, '00110000', '0000', '00101010'],
    [0, '01100000', '0000', '00101010'],
  ]);
});

test('Content 09: optimised multiplier step table for 0110 x 0111 matches the guide', () => {
  const rows = arith.multiplyOptimized(6, 7, 4).steps.map(s => [s.bit, bits(s.afterAdd, 8), bits(s.product, 8)]);
  assert.deepEqual(rows, [
    [1, '01100111', '00110011'],
    [1, '10010011', '01001001'],
    [1, '10101001', '01010100'],
    [0, '01010100', '00101010'],
  ]);
});

test('Content 09 slide 12: 10 / 3 = 3 remainder 1, and the step table', () => {
  const r = arith.divide(10, 3, 4);
  assert.equal(r.quotient, 3); assert.equal(r.remainder, 1);
  assert.deepEqual(r.steps.map(s => [bits(s.A, 5), bits(s.Q, 4), s.negative]), [
    ['00001', '0100', true], ['00010', '1000', true], ['00010', '0001', false], ['00001', '0011', false],
  ]);
});

test('Content 09 slide 9: 1001010 / 1000 = 1001 remainder 10', () => {
  const r = arith.divide(0b1001010, 0b1000, 7);
  assert.equal(bits(r.quotient, 4), '1001'); assert.equal(r.remainder, 2);
});

test('Content 09: division invariants and the zero-divisor check', () => {
  for (let a = 0; a < 16; a++) for (let b = 1; b < 16; b++) {
    const r = arith.divide(a, b, 4);
    assert.equal(r.quotient, Math.floor(a / b)); assert.equal(r.remainder, a % b);
    assert.equal(b * r.quotient + r.remainder, a);
  }
  assert.throws(() => arith.divide(5, 0, 4), /zero divisor/);
  const m = arith.divide(13, 2, 4); assert.equal(m.quotient, 6); assert.equal(m.remainder, 1);
});

test('Content 09: multiplication is correct for every 4-bit pair', () => {
  for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
    assert.equal(arith.multiply(a, b, 4).product, a * b);
    assert.equal(arith.multiplyOptimized(a, b, 4).product, a * b);
  }
  assert.equal(arith.multiply(5, 3, 4).product, 15);
});
