/* The AQJM exam clock, run in Node with a tiny fake page and fake time (no browser, no packages).
 * Started by tests/test_clock.py; by hand:  node tests/aqjm_clock.js */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');

function page() {
  let now = 1e12, ids = 0;
  const jobs = new Map(), saved = {}, listeners = {};
  const add = (fn, ms, every) => { jobs.set(++ids, { fn, at: now + ms, ms: every ? ms : 0 }); return ids; };
  const run = (secs) => {                                  // move time forward, firing the timers in order
    const end = now + secs * 1000;
    for (;;) {
      const next = [...jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      const [id, j] = next; now = j.at;
      if (j.ms) j.at += j.ms; else jobs.delete(id);
      j.fn();
    }
    now = end;
  };
  const flat = (kids) => kids.flat(Infinity).filter((k) => k != null && k !== false);
  const node = (tag, attrs, ...kids) => ({
    tag, kids: flat(kids), style: {}, disabled: false, value: '', textContent: '', ...attrs,
    append(...k) { this.kids.push(...flat(k)); }, setAttribute() {},
    classList: { toggle() {} }, querySelectorAll: () => [],
  });
  const all = (n) => (typeof n === 'object' ? [n, ...n.kids.flatMap(all)] : []);
  const text = (n) => (typeof n === 'object' ? n.textContent + n.kids.map(text).join('') : String(n));
  const root = node('main');
  const document = { body: { dataset: { week: 'aqjm', pageSlug: 'samples' } }, visibilityState: 'visible', addEventListener: (t, f) => { listeners[t] = f; } };
  const key = (w, p, id) => `${w}|${p}|${id}`, copy = (v) => JSON.parse(JSON.stringify(v));
  const MC = {
    h: node, $: () => null, $$: () => [], base: '', fmt: String, toast() {}, confetti() {},
    fill: (el, ...kids) => { el.kids = flat(kids); },
    store: { get: (...k) => saved[key(...k)] || null, set: (w, p, id, v) => { saved[key(w, p, id)] = copy(v); }, del: (...k) => { delete saved[key(...k)]; }, addXP() {} },
  };
  const location = { hash: '', pathname: '/week/aqjm/samples' };
  const sandbox = {
    MC, document, location, console, history: { replaceState: (a, b, url) => { location.hash = url.startsWith('#') ? url : ''; } },
    addEventListener() {}, scrollTo() {}, scrollY: 0, confirm: () => true,
    Date: { now: () => now }, setInterval: (f, ms) => add(f, ms, true), setTimeout: (f, ms) => add(f, ms), clearInterval: (id) => jobs.delete(id), clearTimeout: (id) => jobs.delete(id),
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../static/js/aqjm.js'), 'utf8'), sandbox);
  const problems = [1, 2, 3, 4].map((n) => ({ n, title: `P${n}`, blocks: [{ p: 'text' }], fields: [{ id: 'a', kind: 'int' }] }));
  const boot = () => MC.aqjm(root, { categories: [{ id: 'P3', upto: 4, minutes: 120 }], samples: [{ id: 'y1', year: 'Paper 1', edition: '', problems }] });
  const find = (test, what) => { const n = all(root).find(test); assert(n, `not on the page: ${what}`); return n; };
  const click = (label) => find((n) => n.onclick && text(n).includes(label), label).onclick();
  const left = () => { const [m, s] = text(find((n) => n.class === 'aq-clock', 'clock')).match(/(\d+):(\d+)/).slice(1).map(Number); return m * 60 + s; };
  boot();
  return { run, click, left, boot, document, input: () => find((n) => n.tag === 'input', 'answer box'), shows: (t) => text(root).includes(t),
    sheet: () => find((n) => /aq-sheet( |$)/.test(n.class || ''), 'answer sheet').onclick(), row: (i) => all(root).filter((n) => /aq-sheet-row/.test(n.class || ''))[i].onclick() };
}

/** Seconds the clock loses while `secs` real seconds pass. */
const lost = (p, secs) => { const a = p.left(); p.run(secs); return a - p.left(); };
const near = (got, want, tol = 1) => assert(Math.abs(got - want) <= tol, `clock moved ${got} s, expected ${want} s`);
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
  'practice has no clock': () => { const p = page(); p.click('Practice'); p.run(60); assert.throws(() => p.left()); },
};
let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
process.exit(failed ? 1 : 0);
