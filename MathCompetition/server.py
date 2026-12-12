#!/usr/bin/env python3
"""MathCompetition — a tiny dependency-free server for interactive contest-prep weeks.

    python3 server.py                  # http://127.0.0.1:12998
    python3 server.py --host 0.0.0.0   # also reachable from a tablet on the home network
    python3 server.py --base-path /math   # when a gateway serves it under /math/ (it strips the prefix)

Weeks are auto-discovered: every folder in ``weeks/`` that contains a ``week.json``
shows up on the home page. Nothing is cached, so dropping in a new week (or editing
one) only needs a browser refresh — no restart.

Two tracks share one server and one engine:
    contest   weeks/<id>/   Math Contest Lab (CJMC / Gauss prep)      URLs under /week/
    study     study/<id>/   School Study (normal class sheets)        URLs under /study/

Routes
    /                          contest home: all weeks, newest first
    /week/<id>/                week hub: the pages (lesson, practice, homework, ...)
    /week/<id>/<slug>          one page of the week (see "pages" in week.json)
    /week/<id>/<file>          static files that belong to the week (js, images, ...)
    /study/                    study home (same layout, its own colours and wording)
    /study/<id>/...            same three routes as /week/<id>/ for a study unit
    /static/<file>             shared css/js
    /api/weeks, /api/study     JSON list of units (handy for scripts)

Accounts (optional — only when DATABASE_URL, SESSION_SECRET and psycopg are set, see accounts.py)
    /login                     sign in (child or parent profile)
    /parent/                   parents: every child's points, finished items and where they needed hints
    /api/session.js            tiny script the pages load first: who is signed in + their saved progress
    /api/login, /api/logout, /api/progress (GET/PUT), /api/progress/import, /api/parent/...
"""

from __future__ import annotations

import argparse
import html
import json
import mimetypes
import os
import re
import sys
from datetime import date, datetime, timedelta, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

import accounts
import aqjm

ROOT = Path(__file__).resolve().parent
WEEKS_DIR = ROOT / "weeks"
STUDY_DIR = ROOT / "study"
STATIC_DIR = ROOT / "static"
TEMPLATES_DIR = ROOT / "templates"

# URL prefix when a reverse proxy mounts the site under a path (it must strip the prefix before
# forwarding). Empty when served at the root. Set with --base-path or MATH_BASE_PATH.
BASE_PATH = ""
ABS_LINK_RE = re.compile(r'(\b(?:href|src)=")/(?!/)')


def set_base_path(value: str) -> None:
    global BASE_PATH
    value = (value or "").strip().strip("/")
    BASE_PATH = f"/{value}" if value else ""


def rebase(text: str) -> str:
    """Prefix root-relative href/src attributes with BASE_PATH (no-op when served at the root)."""
    return ABS_LINK_RE.sub(lambda m: f"{m.group(1)}{BASE_PATH}/", text) if BASE_PATH else text


CORE_TAG = '<script src="/static/js/core.js"></script>'
SESSION_TAG = '<script src="/api/session.js"></script>'


def with_session(text: str) -> str:
    """Make every page that loads core.js load the session script first (so progress is known synchronously)."""
    return text.replace(CORE_TAG, SESSION_TAG + CORE_TAG, 1) if SESSION_TAG not in text else text


# Floating links added to standalone pages (bottom-left: the top-left and bottom-right corners are
# usually taken by a page's own menu / back-to-top buttons). Uses root-relative hrefs so --base-path works.
BACK_PILL = """<style>
.mc-back{position:fixed;left:12px;bottom:14px;z-index:9997;display:flex;gap:2px;font:700 13px/1 Nunito,system-ui,sans-serif;
  background:#fff;color:#2b2d42;border:1px solid #d9d9d9;border-radius:999px;box-shadow:0 4px 14px rgba(43,45,66,.2);overflow:hidden}
.mc-back a{color:inherit;text-decoration:none;padding:10px 12px;white-space:nowrap}
.mc-back a:hover{background:rgba(127,127,127,.15)}
html[data-theme="dark"] .mc-back,html[data-theme="night"] .mc-back{background:#26293f;color:#ecebf5;border-color:#3a3e5e}
@media print{.mc-back{display:none}}
</style>
<nav class="mc-back" aria-label="{{short}}"><a href="{{home}}">{{emoji}} {{short}}</a><a href="{{prefix}}/{{week}}/">‹ {{label}}</a></nav>"""

# The two tracks. "item" prefixes a unit's number ("Week 8" / "Sem 5") unless its week.json has a "label".
TRACKS = {
    "week": {"dir": WEEKS_DIR, "prefix": "/week", "home": "/", "name": "Math Contest Lab", "short": "Math Lab", "emoji": "🧪", "item": "Week"},
    "study": {"dir": STUDY_DIR, "prefix": "/study", "home": "/study/", "name": "School Study", "short": "Study", "emoji": "📚", "item": "Sem"},
}

ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]*$")
# Files a week folder may serve directly. Anything else (e.g. .py) is never exposed.
SERVABLE = {
    ".html", ".js", ".css", ".json", ".png", ".jpg", ".jpeg", ".gif", ".webp",
    ".svg", ".mp3", ".mp4", ".webm", ".woff2", ".pdf",
}


# ------------------------------------------------------------ held-back answers
# A quiz JSON may say "reveal": "2026-12-13T00:00:00-05:00". Until then the page is sent WITHOUT the key,
# the traps, the solution and the explorer, and /api/check marks each pick on the server. Parents who are
# signed in, and MC_REVEAL_ALL=1, see everything.
HELD_BACK = ("answer", "traps", "solution", "idea", "explorer")


def default_reveal(week: dict, page: dict, data: dict) -> dict:
    """Homework is held back by default: until the first Sunday after the unit's ``"released"`` date (week.json,
    written by ``weekctl new``). A quiz JSON's own ``"reveal"`` wins; ``"reveal": false`` turns the hold off."""
    if "reveal" in data or page.get("slug") != "homework" or not week.get("released"):
        return data
    try:
        day = date.fromisoformat(str(week["released"]))
    except ValueError:
        return data
    sunday = day + timedelta(days=7 - day.isoweekday() % 7)      # always a later Sunday (a Sunday release waits a week)
    try:
        from zoneinfo import ZoneInfo
        when = datetime(sunday.year, sunday.month, sunday.day, tzinfo=ZoneInfo(os.environ.get("MC_TZ", "America/Toronto")))
    except Exception:  # noqa: BLE001  (no tz database: use the server's own clock)
        when = datetime(sunday.year, sunday.month, sunday.day)
    return {**data, "reveal": when.isoformat()}


def reveal_time(data: dict) -> datetime | None:
    raw = data.get("reveal")
    if not raw or raw is True or os.environ.get("MC_REVEAL_ALL"):
        return None
    try:
        when = datetime.fromisoformat(str(raw))
    except ValueError:
        return None
    return when if when.tzinfo else when.astimezone()      # no offset given: the server's own clock


def is_held_back(data: dict) -> bool:
    when = reveal_time(data)
    return bool(when and datetime.now(timezone.utc) < when)


def _redact_parts(q: dict) -> dict:
    """A question with typed boxes ("parts"): keep the boxes, drop each box's answer, tolerance and trap."""
    if "parts" not in q:
        return q
    parts = [{**pt, "inputs": [{k: v for k, v in inp.items() if k not in ("answer", "trap", "rel", "abs")} for inp in pt.get("inputs", [])]}
             for pt in q["parts"]]
    return {**q, "parts": parts}


def redact(data: dict) -> dict:
    when = reveal_time(data)
    out = {k: v for k, v in data.items() if k != "reveal"}
    out["locked"] = {"until": when.isoformat(), "label": f"{when:%A} {when.day} {when:%B}"}
    out["questions"] = [_redact_parts({k: v for k, v in q.items() if k not in HELD_BACK}) for q in data.get("questions", [])]
    return out


def _number(value: object) -> float | None:
    """Same reading of a typed number as core.js: 1,000,000 · 0,5 · 1/128 · 9.5e-7."""
    t = re.sub(r"\s", "", str(value if value is not None else ""))
    if not t:
        return None
    t = re.sub(r"(?<=\d),(?=\d{3}(?:\D|$))", "", t).replace(",", ".")
    num = r"(?:\d+\.?\d*|\.\d+)"
    m = re.fullmatch(rf"([-+]?{num}(?:[eE][-+]?\d+)?)/({num})", t)
    if m:
        return float(m.group(1)) / float(m.group(2)) if float(m.group(2)) else None
    return float(t) if re.fullmatch(rf"[-+]?{num}(?:[eE][-+]?\d+)?", t) else None


def _words(value: object) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", str(value if value is not None else ""))
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if unicodedata.category(c) != "Mn").lower())


def mark_inputs(q: dict, values: dict) -> dict:
    """Mark the typed boxes of one question: {"ok": all right, "parts": {box id: {"ok", "trap"?}}}. Mirrors markLocal in core.js."""
    out, all_ok = {}, True
    for part in q.get("parts", []):
        for inp in part.get("inputs", []):
            val, kind = values.get(inp["id"]), inp.get("kind", "num")
            accepted = inp.get("answer", [])
            accepted = accepted if isinstance(accepted, list) else [accepted]
            if kind == "write":
                good = len(str(val or "").strip()) >= 10
            elif kind == "choice":
                good = str(val) in [str(a) for a in accepted]
            elif kind == "text":
                good = bool(_words(val)) and any(_words(a) == _words(val) for a in accepted)
            else:
                x = _number(val)
                good = False
                if x is not None:
                    for a in accepted:
                        y = _number(a)
                        if y is not None and abs(x - y) <= max(inp.get("abs", 1e-12), inp.get("rel", 1e-9) * abs(y)):
                            good = True
                            break
            out[inp["id"]] = {"ok": True} if good else {"ok": False, "trap": inp.get("trap", "")}
            all_ok = all_ok and good
    return {"ok": all_ok, "parts": out}


# --------------------------------------------------------------------------- data


def load_weeks(track: str = "week") -> list[dict]:
    """Read every ``<track dir>/*/week.json``. Newest (highest number) first. Bad units are skipped."""
    weeks = []
    root = TRACKS[track]["dir"]
    if not root.is_dir():
        return weeks
    for folder in sorted(root.iterdir()):
        meta_file = folder / "week.json"
        if not (folder.is_dir() and ID_RE.match(folder.name) and meta_file.is_file()):
            continue
        try:
            meta = json.loads(meta_file.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            print(f"warning: skipping {folder.name}: {exc}", file=sys.stderr)
            continue
        meta["id"] = folder.name
        meta["track"] = track
        meta.setdefault("number", 0)
        meta.setdefault("label", f"{TRACKS[track]['item']} {meta['number']}")
        meta.setdefault("title", folder.name)
        meta.setdefault("emoji", "📘")
        meta.setdefault("pages", [])
        for page in meta["pages"]:
            page.setdefault("type", "html")
            page.setdefault("title", page.get("slug", ""))
            page["total"] = page_total(folder, page)
        weeks.append(meta)
    weeks.sort(key=lambda w: (-float(w["number"]), w["id"]))   # a past exam can sit between weeks with e.g. number 8.5
    return weeks


def page_total(folder: Path, page: dict) -> int:
    """How many things there are to complete on a page (used for progress rings)."""
    if page["type"] == "exam":
        return 1          # "take the exam once" fills the progress ring
    if page["type"] == "aqjm":
        try:
            return len(json.loads((folder / page["file"]).read_text(encoding="utf-8")).get("samples", []))
        except (OSError, json.JSONDecodeError):
            return 0
    if page["type"] == "quiz":
        try:
            data = json.loads((folder / page["file"]).read_text(encoding="utf-8"))
            return len(data.get("questions", []))
        except (OSError, json.JSONDecodeError, KeyError):
            return 0
    return int(page.get("tasks", 0))


def find_week(week_id: str, track: str = "week") -> dict | None:
    return next((w for w in load_weeks(track) if w["id"] == week_id), None)


# ------------------------------------------------------------------------ rendering


def render(template: str, **values: str) -> str:
    text = (TEMPLATES_DIR / template).read_text(encoding="utf-8")
    for key, value in values.items():
        text = text.replace("{{" + key + "}}", value)
    return text


def esc(value: object) -> str:
    return html.escape(str(value), quote=True)


def json_for_script(data: object) -> str:
    """JSON that is safe to embed inside a <script> tag."""
    return json.dumps(data, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "<\\!--")


def floaters() -> str:
    """Decorative drifting math symbols for hero banners."""
    spec = [("+", 6, 12, 54), ("−", 88, 20, 46), ("×", 20, 62, 60), ("÷", 74, 58, 52), ("%", 48, 8, 44), ("=", 92, 70, 40), ("π", 8, 80, 48), ("½", 60, 76, 42)]
    spans = "".join(
        f'<span style="left:{x}%;top:{y}%;font-size:{size}px;animation-delay:-{i * 1.1:.1f}s">{ch}</span>'
        for i, (ch, x, y, size) in enumerate(spec)
    )
    return f'<div class="floaters" aria-hidden="true">{spans}</div>'


def track_tabs(current: str) -> str:
    """Little switcher between the two tracks, shown under the hero on both home pages."""
    links = "".join(
        f'<a href="{esc(t["home"])}"{" class=on" if key == current else ""}>{t["emoji"]} {esc(t["name"])}</a>'
        for key, t in TRACKS.items()
    )
    return f'<nav class="track-switch" aria-label="Sections">{links}</nav>'


HOME_COPY = {
    "week": ("Math Contest Lab", "🧪", "Every week a new mission. Play with the ideas first — the contest questions get easy after that."),
    "study": ("School Study", "📚", "Your normal class sheets, made playable: fractions, PPCM &amp; PGCD, French grammar… Not contest prep — take your time and check your answers."),
}


def home_page(track: str = "week") -> str:
    t = TRACKS[track]
    cards = []
    for w in load_weeks(track):
        total = sum(p["total"] for p in w["pages"])
        skills = "".join(f'<span class="chip">{esc(s)}</span>' for s in w.get("skills", []))
        cards.append(
            f"""
        <a class="week-card" href="{t['prefix']}/{esc(w['id'])}/" data-week="{esc(w['id'])}" data-total="{total}">
          <div class="week-emoji">{esc(w['emoji'])}</div>
          <div class="week-num">{esc(w['label'])}</div>
          <h2>{esc(w['title'])}</h2>
          <p>{esc(w.get('tagline', ''))}</p>
          <div class="chips">{skills}</div>
          <div class="meter"><i style="width:0%"></i></div>
          <div class="meter-label" data-label>Not started — let's go!</div>
        </a>"""
        )
    body = (
        "".join(cards)
        if cards
        else f"<p>Nothing here yet. Add a folder to <code>{esc(t['dir'].name)}/</code> with a <code>week.json</code>.</p>"
    )
    name, emoji, blurb = HOME_COPY[track]
    return render(
        "layout.html",
        title=name,
        body_attrs=f'data-page="home" data-track="{track}"',
        head="",
        body=f"""
      <section class="hero hero-home">
        {floaters()}
        <h1>{name} <span class="wiggle">{emoji}</span></h1>
        <p>{blurb}</p>
      </section>
      {track_tabs(track)}
      <section class="week-grid">{body}</section>""",
        scripts="",
    )


def hub_page(week: dict) -> str:
    t = TRACKS[week["track"]]
    cards = []
    for p in week["pages"]:
        done_attr = f'data-week="{esc(week["id"])}" data-page-slug="{esc(p["slug"])}" data-total="{p["total"]}"'
        cards.append(
            f"""
        <a class="page-card" href="{t['prefix']}/{esc(week['id'])}/{esc(p['slug'])}" {done_attr}>
          <div class="page-emoji">{esc(p.get('emoji', '📄'))}</div>
          <div>
            <h3>{esc(p['title'])}</h3>
            <p>{esc(p.get('desc', ''))}</p>
            <div class="meter"><i style="width:0%"></i></div>
            <div class="meter-label" data-label></div>
          </div>
        </a>"""
        )
    credit = f'<p class="credit">{esc(week["credit"])}</p>' if week.get("credit") else ""
    return render(
        "layout.html",
        title=f"{week['label']} · {week['title']}",
        body_attrs=f'data-page="hub" data-track="{week["track"]}" data-week="{esc(week["id"])}" data-week-title="{esc(week["label"])}"',
        head="",
        body=f"""
      <section class="hero hero-home">
        {floaters()}
        <div class="eyebrow">{esc(week['label'])} · {esc(week.get('level', ''))}</div>
        <h1>{esc(week['title'])}</h1>
        <p>{esc(week.get('tagline', ''))}</p>
      </section>
      <section class="page-list">{''.join(cards)}</section>
      {credit}""",
        scripts="",
    )


def quiz_page(week: dict, page: dict, see_all: bool = False) -> str:
    t = TRACKS[week["track"]]
    data = json.loads((t["dir"] / week["id"] / page["file"]).read_text(encoding="utf-8"))
    data = default_reveal(week, page, data)
    if is_held_back(data) and not see_all:
        data = redact(data)
    extra = "".join(
        script_tag(t, week, s) for s in page.get("scripts", [])
    )
    return render(
        "layout.html",
        title=f"{page['title']} · {week['label']}",
        body_attrs=(
            f'data-page="quiz" data-track="{week["track"]}" data-week="{esc(week["id"])}" data-page-slug="{esc(page["slug"])}" '
            f'data-week-title="{esc(week["label"])}"'
        ),
        head="",
        body='<div id="quiz-root"></div>',
        scripts=(
            f"{extra}\n"
            f'<script id="quiz-data" type="application/json">{json_for_script(data)}</script>\n'
            '<script>MC.quiz(document.getElementById("quiz-root"),'
            'JSON.parse(document.getElementById("quiz-data").textContent));</script>'
        ),
    )


def aqjm_page(week: dict, page: dict) -> str:
    """AQJM sample papers (static/js/aqjm.js): the problems go to the browser, the key stays here until a sample is submitted."""
    t = TRACKS[week["track"]]
    data = json.loads((t["dir"] / week["id"] / page["file"]).read_text(encoding="utf-8"))
    return render(
        "layout.html",
        title=f"{page['title']} · {week['label']}",
        body_attrs=(
            f'data-page="aqjm" data-track="{week["track"]}" data-week="{esc(week["id"])}" data-page-slug="{esc(page["slug"])}" '
            f'data-week-title="{esc(week["label"])}"'
        ),
        head='<link rel="stylesheet" href="/static/css/aqjm.css">',
        body='<div id="aqjm-root"></div>',
        scripts=(
            '<script src="/static/js/aqjm.js"></script>\n'
            f'<script id="aqjm-data" type="application/json">{json_for_script(data)}</script>\n'
            '<script>MC.aqjm(document.getElementById("aqjm-root"),'
            'JSON.parse(document.getElementById("aqjm-data").textContent));</script>'
        ),
    )


def exam_page(week: dict, page: dict) -> str:
    """A timed mock exam (see static/js/exam.js). Uses the same JSON as a quiz page, plus an ``exam`` block."""
    t = TRACKS[week["track"]]
    data = json.loads((t["dir"] / week["id"] / page["file"]).read_text(encoding="utf-8"))
    extra = "".join(
        script_tag(t, week, s) for s in page.get("scripts", [])
    )
    return render(
        "layout.html",
        title=f"{page['title']} · {week['label']}",
        body_attrs=(
            f'data-page="exam" data-track="{week["track"]}" data-week="{esc(week["id"])}" data-page-slug="{esc(page["slug"])}" '
            f'data-week-title="{esc(week["label"])}"'
        ),
        head="",
        body='<div id="exam-root"></div>',
        scripts=(
            '<script src="/static/js/exam.js"></script>\n'
            f"{extra}\n"
            f'<script id="exam-data" type="application/json">{json_for_script(data)}</script>\n'
            '<script>MC.exam(document.getElementById("exam-root"),'
            'JSON.parse(document.getElementById("exam-data").textContent));</script>'
        ),
    )


def login_page(next_url: str) -> str:
    return render(
        "layout.html",
        title="Sign in · Math Lab",
        body_attrs='data-page="login"',
        head='<link rel="stylesheet" href="/static/css/account.css">',
        body='<section class="account-card"><div class="account-emoji">🔑</div><h1>Who is playing?</h1>'
        '<p class="muted">Sign in and your stars, points and badges follow you to every device.</p>'
        '<form id="login-form" autocomplete="on">'
        '<label>Name<input id="u" name="username" autocomplete="username" autocapitalize="none" required></label>'
        '<label>Password<input id="p" name="password" type="password" autocomplete="current-password" required></label>'
        '<button class="btn" type="submit">Let’s go ➜</button><div id="login-msg" class="account-msg" role="status"></div></form>'
        '<p class="muted small"><a id="skip" href="/">Skip — save on this device only</a></p></section>',
        scripts=f'<script>window.MC_NEXT={json_for_script(next_url)};</script>\n<script src="/static/js/account.js"></script>',
    )


def parent_page() -> str:
    return render(
        "layout.html",
        title="Parents · Math Lab",
        body_attrs='data-page="parent"',
        head='<link rel="stylesheet" href="/static/css/account.css">',
        body='<section class="hero"><h1>👪 Parent view</h1><p>How every child is doing, and where they needed help.</p></section>'
        '<div id="parent-root" class="parent-root"><p class="muted">Loading…</p></div>',
        scripts='<script src="/static/js/parent.js"></script>',
    )


def script_tag(track: dict, week: dict, name: str) -> str:
    """A page's extra script: a file of the unit, or a shared one (/static/js/…, e.g. the 3D viewer)."""
    if name.startswith("/static/js/") and ".." not in name:
        return f'<script src="{esc(name)}"></script>'
    return f'<script src="{track["prefix"]}/{esc(week["id"])}/{esc(name)}"></script>'


def safe_next(value: str) -> str:
    """Only ever send people back to a path on this site (no open redirects)."""
    value = (value or "").strip()
    return value if value.startswith("/") and not value.startswith("//") and "\\" not in value else f"{BASE_PATH}/"


# ------------------------------------------------------------------------- handler


class Handler(BaseHTTPRequestHandler):
    server_version = "MathCompetition/1.0"

    # -- helpers
    def _send(self, status: int, body: bytes, ctype: str, head_only: bool = False) -> None:
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def _html(self, text: str, status: int = 200) -> None:
        self._send(status, rebase(text).encode("utf-8"), "text/html; charset=utf-8", self.command == "HEAD")

    def _json(self, obj: object, status: int = 200, headers: dict | None = None) -> None:
        body = json.dumps(obj, ensure_ascii=False, default=str).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _body(self) -> dict | None:
        """The JSON request body. Anything not sent as application/json is refused: a cross-site <form> can
        only send other types, so this (with SameSite=Lax cookies) is the CSRF guard."""
        if not (self.headers.get("Content-Type") or "").lower().startswith("application/json"):
            return None
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if not 0 < n <= 2_000_000:
                return None
            data = json.loads(self.rfile.read(n))
        except (ValueError, OSError):
            return None
        return data if isinstance(data, dict) else None

    def _session(self) -> tuple[dict | None, bool]:
        """(signed-in user or None, database_ok). A database outage must never break the pages."""
        if not accounts.enabled():
            return None, True
        try:
            return accounts.user_from_cookie(self.headers.get("Cookie")), True
        except Exception as exc:  # noqa: BLE001
            sys.stderr.write(f"  accounts: database unavailable ({exc})\n")
            return None, False

    def _cookie(self, token: str, max_age: int) -> dict:
        return {"Set-Cookie": f"{accounts.COOKIE}={token}; Path={BASE_PATH or '/'}; Max-Age={max_age}; HttpOnly; SameSite=Lax"}

    def _redirect(self, location: str) -> None:
        self.send_response(301)
        self.send_header("Location", location)
        self.end_headers()

    def _not_found(self) -> None:
        self._html(
            render(
                "layout.html",
                title="Not found",
                body_attrs='data-page="404"',
                head="",
                body='<section class="hero"><h1>Oops — nothing here 🙈</h1>'
                '<p><a href="/">Back to the lab</a></p></section>',
                scripts="",
            ),
            HTTPStatus.NOT_FOUND,
        )

    def _file(self, base: Path, rel: str) -> None:
        """Serve ``rel`` from inside ``base`` — never outside it, never a non-whitelisted type."""
        target = (base / rel).resolve()
        if not target.is_relative_to(base.resolve()) or not target.is_file() or target.suffix.lower() not in SERVABLE:
            return self._not_found()
        ctype = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        body = target.read_bytes()
        if ctype.startswith("text/html"):
            body = rebase(with_session(body.decode("utf-8"))).encode("utf-8")
        self._send(200, body, ctype, self.command == "HEAD")

    def _unit_file(self, t: dict, week: dict, rel: str) -> None:
        """A file of a unit — except the data file of a quiz whose answers are still held back."""
        base = t["dir"] / week["id"]
        target = (base / rel).resolve()
        if any(p.get("key") and (base / p["key"]).resolve() == target for p in week["pages"]):
            return self._not_found()                      # answer keys are only ever read by the server
        for page in week["pages"]:
            if page["type"] == "quiz" and (base / page["file"]).resolve() == target:
                try:
                    held = is_held_back(default_reveal(week, page, json.loads(target.read_text(encoding="utf-8"))))
                except (OSError, ValueError):
                    held = False
                user, _ = self._session()
                if held and not (user and user["role"] == "parent"):
                    return self._not_found()
        return self._file(base, rel)

    def _aqjm_grade(self, body: dict) -> None:
        """POST /api/aqjm/grade {week, page, sample, category, answers} → the mark, the key and the worked solutions.
        The page calls it only when a sample is submitted: that is the moment the answers are shown."""
        wid, slug = str(body.get("week", "")), str(body.get("page", ""))
        answers = body.get("answers")
        if not isinstance(answers, dict) or not ID_RE.match(wid):
            return self._json({"error": "week, page, sample, category and answers are needed"}, 400)
        for track, t in TRACKS.items():
            week = find_week(wid, track)
            page = week and next((p for p in week["pages"] if p["slug"] == slug and p["type"] == "aqjm"), None)
            if page:
                try:
                    return self._json(aqjm.grade(t["dir"] / wid, page, str(body.get("sample", "")), str(body.get("category", "")), answers))
                except KeyError:
                    return self._json({"error": "no such sample"}, 404)
        return self._json({"error": "no such page"}, 404)

    def _quiz_page(self, body: dict) -> tuple[dict, dict, dict] | None:
        """(week, page, quiz data) of the quiz page a request names, or None."""
        wid, slug = str(body.get("week", "")), str(body.get("page", ""))
        for track, t in TRACKS.items():
            week = ID_RE.match(wid) and find_week(wid, track)
            page = week and next((p for p in week["pages"] if p["slug"] == slug and p["type"] == "quiz"), None)
            if page:
                try:
                    return week, page, json.loads((t["dir"] / wid / page["file"]).read_text(encoding="utf-8"))
                except (OSError, ValueError):
                    return None
        return None

    def _homework_grade(self, body: dict) -> None:
        """POST /api/homework/grade {week, page, answers:{question id: {pick} | {values:{box id: text}}}}.
        The one moment a held-back homework is marked: the child has pressed Submit. Returns {score, total, results:
        {question id: {ok, parts?}}} - which ones are right, never the key or a hint (those wait for the reveal)."""
        found = self._quiz_page(body)
        answers = body.get("answers")
        if not found or not isinstance(answers, dict):
            return self._json({"error": "week, page and answers are needed"}, 404 if not found else 400)
        _, _, data = found
        results = {}
        for q in data.get("questions", []):
            given = answers.get(q["id"])
            given = given if isinstance(given, dict) else {}
            if "parts" in q:
                vals = given.get("values") if isinstance(given.get("values"), dict) else {}
                res = mark_inputs(q, {str(k): str(v)[:500] for k, v in vals.items()})
                results[q["id"]] = {"ok": res["ok"], "parts": {k: {"ok": v["ok"]} for k, v in res["parts"].items()}}   # no hints: they spell out the working
            else:
                pick = given.get("pick")
                results[q["id"]] = {"ok": isinstance(pick, int) and not isinstance(pick, bool) and pick == q.get("answer")}
        return self._json({"score": sum(r["ok"] for r in results.values()), "total": len(results), "results": results})

    def _check(self, body: dict) -> None:
        """POST /api/check {week, page, q, pick} → {ok, trap?}, or {week, page, q, values:{box id: text}} → {ok, parts}.
        Works without accounts: it only marks one pick (or one question's typed boxes)."""
        values = body.get("values")
        try:
            wid, slug, qid = str(body["week"]), str(body["page"]), str(body["q"])
            pick = -1 if isinstance(values, dict) else int(body["pick"])
        except (KeyError, TypeError, ValueError):
            return self._json({"error": "week, page, q and pick (or values) are needed"}, 400)
        for track, t in TRACKS.items():
            week = ID_RE.match(wid) and find_week(wid, track)
            page = week and next((p for p in week["pages"] if p["slug"] == slug and p["type"] == "quiz"), None)
            if page:
                data = json.loads((t["dir"] / wid / page["file"]).read_text(encoding="utf-8"))
                if is_held_back(default_reveal(week, page, data)):
                    return self._json({"error": "this homework is marked when it is submitted"}, 403)   # no try-until-green
                q = next((x for x in data.get("questions", []) if x.get("id") == qid), None)
                if q is not None and "parts" in q and isinstance(values, dict):
                    return self._json(mark_inputs(q, {str(k): str(v)[:500] for k, v in values.items()}))
                if q is None or not 0 <= pick < len(q.get("choices", [])):
                    break
                ok = pick == q.get("answer")
                return self._json({"ok": ok} if ok else {"ok": False, "trap": (q.get("traps") or {}).get(str(pick), "")})
        return self._json({"error": "no such question"}, 404)

    def _standalone(self, week: dict, page: dict) -> None:
        """A self-contained page (its own <html>, styles and scripts): serve it as-is, plus a small
        "back to the lab" pill so the child can always get home. Set ``"standalone": true`` in week.json."""
        t = TRACKS[week["track"]]
        base = (t["dir"] / week["id"]).resolve()
        target = (base / page["file"]).resolve()
        if not target.is_relative_to(base) or not target.is_file():
            return self._not_found()
        pill = (BACK_PILL.replace("{{week}}", esc(week["id"])).replace("{{label}}", esc(week["label"]))
                .replace("{{short}}", esc(t["short"])).replace("{{emoji}}", t["emoji"])
                .replace("{{home}}", t["home"]).replace("{{prefix}}", t["prefix"]))
        text = target.read_text(encoding="utf-8")
        text = text.replace("</body>", pill + "\n</body>", 1) if "</body>" in text else text + pill
        self._html(text)

    # -- accounts
    def _session_js(self) -> None:
        user, db_ok = self._session()
        info = {"enabled": accounts.enabled(), "dbDown": not db_ok, "user": user, "state": None}
        if user:
            try:
                info["state"] = accounts.load_state(user["id"])
            except Exception:  # noqa: BLE001
                info["user"], info["dbDown"] = None, True
        body = ("window.MC_SESSION=" + json_for_script(info) + ";").encode("utf-8")
        self._send(200, body, "application/javascript; charset=utf-8", self.command == "HEAD")

    def _need(self, role: str | None = None) -> dict | None:
        """The signed-in user, or send a 401/403 and return None."""
        if not accounts.enabled():
            self._json({"error": "accounts are not set up"}, 404)
            return None
        user, db_ok = self._session()
        if not db_ok:
            self._json({"error": "database unavailable"}, 503)
        elif not user:
            self._json({"error": "sign in first"}, 401)
        elif role and user["role"] != role:
            self._json({"error": "parents only"}, 403)
        else:
            return user
        return None

    def _account_get(self, path: str) -> bool:
        """GET /api/progress and /api/parent/…  Returns True when it answered."""
        try:
            if path == "/api/progress":
                if user := self._need():
                    self._json(accounts.load_state(user["id"]))
                return True
            if path == "/api/parent/overview":
                if self._need("parent"):
                    self._json({"children": accounts.children_overview()})
                return True
            m = re.match(r"^/api/parent/child/(\d+)$", path)
            if m:
                if self._need("parent"):
                    detail = accounts.child_detail(int(m.group(1)))
                    self._json(detail if detail else {"error": "no such child"}, 200 if detail else 404)
                return True
        except Exception as exc:  # noqa: BLE001
            sys.stderr.write(f"  accounts: {exc}\n")
            self._json({"error": "database error"}, 500)
            return True
        return False

    def do_POST(self) -> None:  # noqa: N802
        path = unquote(urlparse(self.path).path)
        if not path.startswith("/api/"):
            return self._not_found()
        if path in ("/api/check", "/api/aqjm/grade", "/api/homework/grade"):
            body = self._body()
            if body is None:
                return self._json({"error": "send JSON"}, 400)
            return {"/api/check": self._check, "/api/aqjm/grade": self._aqjm_grade, "/api/homework/grade": self._homework_grade}[path](body)
        if not accounts.enabled():
            return self._json({"error": "accounts are not set up"}, 404)
        body = self._body()
        if body is None:
            return self._json({"error": "send JSON"}, 400)
        try:
            if path == "/api/login":
                try:
                    user, token = accounts.login(str(body.get("username", "")), str(body.get("password", "")))
                except accounts.AuthError as exc:
                    return self._json({"error": exc.message}, exc.status)
                state = accounts.load_state(user["id"])
                return self._json({"user": user, "empty": accounts.is_empty(state)},
                                  headers=self._cookie(token, accounts.SESSION_DAYS * 86400))
            if path == "/api/logout":
                return self._json({"ok": True}, headers=self._cookie("", 0))
            if path == "/api/progress/import":
                if user := self._need():
                    return self._json({"added": accounts.import_state(user["id"], body)})
                return None
        except ValueError as exc:
            return self._json({"error": str(exc)}, 400)
        except Exception as exc:  # noqa: BLE001
            sys.stderr.write(f"  accounts: {exc}\n")
            return self._json({"error": "database error"}, 500)
        return self._not_found()

    def do_PUT(self) -> None:  # noqa: N802
        path = unquote(urlparse(self.path).path)
        if path != "/api/progress":
            return self._not_found()
        user = self._need()
        if not user:
            return None
        body = self._body()
        if body is None:
            return self._json({"error": "send JSON"}, 400)
        try:
            accounts.apply_ops(user["id"], body)
            return self._json({"ok": True})
        except ValueError as exc:
            return self._json({"error": str(exc)}, 400)
        except Exception as exc:  # noqa: BLE001
            sys.stderr.write(f"  accounts: {exc}\n")
            return self._json({"error": "database error"}, 500)

    # -- routing
    def do_HEAD(self) -> None:  # noqa: N802
        self.do_GET()

    def do_GET(self) -> None:  # noqa: N802
        path = unquote(urlparse(self.path).path)

        if path == "/api/session.js":
            return self._session_js()
        if path == "/login":
            q = parse_qs(urlparse(self.path).query)
            return self._html(login_page(safe_next((q.get("next") or [""])[0])))
        if path in ("/parent", "/parent/"):
            if not path.endswith("/"):
                return self._redirect(f"{BASE_PATH}/parent/")
            return self._html(parent_page())
        if path.startswith("/api/") and path not in ("/api/weeks", "/api/study") and self._account_get(path):
            return
        if path == "/":
            return self._html(home_page("week"))
        if path == "/study":
            return self._redirect(f"{BASE_PATH}/study/")
        if path == "/study/":
            return self._html(home_page("study"))
        for track, api in (("week", "/api/weeks"), ("study", "/api/study")):
            if path == api:
                body = json.dumps(load_weeks(track), ensure_ascii=False, default=str).encode("utf-8")
                return self._send(200, body, "application/json; charset=utf-8", self.command == "HEAD")
        if path.startswith("/static/"):
            return self._file(STATIC_DIR, path[len("/static/"):])

        parts = [p for p in path.split("/") if p]
        track = next((k for k, t in TRACKS.items() if len(parts) >= 2 and parts[0] == t["prefix"].strip("/")), None)
        if track and ID_RE.match(parts[1]):
            t = TRACKS[track]
            week = find_week(parts[1], track)
            if week is None:
                return self._not_found()
            if len(parts) == 2:
                if not path.endswith("/"):  # keep relative links working
                    return self._redirect(f"{BASE_PATH}{t['prefix']}/{week['id']}/")
                return self._html(hub_page(week))
            if len(parts) == 3:
                page = next((p for p in week["pages"] if p["slug"] == parts[2]), None)
                if page is not None:
                    if page["type"] == "quiz":
                        user, _ = self._session()
                        return self._html(quiz_page(week, page, bool(user and user["role"] == "parent")))
                    if page["type"] == "exam":
                        return self._html(exam_page(week, page))
                    if page["type"] == "aqjm":
                        return self._html(aqjm_page(week, page))
                    if page.get("standalone"):
                        return self._standalone(week, page)
                    return self._file(t["dir"] / week["id"], page["file"])
                return self._unit_file(t, week, parts[2])
            return self._unit_file(t, week, "/".join(parts[2:]))
        return self._not_found()

    def log_message(self, fmt: str, *args: object) -> None:
        sys.stderr.write("  %s\n" % (fmt % args))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--host", default="127.0.0.1", help="use 0.0.0.0 to open it to other devices on your network")
    ap.add_argument("--port", type=int, default=12998)
    ap.add_argument("--base-path", default=os.environ.get("MATH_BASE_PATH", ""),
                    help="URL prefix when mounted under a path by a gateway, e.g. /math")
    args = ap.parse_args()
    set_base_path(args.base_path)
    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    for track, t in TRACKS.items():
        units = load_weeks(track)
        print(f"{t['name']} — {len(units)} unit(s) found" + ("" if track == "week" else "  (under /study/)"))
        for w in units:
            print(f"  • {w['label']}: {w['title']}")
    print("Accounts: " + ("on (Postgres, schema mathlab)" if accounts.enabled() else f"off — {accounts.why_disabled()}; progress stays in each browser"))
    print(f"\nOpen  http://{'localhost' if args.host in ('127.0.0.1', '0.0.0.0') else args.host}:{args.port}   (Ctrl+C to stop)")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nBye!")


if __name__ == "__main__":
    main()
