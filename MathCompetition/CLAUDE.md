# MathCompetition — authoring playbook

The owner adds a new week's **lecture slides + homework (PDF)** every week. Turn them into a new `weeks/weekNN/`
for an **11-year-old**. Goal: the child *understands the concept by interacting* — not a slide viewer, not "play video + Next".

## Recipe

1. **Read every page of both PDFs** (`Read` with `pages`, ≤20 per call; slides are mostly images). Capture the *instructor's handwritten
   annotations* too — they hold the real insights (e.g. "to undo a percent, divide", "meet-up = add speeds, catch-up = subtract").
2. `python3 weekctl.py new <n> "<title>"`, fill `week.json` (title, tagline, skills, credit, pages).
3. **Lesson** (`lesson.html` + `lesson.js` + `lesson.css`, hand-built): per concept → a *lab* the child manipulates (sliders, tap-to-move,
   build-a-chain, simulate…) **plus** a `MC.guided` worked example for each slide contest question where the child answers each step.
   Prefer *predict → try → see why*. Add a game loop where it fits (predict the time, lightning round). Register each guided/lab with a
   task id; set `"tasks"` in `week.json` to the exact number of ids; group ids into skill badges (see `SKILLS` in `weeks/week08/lesson.js`).
4. **Practice / homework** (`exercises.json`, `homework.json`): retype every question as text (never paste PDF images). Figures → small SVG/HTML
   widgets in `figures.js` registered in `MC.widgets` (`figure` shows in the question, `explorer` appears after solving).
5. **Verify**: compute every answer independently (Python), then `python3 weekctl.py check weekNN`, `python3 -m unittest discover -s tests`,
   and drive the pages in headless Chromium (Playwright is preinstalled: `require('playwright')`) — solve every lab through the UI, assert
   no console/page errors, and **look at screenshots** (they caught real bugs the DOM assertions missed).

## Two tracks: contest vs school study

`weeks/` = **Math Contest Lab** (CJMC / Gauss, "Week N", contest voice: sources like "Gauss 2017 Q9", contest-pace timers, "Gauss Hero" levels).
`study/` = **School Study** (normal class sheets, "Sem N"): same recipe and same engine, but never label it as contest prep.
- Create with `python3 weekctl.py new <n> "<title>" --study` → `study/semNN/` (adds `data-track="study"` to the lesson `<body>` — copy that
  attribute onto any lesson you hand-build, and use the unit id (`sem05`) in `data-week`, in `lesson.js`'s `WEEK` and in `MC.guided` ids).
- Cite the class sheet (`Hu Education 190-Grace · Sem-5 · Exercice 3a`), not a contest. Pages are usually `lesson` (Quest) + `practice` (Class Sheet).
- A ready-made single-file HTML (e.g. a `kid-study-playground` page) is dropped in as `study/<id>/page.html` with `"standalone": true` in `week.json`.
- Progress keys are per unit id, so `sem05` and `week05` would never collide; `week.json` may set `"label"` (e.g. "Sem 5 + 6").

## Homework with a target ("work out at least N")

Some weeks' homework says to solve at least N of the M questions. Put `"goal": N` at the top of `homework.json`: the quiz shows a goal bar
(`N / goal so far`), celebrates once when it is reached (badge + confetti, stored as `meta.goal`) and keeps counting extra questions as bonus.
Say so in the `intro`. `week.json` stays plain (the hub still counts all M questions). Week 12 is the example.

## Holding the answers back ("reveal on Sunday")

**Default for every new week:** `weekctl new` stamps `"released": "YYYY-MM-DD"` in `week.json`, and the server holds the *homework* page's answers back until the first Sunday after that date (00:00, `MC_TZ`, default America/Toronto; a Sunday release waits a week). If you build a week by hand, add `released`. Override with `"reveal"` in `homework.json` (`false` = never hold). Details:

Add `"reveal": "2026-12-13T00:00:00-05:00"` (ISO time with offset) to a quiz JSON. Until then the server sends the page **without** `answer`, `traps`,
`solution`, `idea` and `explorer`, refuses the raw `.json` file, and `/api/check` marks each pick (right → `ok`, wrong → its trap). The page shows
"🔒 Solution unlocks Sunday 13 December" and no "show me the solution". **While held back the homework is submit-to-mark** (like the AQJM papers): the page only *records* each pick/box as a draft (`{draft:{pick|vals}}`, saved through `MC.store` so it survives reloads and devices), shows "N of M answered" and a **Submit homework** button; `/api/check` answers 403 for a held-back page (no try-until-green). Submit calls `POST /api/homework/grade {week,page,answers:{qid:{pick}|{values}}}` → `{score,total,results:{qid:{ok,parts?}}}` (right/wrong only — no key, no trap text, since traps spell out the working), stores each question (`sub:1`, `done` or `revealed`, `vals/pick`, `fb`) plus `meta.submitted`, locks the answers and shows ✓/✗ per question (wrong typed entries struck through); after Submit the page opens on a **final report** (`paintReport` in `core.js`: every question on one page, the child's entries ticked/crossed out, rows link to the question; a `#id` link still opens that question); solutions unlock on the reveal day. After the reveal the normal instant-check quiz applies again. After the time passes nothing needs changing. Signed-in parents and
`MC_REVEAL_ALL=1` see everything. Works for quiz pages only (not `exam`). Week 12 homework is the example.

## Typed answers in a quiz: `parts`

A quiz question may have `"parts"` instead of `choices`/`answer` (week 13 homework is the example): `parts: [{id, text, cols?, inputs:[{id, kind, ...}]}]`. Box kinds: `num` (`answer` list of accepted values; read like the page reads them: `1,000,000`, `0,5`, `1/128`, `9.5e-7`; optional `rel`/`abs` tolerance), `text` (accents/case/punctuation ignored), `choice` (`options`, `answer`), `write` (a short note, any 10+ characters counts; give a sample answer in `solution`). Optional `before`/`after`/`label`/`placeholder`/`trap` (shown if that box is wrong). Box ids are unique within the question. The question counts as done when every box is right; wrong boxes are marked ❌ without showing the answer. When the answers are held back, `POST /api/check {week,page,q,values:{box id:text}}` marks them on the server (`server.py mark_inputs`, mirrored by `markLocal` in `core.js` — keep both in step) and the page never contains `answer`, `trap`, `rel` or `abs`. `weekctl check` validates the boxes.

## AQJM sample papers: the `aqjm` page type

`weeks/aqjm/` (number 99, label "AQJM", pinned first on the home page) holds the tutor's sample papers of the Championnat international des jeux
mathématiques et logiques (quart de finale du Québec). Free-response papers, not multiple choice, so it has its own engine: `static/js/aqjm.js`, `static/css/aqjm.css`, `aqjm.py` (marking).
- `samples.json` (public): `categories` (one entry, id P3: `upto` 18 = every problem, `core` 11 = the Grade 6–7 part the tutor assigned to Grace, exam `minutes` 120; the page shows a Grade 6–7 note and a split score, problems 12–18 are tagged Bonus S1/S2/hardest; the official table is P1 1–5, P2 1–8, P3 1–11, S1 1–14, S2 1–16 — add more entries to bring the category tabs back) and `samples[].problems[]` = `{n, title, blocks:[{p|img|html}], fields:[{id,kind:int|text|choice,label,before,after}], multi?, grid?}`.
  English for the parent: each problem has `en: {title, blocks:{<index>: text}}` (a string for every `p` block and the `alt` of every `img` block) and the file has `en.lex` (French field labels, units and hints → English). The page's "🇬🇧 Read in English" button swaps the text (choice kept in `meta.lang`); answers stay French as in the contest. Keep the translation in step when adding problems (a test enforces it).
  Problems 9+ whose answer sheet says "___ solution(s)" are `multi` (fields `n`, `s1`, `s2`).
- `answers.json` (private, page key `"key"`): per problem `key`, `show` and a worked `solution`. The server never serves it (404) and never puts it in the page; `POST /api/aqjm/grade` returns it only for a submitted sample.
  Key types: `exact` (every field matches one accepted value; text ignores case/accents/spaces), `solutions` (the count, then one or two *different* valid values), `any` (value groups such as two ways to pay).
- `samples[].explain` (optional) names an interactive explanation page in the unit folder (`explain-y2018.html` … `explain-y2022.html`, all five papers; problem 7 is `#p7`, `?lang=fr|en`).
  It contains the answers, so `aqjm.js` links to it only from a submitted paper; a signed-in parent always sees the link. The file itself is a plain
  URL, not blocked by the server. Check its answers against `answers.json` before linking it.
- One attempt = one sample × one category, saved as progress item `<sample>.<category>`: `{mode, answers, secs}` while open, plus `done, score, total` once submitted. Exam mode saves the seconds used every 5 s (only while the page is visible) and resumes; time up locks the inputs.
- Figures are crops of the tutor's PDFs (`weeks/aqjm/img/`, made with `pdftoppm -r 220`, trimmed): the diagrams are too varied to redraw. All 18 problems of the five papers are in; the keys of 12–18 come from brute-force searches (e.g. 2018 #17 = 10 squares via a C skyline search) and a few from figures (2019 #14 radius = 25 reads the dotted 25 cm as the slanted chord; 2022 #17 takes the whole big square as the total area).
- Add a paper: crop the figures, add the problems to `samples.json` and the key to `answers.json`, compute every answer independently (brute force), and run `python3 weekctl.py check aqjm` (it checks every key names real fields and every figure exists).

## Past exams: the `exam` page type

For a full past paper (CJMC / Gauss / AMC 8) use a unit like `weeks/cjmc2021-exam2/` with two pages built from ONE `exercises.json`:
`{"slug":"exam","type":"exam",…}` (timed mock exam, `static/js/exam.js`) and `{"slug":"practice","type":"quiz",…}` (hints / traps / solutions).
- The JSON is a normal quiz file plus an `"exam"` block (`minutes`, `blank` = points for an unanswered question, `review` = quiz slug, `rules[]`) and
  `points` on every group (a question's `skill` names its group: Part A 4, Part B 5, Part C 7). `weekctl check` enforces this.
- Scoring differs per contest: CJMC `blank: 1` · Gauss `blank: 2, blankMax: 10` · AMC 8 `blank: 0`. Set `"guess"` to the advice that follows from it
  (AMC 8: always answer). AMC 8 has no parts: use groups Q1–10 / Q11–20 / Q21–25 with 1 point each, and put the topic in `skillLabel`.
- Without `"guess"`: wrong = 0, blank = `blank`: the intro and the results explain why guessing blindly does not pay (that is the contest's own rule).
- `"number": 8.5` + `"label": "Exam 2"` in `week.json` slots the unit between weeks on the home page (sorted newest first); `weeks/cjmc2024/` (9.5, "Exam 3") is the second example. `weeks/cjmc2026/` (13.5, "Exam 4") keeps the booklet's **original pictures** as cropped PNGs in `img/` (a `figure` raw-HTML `<img src="img/…">`, 220-dpi crops, small cartoons with `mix-blend-mode:multiply`) because the owner asked for the original graphs; no `figures.js`/explorers. C3 (map colouring) was solved by segmenting the picture and finding shapes that share a side or corner.
- Make every question *understandable*, not just checkable: give each one an `explorer` (a small "Play with it" lab shown after solving — slider, stepper, animation or builder) in `figures.js`; see `weeks/cjmc2024/figures.js` (flask + live graph, runners, star-edge counter, ring/corner picker).
- Graph-shaped answer choices (`choices` can hold inline `<svg>`) are traced from a 220-dpi crop of the PDF and generated by script; check them against the key by *reasoning about the shape* (flask: narrow = steep, wide = flat, straight tube = straight line).
- Every diagram must be redrawn in `figures.js` (the child never sees the PDF); verify answers independently — for puzzles, with a solver
  (see how Q15's hexagon grid has a unique solution) — and zoom the PDF page (`pdftoppm -r 220`) before trusting a fold/diagram question.
- An in-progress attempt is saved in `localStorage` (`mc.exam.<unit>.<slug>`), the result in the normal progress store.
- When the class **re-teaches a paper you already have as an exam unit** (e.g. Week 10 on the 2024 paper), don't duplicate the question bank: build the *lesson* around what is new (scoring/guessing strategy, pacing, the instructor's annotated moves) and make the homework page reuse the exam unit's questions and `figures.js` widgets (slice them out of the exam unit's file by script, don't hand-copy).

## The parent report (`static/js/parent.js`)

Built in the browser from the saved progress items plus each page's own JSON, so new weeks appear by themselves. It relies on these fields: quiz items keep
`wrong` (choices tried), `attempts`, `hints`, `time`, also before the question is solved; exam `result` keeps `run` (last attempt's `answers`, `secs`) and
`runs` (every mark); AQJM keeps `past.<sample>.<category>` when a submitted paper is started again. Items named `meta.*` / `past.*` are never counted as work.

## Question schema (`exercises.json` / `homework.json`)

```jsonc
{ "title": "", "eyebrow": "", "intro": "",
  "groups": [ {"id":"rates","label":"Rates","emoji":"🚗","color":"#3b82f6"} ],   // optional → skill tabs; omit for one flat list
  "questions": [ {
    "id": "ex01", "skill": "rates",            // skill must match a group id when groups exist
    "difficulty": "easy|medium|medium-hard|hard", "source": "Gauss 2017, Grade 8 — Q9",
    "title": "optional", "skillLabel": "optional tag", "optional": false,
    "text": "HTML allowed. [[3/8]] = stacked fraction, **bold**, *italic*",
    "figure": {"type":"receipt|barchart|park", ...} /* or raw HTML */, "explorer": {"type":"park","interactive":true},
    "choices": ["…","…"], "answer": 3,         // 0-based index; a picture choice is a widget config: {"type":"trip","top":90,"end":15}
    "hints": ["nudge: what is it asking?", "set-up", "almost everything"],      // ladder of 3
    "traps": { "1": "why a child picks B and what to check — never just 'wrong'" },   // keys = choice indexes
    "solution": ["step", "step → **(D)**"], "idea": "one-line skill reminder" } ] }
```

## Lesson structure (what made Week 8 work after the first version felt like "the PDF in HTML")

- Each skill is a **world**: coloured `.world-banner` → Nova line → big idea → an **explorer** that teaches the *concept* (no contest numbers yet:
  speed triangle, ratio scaler, 100-square, balance beam) → labs → **mission cards** for the slide questions.
- A **mission card** (`.mission`) = source tag + one kid-language `.ask` (+ a small emoji `.scene`); the verbatim contest wording lives in a
  collapsed `<details>`. Never paste the slide text as the main content.
- Every explorer/lab ends in a short `MC.guided` challenge that registers a task id — that is what gives badges/progress meaning.
- Keep feedback **inside the viewport**: the first matching game put the answers below the fold and only toasted on mistakes, so it felt dead.
  One big card + answer buttons directly under it + inline message fixed that.
- Never re-render a node the user is dragging (slider/pointer drags die if the element is replaced) — update values, don't rebuild.
- SVG that rotates (balance beam) needs a tall enough `viewBox` for the worst-case tilt; test the extremes with screenshots.

## Voice & design rules

- Reading level ~Grade 5–6, short sentences, warm, never shaming. A wrong answer is a *clue about the trap*, not a red cross.
- Only write a `trap` that is a **real, checkable misconception** (e.g. averaging averages, adding percents). Do not guess a story
  about why a number was picked — if unsure, say what to re-check instead.
- Hints must not give the answer until the last rung. Solutions show the *thinking*, and a shortcut when there is one.
- Keep the slides' habit-phrases (e.g. "Find ONE first", "Percent is a multiplier", "Work with the total") — repeat them, they are the point.
- The child should *do* the step (type/choose/build); the UI never reveals the next step on a plain "Next" button.

- If the PDF is homework only (no slides, e.g. Week 15), write your *own* warm-up missions with other numbers and tag them “🧭 Warm-up mission”:
  using the homework questions in the Quest would give the homework away.

## Shared drawing kit

`MC.draw` (`S` svg, `T` text, `P` polygon, `L` line, `R` rect, `C` circle, `path`, `arrow`) and `MC.range(label, min, max, value, fn, unit, step)` in `core.js`
replace the helpers older `figures.js` files define for themselves. A lesson may load its unit's `figures.js` too (Week 15 does).

## Gotchas learned building Week 8

- `el.replaceChildren(maybeNull)` writes the text **"null"** — use `MC.fill(el, …)` when any child can be null.
- `[[a/b]]` in *static* lesson HTML is not auto-formatted; `lesson.js` runs `MC.fmt` over `.problem, .callout` at load.
- Badge pop-ups cover the page until clicked (intended) — automated tests must dismiss `.badge-pop`.
- Don't use `str.format` on templates that contain JS braces (use token `.replace`). `weekctl new` round-trip test exists for this.
- Slide contest problems often give no concrete numbers ("original price unknown") — teach the *pick an easy number* trick, then note the answer is the same.
- Progress is `weeks[unitId][pageSlug][itemId]` (an item is done when `done` is set), always read/written through `MC.store`. Signed out it lives in `localStorage` (`mc.progress.v1`); signed in it is loaded from Postgres by `/api/session.js` (loaded before `core.js` on every page — the server injects the tag, so hand-built lessons need nothing) and saved through a debounced outbox. Never touch `localStorage` for progress directly, and keep item values small JSON objects (≤4 KB) and ids to `[A-Za-z0-9_.-]`, or the server rejects them.
- `MC.view3d` also takes `scene.paint(face)` (colour a face: `face = {vox, dir}`) and `cfg.onTap(face)`, so a lab can let the child paint a big cube (see `paintcube` in `weeks/week12/figures.js`).
- Geometry weeks: besides the flat SVG drawings, offer the solid as a turnable 3D object with `MC.view3d` (`static/js/view3d.js`; see `showSolid()` in `weeks/week11/figures.js` — one flat/3D switch per drawing, same `a,b,z` coordinates as the isometric pictures, `count: true` for tap-to-mark surface area, `explode: true` for glued cubes). Test it by dragging the canvas, snapping to the views and reading `canvas.__v3d` (camera, `faces()`, `marked()`), and look at screenshots: a face drawn at the cube centre instead of the face centre once rendered as thin slabs.
- Geometry weeks: build one small drawing toolkit in `figures.js` (see `weeks/week11/figures.js`: isometric `isoSvg`, `isoBox`, flat `viewSvg`) and share it between the lesson (`<script src="figures.js">` before `lesson.js`) and the quiz; check every drawing against the slide at high resolution, and compute counts (hidden cubes, min/max) independently, brute-forcing small cases.
- Original PDFs go in `weeks/weekNN/source/` (git-ignored). Credit CEMC / The Learning Lab in `week.json` → `credit`.
