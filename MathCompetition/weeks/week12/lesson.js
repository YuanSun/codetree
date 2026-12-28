/* Week 12 lesson — Tower of Hanoi & Zeno. Labs come from figures.js / labs.js (MC.widgets); each ends in a guided worked example. */
(function () {
  'use strict';
  const { $, $$ } = MC;
  const WEEK = 'week12', PAGE = 'lesson';
  $$('.mission .ask, .mission .orig, .nova .say, .big-idea small, .callout').forEach((el) => { el.innerHTML = MC.fmt(el.innerHTML); });

  const SKILLS = {
    hanoi:    { label: 'Hanoi',    emoji: '🗼', color: '#3b82f6', tasks: ['w12.moves', 'w12.rule', 'w12.perdisc'] },
    doubling: { label: 'Doubling', emoji: '✖️', color: '#10b981', tasks: ['w12.ladder', 'w12.quick', 'w12.time', 'w12.k14', 'w12.cats'] },
    halving:  { label: 'Halving',  emoji: '🪵', color: '#f59e0b', tasks: ['w12.stick', 'w12.cut', 'w12.k13', 'w12.glasses'] },
    zeno:     { label: 'Zeno',     emoji: '🏹', color: '#8b5cf6', tasks: ['w12.archer', 'w12.ball', 'w12.time2'] },
  };
  const BADGE_TEXT = {
    hanoi: 'Three rules, one recursive rule: moves(n) = 2 × moves(n − 1) + 1. Tower-mover badge!',
    doubling: 'Powers of 2, doubling sums and numbers that explode. Doubler badge!',
    halving: 'Half, half, half — and the pieces still fit inside one whole. Halver badge!',
    zeno: 'Infinitely many steps can add up to a finite distance — and a finite time. Zeno-buster badge!',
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
  const W = MC.widgets, FR = { tol: 0.0004 };      // fractions typed as 1/8 etc.

  /* ---------------------------------------------------------------- World 1: Hanoi */
  W.hanoi($('#hanoi-lab'), { n: 3, maxN: 6 });
  guided('#moves-steps', 'w12.moves', {
    finale: '🎉 **1, 3, 7, 15, 31.** Look: each number is **double the one before, plus 1**.',
    steps: [
      num('**1 disc** — fewest moves?', 1, '**1** move.', 'Just lift it from A to C.'),
      num('**2 discs** — fewest moves?', 3, '**3** moves: small → B, big → C, small → C.', 'You need the spare needle B. Try it in the lab!'),
      num('**3 discs** — fewest moves?', 7, '**7** moves.', 'Play it with 3 discs and count. Can you do it in fewer than 8?'),
      num('**4 discs** — fewest moves?', 15, '**15** moves.', 'Set the lab to 4 discs. The best is one less than 16.'),
      num('**5 discs** — fewest moves?', 31, '**31** moves.', 'Set the lab to 5 discs. The best is one less than 32.'),
    ] });
  guided('#rule-steps', 'w12.rule', {
    finale: '🎉 **moves(n) = 2 × moves(n − 1) + 1.** Move the small tower away, the biggest disc, then the small tower back — that is why it **doubles** (and +1 for the big disc).',
    steps: [
      { q: 'Before the **BIGGEST** disc can move from A to C, where must **all the other discs** be?', type: 'choice', choices: ['On needle A, under the biggest disc', 'On needle C, the goal', 'On the spare needle B'], answer: 2, ok: '**On B** — the big disc needs A (to leave) and C (to land) completely free of smaller discs.' },
      num('For 5 discs we found 31. Use the rule: 6 discs need **2 × 31 + 1** =', 63, '**63** moves.', '31 doubled is 62, plus 1.'),
      num('7 discs need **2 × 63 + 1** =', 127, '**127** moves.', '63 doubled is 126, plus 1.'),
    ] });
  W.hanoi($('#hanoi-tally-lab'), { n: 4, maxN: 5, tally: true });
  guided('#perdisc-steps', 'w12.perdisc', {
    finale: '🎉 **1 + 2 + 4 + 8 = 15.** The little disc does most of the work: it moves **half** of all the moves!',
    steps: [
      num('In the fewest-move solution for 4 discs, how many times does the **biggest** disc (4) move?', 1, '**1** time — it only needs one trip, A to C.', 'Watch the table: the biggest disc moves once.'),
      num('How many times does the **2nd biggest** disc (3) move?', 2, '**2** times.', 'Look at the table after “Watch the best solution”.'),
      num('How many times does the **3rd biggest** disc (2) move?', 4, '**4** times.', 'Each disc moves twice as often as the one bigger than it.'),
      num('How many times does the **smallest** disc (1) move?', 8, '**8** times.', 'Double again.'),
      num('Add them all: **1 + 2 + 4 + 8** =', 15, '**15** moves — the doubling sum is the number of moves.', '1 + 2 + 4 = 7, then + 8.'),
    ] });

  /* ---------------------------------------------------------------- World 2: doubling */
  W.ladder($('#ladder-lab'));
  guided('#ladder-steps', 'w12.ladder', {
    finale: '🎉 **64, 128, 256, 512, 1024.** Knowing these by heart saves time in every contest.',
    steps: [
      num('**2⁶** =', 64, '**64**.', '2⁵ is 32 — double it.'),
      num('**2⁷** =', 128, '**128**.', 'Double 64.'),
      num('**2⁸** =', 256, '**256**.', 'Double 128.'),
      num('**2⁹** =', 512, '**512**.', 'Double 256.'),
      num('**2¹⁰** =', 1024, '**1024**.', 'Double 512.'),
    ] });
  W.sumdoubles($('#sum-lab'));
  guided('#quick-steps', 'w12.quick', {
    finale: '🎉 **127 = 2⁷ − 1**, **255 = 2⁸ − 1**, and **1023 = 2¹⁰ − 1** → 10 discs.',
    steps: [
      num('**1 + 2 + 4 + 8 + 16 + 32 + 64** =', 127, '**127** = 128 − 1 = 2⁷ − 1.', 'Add 1 to the total and it becomes a power of 2.'),
      num('How many moves does a tower of **8** discs need? (2⁸ − 1)', 255, '**255**.', '2⁸ is 256.'),
      num('A tower needs **1023** moves. How many discs does it have?', 10, '**10** discs: 1023 + 1 = 1024 = 2¹⁰.', 'It is “one less than a power of 2”. Which power? 1024 = 2^?'),
    ] });
  W.timescale($('#time-lab'));
  guided('#time-steps', 'w12.time', {
    finale: '🎉 Doubling grows <b>fast</b>. After about **585 billion years** the world would end — but the sun will be long gone before that.',
    steps: [
      num('10 discs need 1023 moves. At one move per second, that is 1023 seconds. About how many **minutes**? (1023 ÷ 60, nearest whole number)', 17, 'About **17 minutes**.', '1023 ÷ 60 is a bit over 17.', { tol: 0.6 }),
      num('The 64-disc job takes about **585 billion** years. The universe is about **13.8 billion** years old. About **how many times** longer is the job? (nearest whole number)', 42, 'About **42 times** the age of the universe. The world is safe!', '585 ÷ 13.8 — about 40-something.', { tol: 1 }),
    ] });
  W.powerbits($('#powerbits-lab'), { target: 100 });
  guided('#k14-steps', 'w12.k14', {
    finale: '🎉 **(B) 3.** 100 = 64 + 32 + 4. Greedy rule: always take the **biggest power of 2 that still fits**.',
    steps: [
      num('What is the **biggest power of 2** that is less than or equal to 100?', 64, '**64** (128 is too big).', 'Powers of 2: …, 32, 64, 128.'),
      num('100 − 64 =', 36, '**36** left.', '100 − 64.'),
      num('The biggest power of 2 that fits in **36**?', 32, '**32**.', '64 is too big, 32 fits.'),
      num('36 − 32 =', 4, '**4** — and 4 = 2² is itself a power of 2!', '36 − 32.'),
      num('So 100 = 64 + 32 + 4. How many powers of 2 did you use?', 3, '**3** powers → (B).', 'Count the terms: 64, 32, 4.'),
    ] });
  W.cats($('#cats-lab'));
  guided('#cats-steps', 'w12.cats', {
    finale: '🎉 **(C) 8.** Tom: 3, 6, 12 (total 21). Bob: 5, 7, 9 (total 21). Day 1 together: 3 + 5 = 8.',
    steps: [
      num('Tom catches *a* on day 1, then 2*a*, then 4*a*. His total is *a* + 2*a* + 4*a* = (how many?) × *a*', 7, 'Tom’s total is **7a**.', '1 + 2 + 4.'),
      num('Both cats caught the **same** number and together **42**. So each cat caught', 21, 'Each cat caught **21**.', '42 ÷ 2.'),
      num('7 × *a* = 21 → *a* =', 3, 'Tom caught **3** on day 1.', '21 ÷ 7.'),
      num('Bob: *b* + (*b* + 2) + (*b* + 4) = 3*b* + 6 = 21 → *b* =', 5, 'Bob caught **5** on day 1.', '3b = 15.'),
      num('Together on day 1: 3 + 5 =', 8, '**8** → (C).', 'Add Tom’s and Bob’s first day.'),
    ] });
  W.mersenne($('#mersenne-lab'));

  /* ---------------------------------------------------------------- World 3: halving */
  W.stick($('#stick-lab'));
  guided('#stick-steps', 'w12.stick', {
    finale: '🎉 Every day the piece cut **and** the stick left are the same: **1/2, 1/4, 1/8, 1/16 …** The stick shrinks — but is never all gone.',
    steps: [
      num('Day 3: the piece cut is 1/? of the stick. Type it as a fraction like 1/8.', 1 / 8, 'Day 3: **1/8**.', '1/2, 1/4, … halve again.', FR),
      num('Day 4: the stick left is… (a fraction)', 1 / 16, 'Day 4: **1/16** left.', 'Halve 1/8.', FR),
      num('Day 5: the piece cut is… (a fraction)', 1 / 32, 'Day 5: **1/32**.', 'Halve 1/16.', FR),
      num('On day 6 the stick left is 1/__ (type the number)', 64, 'Day 6: **1/64**.', '2⁶ = 64.'),
    ] });
  W.halfsquare($('#sq-lab'));
  guided('#cut-steps', 'w12.cut', {
    finale: '🎉 After **n** days the total cut is **1 − 1/2ⁿ** — always a little **less** than 1.',
    steps: [
      num('After **4** days the total cut is 1/2 + 1/4 + 1/8 + 1/16 =', 15 / 16, '**15/16** (the leftover is 1/16).', '8/16 + 4/16 + 2/16 + 1/16.', FR),
      num('How much of the stick is **left** after 4 days?', 1 / 16, '**1/16**.', '1 − 15/16.', FR),
      { q: 'After *n* days the total cut is 1 − 1/2ⁿ. Can it ever be **exactly 1**?', type: 'choice', choices: ['Yes, after enough days', 'No — there is always a little left, so it only gets closer and closer'], answer: 1, ok: '**No** — 1/2ⁿ is never zero. It gets as close to 1 as you like, but never reaches it.' },
    ] });
  W.scalebar($('#k13-lab'), { explore: true });
  guided('#k13-steps', 'w12.k13', {
    finale: '🎉 **(C) 800 m.** ⅛ of the road = 100 m, so the whole road is **8 × 100**.',
    steps: [
      num('The first ⅛ of the road is 100 m. How many pieces of 100 m make the **whole** road?', 8, '**8** pieces (8/8 = the whole).', 'The whole is 8/8.'),
      num('The road is **8 × 100** = … metres', 800, '**800 m** → (C).', '8 × 100.'),
    ] });
  W.glasses($('#glasses-lab'));
  guided('#glasses-steps', 'w12.glasses', {
    finale: '🎉 **(B) 16 people.** Work backwards: 3 → 6 → 12 → 24 glasses; 16 guests use 8 × 1 + 8 × 2 = 24.',
    steps: [
      num('David has **3** glasses left. Sasha washed **half** of what was there, so before Sasha there were…', 6, '**6**.', '3 is half of what number?'),
      num('Before Alex’s wash there were…', 12, '**12**.', 'Double 6.'),
      num('Before Jane’s wash (at the start) there were…', 24, '**24** glasses.', 'Double 12.'),
      num('Half the guests use 1 glass, half use 2. **On average**, how many glasses does one guest use?', 1.5, '**1.5** glasses per guest.', '(1 + 2) ÷ 2.', { tol: 0.01 }),
      num('Number of guests = 24 ÷ 1.5 =', 16, '**16** → (B).', '24 ÷ 1.5 is 48 ÷ 3.'),
    ] });
  W.bounce($('#bounce-lab'));
  guided('#ball-steps', 'w12.ball', {
    finale: '🎉 **(C) 5.** 2, 1.33, 0.89, 0.59, 0.40 — the **5th** bounce is the first below 0.5 m.',
    steps: [
      num('Bounce 1 reaches **2 m**. Bounce 2 is ⅔ of 2 = (2 decimal places)', 1.33, '**1.33 m**.', '2 × 2 ÷ 3 = 4/3.', { tol: 0.011 }),
      num('Bounce 3 = ⅔ × 1.33 ≈', 0.89, '**0.89 m**.', '4/3 × 2/3 = 8/9.', { tol: 0.011 }),
      num('Bounce 4 ≈', 0.59, '**0.59 m** — still above 0.5.', '8/9 × 2/3 = 16/27.', { tol: 0.011 }),
      num('Bounce 5 ≈', 0.4, '**0.40 m** — below 0.5!', '16/27 × 2/3 = 32/81.', { tol: 0.011 }),
      num('On which bounce does the ball **first** not reach 0.5 m?', 5, '**Bounce 5** → (C).', 'The first bounce that is smaller than 0.5.'),
    ] });

  /* ---------------------------------------------------------------- World 4: Zeno */
  W.archer($('#archer-lab'));
  guided('#archer-steps', 'w12.archer', {
    finale: '🎉 The gap is **always exactly as big as the last step**, and the next step is half of it. That is why Zeno thought the arrow never arrives — but the **sizes** of the steps add up to 1.',
    steps: [
      num('After step 3 the arrow has covered 7/8. The **gap** left to the target is 1/?', 8, 'The gap is **1/8**.', '1 − 7/8.'),
      num('The **last step** (step 3) was 1/? of the road. Type the denominator.', 8, 'Step 3 was **1/8** — exactly the size of the gap now.', 'Step 1 = 1/2, step 2 = 1/4, step 3 = ?'),
      num('The next step is **half of the gap**: 1/8 ÷ 2 = 1/? (denominator)', 16, 'Step 4 is **1/16**.', 'Half of 1/8.'),
    ] });
  W.timesum($('#timesum-lab'), { T: 10 });
  guided('#time2-steps', 'w12.time2', {
    finale: '🎉 Infinitely many steps, but their **times** add up to a finite **10 seconds**. The arrow arrives! Zeno’s mistake: he thought an endless list must have an endless sum.',
    steps: [
      num('The whole flight takes **10 s**. Step 1 (half the distance) takes 5 s. Step 2 takes… (seconds)', 2.5, '**2.5 s**.', 'Half of 5.', { tol: 0.001 }),
      num('Step 3 takes… (seconds)', 1.25, '**1.25 s**.', 'Half of 2.5.', { tol: 0.001 }),
      num('Add the first three steps: 5 + 2.5 + 1.25 =', 8.75, '**8.75 s** — and 1.25 s are still to come.', '5 + 2.5 = 7.5.', { tol: 0.001 }),
      { q: 'If we add the times of **all** infinitely many steps, the total time is…', type: 'choice', choices: ['infinite — the arrow never arrives', '10 seconds — finite, the arrow arrives', '5 seconds'], answer: 1, ok: '**10 seconds** — the pieces 5 + 2.5 + 1.25 + … get closer and closer to 10, never beyond.' },
    ] });
  W.harmonic($('#harmonic-lab'));
  W.koch($('#koch-lab'));

  refreshSkills(false);
})();
