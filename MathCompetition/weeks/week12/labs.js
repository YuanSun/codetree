/* Week 12 lesson labs: a playable Tower of Hanoi, the doubling ladder, halving pictures, Zeno's archer, fun facts.
 * Needs figures.js first (shared helpers on MC.w12). */
(function () {
  'use strict';
  const { h, svg } = MC;
  const { note, row, chip, slider, stepper, frac, sum, INK, MUTED, LINE, GREEN, RED, BLUE, GOLD } = MC.w12;
  const W = MC.widgets;
  const big = (n) => BigInt(n).toLocaleString('en-US');

  /* =========================================================== Tower of Hanoi you can play */
  /** cfg:{n:3, maxN:6, tally:false}. Tap a needle to pick up its top disc, tap another needle to drop it. */
  W.hanoi = (el, cfg = {}) => {
    const maxN = cfg.maxN || 6; let n = cfg.n || 3, pegs, moves, sel, hist, tally, runner = null, msg = '', won = false;
    const stage = h('div'), out = h('div'), tallyBox = h('div'), tools = row(), sizes = row();
    const best = () => 2 ** n - 1;
    const solution = (k, a, b, c, acc = []) => { if (k === 0) return acc; solution(k - 1, a, c, b, acc); acc.push([k, a, c]); solution(k - 1, b, a, c, acc); return acc; };   // move k discs from a to c using b
    function reset(newN) {
      stopRun(); if (newN) n = newN;
      pegs = [Array.from({ length: n }, (_, i) => n - i), [], []]; moves = 0; sel = null; hist = []; tally = Array(n + 1).fill(0); msg = ''; won = false; draw();
    }
    function tryMove(from, to) {
      const src = pegs[from], dst = pegs[to];
      if (!src.length) return false;
      const d = src[src.length - 1];
      if (dst.length && dst[dst.length - 1] < d) { msg = '🚫 A bigger disc can never go on a smaller one!'; return false; }
      src.pop(); dst.push(d); moves++; tally[d]++; hist.push([from, to, d]); msg = '';
      if (pegs[2].length === n) { won = true; msg = moves === best() ? `🏆 Perfect! ${moves} moves — the fewest possible (2^${n} − 1 = ${best()}).` : `✅ Done in ${moves} moves. The fewest possible is ${best()} — can you match it?`; if (cfg.onWin) cfg.onWin({ n, moves, best: best() }); }
      return true;
    }
    function tap(i) {
      if (runner || won) return;
      if (sel === null) { if (pegs[i].length) { sel = i; msg = ''; } else msg = 'That needle is empty — pick up a disc first.'; }
      else if (sel === i) sel = null;
      else { tryMove(sel, i); sel = null; }
      draw();
    }
    function undo() { if (runner || !hist.length) return; const [from, to, d] = hist.pop(); pegs[to].pop(); pegs[from].push(d); moves--; tally[d]--; sel = null; won = false; msg = ''; draw(); }
    function stopRun() { if (runner) { clearInterval(runner); runner = null; } if (watch) watch.textContent = '🤖 Watch the best solution'; }
    function run() {
      if (runner) { stopRun(); return; }
      reset(); const seq = solution(n, 0, 1, 2); let i = 0; watch.textContent = '⏸ Stop';
      runner = setInterval(() => { if (i >= seq.length) { stopRun(); return; } const [, from, to] = seq[i++]; tryMove(from, to); draw(); }, Math.max(180, 700 - n * 70));
      if (!seq.length) stopRun();
    }
    const watch = chip('🤖 Watch the best solution', false, run, { 'data-watch': '1' });
    for (let k = 1; k <= maxN; k++) sizes.append(chip(`${k} disc${k > 1 ? 's' : ''}`, k === n, () => reset(k), { 'data-n': k }));
    tools.append(chip('↺ Start again', false, () => reset()), chip('↶ Undo', false, undo, { 'data-undo': '1' }), watch);
    el.append(h('div', { class: 'w12' }, sizes, stage, tools, out, cfg.tally ? tallyBox : null));
    function draw() {
      [...sizes.children].forEach((c, i) => c.classList.toggle('on', i + 1 === n));
      const Wd = 500, Hh = 190, px = [90, 250, 410], base = 168, dh = 18, g = svg('g');
      g.append(svg('rect', { x: 14, y: base, width: Wd - 28, height: 10, rx: 5, fill: '#b98a4e' }));
      [0, 1, 2].forEach((i) => {
        g.append(svg('rect', { x: px[i] - 4, y: 40, width: 8, height: base - 40, rx: 4, fill: '#8a6a3a' }), svg('text', { x: px[i], y: 188, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: MUTED }, 'ABC'[i]));
        pegs[i].forEach((d, k) => {
          const w = 34 + d * (96 / maxN), lift = sel === i && k === pegs[i].length - 1, y = base - (k + 1) * dh - (lift ? 26 : 0);
          g.append(svg('rect', { x: px[i] - w / 2, y, width: w, height: dh - 2, rx: 7, fill: `hsl(${(d * 47) % 360},75%,${lift ? 72 : 62}%)`, stroke: INK, 'stroke-width': lift ? 3 : 1.6 }), svg('text', { x: px[i], y: y + 13, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: INK }, d));
        });
        const hit = svg('rect', { x: px[i] - 75, y: 0, width: 150, height: Hh, fill: 'transparent', style: 'cursor:pointer', role: 'button', tabindex: 0, 'aria-label': `needle ${'ABC'[i]}`, 'data-peg': i });
        hit.addEventListener('click', () => tap(i)); hit.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(i); } });
        g.append(hit);
      });
      MC.fill(stage, svg('svg', { viewBox: `0 0 ${Wd} ${Hh}`, class: 'w12-svg', style: 'width:540px;background:#fff9ec;border:3px solid #f1e3c4;border-radius:18px' }, g));
      MC.fill(out, note(`Moves so far: **${moves}** · the fewest possible for ${n} disc${n > 1 ? 's' : ''}: **2<sup>${n}</sup> − 1 = ${best()}**`), msg ? note(msg, won ? 'good' : msg.startsWith('🚫') ? 'bad' : '') : (!moves && !runner ? note(`Goal: move the whole tower from **A** to **C**. Tap a needle to lift its top disc, then tap where it should go.`) : null));
      if (cfg.tally) MC.fill(tallyBox, h('table', { class: 'w12-grid', html: `<tr><th>disc (1 = smallest)</th>${Array.from({ length: n }, (_, i) => `<td>${i + 1}</td>`).join('')}<th>all</th></tr><tr><th>times moved</th>${Array.from({ length: n }, (_, i) => `<td><b>${tally[i + 1]}</b></td>`).join('')}<td><b>${moves}</b></td></tr>` }));
    }
    reset();
    return { get: () => ({ n, moves, won }), reset };
  };

  /* =========================================================== the doubling ladder (powers of 2) */
  W.ladder = (el) => {
    const rows = [], inputs = [];
    for (let k = 1; k <= 10; k++) {
      const v = 2 ** k, tr = h('tr', {}, h('td', { html: `2<sup>${k}</sup>` }), h('td', { html: k === 1 ? '2' : Array(k).fill(2).join(' × ') }));
      if (k <= 5) tr.append(h('td', {}, h('b', {}, String(v))));
      else {
        const inp = h('input', { type: 'text', inputmode: 'numeric', 'aria-label': `2 to the power ${k}`, style: 'width:90px;font:inherit;font-weight:800;text-align:center;border:3px solid #c8cdf0;border-radius:10px;padding:4px', 'data-k': k });
        inp.addEventListener('input', () => { const ok = inp.value.trim() === String(v); inp.style.borderColor = ok ? '#2e9b66' : '#c8cdf0'; inp.style.background = ok ? '#d8f2e4' : '#fff'; tr.className = ok ? 'hit' : ''; if (ok) inp.disabled = true; check(); });
        inputs.push([inp, v]); tr.append(h('td', {}, inp));
      }
      rows.push(tr);
    }
    const out = h('div');
    const check = () => { const d = inputs.filter(([i, v]) => i.value.trim() === String(v)).length; MC.fill(out, note(d === inputs.length ? '✅ The whole ladder, 2 to 1024! Knowing these by heart makes contest problems much faster.' : `Keep doubling: each rung is **twice** the one above. ${d} of ${inputs.length} filled.`, d === inputs.length ? 'good' : '')); };
    el.append(h('div', { class: 'w12' }, h('table', { class: 'w12-grid', html: '' }, ...rows), out)); check();
  };

  /* =========================================================== 1 + 2 + 4 + … + the extra 1 joins everything up */
  W.sumdoubles = (el) => {
    let n = 4, plus = false; const out = h('div'), view = h('div');
    const s = slider('Blocks', 1, 8, 1, n, (v) => { n = v; draw(); }, (v) => String(v)), add = chip('➕ Add 1 more', false, () => { plus = !plus; add.classList.toggle('on', plus); add.textContent = plus ? '➖ Take the 1 away' : '➕ Add 1 more'; draw(); }, { 'data-plus': '1' });
    el.append(h('div', { class: 'w12' }, s.row, row(add), view, out));
    function draw() {
      const tot = 2 ** n - 1, scale = 440 / 2 ** n, g = svg('g'); let x = 10;
      for (let k = 0; k < n; k++) { const w = 2 ** k * scale; g.append(svg('rect', { x, y: 24, width: w - 2, height: 36, rx: 5, fill: `hsl(${200 + k * 20},70%,${72 - k * 2}%)`, stroke: INK, 'stroke-width': 1.5 })); if (w > 18) g.append(svg('text', { x: x + w / 2 - 1, y: 47, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 800, fill: INK }, 2 ** k)); x += w; }
      if (plus) { g.append(svg('rect', { x, y: 24, width: scale - 2, height: 36, rx: 5, fill: GOLD, stroke: INK, 'stroke-width': 1.5 }), svg('text', { x: x + scale / 2, y: 47, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: INK }, '+1'), svg('rect', { x: 8, y: 20, width: 2 ** n * scale + 0, height: 44, rx: 8, fill: 'none', stroke: GREEN, 'stroke-width': 3, 'stroke-dasharray': '7 4' })); }
      MC.fill(view, svg('svg', { viewBox: '0 0 460 74', class: 'w12-svg', style: 'width:480px' }, g));
      const terms = Array.from({ length: n }, (_, k) => 2 ** k).join(' + ');
      MC.fill(out, note(`${terms} = **${tot}**`), plus ? note(`${tot} + 1 = **${tot + 1}** = 2<sup>${n}</sup> — the extra 1 makes every block join into one big power of 2. So the sum of the blocks is **2<sup>${n}</sup> − 1**.`, 'good') : note(`Press **Add 1 more** and watch what happens to the total.`));
    }
    draw();
  };

  /* =========================================================== how long would the 64-disc tower take? */
  W.timescale = (el) => {
    let n = 10; const out = h('div'), s = slider('Discs', 1, 64, 1, n, (v) => { n = v; draw(); }, (v) => String(v));
    el.append(h('div', { class: 'w12' }, note('The priests make **one move every second**, day and night. Slide the number of discs.'), s.row, out));
    const human = (sec) => {
      const S = Number(sec), min = 60, hr = 3600, day = 86400, yr = 31557600;
      if (sec < 120n) return `${sec} seconds`;
      if (S < 2 * hr) return `about ${Math.round(S / min)} minutes`;
      if (S < 2 * day) return `about ${Math.round(S / hr)} hours`;
      if (S < 2 * yr) return `about ${Math.round(S / day)} days`;
      const y = S / yr; return y < 1e6 ? `about ${Math.round(y).toLocaleString('en-US')} years` : y < 1e9 ? `about ${(y / 1e6).toFixed(0)} million years` : `about ${(y / 1e9).toFixed(0)} billion years`;
    };
    function draw() {
      const moves = 2n ** BigInt(n) - 1n, big_ = n === 64, ratio = Number(moves) / 31557600 / 13.8e9;
      MC.fill(out, h('div', { class: 'w12-big' }, `${n} disc${n > 1 ? 's' : ''} → ${big(moves)} moves`), note(`At 1 move per second: **${human(moves)}**.`, big_ ? 'warn' : ''),
        big_ ? note(`The universe is about **13.8 billion** years old. This job takes about **${ratio.toFixed(0)} times** longer than that. The world is safe!`, 'good') : n >= 40 ? note('Still going — keep sliding up to 64!') : null);
    }
    draw();
  };

  /* =========================================================== is 2^n − 1 prime? */
  W.mersenne = (el) => {
    const rows = []; for (let n = 2; n <= 11; n++) { const v = 2 ** n - 1, f = MC.w12.factorize(v), prime = Object.keys(f).length === 1 && Object.values(f)[0] === 1; rows.push(`<tr class="${prime ? 'hit' : ''}"><td>${n}</td><td>${v}</td><td>${prime ? 'prime ✅' : MC.w12.showFactors(v)}</td></tr>`); }
    el.append(h('div', { class: 'w12' }, h('table', { class: 'w12-grid', html: `<tr><th>discs n</th><th>2<sup>n</sup> − 1</th><th>prime or not?</th></tr>${rows.join('')}` }),
      note('If 2<sup>n</sup> − 1 is prime, then n must be prime too. But careful: 11 is prime, and 2<sup>11</sup> − 1 = 2047 = **23 × 89** is **not** prime! (In 1876 Édouard Lucas — the man who invented Hanoi — proved by hand that 2<sup>127</sup> − 1, a 39-digit number, is prime.)')));
  };

  /* =========================================================== the Zhuangzi stick */
  W.stick = (el) => {
    let d = 0; const bar = h('div'), out = h('div'), cut = chip('✂️ Cut half of what is left', false, () => { if (d < 10) { d++; draw(); } }, { 'data-cut': '1' });
    el.append(h('div', { class: 'w12' }, note('Every day we cut **half of the stick that is left**. The stick is 1 foot long (一尺).'), row(cut, chip('↺ New stick', false, () => { d = 0; draw(); })), bar, out));
    function draw() {
      cut.disabled = d >= 10;
      const Wd = 480, g = svg('g'); let x = 10, len = 460;
      for (let k = 1; k <= d; k++) { const w = len / 2; g.append(svg('rect', { x, y: 14, width: Math.max(1, w - 1.5), height: 38, rx: 4, fill: `hsl(${30 + k * 22},80%,${72 - k}%)`, stroke: INK, 'stroke-width': 1.3 })); if (w > 30) g.append(svg('text', { x: x + w / 2, y: 38, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 800, fill: INK }, `1/${2 ** k}`)); x += w; len -= w; }
      g.append(svg('rect', { x, y: 14, width: Math.max(2, len), height: 38, rx: 4, fill: '#c9a46a', stroke: INK, 'stroke-width': 1.6, 'stroke-dasharray': d ? '0' : '0' }), svg('text', { x: x + Math.max(2, len) / 2, y: 72, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: MUTED }, d ? 'left' : 'the whole stick'));
      MC.fill(bar, svg('svg', { viewBox: `0 0 ${Wd} 80`, class: 'w12-svg', style: `width:${Wd}px` }, g));
      const rows = Array.from({ length: d }, (_, i) => `<tr><td>${i + 1}</td><td>${frac(1, 2 ** (i + 1))}</td><td>${frac(1, 2 ** (i + 1))}</td></tr>`).join('');
      MC.fill(out, d ? h('table', { class: 'w12-grid', html: `<tr><th>day</th><th>piece cut</th><th>stick left</th></tr>${rows}` }) : null, note(d === 0 ? 'Press **Cut half** to start.' : d < 10 ? `After ${d} day${d > 1 ? 's' : ''}: the piece cut is ${frac(1, 2 ** d)} and the stick left is also ${frac(1, 2 ** d)}. The stick gets shorter — but it is **never** gone.` : `Ten days: still ${frac(1, 1024)} of a foot left! Zhuangzi: even after ten thousand ages you cannot finish it.`, d >= 10 ? 'good' : ''));
    }
    draw();
  };

  /* =========================================================== ½ + ¼ + ⅛ + … fills a square */
  W.halfsquare = (el) => {
    let k = 3; const view = h('div'), out = h('div'), s = slider('Pieces added', 1, 10, 1, k, (v) => { k = v; draw(); }, (v) => String(v));
    el.append(h('div', { class: 'w12' }, s.row, view, out));
    function draw() {
      const S = 260, g = svg('g'); let x = 0, y = 0, w = S, hh = S;
      g.append(svg('rect', { x, y, width: S, height: S, fill: '#e8e8ef', stroke: INK, 'stroke-width': 2 }));
      for (let i = 0; i < k; i++) {
        let px = x, py = y, pw, ph;
        if (i % 2 === 0) { pw = w / 2; ph = hh; x += pw; w -= pw; } else { pw = w; ph = hh / 2; y += ph; hh -= ph; }
        g.append(svg('rect', { x: px, y: py, width: pw, height: ph, fill: `hsl(${30 + i * 25},80%,${70 - i}%)`, stroke: INK, 'stroke-width': 1.3 }));
        if (pw > 22 && ph > 16) g.append(svg('text', { x: px + pw / 2, y: py + ph / 2 + 4, 'text-anchor': 'middle', 'font-size': Math.min(15, pw / 3), 'font-weight': 800, fill: INK }, `1/${2 ** (i + 1)}`));
      }
      MC.fill(view, svg('svg', { viewBox: `-4 -4 ${S + 8} ${S + 8}`, class: 'w12-svg', style: 'width:300px' }, g));
      const terms = Array.from({ length: k }, (_, i) => `1/${2 ** (i + 1)}`).join(' + ');
      MC.fill(out, note(`${terms} = ${frac(2 ** k - 1, 2 ** k)} — the grey part left over is ${frac(1, 2 ** k)}, exactly as small as the last piece.`), note(k >= 8 ? 'Almost the whole square — but there is **always** a little grey left. The pieces never add up to more than **1**.' : 'Keep adding pieces.', k >= 8 ? 'good' : ''));
    }
    draw();
  };

  /* =========================================================== Zeno's arrow: half, half, half … */
  W.archer = (el) => {
    let k = 1, timer = null; const view = h('div'), zoom = h('div'), out = h('div');
    const s = slider('Steps taken', 0, 12, 1, k, (v) => { k = v; stop(); draw(); }, (v) => String(v));
    const play = chip('▶ Fly the arrow', false, () => { if (timer) return stop(); k = 0; timer = setInterval(() => { k++; s.inp.value = k; s.sync(); draw(); if (k >= 12) stop(); }, 650); play.textContent = '⏸ Stop'; }, { 'data-play': '1' });
    function stop() { if (timer) { clearInterval(timer); timer = null; } play.textContent = '▶ Fly the arrow'; }
    el.append(h('div', { class: 'w12' }, note('The arrow flies **half** of the way to the target, then half of what is left, then half again …'), s.row, row(play), view, zoom, out));
    function draw() {
      const L = 420, x0 = 40, g = svg('g'), cov = 1 - 1 / 2 ** k;
      g.append(svg('line', { x1: x0, y1: 56, x2: x0 + L, y2: 56, stroke: INK, 'stroke-width': 3 }));
      for (let i = 1; i <= k && i <= 8; i++) { const a = 1 - 1 / 2 ** (i - 1), b = 1 - 1 / 2 ** i; g.append(svg('rect', { x: x0 + a * L, y: 40, width: Math.max(1, (b - a) * L - 1), height: 12, fill: `hsl(${200 + i * 15},70%,60%)` })); }
      g.append(svg('text', { x: x0, y: 86, 'text-anchor': 'middle', 'font-size': 20 }, '🏹'), svg('text', { x: x0 + L, y: 86, 'text-anchor': 'middle', 'font-size': 20 }, '🎯'), svg('text', { x: x0 + cov * L, y: 30, 'text-anchor': 'middle', 'font-size': 18 }, '➤'));
      g.append(svg('rect', { x: x0 + cov * L, y: 42, width: (1 - cov) * L, height: 14, fill: 'none', stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
      MC.fill(view, svg('svg', { viewBox: '0 0 500 96', class: 'w12-svg', style: 'width:520px' }, g));
      const g2 = svg('g'); g2.append(svg('rect', { x: 4, y: 6, width: 452, height: 18, fill: 'none', stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '4 3' }), svg('rect', { x: 4, y: 6, width: 226, height: 18, fill: '#8ec9ff', stroke: INK }), svg('text', { x: 117, y: 20, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: INK }, 'next step = half the gap'));
      MC.fill(zoom, k > 0 ? h('div', {}, h('div', { class: 'w12-lbl', html: `🔍 zoom in on the gap (it is ${frac(1, 2 ** k)} of the road, blown up to full width)` }), svg('svg', { viewBox: '0 0 460 30', class: 'w12-svg', style: 'width:480px' }, g2)) : null);
      const rows = []; for (let i = 1; i <= Math.min(k, 6); i++) rows.push(`<tr class="${i === k ? 'now' : ''}"><td>${i}</td><td>${frac(2 ** i - 1, 2 ** i)}</td><td>${frac(1, 2 ** i)}</td><td>${frac(1, 2 ** i)}</td></tr>`);
      MC.fill(out, k ? h('table', { class: 'w12-grid', html: `<tr><th>step</th><th>covered</th><th>gap left</th><th>last step</th></tr>${rows.join('')}${k > 6 ? '<tr><td colspan="4">…</td></tr>' : ''}` }) : null,
        note(k === 0 ? 'Move the slider or press **Fly the arrow**.' : `After ${k} step${k > 1 ? 's' : ''} the gap is ${frac(1, 2 ** k)} — **exactly as big as the last step**. The next step is half of it. There is **always** a gap… and always one more step. So the arrow can never arrive?! 🤔`));
    }
    draw();
  };

  /* =========================================================== all the step TIMES add up to a finite time */
  W.timesum = (el, cfg = {}) => {
    const T = cfg.T || 10; let n = 5; const out = h('div'), s = slider('Steps counted', 1, 60, 1, n, (v) => { n = v; draw(); }, (v) => String(v));
    el.append(h('div', { class: 'w12' }, note(`The arrow flies at a steady speed and the whole flight takes **${T} seconds**. Step 1 takes ${T}/2 s, step 2 takes ${T}/4 s, … each step takes **half** as long as the one before.`), s.row, out));
    function draw() {
      const partial = T * (1 - 2 ** -n), calc = T * (1 - Math.pow(2, -n)), rows = [];
      for (let i = 1; i <= Math.min(n, 8); i++) rows.push(`<tr class="${i === n ? 'now' : ''}"><td>${i}</td><td>${(T / 2 ** i).toFixed(4).replace(/\.?0+$/, '')} s</td><td>${(T * (1 - 2 ** -i)).toFixed(4).replace(/\.?0+$/, '')} s</td></tr>`);
      MC.fill(out, h('table', { class: 'w12-grid', html: `<tr><th>step</th><th>time of that step</th><th>total so far</th></tr>${rows.join('')}${n > 8 ? '<tr><td colspan="3">…</td></tr>' : ''}` }),
        note(`After **${n}** steps the total is ${T} × (1 − 1/2<sup>${n}</sup>). A calculator says: **${calc === T ? String(T) : String(+calc.toPrecision(15))} s**.`, ''),
        note(calc === T ? `🧮 Your calculator now shows exactly **${T}** — but it is only **rounding**: it runs out of digits. The true total is still a hair under ${T}: the missing piece is ${T}/2<sup>${n}</sup> s. The infinite number of steps adds up to **${T} seconds — finite!** The arrow arrives. ✅` : `The total keeps creeping up towards **${T} s** but never passes it. Slide up to 54 or more steps and watch the calculator.`, calc === T ? 'good' : ''));
    }
    draw();
  };

  /* =========================================================== fun fact: shrinking pieces that never stop adding up */
  W.harmonic = (el) => {
    let e = 1; const out = h('div'), s = slider('Pieces added', 0, 3, 0.1, e, (v) => { e = v; draw(); }, (v) => Math.round(10 ** v).toLocaleString('en-US'));
    el.append(h('div', { class: 'w12' }, note('Race: **halves** (½ + ¼ + ⅛ + …) against **1/k pieces** (1 + ½ + ⅓ + ¼ + …). Both have smaller and smaller pieces.'), s.row, out));
    function draw() {
      const N = Math.round(10 ** e); let hs = 0, hv = 0; for (let k = 1; k <= N; k++) { hs += 1 / k; hv += 1 / 2 ** k; }
      const bar = (v, max, color) => `<div style="background:${color};height:16px;border-radius:8px;width:${Math.max(2, Math.min(100, (v / max) * 100))}%"></div>`;
      MC.fill(out, note(`With **${N.toLocaleString('en-US')}** pieces:`), h('div', { html: `<div style="font-weight:800;margin:4px 0">halves: ${hv.toFixed(6)}</div>${bar(hv, 8, '#6ea8fe')}<div style="font-weight:800;margin:10px 0 4px">1/k pieces: ${hs.toFixed(3)}</div>${bar(hs, 8, '#f5b82e')}<div style="font-size:12px;color:${MUTED};margin-top:4px">(the bars stop at 8)</div>` }),
        note('The halves **stay below 1**. The 1/k pieces keep growing — very slowly: to pass a total of 2 you need about **4** pieces, 3 → **11**, 10 → **12,367** pieces, 100 → about **1.5 × 10<sup>43</sup>** pieces. (Proving this needs university maths: the *harmonic series*.)'));
    }
    draw();
  };

  /* =========================================================== fun fact: the Koch snowflake */
  W.koch = (el) => {
    let k = 2; const view = h('div'), out = h('div'), s = slider('Step', 0, 4, 1, k, (v) => { k = v; draw(); }, (v) => String(v));
    el.append(h('div', { class: 'w12' }, s.row, view, out));
    const flake = (steps) => {
      const S = 280, cx = 150, v = [[cx, 20], [cx + S / 2, 20 + S * Math.sqrt(3) / 2], [cx - S / 2, 20 + S * Math.sqrt(3) / 2]]; let pts = v;
      for (let st = 0; st < steps; st++) {
        const next = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), nx = dy / len, ny = -dx / len, pk = [a[0] + dx / 2 + nx * len * Math.sqrt(3) / 6, a[1] + dy / 2 + ny * len * Math.sqrt(3) / 6];
          next.push(a, [a[0] + dx / 3, a[1] + dy / 3], pk, [a[0] + 2 * dx / 3, a[1] + 2 * dy / 3]);
        }
        pts = next;
      }
      return pts;
    };
    function draw() {
      const pts = flake(k), edge = 3 * (4 / 3) ** k, area = 1.6 - 0.6 * (4 / 9) ** k;
      MC.fill(view, svg('svg', { viewBox: '0 0 300 270', class: 'w12-svg', style: 'width:340px;max-width:100%' }, svg('polygon', { points: pts.map((p) => p.map((q) => q.toFixed(1)).join(',')).join(' '), fill: '#cfe6ff', stroke: INK, 'stroke-width': k > 3 ? 0.7 : 1.5, 'stroke-linejoin': 'round' })));
      MC.fill(out, h('table', { class: 'w12-grid', html: `<tr><th>step</th><th>edges</th><th>length of the edge (first side = 1)</th><th>area (× first triangle)</th></tr><tr><td>${k}</td><td>${3 * 4 ** k}</td><td><b>${edge.toFixed(2)}</b></td><td><b>${area.toFixed(2)}</b></td></tr>` }),
        note('Each step replaces every edge by **4 edges, each ⅓ as long**: the edge grows by **4/3** every time and **never stops**. But the area only creeps up towards **1.6** triangles. A finite area with an infinite edge! (Its dimension is about 1.26 — between a line and a plane.)'));
    }
    draw();
  };
})();
