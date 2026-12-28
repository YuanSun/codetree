#!/usr/bin/env python3
"""Helper for adding and checking weeks.

    python3 weekctl.py new 9 "Geometry & Angles"     # scaffold weeks/week09/        (Math Contest Lab)
    python3 weekctl.py new 7 "Decimals" --study       # scaffold study/sem07/         (School Study)
    python3 weekctl.py check                          # validate every unit in both tracks
    python3 weekctl.py check week08                   # validate one unit (also: sem05)

`check` catches the mistakes that would otherwise show up as a broken page in front
of the kid: an answer index outside the choices, duplicate question ids, a skill that
has no tab, a missing file, a trap message pointing at a choice that doesn't exist...
Exit code is 1 when anything is wrong, so it also works in CI.
"""

from __future__ import annotations

import argparse
import json
from datetime import date
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEEKS = ROOT / "weeks"          # contest track  -> /week/<id>/
STUDY = ROOT / "study"          # study track    -> /study/<id>/
DIFFICULTIES = {"easy", "medium", "medium-hard", "hard"}


# ----------------------------------------------------------------------------- check
def check_week(folder: Path) -> list[str]:
    errs: list[str] = []
    err = lambda msg: errs.append(f"{folder.name}: {msg}")  # noqa: E731
    meta_file = folder / "week.json"
    if not meta_file.is_file():
        return [f"{folder.name}: missing week.json"]
    try:
        meta = json.loads(meta_file.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return [f"{folder.name}: week.json is not valid JSON ({exc})"]

    for key in ("number", "title", "pages"):
        if key not in meta:
            err(f"week.json is missing '{key}'")
    slugs: set[str] = set()
    for page in meta.get("pages", []):
        slug = page.get("slug")
        if not slug or not re.fullmatch(r"[a-z0-9_-]+", slug):
            err(f"page needs a url-safe 'slug' (got {slug!r})")
            continue
        if slug in slugs:
            err(f"duplicate page slug '{slug}'")
        slugs.add(slug)
        if page.get("type", "html") not in ("html", "quiz", "exam", "aqjm"):
            err(f"page '{slug}': type must be 'html', 'quiz', 'exam' or 'aqjm'")
        target = folder / page.get("file", "")
        if not target.is_file():
            err(f"page '{slug}': file '{page.get('file')}' not found")
            continue
        for script in page.get("scripts", []):
            shared = script.startswith("/static/js/") and (ROOT / script.lstrip("/")).is_file()   # shared engine files
            if not shared and not (folder / script).is_file():
                err(f"page '{slug}': script '{script}' not found")
        if page.get("type") == "aqjm":
            errs.extend(check_aqjm(folder, slug, page))
        elif page.get("type") in ("quiz", "exam"):
            errs.extend(check_quiz(folder.name, slug, target))
            if page.get("type") == "exam":
                errs.extend(check_exam(folder.name, slug, target))
        elif page.get("type", "html") == "html" and not page.get("tasks"):
            print(f"  note: {folder.name}/{slug} has no 'tasks' count, so its progress bar stays hidden")
    return errs


def check_quiz(week: str, slug: str, path: Path) -> list[str]:
    errs: list[str] = []
    err = lambda qid, msg: errs.append(f"{week}/{slug} [{qid}]: {msg}")  # noqa: E731
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return [f"{week}/{slug}: {path.name} is not valid JSON ({exc})"]
    groups = {g["id"] for g in data.get("groups", [])}
    seen: set[str] = set()
    for i, q in enumerate(data.get("questions", [])):
        qid = q.get("id", f"#{i + 1}")
        if qid in seen:
            err(qid, "duplicate id")
        seen.add(qid)
        typed = "parts" in q          # typed boxes instead of choices (see core.js partsForm / server.py mark_inputs)
        for key in ("id", "text", "solution") + (("parts",) if typed else ("choices", "answer")):
            if key not in q:
                err(qid, f"missing '{key}'")
        n = len(q.get("choices", []))
        if typed:
            ids: set[str] = set()
            for pt in q["parts"]:
                for inp in pt.get("inputs", []):
                    iid, kind = inp.get("id"), inp.get("kind", "num")
                    if not iid or iid in ids:
                        err(qid, f"box id {iid!r} is missing or repeated")
                    ids.add(iid)
                    if kind not in ("num", "text", "choice", "write"):
                        err(qid, f"box {iid!r}: unknown kind {kind!r}")
                    if kind != "write" and not inp.get("answer"):
                        err(qid, f"box {iid!r}: no answer")
                    ans = inp.get("answer", [])
                    ans = ans if isinstance(ans, list) else [ans]
                    if kind == "choice" and not {str(x) for x in ans} <= {str(x) for x in inp.get("options", [])}:
                        err(qid, f"box {iid!r}: the answer is not one of the options")
            if not ids:
                err(qid, "'parts' has no boxes")
        elif not 2 <= n <= 5:
            err(qid, f"needs 2-5 choices (has {n})")
        elif not isinstance(q.get("answer"), int) or not 0 <= q.get("answer", -1) < n:
            err(qid, f"'answer' must be a 0-based index into choices (got {q.get('answer')!r})")
        if q.get("difficulty") not in DIFFICULTIES:
            err(qid, f"difficulty must be one of {sorted(DIFFICULTIES)} (got {q.get('difficulty')!r})")
        if groups and q.get("skill") not in groups:
            err(qid, f"'skill' {q.get('skill')!r} has no matching group tab {sorted(groups)}")
        for k in q.get("traps", {}):
            if not k.isdigit() or int(k) >= n:
                err(qid, f"trap key {k!r} is not a valid choice index")
            elif int(k) == q.get("answer"):
                err(qid, f"trap key {k!r} is the CORRECT answer")
        if not q.get("hints"):
            err(qid, "no hints (the hint ladder is the point — aim for 3)")
        if not q.get("solution"):
            err(qid, "empty solution")
    return errs


def check_aqjm(folder: Path, slug: str, page: dict) -> list[str]:
    """AQJM sample papers: every problem has fields, a key that names real fields, a solution, and real figures."""
    errs: list[str] = []
    tag = f"{folder.name}/{slug}"
    key_file = folder / page.get("key", "")
    if not key_file.is_file():
        return [f"{tag}: 'key' file {page.get('key')!r} not found (the answers live there)"]
    try:
        data = json.loads((folder / page["file"]).read_text(encoding="utf-8"))
        keys = json.loads(key_file.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return [f"{tag}: invalid JSON ({exc})"]
    for c in data.get("categories", []):
        if not {"id", "upto", "minutes"} <= set(c):
            errs.append(f"{tag}: category {c!r} needs id, upto and minutes")
    for s in data.get("samples", []):
        if s.get("explain") and not (folder / s["explain"]).is_file():
            errs.append(f"{tag} {s['id']}: explanation page {s['explain']} not found")
        for p in s.get("problems", []):
            where = f"{tag} {s['id']} #{p.get('n')}"
            ids = {f["id"] for f in p.get("fields", [])}
            entry = keys.get(s["id"], {}).get(str(p.get("n")))
            if not entry:
                errs.append(f"{where}: no answer key"); continue
            if not entry.get("solution") or not entry.get("show"):
                errs.append(f"{where}: needs 'show' and a worked 'solution'")
            k = entry["key"]
            named = set(k.get("f", {})) if k["t"] == "exact" else {"n", "s1", "s2"} if k["t"] == "solutions" else {x for g in k.get("groups", []) for x in g}
            if not named <= ids:
                errs.append(f"{where}: key names unknown fields {sorted(named - ids)}")
            if k["t"] == "solutions" and k["n"] != 1 and len(k["valid"]) != k["n"]:
                errs.append(f"{where}: says {k['n']} solutions but lists {len(k['valid'])}")
            for b in p.get("blocks", []):
                if b.get("img") and not (folder / b["img"]).is_file():
                    errs.append(f"{where}: figure {b['img']} not found")
    return errs


def check_exam(week: str, slug: str, path: Path) -> list[str]:
    """A mock exam needs scoring: every question's skill is a group with ``points`` and the ``exam`` block has minutes."""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []        # check_quiz already reported it
    errs: list[str] = []
    exam = data.get("exam") or {}
    if not isinstance(exam.get("minutes"), (int, float)) or exam["minutes"] <= 0:
        errs.append(f"{week}/{slug}: exam.minutes must be a positive number")
    points = {g.get("id"): g.get("points") for g in data.get("groups", [])}
    for q in data.get("questions", []):
        if not isinstance(points.get(q.get("skill")), (int, float)):
            errs.append(f"{week}/{slug} [{q.get('id')}]: its group {q.get('skill')!r} needs a numeric 'points' (the exam scores by group)")
    return errs


# ------------------------------------------------------------------------------- new
LESSON_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>__LABEL__ · The Quest</title>
  <link rel="stylesheet" href="/static/css/base.css">
</head>
<body data-page="lesson"__TRACK__ data-week="__ID__" data-page-slug="lesson" data-week-title="__LABEL__">
<div id="mc-nav"></div>
<main class="wrap">
  <section class="hero"><div class="eyebrow">__LABEL__ · The Quest</div><h1>__TITLE__</h1></section>

  <section class="level">
    <div class="lab"><div class="lab-title">🧪 Lab 1</div>
      <div id="steps"></div>
    </div>
  </section>
</main>
<script src="/static/js/core.js"></script>
<script>
  // Replace with real labs. MC.guided = "you do each step" worked example (see weeks/week08/lesson.js).
  MC.guided(MC.$('#steps'), {
    week: '__ID__', page: 'lesson', id: 'lab1',
    steps: [{ q: 'What is 6 × 7?', type: 'number', answer: 42, ok: 'Yes — 42.' }],
  });
</script>
</body>
</html>
"""

QUIZ_JSON = {
    "eyebrow": "",
    "title": "",
    "intro": "",
    "groups": [{"id": "topic", "label": "Topic", "emoji": "📘", "color": "#3b82f6"}],
    "questions": [
        {
            "id": "ex01", "skill": "topic", "difficulty": "easy", "source": "Contest Year, Grade — Q#",
            "text": "Question text. Fractions: [[3/8]]. Bold: **word**. Italic: *x*.",
            "choices": ["A", "B", "C", "D", "E"], "answer": 0,
            "hints": ["Nudge: what is it really asking?", "Set-up.", "Almost everything."],
            "traps": {"1": "Why a kid would pick B — and why it is wrong."},
            "solution": ["Step 1.", "Step 2 → **(A)**."],
            "idea": "The one-line skill reminder.",
        }
    ],
}


def new_week(number: int, title: str, study: bool = False) -> None:
    wid = f"{'sem' if study else 'week'}{number:02d}"
    label = f"{'Sem' if study else 'Week'} {number}"
    folder = (STUDY if study else WEEKS) / wid
    if folder.exists():
        sys.exit(f"{folder} already exists")
    hw_title = f"Homework {label}"
    meta = {
        "number": number, "title": title, "released": date.today().isoformat(), "tagline": "", "level": "School study" if study else "G6–G7 · Contest Prep", "emoji": "📘", "skills": [], "credit": "",
        "pages": [
            {"slug": "lesson", "type": "html", "file": "lesson.html", "title": "The Quest", "emoji": "🗺️", "desc": "", "tasks": 1},
            {"slug": "practice", "type": "quiz", "file": "exercises.json", "title": "Exercise Bank", "emoji": "🏋️", "desc": ""},
            {"slug": "homework", "type": "quiz", "file": "homework.json", "title": hw_title, "emoji": "📝", "desc": ""},
        ],
    }
    lesson = (LESSON_HTML.replace("__ID__", wid).replace("__LABEL__", label).replace("__TITLE__", title)
              .replace("__TRACK__", ' data-track="study"' if study else ""))
    if study:   # the study track's own look comes from body[data-track="study"] in base.css
        meta["pages"] = [p for p in meta["pages"] if p["slug"] != "homework"]
    files = {
        "week.json": json.dumps(meta, indent=2, ensure_ascii=False) + "\n",
        "lesson.html": lesson,
        "exercises.json": json.dumps(dict(QUIZ_JSON, eyebrow=label, title="Class Sheet" if study else "Exercise Bank"), indent=2, ensure_ascii=False) + "\n",
        "homework.json": json.dumps(dict(QUIZ_JSON, eyebrow=label, title=hw_title), indent=2, ensure_ascii=False) + "\n",
    }
    if study:
        del files["homework.json"]
    folder.mkdir(parents=True)   # everything is built in memory first, so a bug above can't leave a half-made week
    for name, content in files.items():
        (folder / name).write_text(content, encoding="utf-8")
    print(f"Created {folder.relative_to(ROOT.parent)} — edit week.json, then fill in the lesson & questions.")
    print("Then run:  python3 weekctl.py check " + wid)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    n = sub.add_parser("new", help="scaffold a new week")
    n.add_argument("number", type=int)
    n.add_argument("title")
    n.add_argument("--study", action="store_true", help="create it in the School Study track (study/semNN) instead of the contest lab")
    c = sub.add_parser("check", help="validate week content")
    c.add_argument("week", nargs="?", help="e.g. week08 or sem05 (default: every unit in both tracks)")
    args = ap.parse_args()

    if args.cmd == "new":
        new_week(args.number, args.title, args.study)
        return
    if args.week:
        folders = [r / args.week for r in (WEEKS, STUDY) if (r / args.week).is_dir()] or [WEEKS / args.week]
    else:
        folders = [p for r in (WEEKS, STUDY) if r.is_dir() for p in sorted(r.iterdir()) if p.is_dir()]
    problems: list[str] = []
    for f in folders:
        if not f.is_dir():
            problems.append(f"{f.name}: no such week")
            continue
        found = check_week(f)
        print(f"{'✗' if found else '✓'} {f.name}")
        problems.extend(found)
    for p in problems:
        print("  - " + p)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
