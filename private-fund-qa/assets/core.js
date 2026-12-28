/* Pure logic (no DOM): search, quiz selection and grading. Shared by the page and tests/core.test.js. */
(function (root) {
  "use strict";
  const norm = (s) => String(s).normalize("NFKC").toLowerCase();

  /* Words of a query. With `terms`, each word also matches the aliases of a concept it names exactly. */
  function parse(query, terms) {
    return norm(query).split(/[\s,，、;；]+/).filter(Boolean).map((w) => {
      const alt = new Set([w]);
      (terms || []).forEach((t) => {
        const names = [t.term, ...t.alias].map(norm);
        if (names.includes(w)) names.forEach((n) => alt.add(n));
      });
      return [...alt];
    });
  }

  function makeIndex(questions) {
    return questions.map((q) => ({
      id: q.id, title: norm(q.id + " " + q.title), first: norm(q.paras[0] || ""),
      body: norm(q.paras.slice(1).join("\n")), law: norm(q.basisText || ""), note: norm(q.note || ""),
    }));
  }

  const count = (s, w) => s.split(w).length - 1;
  const score = (d, w) => (d.title.includes(w) ? 12 : 0) + (d.first.includes(w) ? 5 : 0)
    + Math.min(count(d.body, w), 4) + (d.law.includes(w) ? 2 : 0) + (d.note.includes(w) ? 2 : 0);

  /* Every word must match. If nothing does (a whole sentence, say), rank by shared two-character pieces. */
  function search(index, query, terms) {
    const words = parse(query, terms);
    if (!words.length) return { hits: [], words: [], loose: false };
    let hits = [];
    index.forEach((d) => {
      let sum = 0;
      for (const alts of words) {
        /* the word as typed outranks its aliases */
        const s = Math.max(...alts.map((w, i) => score(d, w) * (i ? 0.6 : 1)));
        if (!s) return;
        sum += s;
      }
      hits.push({ id: d.id, score: sum });
    });
    if (hits.length) return { hits: hits.sort((a, b) => b.score - a.score), words: words.flat(), loose: false };

    const grams = new Set();
    words.forEach(([w]) => {
      (w.match(/[a-z0-9.%-]{2,}/g) || []).forEach((g) => grams.add(g));
      (w.match(/[\u4e00-\u9fff]+/g) || []).forEach((run) => { for (let i = 0; i + 2 <= run.length; i++) grams.add(run.slice(i, i + 2)); });
    });
    const gs = [...grams].map((g) => ({ g, df: index.filter((d) => score(d, g)).length })).filter((x) => x.df && x.df < index.length * 0.7);
    if (!gs.length) return { hits: [], words: [], loose: true };
    hits = index.map((d) => {
      let sum = 0, n = 0;
      gs.forEach(({ g, df }) => { const s = score(d, g); if (s) { n++; sum += Math.min(s, 14) * Math.log(1 + index.length / df); } });
      return { id: d.id, score: sum, n };
    }).filter((h) => h.n >= Math.max(1, Math.ceil(gs.length * 0.4))).sort((a, b) => b.score - a.score).slice(0, 12);
    return { hits, words: gs.map((x) => x.g), loose: true };
  }

  function shuffle(a, rnd = Math.random) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* answers: {quizId: {n: times answered, ok: times right, last: 1|0}} */
  function pick(quiz, answers, opt, rnd) {
    const pool = quiz.filter((x) => {
      if (opt.chapters && opt.chapters.length && !opt.chapters.includes(+x.q.split("-")[0])) return false;
      const a = answers[x.id];
      return opt.source === "wrong" ? !!a && !a.last : opt.source === "new" ? !a : true;
    });
    const n = opt.count || pool.length;
    return shuffle(pool, rnd).slice(0, n);
  }

  /* In quiz.json option 0 is the right one; `order` is the shuffled display order. */
  const newRun = (items, mode, rnd) => ({ mode, i: 0, done: false, items: items.map((x) => ({ id: x.id, order: shuffle(x.o.map((_, i) => i), rnd), a: null })) });

  function grade(run) {
    const by = {};
    let ok = 0;
    run.items.forEach((x) => {
      const c = x.id.split("-")[0], r = x.a === 0;
      by[c] = by[c] || { ok: 0, n: 0 };
      by[c].n++;
      if (r) { ok++; by[c].ok++; }
    });
    return { ok, n: run.items.length, pct: run.items.length ? Math.round((100 * ok) / run.items.length) : 0, by };
  }

  const api = { norm, parse, makeIndex, search, shuffle, pick, newRun, grade };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Core = api;
})(typeof self !== "undefined" ? self : this);
