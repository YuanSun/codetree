/* Math Contest Lab — shared front-end toolkit (no dependencies).
 *
 *   MC.h / MC.fmt / MC.parseNum      small helpers
 *   MC.store                         progress: the signed-in profile's (Postgres) or this browser's (localStorage)
 *   MC.award / MC.confetti / MC.toast / MC.badge   rewards
 *   MC.guided(root, cfg)             "you do each step" worked examples
 *   MC.quiz(root, data)              the practice / homework engine
 *   MC.widgets                       registry for figures & explorers used by quiz questions
 */
(function () {
  'use strict';
  const MC = (window.MC = { widgets: {} });
  // URL prefix when a gateway mounts the site under a path (e.g. "/math"); derived from this script's own URL.
  const BASE = (document.currentScript && document.currentScript.src
    ? new URL(document.currentScript.src).pathname.replace(/\/static\/js\/core\.js$/, '') : '');
  MC.base = BASE;

  /* ------------------------------------------------------------------ helpers */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  MC.$ = $; MC.$$ = $$;

  /** Tiny hyperscript: h('div', {class:'x', html:'<b>hi</b>', onclick: fn}, child, ...) */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'html') el.innerHTML = v;
      else if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  }
  MC.h = h;
  /** el.replaceChildren(...) that skips null/false (plain replaceChildren would write the text "null"). */
  MC.fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));

  /** Mini markup for content strings: [[3/8]] -> stacked fraction, **bold**. Everything else is plain HTML. */
  MC.fmt = (s) =>
    String(s)
      .replace(/\[\[([^\]/]+)\/([^\]]+)\]\]/g, '<span class="frac"><span>$1</span><span>$2</span></span>')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\*([^*<>]+)\*/g, '<i>$1</i>');

  /** An answer choice as HTML: a text string, or a widget config ({"type": "minigraph", …}) when the choice is a picture. */
  MC.choice = (c) => {
    if (typeof c === 'string') return MC.fmt(c);
    const box = h('div');
    if (MC.widgets[c.type]) MC.widgets[c.type](box, c, { choice: true });
    return box.innerHTML;
  };

  /** "$1,200", "3/8", "1 1/2", "45 min", "25%" -> number (NaN if there is none). */
  MC.parseNum = function (raw) {
    if (typeof raw === 'number') return raw;
    const s = String(raw).toLowerCase().replace(/,/g, '').replace(/[$%]/g, '').replace(/\s+/g, ' ').trim();
    let m = s.match(/^(-?\d+) (\d+)\s*\/\s*(\d+)/);
    if (m) return +m[1] + (+m[2] / +m[3]) * (+m[1] < 0 ? -1 : 1);
    m = s.match(/^(-?\d*\.?\d+)\s*\/\s*(\d*\.?\d+)/);
    if (m) return +m[2] ? +m[1] / +m[2] : NaN;
    m = s.match(/-?\d*\.?\d+/);
    return m ? +m[0] : NaN;
  };
  MC.near = (a, b, tol = 0.011) => Math.abs(a - b) <= tol;
  MC.gcd = (a, b) => (b ? MC.gcd(b, a % b) : Math.abs(a));
  MC.clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  MC.money = (v) => '$' + (Math.round(v * 100) / 100).toFixed(2).replace(/\.00$/, '');
  MC.shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  MC.svg = (tag, attrs = {}, ...kids) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    for (const kid of kids.flat(Infinity)) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };

  /** Small SVG drawing kit for figures.js files: const { S, T, P, L, R, C } = MC.draw;  (S's last option: max display width in px) */
  const INK = '#1d2150';
  MC.draw = {
    INK, MUTED: '#666d96', LINE: '#c8cdf0', FILL: '#aaa8e6', PALE: '#d7d6f4',
    S: (w, hgt, max, ...kids) => MC.svg('svg', { viewBox: `0 0 ${w} ${hgt}`, style: `width:100%;max-width:${max}px;display:block;margin:6px auto;background:#fff;border-radius:12px` }, ...kids),
    T: (x, y, text, o = {}) => MC.svg('text', Object.assign({ x, y, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: INK, 'font-family': 'Nunito, sans-serif' }, o), text),
    P: (pts, o = {}) => MC.svg('polygon', Object.assign({ points: pts.map((p) => p.join(',')).join(' '), fill: '#fff', stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' }, o)),
    L: (x1, y1, x2, y2, o = {}) => MC.svg('line', Object.assign({ x1, y1, x2, y2, stroke: INK, 'stroke-width': 2, 'stroke-linecap': 'round' }, o)),
    R: (x, y, w, hh, o = {}) => MC.svg('rect', Object.assign({ x, y, width: w, height: hh, fill: '#fff', stroke: INK, 'stroke-width': 2 }, o)),
    C: (cx, cy, r, o = {}) => MC.svg('circle', Object.assign({ cx, cy, r, fill: '#fff', stroke: INK, 'stroke-width': 2 }, o)),
    path: (d, o = {}) => MC.svg('path', Object.assign({ d, fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, o)),
    /** straight arrow with a drawn head (no <marker> ids, so it is safe to repeat on one page) */
    arrow(x1, y1, x2, y2, o = {}) {
      const a = Math.atan2(y2 - y1, x2 - x1), s = o.head || 9, pt = (d) => `${x2 - s * Math.cos(a + d)},${y2 - s * Math.sin(a + d)}`, color = o.stroke || INK;
      return MC.svg('g', {}, MC.draw.L(x1, y1, x2, y2, o), MC.svg('polygon', { points: `${x2},${y2} ${pt(0.4)} ${pt(-0.4)}`, fill: color }));
    },
  };
  /** Labelled slider row for explorers. */
  MC.range = (label, min, max, value, onInput, unit = '', step = 1) => {
    const out = h('b', {}), inp = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
    const sync = () => { out.textContent = `${inp.value}${unit}`; };
    inp.oninput = () => { sync(); onInput(+inp.value); }; sync();
    return h('div', { class: 'slider', style: { display: 'grid', gridTemplateColumns: 'minmax(90px,150px) 1fr 80px', gap: '10px', alignItems: 'center', fontWeight: 800 } }, h('span', {}, label), inp, out);
  };

  /* -------------------------------------------------------------------- store */
  // Two homes for progress: a signed-in profile (Postgres, via the server) or just this browser (localStorage).
  // /api/session.js runs before this file and says which one, plus the saved progress, so it is known synchronously.
  const SESSION = (MC.session = window.MC_SESSION || { enabled: false, user: null, state: null });
  const USER = SESSION.user;
  const KEY = USER ? `mc.progress.v1.u${USER.id}` : 'mc.progress.v1';     // local copy: the only store when signed out, a backup when signed in
  const OUTBOX = `mc.outbox.v1.u${USER ? USER.id : 0}`;                   // changes the server has not confirmed yet
  const blank = () => ({ xp: 0, weeks: {} });
  const readJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: nothing persists locally */ } };
  let state = USER && SESSION.state ? Object.assign(blank(), SESSION.state) : (readJSON(KEY) || blank());
  let outbox = (USER && readJSON(OUTBOX)) || { set: {}, del: {}, xp: null };

  function applyOutbox() {            // changes made just before the last page change that never reached the server
    for (const [k, v] of Object.entries(outbox.set)) { const [w, p, id] = k.split('|'); ((state.weeks[w] = state.weeks[w] || {})[p] = state.weeks[w][p] || {})[id] = v; }
    for (const k of Object.keys(outbox.del)) { const [w, p, id] = k.split('|'); if (state.weeks[w] && state.weeks[w][p]) delete state.weeks[w][p][id]; }
    if (outbox.xp != null) state.xp = Math.max(state.xp, outbox.xp);
  }
  let flushTimer = 0, flushing = false;
  function flush(unload) {
    clearTimeout(flushTimer);
    const pending = Object.keys(outbox.set).length + Object.keys(outbox.del).length || outbox.xp != null;
    if (!USER || flushing || !pending) return;
    flushing = true;
    const sent = JSON.parse(JSON.stringify(outbox));
    const body = JSON.stringify({ set: Object.entries(sent.set).map(([k, v]) => [...k.split('|'), v]), del: Object.keys(sent.del).map((k) => k.split('|')), xp: sent.xp });
    fetch(`${BASE}/api/progress`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body, keepalive: !!unload, credentials: 'same-origin' })
      .then((r) => { if (!r.ok) throw new Error(r.status); })
      .then(() => {   // drop only what was sent (newer changes made meanwhile stay queued)
        for (const [k, v] of Object.entries(sent.set)) if (JSON.stringify(outbox.set[k]) === JSON.stringify(v)) delete outbox.set[k];
        for (const k of Object.keys(sent.del)) delete outbox.del[k];
        if (outbox.xp === sent.xp) outbox.xp = null;
        writeJSON(OUTBOX, outbox); setSync('ok');
      })
      .catch(() => { setSync('offline'); flushTimer = setTimeout(flush, 15000); })   // keep it queued and try again
      .finally(() => { flushing = false; });
  }
  function setSync(mode) { MC.sync = mode; const el = document.querySelector('.nav .who'); if (el) el.dataset.sync = mode; }
  const save = (change) => {
    writeJSON(KEY, state);
    if (!USER || !change) return;
    if (change.xp != null) outbox.xp = change.xp;
    if (change.set) { outbox.set[change.set.key] = change.set.val; delete outbox.del[change.set.key]; }
    if (change.del) { outbox.del[change.del] = 1; delete outbox.set[change.del]; }
    writeJSON(OUTBOX, outbox);
    clearTimeout(flushTimer); flushTimer = setTimeout(flush, 400);
  };
  if (USER) {
    applyOutbox(); writeJSON(KEY, state);
    addEventListener('pagehide', () => flush(true));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
    setTimeout(flush, 50);
  }
  const k3 = (w, p, id) => `${w}|${p}|${id}`;

  MC.store = {
    get: (w, p, id) => ((state.weeks[w] || {})[p] || {})[id] || null,
    set(w, p, id, val) { (state.weeks[w] = state.weeks[w] || {}); (state.weeks[w][p] = state.weeks[w][p] || {}); state.weeks[w][p][id] = val; save({ set: { key: k3(w, p, id), val } }); },
    del(w, p, id) { if (state.weeks[w] && state.weeks[w][p]) { delete state.weeks[w][p][id]; save({ del: k3(w, p, id) }); } },
    count: (w, p) => Object.values((state.weeks[w] || {})[p] || {}).filter((v) => v && v.done).length,
    countWeek: (w) => Object.keys(state.weeks[w] || {}).reduce((n, p) => n + MC.store.count(w, p), 0),
    xp: () => state.xp,
    addXP(n) { state.xp += n; save({ xp: state.xp }); renderNav(); },
  };

  const LEVELS = [[0, 'Rookie', '🌱'], [80, 'Explorer', '🧭'], [200, 'Problem Solver', '🧩'], [400, 'Contest Climber', '🧗'], [700, 'Gauss Hero', '🦸'], [1100, 'CJMC Champion', '🏆'],
    [1700, 'Pascal Pro', '🚀'], [2500, 'Cayley Crusher', '💎'], [3500, 'Euclid Legend', '👑']];
  MC.level = (xp = state.xp) => LEVELS.reduce((best, l) => (xp >= l[0] ? l : best), LEVELS[0]);

  /** Mark a lesson task done (once) and pay out XP. Returns true the first time. */
  MC.award = function (week, page, id, xp, extra) {
    const prev = MC.store.get(week, page, id);
    if (prev && prev.done) return false;
    MC.store.set(week, page, id, Object.assign({ done: 1 }, extra || {}));
    MC.store.addXP(xp);
    MC.toast(`+${xp} XP ⭐`);
    return true;
  };

  /* ---------------------------------------------------------------------- fx */
  const particles = [];
  let fxRunning = false;
  MC.confetti = function (n = 90, x = innerWidth / 2, y = innerHeight / 3) {
    let c = $('#fx');
    if (!c) { c = h('canvas', { id: 'fx' }); document.body.append(c); }
    c.width = innerWidth; c.height = innerHeight;
    const colors = ['#ff8a3d', '#f5b82e', '#17b26a', '#3b82f6', '#8b5cf6', '#e5484d'];
    for (let i = 0; i < n; i++) particles.push({ x, y, vx: (Math.random() - 0.5) * 13, vy: Math.random() * -13 - 3, r: 4 + Math.random() * 5, c: colors[i % colors.length], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, t: 0 });
    if (fxRunning) return;
    fxRunning = true;
    const ctx = c.getContext('2d');
    (function tick() {
      ctx.clearRect(0, 0, c.width, c.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 0.36; p.x += p.vx; p.y += p.vy; p.a += p.va; p.t++;
        if (p.y > c.height + 20 || p.t > 200) { particles.splice(i, 1); continue; }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore();
      }
      if (particles.length) requestAnimationFrame(tick); else { fxRunning = false; ctx.clearRect(0, 0, c.width, c.height); }
    })();
  };

  let toastTimer;
  MC.toast = function (msg) {
    let t = $('.toast');
    if (!t) { t = h('div', { class: 'toast' }); document.body.append(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  };

  MC.badge = function (emoji, title, text) {
    const pop = h('div', { class: 'badge-pop', onclick: () => pop.remove() },
      h('div', {}, h('div', { class: 'big' }, emoji), h('h2', {}, title), h('p', {}, text), h('button', { class: 'btn go' }, 'Awesome!')));
    document.body.append(pop);
    MC.confetti(160);
  };

  /* ---------------------------------------------------------------------- nav */
  let skillList = null, navPct = 0;
  MC.setSkillBar = (list) => { skillList = list; renderNav(); };
  MC.setProgress = (pct) => { navPct = pct; const b = $('.nav-progress'); if (b) b.style.width = pct + '%'; };
  function renderNav() {
    const host = $('#mc-nav');
    if (!host) return;
    const d = document.body.dataset;
    const [, name, icon] = MC.level();
    // two tracks share this engine: the contest lab (/week/…) and normal school study (/study/…)
    const study = d.track === 'study';
    host.replaceChildren(
      h('div', { class: 'nav' },
        h('a', { href: BASE + (study ? '/study/' : '/') }, study ? '📚 Study' : '🧪 Math Lab'),
        d.week ? h('span', { class: 'crumb' }, '› ', h('a', { href: `${BASE}/${study ? 'study' : 'week'}/${d.week}/` }, d.weekTitle || d.week)) : null,
        h('span', { class: 'spacer' }),
        skillList ? h('div', { class: 'skillbar', title: 'Skill badges' }, skillList.map((s) => h('span', { class: s.done ? 'done' : '', style: { '--c': s.color }, title: s.label }, s.emoji))) : null,
        whoChip(),
        // contest level names (Gauss Hero…) make no sense for school study: show just the points there
        h('span', { class: 'xp', title: study ? 'Your points' : 'Your level' }, study ? '⭐ ' : `${icon} ${name} · `, h('b', {}, `${state.xp} XP`)),
        h('div', { class: 'nav-progress', style: { width: navPct + '%' } })));
  }
  MC.renderNav = renderNav;

  /** Who is signed in (or a "Sign in" link). Hidden entirely when the server has no accounts set up. */
  function whoChip() {
    if (!SESSION.enabled) return null;
    if (SESSION.dbDown) return h('span', { class: 'who warn', title: 'The account database is not reachable, so progress is only saved on this device' }, '⚠️ offline');
    if (!USER) return h('a', { class: 'who signin', href: `${BASE}/login?next=${encodeURIComponent(location.pathname + location.search)}`, title: 'Sign in to keep your progress on every device' }, '🔑 Sign in');
    const parent = USER.role === 'parent';
    return h('span', { class: 'who', 'data-sync': MC.sync || 'ok' },
      parent ? h('a', { href: `${BASE}/parent/`, title: 'Parent view' }, '👪') : null,
      h('span', { class: 'who-name', title: parent ? 'Parent profile' : 'Your profile' }, `${parent ? '' : '🙂 '}${USER.name}`),
      h('button', { type: 'button', class: 'who-out', title: 'Sign out', onclick: signOut }, '⎋'));
  }
  function signOut() {
    flush(true);
    fetch(`${BASE}/api/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', credentials: 'same-origin' })
      .finally(() => { location.href = `${BASE}/login`; });
  }

  /* ------------------------------------------------- progress meters (home/hub) */
  function paintMeters() {
    $$('.week-card[data-week]').forEach((card) => meter(card, MC.store.countWeek(card.dataset.week), +card.dataset.total, "Not started — let's go!"));
    $$('.page-card[data-page-slug]').forEach((card) => meter(card, MC.store.count(card.dataset.week, card.dataset.pageSlug), +card.dataset.total, 'Start here →'));
  }
  function meter(card, done, total, empty) {
    const bar = $('.meter', card), label = $('[data-label]', card);
    if (!total) { if (bar) bar.style.display = 'none'; if (label) label.textContent = ''; return; }
    $('i', bar).style.width = Math.min(100, Math.round((done / total) * 100)) + '%';
    label.textContent = done ? (done >= total ? `✅ All ${total} done!` : `${done} / ${total} done`) : empty;
  }

  /* ------------------------------------------------------------ guided steps */
  /**
   * cfg = { week, page='lesson', id, xp=10, finale:'html', onStep(i), steps:[
   *    { q:'html', type:'number', answer: 4 | [4, 4.0], tol, nudge, hint, ok }
   *    { q, type:'choice', choices:['a','b'], answer: 1, ok }
   *    { q, type:'action', btn:'Check my build', check: () => true | 'message', ok }
   * ]}
   * A step only appears once the previous one is solved — you have to think, not just click Next.
   */
  MC.guided = function (root, cfg) {
    const page = cfg.page || 'lesson';
    const answerOf = (s) => (typeof s.answer === 'function' ? s.answer() : s.answer);   // answers may depend on live lab state
    const wrap = h('div', { class: 'guided' });
    root.append(wrap);
    let peeked = false;
    const blocks = cfg.steps.map((s, i) => makeStep(s, i));
    blocks.forEach((b) => wrap.append(b.el));
    const win = h('div', { class: 'win', style: { display: 'none' } });
    wrap.append(win);
    blocks[0].open();

    function next(i, usedPeek) {
      if (usedPeek) peeked = true;
      if (cfg.onStep) cfg.onStep(i);
      if (i + 1 < blocks.length) { blocks[i + 1].open(); return; }
      win.style.display = ''; win.innerHTML = MC.fmt(cfg.finale || '🎉 Nice work!');
      if (cfg.id) {
        if (MC.award(cfg.week, page, cfg.id, peeked ? 4 : cfg.xp || 10, { peeked })) { if (!peeked) MC.confetti(70); }
      }
      if (cfg.onDone) cfg.onDone();
    }

    function makeStep(s, i) {
      const el = h('div', { class: 'step locked' });
      const controls = h('div', { class: 'controls' });
      const fb = h('div', { class: 'fb' });
      el.append(h('div', { class: 'q', html: `<span class="n">${i + 1}</span>${MC.fmt(s.q)}` }), controls, fb);
      let wrong = 0;

      const solved = (peek) => {
        el.classList.remove('current'); el.classList.add('done');
        controls.replaceChildren();
        fb.className = 'fb ok';
        const okText = typeof s.ok === 'function' ? s.ok() : s.ok;
        fb.innerHTML = (peek ? '👀 ' : '✅ ') + MC.fmt(okText || (s.type === 'number' ? `Answer: ${[].concat(answerOf(s))[0]}` : ''));
        next(i, peek);
      };
      const miss = (msg) => {
        wrong++; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
        fb.className = 'fb bad';
        fb.innerHTML = '🤔 ' + MC.fmt(msg || (wrong === 1 ? s.nudge || 'Not quite — have another go.' : s.hint || 'Look at the hint in the picture above, then try again.'));
        if (wrong >= 3 && !$('.peek', controls)) {
          controls.append(h('button', { class: 'btn ghost small peek', onclick: () => solved(true) }, 'Show me this step'));
        }
      };

      if (s.type === 'choice') {
        s.choices.forEach((c, ci) => {
          const b = h('button', { class: 'choice', html: MC.fmt(c) });
          b.onclick = () => {
            if (ci === s.answer) { b.classList.add('right'); solved(false); }
            else { b.classList.add('wrong'); b.disabled = true; miss(s.wrongMsgs && s.wrongMsgs[ci]); }
          };
          controls.append(b);
        });
      } else if (s.type === 'action') {
        controls.append(h('button', {
          class: 'btn small', onclick: () => {
            const r = s.check();
            if (r === true) solved(false); else miss(typeof r === 'string' ? r : s.nudge || 'Not yet — keep building!');
          },
        }, s.btn || 'Check'));
      } else {
        const input = h('input', { type: 'text', class: 'ans', placeholder: s.placeholder || 'your answer', inputmode: 'decimal', autocomplete: 'off' });
        const go = () => {
          const v = MC.parseNum(input.value);
          const ok = [].concat(answerOf(s)).some((a) => MC.near(v, a, s.tol == null ? 0.011 : s.tol));
          if (ok) solved(false); else if (input.value.trim() === '') { input.focus(); } else { input.select(); miss(); }
        };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
        controls.append(input, ...(s.unit ? [h('span', { class: 'muted' }, s.unit)] : []), h('button', { class: 'btn small', onclick: go }, 'Check'));
      }
      return {
        el,
        open() {
          el.classList.remove('locked'); el.classList.add('current');
          const inp = $('input', el);
          if (inp && i > 0) inp.focus({ preventScroll: true });   // first step: don't steal focus on page load
        },
      };
    }
    return { wrap };
  };

  /* --------------------------------------------------------------------- quiz */
  const DIFF = { easy: 'Easy', medium: 'Medium', 'medium-hard': 'Medium–Hard', hard: 'Hard' };
  const diffClass = (d) => (d === 'easy' ? 'easy' : d === 'hard' ? 'hard' : 'medium');
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  MC.quiz = function (root, data) {
    const week = document.body.dataset.week, page = document.body.dataset.pageSlug;
    const qs = data.questions;
    const groups = data.groups && data.groups.length ? data.groups : [{ id: 'all', label: 'Questions', emoji: '📝' }];
    qs.forEach((q) => { q.group = q.skill && data.groups ? q.skill : groups[0].id; });
    const inGroup = (g) => qs.filter((q) => q.group === g.id);
    const sess = {};   // in-progress state per question id (wrong picks, hints) so you can hop around
    let gi = 0, qi = 0, timer = null;
    const hashId = location.hash.slice(1);
    const hit = qs.find((q) => q.id === hashId);
    if (hit) { gi = groups.findIndex((g) => g.id === hit.group); qi = inGroup(groups[gi]).indexOf(hit); }

    const header = h('section', { class: 'hero' },
      h('div', { class: 'eyebrow' }, data.eyebrow || ''), h('h1', {}, data.title || 'Practice'),
      data.intro ? h('p', { html: MC.fmt(data.intro) }) : null);
    const tabs = h('div', { class: 'skilltabs' });
    const qnav = h('div', { class: 'qnav' });
    const card = h('div', { class: 'qcard' });
    // "work out at least N questions" homework: a goal bar that fills as questions are solved (data.goal = N)
    const goalBar = data.goal ? h('div', { class: 'goalbar', role: 'status' }) : null;
    const subBar = data.locked ? h('div', { class: 'subbar', role: 'status' }) : null;
    const reportEl = data.locked ? h('section', { class: 'report' }) : null;      // the final report shown after Submit
    root.append(...[header, goalBar, subBar, reportEl, tabs, qnav, card].filter(Boolean));
    let view = 'q';   // append(null) would write the text "null"

    /* ---- typed answers ("parts"): a question can hold several boxes (numbers, short text, a menu, or a written note).
       Marking is the same on the server (server.py mark_inputs) when the answers are held back. */
    const numOf = (v) => {
      let t = String(v == null ? '' : v).trim().replace(/\s/g, '');
      if (!t) return null;
      t = t.replace(/(\d),(?=\d{3}(?:\D|$))/g, '$1').replace(',', '.');
      let m = t.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\/((?:\d+\.?\d*|\.\d+))$/i);
      if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : null;
      m = t.match(/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i);
      return m ? Number(t) : null;
    };
    const txtOf = (v) => String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const markInput = (inp, val) => {
      const accepted = [].concat(inp.answer == null ? [] : inp.answer);
      if (inp.kind === 'write') return String(val || '').trim().length >= 10;
      if (inp.kind === 'choice') return accepted.map(String).includes(String(val));
      if (inp.kind === 'text') return txtOf(val) !== '' && accepted.some((a) => txtOf(a) === txtOf(val));
      const x = numOf(val);
      if (x == null) return false;
      return accepted.some((a) => { const y = numOf(a); return y != null && Math.abs(x - y) <= Math.max(inp.abs || 1e-12, (inp.rel || 1e-9) * Math.abs(y)); });
    };
    const markLocal = (q, vals) => {
      const out = {}; let ok = true;
      (q.parts || []).forEach((pt) => (pt.inputs || []).forEach((inp) => {
        const good = markInput(inp, vals[inp.id]);
        out[inp.id] = good ? { ok: true } : { ok: false, trap: inp.trap || '' };
        if (!good) ok = false;
      }));
      return { ok, parts: out };
    };
    const partsForm = (q, st, r, finished) => {
      const shown = (finished && r.vals) || st.vals || {};
      const fields = {};
      const root = h('div', { class: 'fillform' });
      (q.parts || []).forEach((pt) => {
        const box = h('div', { class: 'fillpart' }, h('div', { class: 'fillhead' }, pt.id ? h('span', { class: 'fillletter' }, pt.id) : null, h('span', { html: MC.fmt(pt.text || '') })));
        const grid = h('div', { class: 'fillgrid' + (pt.cols ? ' cols' : '') });
        if (pt.cols) grid.style.setProperty('--cols', pt.cols);
        (pt.inputs || []).forEach((inp) => {
          let el;
          if (inp.kind === 'write') el = h('textarea', { class: 'ans write', rows: 3, maxlength: 500, placeholder: inp.placeholder || 'write your idea here…' });
          else if (inp.kind === 'choice') el = h('select', { class: 'ans' }, h('option', { value: '' }, '—'), (inp.options || []).map((o) => h('option', { value: o }, o)));
          else el = h('input', { type: 'text', class: 'ans', inputmode: inp.kind === 'num' ? 'decimal' : 'text', autocomplete: 'off', placeholder: inp.placeholder || '' });
          el.value = shown[inp.id] || '';
          if (finished) el.disabled = true;
          const fb = finished && r.sub && r.fb ? { ok: !!r.fb[inp.id] } : st.fb && st.fb[inp.id];
          const mark = h('span', { class: 'fillmark' }, finished ? (r.sub && r.fb ? (r.fb[inp.id] ? '✅' : '❌') : r.done ? '✅' : '') : fb ? (fb.ok ? '✅' : '❌') : '');
          if (finished && !r.done && !data.locked && inp.kind !== 'write') mark.append(h('span', { class: 'fillkey' }, ' ' + [].concat(inp.answer)[0]));
          fields[inp.id] = el;
          grid.append(h('label', { class: 'fillrow' + (fb && (!finished || r.sub) ? (fb.ok ? ' ok' : ' bad') : '') + (inp.kind === 'write' ? ' wide' : '') },
            inp.label ? h('span', { class: 'filllab' }, inp.label) : null, inp.before ? h('span', {}, inp.before) : null, el, inp.after ? h('span', {}, inp.after) : null, mark));
        });
        box.append(grid); root.append(box);
      });
      return { el: root, values: () => { const o = {}; Object.keys(fields).forEach((k) => { o[k] = String(fields[k].value || '').trim(); }); return o; } };
    };

    const rec = (q) => MC.store.get(week, page, q.id) || {};
    /* ---- held-back homework ("data.locked"): picks are only RECORDED while the child works; one Submit marks them all on
       the server (/api/homework/grade) and shows which are right. The key and the solutions wait for the reveal day. */
    const subm = () => (data.locked ? MC.store.get(week, page, 'meta.submitted') : null);
    const isDraft = () => !!data.locked && !subm();
    const draftOf = (q) => rec(q).draft || {};
    const answered = (q) => { const d = draftOf(q); return q.parts ? Object.values(d.vals || {}).some((v) => String(v).trim()) : d.pick != null; };
    const saveDraft = (q, d) => { MC.store.set(week, page, q.id, { draft: d }); paintNav(); paintSub(); paintGoal(); };
    // wrong tries are saved too (wrong: [choice,…], attempts, hints): a reload keeps them, and the parent report can show them
    const S = (q) => (sess[q.id] = sess[q.id] || { picked: null, wrong: (rec(q).wrong || []).slice(), hints: rec(q).hints || 0, start: Date.now() - (rec(q).time || 0) * 1000 });
    const saveTry = (q) => { const s = S(q); MC.store.set(week, page, q.id, { ...rec(q), attempts: s.wrong.length, hints: s.hints, wrong: s.wrong.slice(-20), time: Math.floor((Date.now() - s.start) / 1000) }); };

    function paintTabs() {
      tabs.replaceChildren(...groups.map((g, i) => {
        const list = inGroup(g);
        const done = list.filter((q) => rec(q).done).length;
        return h('button', { class: 'skilltab' + (i === gi ? ' on' : ''), style: { '--c': g.color || 'var(--navy)' }, onclick: () => { gi = i; qi = firstOpen(g); show(); } },
          g.emoji ? h('span', {}, g.emoji) : null, h('span', {}, g.label), h('small', {}, `${done}/${list.length}`));
      }));
      if (groups.length === 1) tabs.style.display = 'none';
    }
    const firstOpen = (g) => { const i = inGroup(g).findIndex((q) => !rec(q).done); return i < 0 ? 0 : i; };

    function paintNav() {
      const list = inGroup(groups[gi]);
      qnav.replaceChildren(...list.map((q, i) => {
        const r = rec(q);
        return h('button', { class: `qpill d-${diffClass(q.difficulty)}` + (i === qi ? ' on' : '') + (r.done ? ' solved' : r.sub ? ' missed' : r.revealed ? ' peeked' : isDraft() && answered(q) ? ' answered' : ''), title: `${q.source || ''} — ${DIFF[q.difficulty] || ''}`, onclick: () => { qi = i; show(); } }, r.done ? '✓' : r.sub ? '✗' : String(i + 1));
      }));
    }

    function paintGoal() {
      if (!goalBar) return;
      const draft = isDraft();
      const done = draft ? qs.filter(answered).length : qs.filter((q) => rec(q).done).length, goal = Math.min(data.goal, qs.length), reached = done >= goal;
      if (draft) {
        MC.fill(goalBar, h('b', {}, reached ? `🎯 ${done} answered — that is the goal!` : `🎯 Homework goal: answer at least ${goal} of ${qs.length}`),
          h('div', { class: 'meter' }, h('i', { style: { width: Math.min(100, Math.round((done / goal) * 100)) + '%' } })),
          h('span', { class: 'muted' }, `${done} / ${goal} answered — press “Submit homework” when you are done.`));
        goalBar.classList.toggle('reached', reached);
        return;
      }
      MC.fill(goalBar, h('b', {}, reached ? `🎯 Goal reached — ${done} of ${qs.length} solved!` : `🎯 Homework goal: solve at least ${goal} of ${qs.length}`),
        h('div', { class: 'meter' }, h('i', { style: { width: Math.min(100, Math.round((done / goal) * 100)) + '%' } })),
        h('span', { class: 'muted' }, reached ? (done < qs.length ? 'Any more are bonus stars ⭐' : 'Every question solved — amazing!') : `${done} / ${goal} so far — you can skip the ones you like least.`));
      goalBar.classList.toggle('reached', reached);
      if (reached && !MC.store.get(week, page, 'meta.goal')) {
        MC.store.set(week, page, 'meta.goal', { seen: 1 });
        setTimeout(() => { MC.confetti(120); MC.badge('🎯', 'Homework goal reached!', `You solved ${goal} questions — that is the target. Every extra one is a bonus.`); }, 700);
      }
    }
    function paintSub() {
      if (!subBar) return;
      const sb = subm();
      if (sb) {
        MC.fill(subBar, h('b', {}, `📬 Submitted — ${sb.score} of ${sb.total} right`),
          h('span', { class: 'muted' }, `The right answers and the worked solutions unlock ${data.locked.label}.`),
          view === 'q' ? h('button', { class: 'btn ghost small', onclick: () => { view = 'report'; show(); window.scrollTo({ top: 0 }); } }, '📋 Final report') : null);
        subBar.className = 'subbar done'; return;
      }
      const n = qs.filter(answered).length;
      const btn = h('button', { class: 'btn go', onclick: submit }, '📮 Submit homework');
      MC.fill(subBar, h('span', {}, h('b', {}, `${n} of ${qs.length} answered`), h('span', { class: 'muted' }, ' · saved as you go — nothing is marked until you submit.')), btn);
      subBar.className = 'subbar';
    }
    function submit() {
      const blanks = qs.filter((q) => !q.optional && !answered(q)).length;
      if (blanks && !confirm(`${blanks} question${blanks > 1 ? 's have' : ' has'} no answer yet. Submit anyway? You can’t change your answers after this.`)) return;
      if (!blanks && !confirm('Submit your homework? You can’t change your answers after this.')) return;
      const answers = {};
      qs.forEach((q) => { const d = draftOf(q); answers[q.id] = q.parts ? { values: d.vals || {} } : d.pick != null ? { pick: d.pick } : {}; });
      fetch(`${BASE}/api/homework/grade`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ week, page, answers }) })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((res) => {
          qs.forEach((q) => {
            const d = draftOf(q), r = res.results[q.id] || { ok: false };
            const item = { sub: 1, ...(q.parts ? { vals: d.vals || {} } : { pick: d.pick == null ? null : d.pick }) };
            if (q.parts) {
              item.fb = {}; Object.keys(r.parts || {}).forEach((k) => { item.fb[k] = !!r.parts[k].ok; });
              const t = Object.values(r.parts || {}).map((x) => x.trap).filter(Boolean).join(' ');
              if (!r.ok && t) item.trap = t;
            } else if (!r.ok && r.trap) item.trap = r.trap;
            if (!answered(q)) item.blank = 1;
            MC.store.set(week, page, q.id, r.ok ? { ...item, done: 1 } : { ...item, revealed: 1 });
          });
          MC.store.set(week, page, 'meta.submitted', { score: res.score, total: res.total, at: Date.now() });
          MC.store.addXP(res.score * 10);
          MC.confetti(60 + res.score * 12);
          MC.badge('📬', 'Homework submitted!', `${res.score} of ${res.total} right. Look at the questions marked ✗ — the answers and solutions open on ${data.locked.label}.`);
          qi = 0; view = 'report'; show(); window.scrollTo({ top: 0 });
        })
        .catch(() => MC.toast('📡 Could not reach the server — your answers are saved, try Submit again'));
    }
    /* ---- the final report: every question on one page, right ones ticked, wrong entries crossed out, no key */
    function paintReport() {
      const sb = subm(), esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      const plain = (t) => esc(String(t).replace(/<[^>]*>/g, ''));
      const given = (q, r) => {
        if (q.parts) {
          const out = [];
          (q.parts || []).forEach((pt) => (pt.inputs || []).forEach((inp) => {
            const v = ((r.vals || {})[inp.id] || '').trim();
            const ok = r.fb ? !!r.fb[inp.id] : !!r.done;
            const lab = [pt.id && pt.id.length === 1 ? pt.id + ')' : '', inp.label || inp.before || ''].filter(Boolean).join(' ');
            const shown = !v ? '<em>(blank)</em>' : inp.kind === 'write' ? '<em>(written note)</em>' : `<b>${esc(v)}</b>`;
            out.push(`<span class="rp-box ${ok ? 'ok' : 'bad'}">${lab ? `<small>${plain(lab)}</small> ` : ''}${shown} ${ok ? '✅' : '❌'}</span>`);
          }));
          return out.join('');
        }
        if (r.pick == null) return '<span class="rp-box bad"><em>(blank)</em> ❌</span>';
        return `<span class="rp-box ${r.done ? 'ok' : 'bad'}"><small>${'ABCDE'[r.pick]})</small> <b>${typeof q.choices[r.pick] === 'string' ? plain(q.choices[r.pick]) : 'picture'}</b> ${r.done ? '✅' : '❌'}</span>`;
      };
      const need = Math.min(data.goal || qs.length, qs.length), solved = qs.filter((q) => rec(q).done && !q.optional).length;
      const kids = [h('h2', {}, '📋 Final report'),
        h('div', { class: 'rp-score' }, h('b', {}, `${sb.score} / ${sb.total}`), h('span', {}, ' questions right'),
          data.goal ? h('span', { class: 'muted' }, ` · goal ${need} questions`) : null),
        h('p', { class: 'muted' }, `Right answers are ticked ✅; a wrong answer is crossed out ❌. The correct answers and the worked solutions unlock ${data.locked.label} — until then, have another look at the ❌ ones.`)];
      groups.forEach((g) => {
        const list = inGroup(g); if (!list.length) return;
        const rows = list.map((q) => {
          const r = rec(q), ok = !!r.done, n = qs.indexOf(q) + 1;
          return h('button', { class: 'rp-row ' + (ok ? 'ok' : 'bad'), type: 'button', onclick: () => { view = 'q'; gi = groups.indexOf(g); qi = list.indexOf(q); show(); window.scrollTo({ top: 0 }); } },
            h('span', { class: 'rp-n' }, ok ? '✓' : '✗'),
            h('span', { class: 'rp-main' }, h('b', {}, `${n}. ${q.title || q.skillLabel || q.id}${q.optional ? ' (optional)' : ''}`), h('span', { class: 'rp-given', html: given(q, r) })));
        });
        kids.push(h('h3', { class: 'rp-group', style: { '--c': g.color || 'var(--navy)' } }, `${g.emoji || ''} ${g.label}`), h('div', { class: 'rp-list' }, rows));
      });
      MC.fill(reportEl, kids);
    }
    function show() {
      const rep = !!subm() && view === 'report';
      if (!subm()) view = 'q';
      paintTabs(); paintNav(); paintGoal(); paintSub();
      if (reportEl) reportEl.style.display = rep ? '' : 'none';
      if (rep) { tabs.style.display = 'none'; qnav.style.display = 'none'; card.style.display = 'none'; clearInterval(timer); paintReport(); history.replaceState(null, '', location.pathname); return; }
      qnav.style.display = ''; card.style.display = '';
      renderCard();
      const q = inGroup(groups[gi])[qi];
      if (q) history.replaceState(null, '', '#' + q.id);
    }

    function stars(q) {
      const s = S(q);
      return Math.max(1, 3 - (s.hints > 0 ? 1 : 0) - (s.wrong.length > 0 ? 1 : 0));
    }

    function renderCard() {
      clearInterval(timer);
      const q = inGroup(groups[gi])[qi];
      card.replaceChildren();
      if (!q) { card.append(h('p', {}, 'Nothing here yet.')); return; }
      const g = groups[gi], r = rec(q), s = S(q);
      const finished = !!(r.done || r.revealed);
      const hold = isDraft() && !finished;
      if (hold && !s.restored) { s.restored = 1; const d = draftOf(q); if (d.pick != null) s.picked = d.pick; if (d.vals) s.vals = d.vals; }
      card.style.borderTop = `6px solid ${g.color || 'var(--navy)'}`;

      // head
      const timerEl = h('span', { class: 'timer', title: 'Contest pace: about 2 minutes a question' }, '');
      card.append(h('div', { class: 'qhead' },
        h('span', { class: 'src' }, q.source || ''), h('span', { class: `tag ${diffClass(q.difficulty)}` }, DIFF[q.difficulty] || ''),
        q.skillLabel ? h('span', { class: 'tag' }, q.skillLabel) : null, timerEl));
      if (q.title) card.append(h('h3', { class: 'qtitle' }, q.title));
      card.append(h('div', { class: 'qtext', html: MC.fmt(q.text) }));
      if (q.figure) {
        const f = h('div', { class: 'figure' });
        if (typeof q.figure === 'string') f.innerHTML = q.figure;
        else if (MC.widgets[q.figure.type]) MC.widgets[q.figure.type](f, q.figure, { q });
        card.append(f);
      }

      // choices (or, for a question with typed boxes, the form)
      const optBox = h('div', { class: 'choices' });
      const fillForm = q.parts ? partsForm(q, s, r, finished) : null;
      const checkBtn = h('button', { class: 'btn go', disabled: true }, fillForm ? 'Check my answers' : 'Check my answer');
      (fillForm ? [] : q.choices).forEach((c, i) => {
        const struck = s.wrong.includes(i);
        const b = h('button', {
          class: 'opt' + (struck || (finished && r.sub && !r.done && i === r.pick) ? ' wrong' : '') + (finished && (data.locked ? r.done && i === r.pick : i === q.answer) ? ' right' : '') + (s.picked === i ? ' picked' : '') + (finished && r.sub && i === r.pick ? ' picked' : ''),
          disabled: finished || struck, html: `<span class="letter">${'ABCDE'[i]}</span><span>${MC.choice(c)}</span>`,
        });
        b.onclick = () => { s.picked = i; $$('.opt', optBox).forEach((o, j) => o.classList.toggle('picked', j === i)); checkBtn.disabled = false; if (hold) saveDraft(q, { pick: i }); };
        if (hold && s.picked === i) b.classList.add('picked');
        optBox.append(b);
      });
      card.append(fillForm ? fillForm.el : optBox);
      if (hold && fillForm) { const keep = () => saveDraft(q, { vals: fillForm.values() }); fillForm.el.addEventListener('input', keep); fillForm.el.addEventListener('change', keep); }
      if (!finished) checkBtn.disabled = fillForm ? false : s.picked == null;

      // hints
      const hintBox = h('div', { class: 'hints' });
      const hints = q.hints || [];
      const hintBtn = h('button', { class: 'btn ghost' }, '');
      const paintHints = () => {
        hintBox.replaceChildren(...hints.slice(0, s.hints).map((t, i) => h('div', { class: 'hint', html: `<b>Hint ${i + 1}:</b> ${MC.fmt(t)}` })));
        hintBtn.textContent = `💡 Need a hint? (${hints.length - s.hints} left)`;
        hintBtn.style.display = s.hints >= hints.length || finished ? 'none' : '';
      };
      hintBtn.onclick = () => { s.hints++; paintHints(); };
      paintHints();

      const verdict = h('div');
      if (!finished) {
        card.append(h('div', { class: 'tip' }, fillForm ? '✏️ Do it on paper first — then type your answers.' : '✏️ Do it on paper first — then pick your answer.'));
        const row = h('div', { class: 'row' }, hold ? null : checkBtn, hints.length ? hintBtn : null);
        card.append(row, hintBox, verdict);
        if (hold) card.append(h('div', { class: 'tip saved' }, '💾 Your answer is saved as you go. You will see what is right when you press “Submit homework”.'));
        const tick = () => { timerEl.textContent = '⏱ ' + fmtTime(Math.floor((Date.now() - s.start) / 1000)); };
        tick(); timer = setInterval(tick, 1000);
        const giveUp = h('button', { class: 'btn ghost small' }, '👀 Show me the solution');
        giveUp.onclick = () => {
          MC.store.set(week, page, q.id, { revealed: 1, attempts: s.wrong.length, hints: s.hints, wrong: s.wrong.slice(-20) });
          show();
        };
        const reveal = () => { if (!data.locked && s.wrong.length >= 2 && !$('.giveup', row)) { giveUp.classList.add('giveup'); row.append(giveUp); } };
        reveal();

        const right = (pick) => {
          const st = stars(q), first = !rec(q).done;
          MC.store.set(week, page, q.id, { done: 1, stars: st, attempts: s.wrong.length + 1, hints: s.hints, time: Math.floor((Date.now() - s.start) / 1000), pick, ...(s.wrong.length ? { wrong: s.wrong.slice(-20) } : {}), ...(fillForm ? { vals: s.vals } : {}) });
          if (first) MC.store.addXP(st * 10);
          MC.confetti(40 + st * 30);
          show();
        };
        const wrong = (pick, trap) => {
          s.wrong.push(pick); s.picked = null; saveTry(q);
          renderCard();
          const v = $('.verdict-slot', card);
          const msg = trap || 'Not quite. Re-read the question: what exactly is it asking for? Try a hint, or work it again on paper.';
          v.className = 'verdict bad shake'; v.innerHTML = `<b>${'ABCDE'[pick]} isn’t it.</b> ${MC.fmt(msg)}`;
        };
        const checkParts = () => {
          const vals = fillForm.values();
          s.vals = vals;
          const after = (res) => {
            s.fb = res.parts;
            if (res.ok) return right(null);
            s.wrong.push('x'); saveTry(q); renderCard();
            const bad = Object.keys(res.parts).filter((k) => !res.parts[k].ok), total = Object.keys(res.parts).length;
            const hints = bad.map((k) => res.parts[k].trap).filter(Boolean);
            const v = $('.verdict-slot', card);
            v.className = 'verdict bad shake';
            v.innerHTML = `<b>${total - bad.length} of ${total} boxes are right.</b> Check the ones marked ❌ and try again.` + hints.map((t) => `<div>${MC.fmt(t)}</div>`).join('');
          };
          if (!data.locked) return after(markLocal(q, vals));
          checkBtn.disabled = true;
          fetch(`${BASE}/api/check`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({ week, page, q: q.id, values: vals }) })
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
            .then(after)
            .catch(() => { checkBtn.disabled = false; MC.toast('📡 Could not reach the server to check — try again'); });
        };
        checkBtn.onclick = () => {
          if (fillForm) return checkParts();
          if (s.picked == null) return;
          const pick = s.picked;
          if (!data.locked) return pick === q.answer ? right(pick) : wrong(pick, q.traps && q.traps[pick]);
          // answers are held back until the reveal date: the server marks the pick instead of the page knowing the key
          checkBtn.disabled = true;
          fetch(`${BASE}/api/check`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({ week, page, q: q.id, pick }) })
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
            .then((res) => (res.ok ? right(pick) : wrong(pick, res.trap)))
            .catch(() => { checkBtn.disabled = false; MC.toast('📡 Could not reach the server to check — try again'); });
        };
        verdict.className = 'verdict-slot';
      } else {
        const stat = r.sub ? (r.done
          ? h('div', { class: 'verdict good' }, '✅ Correct!')
          : h('div', { class: 'verdict bad' }, r.blank ? 'No answer was given for this one.' : fillForm ? 'Some boxes are not right yet (marked ❌).' : `${'ABCDE'[r.pick]} is not the answer.`, r.trap ? h('div', { html: MC.fmt(r.trap) }) : null,
            data.locked ? h('div', { class: 'muted' }, `The right answer and the solution unlock ${data.locked.label}.`) : null))
          : r.done
          ? h('div', { class: 'verdict good' }, h('div', { class: 'stars' }, '⭐'.repeat(r.stars || 1) + '☆'.repeat(3 - (r.stars || 1))),
            `Correct! ${r.attempts > 1 ? `You got it on try ${r.attempts}.` : 'First try!'}${r.hints ? ` (${r.hints} hint${r.hints > 1 ? 's' : ''})` : ''}${r.time ? ` · ⏱ ${fmtTime(r.time)}` : ''}`)
          : h('div', { class: 'verdict bad' }, `${fillForm ? 'The answers are shown in the boxes above' : `The answer is ${'ABCDE'[q.answer]}`}. Read the solution, then press “Try again” later to earn the stars yourself.`);
        card.append(stat);
        if (data.locked) {
          card.append(h('div', { class: 'solution locked' }, h('h3', {}, '🔒 Solution unlocks ' + data.locked.label),
            h('p', { class: 'muted' }, 'Your teacher is keeping the worked solutions back until then — so everyone gets to figure it out themselves first. Come back and read them on ' + data.locked.label + '!')));
        } else {
        const sol = h('div', { class: 'solution' }, h('h3', {}, 'How to crack it'),
          h('ol', {}, (q.solution || []).map((t) => h('li', { html: MC.fmt(t) }))));
        if (q.idea) sol.append(h('div', { class: 'keyidea', html: '🔑 ' + MC.fmt(q.idea) }));
        if (q.explorer && MC.widgets[q.explorer.type]) {
          const ex = h('div', { class: 'lab', style: { marginTop: '14px' } }, h('div', { class: 'lab-title' }, '🔬 Play with it'));
          MC.widgets[q.explorer.type](ex, q.explorer, { q });
          sol.append(ex);
        }
        card.append(sol);
        }
      }

      // footer
      const list = inGroup(groups[gi]);
      const foot = h('div', { class: 'qfoot' });
      if (hold || (finished && data.locked && r.sub)) {
        const more = qi < list.length - 1;
        if (qi > 0) foot.append(h('button', { class: 'btn ghost', onclick: () => { qi--; show(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, '← Back'));
        if (more) foot.append(h('button', { class: 'btn go', onclick: () => { qi++; show(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, 'Next question →'));
        else if (hold) foot.append(h('button', { class: 'btn go', onclick: submit }, '📮 Submit homework'));
        const ng = groups.findIndex((x, i) => i > gi);
        if (!more && ng >= 0) foot.append(h('button', { class: 'btn go', onclick: () => { gi = ng; qi = 0; show(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, `On to ${groups[ng].label} →`));
      } else if (finished) {
        foot.append(h('button', { class: 'btn ghost', onclick: () => { MC.store.del(week, page, q.id); delete sess[q.id]; show(); } }, '↺ Try again'));
        const nextI = list.findIndex((x, i) => i > qi && !rec(x).done);
        const nextG = groups.findIndex((x, i) => i > gi && inGroup(x).some((y) => !rec(y).done));
        if (nextI >= 0) foot.append(h('button', { class: 'btn go', onclick: () => { qi = nextI; show(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, 'Next question →'));
        else if (nextG >= 0) foot.append(h('button', { class: 'btn go', onclick: () => { gi = nextG; qi = firstOpen(groups[gi]); show(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, `On to ${groups[nextG].label} →`));
        else if (qs.every((x) => rec(x).done || x.optional)) foot.append(h('span', { class: 'win' }, '🏆 Everything done here — amazing work!'));
      }
      card.append(foot);
    }

    if (subm() && !hit) view = 'report';     // coming back after Submit: the report first (a #question link still opens that question)
    show();
  };

  /* ------------------------------------------------------------------- boot */
  function reveal() {
    if (!('IntersectionObserver' in window)) return;
    const items = $$('.rv');
    if (!items.length) return;
    document.documentElement.classList.add('reveal-ready');
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => io.observe(el));
  }
  function boot() {
    renderNav();
    paintMeters();
    reveal();
    // one gentle reminder per visit, so a child does not play a whole week signed out by accident
    try {
      if (SESSION.enabled && !USER && !SESSION.dbDown && document.body.dataset.page !== 'login' && !sessionStorage.getItem('mc.nudged')) {
        sessionStorage.setItem('mc.nudged', '1'); setTimeout(() => MC.toast('🔑 Tap “Sign in” so your stars follow you everywhere'), 900);
      }
    } catch (e) { /* storage blocked: skip the reminder */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
