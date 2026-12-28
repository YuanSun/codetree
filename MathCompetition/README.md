# Math Contest Lab 🧪

Interactive, kid-friendly versions of the weekly math-contest prep materials (CJMC / Gauss level, ages ~11).
Each week's slides and homework become a small website the child can *play with*: drag sliders, predict-then-check,
build answers step by step, earn stars and badges — instead of reading slides or pressing "next".

- **Server**: plain Python 3 standard library — **no `pip install`** needed (only if you turn on profiles: `psycopg` + `argon2-cffi`).
- **Front end**: vanilla HTML/CSS/JS (no build step).
- **Progress** (XP, stars, badges): by default saved in the browser (`localStorage`, per device and per address).
  With **profiles** switched on (below) it is saved in the family Postgres under each child's name, so it follows them
  to every device, and parents get a view of how everyone is doing.

## Run it

```bash
cd MathCompetition
python3 server.py                  # → http://localhost:12998
```

To use it on a tablet or another computer on the same Wi-Fi:

```bash
python3 server.py --host 0.0.0.0   # then open http://<this-computer's-IP>:12998 on the tablet
```

Weeks are discovered automatically on every request — add or edit a week and just refresh the browser.

## Profiles: the same child and parent accounts as Lecture Magique (optional, Postgres)

Sign-in uses the profiles **Lecture Magique already has** (`lecture.app_user`): same names, same passwords, one place to
manage them. A Lecture *student* is a **child** here; *parent* and *admin* are **parents**. This app only adds the progress each
child earns, in its own `mathlab` schema of the `postgres` database you already run (next to `family_budget` and `lecture`),
with its own `mathlab_app` role. That role can read just five columns of `lecture.app_user` (id, username, display name,
password hash, role) and nothing else of Lecture's.

```bash
python3.13 -m venv .venv                           # any Python 3.9+; hosting/run.sh uses .venv automatically
.venv/bin/python -m pip install -r requirements.txt    # psycopg + argon2-cffi, only for profiles
psql -d postgres -v app_password="'pick-a-password'" -f db/init_role.sql     # once, as your Postgres admin: role + schema
cp .env.example .env                               # fill in DATABASE_URL, DATABASE_ADMIN_URL, SESSION_SECRET
# from here on use .venv/bin/python (or `source .venv/bin/activate`) instead of python3
.venv/bin/python userctl.py migrate                # progress tables + grants (re-run any time; also after Lecture's schema exists)
python3 userctl.py list-users                      # who can sign in, and as what
python3 server.py                                  # startup says: Accounts: on (Postgres, schema mathlab)
```

Create or change profiles with Lecture Magique's CLI (`cd lecture-magique/backend && uv run python -m app.cli create-user grace --role student`,
`set-password`, `list-users`): a password changed there works here too, and signs that profile out of this site.
Each site keeps its own login (you sign in once to each).

- **Children** sign in at `/login` (the nav shows "🔑 Sign in"). Every star, XP point and finished task is saved to their
  profile a moment after it happens, and loads on any device. If the database is unreachable the page keeps working, shows
  "⚠", queues the changes in the browser and sends them when it can.
- **Parents** also see a 👪 link to `/parent/`. Tap a child for the full report: what is worth going over together, every AQJM paper and
  mock exam question by question (the child's answer next to the right one), topics from weakest to strongest, what was done each day, and
  each week's pages with tries, hints and time per question. Parents can do the exercises too (their own progress); children can't open the parent view.
- **First sign-in on a device that already has saved stars** asks whether to move them into the (empty) account. It never does so silently, because on a shared tablet they may belong to someone else.
- **Without** `DATABASE_URL` + `SESSION_SECRET` + `psycopg` + `argon2-cffi` nothing changes: no sign-in link, progress stays in the browser.
- The login cookie is signed, HttpOnly, 30 days. Only a display name and learning records are stored for a child.
- Backup: `pg_dump -d postgres --schema=mathlab -Fc -f ~/Backups/mathlab-$(date +%F).dump`
- To use another profiles table, set `USERS_TABLE=schema.table` (needs the columns above and argon2id password hashes).

## What a week contains (Week 8 as the example)

| Page | What it is |
|---|---|
| **The Quest** (`lesson`) | 18 hands-on labs, one or more per concept, each followed by a *guided* contest example where the child answers every step (the next step only appears when they get the current one). Skill badges unlock as each level is completed. |
| **Exercise Bank** (`practice`) | The 14 exercise-bank questions + 3 optional "boss levels". Pick a skill, then a question. 3-level hint ladder, per-choice *trap* explanations on wrong answers, stars (3 = first try, no hints), contest-pace timer, full written solution afterwards. |
| **Homework** (`homework`) | The 6 homework questions + the optional challenge, same engine. |

Each skill "world" opens with a concept **explorer** — speed triangle (cover a corner to get the formula) · ratio scaler (make copies, the mix never changes) · 100-square percent grid · balance beam (the mean is the see-saw's balance point; drag the weights and the pivot) — guided by a friendly fox, Nova. Contest questions appear as short kid-language *mission cards*, with the exact contest wording one tap away.

Week 8 labs: flashcard match-the-skill game · printer (find the amount for ONE) · Elizabeth's walk · meet-up/catch-up car simulator with a
predict-the-time game · share-the-cake ratio bars · change-one-side dressing blocks · multiplier lightning round · price-chain builder ·
undo machine · does-order-matter · level-it-out cube bars · remove-a-number · cumulative-mean decoder · combine-two-groups tug-of-war · median/mode playground.
After solving the Betty & Ann boss question there is also an interactive park simulator.

## Two tracks: contest lab and school study

One server, one engine, two clearly separate sections:

| Track | URL | Folder | What it is |
|---|---|---|---|
| 🧪 **Math Contest Lab** | `/` and `/week/<id>/` | `weeks/weekNN/` | Weekly CJMC / Gauss contest prep (Weeks 7, 8, …) |
| 📚 **School Study** | `/study/` and `/study/<id>/` | `study/semNN/` | Normal class sheets (Hu Education Sem-5, Sem-6, …) — *not* contest prep |

The study track has its own home page, teal colours, a "📚 Study" navigation bar and plain "⭐ XP" (no contest level names); the two home pages
link to each other. Behind the hosting gateway the study track lives at `/math/study/` and has its own card on the portal.

| Unit | Topic | Source |
|---|---|---|
| `study/sem05` | **Fractions** — a fraction *of* a fraction, brackets & dividing by a fraction, the farm problem. Quest + Class Sheet | Hu Education 190-Grace, Sem-5 sheet |
| `study/sem06` | **PPCM & PGCD** — beep race, prime-factor bubbles, divide-down ladder, marble bags, fractions review. Quest + Class Sheet | Hu Education 190-Grace, Sem-6 sheet |
| `study/sem0506` | **Parcours d'étude** — French study playground for both sheets: fractions, PPCM/PGCD, pronoms relatifs, subordonnées (14 exercises, animated steps, read-aloud). *Standalone page* | same sheets |
| `weeks/week15` | **Cycles & Units Digits** — week wheel, pattern cutter, units-digit engine, glue trick, two wheels. Quest (own warm-up missions, so the homework is not given away) + Homework (10 + 1 optional; answers open on Sunday 27 December) | The Learning Lab, Homework Week 15 |
| `weeks/gauss2025-g7` | **Gauss 2025 · Grade 7** past exam — *Mock Exam* (60 min, 5/6/8 points, blank = 2 for at most 10) + *Question Bank* (25 questions) | CEMC Gauss Contest, May 2025 |
| `weeks/amc8-2025`, `weeks/amc8-2022` | **AMC 8** past exams — *Mock Exam* (40 min, 1 point each, no penalty) + *Question Bank* (25 questions each) | MAA AMC 8, typeset by LIVE by Po-Shen Loh |
| `study/sem07` | **PPCM, Means, Fractions & Clauses** — factor machine (PPCM/PGCD), level-the-bars means (missing numbers, weighted), fraction-of-a-fraction grid, clause detective + indicatif/subjonctif sorter. Quest (12 tasks) + Class Sheet (28 questions) | Hu Education 190-Grace, Sem-7 sheet |
| `study/sem08` | **Negative Numbers, Powers & Tout** — number-line walker, sign machine, power parser (brackets), BC timeline, the *tout* machine (déterminant / pronom / adverbe). Quest (11 tasks) + Class Sheet (43 questions) | Hu Education 190-Grace, Sem-8 sheet |
| `study/sem09` | **Missing Numbers, the Lift & Sentence Analysis** — gap finder (add / subtract to a target), lift, lifelines before Christ, temperature change, PPCM/PGCD revision, sentence labeler + erase-and-move test. Quest (11 tasks) + Class Sheet (25 questions) | Hu Education 190-Grace, Sem-9 sheet |
| `study/sem10` | **Angles & Parallel Lines** — secant lab (tilt d₂), complementary / supplementary, pair hunts on two secants, find-the-angle-and-explain, more sentence analysis. Quest (14 tasks) + Class Sheet (47 questions) | Hu Education 190-Grace, Sem-10 sheet |
| `weeks/week09` | **Rates & Word Problems** — share-out machine, swap lab, compare-the-carts, vending detective. Quest + Homework (3 + 1 optional) | The Learning Lab, Homework Week 9 |
| `weeks/week12` | **Tower of Hanoi & Zeno's Dichotomy** — a playable Hanoi (tap to move, undo, watch the best solution, per-disc tally), the doubling ladder and 2ⁿ − 1, how long 64 discs take, halving a stick, ½ + ¼ + ⅛ … in a square, Zeno's archer and the finite time sum, harmonic series and Koch snowflake. Quest (15 tasks) + Practice (all contest questions from the slides) + Homework (9 problems with a *work out at least 6* goal bar; 3D painted cubes you tap to colour, creepers on a trunk, prime-factor labs) | The Learning Lab, Tower of Hanoi & Zeno's Dichotomy (G6–G7) |
| `weeks/week13` | **Week 13 homework** (same lesson as week 12) — the king's chessboard and 2ⁿ − 1, Hanoi moves, halving a stick, Zeno's archer with a calculator table and a written explanation, plus four contest questions (Kangaroo 2015/2017/2020, CJMC 2022). Typed-answer boxes (numbers, menus, a short write-up) marked on the server; answers open on the first Sunday after release (13 December) | The Learning Lab, Homework Week 13 (G6/G7) |
| `weeks/week14` | **Arithmetic sequences** — a *Quest* (3 worlds: jump to the nth term and test “is it in the list?”, pair up a long sum, push-up/banana/kangaroo word problems; labs: jump staircase, write-it-twice pairing, fence-post counting, kangaroo race; 12 guided tasks) + a *Homework* (10 problems; 7–8 are angle-chasing review and 9–10 optional) whose answers are held back until Sunday 20 December and marked only on Submit; original figures cropped from the PDF | The Learning Lab · Weeks 13–15 Patterns & Sequences + Homework Week 14 |
| `weeks/aqjm` | **AQJM sample papers** — five real papers (2018–2022) of the Quebec quarter-finals of the Championnat international des jeux mathématiques et logiques, problems 1–11 (all 18 problems; Grade 6–7 = problems 1–11, 2-hour exam clock, English reading button for parents). Free-response answer sheets; *practice* (no clock) or *exam* mode (countdown that is saved and resumes); answers, key and worked solutions appear only after a paper is submitted | AQJM / FFJM, shared by the tutor |
| `weeks/week11` | **Views & Surface Area** — a 3D toolkit (isometric stacks, stack plan, front/right views, walk-around-the-table, layer counting, most/fewest cubes, box faces, glued cubes, scaling, tilting a water box). Quest (10 tasks) + Practice (all 18 slide problems, each with a lab) + Homework (6 problems: views, volume, surface area; labs include a digits-1–9 box puzzle and a B÷A explorer); every drawing can be turned in 3D | The Learning Lab, Views & Surface Area (G6–G7) |
| `weeks/week10` | **CJMC Prep: Blank or Guess?** — a guessing simulator (expected value: chance × points vs a blank), the 90-minute game plan, and Sam’s smart moves from the 2024 paper (count the gaps, test a choice, factorial chain, worst-case overlap, case-work probability, fractions of the side). Quest (9 tasks) + Homework (CJMC 2024 B04, B05, C02 + optional C05) | The Learning Lab, Week 10 CJMC Prep + Homework Week 10 |
| `weeks/cjmc2021-exam2` | **CJMC 2021 · Gray Jay past exam** — a timed *Mock Exam* (90 min, official 4/5/7-point scoring, blank = 1) + a *Question Bank* with hints, traps, solutions and redrawn diagrams for all 15 questions | CMS Canadian Mathematical Gray Jay Competition 2021 |
| `weeks/cjmc2024` | **CJMC 2024 · Canada Jay past exam** — a timed *Mock Exam* (90 min, official 5/5/6-point scoring, blank = 1) + a *Question Bank* with 3-step hints, trap explanations, full solutions and a hands-on “Play with it” lab for every question (flask filling live, runners you can scrub, star-edge counter, digit builder…) | Canada Jay Mathematical Competition 2024 official booklet |
| `weeks/cjmc2026` | **CJMC 2026 · Canada Jay problem set** (13.5, “Exam 4”) — the same two pages (timed *Mock Exam* + *Question Bank* with hints, traps, solutions) built from the 2026 official booklet, with the **original pictures** (cropped from the PDF into `img/`: the four-line graph, the ladder angles, the bird map and the small illustrations) instead of redrawn widgets; C3 has an annotated map of the inside shapes | Canada Jay Mathematical Competition 2026 official problem set |
| `weeks/week07` | **Area & Perimeter** — *Math Detective* (standalone page, see below) | The Learning Lab, Week 7 homework |
| `weeks/week08` | Rates, Ratio, Percent & Mean (described above) | The Learning Lab, Week 8 |

The Sem-5/6 Quests and Class Sheets keep the sheet's original French in the questions; help text is in English.
Shared lesson styling lives in `static/css/lesson-common.css` (new lessons can link it instead of copying Week 8's CSS).

## 3D viewer (`static/js/view3d.js`)

Geometry weeks can show solids as a real 3D object that the child turns with a finger or mouse, like a product viewer:
`MC.view3d(el, { voxels: [[a,b,z],…] })` or `{ boxes: [{ a, b, z }] }` (canvas, no libraries). Drag to turn it (it keeps gliding),
pinch or ＋/－ to zoom, double-tap to reset, **front / right / top / corner** buttons fly to the standard views, and optional
tools: x-ray, *pull the cubes apart*, and **tap faces to mark them** (surface area counted by hand, including the hidden bottom).
Week 11 uses it in every stack and box lab through `showSolid()` in its `figures.js` (a "Flat picture / Turn it in 3D" switch
on each drawing; the labs start in 3D, the question figures start flat). Load it from a page with
`"scripts": ["/static/js/view3d.js", "figures.js"]` in `week.json` (or a `<script>` tag in a hand-built lesson).

## Layout

```
MathCompetition/
├── server.py            # the web server (auto-discovers weeks)
├── weekctl.py           # `new` scaffolds a week, `check` validates content
├── accounts.py          # optional profiles + saved progress in Postgres (psycopg)
├── userctl.py           # migrate / list-users (profiles themselves come from Lecture Magique)
├── db/                  # init_role.sql (once, admin), 0001_initial.sql (schema `mathlab`), grants.sql
├── static/              # shared CSS + JS engine (core.js: store, XP, guided steps, quiz)
├── study/               # School Study track: study/sem05 … sem10, sem0506 … (same layout as a week)
├── templates/layout.html
├── tests/               # python3 -m unittest discover -s tests
└── weeks/
    └── week08/
        ├── week.json        # title, tagline, list of pages  ← drives the home page + hub
        ├── lesson.html/.js/.css   # hand-built interactive lesson (different every week)
        ├── exercises.json   # question bank   (data-driven quiz page)
        ├── homework.json    # homework        (data-driven quiz page)
        ├── figures.js       # figures/explorers used by quiz questions (receipt, bar chart, park)
        └── source/          # ← drop the original PDFs here (git-ignored, never served)
```

## Adding a new week

```bash
python3 weekctl.py new 9 "Geometry & Angles"   # creates weeks/week09/ with working placeholders (contest lab)
python3 weekctl.py new 7 "Decimals" --study    # creates study/sem07/ (school study track)
# ...fill in lesson.html, exercises.json, homework.json, week.json...
python3 weekctl.py check week09                 # catches bad answer keys, missing hints, etc.
```

Then refresh the browser. The lesson is custom HTML per week (the interesting part: design a lab per concept);
the practice/homework pages are just JSON — see `CLAUDE.md` for the question schema and the authoring recipe
(it is written so a future Claude session can turn a new pair of PDFs into a week the same way).

## Adding an extra page to an existing week (e.g. a standalone HTML tool from class)

Got a ready-made page — like the Week 7 *Math Detective*? Drop the file into the week's folder and list it in that week's `week.json`:

```jsonc
{ "slug": "detective", "type": "html", "standalone": true, "file": "math_detective.html",
  "title": "Math Detective", "emoji": "🕵️", "desc": "8 mystery missions…" }
```

`"standalone": true` means the page has its own `<html>`, styles and scripts, so the server serves it as-is and only adds a small
**🧪 Math Lab / ‹ Week N** pill (bottom-left) for getting back. It appears as a new card on that week's hub — refresh, no restart.
Standalone pages keep their own state, so omit `"tasks"` (the hub then hides the progress bar for that card).
Pages built with the shared engine (`MC.guided`, quizzes) should leave `standalone` off and use the nav bar as in Week 8.

## Tests

```bash
python3 -m unittest discover -s tests
```

Covers routing, path-traversal protection, JSON embedding and the content checker (including a check that
every week's answer keys are valid indices). The exam clocks run in the browser, so their tests are JavaScript
(`tests/aqjm_clock.js` for AQJM, `tests/exam_clock.js` for every Gauss / AMC 8 / CJMC mock exam; fake page and fake time, no packages); they are skipped
when Node.js is not installed. A new mock exam needs its time limit added to `MINUTES` in `tests/exam_clock.js`. The profile tests that need Postgres are skipped unless you give them a
scratch database (the tests wipe the `mathlab` tables there and create a stand-in `lecture.app_user`, so its name must contain "test"):

```bash
createdb mathlab_test
MATHLAB_TEST_URL=postgresql://you@localhost/mathlab_test python3 -m unittest discover -s tests
```
 The Week 8 answer keys were additionally verified independently by computing each problem.

## Notes

- **Reset progress** (not signed in): in the browser console run `localStorage.removeItem('mc.progress.v1')`. For a profile, delete its rows: `DELETE FROM mathlab.progress WHERE user_id = …`.
- **Copyright**: the contest questions are © CEMC, University of Waterloo (Gauss), the Canadian Mathematical Society (CJMC) and the Mathematical Association of America (AMC 8), and the slides are from The Learning Lab;
  they are retyped here for personal study. The original PDFs are git-ignored — keep this repo private if it holds more than the retyped text.
