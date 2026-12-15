/* Week 14 lesson — arithmetic sequences. Labs come from figures.js (MC.widgets); each ends in a guided worked example. */
(function () {
  'use strict';
  const { $, $$ } = MC;
  const WEEK = 'week14', PAGE = 'lesson';
  $$('.mission .ask, .mission .orig, .nova .say, .big-idea small, .callout').forEach((el) => { el.innerHTML = MC.fmt(el.innerHTML); });

  const SKILLS = {
    jump: { label: 'Jump', emoji: '🪜', color: '#3b82f6', tasks: ['w14.warm', 'w14.rule', 'w14.inlist', 'w14.turn1', 'w14.k11', 'w14.k19'] },
    add:  { label: 'Add up', emoji: '🧮', color: '#10b981', tasks: ['w14.pairs', 'w14.count', 'w14.turn2'] },
    word: { label: 'Word problems', emoji: '📝', color: '#f59e0b', tasks: ['w14.pushups', 'w14.bananas', 'w14.kang'] },
  };
  const BADGE_TEXT = {
    jump: 'Find the rule, then jump: nth term = first + (n − 1) × d. Jumper badge!',
    add: 'Pair the first with the last: sum = (first + last) × (number of terms) ÷ 2. Gauss badge!',
    word: 'Call the unknown first term x, then use the sum rule. Problem-solver badge!',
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
  const pick = (q, choices, answer, ok, wrongMsgs) => ({ q, type: 'choice', choices, answer, ok, wrongMsgs });
  const W = MC.widgets;

  /* ---------------------------------------------------------------- World 1: jump */
  guided('#warm-steps', 'w14.warm', {
    finale: '🎉 Rules so far: **add 3**, **double**, **squares** (1×1, 2×2, 3×3, 4×4…), and **add 1, then 2, then 3…** Only the first one — add the **same** number every time — is an **arithmetic** sequence.',
    steps: [
      num('**3, 6, 9, 12, …** What comes next?', 15, '**15** — add 3 each time.', 'How much do you add each time?'),
      num('**1, 2, 4, 8, 16, …** What comes next?', 32, '**32** — double each time.', 'Each term is double the one before.'),
      num('**1, 4, 9, 16, …** What comes next?', 25, '**25** — these are 1×1, 2×2, 3×3, 4×4, so next is 5×5.', 'Look at 1×1, 2×2, 3×3…'),
      num('**2, 3, 5, 8, 12, …** What comes next?', 17, '**17** — the jumps are +1, +2, +3, +4, so next is +5.', 'Write the jumps between the terms.'),
    ] });
  W.seqlab($('#seq-lab'), { a: 4, d: 3 });
  guided('#rule-steps', 'w14.rule', {
    finale: '🎉 **nth term = first + (n − 1) × d** — and Grace’s way, **d × n + (first − d)**, gives the same number. For 4, 7, 10, 13 both give **3n + 1**.',
    steps: [
      pick('**4, 7, 10, 13, …** What is the rule from one term to the next?', ['add 3', 'multiply by 2', 'add 4'], 0, '**Add 3** — the next term is the current term + 3. So d = 3.'),
      num('Use “first + (n − 1) × d” for **5, 8, 11, 14, …** The 10th term is 5 + 9 × 3 =', 32, '**32.**', 'Nine jumps of 3 is 27, then add 5.'),
      num('For 4, 7, 10, 13 the rule is 3 × n + 1. What is the **100th** term?', 301, '**301** (3 × 100 + 1).', '3 × 100 = 300, then + 1.'),
    ] });
  guided('#inlist-steps', 'w14.inlist', {
    finale: '🎉 **The test:** (number − first) ÷ d must be a **whole number**. The whole number is the number of jumps; **add 1** for the term number.',
    steps: [
      num('To get from 7 to 102 you must add 5 some whole number of times. First, 102 − 7 =', 95, '**95.**', '102 − 7.'),
      pick('Is 95 divisible by 5?', ['Yes', 'No'], 0, '**Yes** — 95 ÷ 5 = 19, so 102 **is** in the list.'),
      num('That is 19 jumps from the first term. Which **term number** is 102?', 20, '**20th term** — 19 jumps, plus 1 for the first term.', 'The first term needs no jump.'),
    ] });
  guided('#turn1-steps', 'w14.turn1', {
    finale: '🎉 (a) **99** (b) **9** (c) **101 is** in the list (14 jumps, the 15th term), **200 is not** (197 is not a multiple of 7).',
    steps: [
      num('(a) 4, 9, 14, 19, … the **20th** term = 4 + 19 × 5 =', 99, '**99.**', 'd = 5. Nineteen jumps.'),
      num('(b) 3rd term = 17, 7th term = 33. From the 3rd to the 7th there are 4 jumps for 33 − 17 = 16. So d =', 4, '**d = 4.**', '16 ÷ 4.'),
      num('Go back from the 3rd term (17) to the 1st: two jumps of 4. The **1st** term is 17 − 2 × 4 =', 9, '**9.**', '17 − 8.'),
      pick('(c) 3, 10, 17, 24, … Is **101** a term? (101 − 3) ÷ 7 = 14.', ['Yes', 'No'], 0, '**Yes** — 14 is a whole number (it is the 15th term).'),
      pick('Is **200** a term? (200 − 3) ÷ 7 = 197 ÷ 7 …', ['Yes', 'No'], 1, '**No** — 197 ÷ 7 is not a whole number (7 × 28 = 196).'),
    ] });
  guided('#k11-steps', 'w14.k11', {
    finale: '🎉 **(B) 46.** The terms are 4, 11, 18, … — each is 4 more than a multiple of 7. Only 46 − 4 = 42 is divisible by 7.',
    steps: [
      num('Try the test on **46**: 46 − 4 =', 42, '**42.**', '46 − 4.'),
      pick('Is 42 divisible by 7?', ['Yes', 'No'], 0, '**Yes** — 42 ÷ 7 = 6, so 46 is the 7th term.'),
      pick('Now 45: 45 − 4 = 41. Is 41 divisible by 7?', ['Yes', 'No'], 1, '**No** — so 45 is not in the list. (47 − 4 = 43, 48 − 4 = 44, 49 − 4 = 45: none works.)'),
    ] });
  guided('#k19-steps', 'w14.k19', {
    finale: '🎉 **(A) 397.** 1 + 99 × 4 = 397.',
    steps: [
      num('1, 5, 9, 13, … what is d?', 4, '**d = 4.**', 'Subtract two neighbours.'),
      num('The 100th term = 1 + 99 × 4 =', 397, '**397** → (A).', '99 × 4 = 396.'),
    ] });

  /* ---------------------------------------------------------------- World 2: add */
  W.pairlab($('#pair-lab'), { a: 1, d: 1, count: 10 });
  guided('#pairs-steps', 'w14.pairs', {
    finale: '🎉 **1 + 2 + … + 100 = 5050.** The student who found this was ten-year-old Carl Gauss — the contest is named after him!',
    steps: [
      num('Set the lab to 1 … 10. Every pair (1 + 10, 2 + 9, …) adds to…', 11, '**11.**', 'Look at the green row.'),
      num('How many pairs are there when you write 1 to 10 in two rows of 5? (The 10 terms make **half** as many pairs)', 5, '**5 pairs** → 5 × 11 = **55**.', '10 terms in 2 rows = 5 columns… 5 pairs of 11.'),
      num('Now **1 + 2 + 3 + … + 100**: each pair adds to 1 + 100 =', 101, '**101.**', '1 + 100.'),
      num('There are **100 ÷ 2 = 50** pairs of 101. The sum is 50 × 101 =', 5050, '**5050.**', '50 × 100 = 5000, plus 50.'),
    ] });
  W.fencelab($('#fence-lab'), { a: 5, d: 4 });
  guided('#count-steps', 'w14.count', {
    finale: '🎉 **(3 + 99) × 25 ÷ 2 = 51 × 25 = 1275.** Count first, then pair!',
    steps: [
      num('**3, 7, 11, …, 99** — d = 4. How many terms? (99 − 3) ÷ 4 + 1 =', 25, '**25 terms.**', '96 ÷ 4 = 24 jumps, +1.'),
      num('What does each pair add to? (first + last = 3 + 99)', 102, '**102.**', '3 + 99.'),
      num('Sum = 102 × 25 ÷ 2 =', 1275, '**1275.**', '102 ÷ 2 = 51, and 51 × 25 = 1275.'),
    ] });
  guided('#turn2-steps', 'w14.turn2', {
    finale: '🎉 (a) **650** (b) **2500** (c) **210**. Count the terms, then (first + last) × terms ÷ 2.',
    steps: [
      num('(a) 2 + 4 + … + 50: how many terms? (50 − 2) ÷ 2 + 1 =', 25, '**25 terms.**', '48 ÷ 2 = 24, + 1.'),
      num('(a) The sum = (2 + 50) × 25 ÷ 2 =', 650, '**650.**', '52 × 25 = 1300, half is 650.'),
      num('(b) 1 + 3 + … + 99: how many terms? (99 − 1) ÷ 2 + 1 =', 50, '**50 terms.**', '98 ÷ 2 = 49, + 1.'),
      num('(b) The sum = (1 + 99) × 50 ÷ 2 =', 2500, '**2500.**', '100 × 50 ÷ 2.'),
      num('(c) Logs 20, 19, …, 1: the stack has (1 + 20) × 20 ÷ 2 =', 210, '**210 logs.**', '21 × 20 = 420, half is 210.'),
    ] });

  /* ---------------------------------------------------------------- World 3: word problems */
  guided('#pushups-steps', 'w14.pushups', {
    finale: '🎉 **(E) 40.** Day 1 = 10, then 15, 20, 25, 30, 35, 40 — total 175 ✓.',
    steps: [
      num('We do not know day 1. Call it **x**. On day 7 she did 6 jumps of 5 more: day 7 = x + ?', 30, 'Day 7 = **x + 30**.', '6 × 5.'),
      num('Sum = (x + x + 30) × 7 ÷ 2 = 175. Multiply both sides by 2 and divide by 7: **2x + 30** =', 50, '**2x + 30 = 50.**', '175 × 2 ÷ 7 = 50.'),
      num('So 2x = 20 and **x** =', 10, '**x = 10** push-ups on day 1.', '50 − 30 = 20, then half.'),
      num('Day 7 = x + 30 =', 40, '**40** → (E).', '10 + 30.'),
    ] });
  guided('#bananas-steps', 'w14.bananas', {
    finale: '🎉 **(D) 32.** Day 1 = 8, then 14, 20, 26, 32 — total 100 ✓.',
    steps: [
      num('Call day 1 **x**. On May 5 (4 jumps of 6) he ate x + ?', 24, 'May 5 = **x + 24**.', '4 × 6.'),
      num('Sum = (x + x + 24) × 5 ÷ 2 = 100. So **2x + 24** =', 40, '**2x + 24 = 40.**', '100 × 2 ÷ 5.'),
      num('So **x** =', 8, '**x = 8.**', '40 − 24 = 16, half is 8.'),
      num('May 5 = 8 + 24 =', 32, '**32** → (D).', '8 + 24.'),
    ] });
  W.racelab($('#race-lab'));
  guided('#kang-steps', 'w14.kang', {
    finale: '🎉 **(B) 11.** Per’s total is 1 + 2 + … + 11 = 66 = Jum’s 11 × 6. Setting n(n + 1) ÷ 2 = 6n gives n + 1 = 12.',
    steps: [
      num('After n jumps Jum is 6 × n metres from the start. After **10** jumps Jum has gone…', 60, '**60 m.**', '6 × 10.'),
      num('Per after 10 jumps: 1 + 2 + … + 10 = 10 × 11 ÷ 2 =', 55, '**55 m** — Jum is still ahead.', '10 × 11 = 110, half.'),
      num('Per catches Jum when n × (n + 1) ÷ 2 = 6 × n. Divide both sides by n: (n + 1) ÷ 2 = 6, so n + 1 = 12 and **n** =', 11, '**11 jumps** → (B).', '12 − 1.'),
    ] });

  refreshSkills(false);
})();
