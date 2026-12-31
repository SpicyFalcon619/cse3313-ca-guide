'use strict';
/* Chapter F0: the wire-by-wire drawings, the ranges, the control quiz and the video step times. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../src/datapath.js');
const L = require('../src/lesson9.js');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');
/* these two are always live on the real chip but are not drawn on the sheet unless the instruction branches */
const NOT_DRAWN = ['zero', 'and'];

test('the wires and control values drawn step by step equal the datapath model', () => {
  for (const k in L.TRACE) {
    const spec = D.spec(k), steps = L.TRACE[k].steps, wires = steps.flatMap(s => s.w), ctl = Object.assign({}, ...steps.map(s => s.c || {}));
    assert.equal(new Set(wires).size, wires.length, k + ' draws a wire twice');
    const want = [...spec.on].filter(w => k === 'beq' || !NOT_DRAWN.includes(w));
    assert.deepEqual([...wires].sort(), want.sort(), k);
    for (const c of D.CONTROL) assert.equal(String(ctl[c]), String(c === 'ALUOp' && k === 'addi' ? '00' : spec.ctl[c]), k + ' ' + c);
    for (const s of steps) { for (const w in s.v) assert.ok(D.SPOT[w] && s.w.includes(w), k + ' label ' + w); for (const p of s.p || []) assert.ok(D.PARTS[p], p); }
  }
});

test('the ranges are 6-5-5-5-5-6, 6-5-5-16 and 6-26, counted from 31 to 0', () => {
  const show = t => L.ranges(t).map(r => r.hi + '–' + r.lo).join(', ');
  assert.equal(show('R'), '31–26, 25–21, 20–16, 15–11, 10–6, 5–0'); assert.equal(show('I'), '31–26, 25–21, 20–16, 15–0'); assert.equal(show('J'), '31–26, 25–0');
  for (const t of 'RIJ') { assert.equal(L.ranges(t).reduce((n, r) => n + r.size, 0), 32); assert.ok(read('f00.html').includes(show(t))); }
});

test('the control quiz agrees with the drawings', () => {
  for (const k in L.TRACE) { const ctl = Object.assign({}, ...L.TRACE[k].steps.map(s => s.c || {})); for (const row of L.CONTROL_Q) assert.equal(String(L.answer(k, row)[0]), String(ctl[row[0]]), k + ' ' + row[0]); }
});

test('there are ten videos with posters, and their steps are in order', () => {
  const html = read('f00.html');
  for (let n = 1; n <= 10; n++) {
    const v = L.VIDEOS[n], name = path.join(root, 'videos', 'part' + String(n).padStart(2, '0'));
    assert.ok(fs.statSync(name + '.mp4').size > 1e6); assert.ok(fs.statSync(name + '.jpg').size > 1e4); assert.ok(html.includes('data-part="' + n + '"'));
    v.steps.forEach((s, i) => { assert.ok(s[0] < s[1] && s[1] <= v.len + 0.1, n + ' step ' + i); if (v.steps[i + 1]) assert.ok(s[1] < v.steps[i + 1][0]); });
  }
});

test('links from F1 to F3 name real scenes, topics and instructions', () => {
  const app = read('app.js'), all = ['f00', 'f01', 'f02', 'f03'].map(f => read(f + '.html')).join('');
  const watch = [...app.matchAll(/'(f0\d-[\w]+)': \[(\d+), '(\w+)'\]/g)]; assert.ok(watch.length > 20);
  for (const [, id, n, scene] of watch) { assert.ok(all.includes('id="' + id + '"'), id); assert.ok(L.VIDEOS[n].scenes.some(s => s[1] === scene), n + ' ' + scene); }
  for (const m of all.matchAll(/data-tool="l9trace" data-list="([^"]+)"/g)) for (const k of m[1].split(',')) assert.ok(L.TRACE[k], k);
});
