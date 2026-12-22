/* AMC 8 2025 — diagrams redrawn. Registered in MC.widgets; `figure` shows in the question, `explorer` after solving. */
(function () {
  'use strict';
  const { h, range, svg } = MC, { S, T, P, L, R, C, path, arrow, INK, MUTED, LINE, FILL, PALE } = MC.draw;
  const it = { 'font-style': 'italic', 'font-family': 'Georgia, serif', 'font-size': 17 };
  const pill = (html, cls) => h('span', { class: 'pill' + (cls ? ' ' + cls : ''), html });

  /* Q1 */
  MC.widgets.star = (el) => {
    const u = 50, m = (a) => a.map(([x, y]) => [6 + x * u, 6 + y * u]), kids = [R(6, 6, 4 * u, 4 * u)];
    const dark = [[[1, 0], [1, 1], [2, 1]], [[0, 3], [1, 3], [1, 2]], [[4, 1], [3, 1], [3, 2]], [[3, 4], [3, 3], [2, 3]], [[1, 1], [2, 1], [2, 2]], [[3, 1], [3, 2], [2, 2]], [[1, 3], [1, 2], [2, 2]], [[3, 3], [2, 3], [2, 2]]];
    const light = [[[3, 0], [3, 1], [2, 1]], [[0, 1], [1, 1], [1, 2]], [[4, 3], [3, 3], [3, 2]], [[1, 4], [1, 3], [2, 3]], [[1, 1], [1, 2], [2, 2]], [[3, 1], [2, 1], [2, 2]], [[1, 3], [2, 3], [2, 2]], [[3, 3], [3, 2], [2, 2]]];
    dark.forEach((t) => kids.push(P(m(t), { fill: FILL, 'stroke-width': 1.5 }))); light.forEach((t) => kids.push(P(m(t), { fill: PALE, 'stroke-width': 1.5 })));
    for (let k = 1; k < 4; k++) kids.push(L(6 + k * u, 6, 6 + k * u, 6 + 4 * u, { 'stroke-width': 1 }), L(6, 6 + k * u, 6 + 4 * u, 6 + k * u, { 'stroke-width': 1 }));
    el.append(S(212, 212, 240, kids));
  };

  /* Q2: simple line versions of the six numerals, each standing on (x, y) */
  const G = {
    bird: (x, y) => svg('g', { transform: `translate(${x} ${y})` }, path('M-12 -42 L-20 -40 L-13 -47 Q-10 -54 -3 -50 Q12 -40 13 -20 L8 0 L4 -14 Q-10 -20 -9 -34 Z', { fill: '#fff' }), path('M-3 -17 L-5 -8 M2 -15 L1 -8 M-9 -8 L5 -8'), C(-9, -46, 1.2, { fill: INK })),
    finger: (x, y) => svg('g', { transform: `translate(${x} ${y})` }, path('M-5 0 Q-3 -28 -6 -44 Q-4 -56 3 -54 Q6 -48 2 -42 Q7 -22 6 0 Z', { fill: '#fff' }), path('M-3 -46 Q0 -50 3 -47')),
    lotus: (x, y) => svg('g', { transform: `translate(${x} ${y})` }, path('M-2 -6 L-2 -40 M2 -6 L2 -40'), path('M-10 0 Q0 -14 10 0 Z', { fill: '#fff' }), path('M-9 -48 Q-7 -39 0 -39 Q7 -39 9 -48 L4 -45 L0 -51 L-4 -45 Z', { fill: '#fff' })),
    coil: (x, y) => svg('g', { transform: `translate(${x} ${y})` }, path('M5 0 Q-1 -8 -4 -18 Q-7 -32 2 -33 Q10 -32 8 -24 Q4 -18 0 -23 Q0 -27 3 -27')),
    arch: (x, y) => path(`M${x - 7} ${y}V${y - 12}Q${x - 7} ${y - 20} ${x} ${y - 20}Q${x + 7} ${y - 20} ${x + 7} ${y - 12}V${y}`),
    stroke: (x, y) => L(x, y, x, y - 20),
  };
  MC.widgets.glyphs = (el) => {
    const top = [['bird', '100,000'], ['finger', '10,000'], ['lotus', '1,000'], ['coil', '100'], ['arch', '10'], ['stroke', '1']];
    const seq = ['finger', 'coil', 'coil', 'coil', 'coil', 'arch', 'arch', 'stroke', 'stroke', 'stroke'], w = { finger: 24, coil: 22, arch: 22, stroke: 12 };
    let x = 150; const row = seq.map((g) => { const node = G[g](x + w[g] / 2, 176); x += w[g]; return node; });
    el.append(S(480, 192, 520, top.map(([g, v], i) => [G[g](42 + i * 79, 66), T(42 + i * 79, 88, v, { 'font-size': 13 })]), L(10, 104, 470, 104, { stroke: LINE }), T(70, 170, 'Which number?', { fill: MUTED, 'font-size': 14 }), row));
  };

  /* Q5 */
  MC.widgets.map5 = (el) => {
    const u = 34, p = (x, y) => [30 + x * u, 20 + (6 - y) * u], kids = [];
    for (let x = 0; x <= 8; x++) kids.push(L(...p(x, 0), ...p(x, 6), { 'stroke-width': 1.2 }));
    for (let y = 0; y <= 6; y++) kids.push(L(...p(0, y), ...p(8, y), { 'stroke-width': 1.2 }));
    [['F', 6, 5], ['A', 7, 3], ['C', 2, 4], ['B', 0, 0]].forEach(([n, x, y]) => kids.push(C(...p(x, y), 12, { fill: n === 'F' ? '#ffd98a' : '#fff' }), T(p(x, y)[0], p(x, y)[1] + 5, n, Object.assign({}, it, { 'font-size': 15 }))));
    kids.push(arrow(...p(6.5, -0.4), ...p(7, -0.4), { head: 6 }), arrow(...p(6.5, -0.4), ...p(6, -0.4), { head: 6 }), T(p(6.5, 0)[0], p(0, -0.4)[1] + 20, '1 block', { 'font-size': 12 }), arrow(...p(8.4, 1.5), ...p(8.4, 2), { head: 6 }), arrow(...p(8.4, 1.5), ...p(8.4, 1), { head: 6 }), T(p(8.8, 0)[0], p(0, 1.5)[1] + 5, '1', { 'font-size': 12 }));
    el.append(S(345, 262, 420, kids));
  };

  /* cells helper: list of [col, row] squares */
  const cells = (list, u, ox, oy, o = {}) => list.map(([c, r]) => R(ox + c * u, oy + r * u, u, u, o));

  /* Q8 */
  MC.widgets.net8 = (el) => {
    const u = 48, sq = [[3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]], has = (c, r) => sq.some(([a, b]) => a === c && b === r), kids = [];
    sq.forEach(([c, r]) => kids.push(R(10 + c * u, 10 + r * u, u, u, { fill: '#f3f2ff', stroke: 'none' })));
    sq.forEach(([c, r]) => { const x = 10 + c * u, y = 10 + r * u, e = (n, a) => kids.push(L(...a, n ? { 'stroke-dasharray': '2 6', 'stroke-width': 2 } : { 'stroke-width': 3 }));
      if (!has(c - 1, r)) e(false, [x, y, x, y + u]); e(has(c + 1, r), [x + u, y, x + u, y + u]); if (!has(c, r - 1)) e(false, [x, y, x + u, y]); e(has(c, r + 1), [x, y + u, x + u, y + u]); });
    el.append(S(212, 164, 260, kids));
  };

  /* Q9 */
  MC.widgets.clock9 = (el) => {
    const at = (n, r) => [110 + r * Math.sin((n * Math.PI) / 6), 110 - r * Math.cos((n * Math.PI) / 6)];
    el.append(S(220, 220, 240, C(110, 110, 78), Array.from({ length: 12 }, (_, i) => [L(...at(i + 1, 70), ...at(i + 1, 78)), T(at(i + 1, 93)[0], at(i + 1, 93)[1] + 5, i + 1)]), L(...at(2, 78), ...at(8, 78), { 'stroke-dasharray': '9 8' })));
  };

  /* Q10 */
  MC.widgets.rot10 = (el, cfg) => {
    const u = 38, p = (x, y) => [130 + x * u, 140 - y * u], rect = (x1, y1, x2, y2, o) => P([p(x1, y1), p(x2, y1), p(x2, y2), p(x1, y2)], o);
    const kids = [rect(-2.5, 0, 2.5, 3, { fill: FILL }), rect(0, -2.5, 3, 2.5, { fill: 'none' })];
    if (cfg.solved) kids.push(rect(0, 0, 2.5, 2.5, { fill: '#ffd98a' }), T(p(1.25, 1.1)[0], p(0, 1.1)[1], '2.5 × 2.5'));
    else { const [cx, cy] = p(0, 0), a = [cx + 2, cy + 15]; kids.push(path(`M${cx - 14} ${cy}A14 14 0 1 1 ${a[0]} ${a[1]}`), P([[a[0] - 6, a[1] - 1], [a[0] + 4, a[1] - 7], [a[0] + 4, a[1] + 6]], { fill: INK, 'stroke-width': 1 })); }
    kids.push(C(...p(0, 0), 4, { fill: INK }), T(p(-2.5, 0)[0], p(0, 3)[1] - 8, 'A', it), T(p(2.5, 0)[0], p(0, 3)[1] - 8, 'B', it), T(p(2.5, 0)[0] - 12, p(0, 0)[1] + 18, 'C', it), T(p(-2.5, 0)[0], p(0, 0)[1] + 18, 'D', it));
    if (cfg.solved) el.append(h('p', { html: 'The yellow square belongs to <b>both</b> rectangles, so 15 + 15 counts it twice.' }));
    el.append(S(262, 246, 320, kids));
  };

  /* Q11 */
  MC.widgets.tetro = (el) => {
    const u = 22, sh = [['I', [[0, 0], [0, 1], [0, 2], [0, 3]], 1], ['O', [[0, 2], [1, 2], [0, 3], [1, 3]], 2], ['L', [[0, 1], [0, 2], [0, 3], [1, 3]], 2], ['T', [[0, 2], [1, 2], [2, 2], [1, 3]], 3], ['S', [[1, 2], [2, 2], [0, 3], [1, 3]], 3]];
    let x = 14; el.append(S(360, 124, 420, sh.map(([n, c, w]) => { const g = [cells(c, u, x, 8, { fill: '#f3f2ff' }), T(x + (w * u) / 2, 116, n)]; x += w * u + 24; return g; })));
  };
  MC.widgets.tiling = (el) => {
    const put = (l) => l.map(([r, c]) => [c, r]);
    el.append(h('p', { html: 'One way to do it: the <b>S</b> goes in the middle, with an <b>L</b> on each side.' }), S(204, 154, 260,
      cells(put([[0, 0], [1, 0], [2, 0], [2, 1]]), 48, 6, 5, { fill: '#8fbaff' }), cells(put([[0, 1], [1, 1], [1, 2], [2, 2]]), 48, 6, 5, { fill: '#ffd98a' }), cells(put([[0, 2], [0, 3], [1, 3], [2, 3]]), 48, 6, 5, { fill: '#8fe0b5' })));
  };

  /* Q12 */
  const region = (r, note) => {
    const u = 34, rows = [2, 4, 6, 6, 4, 2], kids = rows.map((w, i) => cells(Array.from({ length: w }, (_, k) => [(6 - w) / 2 + k, i]), u, 6, 6, { 'stroke-width': 1.5 })), c = 6 + 3 * u;
    if (r != null) { kids.push(C(c, c, r * u, { fill: 'rgba(59,130,246,.25)', stroke: note ? '#e5484d' : '#3b82f6', 'stroke-width': 3 }), C(c, c, 3, { fill: INK })); [[1, 2], [2, 1]].forEach(([a, b]) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([s, t]) => kids.push(C(c + a * s * u, c + b * t * u, 3.5, { fill: '#e5484d', stroke: 'none' })))); }
    return S(216, 216, 250, kids);
  };
  MC.widgets.region12 = (el) => el.append(region());
  MC.widgets.circle12 = (el) => {
    const pic = h('div'), out = h('div', { class: 'readout' }), draw = (k) => { const over = k > 5; pic.replaceChildren(region(Math.sqrt(k), over)); out.replaceChildren(pill(`area = ${k}π`), pill(k === 5 ? '✅ touches the red corners: the biggest!' : over ? '✘ pokes out past the corners' : 'still room to grow', k === 5 ? 'good' : over ? 'hot' : '')); };
    el.append(h('p', { html: '<b>Blow up the circle.</b> What stops it?' }), range('radius × radius', 1, 9, 3, draw), pic, out); draw(3);
  };

  /* Q13 */
  MC.widgets.histo = (el, cfg) => {
    const Y = (v) => 100 - v * 19, s = S(236, 132, 260, R(26, 4, 204, 96, { 'stroke-width': 1.5 }), cfg.v.map((v, i) => [R(31 + i * 28, Y(v), 24, v * 19, { fill: v === 4 ? '#5a56c9' : FILL, stroke: 'none' }), T(43 + i * 28, Y(v) - 4, v, { 'font-size': 11 }), T(43 + i * 28, 114, i, { 'font-size': 11 })]),
      T(128, 128, 'Remainder', { 'font-size': 11, fill: MUTED }), T(14, 52, 'Count', { transform: 'rotate(-90 14 52)', 'font-size': 11, fill: MUTED }));
    s.style.width = '260px'; s.style.maxWidth = '100%'; el.append(s);
  };

  /* Q17 */
  MC.widgets.cities = (el) => {
    const A = [160, 34], B = [50, 200], Cc = [270, 200], kids = [];
    const curve = (a, b, bend, label, lx, ly) => {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy), c = [mx - (dy / n) * bend, my + (dx / n) * bend];
      const trim = (q) => { const vx = c[0] - q[0], vy = c[1] - q[1], m = Math.hypot(vx, vy); return [q[0] + (vx / m) * 24, q[1] + (vy / m) * 24]; }, s = trim(a), e = trim(b), ang = Math.atan2(e[1] - c[1], e[0] - c[0]), hd = (d) => [e[0] - 11 * Math.cos(ang + d), e[1] - 11 * Math.sin(ang + d)];
      kids.push(path(`M${s.join(' ')}Q${c.join(' ')} ${e.join(' ')}`), P([e, hd(0.4), hd(-0.4)], { fill: INK, 'stroke-width': 1 }), T(lx, ly, label));
    };
    curve(A, B, 42, '1/4', 66, 104); curve(B, A, 42, '1/3', 146, 142); curve(A, Cc, 42, '1/5', 174, 142); curve(Cc, A, 42, '1/8', 254, 104); curve(Cc, B, 34, '1/10', 160, 176); curve(B, Cc, 34, '1/6', 160, 246);
    [['A', A], ['B', B], ['C', Cc]].forEach(([n, q]) => kids.push(C(...q, 22, { fill: PALE }), T(q[0], q[1] + 6, n, it)));
    el.append(S(320, 256, 360, kids));
  };

  /* Q18 */
  MC.widgets.circles18 = (el) => {
    const one = (cx, cy, r, full, lab) => { const s = r / Math.SQRT2; return [C(cx, cy, r, { fill: full ? FILL : '#fff' }), full ? null : path(`M${cx + s} ${cy - s}A${r} ${r} 0 0 1 ${cx + s} ${cy + s}Z`, { fill: FILL }), R(cx - s, cy - s, 2 * s, 2 * s), L(cx, cy, cx + s, cy - s), C(cx, cy, 3, { fill: INK }), T(cx + s / 2 + 5, cy - s / 2 + 15, lab, lab === 'R' ? it : {})]; };
    el.append(S(300, 170, 360, one(62, 85, 45, true, '1'), one(205, 85, 80, false, 'R')));
  };

  /* Q19 */
  const road = (a, b) => S(520, 96, 560, [[0, 5, '25 mph', '#d8f2e4'], [5, 10, '40 mph', '#fff0c9'], [10, 15, '20 mph', '#ffe3e3']].map(([s, e, t, f]) => [R(35 + s * 30, 44, 150, 20, { fill: f }), T(35 + ((s + e) / 2) * 30, 59, t, { 'font-size': 13 })]), [0, 5, 10, 15].map((m) => T(35 + m * 30, 84, m === 0 ? 'A (0)' : m === 15 ? 'B (15)' : m, { 'font-size': 13 })),
    T(35 + a * 30, 38, '🚗', { 'font-size': 24 }), T(35 + b * 30, a === 0 ? 38 : 26, '🚙', { 'font-size': 24 }));
  MC.widgets.road19 = (el) => el.append(road(0, 15));
  MC.widgets.cars19 = (el) => {
    const go = (min, sp) => { let x = 0; for (const v of sp) { const need = 300 / v; if (min < need) return x + (v * min) / 60; min -= need; x += 5; } return 15; };
    const pic = h('div'), out = h('div', { class: 'readout' }), draw = (t) => { const a = go(t, [25, 40, 20]), b = 15 - go(t, [20, 40, 25]), gap = b - a; pic.replaceChildren(road(a, b)); out.replaceChildren(pill(`car A: mile ${a.toFixed(2)}`), pill(`car B: mile ${b.toFixed(2)}`), pill(Math.abs(gap) < 0.01 ? '✅ they meet!' : gap > 0 ? `${gap.toFixed(2)} miles apart` : 'they already passed each other', Math.abs(gap) < 0.01 ? 'good' : gap < 0 ? 'hot' : '')); };
    el.append(h('p', { html: '<b>Slide the minutes</b> (quarter minutes too). Stop at 12 and at 15: what changes?' }), range('Minutes', 0, 18, 0, draw, '', 0.25), pic, out); draw(0);
  };

  /* Q21 */
  MC.widgets.pods = (el, cfg) => {
    const p = { A: [105, 30], G: [250, 38], F: [306, 110], B: [137, 118], C: [24, 190], D: [186, 198], E: [266, 252] }, sol = { A: 5, B: 3, C: 1, D: 6, E: 4, F: 7, G: 2 };
    const ways = ['M105 30Q180 12 250 38', 'M250 38Q300 60 306 110', 'M105 30L306 110', 'M105 30L137 118', 'M137 118L306 110', 'M137 118L24 190', 'M105 30Q18 80 24 190', 'M24 190C92 186 104 166 165 156C225 146 262 152 306 110', 'M24 190L186 198', 'M186 198L266 252', 'M24 190Q90 300 266 252', 'M306 110Q320 190 266 252'];
    const kids = [ways.map((d) => path(d, { 'stroke-width': 9 })), ways.map((d) => path(d, { stroke: '#fff', 'stroke-width': 5.5 }))];
    Object.entries(p).forEach(([n, [x, y]]) => kids.push(R(x - 15, y - 15, 30, 30, { fill: 'CEF'.includes(n) ? PALE : '#fff' }), T(x, y + 6, cfg.solved ? `${n}${sol[n]}` : n, cfg.solved ? { 'font-size': 16, fill: '#0c7a47' } : it)));
    if (cfg.solved) el.append(h('p', { html: 'One of the two solutions: A5 means pod A gets grade 5 (the other solution swaps every grade <i>g</i> with 8 − <i>g</i>). Check: no walkway joins two neighbours like 3 and 4.' }));
    el.append(S(335, 282, 400, kids));
  };

  /* Q22 explorer */
  MC.widgets.hooks = (el) => {
    const row = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '3px', margin: '8px 0' } }), out = h('div', { class: 'readout' });
    const draw = (n) => {
      const gap = (35 - n) / (n + 1), ok = Number.isInteger(gap) && gap >= 1;
      row.replaceChildren(...Array.from({ length: 35 }, (_, i) => { const coat = ok && (i + 1) % (gap + 1) === 0; return h('span', { style: { width: '26px', height: '30px', borderRadius: '6px', display: 'grid', placeItems: 'center', background: coat ? '#ffd98a' : '#f0efff', fontSize: '16px' } }, coat ? '🧥' : '·'); }));
      out.replaceChildren(pill(`${n} coat${n > 1 ? 's' : ''} → ${35 - n} empty hooks in ${n + 1} gaps`), pill(ok ? `✅ ${gap} in every gap` : `✘ ${35 - n} ÷ ${n + 1} is not whole`, ok ? 'good' : 'hot'));
    };
    el.append(h('p', { html: '<b>Try different numbers of coats.</b> Can you find all 7 that work?' }), range('Coats', 1, 34, 1, draw), row, out); draw(1);
  };

  /* Q24 */
  MC.widgets.trap24 = (el) => {
    const A = [105, 30], B = [45, 134], Cc = [285, 134], D = [225, 30], tick = (a, b) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = Math.hypot(b[0] - a[0], b[1] - a[1]), v = [(-(b[1] - a[1]) / n) * 8, ((b[0] - a[0]) / n) * 8]; return L(m[0] - v[0], m[1] - v[1], m[0] + v[0], m[1] + v[1]); };
    el.append(S(330, 156, 380, P([A, B, Cc, D]), tick(A, B), tick(D, Cc), T(A[0] - 8, A[1] - 8, 'A', it), T(D[0] + 8, D[1] - 8, 'D', it), T(B[0] - 12, B[1] + 10, 'B', it), T(Cc[0] + 12, Cc[1] + 10, 'C', it), T(B[0] + 32, B[1] - 8, '60°'), T(Cc[0] - 32, Cc[1] - 8, '60°')));
  };

  /* Q25: steps = string of R (northeast) / L (northwest), bottom to top */
  const areaOf = (s) => { let ne = 0, a = 0; for (const c of s) if (c === 'R') ne++; else a += 5 - ne; return a; };
  const diamond = (steps, ox, w) => {
    const u = w / 10, p = (ne, nw) => [ox + 5 * u + (ne - nw) * u, 8 + (10 - ne - nw) * u], kids = []; let ne = 0, nw = 0; const pts = [p(0, 0)];
    for (const c of steps) { if (c === 'R') ne++; else { for (let k = ne; k < 5; k++) kids.push(P([p(k, nw), p(k + 1, nw), p(k + 1, nw + 1), p(k, nw + 1)], { fill: FILL, stroke: 'none' })); nw++; } pts.push(p(ne, nw)); }
    for (let k = 0; k <= 5; k++) kids.push(L(...p(k, 0), ...p(k, 5), { 'stroke-width': 1 }), L(...p(0, k), ...p(5, k), { 'stroke-width': 1 }));
    kids.push(path('M' + pts.map((q) => q.join(' ')).join('L'), { 'stroke-width': 5 }), C(...pts[0], 4, { fill: INK }), C(...pts[10], 4, { fill: INK }), T(ox + w / 2, w + 32, `area = ${areaOf(steps)}`));
    return kids;
  };
  const two = (a, b) => S(420, 212, 480, diamond(a, 10, 170), diamond(b, 230, 170));
  MC.widgets.paths25 = (el) => el.append(two('RRLLLRRLLR', 'LRRRLLLLRR'));
  MC.widgets.pathflip = (el) => {
    const pic = h('div'), out = h('div', { class: 'readout' }), flip = (s) => [...s].map((c) => (c === 'R' ? 'L' : 'R')).join('');
    const draw = (s) => { pic.replaceChildren(two(s, flip(s))); out.replaceChildren(pill(`${areaOf(s)} + ${areaOf(flip(s))} = <b>${areaOf(s) + areaOf(flip(s))}</b>`, 'good')); };
    el.append(h('p', { html: 'Left: a path. Right: its <b>mirror image</b>. Watch the sum of the two areas.' }), h('button', { class: 'btn small', onclick: () => draw(MC.shuffle([...'RRRRRLLLLL']).join('')) }, '🎲 Another path'), pic, out); draw('RRLLLRRLLR');
  };
})();
