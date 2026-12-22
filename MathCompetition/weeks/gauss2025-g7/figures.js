/* Gauss 2025, Grade 7 — diagrams redrawn. Registered in MC.widgets; `figure` shows in the question, `explorer` after solving. */
(function () {
  'use strict';
  const { h, range } = MC, { S, T, P, L, R, C, arrow, INK, MUTED, LINE, FILL } = MC.draw;
  const it = { 'font-style': 'italic', 'font-family': 'Georgia, serif', 'font-size': 17 };
  const pill = (html, cls) => h('span', { class: 'pill' + (cls ? ' ' + cls : ''), html });

  /* Q2 */
  MC.widgets.hexagon = (el) => {
    const v = [0, 1, 2, 3, 4, 5].map((k) => [110 + 90 * Math.cos((k * Math.PI) / 3), 95 + 90 * Math.sin((k * Math.PI) / 3)]);
    el.append(S(220, 190, 220, v.map((a, k) => P([[110, 95], a, v[(k + 1) % 6]], { fill: k === 0 ? FILL : '#fff' }))));
  };

  /* Q3 */
  MC.widgets.apples = (el) => {
    const data = [['Dae', 6], ['Joe', 3], ['Etta', 5], ['Susie', 4], ['Vinh', 1]], Y = (v) => 210 - v * 28, kids = [T(195, 20, 'Apples Eaten')];
    for (let v = 0; v <= 6; v++) kids.push(L(50, Y(v), 340, Y(v), { stroke: v ? LINE : INK, 'stroke-width': v ? 1 : 2 }), T(40, Y(v) + 5, v, { 'font-size': 13 }));
    data.forEach(([n, v], i) => kids.push(R(66 + i * 55, Y(v), 38, v * 28, { fill: FILL }), T(85 + i * 55, 230, n, { 'font-size': 13 })));
    kids.push(L(50, 30, 50, 210), T(14, 125, 'Number of Apples', { transform: 'rotate(-90 14 125)', fill: MUTED, 'font-size': 12 }), T(195, 252, 'Student', { fill: MUTED, 'font-size': 12 }));
    el.append(S(350, 260, 400, kids));
  };

  /* Q4 */
  MC.widgets.scale = (el) => el.append(S(360, 100, 420,
    L(10, 40, 150, 40), L(210, 40, 350, 40), L(80, 40, 80, 72), L(280, 40, 280, 72), L(80, 72, 280, 72), L(180, 72, 170, 88), L(180, 72, 190, 88),
    [54, 84].map((x) => R(x, 15, 24, 24, { fill: FILL })), [0, 1, 2, 3].map((i) => C(241 + i * 26, 27, 11.5, { fill: '#ffd98a' }))));
  MC.widgets.dots = (el, cfg) => el.append(MC.svg('svg', { viewBox: `0 0 ${cfg.n * 26 + 4} 28`, width: cfg.n * 26 + 4, height: 28, role: 'img', 'aria-label': `${cfg.n} circle${cfg.n > 1 ? 's' : ''}` },
    Array.from({ length: cfg.n }, (_, i) => C(15 + i * 26, 14, 11.5, { fill: '#ffd98a' }))));

  /* Q6 */
  MC.widgets.straight = (el) => el.append(S(300, 120, 340, L(30, 80, 270, 80), L(145, 80, 260, 28), T(122, 68, '130°'), T(205, 72, 'x°', it), T(22, 102, 'P', it), T(145, 102, 'Q', it), T(276, 102, 'R', it)));

  /* Q11 */
  MC.widgets.pointR = (el) => {
    const X = (x) => 40 + x * 24, Y = (y) => 250 - y * 24, kids = [];
    for (let k = 1; k <= 9; k++) kids.push(L(X(k), Y(0), X(k), Y(9), { stroke: LINE, 'stroke-width': 1 }), L(X(0), Y(k), X(9), Y(k), { stroke: LINE, 'stroke-width': 1 }));
    kids.push(arrow(28, Y(0), 285, Y(0)), arrow(X(0), 262, X(0), 14), T(294, Y(0) + 5, 'x', it), T(X(0) - 14, 20, 'y', it), C(X(2), Y(6), 4.5, { fill: INK }), T(X(2) + 34, Y(6) - 9, 'R (2, 6)', it));
    el.append(S(305, 270, 320, kids));
  };

  /* Q12 explorer: who is at the station? */
  MC.widgets.trainbus = (el) => {
    const row = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(46px, 1fr))', gap: '4px', margin: '8px 0' } }), out = h('div', { class: 'readout' });
    const draw = (m) => {
      row.replaceChildren(...Array.from({ length: m + 1 }, (_, i) => {
        const t = i % 3 === 0, b = i % 5 === 0;
        return h('div', { style: { textAlign: 'center', borderRadius: '10px', padding: '4px 0', fontWeight: 800, fontSize: '13px', background: t && b ? '#d8f2e4' : '#f3f2ff' } }, h('div', { style: { fontSize: '18px', minHeight: '26px' } }, (t ? '🚆' : '') + (b ? '🚌' : '')), `:${25 + i}`);
      }));
      out.replaceChildren(pill(`${m} minutes after 6:25`), m && m % 15 === 0 ? pill('✅ both are here!', 'good') : pill(m % 3 === 0 ? (m ? 'only the train' : 'both (the start)') : m % 5 === 0 ? 'only the bus' : 'nobody'));
    };
    el.append(h('p', { html: '<b>Slide the clock</b> and watch who stops at the station.' }), range('Minutes', 0, 30, 0, draw), row, out);
    draw(0);
  };

  /* Q15 explorer */
  MC.widgets.dice = (el) => {
    const table = h('div'), out = h('div', { class: 'readout' });
    const draw = (s) => {
      let n = 0;
      table.replaceChildren(h('table', { class: 'ex-table', style: { maxWidth: '380px', textAlign: 'center' } }, h('tr', {}, h('th', {}, '🎲'), [1, 2, 3, 4, 5, 6].map((b) => h('th', {}, b))),
        [1, 2, 3, 4, 5, 6].map((a) => h('tr', {}, h('th', {}, a), [1, 2, 3, 4, 5, 6].map((b) => { const hit = a + b === s; if (hit) n++; return h('td', { style: hit ? { background: '#ffd98a' } : null }, a + b); })))));
      out.replaceChildren(pill(`Sum ${s}: <b>${n}</b> of the 36 rolls`, 'good'));
    };
    el.append(h('p', { html: '<b>All 36 rolls of two dice.</b> Pick a sum and see how many squares light up.' }), range('Sum', 2, 12, 7, draw), table, out);
    draw(7);
  };

  /* Q19 */
  MC.widgets.checklist = (el) => el.append(h('div', { style: { fontWeight: 800, lineHeight: 1.9, fontSize: '17px' } }, ['Odd Number', 'Even Number', 'Prime Number', 'Composite Number', 'Perfect Square'].map((t) => h('div', {}, '☐ ' + t))));

  /* Q20 (drawn to scale: PQ = 10, TS = 6, PT chosen as 6.2) */
  MC.widgets.trap20 = (el, cfg) => {
    const u = 17, r3 = Math.sqrt(3) / 2, at = (x, y) => [40 + x * u, 180 - y * u], pt = 6.2;
    const q = at(0, 0), p = at(5, 10 * r3), t = at(5 + pt / 2, (10 - pt) * r3), s = at(11 + pt / 2, (10 - pt) * r3), r = at(16, 0), x = at(10, 0), small = { 'font-size': 12 };
    const kids = [P([p, q, r, s, t], { fill: '#fff' })];
    if (cfg.solved) kids.push(P([p, q, x], { fill: '#d8f2e4' }), P([t, x, r, s], { fill: '#ffe9d4' }), T(x[0], x[1] + 20, 'X', it), T(x[0] - 85, x[1] + 20, '10'), T(x[0] + 52, x[1] + 20, '6'));
    kids.push(T(p[0], p[1] - 8, 'P', it), T(q[0] - 12, q[1] + 14, 'Q', it), T(r[0] + 12, r[1] + 14, 'R', it), T(t[0] + 6, t[1] - 8, 'T', it), T(s[0] + 8, s[1] - 8, 'S', it),
      T(p[0] - 1, p[1] + 34, '60°', small), T(q[0] + 28, q[1] - 7, '60°', small), T(r[0] - 27, r[1] - 7, '60°', small), T((p[0] + q[0]) / 2 - 32, (p[1] + q[1]) / 2, '10 cm'), T((t[0] + s[0]) / 2 + 4, t[1] - 8, '6 cm'));
    if (cfg.solved) el.append(h('p', { html: 'Green = equilateral triangle with sides 10. Orange = parallelogram. Can you see why <b>PT + SR = 10</b>?' }));
    el.append(S(345, 212, 440, kids));
  };

  /* Q24 */
  const REG = ['01111', '02213', '00233', '04223', '44443'], GIVEN = { 12: 'D', 13: 'A', 21: 'C', 42: 'B', 44: 'E' }, FULL = ['ADCEB', 'EBDAC', 'DCEBA', 'BEACD', 'CABDE'];
  MC.widgets.sudoku = (el, cfg) => {
    const u = 48, o = 8, kids = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const g = GIVEN[`${r}${c}`] || (cfg.solved ? FULL[r][c] : '');
      kids.push(R(o + c * u, o + r * u, u, u, { fill: r === 3 && c === 0 ? '#b9b7e8' : '#fff', 'stroke-width': 1 }), T(o + c * u + u / 2, o + r * u + 32, g, Object.assign({}, it, { 'font-size': 22, fill: GIVEN[`${r}${c}`] ? INK : '#0c7a47' })));
    }
    const wall = (x1, y1, x2, y2) => kids.push(L(o + x1 * u, o + y1 * u, o + x2 * u, o + y2 * u, { 'stroke-width': 6, 'stroke-linecap': 'square' }));
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      if (c < 4 && REG[r][c] !== REG[r][c + 1]) wall(c + 1, r, c + 1, r + 1);
      if (r < 4 && REG[r][c] !== REG[r + 1][c]) wall(c, r + 1, c + 1, r + 1);
    }
    wall(0, 0, 5, 0); wall(0, 5, 5, 5); wall(0, 0, 0, 5); wall(5, 0, 5, 5);
    if (cfg.solved) el.append(h('p', { html: 'The finished grid (there is only one way to fill it). Check a row, a column and a thick shape:' }));
    el.append(S(256, 256, 290, kids));
  };

  /* Q25 */
  const grid = (n, a, b, hot) => h('div', { style: { overflowX: 'auto' } }, h('table', { style: { borderCollapse: 'collapse', margin: '8px auto', fontWeight: 800 } }, Array.from({ length: n }, (_, r) => h('tr', {}, Array.from({ length: n }, (_, c) => {
    const v = 1 + a * c + b * r;
    return h('td', { style: { border: '2px solid #c8cdf0', padding: n > 3 ? '5px 7px' : '6px 14px', textAlign: 'center', background: hot && c === 4 ? (v === 45 ? '#8fe0b5' : '#fff0c9') : hot && r === n - 1 && c === n - 1 ? (v < 75 ? '#d8f2e4' : '#ffd6d6') : '#fff' } }, v);
  })))));
  MC.widgets.agrid = (el) => el.append(grid(3, 2, 5));
  MC.widgets.gridmaker = (el) => {
    let a = 1, b = 1; const box = h('div'), out = h('div', { class: 'readout' }), found = new Set();
    const draw = () => {
      const corner = 1 + 7 * a + 7 * b, has = Array.from({ length: 8 }, (_, r) => 1 + 4 * a + b * r).includes(45), ok = corner < 75 && has;
      if (ok) found.add(`a=${a}, b=${b}`);
      box.replaceChildren(grid(8, a, b, true));
      out.replaceChildren(pill(`corner ${corner} ${corner < 75 ? '✔ under 75' : '✘ too big'}`, corner < 75 ? 'good' : 'hot'), pill(has ? '✔ 45 is in column 5' : '✘ no 45 in column 5', has ? 'good' : 'hot'), pill(`found ${found.size} of 6: ${[...found].join(' · ') || '—'}`));
    };
    el.append(h('p', { html: '<b>Hunt for all 6 grids.</b> Column 5 is yellow; the 45 turns green.' }), range('a (across)', 1, 10, 1, (v) => { a = v; draw(); }), range('b (down)', 1, 10, 1, (v) => { b = v; draw(); }), box, out);
    draw();
  };
})();
