/* AMC 8 2022 — diagrams redrawn. Registered in MC.widgets; `figure` shows in the question, `explorer` after solving. */
(function () {
  'use strict';
  const { h, range, svg } = MC, { S, T, P, L, R, C, path, arrow, INK, MUTED, LINE, FILL, PALE } = MC.draw;
  const it = { 'font-style': 'italic', 'font-family': 'Georgia, serif', 'font-size': 17 };
  const pill = (html, cls) => h('span', { class: 'pill' + (cls ? ' ' + cls : ''), html });

  /* Q1 */
  MC.widgets.logo = (el) => {
    const u = 36, p = (x, y) => [6 + x * u, 6 + (6 - y) * u], kids = [];
    kids.push(P([[2, 5], [3, 4], [4, 5], [5, 4], [4, 3], [5, 2], [4, 1], [3, 2], [2, 1], [1, 2], [2, 3], [1, 4]].map(([x, y]) => p(x, y)), { fill: PALE }));
    for (let k = 0; k <= 6; k++) kids.push(L(...p(k, 0), ...p(k, 6), { 'stroke-width': 1 }), L(...p(0, k), ...p(6, k), { 'stroke-width': 1 }));
    kids.push(T(...p(3, 3.2), 'Math'), T(...p(3, 2.65), 'Team'));
    el.append(S(228, 228, 260, kids));
  };

  /* Q4: the two mirror lines and the letter M at (x, y), top turned by `rot` degrees clockwise */
  const mlines = (w, ms) => {
    const kids = [L(-100, 0, 100, 0, { 'stroke-width': 1.5 }), L(0, -100, 0, 100, { 'stroke-width': 1.5 }), L(-80, 80, 80, -80, { 'stroke-width': 1.5 }), T(-92, -10, 'p', it), T(-90, 78, 'q', it)];
    ms.forEach(({ x, y, rot, fill, tag }) => {
      kids.push(svg('g', { transform: `translate(${x} ${-y}) rotate(${rot})` }, path('M-9 9V-9L0 5L9 -9V9', { stroke: fill || INK, 'stroke-width': 4 })));
      if (tag) kids.push(T(x + (x < 0 ? -22 : 22), -y + 5, tag, { fill, 'font-size': 12 }));
    });
    const s = S(212, 212, w, kids); s.setAttribute('viewBox', '-106 -106 212 212'); s.style.width = w + 'px'; s.style.maxWidth = '100%'; return s;
  };
  MC.widgets.mlines = (el, cfg) => el.append(mlines(cfg.w || 130, [cfg]));
  MC.widgets.mflip = (el) => {
    const pic = h('div'), stages = [[{ x: 26, y: 65, rot: 0, fill: INK, tag: '1' }], [{ x: 65, y: 26, rot: 90, fill: '#a64b00', tag: '2' }], [{ x: 65, y: -26, rot: 90, fill: '#0c7a47', tag: '3' }]];
    const say = h('p'), text = ['The start: the top of the M points <b>up</b>.', 'Flipped over <b>q</b>: “across” and “up” swap. The top points <b>right</b>.', 'Flipped over <b>p</b>: from above the line to below it. The top still points <b>right</b>.'];
    const draw = (k) => { pic.replaceChildren(mlines(260, stages.slice(0, k + 1).flat())); say.innerHTML = text[k]; };
    el.append(range('Step', 0, 2, 0, draw), say, pic); draw(0);
  };

  /* Q10: distance–time graphs */
  MC.widgets.trip = (el, cfg) => {
    const X = (t) => 46 + (t - 8) * 24, Y = (m) => 118 - m * 0.62, kids = [];
    for (let t = 8; t <= 16; t++) kids.push(L(X(t), Y(0), X(t), Y(150), { stroke: LINE, 'stroke-width': 1 }), T(X(t), Y(0) + 15, t === 8 ? '8am' : t === 16 ? '4pm' : t > 12 ? t - 12 : t, { 'font-size': 10 }));
    for (let m = 30; m <= 150; m += 30) kids.push(L(X(7.7), Y(m), X(16), Y(m), { stroke: LINE, 'stroke-width': 1 }), T(28, Y(m) + 4, m, { 'font-size': 10 }));
    kids.push(L(X(7.6), Y(0), X(16.3), Y(0)), L(X(7.6), Y(0), X(7.6), Y(155)), T(30, 14, 'mi', { 'font-size': 10 }));
    const pts = [[8, 0], [10, cfg.top], [13, cfg.top], [cfg.end, 0]].map(([t, m]) => [X(t), Y(m)]);
    kids.push(path('M' + pts.map((p) => p.join(' ')).join('L'), { 'stroke-width': 3, stroke: '#3a43b8' }), pts.map((p) => C(p[0], p[1], 3.5, { fill: INK })));
    const s = S(256, 140, 300, kids); s.style.width = '300px'; s.style.maxWidth = '100%'; el.append(s);
  };

  /* Q12 */
  MC.widgets.spinners = (el) => {
    const one = (cx, nums, ang, name) => [C(cx, 70, 55), L(cx - 55, 70, cx + 55, 70), L(cx, 15, cx, 125), nums.map((n, i) => T(cx + [-30, 30, 30, -30][i], [48, 48, 104, 104][i], n, { 'font-size': 18 })),
      arrow(cx - 30 * Math.cos(ang), 70 - 30 * Math.sin(ang), cx + 38 * Math.cos(ang), 70 + 38 * Math.sin(ang), { stroke: '#a64b00', 'stroke-width': 3 }), T(cx, 148, name)];
    el.append(S(300, 158, 360, one(75, [5, 6, 7, 8], -1.95, 'Spinner A'), one(225, [1, 2, 3, 4], -1.25, 'Spinner B')));
  };

  /* Q15: read off the printed scatter plot */
  const PEP = [[1, 1.2], [1, 1.7], [1, 2], [1, 2.8], [1.5, 2.1], [1.5, 3], [1.5, 3.3], [1.5, 3.8], [2, 2], [2, 2.9], [2, 3], [2, 4], [2, 4.3], [2, 4.8], [2.5, 2.7], [2.5, 3.7], [2.5, 4.2], [2.5, 4.4], [3, 2.5], [3, 3.4], [3, 4.2], [3.5, 3.8], [3.5, 4.5], [3.5, 4.8], [4, 3.9], [4, 5.1], [4.5, 4.8], [4.5, 5], [5, 4.5], [5, 5]];
  const pepper = (rate) => {
    const X = (w) => 50 + w * 48, Y = (p) => 306 - p * 48, kids = [];
    for (let k = 0; k <= 6; k++) kids.push(L(X(k), Y(0), X(k), Y(6), { stroke: '#9aa0c0', 'stroke-width': 1 }), L(X(0), Y(k), X(6), Y(k), { stroke: '#9aa0c0', 'stroke-width': 1 }));
    for (let k = 1; k <= 5; k++) kids.push(T(X(k), Y(0) + 18, k), T(X(0) - 12, Y(k) + 5, k));
    if (rate) { const w = Math.min(6, 6 / rate); kids.push(L(X(0), Y(0), X(w), Y(w * rate), { stroke: '#e5484d', 'stroke-width': 3 })); }
    PEP.forEach(([w, p]) => kids.push(C(X(w), Y(p), 4.5, { fill: rate && p / w <= rate + 0.004 ? '#e5484d' : INK, stroke: 'none' })));
    kids.push(T(X(3), 344, 'Weight (ounces)', { fill: MUTED }), T(16, Y(3), 'Price (dollars)', { transform: `rotate(-90 16 ${Y(3)})`, fill: MUTED }));
    return S(350, 352, 400, kids);
  };
  MC.widgets.pepper = (el, cfg) => {
    if (!cfg.line) { el.append(pepper()); return; }
    const pic = h('div'), out = h('div', { class: 'readout' });
    const draw = (c) => { const n = PEP.filter(([w, p]) => p / w <= c / 100 + 0.004); pic.replaceChildren(pepper(c / 100)); out.replaceChildren(pill(`The line: $${(c / 100).toFixed(2)} per ounce`), pill(n.length ? `${n.length} pepper${n.length > 1 ? 's' : ''} at that price or cheaper` : 'nothing is this cheap', n.length === 1 ? 'good' : '')); };
    el.append(h('p', { html: '<b>Lower the red line</b> until only one dot is left on or under it. That dot is the best buy.' }), range('Cents per ounce', 70, 200, 150, draw, '¢'), pic, out);
    draw(150);
  };

  /* Q18 explorer */
  MC.widgets.midrect = (el) => {
    // the real rectangle: centre (1, 2), its sides run parallel to the lines joining opposite midpoints
    const X = (x) => 130 + x * 26, Y = (y) => 160 - y * 26, p = ([x, y]) => [X(x), Y(y)], mid = [[-3, 0], [2, 0], [5, 4], [0, 4]], kids = [];
    for (let k = -4; k <= 6; k++) kids.push(L(X(k), Y(-3), X(k), Y(7), { stroke: '#e4e6f8', 'stroke-width': 1 }));
    for (let k = -3; k <= 7; k++) kids.push(L(X(-4), Y(k), X(6), Y(k), { stroke: '#e4e6f8', 'stroke-width': 1 }));
    kids.push(P([[-2, -2], [6, 2], [4, 6], [-4, 2]].map(p), { fill: '#fff0c9' }), P(mid.map(p), { fill: '#d8f2e4' }), mid.map((m) => C(...p(m), 5, { fill: INK })), T(X(1), Y(1.8), 'area 20'));
    el.append(h('p', { html: 'Green = the shape through the midpoints. Yellow = the rest of the rectangle. Cut off the four yellow triangles and turn them around: they cover the green exactly. <b>Half and half!</b>' }), S(312, 352, 340, kids));
  };

  /* Q19 */
  MC.widgets.dotplot = (el) => {
    const n = { 65: 2, 70: 2, 75: 4, 80: 5, 85: 2, 90: 3, 95: 1, 100: 1 }, kids = [L(10, 110, 350, 110)];
    Object.entries(n).forEach(([s, c]) => { const x = 40 + ((s - 65) / 5) * 40; kids.push(T(x, 130, s)); for (let i = 0; i < c; i++) kids.push(C(x, 98 - i * 18, 6, { fill: INK })); });
    el.append(S(360, 142, 440, kids));
  };

  /* Q20 */
  const table = (rows) => h('table', { style: { borderCollapse: 'collapse', margin: '8px auto', fontWeight: 800, fontSize: '20px' } }, rows.map((r) => h('tr', {}, r.map((c) => h('td', { style: { border: `2px solid ${INK}`, width: '56px', height: '50px', textAlign: 'center', background: '#fff' }, html: c })))));
  MC.widgets.grid20 = (el) => el.append(table([['−2', '9', '5'], ['', '', '−1'], ['<i>x</i>', '', '8']]));

  /* Q21 */
  MC.widgets.hoops = (el) => el.append(h('table', { class: 'ex-table', style: { maxWidth: '460px', margin: '0 auto' } }, h('tr', {}, ['', 'First Half', 'Second Half'].map((t) => h('th', {}, t))),
    [['Steph', '[[15/20]]', '[[10/10]]'], ['Candace', '[[▢/12]]', '[[▢/18]]']].map((r) => h('tr', {}, r.map((c) => h('td', { style: { fontSize: '19px' }, html: MC.fmt(c) }))))));

  /* Q22 */
  const line = (bus, zia) => {
    const X = (s) => 60 + (s + 3) * 50, kids = [L(X(-3), 60, X(6), 60, { 'stroke-width': 3 })];
    for (let s = -3; s <= 5; s++) kids.push(C(X(s), 60, 5, { fill: INK }), T(X(s), 84, s === 0 ? 'start' : s > 0 ? `+${s}` : `−${-s}`, { 'font-size': 11, fill: MUTED }));
    kids.push(R(X(6), 44, 66, 30), T(X(6) + 33, 64, 'Library'), T(X(bus), 48, '🚌', { 'font-size': 26 }), T(X(zia), 116, '🚶', { 'font-size': 26 }));
    return S(600, 126, 640, kids);
  };
  MC.widgets.busline = (el) => el.append(line(-3, 0));
  MC.widgets.bussim = (el) => {
    const pic = h('div'), out = h('div', { class: 'readout' });
    const busAt = (t) => -3 + Math.floor(t / 3) + Math.min(1, (t % 3) / 2), draw = (t) => {
      const b = busAt(t), z = Math.min(3, t / 5);
      pic.replaceChildren(line(b, z));
      out.replaceChildren(pill(`minute ${t}`), t === 17 ? pill('🎉 the bus reaches Zia — all aboard!', 'good') : t >= 15 ? pill('Zia sees the bus at the previous stop: she waits', 'hot') : t % 5 === 0 && t ? pill('Zia is at a stop. The bus is still too far back: keep walking') : pill('walking…'));
    };
    el.append(h('p', { html: '<b>Slide the minutes.</b> The bus drives 2 minutes, then waits 1 minute at each stop. Zia needs 5 minutes per stop.' }), range('Minute', 0, 17, 0, draw), pic, out); draw(0);
  };

  /* Q23 */
  MC.widgets.tictac = (el) => el.append(table([['△', '◯', '△'], ['△', '◯', '△'], ['△', '△', '◯']]));

  /* Q24: drawn to scale (BG = 10, BJ = 8, JG = 6, BC = 8) */
  MC.widgets.net24 = (el) => {
    const pt = { G: [0, 0], F: [8, 0], C: [8, 10], B: [0, 10], J: [-4.8, 3.6], H: [-11.2, 8.4], A: [-6.4, 14.8], I: [12.8, 3.6], D: [17.6, -2.8], E: [12.8, -6.4] }, p = (k) => [150 + pt[k][0] * 11, 190 - pt[k][1] * 11];
    const d = { 'stroke-dasharray': '6 5', 'stroke-width': 1.5 }, off = { A: [0, -8], B: [6, -9], C: [2, -9], D: [13, 5], E: [-4, 18], F: [-12, 14], G: [0, 18], H: [-13, 6], I: [13, -2], J: [-10, 14] };
    const sq = (k, a, b) => { const o = p(k), u = (q) => { const v = p(q), dx = v[0] - o[0], dy = v[1] - o[1], n = Math.hypot(dx, dy); return [(dx / n) * 10, (dy / n) * 10]; }, m = u(a), n = u(b); return path(`M${o[0] + m[0]} ${o[1] + m[1]}l${n[0]} ${n[1]}L${o[0] + n[0]} ${o[1] + n[1]}`, { 'stroke-width': 1.2 }); };
    el.append(S(370, 290, 440, P('ABCDEFGH'.split('').map(p), { fill: '#f3f2ff' }), [['B', 'J'], ['B', 'G'], ['C', 'F'], ['F', 'I']].map(([a, b]) => L(...p(a), ...p(b), d)), sq('J', 'B', 'G'), sq('I', 'C', 'F'),
      Object.keys(pt).map((k) => T(p(k)[0] + off[k][0], p(k)[1] + off[k][1], k, it))));
  };
})();
