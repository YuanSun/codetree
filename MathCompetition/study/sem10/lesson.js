/* Sem 10 lesson — angle lab, complementary / supplementary, pair hunt, unknown angles, analyse grammaticale.
 * Each lab = something to play with + a "guided" worked example where YOU do each step. */
(function () {
  'use strict';
  const { h, $, $$ } = MC;
  const WEEK = 'sem10', PAGE = 'lesson';
  const F = (s) => MC.fmt(s);
  const S = (tag, attrs, ...kids) => MC.svg(tag, attrs, ...kids);
  const sg = (n) => { const v = Math.round(n * 100) / 100; return v < 0 ? '−' + Math.abs(v) : String(v); };

  $$('.mission .ask, .mission .orig, .nova .say, .big-idea small').forEach((el) => { el.innerHTML = MC.fmt(el.innerHTML); });

  /* ------------------------------------------------------------ badges / progress */
  const SKILLS = {
    vocab: { label: 'Angle words', emoji: '📐', color: '#3b82f6', tasks: ['s10.lab', 's10.comp'] },
    pairs: { label: 'Pairs',       emoji: '🔍', color: '#8b5cf6', tasks: ['s10.altext', 's10.altint', 's10.corr', 's10.vert', 's10.why'] },
    find:  { label: 'Find & explain', emoji: '🧮', color: '#f59e0b', tasks: ['s10.find'] },
    gram:  { label: 'Analyse',     emoji: '🧩', color: '#ec4899', tasks: ['s10.test', 's10.g5', 's10.g6', 's10.g7', 's10.g8', 's10.g9'] },
  };
  const BADGE_TEXT = {
    vocab: 'Opposite, adjacent, corresponding, alternate — and 90° / 180° pairs. Angle words badge!',
    pairs: 'You can name every pair of angles made by a secant. Pairs badge!',
    find: 'Name the pair, then decide: equal or 180°. Find & explain badge!',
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
    const sync = () => { out.textContent = `${sg(+inp.value)}${unit ? unit : ''}`; };
    inp.oninput = () => { sync(); onInput(+inp.value); }; sync();
    return { row: h('div', { class: 'slider' }, h('span', {}, label), inp, out), inp, sync };
  };
  const pill = (t, cls) => h('span', { class: 'pill' + (cls ? ' ' + cls : ''), html: F(t) });
  const chipBtn = (text, on, fn, extra) => h('button', Object.assign({ class: on ? 'on' : '', onclick: fn }, extra || {}), text);

  /* ------------------------------------------------------------ angle geometry (math degrees, y up) */
  const dir = (a) => [Math.cos((a * Math.PI) / 180), -Math.sin((a * Math.PI) / 180)];
  const meet = (p, u, q, v) => { const det = u[0] * -v[1] - u[1] * -v[0], t = ((q[0] - p[0]) * -v[1] - (q[1] - p[1]) * -v[0]) / det; return [p[0] + t * u[0], p[1] + t * u[1]]; };
  const wedgeRays = (pos, th, ph) => ({ UR: [th, ph], UL: [ph, th + 180], LL: [th + 180, ph + 180], LR: [ph + 180, th + 360] }[pos]);
  const bisector = (pos, th, ph) => { const [a, b] = wedgeRays(pos, th, ph); return (a + b) / 2; };
  const sector = (P, r, a1, a2) => { const p1 = [P[0] + r * dir(a1)[0], P[1] + r * dir(a1)[1]], p2 = [P[0] + r * dir(a2)[0], P[1] + r * dir(a2)[1]]; return `M${P[0]} ${P[1]} L${p1[0]} ${p1[1]} A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 0 ${p2[0]} ${p2[1]} Z`; };
  const OPP = { UL: 'LR', LR: 'UL', UR: 'LL', LL: 'UR' };
  // structure of an angle = [secant, line, position]; the classifier is shared by the lab and the hunts
  function kindOf(A, B) {
    if (A[0] !== B[0] || (A[1] === B[1] && A[2] === B[2])) return 'none';
    if (A[1] === B[1]) return OPP[A[2]] === B[2] ? 'vertical' : 'adjacent';
    const t = A[1] === 'top' ? A : B, b = A[1] === 'top' ? B : A;
    if (t[2] === b[2]) return 'corr';
    if ((t[2] === 'LL' && b[2] === 'UR') || (t[2] === 'LR' && b[2] === 'UL')) return 'altint';
    if ((t[2] === 'UL' && b[2] === 'LR') || (t[2] === 'UR' && b[2] === 'LL')) return 'altext';
    return 'other';
  }
  const KIND_NAME = { vertical: 'vertically opposite (opposés par le sommet)', adjacent: 'adjacent', corr: 'corresponding (correspondants)', altint: 'alternate-interior (alternes-internes)', altext: 'alternate-exterior (alternes-externes)' };
  const KIND_WHY = { vertical: 'they face each other at the same crossing', adjacent: 'they sit side by side at the same crossing', corr: 'same corner at the two crossings', altint: 'between the lines, on opposite sides of the secant', altext: 'outside the lines, on opposite sides of the secant' };
  const NUMS = {};
  [['L', 'top', [1, 2, 5, 6]], ['L', 'bot', [9, 10, 13, 14]], ['R', 'top', [3, 4, 7, 8]], ['R', 'bot', [11, 12, 15, 16]]].forEach(([sec, line, ns]) => ['UL', 'UR', 'LL', 'LR'].forEach((pos, i) => { NUMS[ns[i]] = [sec, line, pos]; }));
  const LETTERS = { a: ['S', 'top', 'UR'], b: ['S', 'top', 'UL'], c: ['S', 'top', 'LL'], d: ['S', 'top', 'LR'], e: ['S', 'bot', 'UR'], f: ['S', 'bot', 'UL'], g: ['S', 'bot', 'LL'], h: ['S', 'bot', 'LR'] };

  /* ============================================================== 1 · angle lab (page 5) */
  const AL = { phi: 65, tilt: 0, kind: 'vertical', pair: 0 };
  const PAIRS = { vertical: ['a-c', 'b-d', 'e-g', 'f-h'], adjacent: ['a-b', 'b-c', 'c-d', 'd-a', 'e-f', 'f-g', 'g-h', 'h-e'], corr: ['a-e', 'd-h', 'b-f', 'c-g'], altint: ['c-e', 'd-f'], altext: ['b-h', 'a-g'] };
  const KIND_BTN = { vertical: 'opposés par le sommet', adjacent: 'adjacents', corr: 'correspondants', altint: 'alternes-internes', altext: 'alternes-externes' };
  const measureOf = (l) => { const [, line, pos] = LETTERS[l], alpha = line === 'top' ? AL.phi : AL.phi - AL.tilt; return pos === 'UR' || pos === 'LL' ? alpha : 180 - alpha; };
  function labAngles() {
    const root = $('#ang-lab'), box = h('div', { class: 'angbox' }), out = h('div', { class: 'readout' }), pairBox = h('div', { class: 'chips2' });
    const sphi = slider('Secant: angle a', 35, 145, 1, AL.phi, '°', (v) => { AL.phi = v; draw(); }), stilt = slider('Tilt d₂ (0 = parallel to d₁)', -15, 15, 1, AL.tilt, '°', (v) => { AL.tilt = v; draw(); });
    const kinds = h('div', { class: 'chips2' }, ...Object.keys(KIND_BTN).map((k) => chipBtn(KIND_BTN[k], k === AL.kind, () => { AL.kind = k; AL.pair = 0; draw(); }, { 'data-kind': k })));
    root.append(sphi.row, stilt.row, kinds, pairBox, box, out);
    function draw() {
      [...kinds.children].forEach((b) => b.classList.toggle('on', b.dataset.kind === AL.kind));
      pairBox.replaceChildren(...PAIRS[AL.kind].map((p, i) => chipBtn(p.replace('-', ' – '), i === AL.pair, () => { AL.pair = i; draw(); }, { 'data-pair': p })));
      const W = 560, H = 300, y1 = 95, y2 = 210, ph = AL.phi, t2 = AL.tilt, v = dir(ph), u2 = dir(t2), x1 = Math.max(150, Math.min(420, 280 + 57.5 / Math.tan((ph * Math.PI) / 180)));
      const S1 = [x1, y1], P2 = [280, y2], S2 = meet(S1, v, P2, u2), parts = [];
      parts.push(S('line', { x1: 20, y1, x2: 540, y2: y1, stroke: '#1b1f5e', 'stroke-width': 3, 'stroke-linecap': 'round' }), S('line', { x1: P2[0] - 260 * u2[0], y1: P2[1] - 260 * u2[1], x2: P2[0] + 260 * u2[0], y2: P2[1] + 260 * u2[1], stroke: '#1b1f5e', 'stroke-width': 3, 'stroke-linecap': 'round' }));
      parts.push(S('line', { x1: S1[0] + 85 * v[0], y1: S1[1] + 85 * v[1], x2: S2[0] - 85 * v[0], y2: S2[1] - 85 * v[1], stroke: '#3a43b8', 'stroke-width': 3, 'stroke-linecap': 'round' }), S('text', { x: 536, y: y1 - 8, 'text-anchor': 'end', 'font-size': 14, fill: '#666d96' }, 'd₁'), S('text', { x: P2[0] + 255 * u2[0], y: P2[1] + 255 * u2[1] - 10, 'text-anchor': 'end', 'font-size': 14, fill: '#666d96' }, 'd₂'));
      const [l1, l2] = PAIRS[AL.kind][AL.pair].split('-'), cols = { [l1]: '#ffc83d', [l2]: '#6d83f2' };
      const P = { top: S1, bot: S2 };
      Object.entries(LETTERS).forEach(([l, [, line, pos]]) => {
        const th = line === 'top' ? 0 : t2, [a1, a2] = wedgeRays(pos, th, ph), c = P[line];
        if (cols[l]) parts.push(S('path', { d: sector(c, 38, a1, a2), fill: cols[l], 'fill-opacity': 0.5, stroke: cols[l], 'stroke-width': 2 }));
      });
      Object.entries(LETTERS).forEach(([l, [, line, pos]]) => {
        const th = line === 'top' ? 0 : t2, bi = bisector(pos, th, ph), c = P[line], m = measureOf(l), r = 24 + (m < 60 ? 14 : 0), d = dir(bi), on = !!cols[l];
        parts.push(S('text', { x: c[0] + r * d[0], y: c[1] + r * d[1] + 5, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 800, fill: '#1d2150', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke' }, l));
        if (on) { const r2 = 62, e = dir(bi); parts.push(S('text', { x: c[0] + r2 * e[0], y: c[1] + r2 * e[1] + 5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: cols[l] === '#ffc83d' ? '#a66a00' : '#3a43b8', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke' }, `${Math.round(m)}°`)); }
      });
      box.replaceChildren(S('svg', { viewBox: `0 0 ${W} ${H}`, class: 'angfig' }, ...parts));
      const m1 = measureOf(l1), m2 = measureOf(l2), par = t2 === 0;
      const eq = Math.abs(m1 - m2) < 0.5;
      let rel;
      if (AL.kind === 'adjacent') rel = pill(`${l1} + ${l2} = ${Math.round(m1)}° + ${Math.round(m2)}° = <b>${Math.round(m1 + m2)}°</b> → always supplementary`, 'good');
      else if (AL.kind === 'vertical') rel = pill(`${l1} = ${Math.round(m1)}° and ${l2} = ${Math.round(m2)}° → <b>always equal</b>`, 'good');
      else rel = pill(`${l1} = ${Math.round(m1)}° and ${l2} = ${Math.round(m2)}° → ` + (eq ? '<b>equal ✅</b>' : '<b>not equal ❌</b>'), eq ? 'good' : 'hot');
      const row = (ls) => pill(ls.map((x) => `<b>${x}</b> ${Math.round(measureOf(x))}°`).join(' &nbsp;·&nbsp; '));
      MC.fill(out, rel, pill(par ? 'd₁ ∥ d₂ ✅ parallel' : `d₂ is tilted by ${sg(t2)}° → <b>not parallel</b>`, par ? 'good' : 'hot'),
        ['corr', 'altint', 'altext'].includes(AL.kind) ? pill(par ? 'Parallel lines: these pairs are equal.' : 'Not parallel: the equality is lost.') : null, row(['a', 'b', 'c', 'd']), row(['e', 'f', 'g', 'h']));
    }
    draw();
    guided('#ang-steps', 's10.lab', {
      finale: '🎉 With <b>parallel</b> lines: a = c = e = g = 65° and b = d = f = h = 115°. Opposite angles are always equal, adjacent ones always add to 180°, and the equal pairs between the lines need d₁ ∥ d₂.',
      steps: [
        { type: 'action', q: 'Set **angle a to 65°** and keep **d₂ parallel to d₁** (tilt 0).', btn: 'It is set', check: () => (AL.phi === 65 && AL.tilt === 0) || (AL.tilt !== 0 ? 'Put the tilt slider back to 0 so that d₁ ∥ d₂.' : 'Move the “angle a” slider to 65°.'), ok: 'a = 65°, d₁ ∥ d₂.' },
        num('Angle **c** is opposite to a (opposés par le sommet). c =', 65, '**65°** — opposite angles are equal.', 'Press “opposés par le sommet” and look at the pair a – c.'),
        num('Angle **b** is next to a on the straight line (adjacent). b =', 115, '**115°** — adjacent angles add up to 180°.', '180° − 65°.'),
        num('Angle **e** is in the same corner as a, on the lower line (correspondants). e =', 65, '**65°**.', 'Press “correspondants” and look at the pair a – e.'),
        num('Angle **h** corresponds to d (d = 115°). h =', 115, '**115°**.', 'd and h are in the same corner (down-right).'),
        pick('a = e (and c = g …) **only because**…', ['they are opposite angles', 'd₁ ∥ d₂ (the lines are parallel)', 'a is smaller than 90°'], 1, 'Only because **d₁ ∥ d₂**.', { 0: 'a and e are NOT opposite: they are at different crossings.', 2: 'The size does not matter: it works for every angle.' }),
        { type: 'action', q: 'Now **tilt d₂** with the slider (any amount) and look at the pair a – e again.', btn: 'I tilted it', check: () => (AL.tilt !== 0 && AL.kind === 'corr') || (AL.kind !== 'corr' ? 'Press “correspondants” first, then tilt d₂.' : 'Move the tilt slider away from 0.'), ok: 'a and e are no longer equal.' },
        pick('When the lines are **not parallel**, corresponding angles are…', ['still equal', 'no longer equal'], 1, '**No longer equal.** The equalities need parallel lines.', { 0: 'Look at the readout: a ≠ e now.' }),
      ] });
  }

  /* ============================================================== 2 · complementary / supplementary */
  const CS = { x: 34 };
  function labCompSupp() {
    const root = $('#cs-lab'), box = h('div', { class: 'angbox' }), out = h('div', { class: 'readout' });
    const sx = slider('Angle', 5, 175, 1, CS.x, '°', (v) => { CS.x = v; draw(); });
    const presets = h('div', { class: 'chips2' }, ...[[34, '34°'], [50, '50°'], [72, '72°'], [90, '90°'], [137, '137°']].map(([v, t]) => chipBtn(t, false, () => { CS.x = v; sx.inp.value = v; sx.sync(); draw(); })));
    root.append(presets, sx.row, box, out);
    function draw() {
      const x = CS.x, O = [280, 215], W = 560, H = 250, ray = (a, r) => [O[0] + r * dir(a)[0], O[1] + r * dir(a)[1]], parts = [];
      const arcP = (r, a1, a2, fill, stroke) => S('path', { d: sector(O, r, a1, a2), fill: fill || 'none', 'fill-opacity': 0.5, stroke: stroke || fill, 'stroke-width': 2 });
      parts.push(arcP(70, 0, x, '#3b82f6'));
      if (x < 90) parts.push(arcP(100, x, 90, '#17b26a'));
      parts.push(arcP(130, x, 180, '#f59e0b'));
      parts.push(S('line', { x1: 30, y1: O[1], x2: 530, y2: O[1], stroke: '#1b1f5e', 'stroke-width': 3, 'stroke-linecap': 'round' }), S('line', { x1: O[0], y1: O[1], x2: ray(90, 190)[0], y2: ray(90, 190)[1], stroke: '#9aa0c8', 'stroke-width': 2, 'stroke-dasharray': '5 5' }));
      const e = ray(x, 200);
      parts.push(S('line', { x1: O[0], y1: O[1], x2: e[0], y2: e[1], stroke: '#3a43b8', 'stroke-width': 4, 'stroke-linecap': 'round' }));
      const lab = (a, r, t, col) => { const p = ray(a, r); return S('text', { x: p[0], y: p[1] + 5, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 800, fill: col, stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke' }, t); };
      parts.push(lab(x / 2, 48, `${x}°`, '#1d4ed8'));
      if (x < 90) parts.push(lab((x + 90) / 2, 82, `${90 - x}°`, '#0c7a47'));
      parts.push(lab((x + 180) / 2, 150, `${180 - x}°`, '#a64b00'));
      box.replaceChildren(S('svg', { viewBox: `0 0 ${W} ${H}`, class: 'angfig' }, ...parts));
      const kind = x < 90 ? 'acute (aigu): less than 90°' : x === 90 ? 'right (droit): exactly 90°' : 'obtuse (obtus): more than 90°';
      MC.fill(out, pill(`${x}° is <b>${kind}</b>`), x < 90 ? pill(`complement: 90° − ${x}° = <b>${90 - x}°</b>`, 'good') : pill(x === 90 ? 'complement: 0° (it is already a right angle)' : 'no complement (the angle is already bigger than 90°)'), pill(`supplement: 180° − ${x}° = <b>${180 - x}°</b>`, 'good'));
    }
    draw();
    guided('#cs-steps', 's10.comp', {
      finale: '🎉 <b>Complementary → 90°</b> (a corner) · <b>supplementary → 180°</b> (a straight line). 34° + 56° = 90°, 50° + 130° = 180°.',
      steps: [
        num('The sheet: **34°** and its complement. 90° − 34° =', 56, '**56°** (the picture with A, B, C and E, F, G).', '90 − 34.'),
        num('The sheet: **50°** and its supplement. 180° − 50° =', 130, '**130°** (the picture with H, I, J and K, L, M).', '180 − 50.'),
        num('The **complement** of 72° is', 18, '**18°**.', '90 − 72.'),
        num('The **supplement** of 72° is', 108, '**108°**.', '180 − 72.'),
        pick('An angle of **137°** is…', ['acute', 'right', 'obtuse'], 2, '**Obtuse**: bigger than 90°.', { 0: 'Acute means smaller than 90°.', 1: 'A right angle is exactly 90°.' }),
      ] });
  }

  /* ============================================================== 3 · pair hunt (Exercice 1) */
  const PALETTE = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];
  function hunt(mount, kind, total, taskId, title) {
    const root = $(mount), fig = $('#tpl-fig').content.firstElementChild.cloneNode(true);
    const found = [], msg = h('div', { class: 'gmsg' }), list = h('div', { class: 'chips2 found' }), count = h('div', { class: 'readout' });
    let first = null, mistakes = 0, done = false;
    root.append(h('div', { class: 'glab' }, h('p', { class: 'muted', html: F(`Tap **two** numbers to make a pair. Find all **${total}** pairs of **${title}** angles.`) }), fig, count, msg, list));
    const label = (n) => fig.querySelector(`.al[data-n="${n}"]`);
    const paint = () => MC.fill(count, pill(`${found.length} / ${total} pairs found`, found.length === total ? 'good' : ''));
    paint();
    $$('.al', fig).forEach((el) => el.addEventListener('click', () => {
      if (done) return;
      const n = +el.dataset.n;
      if (first === null) { first = n; el.classList.add('sel'); msg.className = 'gmsg'; msg.textContent = `∠${n} selected — now tap its partner.`; return; }
      const a = first, b = n; label(a).classList.remove('sel'); first = null;
      if (a === b) { msg.className = 'gmsg'; msg.textContent = 'Pick a different number for the partner.'; return; }
      const k = kindOf(NUMS[a], NUMS[b]), key = [Math.min(a, b), Math.max(a, b)].join('-');
      if (k === kind) {
        if (found.includes(key)) { msg.className = 'gmsg bad'; msg.textContent = `You already have ${a} and ${b}.`; return; }
        found.push(key); const col = PALETTE[(found.length - 1) % PALETTE.length];
        [a, b].forEach((x) => { label(x).style.fill = col; label(x).classList.add('found'); });
        list.append(h('span', { class: 'pill', style: { background: col, color: '#fff' } }, `${a} – ${b}`));
        msg.className = 'gmsg ok'; msg.textContent = `✅ ${a} and ${b}: ${KIND_NAME[kind]} — ${KIND_WHY[kind]}.`; paint();
        if (found.length === total) {
          done = true; msg.textContent += ` 🎉 All ${total} pairs found!`;
          if (MC.award(WEEK, PAGE, taskId, 10, { mistakes })) MC.confetti(70);
          refreshSkills(true);
        }
      } else {
        mistakes++; msg.className = 'gmsg bad';
        msg.textContent = k === 'none' ? `🤔 ${a} and ${b} are on different secants (or the same angle): a pair needs one secant.` : k === 'other' ? `🤔 ${a} and ${b} are not one of the named pairs.` : `🤔 ${a} and ${b} are ${KIND_NAME[k]} — ${KIND_WHY[k]}. We want ${KIND_NAME[kind]}.`;
      }
    }));
  }
  function missionsHunt() {
    hunt('#hunt-altext', 'altext', 4, 's10.altext', 'alternate-exterior');
    hunt('#hunt-altint', 'altint', 4, 's10.altint', 'alternate-interior');
    hunt('#hunt-corr', 'corr', 8, 's10.corr', 'corresponding');
    hunt('#hunt-vert', 'vertical', 8, 's10.vert', 'vertically opposite');
    guided('#why-steps', 's10.why', {
      finale: '🎉 Corresponding and alternate angles are equal <b>because d₁ ∥ d₂</b> — so no protractor is needed.',
      steps: [
        pick('**e)** ∠4 and ∠12 are…', ['vertically opposite', 'corresponding', 'alternate-exterior'], 1, '**Corresponding**: ∠4 is up-right on d₁ and ∠12 is up-right on d₂.', { 0: 'They are at different crossings.', 2: 'Look at the corners: both are up-right.' }),
        pick('So ∠4 and ∠12 are congruent because…', ['they are corresponding angles and d₁ ∥ d₂', 'they are both obtuse', 'they are adjacent'], 0, 'Corresponding angles on **parallel** lines are equal.', { 1: 'Two obtuse angles can differ (100° and 130°).', 2: 'Adjacent angles add up to 180°; they are not neighbours.' }),
        pick('**f)** ∠4 and ∠15 are…', ['corresponding', 'alternate-interior', 'alternate-exterior'], 2, '**Alternate-exterior**: ∠4 is above d₁, ∠15 is below d₂, on opposite sides of the secant.', { 0: '∠4 is up-right, ∠15 is down-left.', 1: 'Both are outside the two lines.' }),
        pick('So ∠4 and ∠15 are congruent because…', ['they are alternate-exterior angles and d₁ ∥ d₂', 'they are vertically opposite', 'they add up to 90°'], 0, 'Alternate-exterior angles on **parallel** lines are equal.', { 1: 'They are at different crossings.', 2: 'Nothing says they add up to 90°.' }),
      ] });
  }

  /* ============================================================== 4 · unknown angles (Exercice 2) */
  function missionsFind() {
    guided('#find-steps', 's10.find', {
      finale: '🎉 <b>∠7 = 65°, ∠12 = 65°, ∠2 = 120°, ∠5 = 120°</b>. Name the pair, then decide: equal (opposite, corresponding, alternate) or 180° (adjacent).',
      steps: [
        pick('∠7 and ∠4 (= 65°) are…', ['vertically opposite', 'corresponding', 'alternate-interior'], 0, '**Vertically opposite**: same crossing, opposite corners.', { 1: 'Corresponding angles are at different crossings.', 2: 'They are at the same crossing.' }),
        num('So **m∠7** =', 65, '**65°**, because opposite angles are equal.', 'Same size as ∠4.'),
        pick('∠12 and ∠4 (= 65°) are…', ['vertically opposite', 'corresponding', 'adjacent'], 1, '**Corresponding** (both up-right), and d₁ ∥ d₂.', { 0: 'They are at different crossings.', 2: 'They are far apart.' }),
        num('So **m∠12** =', 65, '**65°**, because corresponding angles on parallel lines are equal.', 'Same size as ∠4.'),
        pick('∠2 and ∠13 (= 120°) are…', ['alternate-exterior', 'corresponding', 'adjacent'], 0, '**Alternate-exterior**: ∠2 above d₁, ∠13 below d₂, opposite sides of the secant.', { 1: '∠2 is up-right, ∠13 is down-left.', 2: 'They are at different crossings.' }),
        num('So **m∠2** =', 120, '**120°**, because alternate-exterior angles on parallel lines are equal.', 'Same size as ∠13.'),
        pick('∠5 and ∠2 (= 120°) are…', ['vertically opposite', 'adjacent', 'alternate-interior'], 0, '**Vertically opposite** at the top crossing (∠5 is also corresponding to ∠13).', { 1: 'Adjacent angles are side by side; ∠5 and ∠2 are in opposite corners.', 2: 'They are at the same crossing.' }),
        num('So **m∠5** =', 120, '**120°**.', 'Same size as ∠2.'),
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


  /* ------------------------------------------------------------ the sheet's sentences (5–9) */
  const GRAM = {
    5: { chunks: [
      { k: 'GS', t: 'Les quatre étudiantes du cours de grammaire qu’a rencontrées Marie', det: 'GN: *Les quatre* + *étudiantes* (noyau) + *du cours de grammaire* (complément du nom) + *qu’a rencontrées Marie* (complément du nom: subordonnée relative; *que* = les étudiantes, so *rencontrées* agrees).' },
      { k: 'V', t: 'sont', det: 'verb of state (être).' },
      { k: 'ATTR', t: 'heureuses', det: 'GAdj: attribut du sujet.' }] },
    6: { chunks: [
      { k: 'GS', t: 'Le petit frère de Roland', det: 'GN: *Le* + *petit* (complément du nom, GAdj) + *frère* (noyau) + *de Roland* (complément du nom, GPrép).' },
      { k: 'V', t: 'buvait', det: 'verb (imparfait).' },
      { k: 'CD', t: 'du lait très froid', det: 'CD (« buvait quoi ? »). GN: *du* + *lait* (noyau) + *très froid* (complément du nom, GAdj).' }] },
    7: { chunks: [
      { k: 'GS', t: 'Ces arbres devant la maison', det: 'GN: *Ces* + *arbres* (noyau) + *devant la maison* (complément du nom, GPrép).' },
      { k: 'V', t: 'appartiennent', det: 'verb (présent).' },
      { k: 'CI', t: 'à la ville', det: 'CI (« à qui ? »): *appartenir à quelqu’un*.' },
      { k: 'CP', t: 'depuis l’adoption de la nouvelle loi', det: 'GPrép of time. Erase it ✓ move it ✓. Inside: *adoption* (noyau) + *de la nouvelle loi* (complément du nom) → Comp. de P.' }] },
    8: { chunks: [
      { k: 'CP', t: 'Après la période d’examens', det: 'GPrép of time, placed first. Inside: *période* (noyau) + *d’examens* (complément du nom) → Comp. de P.' },
      { k: 'GS', t: 'des étudiants', det: 'GN: *des* + *étudiants* (noyau).' },
      { k: 'V', t: 'ont rendu', det: 'verb (passé composé: auxiliary *ont* + participle *rendu*).' },
      { k: 'CD', t: 'leur carte', det: 'CD (« ont rendu quoi ? »).' },
      { k: 'CI', t: 'au collège', det: 'CI: GPrép (*à + le*) tied to the verb.' }] },
    9: { chunks: [
      { k: 'GS', t: 'Martin', proper: true, det: 'GN (a proper noun).' },
      { k: 'V', t: 'semble', det: 'verb of state (like être): it takes an attribut.' },
      { k: 'ATTR', t: 'très content du résultat de son équipe de hockey favorite', det: 'GAdj: *très* (adverb) + *content* (noyau) + *du résultat de son équipe de hockey favorite* (complément de l’adjectif).' }] },
  };
  const TEST_SENTENCES = [GRAM[7], GRAM[8], GRAM[9]];
  function missionsGram() {
    testLab($('#test-lab'), TEST_SENTENCES);
    guided('#test-steps', 's10.test', {
      finale: '🎉 Only a <b>Comp. de P</b> passes both tests. In « Martin semble … » nothing can be erased: no Comp. de P.',
      steps: [
        { type: 'action', q: 'In « Ces arbres … appartiennent à la ville **depuis l’adoption de la nouvelle loi** » select the last group and press **Erase it**.', btn: 'I tried it', check: () => TL.erasedCP || 'Select « depuis l’adoption de la nouvelle loi », then press ✂ Erase it.', ok: '« Ces arbres devant la maison appartiennent à la ville. » is still complete.' },
        { type: 'action', q: 'Now press **Move it** on the same group.', btn: 'I tried it', check: () => TL.movedCP || 'Select « depuis l’adoption … », then press ↔ Move it.', ok: '« Depuis l’adoption de la nouvelle loi, ces arbres appartiennent à la ville. » ✓' },
        { type: 'action', q: 'Try erasing **another** group (for example « à la ville »).', btn: 'I tried it', check: () => TL.erasedOther || 'Select another group and press ✂ Erase it.', ok: 'It does not pass: « à la ville » belongs to the verb (a CI).' },
        pick('In « Martin semble très content du résultat de son équipe de hockey favorite », how many **Comp. de P** are there?', ['none', 'one', 'two'], 0, '**None**: every group is needed (GS, verb, attribut).', { 1: 'Try the erase test on each group: all of them break the sentence.', 2: 'Try the erase test on each group: all of them break the sentence.' }),
      ] });
    labeler($('#g5'), GRAM[5], 's10.g5', 'This is sentence 3 of Sem 9 again — try it from memory. Tap a group of words, then its job, then **Check**.');
    labeler($('#g6'), GRAM[6], 's10.g6');
    labeler($('#g7'), GRAM[7], 's10.g7');
    labeler($('#g8'), GRAM[8], 's10.g8');
    labeler($('#g9'), GRAM[9], 's10.g9');
  }

  labAngles(); labCompSupp(); missionsHunt(); missionsFind(); missionsGram();
  refreshSkills(false);
})();
