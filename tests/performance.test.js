'use strict';
/* Contents 03 and 04: every worked performance number in Tasmin Sanjida's slides. */
const test = require('node:test');
const assert = require('node:assert/strict');
const perf = require('../src/perf.js');

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), a + ' vs ' + b);

test('Content 03 slide 7 and 8: relative performance and elapsed time', () => {
  assert.equal(perf.speedup(15, 10), 1.5);
  assert.deepEqual(perf.elapsed(5, 0, 25), { cpu: 5, elapsed: 30 });
  assert.equal(20 + 5 + 2 + 3, 30);
});

test('Content 03 slide 10: 4 GHz is a 0.25 ns period', () => {
  close(perf.clockPeriod(4e9), 0.25e-9);
});

test('Content 03 slides 12-13: the faster clock for computer B is 4 GHz', () => {
  const cyclesA = perf.clockCycles(1, 0) + 10 * 2e9;
  assert.equal(cyclesA, 20e9);
  assert.equal(1.2 * cyclesA / 6, 4e9);
});

test('Content 03 slide 17: A is 1.2 times faster than B', () => {
  const a = 2.0 * 250, b = 1.2 * 500; // per instruction, in ps
  assert.equal(a, 500); assert.equal(b, 600);
  assert.ok(Math.abs(b / a - 1.2) < 1e-12);
});

test('Content 03 slide 19: weighted CPI', () => {
  assert.deepEqual(perf.instructionMix([[2, 1], [1, 2], [2, 3]]), { count: 5, cycles: 10, cpi: 2 });
  assert.deepEqual(perf.instructionMix([[4, 1], [1, 2], [1, 3]]), { count: 6, cycles: 9, cpi: 1.5 });
});

test('Content 03 slides 20-22: CPU time of the two small programs', () => {
  const ex2 = perf.instructionMix([[2, 3], [1, 2], [1, 4]]);
  assert.equal(ex2.cycles, 12);
  close(perf.cpuTime(ex2.cycles, 4e9), 3e-9);
  const ex3 = perf.instructionMix([[2, 3], [1, 2], [1, 4]]); // two addi, one sub (CPI 2), one sw
  close(perf.cpuTime(ex3.cycles, 8e9), 1.5e-9);
});

test('Content 03 slide 23 and Content 04 slides 2-4: three processors', () => {
  const p = [{ f: 3e9, cpi: 1.5 }, { f: 2.5e9, cpi: 1.0 }, { f: 4e9, cpi: 2.2 }];
  const perInstruction = p.map(x => x.cpi / x.f * 1e9); // ns
  close(perInstruction[0], 0.5); close(perInstruction[1], 0.4); close(perInstruction[2], 0.55);
  assert.equal(perInstruction.indexOf(Math.min(...perInstruction)), 1); // P2 is fastest
  assert.deepEqual(p.map(x => 10 * x.f), [30e9, 25e9, 40e9]);
  close(40e9 / 2.2, 18.1818181818e9, 1e-9);
  close(1 / (1 / 1.818e9), 1.818e9);
  assert.deepEqual(p.map(x => Math.round(perf.mips(x.f, x.cpi))), [2000, 2500, 1818]);
});

test('Content 04 slide 5: power rose about 30x while the clock rose 1000x and voltage fell 5 V to 1 V', () => {
  assert.equal(1000 / 25, 40);
  assert.equal(103 / 3.3 > 30 && 103 / 3.3 < 32, true); // chart values: 3.3 W to 103 W
  assert.equal(3600 / 12.5, 288);
});

test('Content 04 slide 6: 0.85^4 = 0.52', () => {
  close(perf.dynamicPowerRatio(0.85, 0.85, 0.85), 0.85 ** 4);
  assert.equal(perf.dynamicPowerRatio(0.85, 0.85, 0.85).toFixed(2), '0.52');
  close(perf.dynamicPowerRatio(1, 0.9, 1.2), 0.972); // check-yourself answer
});

test('Content 04 slide 12: 5x overall on an 80 s of 100 s multiply cannot be done', () => {
  assert.equal(perf.requiredSpeedup(80, 20, 100 / 5), Infinity);
});

test('Content 04 slide 13: 200 s program, 150 s improved 10x', () => {
  const t = perf.improvedTime(150, 50, 10);
  assert.equal(t, 65);
  assert.equal((200 / t).toFixed(2), '3.08');
  assert.equal(200 / 50, 4);
});

test('Content 04 slides 14-17: Amdahl example 03 and 04', () => {
  assert.equal(perf.improvedTime(80, 200, 20), 204);
  assert.equal(280 - perf.improvedTime(80, 200, 20), 76);
  assert.equal(perf.requiredSpeedup(180, 100, 280 / 2), 4.5);
  assert.equal(perf.requiredSpeedup(90, 70, 160 / 2), 9);
});

test('Content 04 slide 18: example 05 cannot be done', () => {
  const total = 160, arithmetic = 0.625 * total, unaffected = total - arithmetic;
  assert.equal(arithmetic, 100); assert.equal(unaffected, 60);
  assert.equal(perf.requiredSpeedup(arithmetic, unaffected, total / 3), Infinity);
  assert.equal((total / unaffected).toFixed(2), '2.67');
});

test('Content 03 and 04 check-yourself answers', () => {
  assert.equal(perf.speedup(12, 8), 1.5);
  close(perf.clockPeriod(5e9), 0.2e-9);
  close(perf.cpuTime(2e9 * 1.5, 3e9), 1);
  assert.equal(1.5 * 20e9 / 5, 6e9);
  close(perf.instructionMix([[3, 1], [2, 2], [1, 4]]).cpi, 11 / 6);
  assert.equal(perf.improvedTime(40, 60, 4), 70);
  close(100 / 70, 1.4286, 1e-4);
  close(100 / 60, 1.6667, 1e-4);
  assert.equal(perf.requiredSpeedup(90, 30, 60), 3);
});
