const test = require("node:test"), assert = require("node:assert");
const S = require("../assets/sync.js");
const mk = (over, t) => { const s = S.empty(); S.update(s, Object.assign(S.blank(), over), t); return s; };

test("rows round-trip, and only changes are stamped", () => {
  const P = Object.assign(S.blank(), { k: { "1-1": 2 }, a: { "1-1.1": { n: 1, ok: 1, last: 1 } }, s: { "1-1": 5 }, hist: [{ at: 9, d: "x", ok: 1, n: 2 }] });
  const s = S.empty(); S.update(s, P, 100);
  assert.deepEqual(S.fromRows(s.rows), P);
  assert.ok(!("run" in s.rows));
  s.dirty = {};
  const Q = S.fromRows(s.rows); Q.a["1-1.1"].n++; S.update(s, Q, 200);
  assert.deepEqual(s.dirty, { "a/1-1.1": 1 });
  assert.equal(s.rows["k/1-1"].t, 100);
});

test("two devices: different items join, the newest wins on the same item, in either order", () => {
  const a = () => mk({ k: { "1-1": 1, "1-2": 2 } }, 100), b = () => mk({ k: { "1-1": 2, "1-3": 1 } }, 200);
  for (const [x, y] of [[a(), b()], [b(), a()]]) { S.merge(x, y.rows); assert.deepEqual(S.fromRows(x.rows).k, { "1-1": 2, "1-2": 2, "1-3": 1 }); }
});

test("an unsent change survives an older server copy and stays queued", () => {
  const s = mk({ k: { "1-1": 2 } }, 200);
  assert.equal(S.merge(s, { "k/1-1": { v: 0, t: 100 } }), false);
  assert.deepEqual(S.outbox(s), { "k/1-1": { v: 2, t: 200 } });
});

test("ack keeps what changed while the request was under way", () => {
  const s = mk({ k: { "1-1": 1 } }, 100), sent = JSON.parse(JSON.stringify(S.outbox(s)));
  S.update(s, Object.assign(S.blank(), { k: { "1-1": 2 } }), 100);      /* same millisecond */
  S.ack(s, sent);
  assert.deepEqual(s.dirty, { "k/1-1": 1 });
});

test("clearing reaches other devices, and later work is kept", () => {
  const a = mk({ k: { "1-1": 2 } }, 100), b = mk({ k: { "1-1": 2, "1-2": 2 } }, 150);
  S.reset(a, 200); S.update(b, Object.assign(S.blank(), { k: { "1-1": 2, "1-2": 2, "1-3": 1 } }), 300);
  S.merge(b, a.rows);
  assert.deepEqual(S.fromRows(b.rows).k, { "1-3": 1 });
  assert.equal(S.merge(b, { "k/1-2": { v: 2, t: 150 } }), false);
});

test("signed-out progress joins an account without replacing newer answers", () => {
  const acc = mk({ k: { "1-1": 2 } }, 500), guest = mk({ k: { "1-1": 1, "1-2": 1 } }, 1);
  S.adopt(acc, guest);
  assert.deepEqual(S.fromRows(acc.rows).k, { "1-1": 2, "1-2": 1 });
  S.reset(acc, 900); S.adopt(acc, guest);
  assert.deepEqual(S.fromRows(acc.rows).k, { "1-1": 1, "1-2": 1 });
});

test("scores from before accounts get a stable time", () => {
  const h = { d: "12月28日 9:05", mode: "exam", ok: 7, n: 10 }, now = new Date(2026, 5, 1).getTime();
  const keys = Object.keys(S.toRows(Object.assign(S.blank(), { hist: [h] }), now)).filter((k) => k[0] === "h");
  assert.deepEqual(keys, [`h/${new Date(2025, 11, 28, 9, 5).getTime()}-7-10`]);
});
