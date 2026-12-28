/* Week 14 labs — arithmetic sequences: the jump staircase, pairing a sum, the fence-post count, the kangaroo race.
 * Kept small on purpose: the lab sizes stop at 10–14 terms so they teach the idea without doing the homework for you. */
(function () {
  'use strict';
  const { h } = MC;
  const W = MC.widgets;
  if (!document.getElementById('w14-style')) {
    document.head.append(h('style', { id: 'w14-style' }, `
      .w14{margin:6px 0}
      .w14-slider{display:grid;grid-template-columns:150px 1fr 56px;gap:10px;align-items:center;margin:6px 0;font-weight:800;color:var(--navy,#1d2150)}
      .w14-slider input{width:100%}.w14-slider b{font-size:20px}
      .w14-terms{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 4px;align-items:flex-end}
      .w14-term{display:flex;flex-direction:column;align-items:center;min-width:48px}
      .w14-term i{font-style:normal;font-size:12px;font-weight:800;color:#666d96}
      .w14-term button{font:inherit;font-weight:900;font-size:20px;border:3px solid var(--line,#c8cdf0);background:#fff;color:var(--navy,#1d2150);border-radius:12px;padding:6px 8px;min-width:48px;cursor:pointer}
      .w14-term button.on{background:#ffe9a8;border-color:#e0a21b}
      .w14-jump{align-self:center;font-weight:900;color:#2563eb;font-size:15px;margin:0 -2px;padding-bottom:4px}
      .w14-note{background:#f6f5ff;border-radius:12px;padding:10px 14px;margin:8px 0;font-weight:700;line-height:1.5}
      .w14-note b{color:#2f3aa8}.w14-note.good{background:#d8f2e4;color:#0c5f3a}
      .w14-table{border-collapse:collapse;margin:8px 0;max-width:100%;display:block;overflow-x:auto}
      .w14-table td{border:2px solid var(--line,#c8cdf0);padding:3px 6px;text-align:center;font-weight:800;min-width:26px;font-size:15px}
      .w14-table tr.sum td{background:#d8f2e4;color:#0c5f3a}.w14-table tr.lab td{border:0;color:#666d96;font-size:12px;text-align:right;padding-right:6px}
      .w14-posts{display:flex;align-items:center;flex-wrap:wrap;gap:0;margin:10px 0}
      .w14-post{width:36px;height:36px;border-radius:50%;background:#2563eb;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:13px}
      .w14-gap{width:26px;height:6px;background:#e0a21b;border-radius:3px;margin:0 2px}
      .w14-bar{min-width:120px;height:26px;border-radius:8px;margin:6px 0;color:#fff;font-weight:900;padding:2px 10px;white-space:nowrap}
      @media (max-width:560px){.w14-slider{grid-template-columns:104px 1fr 44px}}
    `));
  }
  const slider = (label, min, max, val, on) => {
    const out = h('b', {}, String(val));
    const inp = h('input', { type: 'range', min, max, value: val, 'aria-label': label });
    inp.addEventListener('input', () => { out.textContent = inp.value; on(+inp.value); });
    return h('div', { class: 'w14-slider' }, h('span', {}, label), inp, out);
  };
  const note = (html, cls = '') => h('div', { class: 'w14-note ' + cls, html: MC.fmt(html) });

  /* ----- the jump staircase: first term a, step d, tap a term to see how many d's it holds */
  W.seqlab = (el, cfg = {}) => {
    let a = cfg.a || 5, d = cfg.d || 3, n = 6, pick = 4;
    const stage = h('div'), out = h('div');
    const draw = () => {
      const kids = [];
      for (let k = 1; k <= 8; k++) {
        if (k > 1) kids.push(h('span', { class: 'w14-jump' }, '+' + d));
        const b = h('button', { type: 'button', class: k === pick ? 'on' : '', onclick: () => { pick = k; draw(); } }, String(a + (k - 1) * d));
        kids.push(h('div', { class: 'w14-term' }, h('i', {}, k + (k === 1 ? 'st' : k === 2 ? 'nd' : k === 3 ? 'rd' : 'th')), b));
      }
      MC.fill(stage, h('div', { class: 'w14-terms' }, kids));
      const v = a + (n - 1) * d, p = a + (pick - 1) * d;
      MC.fill(out,
        note(`Tap a box. The **${pick}${pick === 1 ? 'st' : pick === 2 ? 'nd' : pick === 3 ? 'rd' : 'th'}** term is the first term plus **${pick - 1}** jump${pick === 2 ? '' : 's'} of ${d}: ${a} + ${pick - 1} × ${d} = **${p}**.`),
        note(`Which term do you want? Term number **${n}** = ${a} + **${n - 1}** × ${d} = **${v}**. <i>(always one fewer jump than the position)</i>`, 'good'),
        note(`Grace’s way: nth term = d × n + (first − d) = ${d} × ${n} + ${a - d} = **${d * n + (a - d)}** — the same number.`));
    };
    el.append(h('div', { class: 'w14' }, slider('First term a', 1, 20, a, (x) => { a = x; draw(); }), slider('Step d', 1, 9, d, (x) => { d = x; draw(); }), slider('Term number n', 1, 10, n, (x) => { n = x; draw(); }), stage, out));
    draw();
  };

  /* ----- pairing: write the list forwards and backwards, every column adds to the same total */
  W.pairlab = (el, cfg = {}) => {
    let a = cfg.a || 1, d = cfg.d || 1, c = cfg.count || 10;
    const out = h('div');
    const draw = () => {
      const t = Array.from({ length: c }, (_, i) => a + i * d), last = t[c - 1], S = c * (a + last) / 2;
      const rowOf = (arr, cls) => h('tr', { class: cls }, arr.map((x) => h('td', {}, String(x))));
      MC.fill(out,
        h('table', { class: 'w14-table' },
          rowOf(t, ''), rowOf([...t].reverse(), ''), rowOf(t.map(() => a + last), 'sum')),
        note(`Every pair adds to **${a} + ${last} = ${a + last}**. There are **${c}** columns, but we wrote the list **twice**, so the total of one list is half: **${c} × ${a + last} ÷ 2 = ${S}**.`, 'good'));
    };
    el.append(h('div', { class: 'w14' }, slider('First term a', 1, 10, a, (x) => { a = x; draw(); }), slider('Step d', 1, 5, d, (x) => { d = x; draw(); }), slider('How many terms', 2, 12, c, (x) => { c = x; draw(); }), out));
    draw();
  };

  /* ----- fence posts: jumps vs terms */
  W.fencelab = (el, cfg = {}) => {
    const a = cfg.a || 5, d = cfg.d || 4; let j = 6;
    const out = h('div');
    const draw = () => {
      const kids = [];
      for (let k = 0; k <= j; k++) { if (k) kids.push(h('span', { class: 'w14-gap' })); kids.push(h('div', { class: 'w14-post' }, String(a + k * d))); }
      const last = a + j * d;
      MC.fill(out, h('div', { class: 'w14-posts' }, kids),
        note(`**${j}** jumps (the gaps) → **${j + 1}** terms (the posts). The last term is ${a} + ${j} × ${d} = **${last}**.`),
        note(`Going backwards: (last − first) ÷ d = (${last} − ${a}) ÷ ${d} = **${j}** jumps. **Add 1** for the first term → **${j + 1}** terms.`, 'good'));
    };
    el.append(h('div', { class: 'w14' }, slider('Number of jumps', 1, 10, j, (x) => { j = x; draw(); }), out));
    draw();
  };

  /* ----- the kangaroo race: Jum jumps 6 m every time, Per jumps 1, 2, 3, … m */
  W.racelab = (el) => {
    let n = 5; const out = h('div');
    const draw = () => {
      const jum = 6 * n, per = n * (n + 1) / 2, mx = 6 * 14;
      const bar = (label, v, col) => h('div', { class: 'w14-bar', style: { width: Math.max(14, (v / mx) * 100) + '%', background: col } }, `${label}: ${v} m`);
      MC.fill(out, bar('Jum', jum, '#2563eb'), bar('Per', per, '#e0791b'),
        note(per < jum ? `After **${n}** jumps Jum is still ahead by ${jum - per} m.` : per === jum ? `**They are level!** Per has just caught Jum.` : `Per has passed Jum by ${per - jum} m.`, per >= jum ? 'good' : ''));
    };
    el.append(h('div', { class: 'w14' }, slider('Number of jumps', 1, 14, n, (x) => { n = x; draw(); }), out));
    draw();
  };
})();
