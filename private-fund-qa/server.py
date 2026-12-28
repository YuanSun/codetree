#!/usr/bin/env python3
"""Sign-in and synced progress for /simu/ (the pages themselves are static files served by the gateway).

    python server.py --migrate     create/upgrade the table (once; safe to repeat)
    python server.py [--port N]    the API, on 127.0.0.1 only; hosting/run.sh starts it

People sign in with their Lecture Magique profile. Checking passwords and cookies is MathCompetition's accounts.py,
which already does exactly that, and so are the settings: MathCompetition/.env and its .venv. Progress goes into its
own schema, simu. Without those settings the site still works and progress stays in each browser.

    GET  /api/state    {enabled, user, now, rows: {item: {v, t}}}
    PUT  /api/state    {uid, rows}  -> the same answer, after saving
    POST /api/login    {username, password}
    POST /api/logout
"""
import argparse, json, pathlib, re, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "MathCompetition"))
import accounts  # noqa: E402

accounts.COOKIE = "simu_session"
COOKIE_PATH = "/simu/"
ITEM = re.compile(r"(run|reset|[kahs]/[A-Za-z0-9.-]{1,40})")
MAX_BODY, MAX_ROWS, MAX_ITEM = 1_000_000, 2000, 16_384


def now_ms():
    return int(time.time() * 1000)


def load_rows(conn, uid):
    return {i: {"v": v, "t": t} for i, v, t in conn.execute("SELECT item, data, t FROM simu.progress WHERE user_id = %s", (uid,))}


def check_rows(rows):
    """Validate before anything is written. A device clock that runs ahead is held to the server's time."""
    if not isinstance(rows, dict) or len(rows) > MAX_ROWS:
        raise ValueError("bad rows")
    out, now = [], now_ms()
    for item, r in rows.items():
        if not ITEM.fullmatch(item) or not isinstance(r, dict) or "v" not in r or type(r.get("t")) is not int or r["t"] < 0:
            raise ValueError(f"bad row {item[:60]}")
        if len(json.dumps(r["v"])) > MAX_ITEM:
            raise ValueError(f"row too large: {item}")
        out.append((item, r["v"], min(r["t"], now)))
    return sorted(out, key=lambda r: (r[0] != "reset", r[0]))      # reset first; a fixed order also avoids deadlocks


def save_rows(conn, uid, rows):
    """The newest change of each item wins; "reset" removes everything older than itself, whichever device it came from."""
    with conn.transaction():
        conn.execute("SELECT pg_advisory_xact_lock(hashtext('simu.progress'), %s)", (uid,))
        for item, v, t in rows:
            conn.execute("INSERT INTO simu.progress AS p (user_id, item, data, t) VALUES (%s, %s, %s, %s) ON CONFLICT (user_id, item) "
                         "DO UPDATE SET data = EXCLUDED.data, t = EXCLUDED.t, updated_at = now() WHERE EXCLUDED.t > p.t",
                         (uid, item, accounts.Jsonb(v), t))
        conn.execute("DELETE FROM simu.progress p USING simu.progress r WHERE p.user_id = %s AND r.user_id = p.user_id "
                     "AND r.item = 'reset' AND p.t < r.t", (uid,))


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):       # the gateway log is for problems
        pass

    def reply(self, status, obj, cookie=None):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if cookie is not None:
            token, age = cookie
            self.send_header("Set-Cookie", f"{accounts.COOKIE}={token}; Path={COOKIE_PATH}; Max-Age={age}; HttpOnly; SameSite=Lax")
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        """JSON only: another site's form cannot send that type, which (with SameSite=Lax) stops cross-site requests."""
        if not (self.headers.get("Content-Type") or "").lower().startswith("application/json"):
            raise ValueError("send JSON")
        n = int(self.headers.get("Content-Length") or 0)
        if not 0 < n <= MAX_BODY:
            raise ValueError("bad length")
        data = json.loads(self.rfile.read(n))
        if not isinstance(data, dict):
            raise ValueError("send an object")
        return data

    def state(self, data=None):
        user = accounts.user_from_cookie(self.headers.get("Cookie"))
        out = {"enabled": True, "user": user and {"id": user["id"], "name": user["name"]}, "now": now_ms()}
        if not user:
            return self.reply(200 if data is None else 401, out)
        if data is not None and data.get("uid") != user["id"]:      # another tab signed in as someone else meanwhile
            return self.reply(409, out)
        rows = check_rows(data.get("rows")) if data else []
        with accounts.connect() as conn:
            if rows:
                save_rows(conn, user["id"], rows)
            out["rows"] = load_rows(conn, user["id"])
        self.reply(200, out)

    def login(self, data):
        try:
            user, token = accounts.login(str(data.get("username", "")), str(data.get("password", "")))
        except accounts.AuthError as e:
            return self.reply(e.status, {"error": "locked" if e.status == 429 else "wrong"})
        self.reply(200, {"user": {"id": user["id"], "name": user["name"]}}, (token, accounts.SESSION_DAYS * 86400))

    def route(self):
        call = (self.command, self.path.split("?")[0])
        if call not in {("GET", "/api/state"), ("PUT", "/api/state"), ("POST", "/api/login"), ("POST", "/api/logout")}:
            return self.reply(404, {"error": "not found"})
        if not accounts.enabled():
            return self.reply(200, {"enabled": False})
        try:
            data = None if self.command == "GET" else self.body()
            if call[1] == "/api/state":
                self.state(data)
            elif call[1] == "/api/login":
                self.login(data)
            else:
                self.reply(200, {"ok": True}, ("", 0))
        except ValueError as e:
            self.close_connection = True
            self.reply(400, {"error": str(e)})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:  # noqa: BLE001 - database down, table missing...: the page keeps the changes and retries
            sys.stderr.write(f"simu: {type(e).__name__}: {e}\n")
            self.reply(503, {"error": "database"})

    do_GET = do_PUT = do_POST = route


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--port", type=int, default=12996)
    ap.add_argument("--migrate", action="store_true")
    a = ap.parse_args()
    if a.migrate:
        if not accounts.enabled():
            sys.exit(f"Profiles are not set up in MathCompetition yet: {accounts.why_disabled()}. See MathCompetition/README.md.")
        with accounts.connect(accounts.admin_url()) as conn:
            conn.execute((HERE / "db" / "schema.sql").read_text(encoding="utf-8"))
        with accounts.connect() as conn:       # as the app role: proves the grants work
            conn.execute("SELECT count(*) FROM simu.progress")
        names = ", ".join(u[0] for u in accounts.list_users())
        return print(f"simu.progress is ready. Profiles that can sign in: {names or 'none yet'}")
    print("simu: " + ("sync on" if accounts.enabled() else f"sync off ({accounts.why_disabled()}); progress stays in each browser"), flush=True)
    ThreadingHTTPServer(("127.0.0.1", a.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
