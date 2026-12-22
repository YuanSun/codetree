/* Sem 9 lesson — gap finder, lift, lifelines before Christ, temperature, revision, analyse grammaticale.
 * Each lab = something to play with + a "guided" worked example where YOU do each step. */
(function () {
  'use strict';
  const { h, $, $$ } = MC;
  const WEEK = 'sem09', PAGE = 'lesson';
  const F = (s) => MC.fmt(s);
  const S = (tag, attrs, ...kids) => MC.svg(tag, attrs, ...kids);
  const sg = (n) => { const v = Math.round(n * 100) / 100; return v < 0 ? '−' + Math.abs(v) : String(v); };   // typographic minus
  const br = (n) => (n < 0 ? `(${sg(n)})` : String(n));

  $$('.mission .ask, .mission .orig, .nova .say, .big-idea small').forEach((el) => { el.innerHTML = MC.fmt(el.innerHTML); });

  /* ------------------------------------------------------------ badges / progress */
  const SKILLS = {
    gaps: { label: 'Add / subtract', emoji: '🎯', color: '#3b82f6', tasks: ['s9.add', 's9.sub'] },
    lift: { label: 'The lift',       emoji: '🛗', color: '#10b981', tasks: ['s9.lift'] },
    time: { label: 'Years & degrees', emoji: '🏛️', color: '#f59e0b', tasks: ['s9.life', 's9.temp'] },
    rev:  { label: 'Revision',       emoji: '🧮', color: '#8b5cf6', tasks: ['s9.rev'] },
    gram: { label: 'Analyse',        emoji: '🧩', color: '#ec4899', tasks: ['s9.test', 's9.g1', 's9.g2', 's9.g3', 's9.g4'] },
  };
  const BADGE_TEXT = {
    gaps: 'Add → target − start. Subtract → start − target. Gaps badge!',
    lift: 'Trips are numbers with signs — and to go back in time you subtract. Lift badge!',
    time: 'End − start, even before Christ, and the average change per hour. Years & degrees badge!',
    rev: 'PPCM, PGCD and powers in one expression — Revision badge!',
    gram: 'GS, predicate, Comp. de P — you can analyse a sentence!',
  };
  const isDone = (id) => !!(MC.store.get(WEEK, PAGE, id) || {}).done;
  function refreshSkills(announce) {
    const all = Object.values(SKILLS).flatMap((s) => s.tasks);
    MC.setProgress(Math.round((all.filter(isDone).length / all.length) * 100));
    MC.setSkillBar(Object.values(SKILLS).map((s) => ({ label: s.label, emoji: s.emoji, color: s.color, done: s.tasks.every(isDone) })));
    if (!announce) return;
    for (const [k, s] of Object.entries(SKILLS)) {
      if (s.tasks.every(isDone) && !MC.store.get(WEEK, 'lesson-meta', 'badge.' + k)) { MC.store.set(WEEK, 'lesson-meta', 'badge.' + k, { seen: 1 }); MC.badge(s.emoji, `${s.label} badge unlocked!`, BADGE_TEXT[k]); }
    }
  }
  const guided = (mount, id, cfg) => MC.guided($(mount), Object.assign({ week: WEEK, page: PAGE, id, onDone: () => refreshSkills(true) }, cfg));
  const num = (q, answer, ok, nudge, extra) => Object.assign({ q, type: 'number', answer, ok, nudge }, extra || {});
  const pick = (q, choices, answer, ok, wrongMsgs) => ({ type: 'choice', q, choices, answer, ok, wrongMsgs: wrongMsgs || {} });
  const slider = (label, min, max, step, value, unit, onInput) => {
    const out = h('b', {}), inp = h('input', { type: 'range', min, max, step, value });
    const sync = () => { out.textContent = `${sg(+inp.value)}${unit ? ' ' + unit : ''}`; };
    inp.oninput = () => { sync(); onInput(+inp.value); }; sync();
    return { row: h('div', { class: 'slider' }, h('span', {}, label), inp, out), inp, sync };
  };
  const pill = (t, cls) => h('span', { class: 'pill' + (cls ? ' ' + cls : ''), html: F(t) });
  const chipBtn = (text, on, fn, extra) => h('button', Object.assign({ class: on ? 'on' : '', onclick: fn }, extra || {}), text);
  const axis = (parts, X, y, from, to, step, fmt) => {
    parts.push(S('line', { x1: X(from), x2: X(to), y1: y, y2: y, stroke: '#9aa0c8', 'stroke-width': 4, 'stroke-linecap': 'round' }));
    for (let v = from; v <= to; v += step) parts.push(S('line', { x1: X(v), x2: X(v), y1: y - 8, y2: y + 8, stroke: v === 0 ? '#1b1f5e' : '#9aa0c8', 'stroke-width': v === 0 ? 4 : 2 }), S('text', { x: X(v), y: y + 28, 'font-size': 13, 'text-anchor': 'middle', fill: '#666d96', 'font-weight': 800 }, (fmt || sg)(v)));
  };

  /* ============================================================== 1 · gap finder */
  const GP = { op: '+', start: 10, target: 15 };
  function labGap() {
    const root = $('#gap-lab'), box = h('div', { class: 'chart' }), out = h('div', { class: 'readout' });
    const presets = [['+', 10, 15], ['+', 10, -23], ['+', 10, -2], ['−', 5, 15], ['−', 5, -23], ['−', 5, -2]];
    const bar = h('div', { class: 'chips2' }, ...presets.map((p) => chipBtn(`${p[1]} ${p[0]} ? = ${sg(p[2])}`, false, () => set(...p), { 'data-p': p.join('|') })));
    const ops = h('div', { class: 'chips2' }, h('span', {}, 'The machine does '), ...['+', '−'].map((o) => chipBtn(o, o === GP.op, () => { GP.op = o; draw(); }, { 'data-op': o })));
    const sts = h('div', { class: 'chips2' }, h('span', {}, 'Start '), ...[10, 5].map((v) => chipBtn(v, v === GP.start, () => { GP.start = v; draw(); }, { 'data-start': v })));
    const st = slider('Target (where you must end)', -35, 35, 1, GP.target, '', (v) => { GP.target = v; draw(); });
    root.append(bar, ops, sts, st.row, box, out);
    function set(op, start, target) { GP.op = op; GP.start = start; GP.target = target; st.inp.value = target; st.sync(); draw(); }
    function draw() {
      [...ops.querySelectorAll('button')].forEach((b) => b.classList.toggle('on', b.dataset.op === GP.op));
      [...sts.querySelectorAll('button')].forEach((b) => b.classList.toggle('on', +b.dataset.start === GP.start));
      [...bar.children].forEach((b) => b.classList.toggle('on', b.dataset.p === [GP.op, GP.start, GP.target].join('|')));
      const { op, start, target } = GP, x = op === '+' ? target - start : start - target, move = target - start;
      const W = 640, H = 150, X = (v) => 20 + ((v + 45) / 90) * 600, y = 90, parts = [];
      axis(parts, X, y, -40, 40, 10);
      const mid = (X(start) + X(target)) / 2, lift = Math.min(70, 20 + Math.abs(X(target) - X(start)) / 4);
      if (move !== 0) parts.push(S('path', { d: `M${X(start)} ${y - 6} Q${mid} ${y - 6 - lift * 1.6} ${X(target)} ${y - 6}`, fill: 'none', stroke: move >= 0 ? '#17b26a' : '#e5484d', 'stroke-width': 5, 'stroke-linecap': 'round' }));
      parts.push(S('circle', { cx: X(start), cy: y, r: 9, fill: '#6d83f2', stroke: '#1b1f5e', 'stroke-width': 3 }), S('circle', { cx: X(target), cy: y, r: 10, fill: '#ffc83d', stroke: '#1b1f5e', 'stroke-width': 3 }));
      parts.push(S('text', { x: X(start), y: y - 18, 'font-size': 13, 'text-anchor': 'middle', fill: '#1b1f5e', 'font-weight': 800 }, `start ${sg(start)}`), S('text', { x: X(target), y: y + 52, 'font-size': 14, 'text-anchor': 'middle', fill: '#a66a00', 'font-weight': 800 }, `target ${sg(target)}`));
      box.replaceChildren(S('svg', { viewBox: `0 0 ${W} ${H}` }, ...parts));
      const eq = op === '+' ? `${start} + ? = ${sg(target)}` : `${start} − ? = ${sg(target)}`;
      const solve = op === '+' ? `? = ${sg(target)} − ${start} = <b>${sg(x)}</b>` : `? = ${start} − ${br(target)} = <b>${sg(x)}</b>`;
      const chk = op === '+' ? `${start} + ${br(x)} = ${sg(start + x)}` : `${start} − ${br(x)} = ${sg(start - x)}`;
      MC.fill(out, pill(eq), pill(solve, 'good'), pill(`Check: ${chk} ✓`), pill(op === '+' ? 'Add → jump = <b>target − start</b>' : 'Subtract → number = <b>start − target</b>'));
    }
    draw();
  }
  function missionsGap() {
    guided('#add-steps', 's9.add', {
      finale: '🎉 <b>5, −33, −12</b>. To find what to add, take <b>target − start</b>.',
      steps: [
        pick('To find the number to **add to 10** to reach a target, you calculate…', ['target − 10', '10 − target', 'target + 10'], 0, '**target − 10** — the jump from 10 to the target.', { 1: 'That is the gap the other way round: check 10 + (10 − target) in the finder.', 2: 'Adding 10 more overshoots: try it in the finder.' }),
        num('**1a)** 10 + ? = 15 →  ? =', 5, '**5**.', 'Set the finder to + / start 10 / target 15.'),
        num('**1b)** 10 + ? = −23 →  ? =', -33, '**−33**: from 10 down to 0 is 10, then 23 more.', 'Target − start = −23 − 10.'),
        num('**1c)** 10 + ? = −2 →  ? =', -12, '**−12**.', '−2 − 10.'),
      ] });
    guided('#sub-steps', 's9.sub', {
      finale: '🎉 <b>−10, 28, 7</b>. To find what to subtract from 5, take <b>5 − target</b> — and a negative answer is fine!',
      steps: [
        pick('To find the number to **subtract from 5** to reach a target, you calculate…', ['target − 5', '5 − target', '5 + target'], 1, '**5 − target**: 5 − ? = target, so ? = 5 − target.', { 0: 'That would be an *add* question. Check it in the finder with the minus machine.', 2: 'That adds the target to 5; the question asks for 5 − ? = target.' }),
        num('**2a)** 5 − ? = 15 →  ? =', -10, '**−10**: 5 − (−10) = 5 + 10 = 15.', 'Subtracting a negative adds. 5 − 15 = ?'),
        num('**2b)** 5 − ? = −23 →  ? =', 28, '**28**: 5 − 28 = −23.', '5 − (−23) = 5 + 23.'),
        num('**2c)** 5 − ? = −2 →  ? =', 7, '**7**: 5 − 7 = −2.', '5 − (−2).'),
        num('Check 2a: **5 − (−10)** =', 15, '**15** ✓ — minus a negative is a plus.', 'Minus a negative → plus: 5 + 10.'),
      ] });
  }

  /* ============================================================== 2 · lift */
  const MOVES = [15, -10, -6, 10, -3, 12, -6];
  const LF = { start: 0, k: 0 };
  function labLift() {
    const root = $('#lift-lab'), box = h('div', { class: 'liftbox' }), out = h('div', { class: 'readout' });
    const st = slider('Starting floor', -10, 10, 1, LF.start, '', (v) => { LF.start = v; LF.k = 0; draw(); });
    const next = h('button', { class: 'btn small', onclick: () => { if (LF.k < MOVES.length) { LF.k++; draw(); } } }, '▶ Next trip'), back = h('button', { class: 'btn ghost small', onclick: () => { if (LF.k > 0) { LF.k--; draw(); } } }, '◀ Undo'), reset = h('button', { class: 'btn ghost small', onclick: () => { LF.k = 0; draw(); } }, '⟲ Reset');
    root.append(st.row, h('div', { class: 'chips2' }, next, back, reset), box, out);
    const floorAt = (k) => LF.start + MOVES.slice(0, k).reduce((a, b) => a + b, 0);
    function draw() {
      const MIN = -14, MAX = 34, PX = 9.2, top = 14, Y = (f) => top + (MAX - f) * PX, W = 420, H = top * 2 + (MAX - MIN) * PX;
      const parts = [S('rect', { x: 60, y: Y(MAX), width: 90, height: (MAX - MIN) * PX, fill: '#f6f5ff', stroke: '#c4c8e6', 'stroke-width': 2, rx: 6 }), S('rect', { x: 60, y: Y(0), width: 90, height: (0 - MIN) * PX, fill: '#e3e6fb' })];
      for (let f = MIN; f <= MAX; f += 2) parts.push(S('line', { x1: 56, x2: 64, y1: Y(f), y2: Y(f), stroke: '#9aa0c8', 'stroke-width': f % 10 === 0 ? 3 : 1.5 }), f % 4 === 0 ? S('text', { x: 50, y: Y(f) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#666d96', 'font-weight': 800 }, sg(f)) : null);
      parts.push(S('line', { x1: 60, x2: 150, y1: Y(0), y2: Y(0), stroke: '#1b1f5e', 'stroke-width': 4 }), S('text', { x: 158, y: Y(0) + 4, 'font-size': 12, fill: '#1b1f5e', 'font-weight': 800 }, 'ground floor 0'));
      parts.push(S('text', { x: 158, y: Y(-8) + 4, 'font-size': 11, fill: '#666d96', 'font-weight': 800 }, 'under the ground'));
      const fl = floorAt(LF.k), pf = floorAt(Math.max(0, LF.k - 1));
      if (LF.k > 0) parts.push(S('line', { x1: 105, x2: 105, y1: Y(pf), y2: Y(fl), stroke: MOVES[LF.k - 1] > 0 ? '#17b26a' : '#e5484d', 'stroke-width': 5, 'stroke-dasharray': '5 4' }));
      parts.push(S('rect', { x: 74, y: Y(fl) - PX * 0.5, width: 62, height: PX, rx: 4, fill: '#ffc83d', stroke: '#1b1f5e', 'stroke-width': 3 }), S('text', { x: 105, y: Y(fl) + 4, 'text-anchor': 'middle', 'font-size': 11, fill: '#1b1f5e', 'font-weight': 800 }, `🛗 ${sg(fl)}`));
      const chips = MOVES.map((m, i) => { const yy = 40 + i * 44; return [S('rect', { x: 270, y: yy, width: 120, height: 34, rx: 12, fill: i < LF.k ? (m > 0 ? '#dff7ea' : '#fde8e8') : '#fff', stroke: i === LF.k - 1 ? '#1b1f5e' : '#c4c8e6', 'stroke-width': i === LF.k - 1 ? 4 : 2 }), S('text', { x: 330, y: yy + 23, 'text-anchor': 'middle', 'font-size': 16, fill: m > 0 ? '#0c7a47' : '#b3261e', 'font-weight': 800 }, `trip ${i + 1}: ${m > 0 ? '+' + m : sg(m)}`)]; });
      box.replaceChildren(S('svg', { viewBox: `0 0 ${W} ${H}`, class: 'liftsvg' }, ...parts, ...chips.flat()));
      const sum = MOVES.slice(0, LF.k).reduce((a, b) => a + b, 0);
      MC.fill(out, pill(`Start <b>${sg(LF.start)}</b> + trips so far <b>${sg(sum)}</b> = floor <b>${sg(fl)}</b>`, 'good'), LF.k === MOVES.length ? pill(`All 7 trips add up to <b>${sg(sum)}</b>`) : pill(`${MOVES.length - LF.k} trip${MOVES.length - LF.k === 1 ? '' : 's'} to go`));
    }
    draw();
    guided('#lift-steps', 's9.lift', {
      finale: '🎉 The trips add up to <b>+12</b>, so the lift started at <b>8 − 12 = −4</b>: four floors under the ground.',
      steps: [
        num('Press **Next trip** until all 7 trips are done. The trips add up to…', 12, '**12**: 15 − 10 − 6 + 10 − 3 + 12 − 6.', 'Up trips: 15 + 10 + 12 = 37. Down trips: 10 + 6 + 3 + 6 = 25. Then 37 − 25.'),
        pick('The lift is **now at floor 8**. To find where it was **before**, you do…', ['8 + 12', '8 − 12', '12 − 8'], 1, '**8 − 12** — undo the trips.', { 0: 'That goes forward again from floor 8, but the trips have already happened.', 2: 'That is 4: check start 4 + trips 12 = 16, not 8.' }),
        num('Before the trips the lift was at floor', -4, '**−4**: start + 12 = 8.', '8 − 12.'),
        { type: 'action', q: 'Prove it: set the **starting floor to −4** with the slider, play all 7 trips, and see if it ends at 8.', btn: 'It ends at 8', check: () => (LF.start === -4 && LF.k === MOVES.length && floorAt(LF.k) === 8) || (LF.start !== -4 ? 'Set the starting floor slider to −4 first.' : 'Press Next trip until all 7 trips are played.'), ok: 'Start −4, then +12 → floor 8 ✓.' },
      ] });
  }

  /* ============================================================== 3 · lifelines before Christ */
  const LL = { rb: -1369, ra: 68, fb: -1354, fa: 66 };
  function labLife() {
    const root = $('#life-lab'), box = h('div', { class: 'chart' }), out = h('div', { class: 'readout' });
    const s1 = slider('Romeus born in', -1400, -1320, 1, LL.rb, '', (v) => { LL.rb = v; draw(); }), s2 = slider('Romeus lived', 20, 90, 1, LL.ra, 'years', (v) => { LL.ra = v; draw(); });
    const s3 = slider('Florina born in', -1400, -1320, 1, LL.fb, '', (v) => { LL.fb = v; draw(); }), s4 = slider('Florina lived', 20, 90, 1, LL.fa, 'years', (v) => { LL.fa = v; draw(); });
    const preset = h('div', { class: 'chips2' }, chipBtn('The sheet: Romeus & Florina', false, () => { Object.assign(LL, { rb: -1369, ra: 68, fb: -1354, fa: 66 }); [[s1, LL.rb], [s2, LL.ra], [s3, LL.fb], [s4, LL.fa]].forEach(([s, v]) => { s.inp.value = v; s.sync(); }); draw(); }));
    root.append(preset, s1.row, s2.row, s3.row, s4.row, box, out);
    function draw() {
      const rd = LL.rb + LL.ra, fd = LL.fb + LL.fa, a = Math.max(LL.rb, LL.fb), b = Math.min(rd, fd), tog = b - a;
      const W = 640, H = 210, X = (v) => 20 + ((v + 1400) / 170) * 600, parts = [];
      axis(parts, X, 176, -1400, -1240, 20);
      const bar = (y, from, to, col, name) => [S('rect', { x: X(from), y, width: Math.max(2, X(to) - X(from)), height: 28, rx: 14, fill: col, stroke: '#1b1f5e', 'stroke-width': 3 }), S('text', { x: X(from) + 8, y: y + 19, 'font-size': 13, fill: '#fff', 'font-weight': 800 }, `${name} ${sg(from)} → ${sg(to)}`)];
      if (tog > 0) parts.push(S('rect', { x: X(a), y: 24, width: X(b) - X(a), height: 128, fill: '#ffc83d', 'fill-opacity': 0.35, stroke: '#a66a00', 'stroke-dasharray': '6 5', 'stroke-width': 2 }), S('text', { x: (X(a) + X(b)) / 2, y: 20, 'text-anchor': 'middle', 'font-size': 14, fill: '#a66a00', 'font-weight': 800 }, `together: ${tog} years`));
      parts.push(...bar(44, LL.rb, rd, '#6d83f2', 'Romeus'), ...bar(100, LL.fb, fd, '#ec4899', 'Florina'));
      box.replaceChildren(S('svg', { viewBox: `0 0 ${W} ${H}` }, ...parts));
      MC.fill(out, pill(`Romeus: ${sg(LL.rb)} + ${LL.ra} = died <b>${sg(rd)}</b>`), pill(`Florina: ${sg(LL.fb)} + ${LL.fa} = died <b>${sg(fd)}</b>`),
        tog > 0 ? pill(`Together from <b>${sg(a)}</b> (the later birth) to <b>${sg(b)}</b> (the earlier death): ${sg(b)} − ${br(a)} = <b>${tog}</b> years`, 'good') : pill('They never lived at the same time.'));
    }
    draw();
    guided('#life-steps', 's9.life', {
      finale: '🎉 Romeus died in <b>−1301</b>, Florina was born in <b>−1354</b>, and they were both alive for <b>53 years</b>: earlier death − later birth.',
      steps: [
        num('Romeus: born −1369, lived 68 years. He died in the year', -1301, '**−1301** (−1369 + 68).', 'Born + age: −1369 + 68.'),
        num('Florina: died −1288 aged 66. She was born in the year', -1354, '**−1354** (−1288 − 66).', 'Death − age: go back 66 years from −1288.'),
        pick('They were **both alive** from the…', ['later birth to the earlier death', 'earlier birth to the later death', 'later birth to the later death'], 0, 'From **the later birth** (−1354) to **the earlier death** (−1301).', { 1: 'That is the whole span of both lives, including years when only one was alive.', 2: 'After Romeus died only Florina was alive.' }),
        num('The later birth is the year', -1354, '**−1354** (Florina).', 'Which is later on the line: −1369 or −1354?'),
        num('The earlier death is the year', -1301, '**−1301** (Romeus).', 'Which is earlier: −1301 or −1288?'),
        num('Years together: **−1301 − (−1354)** =', 53, '**53 years**.', '−1301 + 1354.'),
      ] });
  }

  /* ============================================================== 4 · temperature */
  const TP = { a: 12, b: -18, hours: 15 };
  function labTemp() {
    const root = $('#temp-lab'), box = h('div', { class: 'chart' }), out = h('div', { class: 'readout' });
    const s1 = slider('Temperature at the start', -30, 30, 1, TP.a, '°C', (v) => { TP.a = v; draw(); }), s2 = slider('Temperature at the end', -30, 30, 1, TP.b, '°C', (v) => { TP.b = v; draw(); }), s3 = slider('Hours', 1, 24, 1, TP.hours, 'h', (v) => { TP.hours = v; draw(); });
    root.append(s1.row, s2.row, s3.row, box, out);
    function draw() {
      const { a, b, hours } = TP, W = 640, H = 250, X = (t) => 60 + (t / 24) * 560, Y = (v) => 20 + ((30 - v) / 60) * 200, parts = [];
      for (let v = -30; v <= 30; v += 10) parts.push(S('line', { x1: 60, x2: 620, y1: Y(v), y2: Y(v), stroke: v === 0 ? '#1b1f5e' : '#e1e4fb', 'stroke-width': v === 0 ? 3 : 1.5 }), S('text', { x: 52, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 12, fill: '#666d96', 'font-weight': 800 }, sg(v)));
      for (let t = 0; t <= 24; t += 4) parts.push(S('text', { x: X(t), y: 240, 'text-anchor': 'middle', 'font-size': 12, fill: '#666d96', 'font-weight': 800 }, t + ' h'));
      parts.push(S('line', { x1: X(0), y1: Y(a), x2: X(hours), y2: Y(b), stroke: b < a ? '#e5484d' : '#17b26a', 'stroke-width': 5, 'stroke-linecap': 'round' }), S('circle', { cx: X(0), cy: Y(a), r: 8, fill: '#6d83f2', stroke: '#1b1f5e', 'stroke-width': 3 }), S('circle', { cx: X(hours), cy: Y(b), r: 9, fill: '#ffc83d', stroke: '#1b1f5e', 'stroke-width': 3 }),
        S('text', { x: X(0) + 12, y: Y(a) - 10, 'font-size': 14, fill: '#1b1f5e', 'font-weight': 800 }, `${sg(a)} °C`), S('text', { x: X(hours) - 10, y: Y(b) + (b < a ? 22 : -14), 'text-anchor': 'end', 'font-size': 14, fill: '#a66a00', 'font-weight': 800 }, `${sg(b)} °C`));
      box.replaceChildren(S('svg', { viewBox: `0 0 ${W} ${H}` }, ...parts));
      const tot = b - a, per = tot / hours;
      MC.fill(out, pill(`Total change: ${sg(b)} − ${br(a)} = <b>${sg(tot)} °C</b>`), pill(`Per hour: ${sg(tot)} ÷ ${hours} = <b>${sg(per)} °C</b>`, 'good'), pill(per < 0 ? `it falls ${sg(Math.abs(per))} degrees every hour 📉` : per > 0 ? `it rises ${sg(per)} degrees every hour 📈` : 'it does not change'));
    }
    draw();
    guided('#temp-steps', 's9.temp', {
      finale: '🎉 <b>−30 °C in total, −2 °C per hour</b>. Average change = (end − start) ÷ time.',
      steps: [
        num('Total change: **−18 − 12** =', -30, '**−30 °C**.', 'End − start.'),
        num('Average change per hour: **−30 ÷ 15** =', -2, '**−2 °C per hour**: a drop of 2 degrees each hour.', '30 ÷ 15 = 2, and it went down.'),
        pick('The “variation moyenne” of **−2** means the temperature…', ['rises 2 degrees every hour', 'falls 2 degrees every hour', 'stays at −2 °C'], 1, '**falls 2 degrees every hour** (a negative change).', { 0: 'A negative change is a fall.', 2: 'It is the change per hour, not the temperature.' }),
        num('Check: starting at 12 °C and falling 2 °C per hour, after **5 hours** it is', 2, '**2 °C**: 12 − 5 × 2 = 2.', '12 − 10.'),
      ] });
  }

  /* ============================================================== 5 · revision */
  function missionsRev() {
    guided('#rev-steps', 's9.rev', {
      finale: '🎉 <b>83</b>. Three small jobs first (PPCM, 5³, PGCD), then × and ÷, last the −.',
      steps: [
        num('**PPCM (12, 18)**: 12 = 2² × 3 and 18 = 2 × 3². Biggest powers: 2² × 3² =', 36, '**36**.', '4 × 9.'),
        num('**PGCD (15, 25)**: 15 = 3 × 5 and 25 = 5². Shared brick: 5 =', 5, '**5**.', 'Only 5 is in both.'),
        num('**5³** = 5 × 5 × 5 =', 125, '**125** (not 15!).', '25 × 5.'),
        pick('In **3 × 36 − 125 ÷ 5**, what is done **last**?', ['the subtraction', 'the multiplication', 'the division'], 0, 'The **subtraction** is last: × and ÷ come first.', { 1: 'Multiplication comes before subtraction.', 2: 'Division comes before subtraction.' }),
        num('**3 × 36** =', 108, '**108**.', '3 × 36.'),
        num('**125 ÷ 5** =', 25, '**25**.', '125 ÷ 5.'),
        num('**108 − 25** =', 83, '**83**.', '108 − 25.'),
      ] });
  }

  /* ============================================================== analyse grammaticale: labeler + erase/move test */
  const ROLES = [
    { k: 'GS', label: 'GS', sub: 'sujet', color: '#3b82f6', test: 'Ask « Qui est-ce qui … ? » with the verb: the answer is the GS.' },
    { k: 'V', label: 'Verbe', sub: 'V', color: '#8b5cf6', test: 'The verb is the word (or pair of words) that changes with the tense.' },
    { k: 'CD', label: 'CD', sub: 'quoi ? qui ?', color: '#10b981', test: 'Ask « quoi ? / qui ? » right after the verb. There is no preposition.' },
    { k: 'CI', label: 'CI', sub: 'à / de … ?', color: '#f59e0b', test: 'Ask « à qui ? à quoi ? de quoi ? ». A preposition ties it to the verb and the verb needs it.' },
    { k: 'ATTR', label: 'Attribut', sub: 'du sujet', color: '#ec4899', test: 'It follows être / sembler … and describes the subject.' },
    { k: 'CP', label: 'Comp. de P', sub: 'de phrase', color: '#64748b', test: 'Erase it. Move it. If the sentence still works, it is a Comp. de P.' },
  ];
  const withC = (el, c) => { el.style.setProperty('--c', c); return el; };
  const ROLE = Object.fromEntries(ROLES.map((r) => [r.k, r]));
  const ROLE_NAME = { GS: 'GS (sujet)', V: 'Verbe', CD: 'CD', CI: 'CI', ATTR: 'Attribut du sujet', CP: 'Comp. de P' };

  function labeler(root, g, taskId, intro) {
    const state = g.chunks.map(() => null);
    let sel = 0, mistakes = 0, done = false;
    const tiles = g.chunks.map((c, i) => h('button', { class: 'gtile', onclick: () => { if (!done) { sel = i; paint(); } } }, h('span', { class: 'w' }, c.t), h('span', { class: 'r' }, '?')));
    const row = h('div', { class: 'gsent' }, ...tiles);
    const roles = h('div', { class: 'groles' }, ...ROLES.map((r) => withC(h('button', { 'data-k': r.k, onclick: () => assign(r.k) }, r.label, h('small', {}, r.sub)), r.color)));
    const msg = h('div', { class: 'gmsg' }), out = h('div', { class: 'gout' });
    const check = h('button', { class: 'btn small', onclick: verify }, 'Check my analysis');
    root.append(h('div', { class: 'glab' }, h('p', { class: 'muted', html: F(intro || 'Tap a group of words, then tap its job. Then press **Check**.') }), row, roles, h('div', { class: 'gcheck' }, check), msg, out));
    paint();
    function paint() {
      tiles.forEach((t, i) => {
        t.classList.toggle('sel', i === sel && !done);
        const k = state[i]; t.querySelector('.r').textContent = k ? ROLE_NAME[k] : '?';
        t.style.setProperty('--c', k ? ROLE[k].color : '#c4c8e6'); t.classList.toggle('set', !!k);
      });
    }
    function assign(k) {
      if (done) return;
      state[sel] = k; tiles[sel].classList.remove('bad');
      const nx = state.findIndex((v, i) => v == null && i !== sel); if (nx >= 0) sel = nx;
      msg.className = 'gmsg'; msg.textContent = ''; paint();
    }
    function verify() {
      if (done) return;
      if (state.some((v) => v == null)) { msg.className = 'gmsg bad'; msg.textContent = 'Give every group of words a job first.'; return; }
      const wrong = g.chunks.map((c, i) => (state[i] !== c.k ? i : -1)).filter((i) => i >= 0);
      tiles.forEach((t, i) => t.classList.toggle('bad', wrong.includes(i)));
      if (wrong.length) {
        mistakes++;
        msg.className = 'gmsg bad';
        msg.innerHTML = F(`🤔 ${g.chunks.length - wrong.length} of ${g.chunks.length} are right. Look again at ` + wrong.map((i) => `**« ${g.chunks[i].t} »**`).join(' and ') + ':<br>' + wrong.map((i) => `• ${ROLE[g.chunks[i].k].test}`).filter((v, i, a) => a.indexOf(v) === i).join('<br>'));
        return;
      }
      done = true; paint();
      msg.className = 'gmsg ok'; msg.textContent = '✅ Perfect analysis!';
      check.style.display = 'none'; roles.style.display = 'none';
      // the sheet's picture: GS | Prédicat (GV) | Comp. de P
      const boxes = []; let gv = null;
      g.chunks.forEach((c) => {
        if (c.k === 'GS' || c.k === 'CP') { gv = null; boxes.push({ kind: c.k, items: [c] }); }
        else { if (!gv) { gv = { kind: 'GV', items: [] }; boxes.push(gv); } gv.items.push(c); }
      });
      const title = { GS: 'GS', GV: 'Prédicat (GV)', CP: 'Comp. de P' };
      out.replaceChildren(h('div', { class: 'gboxes' }, ...boxes.map((b) => h('div', { class: 'gbox ' + b.kind }, h('b', {}, title[b.kind]), h('div', { class: 'gin' }, ...b.items.map((c) => withC(h('span', { class: 'gchip' }, c.t, h('small', {}, ROLE_NAME[c.k])), ROLE[c.k].color)))))),
        h('ul', { class: 'gdet' }, ...g.chunks.map((c) => h('li', { html: F(`**${c.t}** — ${c.det}`) }))));
      if (MC.award(WEEK, PAGE, taskId, 10, { mistakes })) MC.confetti(70);
      refreshSkills(true);
    }
  }

  /* the erase / move test */
  const TL = { erasedCP: false, erasedOther: false, movedCP: false };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const low = (c) => (c.proper ? c.t : c.t.charAt(0).toLowerCase() + c.t.slice(1));
  function testLab(root, sentences) {
    let si = 0, ti = 0;
    const bar = h('div', { class: 'chips2' }), tilesBox = h('div', { class: 'gsent' }), act = h('div', { class: 'chips2' }), res = h('div', { class: 'gtest' });
    const erase = h('button', { onclick: () => doErase() }, '✂ Erase it'), move = h('button', { onclick: () => doMove() }, '↔ Move it');
    act.append(erase, move);
    root.append(bar, tilesBox, act, res);
    const S = () => sentences[si];
    function drawBar() { bar.replaceChildren(...sentences.map((s, i) => chipBtn('« ' + s.chunks.map((c) => c.t).join(' ').slice(0, 34) + '… »', i === si, () => { si = i; ti = 0; res.replaceChildren(); draw(); }))); }
    function draw() {
      drawBar();
      tilesBox.replaceChildren(...S().chunks.map((c, i) => withC(h('button', { class: 'gtile set' + (i === ti ? ' sel' : ''), onclick: () => { ti = i; res.replaceChildren(); draw(); } }, h('span', { class: 'w' }, c.t)), '#c4c8e6')));
    }
    const verdict = (ok, html) => res.replaceChildren(h('div', { class: 'gres ' + (ok ? 'ok' : 'bad'), html: F(html) }));
    const WHYNOT = {
      GS: 'Without the subject nobody does the action: no sentence.',
      V: 'Without the verb there is no sentence.',
      CD: 'The verb is left without the thing it acts on (or the meaning changes). A CD cannot just disappear.',
      CI: 'It is tied to the verb by its preposition: take it away and the verb loses a piece (or the meaning changes). A CI is not free.',
      ATTR: 'After a verb of state the attribut says what the subject is like. Without it the sentence is unfinished.',
    };
    function doErase() {
      const cs = S().chunks, c = cs[ti];
      if (c.k === 'CP') {
        const rest = cs.filter((_, i) => i !== ti); TL.erasedCP = true;
        verdict(true, `✅ **« ${cap(rest.map((x, i) => (i === 0 ? x.t : x.t)).join(' '))}. »** is still a complete, correct sentence.<br>It can be erased → a **Comp. de P**.`);
      } else { TL.erasedOther = true; verdict(false, `❌ Take away **« ${c.t} »** and the sentence breaks.<br>${WHYNOT[c.k]}`); }
    }
    function doMove() {
      const cs = S().chunks, c = cs[ti];
      if (c.k === 'CP') {
        const rest = cs.filter((_, i) => i !== ti); let txt;
        if (ti === 0) txt = cap(rest.map((x, i) => (i === 0 ? low(x) : x.t)).join(' ')) + ' ' + low(c) + '.';
        else txt = cap(c.t) + ', ' + rest.map((x, i) => (i === 0 ? low(x) : x.t)).join(' ') + '.';
        TL.movedCP = true; verdict(true, `✅ **« ${txt} »** — it moves freely and the sentence still works.<br>It can be moved → a **Comp. de P**.`);
      } else verdict(false, `❌ **« ${c.t} »** is not free to travel: it belongs to the verb or to the subject, and moving it breaks the sentence or its meaning.`);
    }
    draw();
  }


  /* ------------------------------------------------------------ the sheet's sentences */
  const GRAM = {
    1: { chunks: [
      { k: 'GS', t: 'Le mari de la sœur de Jeanne', det: 'GN: *Le* (déterminant) + *mari* (noyau) + *de la sœur de Jeanne* (complément du nom, GPrép — inside it: the GN *la sœur* with its own complément du nom *de Jeanne*).' },
      { k: 'V', t: 'arrivera', det: 'verb (futur simple). *Arriver* needs no complement here.' },
      { k: 'CP', t: 'demain', det: 'GAdv of time. Erase it ✓ move it ✓ → Comp. de P.' }] },
    2: { chunks: [
      { k: 'GS', t: 'Ces deux voitures', det: 'GN: *Ces deux* (déterminants) + *voitures* (noyau).' },
      { k: 'V', t: 'dépassaient', det: 'verb (imparfait).' },
      { k: 'CD', t: 'la limite de vitesse', det: 'CD (« dépassaient quoi ? »). GN: *la* + *limite* (noyau) + *de vitesse* (complément du nom).' },
      { k: 'CP', t: 'par 50 km/h', det: 'GPrép that says by how much. Erase it: « Ces deux voitures dépassaient la limite de vitesse. » is still complete → Comp. de P.' }] },
    3: { chunks: [
      { k: 'GS', t: 'Les quatre étudiantes du cours de grammaire qu’a rencontrées Marie', det: 'GN: *Les quatre* + *étudiantes* (noyau) + *du cours de grammaire* (complément du nom) + *qu’a rencontrées Marie* (complément du nom: subordonnée relative; *que* = les étudiantes, CD placed before the verb, so *rencontrées* agrees).' },
      { k: 'V', t: 'sont', det: 'verb of state (être).' },
      { k: 'ATTR', t: 'heureuses', det: 'GAdj: attribut du sujet (it says what the students are like).' }] },
    4: { chunks: [
      { k: 'GS', t: 'Nous', det: 'GPron (a pronoun group).' },
      { k: 'V', t: 'avons appris', det: 'verb (passé composé: auxiliary *avons* + participle *appris*).' },
      { k: 'CD', t: 'la mauvaise nouvelle', det: 'CD (« appris quoi ? »). GN: *la* + *mauvaise* (complément du nom, GAdj) + *nouvelle* (noyau).' },
      { k: 'CI', t: 'à Marie', det: 'CI (« à qui ? »): GPrép tied to the verb *apprendre quelque chose à quelqu’un*.' },
      { k: 'CP', t: 'ce jour-là', det: 'GN of time. Erase it ✓ move it ✓ (« Ce jour-là, nous avons appris … ») → Comp. de P.' }] },
  };
  const TEST_SENTENCES = [GRAM[1], GRAM[2], GRAM[3]];
  function missionsGram() {
    testLab($('#test-lab'), TEST_SENTENCES);
    guided('#test-steps', 's9.test', {
      finale: '🎉 A <b>Comp. de P</b> can be erased and moved. A GS, a verb, a CD, a CI or an attribut cannot.',
      steps: [
        { type: 'action', q: 'In « Le mari de la sœur de Jeanne arrivera **demain** », select **demain** and press **Erase it**. Is the sentence still good?', btn: 'I tried it', check: () => TL.erasedCP || 'Select « demain » in the lab, then press ✂ Erase it.', ok: 'Yes — still a complete sentence.' },
        { type: 'action', q: 'Now select **demain** and press **Move it**.', btn: 'I tried it', check: () => TL.movedCP || 'Select « demain », then press ↔ Move it.', ok: '« Demain, le mari … arrivera. » works too.' },
        { type: 'action', q: 'Try the same on **another** group (for example the verb or the GS). Does it still work?', btn: 'I tried it', check: () => TL.erasedOther || 'Select another group (not « demain ») and press ✂ Erase it.', ok: 'No — the sentence breaks. Only the Comp. de P passes both tests.' },
        pick('A group that can be **erased and moved** is a…', ['Comp. de P', 'CD', 'GS'], 0, '**Comp. de P**.', { 1: 'A CD cannot be erased: the verb needs it.', 2: 'Without the subject there is no sentence.' }),
      ] });
    labeler($('#g1'), GRAM[1], 's9.g1');
    labeler($('#g2'), GRAM[2], 's9.g2');
    labeler($('#g3'), GRAM[3], 's9.g3');
    labeler($('#g4'), GRAM[4], 's9.g4');
  }

  labGap(); missionsGap(); labLift(); labLife(); labTemp(); missionsRev(); missionsGram();
  refreshSkills(false);
})();
