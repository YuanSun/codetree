/* The mock-exam clock (static/js/exam.js) of every unit with an "exam" page: CJMC, Gauss, AMC 8, and any added later.
 * Unlike AQJM it follows the wall clock, so it keeps running while the page is hidden or closed, as in a real contest.
 * Started by tests/test_clock.py; by hand:  node tests/exam_clock.js */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const { fakePage, near, runTests } = require('./fake_page.js');

const WEEKS = path.join(__dirname, '../weeks');
const read = (...p) => JSON.parse(fs.readFileSync(path.join(WEEKS, ...p), 'utf8'));
// the official time limits; a new exam must be added here
const MINUTES = { 'cjmc2021-exam2': 90, cjmc2024: 90, cjmc2026: 90, 'gauss2025-g7': 60, 'amc8-2022': 40, 'amc8-2025': 40 };

const units = fs.readdirSync(WEEKS).filter((u) => fs.existsSync(path.join(WEEKS, u, 'week.json')))
  .flatMap((u) => read(u, 'week.json').pages.filter((p) => p.type === 'exam').map((p) => ({ u, slug: p.slug, data: read(u, p.file) })));

const tests = { 'every exam has its official time limit': () => assert.deepEqual(Object.fromEntries(units.map((x) => [x.u, x.data.exam.minutes])), MINUTES) };
for (const { u, slug, data } of units) {
  const total = MINUTES[u] * 60;
  const page = () => {
    const p = fakePage('exam.js', u, slug);
    p.boot = () => p.MC.exam(p.root, data);
    p.left = () => p.clock('ex-timer');
    p.option = (q, i) => p.all(p.find((n) => n.id === `exq-${data.questions[q].id}`, `question ${q + 1}`)).filter((n) => n.class === 'opt')[i].onclick();
    p.boot();
    return p;
  };
  const exam = () => { const p = page(); p.click('Start the exam'); return p; };
  const add = (name, fn) => { tests[`${u}: ${name}`] = fn; };

  add('one second per second from the full time', () => { const p = exam(); assert.equal(p.left(), total); p.run(60); near(total - p.left(), 60); });
  add('answering, clearing and jumping do not change the speed', () => {
    const p = exam();
    data.questions.forEach((q, i) => { p.option(i, 0); p.option(i, 1); p.find((n) => n.title === `Question ${i + 1}`, 'answer-sheet button').onclick(); });
    p.click('Clear');
    p.click('Finish'); p.click('Keep working');
    p.run(60); near(total - p.left(), 60); assert.equal(p.timers(), 1);
  });
  add('it keeps running while the page is hidden', () => { const p = exam(); p.document.visibilityState = 'hidden'; p.run(300); near(total - p.left(), 300); });
  add('it keeps running while the page is closed, and the answers are kept', () => {
    const p = exam(); p.option(0, 2); p.run(60); p.skip(300); p.boot();
    near(total - p.left(), 360); assert(p.shows(`1 / ${data.questions.length} answered`)); p.run(60); near(total - p.left(), 420);
  });
  add('time up marks the exam', () => { const p = exam(); p.run(total - 2); assert(!p.shows('Time is up')); p.run(3); assert(p.shows('Time is up')); assert(p.shows(`time used ${MINUTES[u]}:0`)); assert.equal(p.timers(), 0); });
  add('time up while the page is closed marks it on return', () => { const p = exam(); p.skip(total + 600); p.boot(); assert(p.shows('Time is up')); assert(p.shows(`time used ${MINUTES[u]}:00 of`), 'time used is more than the limit'); assert.equal(p.timers(), 0); });
  add('finishing early stops the clock', () => {
    const p = exam(); p.run(600); p.click('Finish'); p.click('Yes, mark it'); p.run(300);
    assert(p.shows(`time used 10:00 of ${MINUTES[u]}:00`)); assert.equal(p.timers(), 0);
    const r = p.MC.store.get(u, slug, 'result'); near(r.run.secs, 600); assert.equal(r.runs.length, 1);            // what the parent report reads
  });
  add('taking it again starts one fresh clock', () => {
    const p = exam(); p.run(600); p.click('Finish'); p.click('Yes, mark it'); p.click('Take it again'); p.click('Start the exam');
    assert.equal(p.left(), total); p.run(60); near(total - p.left(), 60); assert.equal(p.timers(), 1);
  });
  add('untimed practice never runs out', () => {
    const p = page(); p.find((n) => n.id === 'ex-untimed', 'untimed box').checked = true; p.click('Start the exam');
    p.run(total + 60); assert(p.shows('no timer')); assert(!p.shows('Time is up'));
  });
}
runTests(tests);
