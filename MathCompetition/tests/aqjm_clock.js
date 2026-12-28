/* The AQJM exam clock (static/js/aqjm.js) on a fake page with fake time.
 * Started by tests/test_clock.py; by hand:  node tests/aqjm_clock.js */
'use strict';
const assert = require('assert');
const { fakePage, near, runTests } = require('./fake_page.js');

const problems = [1, 2, 3, 4].map((n) => ({ n, title: `P${n}`, blocks: [{ p: 'text' }], fields: [{ id: 'a', kind: 'int' }] }));
function page() {
  const p = fakePage('aqjm.js', 'aqjm', 'samples');
  p.boot = () => p.MC.aqjm(p.root, { categories: [{ id: 'P3', upto: 4, minutes: 120 }], samples: [{ id: 'y1', year: 'Paper 1', edition: '', problems }] });
  p.left = () => p.clock('aq-clock');
  p.input = () => p.find((n) => n.tag === 'input', 'answer box');
  p.sheet = () => p.find((n) => /aq-sheet( |$)/.test(n.class || ''), 'answer sheet').onclick();
  p.row = (i) => p.all(p.root).filter((n) => /aq-sheet-row/.test(n.class || ''))[i].onclick();
  p.boot();
  return p;
}

/** Seconds the clock loses while `secs` real seconds pass. */
const lost = (p, secs) => { const a = p.left(); p.run(secs); return a - p.left(); };
const exam = () => { const p = page(); p.click('Exam'); return p; };

const tests = {
  'one second per second from 120:00': () => { const p = exam(); assert.equal(p.left(), 7200); near(lost(p, 60), 60); },
  'jumps from the answer sheet do not speed it up': () => { const p = exam(); for (let i = 0; i < 6; i++) { p.sheet(); p.row(i % 4); } near(lost(p, 60), 60); },
  'Next and Previous do not speed it up': () => { const p = exam(); for (let i = 0; i < 3; i++) { p.click('Next'); p.click('Previous'); } near(lost(p, 60), 60); },
  'jumping quickly does not stop it': () => { const p = exam(); for (let i = 0; i < 40; i++) { p.run(0.5); p.click(i % 2 ? 'Previous' : 'Next'); } p.run(1); near(7200 - p.left(), 21, 2); },
  'leaving the paper pauses it': () => { const p = exam(); p.run(60); p.click('← Papers'); p.run(300); p.click('Continue'); near(7200 - p.left(), 60); near(lost(p, 60), 60); },
  'a hidden page pauses it': () => { const p = exam(); p.document.visibilityState = 'hidden'; near(lost(p, 300), 0); p.document.visibilityState = 'visible'; near(lost(p, 60), 60); },
  'a reload resumes from the saved time': () => { const p = exam(); p.run(60); p.boot(); near(7200 - p.left(), 60, 5); },
  'time up locks the answers': () => { const p = exam(); p.run(7201); assert.equal(p.left(), 0); assert(p.shows('Time is up')); assert(p.input().disabled); },
  'Start over gives a fresh paper and a full clock': () => {
    const p = exam(), box = p.input(); box.value = '12'; box.oninput(); p.run(600); p.click('← Papers');
    assert(p.shows('1 / 4 answered')); p.click('Start over');
    assert(/answers to 1 problem and the time used/.test(p.asked[0]), p.asked[0]); assert(!p.shows('Continue'));
    p.run(60); p.click('Exam'); assert.equal(p.left(), 7200); assert.equal(p.input().value, ''); near(lost(p, 60), 60);
  },
  'saying no to Start over keeps the paper': () => {
    const p = exam(), box = p.input(); box.value = '12'; box.oninput(); p.run(600); p.click('← Papers');
    p.answer.yes = false; p.click('Start over'); p.click('Continue'); near(7200 - p.left(), 600); assert.equal(p.input().value, '12');
  },
  'practice has no clock': () => { const p = page(); p.click('Practice'); p.run(60); assert.throws(() => p.left()); },
};
runTests(tests);
