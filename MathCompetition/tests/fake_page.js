/* A tiny fake page with fake time for testing the clocks in static/js (Node only: no browser, no packages).
 * Used by aqjm_clock.js and exam_clock.js. */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');

/** Load static/js/<script> into a fake page. `week`/`pageSlug` are the page's data attributes. */
exports.fakePage = function (script, week, pageSlug) {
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
    replaceChildren(...k) { this.kids = flat(k); }, scrollIntoView() {},
    append(...k) { this.kids.push(...flat(k)); }, setAttribute() {},
    classList: { toggle() {} }, querySelectorAll: () => [],
  });
  const all = (n) => (typeof n === 'object' ? [n, ...n.kids.flatMap(all)] : []);
  const text = (n) => (typeof n === 'object' ? n.textContent + (n.html || '') + n.kids.map(text).join('') : String(n));
  const root = node('main'), disk = {}, asked = [], answer = { yes: true };
  const document = { body: { dataset: { week, pageSlug } }, visibilityState: 'visible', addEventListener: (t, f) => { listeners[t] = f; } };
  const key = (w, p, id) => `${w}|${p}|${id}`, copy = (v) => JSON.parse(JSON.stringify(v));
  const MC = {
    h: node, $: (sel) => all(root).find((n) => `#${n.id}` === sel) || null, $$: () => [], base: '', fmt: String, choice: String, widgets: {}, toast() {}, confetti() {},
    fill: (el, ...kids) => { el.kids = flat(kids); },
    store: { get: (...k) => saved[key(...k)] || null, set: (w, p, id, v) => { saved[key(w, p, id)] = copy(v); }, del: (...k) => { delete saved[key(...k)]; }, addXP() {} },
  };
  const location = { hash: '', pathname: `/week/${week}/${pageSlug}` };
  const sandbox = {
    MC, document, location, console, history: { replaceState: (a, b, url) => { location.hash = url.startsWith('#') ? url : ''; } },
    localStorage: { getItem: (k) => (k in disk ? disk[k] : null), setItem: (k, v) => { disk[k] = String(v); } },
    addEventListener() {}, scrollTo() {}, scrollY: 0, confirm: (msg) => { asked.push(msg); return answer.yes; },
    Date: { now: () => now }, setInterval: (f, ms) => add(f, ms, true), setTimeout: (f, ms) => add(f, ms), clearInterval: (id) => jobs.delete(id), clearTimeout: (id) => jobs.delete(id),
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../static/js', script), 'utf8'), sandbox);
  const find = (test, what) => { const n = all(root).find(test); assert(n, `not on the page: ${what}`); return n; };
  return { MC, root, document, asked, answer, run, all, find, timers: () => jobs.size,
    skip: (secs) => { now += secs * 1000; jobs.clear(); },                             // the page is closed for that long
    click: (label) => find((n) => n.onclick && text(n).includes(label), label).onclick(),
    shows: (t) => text(root).includes(t),
    /** seconds shown by the clock with this class */
    clock: (cls) => { const [, m, s] = text(find((n) => n.class === cls, 'clock')).match(/(\d+):(\d+)/); return m * 60 + +s; } };
};

exports.near = (got, want, tol = 1) => assert(Math.abs(got - want) <= tol, `clock moved ${got} s, expected ${want} s`);

/** Run {name: function}, print one line each, exit 1 if any fails. */
exports.runTests = function (tests) {
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try { fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
  }
  process.exit(failed ? 1 : 0);
};
