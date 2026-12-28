/* Pure logic (no DOM): search, quiz selection and grading. Shared by the page and tests/core.test.js. */
(function (root) {
  "use strict";
  const norm = (s) => String(s).normalize("NFKC").toLowerCase();

  const HAN = /^[\u4e00-\u9fff]+$/, LATIN = /^[a-z]+$/;

  /* What search knows beyond the text itself: concept names, everyday synonyms and pinyin.
     pinyin = {terms: {name: "ye ji bao chou"}, chars: {ye: "业夜…"}} */
  function makeLexicon(terms, synonyms, pinyin) {
    const py = {};
    Object.entries((pinyin && pinyin.chars) || {}).forEach(([p, cs]) => { for (const c of cs) py[c] = p; });
    const names = [];
    (terms || []).forEach((t, i) => [t.term, ...t.alias].forEach((n) => {
      const syl = ((pinyin && pinyin.terms[n]) || "").split(" ").filter(Boolean);
      names.push({ n: norm(n), id: i, full: syl.join(""), init: syl.map((x) => x[0]).join("") });
    }));
    const syn = {};
    Object.entries(synonyms || {}).forEach(([k, v]) => { syn[norm(k)] = v.map(norm); });
    /* words a typo may be corrected to: the concepts plus whatever the synonyms point at */
    const vocab = [...new Set([...names.map((x) => x.n), ...Object.values(syn).flat()])];
    return { names, syn, py, vocab };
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
  const known = (index, w) => index.some((d) => score(d, w));

  /* edit distance where swapping two neighbours counts once */
  function distance(a, b) {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) m[i][j] = Math.min(m[i][j], m[i - 2][j - 2] + 1);
    }
    return m[a.length][b.length];
  }

  /* zh/z, ch/c, sh/s and -ng/-n are easy to mix up */
  const soft = (p) => p.replace(/^([zcs])h/, "$1").replace(/ng$/, "n");

  /* question words that say nothing about the topic */
  const FILLER = /要不要|能不能|是不是|可不可以|有没有|会不会|为什么|怎么办|怎么样|怎么|怎样|什么|如何|哪些|哪个|多少|可以|应该|需要|[吗呢吧啊的了]/g;

  /* The likeliest misspelt concept inside w: {from, to}, or null. Characters that sound the same win over other typos. */
  function correct(index, lex, w) {
    let best = null;
    const offer = (from, to, cost) => {
      if (from === to || (best && cost >= best.cost) || known(index, from)) return;
      best = { from, to, cost };
    };
    lex.vocab.forEach((n) => {
      const L = n.length;
      if (LATIN.test(n) && L >= 4) {
        (w.match(/[a-z]{4,}/g) || []).forEach((x) => { const d = distance(x, n); if (d <= (L >= 7 ? 2 : 1)) offer(x, n, d); });
      }
      if (!HAN.test(n) || L < 2) return;
      for (let i = 0; i + L <= w.length; i++) {
        const x = w.slice(i, i + L);
        if (!HAN.test(x)) continue;
        const same = (f) => [...x].every((c, k) => lex.py[c] && f(lex.py[c]) === f(lex.py[n[k]] || ""));
        if (same((p) => p)) offer(x, n, 0.3 - L / 100);
        else if (L >= 3 && same(soft)) offer(x, n, 0.5 - L / 100);
        else if ((L >= 4 || (L === 3 && w.length <= 4)) && distance(x, n) === 1) offer(x, n, 1 - L / 100);
      }
      /* one character missing or added */
      if (L >= 4 && HAN.test(w) && Math.abs(w.length - L) === 1 && distance(w, n) === 1) offer(w, n, 1);
    });
    return best && { from: best.from, to: best.to };
  }

  /* Pinyin typed instead of characters: yejibaochou, yeji, yjbc. Returns concept names. */
  function fromPinyin(lex, w) {
    if (!LATIN.test(w) || w.length < 2) return [];
    const rank = (x) => (!x.full ? 0 : x.full === w || x.init === w ? 3 : w.length >= 3 && x.full.startsWith(w) ? 2 : w.length >= 3 && x.init.startsWith(w) ? 1 : 0);
    const hits = lex.names.map((x) => ({ n: x.n, r: rank(x) })).filter((x) => x.r), top = Math.max(0, ...hits.map((x) => x.r));
    return hits.filter((x) => x.r === top).map((x) => x.n);
  }

  /* Every word must match, as typed or through an alias, a synonym, pinyin or a corrected typo.
     If nothing matches (a whole sentence, say), rank by shared two-character pieces.
     Returns {hits: [{id, score}], words: to highlight, terms: concept indexes, fixes: [{from, to}], loose}. */
  function search(index, query, lex) {
    lex = lex || makeLexicon();
    let raw = norm(query).replace(/['’]/g, "").split(/[\s,，、;；。?？!！]+/).filter(Boolean);
    if (!raw.length) return { hits: [], words: [], terms: [], fixes: [], loose: false };
    /* "ye ji bao chou" typed with spaces */
    if (raw.length > 1 && raw.every((w) => LATIN.test(w)) && !raw.every((w) => known(index, w)) && fromPinyin(lex, raw.join("")).length) raw = [raw.join("")];
    const fixes = [];
    const alts = raw.map((w) => {
      const out = new Map([[w, 1]]), add = (x, v) => { if (!out.has(x)) out.set(x, v); };
      const same = (x) => lex.names.filter((k) => k.n === x).forEach((k) => lex.names.forEach((o) => { if (o.id === k.id) add(o.n, 0.6); }));
      same(w);
      (lex.syn[w] || []).forEach((x) => add(x, 0.6));
      if ([...out.keys()].some((x) => known(index, x))) return out;
      const py = fromPinyin(lex, w);
      if (py.length) { py.forEach((x) => add(x, 0.9)); return out; }
      const f = correct(index, lex, w);
      if (f) { fixes.push(f); const t = w.replace(f.from, f.to); add(t, 0.9); same(t); }
      return out;
    });
    const all = alts.flatMap((m) => [...m.keys()]);
    const termIds = (list) => [...new Set(lex.names.filter((x) => list.some((w) => (w === x.n || w.length > (LATIN.test(w) ? 2 : 1)) && (x.n.includes(w) || (w.length > 3 && x.n.length > 2 && w.includes(x.n))))).map((x) => x.id))];

    let hits = [];
    index.forEach((d) => {
      let sum = 0;
      for (const m of alts) {
        const s = Math.max(...[...m].map(([w, v]) => score(d, w) * v));
        if (!s) return;
        sum += s;
      }
      hits.push({ id: d.id, score: sum });
    });
    if (hits.length) return { hits: hits.sort((a, b) => b.score - a.score), words: all, terms: termIds(all), fixes, loose: false };

    const grams = new Set();
    alts.forEach((m, k) => {
      const f = fixes.find((x) => raw[k].includes(x.from));
      let w = f ? raw[k].replace(f.from, f.to) : raw[k];
      w = w.replace(FILLER, " ");
      (w.match(/[a-z0-9.%-]{2,}/g) || []).forEach((g) => grams.add(g));
      (w.match(/[\u4e00-\u9fff]+/g) || []).forEach((run) => { for (let i = 0; i + 2 <= run.length; i++) grams.add(run.slice(i, i + 2)); });
    });
    const text = raw.join(" "), extra = Object.keys(lex.syn).filter((k) => HAN.test(k) ? text.includes(k) : raw.includes(k)).flatMap((k) => lex.syn[k]);
    const seen = [...new Set([...grams, ...extra])].map((g) => ({ g, df: index.filter((d) => score(d, g)).length })).filter((x) => x.df);
    const gs = seen.filter((x) => x.df < index.length * 0.7);      /* words like 基金 are everywhere and rank nothing */
    if (!gs.length) return { hits: [], words: [], terms: [], fixes, loose: true };
    const need = Math.max(grams.size > 2 && seen.length < 2 ? 2 : 1, Math.ceil(gs.length * (extra.length ? 0.25 : 0.4)));
    hits = index.map((d) => {
      let sum = 0, n = 0;
      gs.forEach(({ g, df }) => { const s = score(d, g); if (s) { n++; sum += Math.min(s, 14) * Math.log(1 + index.length / df); } });
      return { id: d.id, score: sum, n };
    }).filter((h) => h.n >= need).sort((a, b) => b.score - a.score).slice(0, 12);
    return { hits, words: gs.map((x) => x.g), terms: termIds([...all, ...extra]), fixes, loose: true };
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

  const api = { norm, makeLexicon, makeIndex, distance, search, shuffle, pick, newRun, grade };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Core = api;
})(typeof self !== "undefined" ? self : this);
