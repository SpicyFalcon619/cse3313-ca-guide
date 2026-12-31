/* Interactive parts: runnable MIPS listings, calculators, the encoder and the arithmetic steppers. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const M = window.MipsRun;

  /* ---------- number formatting ---------- */
  function num(v) {
    const t = String(v).trim().replace(/,/g, '');
    const x = Number(t);
    return t === '' || !isFinite(x) ? NaN : x;
  }
  function sig(x, d) {
    if (!isFinite(x)) return String(x);
    if (x === 0) return '0';
    const r = Number(x.toPrecision(d || 6));
    return String(r);
  }
  function fmtTime(s) {
    if (!isFinite(s)) return String(s);
    const units = [[1, 's'], [1e-3, 'ms'], [1e-6, 'µs'], [1e-9, 'ns'], [1e-12, 'ps']];
    for (const [f, u] of units) if (Math.abs(s) >= f * 0.9999999 || u === 'ps') return sig(s / f, 6) + ' ' + u;
  }
  function fmtBig(x) {
    if (!isFinite(x)) return String(x);
    if (Math.abs(x) >= 1e6) return sig(x / 1e9 >= 1 ? x / 1e9 : x / 1e6, 6) + (Math.abs(x) >= 1e9 ? ' ×10⁹' : ' ×10⁶');
    return sig(x, 6);
  }

  /* ---------- code listings ---------- */
  function decorate(pre) {
    if (pre.dataset.ready) return;
    pre.dataset.ready = '1';
    const lines = pre.textContent.replace(/\s+$/, '').split(/\r?\n/);
    pre.innerHTML = lines.map((l, i) => {
      let body = esc(l);
      const m = /^(.*?)((?:#|\/\/).*)$/.exec(l);
      if (m) body = esc(m[1]) + '<span class="cm">' + esc(m[2]) + '</span>';
      body = body.replace(/^(\s*)([A-Za-z_]\w*:)/, '$1<span class="lbl">$2</span>');
      return '<span class="ln" data-ln="' + i + '">' + (body || ' ') + '</span>';
    }).join('');
    pre.dataset.src = lines.join('\n');
  }

  function describe(rec, show) {
    let t = (show ? rec.pc + ': ' : '') + rec.text;
    const parts = [];
    rec.changes.forEach(c => parts.push(M.regName(c.r) + ' = ' + c.value));
    if (rec.memWrite) parts.push('memory[' + rec.memWrite.addr + '] = ' + rec.memWrite.value);
    if (rec.memRead != null && !rec.changes.length) parts.push('memory[' + rec.memRead + '] read');
    if (rec.next !== rec.pc + 4) parts.push('jumps to ' + rec.next);
    else if (/^(beq|bne)/.test(rec.text)) parts.push('branch not taken');
    return t + (parts.length ? '   →   ' + parts.join(', ') : '');
  }

  function runbox(pre) {
    const box = document.createElement('div'); box.className = 'runbox';
    pre.parentNode.insertBefore(box, pre); box.appendChild(pre);
    const bar = document.createElement('div'); bar.className = 'runbar';
    const data = document.createElement('div'); data.className = 'rundata';
    box.append(bar, data);
    const base = pre.dataset.base ? M.num(pre.dataset.base) : 1000;
    const showAddr = pre.dataset.addr === '1';
    const memAttr = (pre.dataset.mem || '').split(/\s+/).filter(Boolean).map(p => 'mem[' + p.split('=')[0] + ']=' + p.split('=')[1]);
    const original = ((pre.dataset.init || '').trim() + ' ' + memAttr.join(' ')).trim();
    const editable = pre.dataset.fixed !== '1';
    let prog, res, idx = -1, regsList = [], memList = [], failed = null;
    try { prog = M.assemble(pre.dataset.src, base); } catch (e) { bar.innerHTML = '<span class="status bad">' + esc(e.message) + '</span>'; return; }

    bar.innerHTML = '<button type="button" class="btn pri" data-a="open">Step through it</button>' +
      (editable ? '<label class="start">Start with <input type="text" spellcheck="false" aria-label="Starting registers and memory" value="' + esc(original) + '" placeholder="for example s1=10 s2=5"></label>' : '') + '<span class="status"></span>';
    const status = $('.status', bar), startInput = $('input', bar);
    data.innerHTML = '<p class="runnote"></p><div class="rh">Registers</div><div class="regs"></div><div class="memwrap"></div>' +
      '<div class="stepctl"><button type="button" class="btn" data-a="reset">Reset</button><button type="button" class="btn" data-a="back">Back</button><button type="button" class="btn pri" data-a="step">Step</button><button type="button" class="btn" data-a="all">Run to the end</button><span class="count"></span></div>';
    const note = $('.runnote', data), regsEl = $('.regs', data), memWrap = $('.memwrap', data), count = $('.count', data);

    function compute() {
      failed = null;
      try {
        const init = M.parseInit(startInput ? startInput.value : original);
        if (pre.dataset.entry) init.entry = pre.dataset.entry;
        res = M.run(prog, init);
        const touched = new Set(Object.keys(init.regs).map(Number));
        (pre.dataset.watch || '').split(/\s+/).filter(Boolean).forEach(w => touched.add(M.reg(w)));
        res.trace.forEach(t => (t.changes || []).forEach(c => touched.add(c.r)));
        touched.delete(0);
        regsList = Array.from(touched).sort((a, b) => a - b);
        const addrs = new Set(Object.keys(res.initialMem).map(Number));
        res.trace.forEach(t => { if (t.memWrite) addrs.add(t.memWrite.addr); });
        memList = Array.from(addrs).sort((a, b) => b - a);
      } catch (e) { failed = e.message; res = null; }
      idx = -1;
    }
    function render() {
      if (failed) { note.textContent = failed; regsEl.innerHTML = ''; memWrap.innerHTML = ''; count.textContent = ''; status.className = 'status bad'; status.textContent = 'Check the starting values'; return; }
      const snap = idx < 0 ? res.initialRegs : res.trace[idx].regs;
      const rec = idx >= 0 ? res.trace[idx] : null;
      const chg = new Set((rec ? rec.changes : []).map(c => c.r));
      regsEl.innerHTML = regsList.map(r => '<div class="reg' + (chg.has(r) ? ' chg' : '') + '"><b>' + M.regName(r) + '</b><span>' + snap[r] + '</span></div>').join('');
      if (memList.length) {
        const mem = idx < 0 ? res.initialMem : rec.mem;
        if (regsList.indexOf(29) > -1) {
          const spv = snap[29], rows = memList.slice();
          if (rows.indexOf(spv) === -1) rows.push(spv);
          rows.sort((a, b) => b - a);
          memWrap.innerHTML = '<div class="rh" style="margin-top:12px">The stack</div><div class="stk"><div class="e">higher addresses</div>' + rows.map(a => '<div class="r' + (rec && rec.memWrite && rec.memWrite.addr === a ? ' chg' : '') + (a === spv ? ' top' : '') + '"><span>' + a + '</span><span class="v">' + (memList.indexOf(a) > -1 ? (mem[a] != null ? mem[a] : 0) : '') + '</span><span class="m">' + (a === spv ? '\u25c2 $sp' : '') + '</span></div>').join('') + '<div class="e">lower addresses</div></div>';
        } else
        memWrap.innerHTML = '<div class="rh" style="margin-top:12px">Memory (byte address: word)</div><div class="memtab">' + memList.map(a => '<span class="' + (rec && rec.memWrite && rec.memWrite.addr === a ? 'chg' : '') + '">' + a + ': ' + (mem[a] != null ? mem[a] : 0) + '</span>').join('') + '</div>';
      } else memWrap.innerHTML = '';
      $$('.ln', pre).forEach(l => l.classList.remove('cur', 'ran'));
      for (let i = 0; i <= idx; i++) { const l = $('.ln[data-ln="' + res.trace[i].line + '"]', pre); if (l) l.classList.add(i === idx ? 'cur' : 'ran'); }
      count.textContent = 'Step ' + Math.max(idx + 1, 0) + ' of ' + res.trace.length;
      note.textContent = rec ? describe(rec, showAddr) : 'Press Step to run the first instruction.';
      if (rec && rec.error) note.textContent = rec.error;
      status.className = 'status';
      if (idx === res.trace.length - 1) {
        const exp = pre.dataset.expect;
        const same = !startInput || startInput.value.trim().replace(/\s+/g, ' ') === original.replace(/\s+/g, ' ');
        if (exp && same) {
          const ok = exp.split(/\s+/).every(pair => { const [k, v] = pair.split('='); const mm = /^mem\[(.+)\]$/i.exec(k); return mm ? (res.mem[M.num(mm[1])] || 0) === +v : res.regs[M.reg(k)] === +v; });
          status.textContent = ok ? 'Finished. Result: ' + exp.replace(/\s+/g, ', ') : 'Finished, but the result differs from ' + exp;
          status.classList.add(ok ? 'good' : 'bad');
        } else status.textContent = 'Finished after ' + res.trace.length + ' instructions';
      } else status.textContent = '';
    }
    box.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a || failed && a.dataset.a !== 'open') return;
      const act = a.dataset.a;
      if (act === 'open') { box.classList.toggle('open'); a.textContent = box.classList.contains('open') ? 'Hide' : 'Step through it'; render(); return; }
      if (act === 'step' && idx < res.trace.length - 1) idx++;
      if (act === 'back' && idx >= 0) idx--;
      if (act === 'reset') idx = -1;
      if (act === 'all') idx = res.trace.length - 1;
      render();
    });
    if (startInput) startInput.addEventListener('input', () => { compute(); if (!failed) { $$('.ln', pre).forEach(l => l.classList.remove('cur', 'ran')); } render(); });
    compute(); render();
  }

  /* ---------- tool scaffolding ---------- */
  function field(id, label, value, extra) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + (extra ? '<div class="u"><input id="' + id + '" value="' + value + '" inputmode="decimal">' + extra + '</div>' : '<input id="' + id + '" value="' + value + '" inputmode="decimal">') + '</div>'; }
  const clockUnits = id => '<select id="' + id + '" aria-label="clock unit"><option value="1">Hz</option><option value="1e6">MHz</option><option value="1e9" selected>GHz</option></select>';
  let uid = 0;
  function tool(el, title, html, wire) {
    el.innerHTML = '<header>' + title + '</header><div>' + html + '</div>';
    el.addEventListener('input', wire); el.addEventListener('change', wire); wire();
  }
  const v = (el, s) => num($(s, el).value);

  /* CPU time and CPI: compare two processors that run the same program */
  function cpuTool(el) {
    const p = 'cpu' + (++uid);
    tool(el, 'Calculator · CPU time, CPI and the MIPS rate',
      '<div class="fields">' + field(p + 'i', 'Instruction count', '1e9') + '</div>' +
      '<div class="grid2"><div><div class="rh">Computer A</div><div class="fields">' + field(p + 'ac', 'CPI', '2.0') + field(p + 'af', 'Clock rate', '4', clockUnits(p + 'au')) + '</div></div>' +
      '<div><div class="rh">Computer B</div><div class="fields">' + field(p + 'bc', 'CPI', '1.2') + field(p + 'bf', 'Clock rate', '2', clockUnits(p + 'bu')) + '</div></div></div>' +
      '<div class="out"></div><div class="verdict"></div>',
      () => {
        const I = v(el, '#' + p + 'i');
        const calc = k => { const cpi = v(el, '#' + p + k + 'c'), f = v(el, '#' + p + k + 'f') * num($('#' + p + k + 'u', el).value); return { cpi, f, cyc: I * cpi, t: I * cpi / f, mips: f / (cpi * 1e6), period: 1 / f }; };
        const a = calc('a'), b = calc('b'), out = $('.out', el), ver = $('.verdict', el);
        if ([I, a.cpi, a.f, b.cpi, b.f].some(x => !isFinite(x) || x <= 0)) { out.innerHTML = ''; ver.className = 'verdict bad'; ver.textContent = 'Enter positive numbers.'; return; }
        const cell = (l, x, hi) => '<div' + (hi ? ' class="hi"' : '') + '><small>' + l + '</small><b>' + x + '</b></div>';
        out.innerHTML = cell('A · clock cycles', fmtBig(a.cyc)) + cell('A · CPU time', fmtTime(a.t), 1) + cell('A · clock period', fmtTime(a.period)) + cell('A · MIPS rate', sig(a.mips, 5)) +
          cell('B · clock cycles', fmtBig(b.cyc)) + cell('B · CPU time', fmtTime(b.t), 1) + cell('B · clock period', fmtTime(b.period)) + cell('B · MIPS rate', sig(b.mips, 5));
        ver.className = 'verdict';
        const r = b.t / a.t;
        ver.textContent = Math.abs(r - 1) < 1e-12 ? 'Same CPU time.' : r > 1 ? 'A is faster. B takes ' + sig(r, 5) + ' times as long (A is ' + sig(r, 5) + ' times faster).' : 'B is faster. A takes ' + sig(1 / r, 5) + ' times as long (B is ' + sig(1 / r, 5) + ' times faster).';
      });
  }

  /* weighted CPI from an instruction mix */
  function mixTool(el) {
    const p = 'mix' + (++uid);
    const rows = [[2, 1], [1, 2], [2, 3]];
    tool(el, 'Calculator · clock cycles and average CPI from an instruction mix',
      '<div class="fields">' + field(p + 'f', 'Clock rate', '4', clockUnits(p + 'u')) + '</div><table class="t"><thead><tr><th>Instruction class</th><th class="n">Count</th><th class="n">CPI</th><th class="n">Cycles</th></tr></thead><tbody></tbody></table><div class="stepctl"><button type="button" class="btn" data-a="add">Add a row</button><button type="button" class="btn" data-a="del">Remove last row</button></div><div class="out" style="margin-top:12px"></div>',
      () => {
        const tb = $('tbody', el);
        if (!tb.children.length) rows.forEach((r, i) => addRow(i, r));
        function addRow(i, r) { const tr = document.createElement('tr'); tr.innerHTML = '<td><input class="wide" value="' + (r ? ['add', 'sub', 'addi'][i] || 'class ' + (i + 1) : 'class ' + (tb.children.length + 1)) + '" aria-label="class name"></td><td><input class="wide" value="' + (r ? r[0] : 1) + '" aria-label="count"></td><td><input class="wide" value="' + (r ? r[1] : 1) + '" aria-label="CPI"></td><td class="n cy"></td>'; tb.appendChild(tr); }
        el._add = () => { addRow(); };
        let I = 0, C = 0, ok = true;
        $$('tr', tb).forEach(tr => { const c = num($$('input', tr)[1].value), k = num($$('input', tr)[2].value); if (isNaN(c) || isNaN(k)) { ok = false; $('.cy', tr).textContent = '?'; return; } I += c; C += c * k; $('.cy', tr).textContent = sig(c * k, 8); });
        const f = v(el, '#' + p + 'f') * num($('#' + p + 'u', el).value);
        const cell = (l, x, hi) => '<div' + (hi ? ' class="hi"' : '') + '><small>' + l + '</small><b>' + x + '</b></div>';
        $('.out', el).innerHTML = ok ? cell('Instruction count', sig(I, 8)) + cell('Clock cycles', sig(C, 8)) + cell('Average CPI', sig(C / I, 6), 1) + cell('CPU time at this clock', fmtTime(C / f), 1) : '<div><small>Check the numbers</small><b>?</b></div>';
      });
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      const tb = $('tbody', el);
      if (a.dataset.a === 'add') { el._add(); el.dispatchEvent(new Event('input')); }
      if (a.dataset.a === 'del' && tb.children.length > 1) { tb.lastElementChild.remove(); el.dispatchEvent(new Event('input')); }
    });
  }

  function amdahlTool(el) {
    const p = 'am' + (++uid);
    tool(el, 'Calculator · Amdahl’s law',
      '<div class="fields">' + field(p + 'a', 'T affected', '180') + field(p + 'n', 'T unaffected', '100') + field(p + 'k', 'Improvement factor', '4.5') + field(p + 't', 'Target speedup (whole program)', '2') + '</div><div class="out"></div><div class="verdict"></div>',
      () => {
        const a = v(el, '#' + p + 'a'), u = v(el, '#' + p + 'n'), k = v(el, '#' + p + 'k'), t = v(el, '#' + p + 't');
        const out = $('.out', el), ver = $('.verdict', el);
        if ([a, u, k, t].some(x => !isFinite(x) || x <= 0)) { out.innerHTML = ''; ver.className = 'verdict bad'; ver.textContent = 'Enter positive numbers.'; return; }
        const T = a + u, Ti = a / k + u, target = T / t;
        const cell = (l, x, hi) => '<div' + (hi ? ' class="hi"' : '') + '><small>' + l + '</small><b>' + x + '</b></div>';
        const need = target > u ? a / (target - u) : Infinity;
        out.innerHTML = cell('Original time', sig(T)) + cell('T improved', sig(Ti, 6), 1) + cell('Overall speedup', sig(T / Ti, 5), 1) + cell('Largest possible speedup (factor → ∞)', sig(T / u, 5)) + cell('Time for target speedup', sig(target, 6)) + cell('Factor needed for the target', need === Infinity ? 'impossible' : sig(need, 6), 1);
        ver.className = 'verdict' + (need === Infinity ? ' bad' : '');
        ver.textContent = need === Infinity ? 'Can’t be done: the unaffected part alone already takes ' + sig(u) + ', and the target is ' + sig(target, 6) + '.' : 'To make the whole program ' + sig(t) + '× faster, the affected part must be ' + sig(need, 6) + '× faster.';
      });
  }

  function powerTool(el) {
    const p = 'pw' + (++uid);
    tool(el, 'Calculator · dynamic power, P = C × V² × f',
      '<div class="fields">' + field(p + 'c', 'Capacitive load (new / old)', '0.85') + field(p + 'v', 'Voltage (new / old)', '0.85') + field(p + 'f', 'Frequency (new / old)', '0.85') + '</div><div class="out"></div>',
      () => {
        const c = v(el, '#' + p + 'c'), vv = v(el, '#' + p + 'v'), f = v(el, '#' + p + 'f');
        const r = c * vv * vv * f;
        $('.out', el).innerHTML = isFinite(r) ? '<div class="hi"><small>P new / P old</small><b>' + sig(r, 6) + '</b></div><div><small>Power saved</small><b>' + sig((1 - r) * 100, 4) + ' %</b></div>' : '<div><small>Check the numbers</small><b>?</b></div>';
      });
  }

  function addressTool(el) {
    const p = 'ad' + (++uid);
    tool(el, 'Calculator · where is arr[i]?',
      '<div class="fields">' + field(p + 'b', 'Base address (in $s0)', '1000') + field(p + 'i', 'Index i', '5') + field(p + 's', 'Bytes per element', '4') + '</div><div class="out"></div><div class="memstrip" aria-label="Array elements in memory"></div>',
      () => {
        const b = v(el, '#' + p + 'b'), i = v(el, '#' + p + 'i'), s = v(el, '#' + p + 's');
        if ([b, i, s].some(x => !isFinite(x))) { $('.out', el).innerHTML = '<div><small>Check the numbers</small><b>?</b></div>'; return; }
        const off = i * s;
        const last = Math.min(Math.max(5, i), 11), cells = [];
        for (let k = 0; k <= last; k++) cells.push('<div' + (k === i ? ' class="cur"' : '') + '><small>arr[' + k + ']</small><b>' + (b + k * s) + '</b><small>+' + k * s + '</small></div>');
        $('.memstrip', el).innerHTML = cells.join('');
        $('.out', el).innerHTML = '<div class="hi"><small>Offset (i × ' + s + ')</small><b>' + off + '</b></div><div class="hi"><small>Address</small><b>' + (b + off) + '</b></div><div><small>MIPS</small><b>lw $t0, ' + off + '($s0)</b></div>' + (off % 4 ? '<div><small>Warning</small><b>not word-aligned</b></div>' : '');
      });
  }

  /* machine-language encoder and decoder (Content 08) */
  function encodeTool(el) {
    const p = 'en' + (++uid);
    let mode = 'enc';
    tool(el, 'Tool · assembly to machine code, and back',
      '<div class="tabs"><button type="button" data-m="enc" aria-pressed="true">Assembly to binary</button><button type="button" data-m="dec" aria-pressed="false">Hex to assembly</button></div><div class="fields"><div class="field" style="grid-column:1/-1"><label for="' + p + 'x">Instruction</label><input class="wide" id="' + p + 'x" value="add $s1, $s2, $t1" spellcheck="false"></div></div><div class="res"></div>',
      () => {
        const inp = $('#' + p + 'x', el).value; const res = $('.res', el);
        try {
          let w;
          if (mode === 'enc') {
            w = encodeInstr(inp);
          } else {
            w = decodeMips(inp, 1000);
          }
          const f = w.fields;
          const cols = f.map(x => x.bits + 'fr').join(' ');
          const asm = mode === 'dec' ? tasminAsm(w) : w.assembly;
          res.innerHTML = '<p><b>' + esc(asm) + '</b> is ' + (w.type === 'J' ? 'a' : 'an') + ' <b>' + w.type + '-type</b> instruction.</p>' +
            '<div class="bits ' + (w.type === 'R' ? 'r2' : '') + '" style="grid-template-columns:' + cols + '">' + f.map(x => '<div><small>' + x.name + ' · ' + x.bits + '</small><b>' + x.value + '</b></div>').join('') + '</div>' +
            '<div class="bits" style="grid-template-columns:' + cols + '">' + f.map(x => '<div><b>' + x.binary + '</b></div>').join('') + '</div>' +
            '<div class="out" style="margin-top:12px"><div class="hi"><small>32-bit binary</small><b style="font-size:15px">' + w.binary.replace(/(.{8})/g, '$1 ').trim() + '</b></div><div class="hi"><small>Hex</small><b>' + w.hex + '</b></div></div>' +
            '<p style="margin-top:12px;color:var(--muted)">' + esc(w.explanation) + '</p>';
        } catch (e) { res.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; }
      });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      mode = b.dataset.m;
      $$('[data-m]', el).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $('#' + p + 'x', el).value = mode === 'enc' ? 'add $s1, $s2, $t1' : '02498820';
      $('label', el).textContent = mode === 'enc' ? 'Instruction' : 'Eight hex digits';
      el.dispatchEvent(new Event('input'));
    });
  }
  /* Tasmin writes a branch as the byte distance divided by 4, so bne $s1,$s2,100 stores 25. */
  function encodeInstr(text) {
    const m = /^\s*(beq|bne)\s+([^,]+),\s*([^,]+),\s*(-?\w+)\s*$/i.exec(text.split('#')[0]);
    if (m) {
      const dist = Number(m[4]);
      if (!Number.isInteger(dist) || dist % 4) throw new Error('Give the branch distance in bytes, a multiple of 4, as in bne $s1, $s2, 100.');
      const w = encodeMips(m[1] + ' ' + m[2] + ', ' + m[3] + ', ' + (1000 + 4 + dist), 1000);
      w.assembly = text.trim();
      w.explanation = 'The branch distance is ' + dist + ' bytes. The field counts words, so it stores ' + dist + ' / 4 = ' + (dist / 4) + '.';
      return w;
    }
    return encodeMips(text, 1000);
  }
  function tasminAsm(w) {
    const names = mipsRegisters, f = w.fields.map(x => x.value);
    if (w.type === 'I' && (f[0] === 4 || f[0] === 5)) return (f[0] === 4 ? 'beq ' : 'bne ') + names[f[1]] + ', ' + names[f[2]] + ', ' + f[3] * 4;
    return w.assembly;
  }

  /* multiplication and division steppers (Content 09) */
  function bits(n, w) { return n.toString(2).padStart(w, '0'); }
  function arithTool(el, kind) {
    const p = 'ar' + (++uid);
    const isMul = kind === 'mul';
    let shown = Infinity;
    tool(el, isMul ? 'Tool · shift-and-add multiplication, step by step' : 'Tool · restoring division, step by step',
      '<div class="fields">' + field(p + 'a', isMul ? 'Multiplicand (binary)' : 'Dividend (binary)', isMul ? '0110' : '1010') + field(p + 'b', isMul ? 'Multiplier (binary)' : 'Divisor (binary)', isMul ? '0111' : '0011') +
      (isMul ? '<div class="field"><label for="' + p + 'm">Hardware</label><select id="' + p + 'm"><option value="basic">Basic (slide 4)</option><option value="opt">Optimized (slide 6)</option></select></div>' : '') + '</div><div class="steps"></div><div class="stepctl"><button type="button" class="btn" data-a="prev">Back</button><button type="button" class="btn pri" data-a="next">Next step</button><button type="button" class="btn" data-a="all">Show every step</button><span class="cnt"></span></div>',
      () => {
        const A = $('#' + p + 'a', el).value.trim(), B = $('#' + p + 'b', el).value.trim(), out = $('.steps', el);
        if (!/^[01]+$/.test(A) || !/^[01]+$/.test(B)) { out.innerHTML = '<p class="err">Type binary digits only, for example 0110.</p>'; return; }
        const n = Math.max(A.length, B.length), a = parseInt(A, 2), b = parseInt(B, 2);
        let html, final, total;
        if (isMul) {
          const mode = $('#' + p + 'm', el).value;
          if (mode === 'basic') {
            const r = arith.multiply(a, b, n); total = r.steps.length;
            html = '<table class="t"><thead><tr><th>Step</th><th>Multiplier bit 0</th><th>Action</th><th>Multiplicand (shifted left)</th><th>Multiplier (shifted right)</th><th>Product</th></tr></thead><tbody>' +
              r.steps.map((s, i) => '<tr' + (i === shown - 1 ? ' class="cur"' : '') + (i >= shown ? ' hidden' : '') + '><td>' + s.step + '</td><td>' + s.bit + '</td><td>' + (s.added ? 'add multiplicand to product' : 'no add') + '</td><td>' + bits(s.multiplicand, 2 * n) + '</td><td>' + bits(s.multiplier, n) + '</td><td>' + bits(s.product, 2 * n) + '</td></tr>').join('') + '</tbody></table>';
            final = 'Product = ' + bits(r.product, 2 * n) + ' (' + r.product + ' in decimal; the product is ' + 2 * n + ' bits, the sum of the operand lengths).';
          } else {
            const r = arith.multiplyOptimized(a, b, n); total = r.steps.length;
            html = '<table class="t"><thead><tr><th>Step</th><th>Product bit 0</th><th>Action on the left half</th><th>Product after the add</th><th>Product after shifting right</th></tr></thead><tbody>' +
              r.steps.map((s, i) => '<tr' + (i === shown - 1 ? ' class="cur"' : '') + (i >= shown ? ' hidden' : '') + '><td>' + s.step + '</td><td>' + s.bit + '</td><td>' + (s.added ? 'add multiplicand' : 'no add') + '</td><td>' + bits(s.afterAdd, 2 * n).replace(new RegExp('^(.{' + n + '})'), '$1 | ') + '</td><td>' + bits(s.product, 2 * n).replace(new RegExp('^(.{' + n + '})'), '$1 | ') + '</td></tr>').join('') + '</tbody></table>';
            final = 'Product = ' + bits(r.product, 2 * n) + ' (' + r.product + ' in decimal).';
          }
        } else {
          let r;
          try { r = arith.divide(a, b, n); } catch (e) { out.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; return; }
          total = r.steps.length;
          html = '<p>A starts at 0 and M is the divisor ' + bits(b, n + 1) + '. Q holds the dividend. A is ' + (n + 1) + ' bits wide so a negative result shows.</p><table class="t"><thead><tr><th>Step</th><th>Shift A:Q left</th><th>A ← A − M</th><th>A &lt; 0 ?</th><th>Action</th><th>A</th><th>Q</th></tr></thead><tbody>' +
            r.steps.map((s, i) => '<tr' + (i === shown - 1 ? ' class="cur"' : '') + (i >= shown ? ' hidden' : '') + '><td>' + s.step + '</td><td>' + bits(s.shiftA, n + 1) + ' ' + bits(s.shiftQ, n) + '</td><td>' + (s.sub < 0 ? '−' + bits(-s.sub, n + 1) : bits(s.sub, n + 1)) + '</td><td>' + (s.negative ? 'yes' : 'no') + '</td><td>' + (s.negative ? 'Q0 = 0, A ← A + M (restore)' : 'Q0 = 1') + '</td><td>' + bits(s.A, n + 1) + '</td><td>' + bits(s.Q, n) + '</td></tr>').join('') + '</tbody></table>';
          final = 'Quotient (Q) = ' + bits(r.quotient, n) + ' = ' + r.quotient + ', remainder (A) = ' + bits(r.remainder, n + 1) + ' = ' + r.remainder + '. Check: ' + b + ' × ' + r.quotient + ' + ' + r.remainder + ' = ' + (b * r.quotient + r.remainder) + '.';
        }
        el._total = total;
        out.innerHTML = html + (shown >= total ? '<div class="verdict">' + esc(final) + '</div>' : '');
        $('.cnt', el).textContent = Math.min(shown, total) + ' of ' + total + ' steps';
      });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const t = el._total || 1;
      if (b.dataset.a === 'next') shown = Math.min(t, (shown === Infinity ? 0 : shown) + 1);
      if (b.dataset.a === 'prev') shown = Math.max(1, (shown === Infinity ? t : shown) - 1);
      if (b.dataset.a === 'all') shown = Infinity;
      el.dispatchEvent(new Event('input'));
    });
    el.addEventListener('input', e => { if (e.target.matches('input,select')) shown = Infinity; });
  }

  /* free-form MIPS lab */
  function labTool(el) {
    const p = 'lab' + (++uid);
    const sample = 'addi $s0, $zero, 0     # sum = 0\naddi $s1, $zero, 1     # i = 1\naddi $t0, $zero, 11    # limit\nLoop:\n  add  $s0, $s0, $s1   # sum = sum + i\n  addi $s1, $s1, 1      # i = i + 1\n  slt  $t1, $s1, $t0    # i < 11 ?\n  bne  $t1, $zero, Loop\n';
    el.innerHTML = '<header>Lab · write your own MIPS and step through it</header><div><div class="field"><label for="' + p + 't">Program</label><textarea id="' + p + 't" class="wide" rows="12" spellcheck="false" style="width:100%;font:14.5px/1.55 var(--mono);padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)">' + esc(sample) + '</textarea></div><div class="fields" style="margin-top:12px">' + field(p + 'i', 'Starting registers (for example s1=10 s2=5)', '') + field(p + 'm', 'Starting memory (for example mem[1000]=7)', '') + '</div><div class="btnrow"><button type="button" class="btn pri" data-a="go">Assemble and run</button></div><div class="lab-out" style="margin-top:14px"></div></div>';
    el.addEventListener('click', e => {
      if (!e.target.closest('[data-a="go"]')) return;
      const out = $('.lab-out', el);
      const pre = document.createElement('pre'); pre.className = 'code';
      pre.textContent = $('#' + p + 't', el).value;
      pre.dataset.init = $('#' + p + 'i', el).value; pre.dataset.run = '1'; pre.dataset.fixed = '1';
      const mem = $('#' + p + 'm', el).value.trim();
      pre.dataset.init += ' ' + mem;
      out.innerHTML = ''; out.appendChild(pre);
      decorate(pre); runbox(pre);
      const bx = $('.runbox', out); const btn = $('[data-a="open"]', bx); if (btn) btn.click();
    });
  }

  function cmdFilter(bar) {
    const input = $('input', bar), none = $('.none', bar), page = bar.closest('.page');
    let cat = 'all';
    function apply() {
      const q = input.value.trim().toLowerCase();
      $$('[data-cmd]', page).forEach(el => {
        const okCat = cat === 'all' || el.dataset.cat === cat;
        const okText = !q || el.dataset.cmd.indexOf(q) > -1 || el.textContent.toLowerCase().indexOf(q) > -1;
        el.hidden = !(okCat && okText);
      });
      $$('[data-cathead]', page).forEach(h => { h.hidden = !$$('.cmdcard[data-cat="' + h.dataset.cathead + '"]', page).some(c => !c.hidden); });
      none.hidden = $$('.cmdcard', page).some(c => !c.hidden);
    }
    input.addEventListener('input', apply);
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-catf]'); if (!b) return;
      cat = b.dataset.catf; $$('[data-catf]', bar).forEach(x => x.setAttribute('aria-pressed', String(x === b))); apply();
    });
  }

  const TOOLS = { cpu: cpuTool, mix: mixTool, amdahl: amdahlTool, power: powerTool, address: addressTool, encode: encodeTool, mul: el => arithTool(el, 'mul'), div: el => arithTool(el, 'div'), lab: labTool };
  if (window.Datapath) Object.assign(TOOLS, window.Datapath.widgets);
  if (window.Lesson9) Object.assign(TOOLS, window.Lesson9.widgets);
  if (window.Sim) TOOLS.sim = window.Sim.widget;

  function init() {
    $$('pre.code').forEach(decorate);
    $$('pre.code[data-run]').forEach(pre => { if (!pre.closest('.runbox')) runbox(pre); });
    $$('[data-cmdfilter]').forEach(cmdFilter);
    if (window.Datapath) window.Datapath.figures();
    $$('[data-tool]').forEach(el => { if (!el.dataset.ready) { el.dataset.ready = '1'; el.classList.add('tool'); TOOLS[el.dataset.tool](el); } });
  }
  window.CaTools = { init };
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
