/* Navigation, contents, progress and theme. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const KEY = 'cse3313-tasmin-done', THEME = 'cse3313-theme';
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const done = () => { try { return JSON.parse(store(KEY) || '{}'); } catch (e) { return {}; } };

  const chapters = $$('article.chapter');
  const pages = $$('.page');
  const total = chapters.reduce((n, c) => n + $$('section.topic', c).length, 0);

  /* ----- build each chapter: header, contents, section headers ----- */
  chapters.forEach((ch, ci) => {
    const num = ch.dataset.num, topics = $$('section.topic', ch), col = ch.querySelector(':scope > .col');
    const head = document.createElement('header'); head.className = 'c-head';
    head.innerHTML = '<div class="col"><div class="kick">Tasmin Sanjida · Content ' + num + '</div><div class="num-big">' + num + '</div><h1>' + ch.dataset.title + '</h1><p class="lede">' + ch.dataset.lede + '</p><p class="meta">' + ch.dataset.meta + '</p></div>';
    ch.insertBefore(head, ch.firstChild);
    const toc = document.createElement('nav'); toc.className = 'contents'; toc.setAttribute('aria-label', 'Sub-topics in Content ' + num);
    toc.innerHTML = '<h2>In this deck, in slide order</h2><ol>' + topics.map((t, i) => '<li><a href="#' + t.id + '" data-sec="' + t.id + '"><span class="cn">' + (ci + 1) + '.' + (i + 1) + '</span><span>' + t.dataset.title + '</span><span class="cs">' + t.dataset.slides + '</span></a></li>').join('') + '</ol>';
    col.insertBefore(toc, col.firstChild);
    topics.forEach((t, i) => {
      const h = document.createElement('div'); h.className = 'topic-h';
      h.innerHTML = '<span class="tn">' + (ci + 1) + '.' + (i + 1) + '</span><h2>' + t.dataset.title + '</h2><span class="sl">' + (/^\d/.test(t.dataset.slides) ? (/[–,]/.test(t.dataset.slides) ? 'Slides ' : 'Slide ') : '') + t.dataset.slides + '</span>';
      t.insertBefore(h, t.firstChild);
      const row = document.createElement('div'); row.className = 'done-row';
      row.innerHTML = '<button type="button" class="done-btn" data-done="' + t.id + '" aria-pressed="false" data-label="Mark ' + (ci + 1) + '.' + (i + 1) + ' as understood">Mark ' + (ci + 1) + '.' + (i + 1) + ' as understood</button>';
      t.appendChild(row);
    });
    const prev = chapters[ci - 1], next = chapters[ci + 1];
    const pg = document.createElement('nav'); pg.className = 'pager'; pg.setAttribute('aria-label', 'Deck navigation');
    pg.innerHTML = (prev ? '<a href="#' + prev.id + '"><span>Previous deck</span><b>' + prev.dataset.num + ' · ' + prev.dataset.short + '</b></a>' : '<a href="#home"><span>Back to</span><b>All nine decks</b></a>') +
      (next ? '<a class="nx" href="#' + next.id + '"><span>Next deck</span><b>' + next.dataset.num + ' · ' + next.dataset.short + '</b></a>' : '<a class="nx" href="#cheat"><span>Next</span><b>Exam cheat sheet</b></a>');
    col.appendChild(pg);
  });

  /* ----- contents rail ----- */
  const nav = $('#nav');
  let html = '<a class="nv" href="#home" data-page="home"><span class="n">00</span><span class="t">All nine decks</span></a><div class="nav-h">Tasmin Sanjida’s slides</div>';
  chapters.forEach((ch, ci) => {
    const topics = $$('section.topic', ch);
    html += '<a class="nv" href="#' + ch.id + '" data-page="' + ch.id + '"><span class="n">' + ch.dataset.num + '</span><span class="t">' + ch.dataset.short + '</span><span class="c" data-count="' + ch.id + '"></span></a><div class="subs">' +
      topics.map((t, i) => '<a href="#' + t.id + '" data-sec="' + t.id + '"><span class="sn">' + (ci + 1) + '.' + (i + 1) + '</span><span>' + t.dataset.title + '</span></a>').join('') + '</div>';
  });
  html += '<div class="nav-h">Tools</div><a class="nv" href="#cheat" data-page="cheat"><span class="n">∑</span><span class="t">Exam cheat sheet</span></a><a class="nv" href="#lab" data-page="lab"><span class="n">&gt;_</span><span class="t">MIPS lab</span></a>';
  nav.innerHTML = html;

  /* home deck cards */
  const grid = $('#deckGrid');
  if (grid) grid.innerHTML = chapters.map((ch, ci) => {
    const topics = $$('section.topic', ch);
    return '<a class="deck" href="#' + ch.id + '"><span class="dn">' + ch.dataset.num + '</span><h3>' + ch.dataset.title + '</h3><span class="meta">' + ch.dataset.meta + '</span><ul>' + topics.map(t => '<li>' + t.dataset.title + '</li>').join('') + '</ul><span class="bar"><i><b data-bar="' + ch.id + '"></b></i><span data-barn="' + ch.id + '"></span></span></a>';
  }).join('');

  /* ----- progress ----- */
  function refresh() {
    const d = done();
    $$('[data-done]').forEach(b => { const on = !!d[b.dataset.done]; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Understood' : b.dataset.label; });
    let all = 0;
    chapters.forEach((ch, ci) => {
      const topics = $$('section.topic', ch), n = topics.filter(t => d[t.id]).length; all += n;
      const c = $('[data-count="' + ch.id + '"]'); if (c) { c.textContent = n + '/' + topics.length; c.parentNode.classList.toggle('all-done', n === topics.length); }
      const bar = $('[data-bar="' + ch.id + '"]'); if (bar) bar.style.width = n / topics.length * 100 + '%';
      const bn = $('[data-barn="' + ch.id + '"]'); if (bn) bn.textContent = n + '/' + topics.length;
      topics.forEach(t => { $$('a[data-sec="' + t.id + '"]').forEach(a => a.classList.toggle('done', !!d[t.id])); });
    });
    $('#progT').textContent = all + ' of ' + total + ' topics understood';
    $('#progB').style.width = all / total * 100 + '%';
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-done]'); if (!b) return;
    const d = done(); d[b.dataset.done] = !d[b.dataset.done]; store(KEY, JSON.stringify(d)); refresh();
  });

  /* ----- routing ----- */
  let spy = null;
  function setSpy(ch) {
    if (spy) spy.disconnect();
    if (!ch || !('IntersectionObserver' in window)) return;
    spy = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) mark(en.target.id); });
    }, { rootMargin: '-12% 0px -78% 0px' });
    $$('section.topic', ch).forEach(t => spy.observe(t));
  }
  function mark(id) { $$('.subs a').forEach(a => a.classList.toggle('on', a.dataset.sec === id)); }
  function show() {
    const id = decodeURIComponent(location.hash.slice(1)) || 'home';
    let el = document.getElementById(id);
    if (!el) { el = document.getElementById('home'); }
    const page = el.classList.contains('page') ? el : el.closest('.page');
    const changed = !page.classList.contains('on');
    pages.forEach(p => p.classList.toggle('on', p === page));
    $$('.nv').forEach(a => a.setAttribute('aria-current', a.dataset.page === page.id ? 'page' : 'false'));
    $('#crumb').textContent = page.dataset.short ? page.dataset.num + ' · ' + page.dataset.short : (page.dataset.name || 'CSE 3313');
    document.title = (page.dataset.short ? 'Content ' + page.dataset.num + ' · ' + page.dataset.short : page.dataset.name || 'Computer Architecture') + ' | CSE 3313 guide';
    setSpy(page.classList.contains('chapter') ? page : null);
    if (page === el) { window.scrollTo({ top: 0, behavior: 'instant' }); mark(''); }
    else { requestAnimationFrame(() => { el.scrollIntoView({ block: 'start', behavior: changed ? 'instant' : 'smooth' }); }); mark(el.id); }
    document.body.classList.remove('menu');
    const cur = $('.nv[aria-current="page"]'); if (cur && changed) cur.scrollIntoView({ block: 'nearest' });
  }
  window.addEventListener('hashchange', show);

  /* ----- menu and theme ----- */
  $('#menuBtn').addEventListener('click', () => document.body.classList.toggle('menu'));
  $('.scrim').addEventListener('click', () => document.body.classList.remove('menu'));
  function theme(t) {
    if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
    $$('.theme button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === t)));
    store(THEME, t);
  }
  $$('.theme button').forEach(b => b.addEventListener('click', () => theme(b.dataset.t)));
  theme(store(THEME) || 'auto');

  refresh();
  if (window.CaTools) window.CaTools.init();
  show();
})();
