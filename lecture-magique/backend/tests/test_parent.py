"""Parent progress report: parents only, numbers match the child's activity."""
from sqlalchemy import text

from app.auth import hash_password
from tests.test_review import PW, expected, login, tap, tokens, world  # noqa: F401  (fixture)


def add_parent(world):
    with world["db"].begin() as c:
        c.execute(text("INSERT INTO lecture.app_user (username, display_name, password_hash, role) "
                       "VALUES ('ryan', 'Ryan', :h, 'parent')"), {"h": hash_password(PW)})


def test_only_parents_can_read_reports(world):
    g = login(world, "grace")
    assert g.get("/api/parent/children").status_code == 403
    with world["db"].connect() as c:
        gid = c.execute(text("SELECT id FROM lecture.app_user WHERE username='grace'")).scalar()
    assert g.get(f"/api/parent/children/{gid}/report").status_code == 403


def test_report_reflects_activity(world):
    add_parent(world)
    g = login(world, "grace")
    t = tokens(world, 5)
    for tok in t:
        tap(g, tok.id)
    tap(g, t[0].id)  # looked up twice -> "hard"
    with world["db"].connect() as c:
        aid = c.execute(text("SELECT id FROM lecture.article")).scalar()
    g.put(f"/api/progress/{aid}", json={"chapter": 1, "paragraph": 1, "seconds": 300})
    g.put(f"/api/progress/{aid}", json={"chapter": 1, "paragraph": 2, "seconds": 150})
    q = g.get("/api/quiz/current").json()["quiz"]
    first = q["items"][0]
    g.post(f"/api/quiz/items/{first['id']}/answer", json={"response": "faux", "response_ms": 3000})
    for it in q["items"][1:]:
        g.post(f"/api/quiz/items/{it['id']}/answer", json={"response": expected(world, it["id"]), "response_ms": 3000})

    r = login(world, "ryan")
    kids = r.get("/api/parent/children").json()
    assert [k["username"] for k in kids] == ["grace", "leo"]
    rep = r.get(f"/api/parent/children/{kids[0]['id']}/report?weeks=4").json()
    assert len(rep["weeks"]) == 4
    this = rep["weeks"][-1]
    assert this["taps"] == 6 and this["words"] == 5 and this["active_days"] == 1
    assert this["minutes"] == 8  # 450 s read today
    assert this["defi"]["questions"] == 5 and this["defi"]["correct"] == 4
    assert all(w["taps"] == 0 and w["minutes"] == 0 and w["defi"] is None for w in rep["weeks"][:-1])
    assert rep["bag"]["new"] + rep["bag"]["learning"] + rep["bag"]["mastered"] == 5
    hard = {h["lemma"]: h for h in rep["hard_words"]}
    with world["db"].connect() as c:
        wrong = c.execute(text("SELECT l.lemma FROM lecture.lemma l JOIN lecture.quiz_item i ON i.lemma_id = l.id "
                               "WHERE i.id = :i"), {"i": first["id"]}).scalar()
    assert rep["hard_words"][0]["lemma"] == wrong and hard[wrong]["errors"] == 1
    assert hard[wrong]["sentence"]
    assert rep["books"][0]["minutes"] == 8 and rep["books"][0]["chapters"] == 2
    assert r.get("/api/parent/children/999999/report").status_code == 404


def test_child_sees_only_her_own_report(world):
    g, l = login(world, "grace"), login(world, "leo")
    t = tokens(world, 3)
    for tok in t:
        tap(g, tok.id)
    mine = g.get("/api/me/report").json()
    assert mine["child"]["display_name"] == "grace"
    assert mine["weeks"][-1]["taps"] == 3 and len(mine["hard_words"]) == 0  # nothing hard yet
    other = l.get("/api/me/report").json()
    assert other["child"]["display_name"] == "leo" and other["weeks"][-1]["taps"] == 0
    assert l.get("/api/me/report?child_id=1").json()["child"]["display_name"] == "leo"  # extra params ignored


def test_report_has_each_day_and_each_book(world):
    add_parent(world)
    g = login(world, "grace")
    t = tokens(world, 3)
    for tok in t:
        tap(g, tok.id)
    tap(g, t[0].id)
    with world["db"].connect() as c:
        aid = c.execute(text("SELECT id FROM lecture.article")).scalar()
        gid = c.execute(text("SELECT id FROM lecture.app_user WHERE username='grace'")).scalar()
    g.put(f"/api/progress/{aid}", json={"chapter": 1, "paragraph": 1, "seconds": 240})
    g.post(f"/api/chapters/{tokens_chapter(world, t[0].id)}/complete")

    r = login(world, "ryan")
    rep = r.get(f"/api/parent/children/{gid}/report?weeks=2").json()
    assert 8 <= len(rep["days"]) <= 14  # from last week's Monday to today
    today = rep["days"][-1]
    assert today["taps"] == 4 and today["words"] == 3 and today["minutes"] == 4
    assert today["books"] == [{"id": aid, "title": rep["books"][0]["title"], "minutes": 4}]
    assert all(d["taps"] == 0 and d["minutes"] == 0 and d["books"] == [] for d in rep["days"][:-1])
    assert rep["books"][0]["id"] == aid

    book = r.get(f"/api/parent/children/{gid}/books/{aid}").json()
    assert book["book"]["minutes"] == 4 and book["book"]["chapters"] == 2 and book["book"]["chapters_done"] == 1
    assert [c["done"] for c in book["chapters"]] == [True, False]
    assert sum(c["taps"] for c in book["chapters"]) == 4
    assert len(book["days"]) == 1 and book["days"][0]["minutes"] == 4
    assert book["words"][0]["taps"] == 2 and len(book["words"]) == 3 and book["words"][0]["sentence"]
    assert book["questions"]["answered"] == 0

    assert book["chapters"][0]["questions"] == {"questions": 1, "answered": 0, "graded": 0, "score": 0.0, "points": 0.0}

    seq = [c["seq"] for c in book["chapters"] if c["taps"]][0]
    ch = r.get(f"/api/parent/children/{gid}/books/{aid}/chapters/{seq}").json()
    assert ch["chapter"]["seq"] == seq and ch["chapter"]["words"] > 0
    assert sum(w["taps"] for w in ch["words"]) == book["chapters"][seq - 1]["taps"]
    assert g.get(f"/api/me/books/{aid}/chapters/{seq}").json()["words"] == ch["words"]
    assert login(world, "leo").get(f"/api/me/books/{aid}/chapters/{seq}").status_code == 404
    assert r.get(f"/api/parent/children/{gid}/books/{aid}/chapters/99").status_code == 404

    # a child sees only her own books; an unread book is a 404
    assert g.get(f"/api/me/books/{aid}").json()["book"]["minutes"] == 4
    assert login(world, "leo").get(f"/api/me/books/{aid}").status_code == 404
    assert g.get(f"/api/parent/children/{gid}/books/{aid}").status_code == 403


def tokens_chapter(world, token_id):
    with world["db"].connect() as c:
        return c.execute(text("SELECT p.chapter_id FROM lecture.token t JOIN lecture.paragraph p ON p.id = t.paragraph_id "
                              "WHERE t.id = :t"), {"t": token_id}).scalar()


def test_reading_time_per_chapter(world):
    add_parent(world)
    g = login(world, "grace")
    with world["db"].connect() as c:
        aid = c.execute(text("SELECT id FROM lecture.article")).scalar()
        gid = c.execute(text("SELECT id FROM lecture.app_user WHERE username='grace'")).scalar()
    g.put(f"/api/progress/{aid}", json={"chapter": 1, "paragraph": 3, "seconds": 300})
    g.put(f"/api/progress/{aid}", json={"chapter": 1, "paragraph": 5, "seconds": 120})
    # after "j'ai fini" the bookmark is chapter 2, but the minute was still spent in chapter 1
    g.put(f"/api/progress/{aid}", json={"chapter": 2, "paragraph": 1, "seconds": 60, "read_chapter": 1})
    g.put(f"/api/progress/{aid}", json={"chapter": 2, "paragraph": 2, "seconds": 180})
    g.put(f"/api/progress/{aid}", json={"chapter": 2, "paragraph": 2, "seconds": 0})
    g.put(f"/api/progress/{aid}", json={"chapter": 99, "paragraph": 1, "seconds": 30})  # no such chapter: book only

    r = login(world, "ryan")
    book = r.get(f"/api/parent/children/{gid}/books/{aid}").json()
    assert book["book"]["minutes"] == 12  # 690 s
    assert [c["minutes"] for c in book["chapters"]] == [8, 3]
    ch1 = r.get(f"/api/parent/children/{gid}/books/{aid}/chapters/1").json()
    assert ch1["chapter"]["minutes"] == 8 and len(ch1["days"]) == 1 and ch1["days"][0]["minutes"] == 8
    assert g.get(f"/api/me/books/{aid}/chapters/2").json()["chapter"]["minutes"] == 3
    # Leo's time is his own
    login(world, "leo").put(f"/api/progress/{aid}", json={"chapter": 1, "paragraph": 1, "seconds": 600})
    assert r.get(f"/api/parent/children/{gid}/books/{aid}").json()["chapters"][0]["minutes"] == 8
