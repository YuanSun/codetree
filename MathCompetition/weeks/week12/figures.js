/* Week 12 — Tower of Hanoi, doubling & halving (Zeno), plus 3D painted cubes and prime factors.
 * The "Play with it" labs shown after each practice / homework question. The lesson loads this file too (and labs.js on top). */
(function () {
  'use strict';
  const { h, svg } = MC;
  const INK = '#1d2150', MUTED = '#666d96', LINE = '#c8cdf0', GREEN = '#0c7a47', RED = '#b3261e', GOLD = '#f2b84b', BLUE = '#3b82f6', ORANGE = '#ff8a3d';
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = (a, b) => (a / gcd(a, b)) * b;

  if (!document.getElementById('w12-style')) {
    document.head.append(h('style', { id: 'w12-style' }, `
      .w12{margin:6px 0}
      .w12-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:8px 0}
      .w12-split{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start;justify-content:center;margin:8px 0}
      .w12-chip{font:inherit;font-weight:800;border:3px solid var(--line,#c8cdf0);background:#fff;border-radius:12px;padding:6px 14px;cursor:pointer;color:var(--navy,#1d2150);min-width:44px;min-height:40px}
      .w12-chip.on{border-color:var(--navy-2,#4a54d8);background:#e6e9ff}
      .w12-chip:disabled{opacity:.4;cursor:not-allowed}
      .w12-chip.good{background:#d8f2e4;border-color:#2e9b66}.w12-chip.bad{background:#ffe4e1;border-color:#d96a5f}
      .w12-note{background:#f6f5ff;border-radius:12px;padding:10px 14px;margin:8px 0;font-weight:700;line-height:1.45}
      .w12-note.good{background:#d8f2e4;color:#0c5f3a}.w12-note.warn{background:#fff3d6;color:#7a4b00}.w12-note.bad{background:#ffe4e1;color:#8c1d14}
      .w12-big{font-family:var(--head,inherit);font-size:24px;color:var(--navy,#1d2150)}
      .w12-lbl{font-weight:800;color:var(--navy,#1d2150);font-size:13px;text-align:center}
      .w12-slider{display:grid;grid-template-columns:150px 1fr 90px;gap:10px;align-items:center;margin:6px 0;font-weight:800;color:var(--navy,#1d2150)}
      .w12-slider input{width:100%}.w12-slider b{text-align:left}
      .w12-grid{border-collapse:collapse;margin:8px auto;max-width:100%}
      .w12-grid td,.w12-grid th{border:2px solid var(--line,#c8cdf0);padding:5px 10px;text-align:center;font-weight:800}
      .w12-grid tr.hit td{background:#d8f2e4}.w12-grid tr.now td{background:#e6e9ff}
      .w12-step{display:inline-flex;align-items:center;gap:6px;margin:4px 12px 4px 0;font-weight:800;color:var(--navy,#1d2150)}
      .w12-step button{width:34px;height:34px;border-radius:50%;border:3px solid var(--line,#c8cdf0);background:#fff;font-weight:900;font-size:18px;cursor:pointer;color:var(--navy,#1d2150);padding:0;line-height:1}
      .w12-step button:disabled{opacity:.35;cursor:not-allowed}.w12-step b{min-width:34px;text-align:center;font-size:22px}
      .w12-svg{display:block;margin:6px auto;max-width:100%;height:auto}
      .w12-pairs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
      .w12-pairs span{border-radius:10px;padding:5px 10px;font-weight:800;font-size:14px;border:2px solid var(--navy,#1d2150);background:#fff}
      @media (max-width:560px){.w12-slider{grid-template-columns:104px 1fr 64px}}
    `));
  }
  const note = (html, cls = '') => h('div', { class: 'w12-note ' + cls, html: MC.fmt(html) });
  const row = (...k) => h('div', { class: 'w12-row' }, ...k);
  const chip = (text, on, fn, extra) => h('button', Object.assign({ type: 'button', class: 'w12-chip' + (on ? ' on' : ''), onclick: fn }, extra || {}), text);
  const slider = (label, min, max, step, val, onInput, fmt) => {
    const out = h('b', {}), inp = h('input', { type: 'range', min, max, step, value: val, 'aria-label': label });
    const sync = () => { out.textContent = fmt ? fmt(+inp.value) : String(inp.value); };
    inp.addEventListener('input', () => { sync(); onInput(+inp.value); }); sync();
    return { row: h('label', { class: 'w12-slider' }, h('span', {}, label), inp, out), inp, sync };
  };
  /** a − [value] + stepper. Returns {el, get, set}. */
  const stepper = (label, val, min, max, onChange) => {
    let v = val; const out = h('b', {}, String(v)), minus = h('button', { type: 'button', 'aria-label': label + ' minus' }, '−'), plus = h('button', { type: 'button', 'aria-label': label + ' plus' }, '+');
    const set = (n) => { v = Math.max(min, Math.min(max, n)); out.textContent = String(v); minus.disabled = v <= min; plus.disabled = v >= max; };
    minus.onclick = () => { set(v - 1); onChange(v); }; plus.onclick = () => { set(v + 1); onChange(v); }; set(v);
    return { el: h('span', { class: 'w12-step' }, label, minus, out, plus), get: () => v, set };
  };
  const factorize = (n) => { const f = {}; for (let p = 2; p * p <= n; p++) while (n % p === 0) { f[p] = (f[p] || 0) + 1; n /= p; } if (n > 1) f[n] = (f[n] || 0) + 1; return f; };
  const showFactors = (n) => { const f = factorize(n), ks = Object.keys(f).map(Number).sort((a, b) => a - b); return ks.length === 1 && f[ks[0]] === 1 ? 'prime' : ks.map((p) => (f[p] > 1 ? `${p}<sup>${f[p]}</sup>` : String(p))).join(' × '); };
  const frac = (num, den) => (den === 1 ? String(num) : `<span class="frac"><span>${num}</span><span>${den}</span></span>`);
  const fmtNum = (n) => (Number.isInteger(n) ? String(n) : String(+n.toFixed(3)));

  /* =========================================================== powers of 2 that add up to a target (Kangaroo 2014 Q4) */
  /** cfg:{target:100}. Tap powers of 2 to add them; the lab says how many you used and what the fewest is. */
  MC.widgets.powerbits = (el, cfg) => {
    const target = cfg.target || 100, pw = []; for (let p = 1; p <= 2 ** Math.floor(Math.log2(target)); p *= 2) pw.push(p);
    const counts = pw.map(() => 0), bar = h('div'), out = h('div'), tools = row();
    const chips = pw.map((p, i) => { const c = chip('', false, () => { counts[i]++; draw(); }, { 'data-pow': p }); return c; });
    tools.append(...chips, chip('↺ Clear', false, () => { counts.fill(0); draw(); }), chip('🤖 Biggest first', false, () => { counts.fill(0); let r = target; for (let i = pw.length - 1; i >= 0; i--) while (pw[i] <= r) { counts[i]++; r -= pw[i]; } draw(); }, { 'data-auto': '1' }));
    el.append(h('div', { class: 'w12' }, note(`Tap a power of 2 to add one more of it. Make **${target}** using as few as you can. (Tap again to add another copy.)`), tools, bar, out));
    const fewest = target.toString(2).split('').filter((c) => c === '1').length;
    function draw() {
      const total = sum(counts.map((c, i) => c * pw[i])), used = sum(counts);
      chips.forEach((c, i) => { c.textContent = counts[i] ? `${pw[i]} × ${counts[i]}` : String(pw[i]); c.classList.toggle('on', counts[i] > 0); });
      const W = 460, scale = Math.min(1, W / Math.max(total, target)), g = svg('g');
      let x = 4; counts.forEach((c, i) => { for (let k = 0; k < c; k++) { const w = pw[i] * scale * (W - 8) / W * 1; g.append(svg('rect', { x, y: 10, width: Math.max(2, w - 2), height: 34, rx: 5, fill: `hsl(${200 + i * 18},70%,${70 - i * 3}%)`, stroke: INK, 'stroke-width': 1.4 })); if (w > 22) g.append(svg('text', { x: x + w / 2 - 1, y: 33, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 800, fill: INK }, pw[i])); x += w; } });
      const tx = 4 + target * scale; g.append(svg('line', { x1: tx, y1: 4, x2: tx, y2: 52, stroke: RED, 'stroke-width': 3, 'stroke-dasharray': '4 3' }), svg('text', { x: tx, y: 66, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: RED }, `target ${target}`));
      MC.fill(bar, svg('svg', { viewBox: `0 0 ${W + 8} 72`, class: 'w12-svg', style: `width:${W + 8}px` }, g));
      const parts = counts.flatMap((c, i) => Array(c).fill(pw[i])).sort((a, b) => b - a);
      const ok = total === target;
      MC.fill(out, note(parts.length ? `${parts.join(' + ')} = **${total}**${ok ? ` — that is ${target} using **${used}** power${used === 1 ? '' : 's'}.` : total > target ? ' — too much!' : ` — **${target - total}** to go.`}` : 'Nothing added yet.', ok ? (used === fewest ? 'good' : 'warn') : ''),
        ok ? note(used === fewest ? `✅ **${fewest}** is the fewest possible: ${target} in binary is **${target.toString(2)}**, and each “1” is one power of 2.` : `That works, but can you do it with fewer? (Hint: take the biggest power that fits, again and again.)`, used === fewest ? 'good' : '') : null);
    }
    draw();
  };

  /* =========================================================== Tom & Bob: doubling vs adding 2 (Kangaroo 2015 Q24) */
  MC.widgets.cats = (el) => {
    let a = 2, b = 2; const out = h('div');
    const sa = stepper('Tom, day 1:', a, 1, 12, (v) => { a = v; draw(); }), sb = stepper('Bob, day 1:', b, 1, 12, (v) => { b = v; draw(); });
    el.append(h('div', { class: 'w12' }, note('Tom **doubles** every day. Bob catches **2 more** every day. Choose how many each caught on day 1, and look for the same total over the three days.'), row(sa.el, sb.el), out));
    function draw() {
      const tom = [a, 2 * a, 4 * a], bob = [b, b + 2, b + 4], tt = sum(tom), tb = sum(bob), same = tt === tb;
      const tr = (name, arr, t, cls) => `<tr class="${cls}"><th>${name}</th>${arr.map((x) => `<td>${x}</td>`).join('')}<td><b>${t}</b></td></tr>`;
      MC.fill(out, h('table', { class: 'w12-grid', html: `<tr><th></th><th>day 1</th><th>day 2</th><th>day 3</th><th>total</th></tr>${tr('Tom ×2', tom, tt, same ? 'hit' : '')}${tr('Bob +2', bob, tb, same ? 'hit' : '')}` }),
        same ? note(`✅ Both caught **${tt}** mice. Together that is ${tt + tb} mice in 3 days${tt + tb === 42 ? ' — the same 42 as the question!' : '.'} On day 1 together: ${a} + ${b} = **${a + b}**.`, tt + tb === 42 ? 'good' : 'warn') : note(`Tom caught ${tt}, Bob caught ${tb}. ${tt > tb ? 'Tom is ahead — try a smaller start for Tom or a bigger one for Bob.' : 'Bob is ahead — try a bigger start for Tom or a smaller one for Bob.'}`));
    }
    draw();
  };

  /* =========================================================== two growing populations (AMC 8 1996 P7) */
  /** cfg:{a:{name,emoji,start,mult}, b:{…}} — slide the months until the two counts are equal. */
  MC.widgets.growth = (el, cfg) => {
    const A = cfg.a || { name: 'Brent', emoji: '🐠', start: 4, mult: 4 }, B = cfg.b || { name: 'Gretel', emoji: '🐟', start: 128, mult: 2 };
    let m = 0; const out = h('div'), s = slider('Months from now', 0, 8, 1, 0, (v) => { m = v; draw(); }, (v) => String(v));
    el.append(h('div', { class: 'w12' }, s.row, out));
    function draw() {
      const va = (k) => A.start * A.mult ** k, vb = (k) => B.start * B.mult ** k, rows = [];
      for (let k = 0; k <= 8; k++) rows.push(`<tr class="${va(k) === vb(k) ? 'hit' : k === m ? 'now' : ''}"><td>${k}</td><td>${va(k)}</td><td>${vb(k)}</td></tr>`);
      const same = va(m) === vb(m), bar = (v, color) => { const w = Math.min(100, Math.max(1.5, (Math.log2(v) / Math.log2(Math.max(va(8), vb(8)))) * 100)); return `<div style="background:${color};height:16px;border-radius:8px;width:${w}%"></div>`; };
      MC.fill(out, note(`Month **${m}**: ${A.emoji} ${A.name} has **${va(m)}**, ${B.emoji} ${B.name} has **${vb(m)}**.${same ? ' **Equal! ✅**' : va(m) < vb(m) ? ` ${B.name} is still ahead.` : ` ${A.name} has caught up and passed!`}`, same ? 'good' : ''),
        h('div', { html: `<div style="margin:6px 0;font-weight:700;font-size:13px">bars use a squashed (log) scale so both fit</div>${bar(va(m), '#6ea8fe')}<div style="height:6px"></div>${bar(vb(m), '#f5b82e')}` }),
        h('table', { class: 'w12-grid', html: `<tr><th>month</th><th>${A.emoji} ${A.name} (×${A.mult})</th><th>${B.emoji} ${B.name} (×${B.mult})</th></tr>${rows.join('')}` }));
    }
    draw();
  };

  /* =========================================================== climbing stairs 1, 2 or 3 at a time (AMC 8 2010 P25) */
  MC.widgets.stairs = (el, cfg) => {
    let n = cfg.n || 4; const out = h('div'), list = h('div', { class: 'w12-pairs' });
    const s = slider('Stairs', 1, 7, 1, n, (v) => { n = v; draw(); }, (v) => `${v} stairs`);
    el.append(h('div', { class: 'w12' }, note('Jo can climb **1, 2 or 3** stairs at a time. Slide the number of stairs and look at **all** the ways.'), s.row, out, list));
    const ways = (k) => (k === 0 ? [[]] : [1, 2, 3].filter((st) => st <= k).flatMap((st) => ways(k - st).map((w) => [st, ...w])));
    function draw() {
      const f = [1]; for (let k = 1; k <= 7; k++) f[k] = (f[k - 1] || 0) + (f[k - 2] || 0) + (f[k - 3] || 0); const all = ways(n);
      MC.fill(out, note(`**${all.length}** ways to climb ${n} stair${n > 1 ? 's' : ''}.${n >= 4 ? ` Look: ${f[n]} = ${f[n - 1]} + ${f[n - 2]} + ${f[n - 3]}. The **last** step is 1, 2 or 3 — so add the ways to reach the three stairs just below.` : ''}`, 'good'),
        h('table', { class: 'w12-grid', html: `<tr><th>stairs</th>${[1, 2, 3, 4, 5, 6].map((k) => `<td class="${k === n ? 'now' : ''}">${k}</td>`).join('')}</tr><tr><th>ways</th>${[1, 2, 3, 4, 5, 6].map((k) => `<td class="${k === n ? 'now' : ''}"><b>${f[k]}</b></td>`).join('')}</tr>` }));
      MC.fill(list, ...all.map((w) => h('span', {}, w.join('+'))));
    }
    draw();
  };

  /* =========================================================== a road marked with ½, ¼, ⅛ (Kangaroo 2013 Q3) */
  MC.widgets.scalebar = (el, cfg) => {
    const W = 480, x0 = 50, full = 380, X = (t) => x0 + full * t;
    const g = svg('g'), mark = (t, label, up) => { g.append(svg('line', { x1: X(t), y1: 44, x2: X(t), y2: 62, stroke: INK, 'stroke-width': 2 })); if (label) g.append(svg('text', { x: X(t), y: 82, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: INK }, label)); };
    g.append(svg('line', { x1: x0, y1: 53, x2: X(1), y2: 53, stroke: INK, 'stroke-width': 2 }));
    [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 2, '½'], [1, '']].forEach(([t, l]) => mark(t, l));
    g.append(svg('text', { x: x0, y: 98, 'text-anchor': 'middle', 'font-size': 14, 'font-style': 'italic', 'font-weight': 800, fill: INK }, 'Mara'), svg('text', { x: X(1), y: 98, 'text-anchor': 'middle', 'font-size': 14, 'font-style': 'italic', 'font-weight': 800, fill: INK }, 'Bunica'));
    g.append(svg('line', { x1: X(0), y1: 34, x2: X(1 / 8), y2: 34, stroke: BLUE, 'stroke-width': 3 }), svg('text', { x: (X(0) + X(1 / 8)) / 2, y: 26, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: BLUE }, '100 m'));
    const pic = svg('svg', { viewBox: `0 0 ${W + 40} 108`, class: 'w12-svg', style: 'width:520px' }, g);
    if (!cfg.explore) { el.append(h('div', { class: 'w12' }, pic)); return; }
    let k = 1; const lay = h('div'), out = h('div'), st = stepper('Pieces of 100 m:', k, 1, 8, (v) => { k = v; draw(); });
    el.append(h('div', { class: 'w12' }, pic, note('The first **⅛** of the road is **100 m**. Lay down more 100 m pieces until they fill the whole road.'), row(st.el), lay, out));
    function draw() {
      const gg = svg('g'); for (let i = 0; i < 8; i++) { gg.append(svg('rect', { x: 4 + i * 56, y: 6, width: 52, height: 32, rx: 6, fill: i < k ? '#cfe0ff' : '#fff', stroke: i < k ? BLUE : LINE, 'stroke-width': 2 }), svg('text', { x: 4 + i * 56 + 26, y: 28, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: i < k ? INK : '#b7bde0' }, i < k ? '100' : '·')); }
      MC.fill(lay, svg('svg', { viewBox: '0 0 456 46', class: 'w12-svg', style: 'width:456px' }, gg));
      MC.fill(out, note(k === 8 ? '✅ **8** pieces of 100 m fill the road: 8 × 100 = **800 m**. (⅛ of the road is 100 m → the whole road is 8 × 100.)' : `${k} piece${k > 1 ? 's' : ''} = **${k * 100} m** = ${k}/8 of the road. Keep going to 8/8 — the whole road.`, k === 8 ? 'good' : ''));
    }
    draw();
  };

  /* =========================================================== washing glasses: halve, halve, halve (Kangaroo 2016 Q9) */
  MC.widgets.glasses = (el) => {
    let G = 8, guests = 8; const out = h('div'), out2 = h('div');
    const sg = slider('Glasses at the start', 8, 48, 8, G, (v) => { G = v; draw(); }, (v) => String(v));
    const st = stepper('Guests:', guests, 2, 40, (v) => { guests = v; draw(); });
    el.append(h('div', { class: 'w12' }, note('**Step 1.** Slide the number of glasses until exactly **3** are left for David.'), sg.row, out, note('**Step 2.** Half the guests use 1 glass, half use 2. How many guests use that many glasses?'), row(st.el), out2));
    function draw() {
      const j = G / 2, a = j / 2, s = a / 2, rem = [G, j, a, s];
      const labels = ['at the start', 'after Jane', 'after Alex', 'after Sasha'];
      const g = svg('g'); rem.forEach((r, i) => { const bw = Math.max(3, r * 7); g.append(svg('rect', { x: 110, y: 6 + i * 26, width: bw, height: 18, rx: 5, fill: i === 3 ? '#f5b82e' : '#cfe0ff', stroke: INK, 'stroke-width': 1.4 }), svg('text', { x: 104, y: 20 + i * 26, 'text-anchor': 'end', 'font-size': 12, 'font-weight': 800, fill: INK }, labels[i]), svg('text', { x: 116 + bw, y: 20 + i * 26, 'font-size': 13, 'font-weight': 800, fill: INK }, fmtNum(r))); });
      MC.fill(out, svg('svg', { viewBox: '0 0 460 112', class: 'w12-svg', style: 'width:460px' }, g), note(s === 3 ? '✅ **3** glasses left → there were **24** at the start. (Going backwards: 3 × 2 × 2 × 2 = 24.)' : `${fmtNum(s)} glass${s === 1 ? '' : 'es'} left for David. ${s < 3 ? 'Too few — more glasses at the start.' : 'Too many — fewer glasses at the start.'}`, s === 3 ? 'good' : ''));
      const used = guests / 2 + guests;     // half use 1, half use 2
      MC.fill(out2, note(`${guests} guests: half (${guests / 2}) use 1 glass and half use 2 → ${guests / 2} × 1 + ${guests / 2} × 2 = **${fmtNum(used)}** glasses. ${used === 24 ? '✅ That uses all **24** glasses!' : '(We need 24.)'}`, used === 24 ? 'good' : ''));
    }
    draw();
  };

  /* =========================================================== the bouncing ball (AMC 8 2008 P12) */
  MC.widgets.bounce = (el) => {
    let n = 1; const out = h('div'), s = slider('Bounce number', 1, 7, 1, n, (v) => { n = v; draw(); }, (v) => String(v));
    el.append(h('div', { class: 'w12' }, note('The ball is dropped from **3 m**, rises to **2 m** on bounce 1, then to **⅔** of the previous height each time. Slide the bounce number.'), s.row, out));
    const H = (k) => 2 * (2 / 3) ** (k - 1);
    function draw() {
      const g = svg('g'), sc = 70, base = 150;
      g.append(svg('line', { x1: 20, y1: base, x2: 470, y2: base, stroke: INK, 'stroke-width': 2 }), svg('line', { x1: 20, y1: base - 0.5 * sc, x2: 470, y2: base - 0.5 * sc, stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '6 4' }), svg('text', { x: 472, y: base - 0.5 * sc + 4, 'font-size': 12, 'font-weight': 800, fill: RED }, '0.5 m'));
      for (let k = 1; k <= 7; k++) { const hh = H(k), x = 40 + (k - 1) * 62, low = hh < 0.5; g.append(svg('rect', { x, y: base - hh * sc, width: 40, height: hh * sc, rx: 5, fill: k === n ? (low ? '#ffb4ac' : '#cfe0ff') : '#eef0ff', stroke: k === n ? INK : LINE, 'stroke-width': k === n ? 2.5 : 1.5 }), svg('text', { x: x + 20, y: base + 16, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: INK }, `#${k}`), svg('text', { x: x + 20, y: base - hh * sc - 5, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: low ? RED : INK }, hh.toFixed(2))); }
      const k = n, hh = H(k);
      MC.fill(out, svg('svg', { viewBox: '0 0 510 170', class: 'w12-svg', style: 'width:510px' }, g),
        note(`Bounce **${k}**: 2 × (⅔)<sup>${k - 1}</sup> = **${hh.toFixed(3)} m** ${hh >= 0.5 ? '— still reaches 0.5 m.' : '— **below 0.5 m!** First bounce that fails: ' + (H(k - 1) >= 0.5 ? `**${k}**` : '(an earlier one already did)') + '.'}`, hh < 0.5 ? 'warn' : ''));
    }
    draw();
  };

  /* =========================================================== Mr. Cook's candies (Kangaroo 2016 Q27) */
  MC.widgets.candies = (el) => {
    let c = 2; const out = h('div'), st = stepper('Each child gets:', c, 1, 10, (v) => { c = v; draw(); });
    el.append(h('div', { class: 'w12' }, note('Work **backwards** from the last child. Choose how many candies each child receives and see how many Mr. Cook must have bought.'), row(st.el), out));
    function draw() {
      const third = c, beforeEat3 = 2 * c, beforeChild2 = beforeEat3 + c, beforeEat2 = 2 * beforeChild2, beforeChild1 = beforeEat2 + c, beforeEat1 = 2 * beforeChild1;
      const steps = [['start', beforeEat1], ['Mr. Cook eats half', beforeChild1], [`child 1 takes ${c}`, beforeEat2], ['Mr. Cook eats half', beforeChild2], [`child 2 takes ${c}`, beforeEat3], ['Mr. Cook eats half', third], [`child 3 takes the rest (${third})`, 0]];
      MC.fill(out, h('table', { class: 'w12-grid', html: `<tr><th>what happens</th><th>candies in the box</th></tr>${steps.map(([t, v], i) => `<tr class="${i === 0 ? 'hit' : ''}"><td>${t}</td><td>${i === 0 ? `<b>${v}</b>` : v}</td></tr>`).join('')}` }),
        note(`Each child gets **${c}** → he bought **${beforeEat1}** = 14 × ${c}. ${beforeEat1 % 7 === 0 ? 'Always a multiple of **7** (and of 14)!' : ''}`, 'good'), note('Try different numbers: the total is **always 14 × (what one child gets)** — so it is a multiple of 7, whatever the child receives. It is *not* always a multiple of 3, 4, 6 or 11.'));
    }
    draw();
  };

  /* =========================================================== painted cubes in 3D (Kangaroo 2015 Q30 · Kangaroo 2020 Q16) */
  /** cfg:{n:4, mode:'both'|'complete'}. 'both': tap a big face to flip it red / blue and count cubes with both colours.
   *  'complete': tap faces you want COMPLETELY red; a corner cube has only two red faces, so no three mutually-touching faces. */
  MC.widgets.paintcube = (el, cfg) => {
    const n = cfg.n || 4, mode = cfg.mode || 'both', FACES = ['a+', 'a-', 'b+', 'b-', 'top+', 'top-'];
    const NAMES = { 'a+': 'front', 'a-': 'back', 'b+': 'right', 'b-': 'left', 'top+': 'top', 'top-': 'bottom' };
    const state = {}; FACES.forEach((f) => { state[f] = mode === 'both' ? 'blue' : 'plain'; });
    if (mode === 'both') { state['top+'] = 'red'; state['top-'] = 'red'; state['a+'] = 'red'; }
    const vox = []; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let z = 0; z < n; z++) vox.push([a, b, z]);
    const big = (f) => { const [a, b, z] = f.vox; const d = f.dir; return (d === 'a+' && a === n - 1) || (d === 'a-' && a === 0) || (d === 'b+' && b === n - 1) || (d === 'b-' && b === 0) || (d === 'top+' && z === n - 1) || (d === 'top-' && z === 0) ? d : null; };
    const red = [232, 80, 80], blue = [96, 146, 240], gold = [255, 196, 40];
    const outerFaces = (v) => { const [a, b, z] = v, r = []; if (a === n - 1) r.push('a+'); if (a === 0) r.push('a-'); if (b === n - 1) r.push('b+'); if (b === 0) r.push('b-'); if (z === n - 1) r.push('top+'); if (z === 0) r.push('top-'); return r; };
    const cornerBad = (v) => { const o = outerFaces(v); return o.length === 3 && o.every((f) => (mode === 'both' ? state[f] === 'red' : state[f] === 'red')); };
    const out = h('div'), stage = h('div');
    const viewer = MC.view3d(stage, { voxels: vox, height: 300, auto: false, views: true, onTap: (f) => { const d = big(f); if (!d) return; state[d] = mode === 'both' ? (state[d] === 'red' ? 'blue' : 'red') : (state[d] === 'red' ? 'plain' : 'red'); draw(); } });
    viewer.set({ voxels: vox, paint: (f) => { const d = big(f); if (!d) return null; if (cornerBad(f.vox)) return gold; return state[d] === 'red' ? red : state[d] === 'blue' ? blue : null; } });
    el.append(h('div', { class: 'w12' }, note(mode === 'both' ? `Tap a **big face** of the ${n}×${n}×${n} cube to flip it **red ⇄ blue**. Three faces red, three blue — and **no small cube may have 3 red faces** (those corners turn gold).` : `Tap the big faces you want **completely red**. Each small cube has just **two adjacent** red faces — so a **corner** cube can colour only two of its three outer faces. Gold corners = impossible.`), stage, out));
    function draw() {
      viewer.redraw();
      const reds = FACES.filter((f) => state[f] === 'red'), bad = vox.filter(cornerBad).length;
      if (mode === 'both') {
        let both = 0; vox.forEach((v) => { const cs = new Set(outerFaces(v).map((f) => state[f])); if (cs.has('red') && cs.has('blue')) both++; });
        MC.fill(out, note(`Red faces: **${reds.map((f) => NAMES[f]).join(', ') || 'none'}** (${reds.length}). Corner cubes with 3 red faces: **${bad}**.`, bad ? 'bad' : ''),
          note(reds.length === 3 && !bad ? `✅ A good painting! Small cubes with **both red and blue** faces: **${both}**. (Edges where red meets blue: ${both === 24 ? '8 edges × 2 middle cubes + all 8 corners = 24' : `count them`}.)` : reds.length === 3 ? 'Three red faces make a gold corner. Make the red faces **not all touch the same corner** — put two **opposite** faces in the red set.' : `You need exactly **3** red faces (now ${reds.length}).`, reds.length === 3 && !bad ? 'good' : 'warn'));
      } else {
        const complete = reds.length;
        MC.fill(out, note(`Faces to make completely red: **${complete}**. Gold corners that would need **3** red faces: **${bad}**.`, bad ? 'bad' : ''),
          note(!bad && complete ? `✅ Possible! ${complete} completely red face${complete > 1 ? 's' : ''}.${complete === 4 ? ' That is the most: with 5 faces a corner always touches 3 of them.' : ' Can you do more?'}` : bad ? 'A corner cube touches **three** faces but only has **two** red faces. Remove one of the three faces that meet at the gold corner.' : 'Tap faces to choose.', !bad && complete === 4 ? 'good' : !bad && complete ? '' : 'warn'));
      }
    }
    draw();
  };

  /* =========================================================== two creepers on a trunk (CJMC 2021 Q14) */
  MC.widgets.creepers = (el, cfg) => {
    const A = (cfg && cfg.a) || 5, B = (cfg && cfg.b) || 3, TOT = A + B;
    let t = 0, timer = null; const out = h('div'), pic = h('div'), s = slider('Climb height', 0, 1, 1 / 80, 0, (v) => { t = v; stopPlay(); draw(); }, (v) => `${Math.round(v * 100)} %`);
    const play = chip('▶ Climb!', false, () => { if (timer) return stopPlay(); if (t >= 1) { t = 0; } timer = setInterval(() => { t = Math.min(1, t + 0.004); s.inp.value = t; s.sync(); draw(); if (t >= 1) stopPlay(); }, 30); play.textContent = '⏸ Pause'; });
    function stopPlay() { if (timer) { clearInterval(timer); timer = null; } play.textContent = '▶ Climb!'; }
    el.append(h('div', { class: 'w12' }, note(`Look straight down the trunk: the 🌿 golden hop goes **${A} turns clockwise**, the 🌹 tea rose **${B} turns the other way**. They cross each time they are at the same spot. Climb up and count!`), s.row, row(play), pic, out));
    function draw() {
      const ang = (k, dir) => (dir * 2 * Math.PI * k * t), cx = 80, cy = 80, r = 62, g = svg('g');
      g.append(svg('circle', { cx, cy, r, fill: '#f3ede2', stroke: INK, 'stroke-width': 3 }));
      const pos = (a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
      const [gx, gy] = pos(ang(A, 1)), [rx, ry] = pos(ang(B, -1)); g.append(svg('circle', { cx: gx, cy: gy, r: 9, fill: '#e6b800', stroke: INK, 'stroke-width': 2 }), svg('circle', { cx: rx, cy: ry, r: 9, fill: '#e5484d', stroke: INK, 'stroke-width': 2 }), svg('text', { x: cx, y: cy + 5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: MUTED }, 'top view'));
      // the unrolled trunk: x = angle (0..1 of a turn), y = height
      const U = svg('g', { transform: 'translate(190,10)' }), W = 270, Hh = 140;
      U.append(svg('rect', { x: 0, y: 0, width: W, height: Hh, fill: '#fbf8f1', stroke: INK, 'stroke-width': 2 }), svg('text', { x: W / 2, y: Hh + 16, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: MUTED }, 'the trunk cut open and laid flat (left edge = right edge)'));
      const path = (turns, dir, color) => { let d = '', prev = null; for (let i = 0; i <= 400; i++) { const u = (i / 400) * t, x = (((dir * turns * u) % 1) + 1) % 1; const px = x * W, py = Hh - u * Hh; if (prev !== null && Math.abs(x - prev) > 0.5) d += `M${px.toFixed(1)},${py.toFixed(1)}`; else d += (i === 0 || d === '' ? 'M' : 'L') + `${px.toFixed(1)},${py.toFixed(1)}`; prev = x; } return svg('path', { d, fill: 'none', stroke: color, 'stroke-width': 3, 'stroke-linecap': 'round' }); };
      U.append(path(A, 1, '#e6b800'), path(B, -1, '#e5484d'));
      let crosses = 0; for (let m = 0; m <= TOT; m++) { const tm = m / TOT; if (tm <= t + 1e-9) { const x = ((((A * tm) % 1) + 1) % 1) * W, edge = m === 0 || m === TOT; if (!edge) crosses++; U.append(svg('circle', { cx: x, cy: Hh - tm * Hh, r: edge ? 6 : 8, fill: edge ? '#fff' : '#8b5cf6', stroke: INK, 'stroke-width': 2 })); if (edge) U.append(svg('text', { x: x + 9, y: Hh - tm * Hh + (m === 0 ? -6 : 14), 'font-size': 11, 'font-weight': 800, fill: MUTED }, m === 0 ? 'ground' : 'branch')); } }
      MC.fill(pic, svg('svg', { viewBox: '0 0 480 170', class: 'w12-svg', style: 'width:520px' }, g, U));
      MC.fill(out, note(`Crossings so far (not counting the ground or the branch): **${crosses}**.${t >= 1 ? ` At the very top they are together again at the branch. Over the whole climb they turn ${A} + ${B} = **${TOT}** turns *towards* each other → they meet ${TOT} times, and one of those is the branch: ${TOT} − 1 = **${TOT - 1}**.` : ''}`, t >= 1 ? 'good' : ''));
    }
    draw();
  };

  /* =========================================================== zeros at the end of a product (AMC 8 1991 Q13) */
  MC.widgets.zeros = (el, cfg) => {
    let a = (cfg && cfg.a) || 7, b = (cfg && cfg.b) || 3; const out = h('div');
    const sa = stepper('How many 25s:', a, 1, 12, (v) => { a = v; draw(); }), sb = stepper('How many 8s:', b, 1, 12, (v) => { b = v; draw(); });
    el.append(h('div', { class: 'w12' }, note('A zero at the end means a factor **10 = 2 × 5**. Break 25 and 8 into primes, and pair every **5** with a **2**.'), row(sa.el, sb.el), out));
    function draw() {
      const fives = 2 * a, twos = 3 * b, pairs = Math.min(fives, twos), val = 25n ** BigInt(a) * 8n ** BigInt(b), str = val.toString();
      const tiles = (n, label, color) => h('div', { class: 'w12-pairs' }, ...Array.from({ length: n }, (_, i) => h('span', { style: `background:${i < pairs ? '#d8f2e4' : color};min-width:26px;text-align:center` }, label)));
      MC.fill(out, note(`25 = 5 × 5, so ${a} twenty-fives give **${fives}** fives. 8 = 2 × 2 × 2, so ${b} eights give **${twos}** twos.`),
        h('div', { class: 'w12-lbl' }, 'fives'), tiles(fives, '5', '#fff3d6'), h('div', { class: 'w12-lbl' }, 'twos'), tiles(twos, '2', '#e6e9ff'),
        note(`Each 5 with a 2 makes a **10** (green): **${pairs}** pair${pairs === 1 ? '' : 's'} → **${pairs}** zeros. Leftover: ${fives > twos ? fives - twos + ' fives' : twos > fives ? twos - fives + ' twos' : 'nothing'}.`, 'good'),
        h('div', { class: 'w12-note', html: `The real number: <b>${str.slice(0, Math.max(0, str.length - pairs))}</b><span style="color:${GREEN};font-weight:900">${'0'.repeat(pairs)}</span> <small>(trailing zeros you counted: ${(str.match(/0+$/) || [''])[0].length})</small>` }));
    }
    draw();
  };

  /* =========================================================== neither prime nor square, no small prime factor (AMC 8 2012 Q18) */
  MC.widgets.bigprimes = (el) => {
    const cands = [3127, 3133, 3137, 3139, 3149], ps = [53, 59, 61, 67, 71], out = h('div'), pick = row();
    const verdict = (n) => { const f = factorize(n), ks = Object.keys(f).map(Number); if (ks.length === 1 && f[ks[0]] === 1) return ['prime', 'bad', 'is a prime number']; if (Math.min(...ks) < 50) return ['small', 'bad', `has the prime factor ${Math.min(...ks)} (less than 50)`]; if (ks.length === 1 && f[ks[0]] === 2) return ['square', 'bad', 'is a square']; return ['ok', 'good', 'passes all three tests']; };
    cands.forEach((n) => pick.append(chip(String(n), false, (e) => { [...pick.children].forEach((c) => c.classList.remove('on')); e.currentTarget.classList.add('on'); show(n); }, { 'data-n': n })));
    const grid = `<tr><th>×</th>${ps.map((p) => `<th>${p}</th>`).join('')}</tr>${ps.map((p, i) => `<tr><th>${p}</th>${ps.map((q, j) => `<td class="${j < i ? '' : (i === j ? 'bad' : (p * q === 3127 ? 'hit' : ''))}" style="${i === j ? 'background:#ffe4e1' : p * q === 3127 ? 'background:#d8f2e4' : ''}">${j < i ? '' : p * q}</td>`).join('')}</tr>`).join('')}`;
    el.append(h('div', { class: 'w12' }, note('“No prime factor less than 50” means **every** prime factor is **53 or more** (47 is the last prime under 50). “Not prime” means it needs **at least two** factors. Tap each choice and test it.'), pick, out, note('The smallest numbers you can build from two big primes:'), h('table', { class: 'w12-grid', html: grid }), note('Red = a **square** (53 × 53 = 2809 is not allowed). Green = the smallest that works: **53 × 59 = 3127**.', 'good')));
    function show(n) { const [kind, cls, why] = verdict(n); MC.fill(out, note(`**${n}** = ${showFactors(n)} — it ${why}.${kind === 'ok' ? ' ✅ The smallest of the choices that passes.' : ''}`, cls)); }
    MC.fill(out, note('Tap a choice to see its prime factors.'));
  };

  /* =========================================================== common multiples in a range (AMC 8 2003 Q19) */
  MC.widgets.lcmline = (el, cfg) => {
    const nums = (cfg && cfg.nums) || [15, 20, 25], lo = (cfg && cfg.lo) || 1000, hi = (cfg && cfg.hi) || 2000, L = nums.reduce(lcm), W = 520, x0 = 30, full = W - 60, X = (v) => x0 + ((v - lo) / (hi - lo)) * full;
    const colors = ['#e6b800', '#5aa9f0', '#7ed6a0'], g = svg('g'), out = h('div');
    nums.forEach((nm, r) => { const y = 24 + r * 30; g.append(svg('text', { x: 4, y: y + 4, 'font-size': 12, 'font-weight': 800, fill: INK }, nm), svg('line', { x1: x0, y1: y, x2: x0 + full, y2: y, stroke: LINE, 'stroke-width': 2 })); for (let v = Math.ceil(lo / nm) * nm; v <= hi; v += nm) { const common = v % L === 0; g.append(svg('line', { x1: X(v), y1: y - (common ? 11 : 6), x2: X(v), y2: y + (common ? 11 : 6), stroke: common ? RED : colors[r], 'stroke-width': common ? 3 : 1.5 })); } });
    const yb = 24 + nums.length * 30; g.append(svg('text', { x: x0, y: yb + 14, 'font-size': 12, 'font-weight': 800, fill: MUTED }, lo), svg('text', { x: x0 + full, y: yb + 14, 'text-anchor': 'end', 'font-size': 12, 'font-weight': 800, fill: MUTED }, hi));
    const common = []; for (let v = Math.ceil(lo / L) * L; v <= hi; v += L) common.push(v);
    el.append(h('div', { class: 'w12' }, note(`Multiples of ${nums.join(', ')} between ${lo} and ${hi} (one row each). A number is **good** only if it is in **all** rows — the red ticks.`), svg('svg', { viewBox: `0 0 ${W} ${yb + 22}`, class: 'w12-svg', style: `width:${W}px` }, g),
      note(`${nums.map((n) => `${n} = ${showFactors(n)}`).join(' · ')}.<br>To contain all of them you need the **biggest power of each prime**: ${Object.entries(nums.map(factorize).reduce((m, f) => { for (const [p, e] of Object.entries(f)) m[p] = Math.max(m[p] || 0, e); return m; }, {})).map(([p, e]) => (e > 1 ? `${p}<sup>${e}</sup>` : p)).join(' × ')} = **${L}**.`),
      note(`Multiples of ${L} from ${lo} to ${hi}: **${common.join(', ')}** → **${common.length}** numbers. (Check: ${L} × ${Math.ceil(lo / L)} = ${L * Math.ceil(lo / L)}, … ${L} × ${Math.floor(hi / L)} = ${L * Math.floor(hi / L)}.)`, 'good')));
  };

  MC.w12 = { note, row, chip, slider, stepper, factorize, showFactors, frac, fmtNum, sum, gcd, lcm, INK, MUTED, LINE, GREEN, RED, BLUE, GOLD, ORANGE };
})();
