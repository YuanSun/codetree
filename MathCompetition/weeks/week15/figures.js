/* Week 15 — cycle wheels, the step path and the cat-and-mouse puzzle. Used by the homework AND by the lesson. */
(function () {
  'use strict';
  const { h, range } = MC, { S, T, P, L, R, C, arrow, INK, MUTED, LINE } = MC.draw;
  const pill = (html, cls) => h('span', { class: 'pill' + (cls ? ' ' + cls : ''), html });
  const mod = (n, m) => ((n % m) + m) % m;
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  MC.DAYS = DAYS;

  /** A wheel of labels: `on` = where we are, `from` = where we started. */
  MC.wheel = (labels, on, from, center, size = 260) => {
    const n = labels.length, at = (i, r) => [130 + r * Math.sin((i * 2 * Math.PI) / n), 130 - r * Math.cos((i * 2 * Math.PI) / n)];
    return S(260, 260, size, C(130, 130, 92, { fill: 'none', stroke: LINE, 'stroke-width': 4 }), arrow(130, 130, ...at(on, 60), { stroke: '#3b82f6', 'stroke-width': 5, head: 14 }), C(130, 130, 6, { fill: '#3b82f6', stroke: 'none' }),
      labels.map((t, i) => [C(...at(i, 92), 25, { fill: i === on ? '#8fe0b5' : i === from ? '#fff0c9' : '#fff' }), T(at(i, 92)[0], at(i, 92)[1] + 6, t, { 'font-size': 16 })]), center ? T(130, 180, center, { 'font-size': 13, fill: MUTED }) : null);
  };

  MC.widgets.weekwheel = (el, cfg) => {
    const pic = h('div'), out = h('div', { class: 'readout' });
    const draw = (n) => { const w = Math.floor(n / 7), r = n % 7; pic.replaceChildren(MC.wheel(DAYS, mod(cfg.start + n, 7), cfg.start)); out.replaceChildren(pill(`${n} days = ${w} full week${w === 1 ? '' : 's'} + <b>${r}</b>`), pill(`${DAYS[cfg.start]} + ${r} = <b>${DAYS[mod(cfg.start + n, 7)]}</b>`, 'good')); };
    el.append(h('p', { html: 'Yellow = the start. Full laps bring you back to it; only the <b>remainder</b> counts.' }), range('Days later', 0, 70, cfg.n, draw), pic, out); draw(cfg.n);
  };

  /* Q3 explorer: the hill of digits */
  MC.widgets.hill = (el) => {
    const block = '1234567898765432', row = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '3px', margin: '8px 0' } }), out = h('div', { class: 'readout' });
    const draw = (n) => {
      row.replaceChildren(...Array.from({ length: 48 }, (_, i) => h('span', { style: { width: '24px', height: '30px', display: 'grid', placeItems: 'center', borderRadius: '6px', fontWeight: 800, background: i + 1 === n ? '#8fe0b5' : ['#e6e9ff', '#fff0c9', '#ffe3ef'][Math.floor(i / 16)] } }, block[i % 16])));
      out.replaceChildren(pill(`digit number ${n}: ${n} ÷ 16 leaves <b>${n % 16}</b>`), pill(`it is a <b>${block[(n - 1) % 16]}</b>`, 'good'));
    };
    el.append(h('p', { html: 'Each colour is one block of <b>16</b>. Position 5, 21, 37 … and 2021 all look the same.' }), range('Position', 1, 48, 5, draw), row, out); draw(5);
  };

  /* Q6 */
  MC.stepAt = (n) => { const q = Math.floor(n / 4), r = n % 4; return [q * 2 + (r === 0 ? 0 : r === 3 ? 2 : 1), r === 2 || r === 3 ? 1 : 0]; };
  /** the path from point `from` to point `to`; labels every point; `hot` = highlighted point numbers */
  MC.stepPath = (from, to, hot = [], tail = true) => {
    const base = MC.stepAt(from)[0], X = (n) => 40 + (MC.stepAt(n)[0] - base) * 72, Y = (n) => 100 - MC.stepAt(n)[1] * 70, kids = [];
    for (let n = from; n < to; n++) { const on = hot.includes(n) && hot.includes(n + 1), a = [X(n), Y(n)], b = [X(n + 1), Y(n + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = (d - 7) / d; kids.push(arrow(...a, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, { stroke: on ? '#e5484d' : INK, 'stroke-width': on ? 5 : 2.5 })); }
    for (let n = from; n <= to; n++) kids.push(C(X(n), Y(n), 6, { fill: hot.includes(n) ? '#e5484d' : INK, stroke: 'none' }), T(X(n), Y(n) + (MC.stepAt(n)[1] ? -12 : 24), n));
    if (tail) kids.push(T(X(to) + 40, 70, '…', { 'font-size': 24 }));
    return S(X(to) + 60, 134, 620, kids);
  };
  MC.widgets.steppath = (el) => el.append(MC.stepPath(0, 10));
  MC.widgets.arrows = (el, cfg) => {
    const D = { U: [0, -1], D: [0, 1], R: [1, 0], L: [-1, 0] }, pts = [[0, 0]]; cfg.d.forEach((k) => { const p = pts[pts.length - 1]; pts.push([p[0] + D[k][0] * 34, p[1] + D[k][1] * 34]); });
    const x0 = Math.min(...pts.map((p) => p[0])) - 10, y0 = Math.min(...pts.map((p) => p[1])) - 10, m = pts.map(([x, y]) => [x - x0, y - y0]);
    el.append(MC.svg('svg', { viewBox: '0 0 56 56', width: 56, height: 56, role: 'img', 'aria-label': cfg.d.map((k) => ({ U: 'up', D: 'down', R: 'right', L: 'left' })[k]).join(' then ') }, C(...m[0], 5, { fill: INK }), arrow(...m[0], ...m[1]), arrow(...m[1], ...m[2])));
  };

  /* Q7, Q8 explorer */
  MC.widgets.powers = (el, cfg) => {
    const cyc = [cfg.base % 10]; while ((cyc[cyc.length - 1] * cfg.base) % 10 !== cyc[0]) cyc.push((cyc[cyc.length - 1] * cfg.base) % 10);
    const pic = h('div'), out = h('div', { class: 'readout' });
    const draw = (e) => { const i = (e - 1) % cyc.length; pic.replaceChildren(MC.wheel(cyc, i, -1, '', 220)); out.replaceChildren(pill(`exponent ${e}: ${e} ÷ ${cyc.length} leaves <b>${e % cyc.length}</b>`), pill(`units digit <b>${cyc[i]}</b>`, 'good')); };
    el.append(h('p', { html: `Units digits of the powers of a number ending in <b>${cfg.base}</b>:` }), range('Exponent', 1, 24, 1, draw), pic, out); draw(1);
  };

  /* Q10 explorer */
  MC.perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => MC.perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  MC.widgets.marbles = (el) => {
    const icon = { A: '🔵', B: '🟡', S: '⚪', T: '🟠' }, all = MC.perms(['A', 'B', 'S', 'T']), tog = (p) => Math.abs(p.indexOf('S') - p.indexOf('T')) === 1;
    const box = (t, list, bg) => h('div', { style: { flex: '1 1 220px' } }, h('b', {}, `${t}: ${list.length}`), h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '6px' } }, list.map((p) => h('span', { style: { background: bg, borderRadius: '8px', padding: '3px 6px', whiteSpace: 'nowrap' } }, p.map((x) => icon[x]).join('')))));
    el.append(h('p', { html: 'All 24 line-ups, sorted. ⚪ = Steelie, 🟠 = Tiger.' }), h('div', { style: { display: 'flex', gap: '18px', flexWrap: 'wrap' } }, box('❌ Together', all.filter(tog), '#ffe3e3'), box('✅ Apart', all.filter((p) => !tog(p)), '#d8f2e4')));
  };

  /* Challenge: cat positions 1–4 clockwise from the top left; mouse positions 1–8 counterclockwise from the bottom edge (right half) */
  const CAT = [[1, 1], [3, 1], [3, 3], [1, 3]], MOUSE = [[3, 4], [4, 3], [4, 1], [3, 0], [1, 0], [0, 1], [0, 3], [1, 4]];
  const cm = (cat, mouse, u, label) => {
    const o = 16, top = label ? 34 : 16, c = CAT[cat - 1], m = MOUSE[mouse - 1], w = 4 * u + 2 * o;
    return MC.svg('svg', { viewBox: `0 0 ${w} ${4 * u + top + o}`, width: w, height: 4 * u + top + o, style: 'background:#fff;border-radius:10px;max-width:100%', role: 'img', 'aria-label': `cat ${['top left', 'top right', 'bottom right', 'bottom left'][cat - 1]}, mouse ${['bottom edge right', 'right edge bottom', 'right edge top', 'top edge right', 'top edge left', 'left edge top', 'left edge bottom', 'bottom edge left'][mouse - 1]}` },
      R(o, top, 4 * u, 4 * u), L(o + 2 * u, top, o + 2 * u, top + 4 * u), L(o, top + 2 * u, o + 4 * u, top + 2 * u), label ? T(w / 2, 14, label, { 'font-size': 13, fill: MUTED }) : null,
      T(o + c[0] * u, top + c[1] * u + 8, '🐱', { 'font-size': 22 }), T(o + m[0] * u, top + m[1] * u + 7, '🐭', { 'font-size': 18 }));
  };
  MC.widgets.catmouse = (el, cfg) => el.append(cm(cfg.cat, cfg.mouse, 20));
  MC.widgets.catstrip = (el) => el.append(h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '14px', justifyContent: 'center' } }, [1, 2, 3, 4, 5].map((n) => cm(((n - 1) % 4) + 1, n, 22, String(n)))));
  MC.widgets.catplay = (el) => {
    const pic = h('div', { style: { textAlign: 'center' } }), out = h('div', { class: 'readout' });
    const draw = (n) => { pic.replaceChildren(cm(((n - 1) % 4) + 1, ((n - 1) % 8) + 1, 34)); out.replaceChildren(pill(`🐱 ${n} ÷ 4 leaves <b>${n % 4}</b>`), pill(`🐭 ${n} ÷ 8 leaves <b>${n % 8}</b>`)); };
    el.append(range('Move', 1, 260, 1, draw), pic, out); draw(1);
  };
})();
