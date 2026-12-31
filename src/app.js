/* Pages, hero bands, top navigation, one-idea cards, progress and theme. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'cse3313-tasmin-done', THEME = 'cse3313-theme', CALMKEY = 'cse3313-calm', ALLKEY = 'cse3313-showall';
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function done() { try { return JSON.parse(store(KEY) || '{}'); } catch (e) { return {}; } }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var main = $('main');

  /* ================= 1. turn each chapter into an overview page plus one page per sub-topic ================= */
  var chapters = $$('article.chapter'), topics = [], seq = [];

  function words(el) { return (el.textContent || '').trim().split(/\s+/).length; }

  function isHeavy(el) { return el.matches('table, pre, figure, .worked, .grid2, .tool, [data-tool]'); }

  function buildCards(kids) {
    var cards = [], cur = null;
    function open(title) { cur = { title: title || '', els: [], heavy: 0, light: 0 }; cards.push(cur); }
    kids.forEach(function (el) {
      var startsNew = false, title = '';
      if (el.tagName === 'H3') { startsNew = true; title = el.textContent; el = null; }
      else if (el.matches('.worked, .tool, [data-tool]')) startsNew = true;
      else if (cur && isHeavy(el) && cur.heavy >= 1 && !(el.tagName === 'PRE' && cur.heavy === 1 && cur.firstWorked)) startsNew = true;
      else if (cur && !el.matches('details') && cur.light >= 3 && (isHeavy(el) || el.tagName === 'P')) startsNew = true;
      if (!cur || startsNew) {
        if (cur && !cur.els.length) { if (title) cur.title = title; } else open(title);
      }
      if (!el) return;
      cur.els.push(el);
      if (isHeavy(el)) { if (cur.heavy === 0 && el.matches('.worked')) cur.firstWorked = true; cur.heavy += el.matches('.tool, [data-tool]') ? 2 : 1; }
      else if (!el.matches('details')) cur.light++;
    });
    return cards.filter(function (c) { return c.els.length; });
  }

  chapters.forEach(function (ch, ci) {
    var col = ch.querySelector(':scope > .col');
    var sections = $$('section.topic', col);
    ch._topics = [];
    sections.forEach(function (sec, i) {
      var page = document.createElement('article');
      page.className = 'page topic-page'; page.id = sec.id; page.hidden = false;
      var num = (/^F/.test(ch.dataset.num) ? ch.dataset.num : ci + 1) + '.' + (i + 1);
      page.dataset.deck = ch.id; page.dataset.num = num; page.dataset.title = sec.dataset.title; page.dataset.slides = sec.dataset.slides;
      var kids = [].slice.call(sec.children);
      var lede = '', first = kids[0];
      if (/-check$/.test(sec.id)) lede = 'Questions on this deck. Try each one before you open the answer.';
      else if (first && first.tagName === 'P' && !first.classList.contains('q') && first.textContent.length <= 300 && first.textContent.length >= 45 && !/[:?]\s*$/.test(first.textContent.trim()) && kids.length > 1) { lede = first.innerHTML; kids.shift(); }
      page.dataset.lede = lede;
      var cards = buildCards(kids);
      page._cards = cards; page._deck = ch; page._i = i;
      var w = kids.reduce(function (n, k) { return n + words(k); }, 0);
      var vid = sec.querySelector('[data-tool="l9video"]'), secs = vid && window.LESSON9 ? window.LESSON9[vid.dataset.part].len : 0;
      page.dataset.min = Math.max(1, Math.round(w / 170 + secs / 60)); /* reading time plus the video */
      topics.push(page); ch._topics.push(page);
      page._sec = sec;
    });
  });

  /* ================= 2. hero bands ================= */
  function plateSvg(items, caption, plateNo) {
    var showLabels = items.length <= 9 && items.every(function (it) { return it.label.length <= 20; });
    var n = items.length, W = 640, H = 230, padX = 54, dx = n > 1 ? (W - 2 * padX) / (n - 1) : 0, g = '';
    var pts = items.map(function (it, i) { return { x: padX + i * dx, y: i % 2 ? 140 : 90 }; });
    for (var i = 1; i < n; i++) g += '<path class="edge' + (items[i - 1].state === 'done' && items[i].state === 'done' ? ' on' : '') + '" d="M' + pts[i - 1].x + ' ' + pts[i - 1].y + ' L' + pts[i].x + ' ' + pts[i].y + '"/>';
    items.forEach(function (it, i) {
      var p = pts[i], above = i % 2 === 0, lab = it.label.length > 22 ? it.label.slice(0, 21) + '…' : it.label;
      g += '<a href="#' + it.id + '"><title>' + esc(it.label) + '</title><g class="node ' + (it.state || '') + (it.cur ? ' cur' : '') + '" data-id="' + it.id + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="18"/><text x="' + p.x + '" y="' + (p.y + 5) + '" text-anchor="middle" font-size="14">' + esc(it.mark) + '</text>' +
        (showLabels ? '<text class="lbl" x="' + p.x + '" y="' + (above ? p.y - 30 : p.y + 40) + '" text-anchor="middle">' + esc(lab) + '</text>' : '') + '</g></a>';
    });
    return '<figure class="plate"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(caption) + '">' + g + '</svg><figcaption><b>Plate ' + plateNo + '.</b> ' + esc(caption) + '</figcaption></figure>';
  }

  /* the top bar has one tab per half of the course; inside a half, a second row shows its groups, past questions last */
  var HALVES = [
    { id: 'mid', name: 'Midterm', title: 'Everything for the midterm', mark: 'M', lede: 'Contents 01 to 09 in slide order, then four midterms and both class tests solved.', caption: 'The midterm half as a route, Content 01 to 09. Nodes fill in as you mark topics understood: amber when started, green when done.' },
    { id: 'final', name: 'Final', title: 'Everything for the final', mark: 'F', lede: 'The single-cycle datapath. Start from zero with ten slow videos, build it piece by piece, run any instruction on it, then solve the past finals.', caption: 'The final half so far. More chapters join as the course reaches them.' }
  ];
  var GROUPS = [
    { id: 'basics', half: 'mid', name: 'Basics', decks: ['c01', 'c02'] },
    { id: 'performance', half: 'mid', name: 'Performance', decks: ['c03', 'c04'] },
    { id: 'mips', half: 'mid', name: 'MIPS', decks: ['c05', 'c06', 'c07', 'c08'] },
    { id: 'arithmetic', half: 'mid', name: 'Arithmetic', decks: ['c09'] },
    { id: 'midpast', half: 'mid', name: 'Past questions', decks: ['c10', 'c11'] },
    { id: 'zero', half: 'final', name: 'From zero', decks: ['f00'] },
    { id: 'datapath', half: 'final', name: 'Datapath', decks: ['f01'] },
    { id: 'trace', half: 'final', name: 'Instructions', decks: ['f02'] },
    { id: 'sim', half: 'final', name: 'Simulator', decks: ['sim'] }, /* one page, src/sim.html */
    { id: 'finalpast', half: 'final', name: 'Past questions', decks: ['f03'] },
    { id: 'lessons', half: 'final', name: 'Lessons', decks: ['lessons'] } /* one page that leads to lessons/final */
  ];
  /* the video part (and scene) and the simulator instruction that belong to a topic of F1 to F3 */
  var WATCH = {
    'f01-fetch': [3, 'fetchp'], 'f01-regs': [3, 'regp'], 'f01-alu': [3, 'alup'], 'f01-mem': [3, 'memp'], 'f01-sx': [3, 'signp'], 'f01-fields': [2, 'wires'], 'f01-mux': [3, 'muxp'], 'f01-target': [8, 'off'], 'f01-decide': [8, 'b3'], 'f01-control': [7, 'perm'], 'f01-aluctl': [7, 'aluop'], 'f01-whole': [3, 'whole'],
    'f02-method': [4, 'plan'], 'f02-add': [4, 'a1'], 'f02-rtype': [4, 'again'], 'f02-sw': [6, 's1'], 'f02-lw': [5, 'l1'], 'f02-beq': [8, 'b1'], 'f02-bne': [9, 'bnes'], 'f02-imm': [9, 'addi'], 'f02-j': [9, 'jidea'], 'f02-table': [7, 'full7'],
    'f03-how': [10, 'how'], 'f03-253b': [10, 'ds'], 'f03-252a': [10, 'cat1'], 'f03-253a': [10, 'cs'], 'f03-asg': [10, 'need']
  };
  var SIMULATE = { 'f02-add': 'add', 'f02-rtype': 'sub', 'f02-sw': 'sw', 'f02-lw': 'lw', 'f02-beq': 'beq', 'f02-bne': 'bne', 'f02-imm': 'addi', 'f02-j': 'j', 'f02-table': 'add' };
  function halfDecks(id) { return chapters.filter(function (c) { return isFinal(c) === (id === 'final'); }); }
  function groupOf(deckId) { return GROUPS.filter(function (g) { return g.decks.indexOf(deckId) > -1; })[0]; }
  function isFinal(c) { return /^F/.test(c.dataset.num); }
  function deckName(c) { return c.dataset.exam || isFinal(c) ? c.dataset.short : 'Content ' + c.dataset.num; }
  function deckRow(deck) {
    var g = groupOf(deck.id); if (!g || g.decks.length < 2) return '';
    return '<nav class="chips deckrow" aria-label="Decks in ' + g.name + '"><span class="lead">' + g.name + '</span>' + g.decks.map(function (id) {
      var c = chapters.filter(function (x) { return x.id === id; })[0];
      return '<a href="#' + id + '"' + (id === deck.id ? ' class="cur"' : '') + '><span class="n">' + c.dataset.num + '</span>' + esc(c.dataset.short) + '</a>';
    }).join('') + '</nav>';
  }
  function chipsHtml(deck, curId) {
    var d = done();
    return deckRow(deck) + '<nav class="chips" aria-label="Sub-topics of ' + esc(deckName(deck)) + '"><a class="ov" href="#' + deck.id + '"' + (curId === deck.id ? ' aria-current="page"' : '') + '><span class="n">00</span>Overview</a>' +
      deck._topics.map(function (t) { return '<a href="#' + t.id + '" data-p="' + t.id + '"' + (t.id === curId ? ' aria-current="page"' : '') + (d[t.id] ? ' class="done"' : '') + '><span class="n">' + t.dataset.num + '</span>' + esc(t.dataset.title) + '<span class="ok" aria-hidden="true"></span></a>'; }).join('') + '</nav>';
  }

  function heroHtml(cfg) {
    return '<header class="hero' + (cfg.plate ? ' has-plate' : '') + '"><div class="wrapx"><div class="hl">' +
      '<p class="kick"><span class="num">' + esc(cfg.num) + '</span><span>' + cfg.kick + '</span></p>' +
      '<h1>' + esc(cfg.title) + '</h1>' + (cfg.lede ? '<p class="lede">' + cfg.lede + '</p>' : '') +
      (cfg.meta ? '<p class="meta">' + esc(cfg.meta) + '</p>' : '') + (cfg.acts ? '<div class="acts">' + cfg.acts + '</div>' : '') + (cfg.chips || '') +
      '</div>' + (cfg.plate || '') + '</div></header>';
  }

  function deckItems(half) {
    return halfDecks(half).filter(function (c) { return half === 'final' || !c.dataset.exam; }).map(function (c) { return { id: c.id, mark: c.dataset.num, label: c.dataset.short, state: '' }; });
  }

  function addHero(page, cfg) { page.insertAdjacentHTML('afterbegin', heroHtml(cfg)); }

  /* home and the tool pages */
  var homeEl = $('#home');
  addHero(homeEl, {
    num: '00', kick: '<b>CSE 3313</b> · Computer Architecture', title: 'Midterm done, final next',
    lede: 'Pick a half. Each one has its own topics in the bar above, with its past questions at the end.',
    meta: HALVES.map(function (h) { return halfDecks(h.id).reduce(function (n, c) { return n + c._topics.length; }, 0) + ' ' + h.name.toLowerCase() + ' topics'; }).reverse().join(' · ') + ' · past exams solved',
    acts: '<a class="hbtn cream" href="#final">Open the final</a><a class="hbtn" href="#mid">Open the midterm</a><a class="hbtn" href="#cheat">Exam cheat sheet</a><a class="hbtn" href="#lab">MIPS lab</a>'
  });
  HALVES.forEach(function (h) {
    var decks = halfDecks(h.id), past = decks.filter(function (c) { return c.dataset.exam; });
    addHero($('#' + h.id), {
      num: h.mark, kick: '<b>CSE 3313</b> · ' + h.name, title: h.title, lede: h.lede,
      meta: decks.reduce(function (n, c) { return n + c._topics.length; }, 0) + ' topics',
      acts: '<a class="hbtn cream" href="#' + decks[0].id + '">Start with ' + (h.id === 'final' ? decks[0].dataset.num : esc(deckName(decks[0]))) + '</a><a class="hbtn" href="#' + past[0].id + '">Past questions</a>',
      plate: plateSvg(deckItems(h.id), h.caption, h.mark)
    });
  });
  addHero($('#lessons'), {
    num: 'F', kick: '<b>Final</b> · 6 short lessons, about 67 minutes', title: 'Learn it by answering',
    lede: 'You predict first, then see why. Every wrong choice tells you what went wrong. The lessons cover the same slides as F1 and F2.',
    acts: '<a class="hbtn cream" href="lessons/final/">Open the lessons</a><a class="hbtn" href="lessons/final/#exam">Exam questions</a>'
  });
  addHero($('#sim'), {
    num: '0/1', kick: '<b>Final</b> · any instruction, any numbers', title: 'Datapath simulator',
    lede: 'Pick a type, an instruction and your own numbers. It goes from the row of 32 bits to the finished circuit, one step at a time, and says how and why.',
    acts: '<a class="hbtn" href="#f00">Learn it from zero</a>'
  });
  ['commands', 'cheat', 'lab'].forEach(function (id) {
    var p = $('#' + id), h = $('header.c-head', p), t = h ? $('h1', h).textContent : p.dataset.name, l = h ? $('.lede', h).textContent : '';
    if (h) h.remove();
    addHero(p, { num: id === 'cheat' ? 'Σ' : id === 'commands' ? '$' : '>_', kick: id === 'commands' ? '<b>Reference</b>' : '<b>Tool</b>', title: t, lede: esc(l) });
  });

  /* chapter overview pages */
  chapters.forEach(function (ch, ci) {
    var col = ch.querySelector(':scope > .col');
    ch.classList.add('page');
    var sections = ch._topics;
    var toc = document.createElement('nav'); toc.className = 'contents'; toc.setAttribute('aria-label', 'Topics in ' + deckName(ch));
    toc.innerHTML = '<h2>' + (ch.dataset.exam ? 'In this section' : 'In this deck, in slide order') + '</h2><ol>' + sections.map(function (t) {
      return '<li><a href="#' + t.id + '" data-p="' + t.id + '"><span class="cn">' + t.dataset.num + '</span><span>' + esc(t.dataset.title) + '</span><span class="cs">' + (/^\d[\d–, ]*$/.test(t.dataset.slides) ? 'slides ' : '') + esc(t.dataset.slides) + '</span></a></li>';
    }).join('') + '</ol>';
    col.appendChild(toc);
    var minutes = sections.reduce(function (n, t) { return n + (+t.dataset.min); }, 0);
    addHero(ch, {
      num: ch.dataset.num, kick: ch.dataset.kick ? '<b>' + esc(ch.dataset.kick) + '</b> · ' + esc(ch.dataset.short) : '<b>Tasmin Sanjida</b> · Content ' + ch.dataset.num, title: ch.dataset.title, lede: esc(ch.dataset.lede),
      meta: ch.dataset.meta + ' · ' + sections.length + ' topics · about ' + minutes + ' min',
      acts: '<a class="hbtn cream" href="#' + sections[0].id + '"><span style="font-family:var(--mono);font-size:.8em;opacity:.7">' + sections[0].dataset.num + '</span> Start the deck</a><a class="hbtn" href="#cheat">Cheat sheet</a>',
      chips: chipsHtml(ch, ch.id), plate: plateSvg(sections.map(function (t, i) { return { id: t.id, mark: String(i + 1), label: t.dataset.title, state: '' }; }), 'The deck as a route, topic by topic, in slide order. Nodes fill in as you mark topics understood.', ch.dataset.num)
    });
    ch.dataset.title = ch.dataset.title;
  });

  /* topic pages: hero + cards */
  var ZERO = topics.filter(function (t) { return t._deck.id === 'f00'; }); /* one topic per video, in order */
  topics.forEach(function (page) {
    var ch = page._deck, cards = page._cards, n = cards.length;
    var slides = (/^\d[\d–, ]*$/.test(page.dataset.slides) ? (/[–,]/.test(page.dataset.slides) ? 'Slides ' : 'Slide ') : '') + page.dataset.slides;
    var hasTry = cards.some(function (c) { return c.els.some(function (e) { return e.matches('pre[data-run], .tool, [data-tool]') || e.querySelector('pre[data-run], [data-tool]'); }); });
    addHero(page, {
      num: page.dataset.num, kick: '<b>' + esc(ch.dataset.short) + '</b> · ' + esc(slides), title: page.dataset.title, lede: page.dataset.lede,
      meta: deckName(ch) + ' · ' + n + (n === 1 ? ' card' : ' cards') + ' · about ' + page.dataset.min + ' min',
      acts: (hasTry ? '<button type="button" class="hbtn cream" data-try>' + (ch.id === 'f00' ? 'Watch the video' : 'Try it') + '</button>' : '') + (WATCH[page.id] ? '<a class="hbtn" href="#' + ZERO[WATCH[page.id][0] - 1].id + '" data-watch="' + WATCH[page.id].join(',') + '">Watch it slowly, video ' + WATCH[page.id][0] + '</a>' : '') + (SIMULATE[page.id] ? '<a class="hbtn" href="#sim" data-sim="' + SIMULATE[page.id] + '">Simulate it</a>' : '') + '<button type="button" class="hbtn" data-done="' + page.id + '" data-hero-done></button>',
      chips: chipsHtml(ch, page.id)
    });
    var wrap = document.createElement('div'); wrap.className = 'col';
    var dw = document.createElement('div'); dw.className = 'deckwrap';
    dw.innerHTML = '<div class="cardbar"><div class="dots" role="tablist" aria-label="Cards in this topic">' + cards.map(function (c, i) { return '<button type="button" role="tab" data-go="' + i + '" aria-label="Card ' + (i + 1) + (c.title ? ': ' + esc(c.title) : '') + '"></button>'; }).join('') + '</div><span class="cnt"></span><button type="button" class="allbtn" aria-pressed="false">Show all</button></div><div class="cards"></div>' +
      '<div class="cardnav"><button type="button" class="btn" data-step="-1">Back</button><span class="hint">use the arrow keys</span><button type="button" class="btn pri" data-step="1">Next</button></div>' +
      '<div class="finish" hidden><b>That is the whole topic.</b><button type="button" class="hbtn cream" data-done="' + page.id + '"></button></div>';
    var holder = $('.cards', dw);
    cards.forEach(function (c, i) {
      var card = document.createElement('section'); card.className = 'card'; card.dataset.i = i;
      if (c.title) { var h = document.createElement('h2'); h.className = 'ctitle'; h.textContent = c.title; card.appendChild(h); }
      c.els.forEach(function (e) { card.appendChild(e); });
      holder.appendChild(card);
    });
    wrap.appendChild(dw);
    page.appendChild(wrap);
    page._idx = 0;
    page._sec.remove();
    main.appendChild(page);
  });

  /* ordering for the bottom pager */
  var order = [];
  HALVES.forEach(function (h) { var list = []; halfDecks(h.id).forEach(function (c) { list.push(c); c._topics.forEach(function (t) { list.push(t); }); }); list.forEach(function (p, i) { order.push({ p: p, prev: list[i - 1], next: list[i + 1], half: h }); }); });
  order.forEach(function (o) {
    var p = o.p, prev = o.prev, next = o.next;
    function label(pg) { return pg.classList.contains('topic-page') ? pg.dataset.num + ' · ' + pg.dataset.title : deckName(pg) + ' · overview'; }
    var pg = document.createElement('nav'); pg.className = 'pager'; pg.setAttribute('aria-label', 'Previous and next');
    pg.innerHTML = (prev ? '<a href="#' + prev.id + '"><span>← Previous</span><b>' + esc(label(prev)) + '</b></a>' : '<a href="#' + o.half.id + '"><span>← Back to</span><b>' + o.half.name + '</b></a>') +
      (next ? '<a class="nx" href="#' + next.id + '"><span>Next →</span><b>' + esc(label(next)) + '</b></a>' : '<a class="nx" href="#cheat"><span>Next →</span><b>Exam cheat sheet</b></a>');
    var host = p.classList.contains('topic-page') ? $('.col', p) : p.querySelector(':scope > .col');
    host.appendChild(pg);
  });

  /* home deck cards */
  function deckCard(ch) {
    return '<a class="deck" href="#' + ch.id + '"><span class="dn">' + ch.dataset.num + '</span><h3>' + esc(ch.dataset.title) + '</h3><span class="meta">' + esc(ch.dataset.meta) + '</span><ul>' + ch._topics.map(function (t) { return '<li>' + esc(t.dataset.title) + '</li>'; }).join('') + '</ul><span class="bar"><i><b data-bar="' + ch.id + '"></b></i><span data-barn="' + ch.id + '"></span></span></a>';
  }
  function halfCard(h) {
    return '<a class="deck half" href="#' + h.id + '"><span class="dn">' + h.name + '</span><h3>' + esc(h.title) + '</h3><ul>' + GROUPS.filter(function (g) { return g.half === h.id; }).map(function (g) { return '<li>' + esc(g.name) + '</li>'; }).join('') + '</ul><span class="bar"><i><b data-bar="' + h.id + '"></b></i><span data-barn="' + h.id + '"></span></span></a>';
  }
  $('#halfGrid').innerHTML = HALVES.map(halfCard).join('');
  HALVES.forEach(function (h) {
    $('#' + h.id + 'Grid').innerHTML = halfDecks(h.id).filter(function (c) { return !c.dataset.exam; }).map(deckCard).join('');
    $('#' + h.id + 'Past').innerHTML = halfDecks(h.id).filter(function (c) { return c.dataset.exam; }).map(deckCard).join('');
  });

  /* top navigation */
  var groups = $('#groups'), subnav = $('#subnav');
  groups.innerHTML = '<a href="#home" data-tab="home">Start here</a>' + HALVES.map(function (h) { return '<a href="#' + h.id + '" data-tab="' + h.id + '">' + h.name + '</a>'; }).join('') +
    '<a href="#commands" data-tab="commands">Commands</a><a href="#cheat" data-tab="cheat">Cheat sheet</a><a href="#lab" data-tab="lab">MIPS lab</a>';
  /* the second row: only inside a half, and only that half's groups */
  function paintNav(p) {
    var deckId = p.classList.contains('topic-page') ? p.dataset.deck : p.classList.contains('chapter') || p.id === 'lessons' || p.id === 'sim' ? p.id : '', g = deckId ? groupOf(deckId) : null;
    var half = HALVES.filter(function (h) { return h.id === (g ? g.half : p.id); })[0], tab = half ? half.id : p.id;
    document.documentElement.classList.toggle('has-sub', !!half);
    subnav.hidden = !half;
    if (half && subnav.dataset.half !== half.id) {
      subnav.dataset.half = half.id; subnav.setAttribute('aria-label', half.name + ' topics');
      subnav.innerHTML = GROUPS.filter(function (x) { return x.half === half.id; }).map(function (x) { return '<a href="#' + x.decks[0] + '" data-tab="' + x.id + '">' + x.name + '</a>'; }).join('');
    }
    [[groups, tab], [subnav, g ? g.id : '']].forEach(function (r) {
      $$('a', r[0]).forEach(function (a) {
        var on = a.dataset.tab === r[1]; a.setAttribute('aria-current', String(on));
        if (on) r[0].scrollTo({ left: a.offsetLeft - r[0].offsetLeft - r[0].clientWidth / 2 + a.clientWidth / 2 });
      });
    });
  }

  /* ================= 3. progress ================= */
  var total = topics.length;
  function refresh() {
    var d = done(), all = 0;
    $$('[data-done]').forEach(function (b) {
      var on = !!d[b.dataset.done]; b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? 'Understood' : (b.hasAttribute('data-hero-done') ? 'Mark this page as understood' : 'Mark as understood');
    });
    chapters.forEach(function (ch) {
      var n = ch._topics.filter(function (t) { return d[t.id]; }).length; all += n;
      var bar = $('[data-bar="' + ch.id + '"]'); if (bar) bar.style.width = n / ch._topics.length * 100 + '%';
      var bn = $('[data-barn="' + ch.id + '"]'); if (bn) bn.textContent = n + '/' + ch._topics.length;
    });
    HALVES.forEach(function (h) {
      var list = topics.filter(function (t) { return isFinal(t._deck) === (h.id === 'final'); }), n = list.filter(function (t) { return d[t.id]; }).length;
      $('[data-bar="' + h.id + '"]').style.width = n / list.length * 100 + '%'; $('[data-barn="' + h.id + '"]').textContent = n + '/' + list.length;
    });
    $$('.chips a[data-p], .contents a[data-p]').forEach(function (a) { a.classList.toggle('done', !!d[a.dataset.p]); });
    $$('.plate .node').forEach(function (g) {
      var id = g.dataset.id, ch = chapters.filter(function (c) { return c.id === id; })[0];
      if (ch) { var n = ch._topics.filter(function (t) { return d[t.id]; }).length; g.classList.toggle('done', n === ch._topics.length); g.classList.toggle('part', n > 0 && n < ch._topics.length); }
      else { g.classList.toggle('done', !!d[id]); }
    });
    $('#progT').textContent = all + '/' + total;
    $('#progB').style.width = all / total * 100 + '%';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-done]'); if (!b) return;
    var d = done(); d[b.dataset.done] = !d[b.dataset.done]; store(KEY, JSON.stringify(d)); refresh();
  });

  /* links that open a video at the right place, or the simulator with an instruction already chosen */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-watch], a[data-sim]'); if (!a) return;
    if (a.dataset.sim) { if (window.Sim) window.Sim.cue(a.dataset.sim); return; }
    var w = a.dataset.watch.split(','); if (window.Lesson9) window.Lesson9.cue(+w[0], w[1]);
  });

  /* ================= 4. cards ================= */
  var showAll = store(ALLKEY) === '1';
  function paintCards(page) {
    var cards = $$('.card', page), n = cards.length, i = Math.min(page._idx, n - 1);
    var dw = $('.deckwrap', page);
    dw.classList.toggle('all', showAll);
    cards.forEach(function (c, k) { c.classList.toggle('cur', k === i); c.classList.toggle('last', k === n - 1); });
    $$('.dots button', page).forEach(function (b, k) { b.classList.toggle('cur', k === i); b.classList.toggle('seen', k < i); b.setAttribute('aria-selected', String(k === i)); });
    $('.cnt', page).textContent = showAll ? n + ' cards' : (i + 1) + ' / ' + n;
    var allb = $('.allbtn', page); allb.setAttribute('aria-pressed', String(showAll)); allb.textContent = showAll ? 'One at a time' : 'Show all';
    $('[data-step="-1"]', page).disabled = i === 0;
    var nx = $('[data-step="1"]', page); nx.disabled = i === n - 1; nx.textContent = i === n - 1 ? 'Done' : 'Next';
    $('.finish', page).hidden = !(showAll || i === n - 1);
  }
  function go(page, i, scroll) {
    var n = page._cards.length; page._idx = Math.max(0, Math.min(n - 1, i)); paintCards(page);
    if (scroll && !showAll) { var dw = $('.deckwrap', page), r = dw.getBoundingClientRect(); var nav = topBar.offsetHeight + 20; if (r.top < nav || r.top > innerHeight * 0.6) window.scrollTo({ top: window.scrollY + r.top - nav, behavior: RM ? 'auto' : 'smooth' }); }
  }
  document.addEventListener('click', function (e) {
    var page = e.target.closest('.topic-page'); if (!page) return;
    var s = e.target.closest('[data-step]'), g = e.target.closest('[data-go]'), a = e.target.closest('.allbtn'), t = e.target.closest('[data-try]');
    if (s) go(page, page._idx + +s.dataset.step, true);
    else if (g) go(page, +g.dataset.go, true);
    else if (a) { showAll = !showAll; store(ALLKEY, showAll ? '1' : '0'); topics.forEach(function (p) { paintCards(p); }); }
    else if (t) {
      var idx = -1; $$('.card', page).some(function (c, k) { if (c.querySelector('pre[data-run], .runbox, .tool')) { idx = k; return true; } });
      if (idx > -1) { go(page, idx, true); if (showAll) $$('.card', page)[idx].scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tg = e.target; if (tg && /^(INPUT|TEXTAREA|SELECT|VIDEO)$/.test(tg.tagName)) return;
    var page = $('.page.topic-page.on'); if (!page || showAll) return;
    if (e.key === 'ArrowRight') { go(page, page._idx + 1, true); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { go(page, page._idx - 1, true); e.preventDefault(); }
  });

  /* ================= 5. hero background field (moving graph) ================= */
  var FA = 'rgba(63,122,105,', BA = 'rgba(47,58,54,', SA = 'rgba(120,170,140,';
  function readField() {
    var cs = getComputedStyle(document.documentElement), f = cs.getPropertyValue('--field').replace(/\s/g, ''), f2 = cs.getPropertyValue('--field2').replace(/\s/g, ''), b = cs.getPropertyValue('--ink-rgb').replace(/\s/g, '');
    if (f) FA = 'rgba(' + f + ','; if (f2) SA = 'rgba(' + f2 + ','; if (b) BA = 'rgba(' + b + ',';
  }
  function CALM() { return document.documentElement.classList.contains('calm'); }
  function HeroField(hero) {
    var cv = document.createElement('canvas'); cv.className = 'field'; cv.setAttribute('aria-hidden', 'true');
    hero.insertBefore(cv, hero.firstChild);
    this.cv = cv; this.hero = hero; this.ctx = cv.getContext('2d'); this.t0 = 0; this.reset();
  }
  HeroField.prototype.reset = function () {
    readField();
    var r = this.hero.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(320, r.width); this.h = Math.max(200, r.height);
    this.cv.width = this.w * dpr; this.cv.height = this.h * dpr; this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cols = Math.ceil(this.w / 120), rows = Math.ceil(this.h / 110), N = [], E = [];
    for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) N.push({ x: (i + .5) * this.w / cols + (Math.random() - .5) * 60, y: (j + .5) * this.h / rows + (Math.random() - .5) * 50, d: Infinity });
    N.forEach(function (a, ia) {
      var near = N.map(function (b, ib) { return [ib, Math.hypot(a.x - b.x, a.y - b.y)]; }).filter(function (x) { return x[0] !== ia; }).sort(function (x, y) { return x[1] - y[1]; }).slice(0, 3);
      near.forEach(function (nn) { if (nn[1] < 190 && !E.some(function (e) { return (e[0] === ia && e[1] === nn[0]) || (e[1] === ia && e[0] === nn[0]); })) E.push([ia, nn[0]]); });
    });
    var adj = N.map(function () { return []; }); E.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    var s = Math.floor(Math.random() * N.length); if (N[s]) { N[s].d = 0; var q = [s]; while (q.length) { var u = q.shift(); adj[u].forEach(function (v) { if (N[v].d === Infinity) { N[v].d = N[u].d + 1; q.push(v); } }); } }
    this.N = N; this.E = E; this.max = Math.max.apply(null, N.map(function (n) { return n.d === Infinity ? 0 : n.d; })); this.t0 = performance.now();
  };
  HeroField.prototype.draw = function (now) {
    var c = this.ctx, N = this.N, step = 520, t = RM ? this.max + .9 : Math.min((now - this.t0) / step, this.max + 1.6), wave = t, fade = this.max + 4;
    this.done = RM || t >= this.max + 1.6;
    c.clearRect(0, 0, this.w, this.h);
    this.E.forEach(function (e) {
      var a = N[e[0]], b = N[e[1]], lit = Math.min(a.d, b.d) < wave - .4 && Math.max(a.d, b.d) <= wave;
      c.strokeStyle = lit ? FA + (t > fade ? .28 * Math.max(0, 1 - (t - fade) / 3) : .28) + ')' : BA + '.08)';
      c.lineWidth = lit ? 1.4 : 1; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    });
    N.forEach(function (n) {
      var k = wave - n.d, r = 3.2, col = BA + '.14)';
      if (n.d === 0) r = 5;
      if (k >= 0 && k < 1) { col = FA + (.85 - k * .4) + ')'; r = 4 + (1 - k) * 4; c.beginPath(); c.arc(n.x, n.y, 10 + k * 18, 0, 7); c.strokeStyle = FA + (.35 * (1 - k)) + ')'; c.lineWidth = 1.2; c.stroke(); }
      else if (k >= 1) col = SA + (t > fade ? .45 * Math.max(0, 1 - (t - fade) / 3) : .45) + ')';
      c.fillStyle = col; c.beginPath(); c.arc(n.x, n.y, r, 0, 7); c.fill();
    });
  };
  var fields = [], rafOn = false;
  function tick(now) {
    var any = false;
    fields.forEach(function (f) { if (f.hero.closest('.page').classList.contains('on') && f.hero.getBoundingClientRect().bottom > 0) { f.draw(now); if (!f.done) any = true; } });
    if (any && !RM && !document.hidden && !CALM()) requestAnimationFrame(tick); else rafOn = false;
  }
  function wakeFields() { if (!rafOn) { rafOn = true; requestAnimationFrame(tick); } }
  window.addEventListener('scroll', wakeFields, { passive: true });
  document.addEventListener('visibilitychange', wakeFields);
  window.addEventListener('resize', function () { fields.forEach(function (f) { if (f.hero.closest('.page').classList.contains('on') && Math.abs(f.hero.getBoundingClientRect().width - f.w) > 40) f.reset(); }); });
  function ensureField(page) {
    var hero = $('header.hero', page); if (!hero) return;
    var f = hero.__f; if (!f) { f = hero.__f = new HeroField(hero); fields.push(f); } else if (Math.abs(hero.getBoundingClientRect().width - f.w) > 40) f.reset();
    wakeFields();
  }

  /* ================= 6. routing ================= */
  var pages = $$('main > .page');
  var current = null;
  function show() {
    var id = decodeURIComponent(location.hash.slice(1)) || 'home';
    var el = document.getElementById(id);
    var p = el && (el.classList.contains('page') ? el : el.closest('main > .page'));
    if (!p) { p = homeEl; el = p; }
    var changed = current !== p.id; current = p.id;
    if (changed) {
      pages.forEach(function (x) { x.classList.toggle('on', x === p); });
      paintNav(p);
      document.title = (p.dataset.title || p.dataset.name || 'Computer Architecture') + ' | CSE 3313 guide';
      if (p.classList.contains('topic-page')) { p._idx = 0; paintCards(p); }
      p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter');
      ensureField(p);
      window.scrollTo(0, 0);
    }
    if (el !== p) {
      /* a link to something inside the page: scroll to it, keep everything else as it is */
      requestAnimationFrame(function () { el.scrollIntoView({ block: 'start', behavior: changed || RM ? 'auto' : 'smooth' }); });
    }
    lastY = window.scrollY; setHidden(el !== p ? true : false); setTimeout(adaptNav, 80);
  }

  /* ================= 7. floating nav: adapts to what is behind it, hides while scrolling down ================= */
  var topBar = $('.top'), handle = $('.nav-handle'), lastY = 0;
  function setHidden(h) { topBar.classList.toggle('hide', h); document.body.classList.toggle('nav-off', h); }
  function adaptNav() {
    var r = topBar.getBoundingClientRect(); if (r.bottom < 0) return;
    var y = r.top + r.height / 2, d = 0, l = 0;
    for (var i = 0; i < 7; i++) {
      var x = r.left + r.width * (i + .5) / 7;
      var el = (document.elementsFromPoint ? document.elementsFromPoint(x, y) : []).filter(function (e) { return !topBar.contains(e) && e !== handle && e !== document.documentElement && e !== document.body; })[0];
      if (!el) continue;
      if (el.closest('header.hero')) d++; else l++;
    }
    topBar.classList.toggle('light', d === 0 && l > 0);
    topBar.classList.toggle('scrolled', window.scrollY > 10);
  }
  function onScroll() {
    var y = window.scrollY;
    if (y < 90) setHidden(false);
    else if (Math.abs(y - lastY) > 6) { if (y > lastY) { if (!topBar.matches(':hover') && !topBar.querySelector(':focus-visible')) setHidden(true); } else setHidden(false); }
    if (Math.abs(y - lastY) > 6 || y < 90) lastY = y;
    adaptNav();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', adaptNav);
  handle.addEventListener('click', function () { setHidden(false); lastY = window.scrollY; });
  topBar.addEventListener('focusin', function () { setHidden(false); });

  /* ================= 8. theme (paper, dark, charcoal) and background animation ================= */
  function themeInit() {
    var t = store(THEME); if (t === 'light' || t === 'dark' || t === 'black') document.documentElement.setAttribute('data-theme', t);
    var btn = $('#themeBtn'), mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
    var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
    var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
    var BLACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>';
    function cur() { return document.documentElement.getAttribute('data-theme') || (mq && mq.matches ? 'dark' : 'light'); }
    var NEXT = { light: 'dark', dark: 'black', black: 'light' }, NAME = { light: 'paper', dark: 'dark', black: 'charcoal' };
    function paint() {
      var nx = NEXT[cur()] || 'dark';
      btn.innerHTML = nx === 'light' ? SUN : nx === 'black' ? BLACK : MOON;
      btn.setAttribute('aria-label', 'Switch to ' + NAME[nx] + ' theme'); btn.title = 'Theme: ' + NAME[cur()] + ' (next: ' + NAME[nx] + ')';
    }
    btn.addEventListener('click', function () { var nx = NEXT[cur()] || 'dark'; document.documentElement.setAttribute('data-theme', nx); store(THEME, nx); paint(); });
    if (mq && mq.addEventListener) mq.addEventListener('change', paint);
    paint();
  }
  function calmInit() {
    var btn = $('#calmBtn');
    var ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="7" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="19" cy="9" r="1.6"/><circle cx="8" cy="17" r="1.6"/><circle cx="17" cy="18" r="1.6"/><path d="M6.4 6.6l4.2-1.2M13.5 5.6l4.1 2.6M5.8 8.4l1.6 7.1M9.6 17.2l5.8.7M18.6 10.5l-1.2 6"/></svg>';
    var OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="7" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="19" cy="9" r="1.6"/><circle cx="8" cy="17" r="1.6"/><circle cx="17" cy="18" r="1.6"/><path d="M3.5 3.5l17 17"/></svg>';
    function paint() { var c = CALM(); btn.innerHTML = c ? OFF : ON; btn.setAttribute('aria-pressed', String(c)); btn.setAttribute('aria-label', c ? 'Turn background animation on' : 'Turn background animation off'); btn.title = c ? 'Background: off' : 'Background: on'; }
    if (store(CALMKEY) === '1') document.documentElement.classList.add('calm');
    btn.addEventListener('click', function () { var c = !CALM(); document.documentElement.classList.toggle('calm', c); store(CALMKEY, c ? '1' : '0'); paint(); if (!c) wakeFields(); });
    paint();
  }

  /* ================= start ================= */
  topics.forEach(paintCards);
  themeInit(); calmInit(); refresh();
  if (window.CaTools) window.CaTools.init();
  window.addEventListener('hashchange', show);
  show();
})();
