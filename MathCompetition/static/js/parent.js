/* Parent view: every child's points, then one child's full report: papers and exams question by question, topics, days, weekly work. */
(function () {
  'use strict';
  const h = (tag, attrs, ...kids) => MC.h(tag, attrs, ...kids.flat(Infinity));
  const BASE = MC.base || '';
  const root = document.getElementById('parent-root');
  const get = async (url) => { const r = await fetch(BASE + url, { credentials: 'same-origin' }); if (!r.ok) throw Object.assign(new Error(r.status), { status: r.status }); return r.json(); };
  const ago = (iso) => {
    if (!iso) return 'never';
    const m = Math.round((Date.now() - new Date(iso)) / 60000);
    return m < 2 ? 'just now' : m < 90 ? `${m} min ago` : m < 2880 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
  };
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = String(html || ''); return d.textContent.replace(/\s+/g, ' ').trim(); };

  async function units() {
    const [a, b] = await Promise.all([get('/api/weeks'), get('/api/study')]);
    const m = {};
    for (const u of [...a, ...b]) m[u.id] = u;
    return m;
  }

  function showLogin(text) {
    MC.fill(root, h('div', { class: 'account-card' }, h('p', {}, text), h('a', { class: 'btn', href: `${BASE}/login?next=${encodeURIComponent(location.pathname)}` }, 'Sign in as a parent')));
  }

  async function overview() {
    let data;
    try { data = await get('/api/parent/overview'); } catch (e) {
      return showLogin(e.status === 403 ? 'This page is for parent profiles.' : e.status === 404 ? 'Accounts are not set up on this server yet.' : 'Please sign in as a parent to see how everyone is doing.');
    }
    if (!data.children.length) return MC.fill(root, h('p', { class: 'muted' }, 'No child profiles yet. Create one with: python3 userctl.py create-user <name> --role child'));
    MC.fill(root, h('div', { class: 'kid-grid' }, data.children.map((c) =>
      h('button', { class: 'kid-card', type: 'button', onclick: () => detail(c) },
        h('div', { class: 'kid-name' }, `🙂 ${c.name}`),
        h('div', { class: 'kid-stats' }, h('span', {}, h('b', {}, c.xp), ' XP'), h('span', {}, h('b', {}, c.done), ' done'), h('span', {}, h('b', {}, c.stars), ' ⭐')),
        h('div', { class: 'muted small' }, `Last active: ${ago(c.last)}`)))));
  }

  /* ------------------------------------------------------------ one child's report */
  const mins = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : s >= 60 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`);
  const day = (t) => new Date(t).toLocaleDateString('en-CA', { weekday: 'short', day: 'numeric', month: 'short' });
  const cut = (t, n) => (t.length > n ? t.slice(0, n).trimEnd() + '…' : t);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : w.endsWith('ch') ? 'es' : w === 'try' ? '' : 's'}`.replace(/^(\d+) try$/, (m, k) => (k === '1' ? m : `${k} tries`));
  const words = (t) => plain(MC.fmt(String(t).replace(/\[\[([^\]/]+)\/([^\]]+)\]\]/g, '$1/$2')));     // [[3/8]] as 3/8, not 38
  const LETTER = 'ABCDE';
  const filled = (o) => Object.values(o || {}).some((v) => String(v).trim());
  const isMeta = (it) => it.item.startsWith('meta.') || it.item.startsWith('past.') || it.page === 'lesson-meta';
  const unitUrl = (u) => `${BASE}/${u.track === 'study' ? 'study' : 'week'}/${u.id}/`;
  const choiceText = (q, i) => (i == null || !q.choices || q.choices[i] == null ? '' : `${LETTER[i]}) ${typeof q.choices[i] === 'string' ? cut(words(q.choices[i]), 60) : 'picture'}`);
  const qName = (q, n) => `${n}. ${cut(q.title || words(q.text), 80)}`;

  /** What happened on one quiz question → {k: right|wrong|blank|seen|trying|draft|none, icon, note, look} (look = worth going over together) */
  function status(r) {
    if (!r) return { k: 'none', icon: '·', note: 'not started' };
    const extra = [r.hints ? plural(r.hints, 'hint') : '', r.time ? mins(r.time) : ''].filter(Boolean);
    if (r.sub) return r.done ? { k: 'right', icon: '✅', note: 'right' } : r.blank ? { k: 'blank', icon: '⬜', note: 'left blank', look: 1 } : { k: 'wrong', icon: '❌', note: 'wrong', look: 1 };
    if (r.done) return { k: 'right', icon: '✅', first: (r.attempts || 1) <= 1 && !r.hints, note: [(r.attempts || 1) <= 1 ? 'first try' : plural(r.attempts, 'try'), ...extra].join(' · '), look: (r.attempts || 0) >= 3 || (r.hints || 0) >= 2 };
    if (r.revealed) return { k: 'seen', icon: '👀', note: [r.attempts ? `looked at the solution after ${plural(r.attempts, 'try')}` : 'looked at the solution', ...extra].join(' · '), look: 1 };
    if (r.attempts) return { k: 'trying', icon: '🔁', note: [`${plural(r.attempts, 'try')}, not solved yet`, ...extra].join(' · '), look: 1 };
    if (r.draft && (r.draft.pick != null || filled(r.draft.vals))) return { k: 'draft', icon: '✏️', note: 'answered, not submitted yet' };
    return { k: 'none', icon: '·', note: 'not started' };
  }

  /** The child's own answer(s) to a quiz question, then the right one when they differ. */
  function answers(q, r) {
    const d = r.draft || {}, out = [];
    if (q.parts) {
      const vals = r.vals || d.vals || {};
      q.parts.forEach((pt) => pt.inputs.forEach((inp) => {
        const v = String(vals[inp.id] || '').trim(), bad = r.fb && !r.fb[inp.id];
        if (!v && !bad) return;
        const key = [].concat(inp.answer == null ? [] : inp.answer)[0];
        out.push([[pt.id, words(inp.label || inp.before || '')].filter(Boolean).join(' ').replace(/[\s:]+$/, '') || 'Answer', v || '(blank)', bad ? 'bad' : r.done || r.fb ? 'good' : '', bad && key != null && inp.kind !== 'write' ? String(key) : '']);
      }));
    } else {
      const pick = r.pick != null ? r.pick : d.pick;
      const wrong = (r.wrong || []).filter((i) => typeof i === 'number');
      if (wrong.length) out.push(['Tried first', wrong.map((i) => choiceText(q, i)).join('  →  '), 'bad', '']);
      if (pick != null) out.push(['Answer', choiceText(q, pick), r.done ? 'good' : r.sub ? 'bad' : '', '']);
      if (!r.done && !r.draft) out.push(['Right answer', choiceText(q, q.answer), 'good', '']);
    }
    return out.map(([lab, v, cls, key]) => h('div', { class: 'rp-ans' }, h('span', { class: 'muted' }, `${lab}: `), h('b', { class: cls }, v), key ? h('span', { class: 'muted' }, ` → ${key}`) : null));
  }

  const row = (icon, title, note, href, kids) => h('div', { class: 'q-row' }, h('span', { class: 'q-icon' }, icon),
    h('div', { class: 'q-main' }, href ? h('a', { href }, title) : h('b', {}, title), kids || null), h('span', { class: 'q-note muted' }, note));
  const fold = (head, kids, open) => h('details', { class: 'rep-fold', open: !!open }, h('summary', {}, head), h('div', { class: 'rep-body' }, kids));
  const tile = (big, label, sub) => h('div', { class: 'rep-tile' }, h('b', {}, big), h('span', {}, label), sub ? h('small', { class: 'muted' }, sub) : null);
  const bar = (pct) => h('div', { class: 'meter' }, h('i', { style: { width: `${Math.max(0, Math.min(100, Math.round(pct)))}%` } }));

  async function detail(c) {
    MC.fill(root, h('p', { class: 'muted' }, 'Loading…'));
    let d, U;
    try { [d, U] = await Promise.all([get(`/api/parent/child/${c.id}`), units()]); } catch (e) { return MC.fill(root, h('p', {}, 'Could not load.')); }
    const items = d.items.filter((it) => !isMeta(it));
    const by = {}, rec = {};                                  // unit -> page -> [items];  "unit|page|item" -> item (meta included)
    for (const it of d.items) rec[`${it.unit}|${it.page}|${it.item}`] = it;
    for (const it of items) ((by[it.unit] = by[it.unit] || {})[it.page] = by[it.unit][it.page] || []).push(it);
    const pageOf = (unit, page) => U[unit] && U[unit].pages.find((p) => p.slug === page);

    // the questions of every page the child has touched
    const bank = {};
    await Promise.all(Object.keys(by).flatMap((unit) => Object.keys(by[unit]).map(async (page) => {
      const pg = pageOf(unit, page);
      if (!pg || !['quiz', 'exam', 'aqjm'].includes(pg.type)) return;
      try { bank[`${unit}|${page}`] = await get(`${unitUrl(U[unit]).slice(BASE.length)}${pg.file}`); } catch (e) { /* that page is shown without question details */ }
    })));

    const look = [];                                          // questions worth going over together
    const papers = [];                                        // {at, el}: AQJM papers and mock exams

    /* ---- AQJM papers: the server marks the saved answers again, so the report has every problem */
    async function aqjmPaper(it) {
      const [sid, cid] = it.item.split('.'), data = bank[`${it.unit}|${it.page}`], u = U[it.unit];
      const s = data && data.samples.find((x) => x.id === sid), cat = data && data.categories.find((x) => x.id === cid);
      if (!s || !cat) return;
      const r = it.data, core = cat.core || cat.upto, probs = s.problems.filter((p) => p.n <= cat.upto);
      const mine = (p) => { const a = (r.answers || {})[p.n] || {}; return p.grid ? (filled(a) ? `${plural(Object.keys(a).length, 'cell')} filled in` : '') : p.fields.map((f) => (a[f.id] ? `${f.label || f.before || ''} ${a[f.id]} ${f.after || ''}`.trim() : '')).filter(Boolean).join(' · '); };
      const name = (p) => `${p.n}. ${(p.en && p.en.title) || p.title}`;
      const how = r.mode === 'exam' ? `exam · ${mins(r.secs || 0)} of ${cat.minutes} min` : `practice${r.overtime ? ' (went past the exam time)' : ''}`;
      const past = ((rec[`${it.unit}|${it.page}|past.${it.item}`] || {}).data || {}).runs || [];
      const earlier = past.length ? h('p', { class: 'muted small' }, `Earlier tries, all ${probs.length} problems counted: ${past.map((x) => `${x.score} of ${x.total}${x.at ? ` (${day(x.at)})` : ''}`).join(', ')}`) : null;
      const at = r.at || it.at, title = `AQJM ${s.year}`;
      if (!r.done) {
        const n = probs.filter((p) => mine(p)).length;
        papers.push({ at, el: fold([h('b', {}, title), h('span', { class: 'pill soft' }, 'in progress'), h('span', { class: 'muted' }, `${n} of ${probs.length} answered · ${how} · ${day(at)}`)],
          [earlier, h('p', { class: 'muted small' }, 'Not submitted yet, so nothing is marked.'), probs.map((p) => row(mine(p) ? '✏️' : '·', name(p), mine(p) ? 'answered' : 'blank', null, mine(p) ? h('div', { class: 'rp-ans' }, h('span', { class: 'muted' }, 'Answer: '), h('b', {}, mine(p))) : null))]) });
        return;
      }
      let g = null;
      try {
        const res = await fetch(`${BASE}/api/aqjm/grade`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ week: it.unit, page: it.page, sample: sid, category: cid, answers: r.answers || {} }) });
        if (res.ok) g = await res.json();
      } catch (e) { /* the mark alone is shown */ }
      const res = {}; if (g) g.results.forEach((x) => { res[x.n] = x; });
      const coreOk = g ? g.results.filter((x) => x.ok && x.n <= core).length : null;
      const url = (n) => (s.explain ? `${unitUrl(u)}${s.explain}?lang=en#p${n}` : null);
      const line = (p) => {
        const x = res[p.n], a = mine(p);
        if (!x.ok && p.n <= core) look.push({ at, src: title, el: name(p), note: x.answered ? 'wrong' : 'left blank', href: url(p.n) });
        return row(x.ok ? '✅' : x.answered ? '❌' : '⬜', name(p), x.ok ? 'right' : x.answered ? 'wrong' : 'left blank', url(p.n),
          [a ? h('div', { class: 'rp-ans' }, h('span', { class: 'muted' }, 'Answer: '), h('b', { class: x.ok ? 'good' : 'bad' }, a)) : null, x.ok ? null : h('div', { class: 'rp-ans' }, h('span', { class: 'muted' }, 'Right answer: '), h('b', { class: 'good' }, x.show))]);
      };
      const lines = g ? probs.map((p) => [p.n, line(p)]) : [];
      const bonus = lines.filter(([n]) => n > core).map(([, el]) => el);
      papers.push({ at, el: fold([h('b', {}, title), h('span', { class: 'pill' }, g ? `${coreOk} / ${core}` : `${r.score} / ${r.total}`),
        h('span', { class: 'muted' }, `${g && bonus.length ? `Grade 6–7 part · bonus ${g.score - coreOk} / ${bonus.length} · ` : ''}${how} · ${day(at)}`)],
        g ? [earlier, bonus.length ? h('h4', {}, `Problems 1–${core} (Grade 6–7)`) : null, lines.filter(([n]) => n <= core).map(([, el]) => el), bonus.length ? [h('h4', {}, `Bonus problems ${core + 1}–${cat.upto} (secondary level)`), bonus] : null]
          : h('p', { class: 'muted' }, 'The problem list could not be loaded. Try again later.')) });
    }

    /* ---- mock exams: best mark, every attempt's mark, and the last attempt question by question */
    function mockExam(it) {
      const u = U[it.unit], pg = pageOf(it.unit, it.page), data = bank[`${it.unit}|${it.page}`], r = it.data;
      if (!data || !r.done) return;
      const pts = Object.fromEntries((data.groups || []).map((g) => [g.id, g.points])), max = data.questions.reduce((n, q) => n + (pts[q.skill] || 0), 0);
      const run = r.run, title = `${u.title}`, runs = r.runs || [];
      const kids = [];
      if (runs.length > 1) kids.push(h('p', { class: 'muted small' }, `Attempts: ${runs.map((x) => `${x.score} (${day(x.at)})`).join(', ')}`));
      let counts = '';
      if (run) {
        const st = data.questions.map((q) => (run.answers[q.id] == null ? 'blank' : run.answers[q.id] === q.answer ? 'right' : 'wrong'));
        const n = (k) => st.filter((x) => x === k).length;
        counts = `${n('right')} right, ${n('wrong')} wrong, ${n('blank')} blank · ${run.untimed ? 'no timer' : `${mins(run.secs)} of ${data.exam.minutes} min`} · `;
        kids.push(...(data.groups || []).flatMap((g) => {
          const list = data.questions.map((q, i) => [q, i]).filter(([q]) => q.skill === g.id);
          return [h('h4', {}, `${g.label}: ${list.filter(([, i]) => st[i] === 'right').length} / ${list.length} right`), ...list.map(([q, i]) => {
            const href = `${unitUrl(u)}${data.exam.review}#${q.id}`, a = run.answers[q.id];
            if (st[i] !== 'right') look.push({ at: it.at, src: `${u.label} mock exam`, el: qName(q, i + 1), note: st[i] === 'wrong' ? 'wrong' : 'left blank', href });
            return row({ right: '✅', wrong: '❌', blank: '⬜' }[st[i]], qName(q, i + 1), st[i] === 'blank' ? 'left blank' : st[i], href, [
              a != null ? h('div', { class: 'rp-ans' }, h('span', { class: 'muted' }, 'Answer: '), h('b', { class: st[i] === 'right' ? 'good' : 'bad' }, choiceText(q, a))) : null,
              st[i] === 'right' ? null : h('div', { class: 'rp-ans' }, h('span', { class: 'muted' }, 'Right answer: '), h('b', { class: 'good' }, choiceText(q, q.answer)))]);
          })];
        }));
      } else kids.push(h('p', { class: 'muted' }, 'This exam was taken before answers were saved, so only the mark is known. Opening the exam page once on the device it was taken on adds the details.'));
      papers.push({ at: it.at, el: fold([h('b', {}, title), h('span', { class: 'pill' }, `${r.last} / ${max}`),
        h('span', { class: 'muted' }, `${counts}${r.attempts > 1 ? `best ${r.best} · ${r.attempts} attempts · ` : ''}${day(it.at)}`)], kids) });
    }

    /* ---- weekly work: every page, question by question */
    const topics = {};                                        // topic -> {n, first, look}
    let tried = 0, solved = 0, first = 0, secs = 0;
    const unitTime = {}, unitEls = [];
    for (const unit of Object.keys(by)) {
      const u = U[unit]; if (!u) continue;
      const pages = [];
      for (const page of Object.keys(by[unit])) {
        const pg = pageOf(unit, page), list = by[unit][page]; if (!pg) continue;
        unitTime[unit] = Math.max(unitTime[unit] || 0, ...list.map((i) => +new Date(i.at)));
        if (pg.type === 'aqjm') { await Promise.all(list.map(aqjmPaper)); secs += list.reduce((n, i) => n + (i.data.secs || 0), 0); continue; }
        if (pg.type === 'exam') { list.forEach((i) => { mockExam(i); secs += ((i.data.run || {}).secs || 0); }); continue; }
        const data = bank[`${unit}|${page}`];
        if (!data) {                                          // a lesson (or a page whose questions did not load): how far along
          const done = list.filter((i) => i.data.done).length, total = pg.total || 0;
          pages.push([Math.max(...list.map((i) => +new Date(i.at))), h('div', { class: 'rep-line' }, h('b', {}, pg.title), bar(total ? (100 * done) / total : 0), h('span', { class: 'muted' }, `${done}${total ? ` of ${total}` : ''} steps done`))]);
          continue;
        }
        const names = Object.fromEntries((data.groups || []).map((g) => [g.id, g.label])), sub = (rec[`${unit}|${page}|meta.submitted`] || {}).data;
        const rows = [], k = { right: 0, first: 0, open: 0 };
        data.questions.forEach((q, i) => {
          const it = rec[`${unit}|${page}|${q.id}`], r = it && it.data, s = status(r), href = `${unitUrl(u)}${page}#${q.id}`;
          rows.push(row(s.icon, qName(q, i + 1), s.note, href, s.k === 'none' ? null : answers(q, r)));
          if (s.k === 'none' || s.k === 'draft') { k.open += s.k === 'draft' ? 0 : 1; return; }
          tried++; secs += Math.min(r.time || 0, 1200);       // a page left open overnight is not study time
          if (s.k === 'right') { solved++; k.right++; if (s.first || r.sub) { first++; k.first++; } }
          if (s.look) look.push({ at: it.at, src: `${u.label} ${pg.title}`, el: qName(q, i + 1), note: s.note, href });
          const topic = q.skillLabel || names[q.skill];
          if (topic && !/^(Part |Q\d|Questions|Contest|Optional|Boss|Review)/.test(topic)) { const t = (topics[topic] = topics[topic] || { n: 0, first: 0 }); t.n++; if (s.first || (r.sub && r.done)) t.first++; }
        });
        const drafts = data.questions.filter((q) => status((rec[`${unit}|${page}|${q.id}`] || {}).data).k === 'draft').length;
        const sum = sub ? `submitted ${day(sub.at)} · ${sub.score} of ${sub.total} right` : [`${k.right} of ${data.questions.length} solved`, k.right ? `${k.first} on the first try` : '', drafts ? `${drafts} answered, not submitted` : ''].filter(Boolean).join(' · ');
        pages.push([Math.max(...list.map((i) => +new Date(i.at))), fold([h('b', {}, pg.title), bar((100 * k.right) / data.questions.length), h('span', { class: 'muted' }, sum)], rows)]);
      }
      if (pages.length) unitEls.push([unitTime[unit], h('section', { class: 'unit-block' }, h('h3', {}, `${u.emoji} ${u.label}: ${u.title}`), h('p', { class: 'muted small' }, `Last worked on: ${day(unitTime[unit])}`), pages.sort((a, b) => b[0] - a[0]).map((p) => p[1]))]);
    }

    /* ---- day by day (from the last change of each question) */
    const days = {};
    for (const it of items) {
      const u = U[it.unit], pg = pageOf(it.unit, it.page); if (!pg) continue;
      const t = +new Date(it.at), key = new Date(t).toDateString(), e = (days[key] = days[key] || { t, n: {} });
      const lab = pg.type === 'aqjm' ? 'AQJM paper' : pg.type === 'exam' ? `${u.label} mock exam` : `${u.label} ${pg.title}`;
      e.t = Math.max(e.t, t); e.n[lab] = (e.n[lab] || 0) + 1;
    }
    const dayList = Object.values(days).sort((a, b) => b.t - a.t), week = dayList.filter((e) => Date.now() - e.t < 7 * 864e5).length;
    const topicList = Object.entries(topics).filter(([, t]) => t.n >= 3).sort((a, b) => a[1].first / a[1].n - b[1].first / b[1].n);
    const byTime = (a, b) => new Date(b.at) - new Date(a.at);
    look.sort(byTime); const lookBy = {}; look.forEach((l) => (lookBy[l.src] = lookBy[l.src] || []).push(l));
    papers.sort(byTime); unitEls.sort((a, b) => b[0] - a[0]);
    const lookEl = (l) => h('li', {}, l.href ? h('a', { href: l.href }, l.el) : l.el, h('span', { class: 'muted small' }, ` (${l.note})`));

    MC.fill(root,
      h('button', { class: 'btn ghost', type: 'button', onclick: overview }, '‹ All children'),
      h('h2', { class: 'kid-title' }, `🙂 ${d.user.name}`, h('span', { class: 'pill' }, `${d.xp} XP`)),
      !items.length ? h('p', { class: 'muted' }, 'Nothing done yet. Work done without signing in stays on that device and does not show here.') : [
        h('div', { class: 'rep-tiles' },
          tile(`${solved} / ${tried}`, 'questions solved', 'of the ones tried, papers not included'),
          tile(solved ? `${Math.round((100 * first) / tried)}%` : '–', 'right first time', 'no hints, no second try'),
          tile(String(papers.length), 'papers and exams'),
          tile(secs ? mins(secs) : '–', 'on questions', 'about; lessons not counted'),
          tile(`${week} of 7`, 'days active', dayList.length ? `last: ${day(dayList[0].t)}` : '')),
        h('section', { class: 'help-block' }, h('h3', {}, '🧩 Worth a look together'),
          look.length ? [h('p', { class: 'muted small' }, 'Wrong, left blank, solution opened, or solved only after 3+ tries or 2+ hints. The latest work comes first. Tap a question to open it.'),
            Object.entries(lookBy).map(([src, l]) => [h('h4', {}, `${src} (${l.length})`), h('ul', {}, l.slice(0, 4).map(lookEl)), l.length > 4 ? fold(h('span', {}, `Show ${l.length - 4} more`), h('ul', {}, l.slice(4).map(lookEl))) : null]).flat()]
            : h('p', { class: 'muted' }, '✅ Nothing is standing out.')),
        papers.length ? h('section', { class: 'unit-block' }, h('h3', {}, '🏆 Contest papers and mock exams'), h('p', { class: 'muted small' }, 'Open one to see every question.'), papers.map((p) => p.el)) : null,
        topicList.length ? h('section', { class: 'unit-block' }, h('h3', {}, '🎯 Topics, weakest first'), h('p', { class: 'muted small' }, 'How often a question was right first time. Topics with at least 3 questions tried.'),
          topicList.map(([t, v]) => h('div', { class: 'rep-line' }, h('b', {}, t), bar((100 * v.first) / v.n), h('span', { class: 'muted' }, `${v.first} of ${v.n}`)))) : null,
        dayList.length ? h('section', { class: 'unit-block' }, h('h3', {}, '📅 Day by day'),
          dayList.slice(0, 10).map((e) => h('div', { class: 'day-row' }, h('b', {}, day(e.t)), h('span', {}, Object.entries(e.n).map(([k, n]) => `${k}${n > 1 ? ` (${n})` : ''}`).join(', '))))) : null,
        ...unitEls.map((x) => x[1])]);
    window.scrollTo({ top: 0 });
  }

  overview();
})();
