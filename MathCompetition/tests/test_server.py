"""Server + content tests. Run:  python3 -m unittest discover -s tests   (from MathCompetition/)"""

import functools
import json
import re
import sys
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import server  # noqa: E402


def at(year, month, day):
    """Run a test with the server's clock pinned to noon UTC on that day (reveal dates are time-dependent)."""
    def deco(fn):
        @functools.wraps(fn)
        def inner(self, *a, **k):
            real = server.datetime

            class Fake(real):
                @classmethod
                def now(cls, tz=None):
                    t = real(year, month, day, 12, 0, tzinfo=server.timezone.utc)
                    return t.astimezone(tz) if tz else t.replace(tzinfo=None)
            server.datetime = Fake
            try:
                return fn(self, *a, **k)
            finally:
                server.datetime = real
        return inner
    return deco
import weekctl  # noqa: E402


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.base = f"http://127.0.0.1:{cls.httpd.server_address[1]}"
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()

    def get(self, path):
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k):
                return None

        opener = urllib.request.build_opener(NoRedirect)
        try:
            with opener.open(self.base + path) as r:
                return r.status, r.read().decode("utf-8", "replace"), r.headers
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode("utf-8", "replace"), e.headers

    def test_week11_loads_the_shared_3d_viewer(self):
        for path in ("/week/week11/lesson", "/week/week11/practice"):
            with self.subTest(path=path):
                status, body, _ = self.get(path)
                self.assertEqual(status, 200)
                self.assertLess(body.index("/static/js/view3d.js"), body.index("figures.js"))
        status, body, _ = self.get("/static/js/view3d.js")
        self.assertEqual(status, 200)
        self.assertIn("MC.view3d", body)
        # only files under /static/js/ may be named as a shared script
        self.assertIn('src="/static/js/view3d.js"', server.script_tag(server.TRACKS["week"], {"id": "week11"}, "/static/js/view3d.js"))
        self.assertIn("/week/week11/..", server.script_tag(server.TRACKS["week"], {"id": "week11"}, "../../etc/x"))

    def test_home_lists_weeks(self):
        status, body, _ = self.get("/")
        self.assertEqual(status, 200)
        self.assertIn("Rates, Ratio, Percent &amp; Mean", body)

    def test_week_pages(self):
        for path in ("/week/week08/", "/week/week08/lesson", "/week/week08/practice", "/week/week08/homework"):
            with self.subTest(path=path):
                self.assertEqual(self.get(path)[0], 200)

    def test_standalone_page_gets_back_links(self):
        status, body, _ = self.get("/week/week07/detective")
        self.assertEqual(status, 200)
        self.assertIn("<title>Math Detective", body)
        self.assertIn('class="mc-back"', body)
        self.assertIn('href="/week/week07/"', body)
        self.assertEqual(body.count("</body>"), 1)
        # regular html pages are untouched
        self.assertNotIn("mc-back", self.get("/week/week08/lesson")[1])

    def test_study_track_is_separate_from_the_contest_lab(self):
        status, home, _ = self.get("/")
        self.assertEqual(status, 200)
        self.assertNotIn("/study/sem0", home)           # study units never show up in the contest list
        self.assertIn('href="/study/"', home)           # ...but the switcher links to them
        status, study, _ = self.get("/study/")
        self.assertEqual(status, 200)
        self.assertIn('data-track="study"', study)
        for unit in ("sem10", "sem09", "sem08", "sem07", "sem0506", "sem06", "sem05"):
            self.assertIn(f'href="/study/{unit}/"', study)
        self.assertNotIn("/week/week0", study)
        self.assertEqual([w["id"] for w in json.loads(self.get("/api/study")[1])], ["sem10", "sem09", "sem08", "sem07", "sem0506", "sem06", "sem05"])

    def test_study_pages(self):
        for path in ("/study/sem05/", "/study/sem05/lesson", "/study/sem05/practice", "/study/sem06/lesson", "/study/sem06/practice",
                     "/study/sem0506/", "/study/sem0506/parcours", "/study/sem05/lesson.js"):
            with self.subTest(path=path):
                self.assertEqual(self.get(path)[0], 200)
        status, body, _ = self.get("/study/sem05/practice")
        self.assertIn('data-track="study"', body)
        self.assertIn('data-week="sem05"', body)
        _, page, _ = self.get("/study/sem0506/parcours")
        self.assertIn('href="/study/"', page)
        self.assertIn('href="/study/sem0506/"', page)
        self.assertIn("Parcours d'étude", page)
        self.assertEqual(self.get("/study/sem99/")[0], 404)

    def test_sem07_sem08_units(self):
        for unit, tasks, nq in (("sem07", 12, 28), ("sem08", 11, 43), ("sem09", 11, 25), ("sem10", 14, 47)):
            for path in (f"/study/{unit}/", f"/study/{unit}/lesson", f"/study/{unit}/practice", f"/study/{unit}/lesson.js"):
                with self.subTest(path=path):
                    self.assertEqual(self.get(path)[0], 200)
            _, lesson, _ = self.get(f"/study/{unit}/lesson")
            self.assertIn('data-track="study"', lesson)
            self.assertIn(f'data-week="{unit}"', lesson)
            self.assertEqual(lesson.count('id="'), len(set(re.findall(r'id="([^"]+)"', lesson))))      # no duplicate mount ids
            meta = json.loads((ROOT / "study" / unit / "week.json").read_text(encoding="utf-8"))
            self.assertEqual(meta["pages"][0]["tasks"], tasks)
            js = (ROOT / "study" / unit / "lesson.js").read_text(encoding="utf-8")
            self.assertEqual(len(set(re.findall(rf"'(s{int(unit[3:])}\.[a-z0-9]+)'", js))), tasks)           # one task id per guided block / game
            data = json.loads((ROOT / "study" / unit / "exercises.json").read_text(encoding="utf-8"))
            self.assertEqual(len(data["questions"]), nq)
        key9 = {q["id"]: q["choices"][q["answer"]] for q in json.loads((ROOT / "study" / "sem09" / "exercises.json").read_text(encoding="utf-8"))["questions"]}
        self.assertEqual([key9[k] for k in ("s9_1a", "s9_1b", "s9_1c", "s9_2a", "s9_2b", "s9_2c")], ["5", "−33", "−12", "−10", "28", "7"])
        self.assertEqual([key9[k] for k in ("s9_e1a", "s9_e2c", "s9_rev")], ["12", "53", "83"])
        key10 = {q["id"]: q["choices"][q["answer"]] for q in json.loads((ROOT / "study" / "sem10" / "exercises.json").read_text(encoding="utf-8"))["questions"]}
        self.assertEqual([key10[k][:4] for k in ("s10_f01", "s10_f02", "s10_f03", "s10_f04")], ["65° ", "65° ", "120°", "120°"])
        key7 = {q["id"]: q["choices"][q["answer"]] for q in json.loads((ROOT / "study" / "sem07" / "exercises.json").read_text(encoding="utf-8"))["questions"]}
        self.assertEqual([key7[f"s7_{i:02d}"] for i in range(1, 9)], ["60", "112", "210", "4", "24", "6", "210", "14"])     # PPCM / PGCD sheet items
        self.assertEqual([key7[f"s7_{i:02d}"] for i in range(10, 17)], ["10", "72", "48.5", "65 and 66", "52", "4.1 °C", "5 720"])   # means
        key8 = {q["id"]: q["choices"][q["answer"]] for q in json.loads((ROOT / "study" / "sem08" / "exercises.json").read_text(encoding="utf-8"))["questions"]}
        self.assertEqual([key8[f"s8_{i:02d}"] for i in range(1, 9)], ["−3", "−2", "2", "−24", "−6", "−5", "−252", "91"])
        self.assertEqual([key8[f"s8_{i:02d}"] for i in range(9, 15)], ["−32", "−32", "33", "−12", "19", "0"])                  # Exercice 2
        self.assertEqual([key8[f"s8_{i:02d}"] for i in range(15, 21)], ["=", "<", ">", ">", "26", "40"])                       # comparisons + timeline

    def test_study_redirects(self):
        status, _, headers = self.get("/study")
        self.assertEqual((status, headers["Location"]), (301, "/study/"))
        status, _, headers = self.get("/study/sem05")
        self.assertEqual((status, headers["Location"]), (301, "/study/sem05/"))

    def test_exam_page_type_and_new_units(self):
        status, body, _ = self.get("/week/cjmc2021-exam2/exam")
        self.assertEqual(status, 200)
        self.assertIn('data-page="exam"', body)
        self.assertIn('id="exam-data"', body)
        self.assertIn('src="/static/js/exam.js"', body)
        self.assertIn('"minutes": 90', body)
        self.assertEqual(body.count("<script"), body.count("</script>"))   # the embedded JSON cannot close its own <script>
        for path in ("/week/cjmc2021-exam2/practice", "/week/cjmc2021-exam2/figures.js", "/static/js/exam.js", "/week/week09/", "/week/week09/lesson", "/week/week09/homework", "/week/week09/figures.js"):
            with self.subTest(path=path):
                self.assertEqual(self.get(path)[0], 200)
        _, home, _ = self.get("/")
        order = [home.index(f'/week/{i}/"') for i in ("week15", "gauss2025-g7", "amc8-2025", "amc8-2022", "week14", "cjmc2026", "week13", "week12", "week11", "week10", "cjmc2024", "week09", "cjmc2021-exam2", "week08", "week07")]
        self.assertEqual(order, sorted(order))                         # newest first; past exams sit between weeks
        self.assertIn("Exam 2", home)
        self.assertIn("Exam 3", home)

    def test_week11_homework_keys(self):
        status, body, _ = self.get("/week/week11/homework")
        self.assertEqual(status, 200)
        data = json.loads((ROOT / "weeks" / "week11" / "homework.json").read_text(encoding="utf-8"))
        qs = {q["id"]: q for q in data["questions"]}
        self.assertEqual(len(qs), 6)
        want = {"hw2": "8 cm³", "hw3": "3", "hw4": "54 cm²", "hw5": "198", "hw6": "90"}      # computed independently
        for qid, text in want.items():
            self.assertEqual(qs[qid]["choices"][qs[qid]["answer"]], text, qid)
        self.assertEqual(qs["hw1"]["choices"][qs["hw1"]["answer"]].replace("**", ""), "Front 2, 3, 2 · Right 2, 2, 3 · 12 cubes")
        # the numbers behind hw5 / hw6 (brute force)
        import itertools
        sols = {(l, w, h) for l, w, h in itertools.combinations(range(1, 10), 3)
                if all(10 <= x <= 99 for x in (l * w, l * h, w * h))
                and sorted(int(c) for c in f"{l}{w}{h}{l * w}{l * h}{w * h}") == list(range(1, 10))}
        self.assertEqual(sols, {(3, 6, 9)})
        self.assertEqual(sum(n for n in range(1, 500) if (384 * n) % (128 + 32 * n) == 0), 90)

    def post(self, path, obj):
        req = urllib.request.Request(self.base + path, json.dumps(obj).encode(), {"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def test_week12_homework_answers_are_held_back_until_sunday(self):
        key = json.loads((server.WEEKS_DIR / "week12" / "homework.json").read_text(encoding="utf-8"))
        self.assertNotIn("reveal", key)            # comes from week.json "released" (default rule)
        wk = {"released": "2026-12-06"}              # a Sunday -> the NEXT Sunday
        hw = {"slug": "homework"}
        self.assertTrue(server.default_reveal(wk, hw, {})["reveal"].startswith("2026-12-13T00:00:00"))
        self.assertTrue(server.default_reveal({"released": "2026-12-09"}, hw, {})["reveal"].startswith("2026-12-13"))   # Wed
        self.assertTrue(server.default_reveal({"released": "2026-12-12"}, hw, {})["reveal"].startswith("2026-12-13"))   # Sat
        self.assertNotIn("reveal", server.default_reveal(wk, {"slug": "practice"}, {}))
        self.assertNotIn("reveal", server.default_reveal({}, hw, {}))
        self.assertFalse(server.is_held_back(server.default_reveal(wk, hw, {"reveal": False})))
        key = server.default_reveal(wk, hw, key)
        self.assertTrue(server.is_held_back({"reveal": "2999-01-01T00:00:00Z"}))
        self.assertFalse(server.is_held_back({"reveal": "2000-01-01T00:00:00Z"}))
        self.assertFalse(server.is_held_back({}))
        real = server.datetime
        class Early(real):
            @classmethod
            def now(cls, tz=None): return real(2026, 12, 12, 23, 59, tzinfo=server.timezone.utc).astimezone(tz) if tz else real(2026, 12, 12)
        class Late(Early):
            @classmethod
            def now(cls, tz=None): return real(2026, 12, 13, 5, 1, tzinfo=server.timezone.utc)   # 00:01 in Montreal
        try:
            server.datetime = Early; self.assertTrue(server.is_held_back(key))
            server.datetime = Late; self.assertFalse(server.is_held_back(key))
        finally:
            server.datetime = real
        if not server.is_held_back(key):
            self.skipTest("the reveal date has passed")
        status, body, _ = self.get("/week/week12/homework")
        self.assertEqual(status, 200)
        data = json.loads(body.split('id="quiz-data" type="application/json">')[1].split("</script>")[0].replace("<\\/", "</"))
        self.assertEqual(data["locked"]["label"], "Sunday 13 December")
        self.assertEqual(len(data["questions"]), 9)
        for q in data["questions"]:
            for k in server.HELD_BACK:
                self.assertNotIn(k, q)
        self.assertEqual(self.get("/week/week12/homework.json")[0], 404)
        self.assertEqual(self.get("/week/week12/./homework.json")[0], 404)
        # the server marks the submitted sheet: right or wrong, never the key and never a hint
        hw1 = key["questions"][0]
        wrong = next(i for i in range(5) if i != hw1["answer"])
        grade = lambda pick: self.post("/api/homework/grade", {"week": "week12", "page": "homework", "answers": {"hw1": {"pick": pick}}})  # noqa: E731
        st, res = grade(hw1["answer"])
        self.assertEqual((st, res["results"]["hw1"]), (200, {"ok": True}))
        st, res = grade(wrong)
        self.assertFalse(res["results"]["hw1"]["ok"])
        self.assertEqual(res["results"]["hw1"], {"ok": False})
        self.assertEqual(res["score"], 0)
        self.assertEqual(self.post("/api/check", {"week": "week12", "page": "homework", "q": "hw1", "pick": wrong})[0], 403)
        # practice is not held back
        self.assertIn('"answer"', self.get("/week/week12/practice")[1])

    @at(2026, 12, 12)
    def test_week13_typed_answers_are_held_back_and_marked_by_the_server(self):
        wk = server.find_week("week13", "week")
        self.assertTrue(wk and wk["released"] == "2026-12-08")
        status, body, _ = self.get("/week/week13/homework")
        self.assertEqual(status, 200)
        # the key is not in the page while held back (answers, tolerances, traps, solutions)
        for secret in ("1,048,576", "17 minutes 3 seconds", "How to crack", "Square n has 2<sup>n − 1</sup> grains (square 1"):
            self.assertNotIn(secret, body)
        self.assertEqual(self.get("/week/week13/homework.json")[0], 404)
        server_data = json.loads((server.WEEKS_DIR / "week13" / "homework.json").read_text(encoding="utf-8"))
        q = next(x for x in server_data["questions"] if x["id"] == "hw2")
        red = server.redact(server.default_reveal(wk, {"slug": "homework"}, server_data))["questions"][1]
        self.assertTrue(all("answer" not in i and "trap" not in i for pt in red["parts"] for i in pt["inputs"]))
        def grade(**answers):
            st, res = self.post("/api/homework/grade", {"week": "week13", "page": "homework", "answers": answers})
            self.assertEqual(st, 200)
            return res["results"], res
        good = {"a1": "511", "b1": "4,095", "c1": "17", "c2": "3", "d1": "32", "d2": "1"}
        res, _ = grade(hw2={"values": good})
        self.assertTrue(res["hw2"]["ok"])
        res, _ = grade(hw2={"values": {**good, "a1": "512", "c2": ""}})
        self.assertFalse(res["hw2"]["ok"])
        self.assertEqual({k for k, v in res["hw2"]["parts"].items() if not v["ok"]}, {"a1", "c2"})
        self.assertNotIn("trap", json.dumps(res))                              # a hint would spell out the working: only after the reveal
        # numbers read like the page does: fractions, decimals, thousands, a written note needs a few words
        res, _ = grade(hw5={"values": {"a1": "1/128", "b1": "0,9921875", "c1": "10"}})
        self.assertTrue(res["hw5"]["ok"])
        res, _ = grade(hw1={"values": {"a1": "16", "a2": "512", "b1": "255", "c1": "1023", "d1": "Square 64 alone", "d2": "1", "e1": "short", "f1": "21"}})
        self.assertEqual({k for k, v in res["hw1"]["parts"].items() if not v["ok"]}, {"e1"})
        # plain multiple choice, a blank, and the whole sheet at once: one mark per question, never the key itself
        res, whole = grade(hw3={"pick": 1}, hw4={"pick": 0}, hw8={})
        self.assertTrue(res["hw3"]["ok"])
        self.assertFalse(res["hw8"]["ok"])
        self.assertEqual(whole["total"], len(server_data["questions"]))
        self.assertEqual(whole["score"], sum(r["ok"] for r in res.values()))
        self.assertNotIn("answer", json.dumps(res))
        self.assertEqual(self.post("/api/homework/grade", {"week": "week13", "page": "nope", "answers": {}})[0], 404)
        # while the answers are held back there is no per-question check to try until it turns green
        if server.is_held_back(server.default_reveal(wk, {"slug": "homework"}, server_data)):
            self.assertEqual(self.post("/api/check", {"week": "week13", "page": "homework", "q": "hw3", "pick": 1})[0], 403)

    @at(2026, 12, 16)
    def test_week14_homework_is_held_back_until_sunday_20_december_and_marked_on_submit(self):
        wk = server.find_week("week14", "week")
        self.assertTrue(wk and wk["released"] == "2026-12-15")
        status, body, _ = self.get("/week/week14/homework")
        self.assertEqual(status, 200)
        data = json.loads(body.split('id="quiz-data" type="application/json">')[1].split("</script>")[0].replace("<\\/", "</"))
        self.assertEqual(data["locked"]["label"], "Sunday 20 December")
        self.assertEqual(len(data["questions"]), 10)
        blob = json.dumps(data)
        for secret in ('"answer"', '"trap"', '"solution"', "1830", "338", "How to crack"):
            self.assertNotIn(secret, blob)
        self.assertEqual(self.get("/week/week14/homework.json")[0], 404)
        key = json.loads((server.WEEKS_DIR / "week14" / "homework.json").read_text(encoding="utf-8"))
        qs = {q["id"]: q for q in key["questions"]}
        right = {"hw1": {"values": {"a1": "76", "b1": "23", "c1": "151", "d1": "91"}}, "hw5": {"pick": qs["hw5"]["answer"]}}
        wrong = {"hw1": {"values": {"a1": "75", "b1": "23", "c1": "151", "d1": "91"}}, "hw5": {"pick": (qs["hw5"]["answer"] + 1) % 5}}
        st, res = self.post("/api/homework/grade", {"week": "week14", "page": "homework", "answers": right})
        self.assertEqual((st, res["results"]["hw1"]["ok"], res["results"]["hw5"]["ok"]), (200, True, True))
        st, res = self.post("/api/homework/grade", {"week": "week14", "page": "homework", "answers": wrong})
        self.assertEqual({k: v["ok"] for k, v in res["results"]["hw1"]["parts"].items()}, {"a1": False, "b1": True, "c1": True, "d1": True})
        self.assertNotIn("trap", json.dumps(res))
        self.assertEqual(self.post("/api/check", {"week": "week14", "page": "homework", "q": "hw5", "pick": 0})[0], 403)
        # after Sunday 20 December 00:00 (Montreal) the answers are in the page
        real = server.datetime

        class Late(real):
            @classmethod
            def now(cls, tz=None):
                return real(2026, 12, 20, 5, 1, tzinfo=server.timezone.utc)
        server.datetime = Late
        try:
            self.assertIn('"answer"', self.get("/week/week14/homework")[1])
        finally:
            server.datetime = real

    @at(2026, 12, 23)
    def test_week15_homework_is_held_back_until_sunday_27_december(self):
        _, body, _ = self.get("/week/week15/homework")
        data = json.loads(body.split('id="quiz-data" type="application/json">')[1].split("</script>")[0].replace("<\\/", "</"))
        self.assertEqual(data["locked"]["label"], "Sunday 27 December")
        for secret in ('"answer"', '"traps"', '"solution"'):
            self.assertNotIn(secret, json.dumps(data))

    def test_aqjm_every_problem_has_an_english_version(self):
        data = json.loads((ROOT / "weeks" / "aqjm" / "samples.json").read_text(encoding="utf8"))
        lex = data["en"]["lex"]
        for s in data["samples"]:
            for p in s["problems"]:
                tag = (s["id"], p["n"])
                en = p["en"]
                self.assertTrue(en["title"].strip(), tag)
                for i, b in enumerate(p["blocks"]):
                    if "p" in b or "img" in b:
                        self.assertTrue(en["blocks"].get(str(i), "").strip(), (tag, i))
                    else:
                        self.assertNotIn(str(i), en["blocks"], (tag, i))
                for f in p["fields"]:
                    for k in ("label", "before", "after", "hint"):
                        if f.get(k):
                            self.assertIn(f[k], lex, (tag, k))

    def test_aqjm_password_has_two_solutions(self):
        """2021-2022 no. 9: a chain of keys that do not touch also works read backwards."""
        ask = lambda **a: self.post("/api/aqjm/grade", {"week": "aqjm", "page": "samples", "sample": "y2021", "category": "P3", "answers": {"9": a}})[1]["results"][8]["ok"]  # noqa: E731
        self.assertTrue(ask(n="2", s1="amuser", s2="résuma"))
        self.assertFalse(ask(n="1", s1="amuser"))

    def test_aqjm_explanation_pages(self):
        """A paper's explanation page is served, has every problem, and the paper itself links to it only from aqjm.js."""
        data = json.loads((ROOT / "weeks" / "aqjm" / "samples.json").read_text(encoding="utf8"))
        linked = [s for s in data["samples"] if s.get("explain")]
        self.assertEqual(len(linked), len(data["samples"]))
        for s in linked:
            status, body, _ = self.get(f"/week/aqjm/{s['explain']}")
            self.assertEqual(status, 200)
            self.assertEqual(len(re.findall(r"^\{t:", body, re.M)), len(s["problems"]))
            self.assertIn(f'href="samples#{s["id"]}.', body)
        self.assertNotIn('href="explain', self.get("/week/aqjm/samples")[1])

    def test_aqjm_papers_keep_the_answers_until_submitted(self):
        data = json.loads((server.WEEKS_DIR / "aqjm" / "samples.json").read_text(encoding="utf-8"))
        keys = json.loads((server.WEEKS_DIR / "aqjm" / "answers.json").read_text(encoding="utf-8"))
        self.assertEqual(sum(len(s["problems"]) for s in data["samples"]), 90)
        status, body, _ = self.get("/week/aqjm/samples")
        self.assertEqual(status, 200)
        self.assertIn("static/js/aqjm.js", body)
        self.assertNotIn('"solution"', body)             # no key, no worked solutions in the page
        self.assertNotIn("AMUSER", body)
        self.assertEqual(self.get("/week/aqjm/answers.json")[0], 404)
        self.assertEqual(self.get("/week/aqjm/./answers.json")[0], 404)
        self.assertEqual(self.get("/week/aqjm/img/y2022-q1.png")[0], 200)
        # build the answers a perfect child would give straight from the key
        def perfect(sid):
            out = {}
            for p in next(s for s in data["samples"] if s["id"] == sid)["problems"]:
                k = keys[sid][str(p["n"])]["key"]
                if k["t"] == "exact":
                    out[str(p["n"])] = {f: v[0] for f, v in k["f"].items()}
                elif k["t"] == "solutions":
                    v = k["valid"]
                    out[str(p["n"])] = {"n": str(k["n"]), "s1": v[0], "s2": v[1] if k["n"] > 1 else ""}
                else:
                    out[str(p["n"])] = {f: v for g, valid in zip(k["groups"], k["valid"]) for f, v in zip(g, valid)}
            return out
        for s in data["samples"]:
            for cat in data["categories"]:
                st, res = self.post("/api/aqjm/grade", {"week": "aqjm", "page": "samples", "sample": s["id"], "category": cat["id"], "answers": perfect(s["id"])})
                self.assertEqual(st, 200)
                self.assertEqual((res["score"], res["total"]), (cat["upto"], cat["upto"]), (s["id"], cat["id"]))
        # wrong, blank, and the contest's own rules for several solutions
        st, res = self.post("/api/aqjm/grade", {"week": "aqjm", "page": "samples", "sample": "y2018", "category": "P3", "answers": {}})
        self.assertEqual((res["score"], res["total"]), (0, 18))
        self.assertTrue(all(r["solution"] and r["show"] and not r["answered"] for r in res["results"]))
        ans = {"9": {"n": "2", "s1": "5", "s2": "5"}, "10": {"n": "4", "s1": "29", "s2": "47"}, "11": {"n": "2", "s1": "78", "s2": "98"}}
        res = self.post("/api/aqjm/grade", {"week": "aqjm", "page": "samples", "sample": "y2018", "category": "P3", "answers": ans})[1]
        self.assertEqual({r["n"]: r["ok"] for r in res["results"] if 9 <= r["n"] <= 11}, {9: False, 10: True, 11: False})   # same solution twice / wrong count
        # typed text is forgiving about case, accents and spaces
        res = self.post("/api/aqjm/grade", {"week": "aqjm", "page": "samples", "sample": "y2018", "category": "P3", "answers": {"8": {"a": "chloé alexe  dan Billy"}, "5": {"a": " 30 "}}})[1]
        self.assertEqual({r["n"]: r["ok"] for r in res["results"] if r["n"] in (5, 8)}, {5: True, 8: True})
        self.assertEqual(self.post("/api/aqjm/grade", {"week": "aqjm", "page": "samples", "sample": "nope", "category": "P3", "answers": {}})[0], 404)
        self.assertEqual(self.post("/api/aqjm/grade", {"week": "aqjm", "page": "nope", "sample": "y2018", "category": "P3", "answers": {}})[0], 404)

    def test_week12_pages_and_keys(self):
        for path in ("/week/week12/", "/week/week12/lesson", "/week/week12/practice", "/week/week12/homework", "/week/week12/figures.js", "/week/week12/labs.js", "/week/week12/lesson.js"):
            with self.subTest(path=path):
                self.assertEqual(self.get(path)[0], 200)
        hw = json.loads((ROOT / "weeks" / "week12" / "homework.json").read_text(encoding="utf-8"))
        pr = json.loads((ROOT / "weeks" / "week12" / "practice.json").read_text(encoding="utf-8"))
        self.assertEqual((len(hw["questions"]), hw["goal"]), (9, 6))          # "work out at least 6"
        key = {q["id"]: q["choices"][q["answer"]] for q in hw["questions"] + pr["questions"]}
        import itertools
        faces = ["a+", "a-", "b+", "b-", "t+", "t-"]
        # hw1: valid paintings (3 red, no corner with 3 red) always give the same count of cubes with both colours
        n, counts = 4, set()
        for red in itertools.combinations(faces, 3):
            both, ok = 0, True
            for a, b, z in itertools.product(range(n), repeat=3):
                outer = [f for f, hit in (("a+", a == n - 1), ("a-", a == 0), ("b+", b == n - 1), ("b-", b == 0), ("t+", z == n - 1), ("t-", z == 0)) if hit]
                cols = {"r" if f in red else "b" for f in outer}
                ok &= not (len(outer) == 3 and cols == {"r"}); both += cols == {"r", "b"}
            if ok:
                counts.add(both)
        self.assertEqual(counts, {24}); self.assertEqual(key["hw1"], "24")
        self.assertEqual(key["hw2"], str(5 + 3 - 1))
        corners = [(x, y, z) for x in ("a+", "a-") for y in ("b+", "b-") for z in ("t+", "t-")]
        self.assertEqual(max(k for k in range(7) for S in itertools.combinations(faces, k) if not any(all(f in S for f in c) for c in corners)), int(key["hw3"]))
        self.assertEqual(int(key["hw4"]), bin(100).count("1"))
        a_ = [a for a in range(1, 50) if a + 2 * a + 4 * a == 21]; b_ = [b for b in range(1, 50) if 3 * b + 6 == 21]
        self.assertEqual(int(key["hw5"]), a_[0] + b_[0])
        self.assertEqual(int(key["hw6"]), [m for m in range(20) if 4 * 4 ** m == 128 * 2 ** m][0])
        self.assertEqual(int(key["hw7"]), min(14, 9)); self.assertEqual(25 ** 7 * 8 ** 3 % 10 ** 9, 0); self.assertNotEqual((25 ** 7 * 8 ** 3) % 10 ** 10, 0)
        def smallest_prime(m): return next(p for p in range(2, m + 1) if m % p == 0)
        cand = [m for m in range(2, 4000) if smallest_prime(m) != m and smallest_prime(m) >= 50 and int(m ** 0.5) ** 2 != m]
        self.assertEqual(int(key["hw8"]), cand[0])
        self.assertEqual(int(key["hw9"]), len([m for m in range(1001, 2000) if m % 15 == 0 and m % 20 == 0 and m % 25 == 0]))
        # practice
        def ways(k): return 1 if k == 0 else sum(ways(k - s) for s in (1, 2, 3) if s <= k)
        self.assertEqual(int(key["p1"]), ways(6))
        self.assertEqual(key["p2"], "800 m")
        self.assertEqual(int(key["p3"]), 24 * 2 // 3)                          # 24 glasses, 1.5 per guest
        self.assertEqual(int(key["p4"]), next(k for k in range(1, 20) if 2 * (2 / 3) ** (k - 1) < 0.5))
        self.assertTrue(all(14 * c % 7 == 0 for c in range(1, 30)) and any(14 % m for m in (3, 4, 6, 11)))   # candies: always 14c
        self.assertEqual(key["p5"], "It is a multiple of 7")

    def test_week11_pages_and_key(self):
        for path in ("/week/week11/", "/week/week11/lesson", "/week/week11/practice", "/week/week11/figures.js", "/week/week11/lesson.js"):
            with self.subTest(path=path):
                self.assertEqual(self.get(path)[0], 200)
        data = json.loads((ROOT / "weeks" / "week11" / "practice.json").read_text(encoding="utf-8"))
        qs = data["questions"]
        self.assertEqual(len(qs), 18)                                   # every slide problem (T1 and Your-turn-2 are split into count + views)
        picked = {q["id"]: q["choices"][q["answer"]] for q in qs}
        for qid, want in {"v01": "11", "v03": "18", "v04": "14", "v05": "10", "v07": "20", "v10": "24", "s01": "94 cm²", "s02": "20 cm²", "s03": "150 cm²",
                          "s04": "56 cm²", "s05": "16 cm²", "s06": "45 cm³", "s07": "30", "s08": "1.5 cm"}.items():
            self.assertEqual(picked[qid], want, qid)
        self.assertEqual([q["answer"] for q in qs if q["id"] in ("v08", "v09")], [1, 2])   # B and C (contest keys)
        _, lesson, _ = self.get("/week/week11/lesson")
        self.assertEqual(lesson.count('id="'), len(set(re.findall(r'id="([^"]+)"', lesson))))
        for mount in ("plan-steps", "layers-steps", "ceil-steps", "viewer-steps", "cross-steps", "box-steps", "prism-steps", "glue-steps", "scale-steps", "tilt-steps"):
            self.assertIn(f'id="{mount}"', lesson)

    def test_week10_pages_and_homework(self):
        for path in ("/week/week10/", "/week/week10/lesson", "/week/week10/homework", "/week/week10/figures.js", "/week/week10/lesson.js", "/week/week10/lesson.css"):
            with self.subTest(path=path):
                self.assertEqual(self.get(path)[0], 200)
        data = json.loads((ROOT / "weeks" / "week10" / "homework.json").read_text(encoding="utf-8"))
        self.assertEqual("".join("ABCDE"[q["answer"]] for q in data["questions"]), "BCDB")   # B04, B05, C02 + optional C05 (same as the paper's key)
        self.assertEqual([bool(q.get("optional")) for q in data["questions"]], [False, False, False, True])
        _, lesson, _ = self.get("/week/week10/lesson")
        self.assertEqual(lesson.count('id="') , len(set(re.findall(r'id="([^"]+)"', lesson))))   # no duplicate ids (every lab mounts by id)
        for mount in ("guess-lab", "expect-steps", "rule-steps", "plan-steps", "commas-steps", "blocks-steps", "fact-steps", "venn-steps", "dice-steps", "forest-steps"):
            self.assertIn(f'id="{mount}"', lesson)

    def test_cjmc2024_unit_pages(self):
        for path in ("/week/cjmc2024/exam", "/week/cjmc2024/practice", "/week/cjmc2024/figures.js"):
            with self.subTest(path=path):
                self.assertEqual(self.get(path)[0], 200)
        _, body, _ = self.get("/week/cjmc2024/exam")
        self.assertIn('"minutes": 90', body)
        self.assertEqual(body.count("<script"), body.count("</script>"))

    def test_week_without_trailing_slash_redirects(self):
        status, _, headers = self.get("/week/week08")
        self.assertEqual(status, 301)
        self.assertEqual(headers["Location"], "/week/week08/")

    def test_quiz_page_embeds_data_safely(self):
        _, body, _ = self.get("/week/week08/practice")
        self.assertIn('id="quiz-data"', body)
        self.assertNotIn("</script><", body.replace('</script>\n<script>MC.quiz', ""))

    def test_api(self):
        status, body, _ = self.get("/api/weeks")
        self.assertEqual(status, 200)
        units = json.loads(body)
        self.assertIn("week08", [u["id"] for u in units])
        numbers = [float(u["number"]) for u in units]
        self.assertEqual(numbers, sorted(numbers, reverse=True))      # newest first

    def test_static_and_week_files(self):
        for path in ("/static/css/base.css", "/static/js/core.js", "/week/week08/lesson.js", "/week/week08/figures.js"):
            with self.subTest(path=path):
                self.assertEqual(self.get(path)[0], 200)

    def test_unknown_is_404(self):
        for path in ("/nope", "/week/nope/", "/week/week08/nothing"):
            with self.subTest(path=path):
                self.assertEqual(self.get(path)[0], 404)

    def test_no_path_traversal_and_no_source_leak(self):
        for path in ("/static/../server.py", "/static/%2e%2e/server.py", "/week/week08/%2e%2e/%2e%2e/server.py",
                     "/week/week08/..%2f..%2fserver.py", "/week/week08/lesson.py", "/static/js/../../weekctl.py"):
            with self.subTest(path=path):
                status, body, _ = self.get(path)
                self.assertEqual(status, 404)
                self.assertNotIn("ThreadingHTTPServer", body)


class ContentTests(unittest.TestCase):
    def test_every_week_passes_weekctl_check(self):
        for folder in sorted(p for root in ("weeks", "study") for p in (ROOT / root).iterdir() if p.is_dir()):
            with self.subTest(week=folder.name):
                self.assertEqual(weekctl.check_week(folder), [])

    def test_exam_checker_needs_points_and_minutes(self):
        bad = {"exam": {}, "groups": [{"id": "A", "label": "Part A"}], "questions": [{"id": "q", "skill": "A"}]}
        tmp = ROOT / "tests" / "_bad_exam.json"
        tmp.write_text(json.dumps(bad))
        try:
            errs = weekctl.check_exam("w", "p", tmp)
        finally:
            tmp.unlink()
        self.assertTrue(any("minutes" in e for e in errs) and any("points" in e for e in errs))

    def test_exam_answer_key(self):
        data = json.loads((ROOT / "weeks" / "cjmc2021-exam2" / "exercises.json").read_text(encoding="utf-8"))
        key = "".join("ABCDE"[q["answer"]] for q in data["questions"])
        self.assertEqual(key, "CDEDBACDCABDDBB")                    # computed independently while building the unit
        self.assertEqual(sum(g["points"] * sum(1 for q in data["questions"] if q["skill"] == g["id"]) for g in data["groups"]), 80)

    def test_cjmc2024_answer_key(self):
        data = json.loads((ROOT / "weeks" / "cjmc2024" / "exercises.json").read_text(encoding="utf-8"))
        key = "".join("ABCDE"[q["answer"]] for q in data["questions"])
        self.assertEqual(key, "DCAABDCDBCADCBB")                    # computed independently (brute force / solvers) while building the unit
        self.assertEqual(len(data["questions"]), 15)
        self.assertEqual(sum(g["points"] * sum(1 for q in data["questions"] if q["skill"] == g["id"]) for g in data["groups"]), 80)
        self.assertEqual([g["points"] for g in data["groups"]], [5, 5, 6])

    def test_answer_keys_of_the_newer_units(self):
        # the PDFs come without keys: these were worked out while building the units, most of them by brute force
        keys = {
            ("gauss2025-g7", "exercises"): "CEABCCDECA" "EDCEECDDBA" "DACBA",
            ("amc8-2022", "exercises"): "ADEECCBBBE" "DBDDCBBCCD" "CADCE",
            ("amc8-2025", "exercises"): "BBCBCCDABD" "CCAECCDBDA" "ADBEB",
            ("week15", "homework"): "EACBCAADBCA",
        }
        for (unit, name), key in keys.items():
            with self.subTest(unit=unit):
                data = json.loads((ROOT / "weeks" / unit / f"{name}.json").read_text(encoding="utf-8"))
                self.assertEqual("".join("ABCDE"[q["answer"]] for q in data["questions"]), key)

    def test_exam_scoring_rules(self):
        for unit, top, minutes, blank, blank_max in (("gauss2025-g7", 150, 60, 2, 10), ("amc8-2022", 25, 40, 0, None), ("amc8-2025", 25, 40, 0, None)):
            with self.subTest(unit=unit):
                data = json.loads((ROOT / "weeks" / unit / "exercises.json").read_text(encoding="utf-8"))
                points = {g["id"]: g["points"] for g in data["groups"]}
                self.assertEqual(sum(points[q["skill"]] for q in data["questions"]), top)
                self.assertEqual((data["exam"]["minutes"], data["exam"]["blank"], data["exam"].get("blankMax")), (minutes, blank, blank_max))

    def test_picture_choices_and_figures_have_a_widget(self):
        for path in (ROOT / "weeks").glob("*/*.json"):
            data = json.loads(path.read_text(encoding="utf-8"))
            js = path.parent / "figures.js"
            code = js.read_text(encoding="utf-8") if js.is_file() else ""
            for q in data.get("questions", []):
                for w in [q.get("figure"), q.get("explorer"), *q.get("choices", [])]:
                    if isinstance(w, dict):
                        self.assertIn(f"MC.widgets.{w['type']} =", code, f"{path.parent.name} {q['id']}")

    def test_checker_catches_bad_answer_index(self):
        bad = {"questions": [{"id": "q", "text": "t", "choices": ["a", "b"], "answer": 5, "difficulty": "easy", "hints": ["h"], "solution": ["s"]}]}
        tmp = ROOT / "tests" / "_bad_quiz.json"
        tmp.write_text(json.dumps(bad))
        try:
            errs = weekctl.check_quiz("w", "p", tmp)
        finally:
            tmp.unlink()
        self.assertTrue(any("answer" in e for e in errs))


if __name__ == "__main__":
    unittest.main()


class BasePathTests(unittest.TestCase):
    """When a gateway mounts the site under /math, every generated link must carry the prefix."""

    @classmethod
    def setUpClass(cls):
        server.set_base_path("/math/")
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.base = f"http://127.0.0.1:{cls.httpd.server_address[1]}"
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        server.set_base_path("")

    def get(self, path):
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k):
                return None

        try:
            with urllib.request.build_opener(NoRedirect).open(self.base + path) as r:
                return r.status, r.read().decode("utf-8", "replace"), r.headers
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode("utf-8", "replace"), e.headers

    def test_generated_pages_are_prefixed(self):
        for path in ("/", "/week/week08/", "/week/week08/practice", "/week/week08/lesson", "/nope"):
            with self.subTest(path=path):
                _, body, _ = self.get(path)
                self.assertNotRegex(body, r'(?:href|src)="/(?!math/|/)', "unprefixed absolute link")
        self.assertIn('href="/math/static/css/base.css"', self.get("/")[1])
        self.assertIn('href="/math/week/week08/"', self.get("/")[1])

    def test_exam_links_are_prefixed(self):
        status, body, _ = self.get("/week/cjmc2021-exam2/exam")
        self.assertEqual(status, 200)
        self.assertIn('src="/math/static/js/exam.js"', body)
        self.assertIn('src="/math/week/cjmc2021-exam2/figures.js"', body)
        self.assertIn('src="/math/week/cjmc2024/figures.js"', self.get("/week/cjmc2024/exam")[1])
        for path in ("/week/week10/lesson", "/week/week10/homework", "/week/week11/lesson", "/week/week11/practice"):
            self.assertNotRegex(self.get(path)[1], r'(?:href|src)="/(?!math/|/)', "unprefixed absolute link")

    def test_study_links_are_prefixed(self):
        for path in ("/study/", "/study/sem05/", "/study/sem0506/parcours"):
            with self.subTest(path=path):
                status, body, _ = self.get(path)
                self.assertEqual(status, 200)
                self.assertNotRegex(body, r'(?:href|src)="/(?!math/|/)')
        self.assertIn('href="/math/study/sem05/"', self.get("/study/")[1])
        self.assertIn('href="/math/study/"', self.get("/study/sem0506/parcours")[1])

    def test_redirect_is_prefixed(self):
        self.assertEqual(self.get("/week/week08")[2]["Location"], "/math/week/week08/")
