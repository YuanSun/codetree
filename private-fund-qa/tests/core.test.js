// Run:  node --test tests/core.test.js      (the last group needs content/qa.json from extract.py; it is skipped without it)
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const C = require("../assets/core.js");

const ROOT = path.join(__dirname, "..");
const json = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const quiz = json("data/quiz.json").map(([q, stem, o, why], i) => ({ id: q + "." + i, q, stem, o, why }));

const docs = C.makeIndex([
  { id: "1-1", title: "管理费怎么计提？", paras: ["按合同约定。", "通常按日计提，业绩报酬另算。"], basisText: "《甲办法》" },
  { id: "1-2", title: "业绩报酬何时确认？", paras: ["权责发生制。", "高水位法按估值日确认。"], basisText: "" },
  { id: "1-3", title: "合伙型基金的 carry 怎么核算？", paras: ["通常列利润分配。", "按 waterfall 顺序。"], basisText: "" },
]);
const terms = [{ term: "carry", alias: ["超额收益分成"] }];
const ids = (q) => C.search(docs, q, terms).hits.map((h) => h.id);

test("title matches rank above body matches", () => assert.deepEqual(ids("业绩报酬"), ["1-2", "1-1"]));
test("several words must all match", () => assert.deepEqual(ids("业绩报酬 高水位"), ["1-2"]));
test("case and full-width characters do not matter", () => assert.deepEqual(ids("ＣＡＲＲＹ"), ["1-3"]));
test("an alias finds its concept", () => assert.deepEqual(ids("超额收益分成"), ["1-3"]));
test("a whole sentence falls back to the closest match", () => {
  const r = C.search(docs, "管理费应该怎么计提呢", terms);
  assert.equal(r.loose, true);
  assert.equal(r.hits[0].id, "1-1");
});
test("nonsense and empty queries return nothing", () => { assert.deepEqual(ids("量子纠缠"), []); assert.deepEqual(ids("  "), []); });

test("pick filters by chapter, wrong and new", () => {
  assert.ok(C.pick(quiz, {}, { chapters: [3] }).every((x) => x.q.startsWith("3-")));
  const a = { [quiz[0].id]: { n: 1, ok: 0, last: 0 }, [quiz[1].id]: { n: 1, ok: 1, last: 1 } };
  assert.deepEqual(C.pick(quiz, a, { source: "wrong" }).map((x) => x.id), [quiz[0].id]);
  assert.equal(C.pick(quiz, a, { source: "new" }).length, quiz.length - 2);
  assert.equal(C.pick(quiz, {}, { count: 10 }).length, 10);
});
test("grading counts unanswered as wrong and splits by chapter", () => {
  const run = C.newRun([quiz[0], quiz[1], quiz[9]], "exam");
  run.items[0].a = 0; run.items[1].a = 2;
  assert.deepEqual(C.grade(run), { ok: 1, n: 3, pct: 33, by: { 1: { ok: 1, n: 2 }, 2: { ok: 0, n: 1 } } });
  assert.deepEqual(run.items[0].order.slice().sort(), [0, 1, 2, 3]);
});

test("quiz: four distinct options, an explanation, unique stems", () => {
  quiz.forEach((x) => { assert.equal(new Set(x.o).size, 4, x.stem); assert.ok(x.why.length > 5, x.stem); });
  assert.equal(new Set(quiz.map((x) => x.stem)).size, quiz.length);
});

const built = path.join(ROOT, "content/qa.json");
test("handbook: complete, and every question has a page, a basis and a quiz item", { skip: !fs.existsSync(built) }, () => {
  const qs = json("content/qa.json").chapters.flatMap((c) => c.questions);
  assert.equal(qs.length, 70);
  qs.forEach((q) => {
    assert.ok(q.page > 0 && q.paras.length > 1 && q.basis.length, q.id);
    assert.ok(quiz.some((x) => x.q === q.id), q.id);
  });
  assert.ok(qs.find((q) => q.id === "6-1").paras[1].startsWith("依据是"), "body paragraphs that begin with 依据 stay in the body");
  const idx = C.makeIndex(qs), top = (s) => C.search(idx, s, []).hits[0].id;
  assert.equal(top("侧袋"), "4-5");
  assert.equal(top("先分后税"), "6-7");
  assert.equal(top("基金必须做审计吗"), "8-4");
});
