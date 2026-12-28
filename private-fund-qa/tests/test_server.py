"""The API against a scratch Postgres database (skipped without one; its name must contain "test", its tables are wiped):

    createdb simu_test
    SIMU_TEST_URL=postgresql://you@localhost/simu_test ../MathCompetition/.venv/bin/python -m unittest discover -s tests
"""
import json, os, pathlib, sys, threading, unittest, urllib.error, urllib.request
from http.server import ThreadingHTTPServer

URL = os.environ.get("SIMU_TEST_URL", "")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))


@unittest.skipUnless(URL, "SIMU_TEST_URL is not set")
class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        assert "test" in URL.rsplit("/", 1)[1], "refusing: the database name must contain 'test'"
        os.environ.update(DATABASE_URL=URL, SESSION_SECRET="unit-test", USERS_TABLE="lecture.app_user")
        import server
        cls.m = server
        hashed = server.accounts.PasswordHasher().hash("secret1")
        with server.accounts.connect() as c:
            c.execute("DROP SCHEMA IF EXISTS simu CASCADE; CREATE SCHEMA IF NOT EXISTS lecture; DROP TABLE IF EXISTS lecture.app_user CASCADE; "
                      "CREATE TABLE lecture.app_user (id bigserial PRIMARY KEY, username text UNIQUE, display_name text, password_hash text, role text)")
            for u, r in (("ann", "parent"), ("bob", "student")):
                c.execute("INSERT INTO lecture.app_user (username, display_name, password_hash, role) VALUES (%s,%s,%s,%s)", (u, u.title(), hashed, r))
            for _ in range(2):      # safe to repeat
                c.execute((server.HERE / "db" / "schema.sql").read_text(encoding="utf-8"))
        cls.http = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown(); cls.http.server_close()

    def setUp(self):
        with self.m.accounts.connect() as c:
            c.execute("DELETE FROM simu.progress")
        self.m.accounts.lockout.__init__()

    def call(self, method, path, body=None, cookie="", ctype="application/json"):
        req = urllib.request.Request(f"http://127.0.0.1:{self.http.server_port}/api/{path}", method=method,
                                     data=None if body is None else json.dumps(body).encode(), headers={"Cookie": cookie, "Content-Type": ctype})
        try:
            r = urllib.request.urlopen(req)
        except urllib.error.HTTPError as e:
            r = e
        with r:
            self.set_cookie = r.headers.get("Set-Cookie") or ""
            return r.status, json.loads(r.read())

    def sign_in(self, name):
        status, d = self.call("POST", "login", {"username": name, "password": "secret1"})
        self.assertEqual(status, 200)
        return d["user"]["id"], self.set_cookie.split(";")[0]

    def put(self, who, rows, **kw):
        return self.call("PUT", "state", {"uid": who[0], "rows": rows}, who[1], **kw)

    def test_sign_in(self):
        self.assertEqual(self.call("POST", "login", {"username": "ann", "password": "no"})[0], 401)
        self.assertEqual(self.call("GET", "state")[1]["user"], None)
        ann = self.sign_in(" ANN ")
        self.assertIn("Path=/simu/", self.set_cookie); self.assertIn("HttpOnly", self.set_cookie)
        self.assertEqual(self.call("GET", "state", cookie=ann[1])[1]["user"]["name"], "Ann")
        for _ in range(5):
            self.call("POST", "login", {"username": "bob", "password": "no"})
        self.assertEqual(self.call("POST", "login", {"username": "bob", "password": "secret1"})[0], 429)

    def test_newest_wins_and_people_are_separate(self):
        ann, bob = self.sign_in("ann"), self.sign_in("bob")
        self.put(ann, {"k/1-1": {"v": 2, "t": 200}})
        d = self.put(ann, {"k/1-1": {"v": 0, "t": 100}, "k/1-2": {"v": 1, "t": 100}})[1]
        self.assertEqual(d["rows"], {"k/1-1": {"v": 2, "t": 200}, "k/1-2": {"v": 1, "t": 100}})
        self.assertEqual(self.call("GET", "state", cookie=bob[1])[1]["rows"], {})

    def test_reset_removes_older_rows_even_if_they_arrive_later(self):
        ann = self.sign_in("ann")
        self.put(ann, {"k/1-1": {"v": 2, "t": 100}})
        self.put(ann, {"reset": {"v": 1, "t": 200}, "k/1-3": {"v": 1, "t": 200}})
        self.assertEqual(set(self.put(ann, {"k/1-2": {"v": 2, "t": 150}})[1]["rows"]), {"reset", "k/1-3"})

    def test_null_run_and_future_clock(self):
        ann = self.sign_in("ann")
        d = self.put(ann, {"run": {"v": None, "t": 10 ** 15}})[1]
        self.assertIsNone(d["rows"]["run"]["v"]); self.assertLessEqual(d["rows"]["run"]["t"], d["now"])

    def test_refusals(self):
        ann, bob = self.sign_in("ann"), self.sign_in("bob")
        self.assertEqual(self.call("PUT", "state", {"uid": ann[0], "rows": {}}, bob[1])[0], 409)
        self.assertEqual(self.call("PUT", "state", {"uid": ann[0], "rows": {}})[0], 401)
        self.assertEqual(self.put(ann, {}, ctype="text/plain")[0], 400)
        for bad in ({"x/1": {"v": 1, "t": 1}}, {"k/1-1": {"v": 1}}, {"k/1-1": {"v": 1, "t": "1"}}, {"k/1-1": 3}, {"run": {"v": "x" * 20000, "t": 1}}, []):
            self.assertEqual(self.put(ann, bad)[0], 400, bad)
        self.assertEqual(self.call("GET", "../../etc/passwd")[0], 404)


if __name__ == "__main__":
    unittest.main()
