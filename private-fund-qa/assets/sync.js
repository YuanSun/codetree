/* Progress as rows {item: {v, t}}, so two devices can be merged item by item: the newest change wins. No DOM here (see tests).
   store = {rows, dirty}: dirty lists what the server has not confirmed yet. */
(function (root) {
  "use strict";
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const blank = () => ({ k: {}, a: {}, run: null, hist: [], s: {} });
  const empty = () => ({ rows: {}, dirty: {} });

  /* Tests finished before rows existed only carry "12月28日 9:05": rebuild a time from it. */
  function oldTime(h, now) {
    const m = String(h.d).match(/(\d+)月(\d+)日 (\d+):(\d+)/);
    if (!m) return 1;
    const y = new Date(now).getFullYear(), at = (yy) => new Date(yy, m[1] - 1, m[2], m[3], m[4]).getTime();
    return at(y) > now ? at(y - 1) : at(y);
  }

  function toRows(P, now = Date.now()) {
    const out = {};
    Object.entries(P.k).forEach(([id, v]) => { out["k/" + id] = v; });
    Object.entries(P.a).forEach(([id, v]) => { out["a/" + id] = v; });
    Object.entries(P.s).forEach(([id, v]) => { out["s/" + id] = v; });
    P.hist.forEach((h) => { if (!h.at) h.at = oldTime(h, now); out[`h/${h.at}-${h.ok}-${h.n}`] = h; });
    out.run = P.run;
    return out;
  }

  function fromRows(rows) {
    const P = blank();
    Object.entries(rows).forEach(([item, r]) => {
      const [kind, id] = item.split("/"), v = copy(r.v);
      if (kind === "run") P.run = v;
      else if (kind === "h") P.hist.push(v);
      else if (id && P[kind]) P[kind][id] = v;
    });
    P.hist.sort((a, b) => a.at - b.at);
    P.hist = P.hist.slice(-50);
    return P;
  }

  /* Stamp whatever differs from the stored rows. */
  function update(store, P, now) {
    Object.entries(toRows(P)).forEach(([item, v]) => {
      const old = store.rows[item];
      if (old ? JSON.stringify(old.v) === JSON.stringify(v) : v === null) return;
      store.rows[item] = { v: copy(v), t: Math.max(now, old ? old.t + 1 : 0) };
      store.dirty[item] = 1;
    });
  }

  /* Take what is newer. Returns whether anything changed. */
  function merge(store, rows, dirty) {
    let changed = false;
    const had = store.rows.reset, since = Math.max(had ? had.t : 0, rows.reset ? rows.reset.t : 0);
    Object.keys(store.rows).forEach((i) => { if (store.rows[i].t < since && i !== "reset") { delete store.rows[i]; delete store.dirty[i]; changed = true; } });
    Object.entries(rows).forEach(([i, r]) => {
      const mine = store.rows[i];
      if (r.t < since || (mine && mine.t >= r.t)) return;
      store.rows[i] = copy(r); changed = true;
      if (dirty) store.dirty[i] = 1; else delete store.dirty[i];
    });
    return changed;
  }

  function reset(store, now) {
    const old = store.rows.reset;
    store.rows = { reset: { v: 1, t: Math.max(now, ...Object.values(store.rows).map((r) => r.t + 1), old ? old.t + 1 : 0) } };
    store.dirty = { reset: 1 };
  }

  /* Progress made while signed out joins an account, even if that account was cleared later. */
  function adopt(store, other) {
    const since = store.rows.reset ? store.rows.reset.t : 0, rows = {};
    Object.entries(other.rows).forEach(([i, r]) => { if (i !== "reset") rows[i] = { v: r.v, t: Math.max(r.t, since) }; });
    merge(store, rows, true);
  }

  const outbox = (store) => Object.fromEntries(Object.keys(store.dirty).filter((i) => store.rows[i]).map((i) => [i, store.rows[i]]));
  const ack = (store, sent) => Object.entries(sent).forEach(([i, r]) => { if (store.rows[i] && store.rows[i].t === r.t) delete store.dirty[i]; });

  const api = { blank, empty, toRows, fromRows, update, merge, reset, adopt, outbox, ack };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Sync = api;
})(typeof self !== "undefined" ? self : this);
