/* Week 15 lesson — cycles, units digits and a counting review. The missions are warm-ups written for this page, so the homework is not given away. */
(function () {
  'use strict';
  const { h, $, $$, DAYS } = MC;
  const WEEK = 'week15', PAGE = 'lesson';

  $$('.mission .ask, .nova .say, .big-idea small').forEach((el) => { el.innerHTML = MC.fmt(el.innerHTML); });

  /* ------------------------------------------------------------ badges / progress */
  const SKILLS = {
    week:     { label: 'Week wheel',   emoji: '📅', color: '#3b82f6', tasks: ['w15.wheel', 'w15.back', 'w15.dayn'] },
    pattern:  { label: 'Patterns',     emoji: '✂️', color: '#10b981', tasks: ['w15.cut', 'w15.ant'] },
    units:    { label: 'Units digits', emoji: '⚙️', color: '#f59e0b', tasks: ['w15.engine', 'w15.power'] },
    counting: { label: 'Counting',     emoji: '🏅', color: '#8b5cf6', tasks: ['w15.podium', 'w15.glue'] },
    two:      { label: 'Two wheels',   emoji: '🎡', color: '#e5484d', tasks: ['w15.two'] },
  };
  const BADGE_TEXT = {
    week: 'Full weeks vanish, the remainder stays. The calendar is yours!',
    pattern: 'You can find the block and jump to any position!',
    units: 'Monster powers do not scare you: you only watch the last digit!',
    counting: 'Fill the places, glue the friends. Counting badge!',
    two: 'One wheel at a time. You are ready for the optional challenge!',
  };
  const isDone = (id) => !!(MC.store.get(WEEK, PAGE, id) || {}).done;
  function refreshSkills(announce) {
    const all = Object.values(SKILLS).flatMap((s) => s.tasks);
    MC.setProgress(Math.round((all.filter(isDone).length / all.length) * 100));
    MC.setSkillBar(Object.values(SKILLS).map((s) => ({ label: s.label, emoji: s.emoji, color: s.color, done: s.tasks.every(isDone) })));
    if (!announce) return;
    for (const [k, s] of Object.entries(SKILLS)) {
      if (s.tasks.every(isDone) && !MC.store.get(WEEK, 'lesson-meta', 'badge.' + k)) {
        MC.store.set(WEEK, 'lesson-meta', 'badge.' + k, { seen: 1 });
        MC.badge(s.emoji, `${s.label} badge unlocked!`, BADGE_TEXT[k]);
      }
    }
  }
  const guided = (mount, id, cfg) => MC.guided($(mount), Object.assign({ week: WEEK, page: PAGE, id, onDone: () => refreshSkills(true) }, cfg));
  const pill = (html, cls) => h('span', { class: 'pill' + (cls ? ' ' + cls : ''), html: MC.fmt(html) });

  /* ============================================================== world 1 */
  function labWheel() {
    const st = { n: 0 }, pic = h('div'), out = h('div', { class: 'readout' });
    const draw = (n) => {
      st.n = n; const w = Math.floor(n / 7), r = n % 7;
      pic.replaceChildren(MC.wheel(DAYS, r, 0));
      out.replaceChildren(pill(`${n} days = ${w} full week${w === 1 ? '' : 's'} + **${r}**`), pill(`it is **${DAYS[r]}**`, r === 0 && n ? 'good' : ''));
    };
    $('#wheel-lab').append(MC.range('Days later', 0, 60, 0, draw), pic, out); draw(0);
    guided('#wheel-steps', 'w15.wheel', {
      finale: '🎉 **Full weeks bring you back.** Only the remainder moves you.',
      steps: [
        { type: 'action', q: 'Jump **more than 20 days** ahead and land on **Monday** again.', btn: 'I’m on Monday', check: () => (st.n > 20 && st.n % 7 === 0) || (st.n % 7 ? 'You are not on Monday yet.' : 'Right day, but go further than 20 days.'), ok: () => `${st.n} = 7 × ${st.n / 7}. A multiple of 7 always brings you back.` },
        { q: 'Now without the wheel: **40 days** later. How many **full weeks** is that?', type: 'number', answer: 5, nudge: '7 × 5 = 35 and 7 × 6 = 42.', ok: '5 full weeks (35 days).' },
        { q: 'How many days are **left over**?', type: 'number', answer: 5, nudge: '40 − 35.', ok: 'Remainder 5.' },
        { type: 'choice', q: 'So 40 days after **Monday** is…', choices: ['Friday', 'Saturday', 'Sunday'], answer: 1, ok: 'Mon + 5 = **Saturday**. Slide to 40 to check!', wrongMsgs: { 0: 'Friday is only 4 steps after Monday. Don’t count Monday itself as a step.', 2: 'Sunday is 6 steps after Monday.' } },
      ],
    });
  }
  function missionBack() {
    guided('#back-steps', 'w15.back', {
      finale: '🎉 **Saturday.** Jump back by 7s to a nearby date (20 → 13 → 6), then take small steps.',
      steps: [
        { q: 'Jump back one week from the 20th. Which **date** is also a Thursday?', type: 'number', answer: [13, 6], nudge: '20 − 7.', ok: 'The 13th is a Thursday, and so is the 6th.' },
        { q: 'From the **6th** back to the **1st**: how many days?', type: 'number', answer: 5, nudge: '6 − 1.', ok: '5 days back.' },
        { type: 'choice', q: '5 days **before** Thursday is…', choices: ['Friday', 'Saturday', 'Tuesday'], answer: 1, ok: 'Wed, Tue, Mon, Sun, **Saturday**.', wrongMsgs: { 0: 'Friday is 6 days before Thursday. Count again: Wed is 1.', 2: 'Tuesday is 5 days **after** Thursday. Go the other way.' } },
      ],
    });
  }
  function missionDayN() {
    guided('#dayn-steps', 'w15.dayn', {
      finale: '🎉 **Tuesday.** Two traps here: the leftover cup needs one more day, and **day 1 is already Monday**.',
      steps: [
        { q: '45 cups, 2 a day. How many **full** days (2 cups each)?', type: 'number', answer: 22, nudge: '2 × 22 = 44.', ok: '22 full days use 44 cups.' },
        { q: '1 cup is left. So the box becomes empty on day number…', type: 'number', answer: 23, nudge: 'Rex eats the last cup the day after day 22.', ok: 'Day **23**.' },
        { q: '23 ÷ 7: what is the **remainder**?', type: 'number', answer: 2, nudge: '7 × 3 = 21.', ok: '23 = 3 weeks + 2, so day 23 is like day 2.' },
        { type: 'choice', q: 'Day **1** is Monday. So day 2 is…', choices: ['Monday', 'Tuesday', 'Wednesday'], answer: 1, ok: '**Tuesday**.', wrongMsgs: { 0: 'Monday is day 1.', 2: 'Wednesday is 2 days after Monday, which is day 3. Day 1 is already Monday.' } },
      ],
    });
  }

  /* ============================================================== world 2 */
  function labCut() {
    const block = '123454321'.slice(0, 8), text = Array.from({ length: 32 }, (_, i) => block[i % 8]), st = { len: 0 };
    const strip = h('div', { class: 'strip' }), out = h('div', { class: 'readout' }), btns = h('div', { class: 'cycbtns' }, 'Block length:', [5, 7, 8, 9, 10].map((n) => h('button', { 'data-n': n, onclick: () => { st.len = n; draw(); } }, n)));
    const draw = () => {
      const n = st.len; let bad = 0;
      strip.replaceChildren(...text.map((d, i) => { const miss = n && d !== text[i % n]; if (miss) bad++; return h('span', { class: !n ? '' : miss ? 'bad' : ['', 'b1', 'b2'][Math.floor(i / n) % 3] }, d); }));
      $$('button', btns).forEach((b) => b.classList.toggle('on', +b.dataset.n === n));
      out.replaceChildren(n ? pill(bad ? `✘ ${bad} squares don’t match the first block` : '✅ every block is the same!', bad ? 'hot' : 'good') : pill('Choose a block length'));
    };
    $('#cut-lab').append(btns, strip, out); draw();
    guided('#cut-steps', 'w15.cut', {
      finale: '🎉 **Find the block, divide, look at the remainder.** And remainder 0 means the LAST one of the block.',
      steps: [
        { type: 'action', q: 'Find the block length that makes every block match.', btn: 'Check my cut', check: () => st.len === 8 || (st.len === 9 ? 'So close! 123454321 has 9 digits, but its last 1 is also the start of the next hill. It is written only once.' : 'There are red squares. Try another length.'), ok: 'The block is 12345432: **8** digits. The next 1 starts a new block.' },
        { q: 'We want digit number **100**. What is the **remainder** of 100 ÷ 8?', type: 'number', answer: 4, nudge: '8 × 12 = 96.', ok: '100 = 8 × 12 + 4.' },
        { q: 'So digit number 100 is a…', type: 'number', answer: 4, nudge: 'It is the same as the 4th digit of 12345432.', ok: 'The 4th digit is **4**.' },
        { q: 'Now digit number **80**. 80 ÷ 8 has remainder **0**. Which digit is it?', type: 'number', answer: 2, nudge: 'Remainder 0: the 80th digit is the very end of a block. (The 8th digit is one too.)', hint: 'Look at the last digit of 12345432.', ok: 'Remainder 0 = the **last** digit of the block: **2**.' },
      ],
    });
  }
  function missionAnt() {
    const box = $('#ant-lab'), pic = h('div'), show = (from, hot, tail) => pic.replaceChildren(MC.stepPath(from, from + 8, hot, tail));
    box.append(pic); show(0, [], true);
    guided('#ant-steps', 'w15.ant', {
      onStep: (i) => { if (i === 2) show(96, [98, 99], true); },
      finale: '🎉 **Right.** Point 98 looks exactly like point 2. (The picture now shows the real points 96 to 104.)',
      steps: [
        { q: 'The moves go: right, up, right, down, right, up… How many **moves** before it repeats?', type: 'number', answer: 4, nudge: 'Start at 0. At which point does the picture start again?', ok: 'right, up, right, down: a cycle of **4**.' },
        { q: '98 ÷ 4: what is the **remainder**?', type: 'number', answer: 2, nudge: '4 × 24 = 96.', ok: 'Remainder 2, so point 98 looks like point **2**.' },
        { type: 'choice', q: 'From point 2 to point 3 the ant walks…', choices: ['up', 'right', 'down'], answer: 1, ok: '**Right**, so from 98 to 99 it also walks right.', wrongMsgs: { 0: 'Up is from 1 to 2.', 2: 'Down is from 3 to 4.' } },
      ],
    });
  }

  /* ============================================================== world 3 */
  function labEngine() {
    const st = { base: 2, e: 1, max: {} }, pic = h('div'), out = h('div', { class: 'readout' }), list = h('div', { class: 'strip' });
    const btns = h('div', { class: 'cycbtns' }, 'Base:', [2, 3, 4, 7, 9].map((b) => h('button', { 'data-n': b, onclick: () => { st.base = b; st.e = 1; draw(); } }, b)));
    const cycle = (b) => { const c = [b]; while ((c[c.length - 1] * b) % 10 !== b) c.push((c[c.length - 1] * b) % 10); return c; };
    const draw = () => {
      const c = cycle(st.base), v = (BigInt(st.base) ** BigInt(st.e)).toString();
      st.max[st.base] = Math.max(st.max[st.base] || 0, st.e);
      $$('button', btns).forEach((b) => b.classList.toggle('on', +b.dataset.n === st.base));
      out.replaceChildren(pill(`${st.base}<sup>${st.e}</sup> = ${v.slice(0, -1)}<b style="color:#e5484d;font-size:1.3em">${v.slice(-1)}</b>`));
      list.replaceChildren(...Array.from({ length: st.e }, (_, i) => h('span', { class: ['', 'b1', 'b2'][Math.floor(i / c.length) % 3], title: `exponent ${i + 1}` }, c[i % c.length])));
    };
    $('#engine-lab').append(btns, h('div', { class: 'row' }, h('button', { class: 'btn go', id: 'engine-go', onclick: () => { if (st.e < 16) st.e++; draw(); } }, '× again'), h('button', { class: 'btn ghost small', onclick: () => { st.e = 1; draw(); } }, '↺ Restart')), out, h('div', { class: 'muted' }, 'Last digits so far:'), list, pic);
    draw();
    guided('#engine-steps', 'w15.engine', {
      finale: '🎉 **The last digits run in a small circle.** So 7<sup>50</sup> is as easy as 7<sup>2</sup>.',
      steps: [
        { type: 'action', q: 'Choose base **7** and press “× again” until the last digit is **7** again.', btn: 'It came back!', check: () => (st.max[7] || 0) >= 5 || 'Keep going with base 7: wait for a second 7 in the list.', ok: '7, 9, 3, 1, and then 7 again.' },
        { q: 'How long is the cycle of last digits for 7?', type: 'number', answer: 4, nudge: 'Count 7, 9, 3, 1.', ok: 'A cycle of **4**.' },
        { q: 'Try base **4**. How long is its cycle?', type: 'number', answer: 2, nudge: '4, 6, 4, 6…', ok: '4, 6: a cycle of **2**. Odd exponent → 4, even exponent → 6.' },
        { q: 'What is the last digit of **7<sup>8</sup>**? (8 ÷ 4 has remainder 0)', type: 'number', answer: 1, nudge: 'Remainder 0 means the end of the cycle 7, 9, 3, 1.', ok: '**1**, the last one of the cycle.' },
      ],
    });
  }
  function missionPower() {
    guided('#power-steps', 'w15.power', {
      finale: '🎉 **3.** One power at a time, then add the last digits: 9 + 4 = 13 ends in 3.',
      steps: [
        { type: 'choice', q: '17<sup>50</sup>: which digit of 17 decides the last digits?', choices: ['the 1', 'the 7', 'both'], answer: 1, ok: 'Only the **7**. So 17<sup>50</sup> ends like 7<sup>50</sup>.', wrongMsgs: { 0: 'Try 17 × 17 = 289. The 9 comes from 7 × 7.', 2: 'Try 17 × 17 = 289 and 7 × 7 = 49. Same last digit!' } },
        { q: '50 ÷ 4: what is the **remainder**?', type: 'number', answer: 2, nudge: '4 × 12 = 48.', ok: 'Remainder 2.' },
        { q: 'So the last digit of 17<sup>50</sup> is… (cycle 7, 9, 3, 1)', type: 'number', answer: 9, nudge: 'Take the 2nd one of the cycle.', ok: 'The 2nd one: **9**.' },
        { q: 'The last digit of 4<sup>31</sup> is… (cycle 4, 6)', type: 'number', answer: 4, nudge: '31 is odd.', ok: 'Odd exponent → **4**.' },
        { q: 'Add them. What is the **units digit** of the sum?', type: 'number', answer: 3, nudge: '9 + 4 = 13. The units digit is the last one.', ok: '13 ends in **3**.' },
      ],
    });
  }

  /* ============================================================== world 4 */
  function labPodium() {
    const A = ['🐱', '🐶', '🐸', '🐼'], st = { pick: [], seen: new Set() }, pod = h('div', { class: 'podium' }), btns = h('div', { class: 'animals' }), out = h('div', { class: 'readout' });
    const draw = () => {
      pod.replaceChildren(...['🥇 gold', '🥈 silver'].map((t, i) => h('div', {}, st.pick[i] || '?', h('small', {}, t))));
      btns.replaceChildren(...A.map((a) => h('button', { disabled: st.pick.includes(a) || st.pick.length === 2, 'aria-label': 'choose ' + a, onclick: () => { st.pick.push(a); if (st.pick.length === 2) st.seen.add(st.pick.join('')); draw(); } }, a)), h('button', { onclick: () => { st.pick = []; draw(); } }, '↺'));
      out.replaceChildren(pill(st.pick.length === 2 ? 'Podium full. Press ↺ for another one.' : `Choices left for ${st.pick.length ? 'silver' : 'gold'}: **${4 - st.pick.length}**`), pill(`different podiums found: ${st.seen.size}`, st.seen.size ? 'good' : ''));
    };
    $('#podium-lab').append(pod, btns, out); draw();
    guided('#podium-steps', 'w15.podium', {
      finale: '🎉 **4 × 3 = 12.** The winner is used up, so there is one fewer choice for the next place.',
      steps: [
        { type: 'action', q: 'Make **2 different** podiums.', btn: 'Done', check: () => st.seen.size >= 2 || 'Fill gold and silver, press ↺, then make a different one.', ok: 'Did you see the choices go from 4 to 3?' },
        { q: 'How many choices for **gold**?', type: 'number', answer: 4, nudge: 'Any of the four animals.', ok: '4 choices.' },
        { q: 'After gold is given, how many choices for **silver**?', type: 'number', answer: 3, nudge: 'The gold winner cannot win silver too.', ok: '3 choices.' },
        { q: 'So how many different podiums in all?', type: 'number', answer: 12, nudge: 'For EACH of the 4 golds there are 3 silvers.', ok: '4 × 3 = **12**.' },
      ],
    });
  }
  function labGlue() {
    const all = MC.perms(['🐱', '🐶', '🐸']), tog = (p) => Math.abs(p.indexOf('🐱') - p.indexOf('🐶')) === 1, on = new Set(), grid = h('div', { class: 'lineups' });
    all.forEach((p, i) => { const b = h('button', { onclick: () => { if (on.has(i)) on.delete(i); else on.add(i); b.classList.toggle('tog', on.has(i)); } }, p.join('')); grid.append(b); });
    $('#glue-lab').append(grid);
    guided('#glue-steps', 'w15.glue', {
      finale: '🎉 **Not together = all − together.** Glue the friends into one block, count, and remember × 2 for the two orders inside the block.',
      steps: [
        { type: 'action', q: 'Tap **all** the line-ups with 🐱 and 🐶 side by side.', btn: 'Check my taps', check: () => all.every((p, i) => tog(p) === on.has(i)) || (all.some((p, i) => on.has(i) && !tog(p)) ? 'One of your taps has the frog between them.' : 'There are more. Look for 🐶🐱 too, not just 🐱🐶.'), ok: '4 of the 6 line-ups. Only 2 keep them apart.' },
        { q: 'Now **5** friends in a row. How many line-ups in **all**?', type: 'number', answer: 120, nudge: '5 × 4 × 3 × 2 × 1.', ok: '5 × 4 × 3 × 2 × 1 = 120.' },
        { q: 'Two of them, Ana and Ben, are **glued** together. How many **things** are there to line up now?', type: 'number', answer: 4, nudge: 'The glued pair counts as one thing, plus the 3 others.', ok: '4 things: the pair and 3 friends.' },
        { q: '4 things: 4 × 3 × 2 × 1 = 24 ways. The pair can be Ana-Ben **or** Ben-Ana. So how many line-ups have them **together**?', type: 'number', answer: 48, nudge: '24 × 2.', ok: '24 × 2 = 48.' },
        { q: 'So in how many line-ups are Ana and Ben **not** together?', type: 'number', answer: 72, nudge: '120 − 48.', ok: '120 − 48 = **72**.' },
      ],
    });
  }

  /* ============================================================== world 5 */
  function labTwo() {
    const box = h('div', { class: 'wheels' }), draw = (n) => box.replaceChildren(
      h('div', {}, MC.wheel([1, 2, 3], (n - 1) % 3, -1, '', 220), h('span', { html: `🐸 ${n} ÷ 3 leaves <b>${n % 3}</b>` })),
      h('div', {}, MC.wheel([1, 2, 3, 4, 5], (n - 1) % 5, -1, '', 220), h('span', { html: `🐌 ${n} ÷ 5 leaves <b>${n % 5}</b>` })));
    $('#two-lab').append(MC.range('Move', 1, 40, 1, draw), box); draw(1);
    guided('#two-steps', 'w15.two', {
      finale: '🎉 **Frog on 2, snail on 3.** Two easy questions instead of one hard one.',
      steps: [
        { q: 'Move **128**. The frog has 3 stones: what is the remainder of 128 ÷ 3?', type: 'number', answer: 2, nudge: '3 × 42 = 126.', ok: 'Remainder 2 → frog on stone **2**.' },
        { q: 'The snail has 5 stones. Which **stone** is it on at move 128?', type: 'number', answer: 3, nudge: '5 × 25 = 125.', ok: '128 = 125 + 3 → stone **3**.' },
        { q: 'Move **30**: both remainders are 0. Which stone is the **snail** on?', type: 'number', answer: 5, nudge: 'Remainder 0 = the last stone. Slide to 30 to see.', ok: 'The last one: stone **5** (and the frog is on 3).' },
      ],
    });
  }

  [labWheel, missionBack, missionDayN, labCut, missionAnt, labEngine, missionPower, labPodium, labGlue, labTwo].forEach((fn) => { try { fn(); } catch (e) { console.error('lab failed:', fn.name, e); } });
  refreshSkills(false);
})();
