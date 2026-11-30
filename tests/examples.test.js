'use strict';
/* Runs every <pre class="code" data-run> listing in the chapters and checks its data-expect result. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../src/mipsrun.js');

const unescape = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const attr = (tag, name) => { const m = new RegExp(' data-' + name + '="([^"]*)"').exec(tag); return m ? unescape(m[1]) : null; };

const dir = path.join(__dirname, '..', 'src');
let total = 0;
for (const file of fs.readdirSync(dir).filter(f => /^c\d\d\.html$/.test(f) || f === 'cheat.html' || f === 'commands.html')) {
  const html = fs.readFileSync(path.join(dir, file), 'utf8');
  const re = /<pre class="code"([^>]*data-run[^>]*)>([\s\S]*?)<\/pre>/g;
  let m, n = 0;
  while ((m = re.exec(html))) {
    n++; total++;
    const tag = m[1], code = unescape(m[2]);
    test(file + ' listing ' + n + ': ' + code.split('\n')[0].slice(0, 40), () => {
      const base = attr(tag, 'base');
      const prog = M.assemble(code, base ? M.num(base) : 1000);
      const init = M.parseInit((attr(tag, 'init') || '') + ' ' + (attr(tag, 'mem') || '').split(/\s+/).filter(Boolean).map(p => 'mem[' + p.split('=')[0] + ']=' + p.split('=')[1]).join(' '));
      if (attr(tag, 'entry')) init.entry = attr(tag, 'entry');
      const res = M.run(prog, init);
      assert.equal(res.status, 'finished', 'status ' + res.status);
      const expect = attr(tag, 'expect');
      assert.ok(expect, 'every runnable listing needs data-expect');
      for (const pair of expect.split(/\s+/)) {
        const [k, v] = pair.split('=');
        const mm = /^mem\[(.+)\]$/i.exec(k);
        if (mm) assert.equal(res.mem[M.num(mm[1])] || 0, Number(v), k);
        else assert.equal(res.regs[M.reg(k)], Number(v), k);
      }
    });
  }
}
test('there are runnable listings', () => assert.ok(total > 0));
