"""Progress report ("Suivi"): parents see any child's, a child sees her own ("Mes progrès"). Read-only.
One language at a time (?lang=fr|en): reading time, taps, défi, word bag, hard words and books of that language."""
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Connection, text

from .. import review
from ..auth import User, current_user, require_parent
from ..db import get_conn
from .questions import NOT_RETIRED, points_of

router = APIRouter()

Lang = Literal["fr", "en"]
NOT_RETRY = "NOT coalesce((i.prompt->>'retry')::boolean, false)"


@router.get("/parent/children")
def children(user: User = Depends(require_parent), conn: Connection = Depends(get_conn)):
    return [dict(r._mapping) for r in conn.execute(text(
        "SELECT id, username, display_name FROM lecture.app_user WHERE role = 'student' ORDER BY display_name"))]


@router.get("/parent/children/{child_id}/report")
def report(child_id: int, weeks: int = Query(8, ge=1, le=52), lang: Lang = "fr", user: User = Depends(require_parent),
           conn: Connection = Depends(get_conn)):
    kid = conn.execute(text("SELECT id, display_name FROM lecture.app_user WHERE id = :k AND role = 'student'"),
                       {"k": child_id}).first()
    if not kid:
        raise HTTPException(404, "Enfant introuvable")
    return build_report(conn, kid, weeks, lang)


@router.get("/me/report")
def my_report(weeks: int = Query(8, ge=1, le=52), lang: Lang = "fr", user: User = Depends(current_user),
              conn: Connection = Depends(get_conn)):
    """The same report about the logged-in user only (no id parameter: a child can only see herself)."""
    kid = conn.execute(text("SELECT id, display_name FROM lecture.app_user WHERE id = :k"), {"k": user.id}).one()
    return build_report(conn, kid, weeks, lang)


def build_report(conn: Connection, kid, weeks: int, lang: str = "fr") -> dict:
    p = {"k": kid.id, "lang": lang}
    lemma_in = "lemma_id IN (SELECT id FROM lecture.lemma WHERE lang = :lang)"
    article_in = "article_id IN (SELECT id FROM lecture.article WHERE lang = :lang)"
    this_monday = review.monday()
    first = this_monday - timedelta(weeks=weeks - 1)

    # --- per week: taps, distinct words, active days, défi score -------------------------------
    rows = conn.execute(text(f"""
        WITH weeks AS (SELECT generate_series(CAST(:first AS date), CAST(:last AS date), interval '7 days')::date AS wk),
        taps AS (
            SELECT date_trunc('week', created_at)::date AS wk, count(*) AS n, count(DISTINCT lemma_id) AS words,
                   count(*) FILTER (WHERE self_rating = 'unknown') AS unknown
            FROM lecture.lookup_event WHERE user_id = :k AND {lemma_in} GROUP BY 1),
        activity AS (
            SELECT DISTINCT created_at::date AS d FROM lecture.lookup_event WHERE user_id = :k AND {lemma_in}
            UNION SELECT day FROM lecture.reading_day WHERE user_id = :k AND seconds >= 60 AND {article_in}
            UNION SELECT DISTINCT i.answered_at::date FROM lecture.quiz_item i JOIN lecture.quiz q ON q.id = i.quiz_id
                  WHERE q.user_id = :k AND q.lang = :lang AND i.answered_at IS NOT NULL),
        days AS (SELECT date_trunc('week', d)::date AS wk, count(*) AS n FROM activity GROUP BY 1),
        reading AS (SELECT date_trunc('week', day)::date AS wk, sum(seconds) AS secs
                    FROM lecture.reading_day WHERE user_id = :k AND {article_in} GROUP BY 1),
        defi AS (
            SELECT q.week_of AS wk, q.status,
                   count(*) FILTER (WHERE {NOT_RETRY}) AS questions,
                   count(*) FILTER (WHERE i.correct AND {NOT_RETRY}) AS correct,
                   count(*) FILTER (WHERE i.answered_at IS NOT NULL AND {NOT_RETRY}) AS answered
            FROM lecture.quiz q JOIN lecture.quiz_item i ON i.quiz_id = q.id WHERE q.user_id = :k AND q.lang = :lang
            GROUP BY q.id, q.week_of, q.status)
        SELECT w.wk, coalesce(t.n, 0) AS taps, coalesce(t.words, 0) AS words, coalesce(t.unknown, 0) AS unknown,
               coalesce(d.n, 0) AS active_days, round(coalesce(rd.secs, 0) / 60.0) AS minutes,
               f.status, f.questions, f.correct, f.answered
        FROM weeks w LEFT JOIN taps t USING (wk) LEFT JOIN days d USING (wk) LEFT JOIN reading rd USING (wk)
        LEFT JOIN defi f USING (wk)
        ORDER BY w.wk"""), {**p, "first": first, "last": this_monday}).all()
    week_list = [{
        "week": r.wk.isoformat(), "taps": r.taps, "words": r.words, "unknown": r.unknown,
        "active_days": r.active_days, "minutes": int(r.minutes),
        "defi": None if r.questions is None else {"status": r.status, "questions": r.questions,
                                                  "answered": r.answered, "correct": r.correct},
    } for r in rows]

    # --- per day over the same weeks (the chart's day view): reading time, taps, books read ------
    day_rows = conn.execute(text(f"""
        WITH days AS (SELECT generate_series(CAST(:first AS date), current_date, interval '1 day')::date AS d),
        taps AS (SELECT created_at::date AS d, count(*) AS n, count(DISTINCT lemma_id) AS words,
                        count(*) FILTER (WHERE self_rating = 'unknown') AS unknown
                 FROM lecture.lookup_event WHERE user_id = :k AND {lemma_in} GROUP BY 1),
        reading AS (SELECT rd.day AS d, sum(rd.seconds) AS secs,
                           json_agg(json_build_object('id', a.id, 'title', a.title, 'minutes', round(rd.seconds / 60.0))
                                    ORDER BY rd.seconds DESC) AS books
                    FROM lecture.reading_day rd JOIN lecture.article a ON a.id = rd.article_id
                    WHERE rd.user_id = :k AND a.lang = :lang GROUP BY 1),
        defi AS (SELECT DISTINCT i.answered_at::date AS d FROM lecture.quiz_item i JOIN lecture.quiz q ON q.id = i.quiz_id
                 WHERE q.user_id = :k AND q.lang = :lang AND i.answered_at IS NOT NULL)
        SELECT x.d, coalesce(t.n, 0) AS taps, coalesce(t.words, 0) AS words, coalesce(t.unknown, 0) AS unknown,
               round(coalesce(r.secs, 0) / 60.0) AS minutes, r.books, f.d IS NOT NULL AS defi
        FROM days x LEFT JOIN taps t USING (d) LEFT JOIN reading r USING (d) LEFT JOIN defi f USING (d)
        ORDER BY x.d"""), {**p, "first": first}).all()
    day_list = [{
        "day": r.d.isoformat(), "minutes": int(r.minutes), "taps": r.taps, "words": r.words, "unknown": r.unknown,
        "defi": r.defi, "books": [{**b, "minutes": int(b["minutes"])} for b in (r.books or [])],
    } for r in day_rows]

    # --- the word bag ---------------------------------------------------------------------------
    bag = conn.execute(text(f"""SELECT
            count(*) FILTER (WHERE status = 'learning' AND familiarity = 0) AS new,
            count(*) FILTER (WHERE status = 'learning' AND familiarity BETWEEN 1 AND 4) AS learning,
            count(*) FILTER (WHERE status = 'learning' AND familiarity = 5) AS mastered,
            count(*) FILTER (WHERE status = 'known') AS known,
            count(*) FILTER (WHERE status = 'learning' AND due_at < now() + interval '7 days') AS due_soon
        FROM lecture.user_word WHERE user_id = :k AND {lemma_in}"""), p).one()

    # --- hardest words: défi errors, then lapses, then lookups ----------------------------------
    hard = conn.execute(text(f"""
        SELECT w.lemma_id, l.lemma, l.pos, w.lookup_count, w.lapses, w.familiarity, w.first_token_id,
               w.first_seen_at, w.status,
               count(i.id) FILTER (WHERE i.correct IS FALSE AND {NOT_RETRY}) AS errors,
               count(i.id) FILTER (WHERE i.answered_at IS NOT NULL AND {NOT_RETRY}) AS asked,
               (SELECT definition_fr FROM lecture.sense s WHERE s.lemma_id = l.id AND s.source = 'petit_robert'
                  AND s.definition_fr IS NOT NULL ORDER BY s.seq LIMIT 1) AS definition,
               (SELECT gloss_en FROM lecture.sense s WHERE s.lemma_id = l.id AND s.source = 'wiktionary_en'
                  ORDER BY s.seq LIMIT 1) AS gloss
        FROM lecture.user_word w JOIN lecture.lemma l ON l.id = w.lemma_id
        LEFT JOIN lecture.quiz q ON q.user_id = w.user_id
        LEFT JOIN lecture.quiz_item i ON i.quiz_id = q.id AND i.lemma_id = w.lemma_id
        WHERE w.user_id = :k AND w.status = 'learning' AND l.lang = :lang
        GROUP BY w.lemma_id, l.id, l.lemma, l.pos, w.lookup_count, w.lapses, w.familiarity, w.first_token_id,
                 w.first_seen_at, w.status
        HAVING count(i.id) FILTER (WHERE i.correct IS FALSE AND {NOT_RETRY}) > 0 OR w.lapses > 0 OR w.lookup_count > 1
        ORDER BY errors DESC, w.lapses DESC, w.lookup_count DESC, w.first_seen_at DESC
        LIMIT 20"""), p).all()
    hard_words = []
    for h in hard:
        s = review._sentence(conn, h.first_token_id)
        hard_words.append({
            "lemma": h.lemma, "pos": h.pos, "lookups": h.lookup_count, "lapses": h.lapses,
            "familiarity": h.familiarity, "errors": h.errors, "asked": h.asked,
            "definition": h.definition, "gloss": h.gloss,
            "sentence": s[2] if s else None, "surface": s[1] if s else None,
            "since": h.first_seen_at.date().isoformat(),
        })

    # --- books -----------------------------------------------------------------------------------
    books = [{
        "id": b.id, "title": b.title, "chapters_done": len(b.chapters_done or []), "chapters": b.chapters,
        "last_chapter": b.last_chapter, "minutes": round(b.seconds_read / 60), "finished": b.finished_at is not None,
        "started": b.started_at.date().isoformat(),
        "lookups": b.lookups,
    } for b in conn.execute(text("""
        SELECT a.id, a.title, p.chapters_done, p.last_chapter, p.seconds_read, p.finished_at, p.started_at,
               (SELECT count(*) FROM lecture.chapter c WHERE c.article_id = a.id) AS chapters,
               (SELECT count(*) FROM lecture.lookup_event e JOIN lecture.token t ON t.id = e.token_id
                  JOIN lecture.paragraph pa ON pa.id = t.paragraph_id JOIN lecture.chapter c ON c.id = pa.chapter_id
                 WHERE e.user_id = p.user_id AND c.article_id = a.id) AS lookups
        FROM lecture.reading_progress p JOIN lecture.article a ON a.id = p.article_id
        WHERE p.user_id = :k AND a.lang = :lang ORDER BY p.started_at DESC"""), p)]

    return {
        "child": {"id": kid.id, "display_name": kid.display_name},
        "lang": lang,
        "bag": dict(bag._mapping),
        "weeks": week_list,
        "days": day_list,
        "hard_words": hard_words,
        "books": books,
    }


@router.get("/parent/children/{child_id}/books/{article_id}")
def child_book(child_id: int, article_id: int, user: User = Depends(require_parent), conn: Connection = Depends(get_conn)):
    if not conn.execute(text("SELECT 1 FROM lecture.app_user WHERE id = :k AND role = 'student'"), {"k": child_id}).first():
        raise HTTPException(404, "Enfant introuvable")
    return build_book(conn, child_id, article_id)


@router.get("/me/books/{article_id}")
def my_book(article_id: int, user: User = Depends(current_user), conn: Connection = Depends(get_conn)):
    return build_book(conn, user.id, article_id)


def build_book(conn: Connection, kid_id: int, article_id: int) -> dict:
    """One book in detail: reading time per day, each chapter (read? words looked up), the words she looked up most in
    it, and her question score. Answers themselves come from /parent/children/{id}/answers (parents only)."""
    p = {"k": kid_id, "a": article_id}
    b = conn.execute(text("""
        SELECT a.id, a.title, a.lang, p.chapters_done, p.last_chapter, p.seconds_read, p.finished_at, p.started_at
        FROM lecture.article a JOIN lecture.reading_progress p ON p.article_id = a.id AND p.user_id = :k
        WHERE a.id = :a"""), p).first()
    if not b:
        raise HTTPException(404, "Livre pas encore commencé")
    done = set(b.chapters_done or [])
    per_ch = _questions_by_chapter(conn, kid_id, article_id)
    chapters = [{
        "seq": c.seq, "title": c.title, "done": c.seq in done, "taps": c.taps, "words": c.words,
        "questions": per_ch.get(c.seq, _NO_QUESTIONS), "minutes": round(c.seconds / 60),
    } for c in conn.execute(text("""
        SELECT c.seq, c.title, count(e.id) AS taps, count(DISTINCT e.lemma_id) AS words,
               (SELECT coalesce(sum(seconds), 0) FROM lecture.reading_chapter_day r
                 WHERE r.chapter_id = c.id AND r.user_id = :k) AS seconds
        FROM lecture.chapter c
        LEFT JOIN lecture.paragraph pa ON pa.chapter_id = c.id
        LEFT JOIN lecture.token t ON t.paragraph_id = pa.id
        LEFT JOIN lecture.lookup_event e ON e.token_id = t.id AND e.user_id = :k
        WHERE c.article_id = :a GROUP BY c.id, c.seq, c.title ORDER BY c.seq"""), p)]
    days = [{"day": r.day.isoformat(), "minutes": round(r.seconds / 60)} for r in conn.execute(text(
        "SELECT day, seconds FROM lecture.reading_day WHERE user_id = :k AND article_id = :a ORDER BY day"), p)]
    words = []
    for w in conn.execute(text("""
        SELECT l.id, l.lemma, count(*) AS taps, min(c.seq) AS chapter,
               (array_agg(e.token_id ORDER BY e.created_at))[1] AS first_token,
               count(*) FILTER (WHERE e.self_rating = 'unknown') AS unknown,
               uw.familiarity, uw.status,
               (SELECT definition_fr FROM lecture.sense s WHERE s.lemma_id = l.id AND s.source = 'petit_robert'
                  AND s.definition_fr IS NOT NULL ORDER BY s.seq LIMIT 1) AS definition,
               (SELECT gloss_en FROM lecture.sense s WHERE s.lemma_id = l.id AND s.source = 'wiktionary_en'
                  ORDER BY s.seq LIMIT 1) AS gloss
        FROM lecture.lookup_event e
        JOIN lecture.token t ON t.id = e.token_id JOIN lecture.paragraph pa ON pa.id = t.paragraph_id
        JOIN lecture.chapter c ON c.id = pa.chapter_id JOIN lecture.lemma l ON l.id = e.lemma_id
        LEFT JOIN lecture.user_word uw ON uw.user_id = e.user_id AND uw.lemma_id = l.id
        WHERE e.user_id = :k AND c.article_id = :a
        GROUP BY l.id, l.lemma, uw.familiarity, uw.status
        ORDER BY count(*) DESC, min(e.created_at) LIMIT 40"""), p):
        s = review._sentence(conn, w.first_token)
        words.append({
            "lemma": w.lemma, "taps": w.taps, "unknown": w.unknown, "chapter": w.chapter,
            "familiarity": w.familiarity, "status": w.status,
            "definition": w.gloss if b.lang == "en" else w.definition, "gloss": w.gloss,
            "sentence": s[2] if s else None, "surface": s[1] if s else None,
        })

    qs = conn.execute(text(f"""
        SELECT q.rubric, a.id AS answer_id, g.score
        FROM lecture.question q
        LEFT JOIN LATERAL (SELECT id FROM lecture.answer WHERE question_id = q.id AND user_id = :k LIMIT 1) a ON true
        LEFT JOIN LATERAL (SELECT score FROM lecture.answer WHERE question_id = q.id AND user_id = :k
                           AND score IS NOT NULL ORDER BY submitted_at DESC, id DESC LIMIT 1) g ON true
        WHERE q.article_id = :a AND {NOT_RETIRED}"""), p).all()
    graded = [r for r in qs if r.score is not None]
    return {
        "book": {
            "id": b.id, "title": b.title, "lang": b.lang, "chapters_done": len(done), "chapters": len(chapters),
            "last_chapter": b.last_chapter, "minutes": round(b.seconds_read / 60), "finished": b.finished_at is not None,
            "started": b.started_at.date().isoformat(),
        },
        "chapters": chapters,
        "days": days,
        "words": words,
        "questions": {"questions": len(qs), "answered": sum(r.answer_id is not None for r in qs), "graded": len(graded),
                      "score": sum(float(r.score) for r in graded), "points": sum(points_of(r.rubric) for r in graded)},
    }


_NO_QUESTIONS = {"questions": 0, "answered": 0, "graded": 0, "score": 0.0, "points": 0.0}


def _questions_by_chapter(conn: Connection, kid_id: int, article_id: int) -> dict[int, dict]:
    """Per chapter seq: its questions, how many she answered, and her points on the marked ones."""
    out: dict[int, dict] = {}
    for r in conn.execute(text(f"""
        SELECT c.seq, q.rubric, a.id AS answer_id, g.score
        FROM lecture.question q JOIN lecture.chapter c ON c.id = q.chapter_id
        LEFT JOIN LATERAL (SELECT id FROM lecture.answer WHERE question_id = q.id AND user_id = :k LIMIT 1) a ON true
        LEFT JOIN LATERAL (SELECT score FROM lecture.answer WHERE question_id = q.id AND user_id = :k
                           AND score IS NOT NULL ORDER BY submitted_at DESC, id DESC LIMIT 1) g ON true
        WHERE q.article_id = :a AND {NOT_RETIRED}"""), {"k": kid_id, "a": article_id}):
        d = out.setdefault(r.seq, dict(_NO_QUESTIONS))
        d["questions"] += 1
        d["answered"] += r.answer_id is not None
        if r.score is not None:
            d["graded"] += 1
            d["score"] += float(r.score)
            d["points"] += points_of(r.rubric)
    return out


@router.get("/parent/children/{child_id}/books/{article_id}/chapters/{seq}")
def child_chapter(child_id: int, article_id: int, seq: int, user: User = Depends(require_parent),
                  conn: Connection = Depends(get_conn)):
    if not conn.execute(text("SELECT 1 FROM lecture.app_user WHERE id = :k AND role = 'student'"), {"k": child_id}).first():
        raise HTTPException(404, "Enfant introuvable")
    return build_chapter(conn, child_id, article_id, seq)


@router.get("/me/books/{article_id}/chapters/{seq}")
def my_chapter(article_id: int, seq: int, user: User = Depends(current_user), conn: Connection = Depends(get_conn)):
    return build_chapter(conn, user.id, article_id, seq)


def build_chapter(conn: Connection, kid_id: int, article_id: int, seq: int) -> dict:
    """One chapter of a book she has started: read or not, every word she looked up in it (with the sentence), and her
    questions score. Parents get the answers themselves from /parent/children/{id}/answers (chapter_seq)."""
    p = {"k": kid_id, "a": article_id, "s": seq}
    c = conn.execute(text("""
        SELECT c.id, c.seq, c.title, a.title AS book, a.lang, rp.chapters_done,
               (SELECT count(*) FROM lecture.chapter x WHERE x.article_id = a.id) AS chapters,
               (SELECT count(*) FROM lecture.paragraph pa JOIN lecture.token t ON t.paragraph_id = pa.id
                 WHERE pa.chapter_id = c.id AND t.is_word) AS words
        FROM lecture.chapter c JOIN lecture.article a ON a.id = c.article_id
        JOIN lecture.reading_progress rp ON rp.article_id = a.id AND rp.user_id = :k
        WHERE c.article_id = :a AND c.seq = :s"""), p).first()
    if not c:
        raise HTTPException(404, "Chapitre introuvable (ou livre pas encore commencé)")
    rows = conn.execute(text(
        "SELECT day, seconds FROM lecture.reading_chapter_day WHERE user_id = :k AND chapter_id = :c ORDER BY day"),
        {"k": kid_id, "c": c.id}).all()
    days = [{"day": r.day.isoformat(), "minutes": round(r.seconds / 60)} for r in rows]
    words = []
    for w in conn.execute(text("""
        SELECT l.id, l.lemma, count(*) AS taps, count(*) FILTER (WHERE e.self_rating = 'unknown') AS unknown,
               (array_agg(e.token_id ORDER BY e.created_at))[1] AS first_token, min(e.created_at) AS first_at,
               uw.familiarity, uw.status,
               (SELECT definition_fr FROM lecture.sense s WHERE s.lemma_id = l.id AND s.source = 'petit_robert'
                  AND s.definition_fr IS NOT NULL ORDER BY s.seq LIMIT 1) AS definition,
               (SELECT gloss_en FROM lecture.sense s WHERE s.lemma_id = l.id AND s.source = 'wiktionary_en'
                  ORDER BY s.seq LIMIT 1) AS gloss
        FROM lecture.lookup_event e
        JOIN lecture.token t ON t.id = e.token_id JOIN lecture.paragraph pa ON pa.id = t.paragraph_id
        JOIN lecture.lemma l ON l.id = e.lemma_id
        LEFT JOIN lecture.user_word uw ON uw.user_id = e.user_id AND uw.lemma_id = l.id
        WHERE e.user_id = :k AND pa.chapter_id = :c
        GROUP BY l.id, l.lemma, uw.familiarity, uw.status
        ORDER BY count(*) DESC, min(e.created_at)"""), {"k": kid_id, "c": c.id}):
        s = review._sentence(conn, w.first_token)
        words.append({
            "lemma": w.lemma, "taps": w.taps, "unknown": w.unknown, "familiarity": w.familiarity, "status": w.status,
            "definition": w.gloss if c.lang == "en" else w.definition, "gloss": w.gloss,
            "sentence": s[2] if s else None, "surface": s[1] if s else None,
            "first_at": w.first_at.isoformat(),
        })
    return {
        "book": {"id": article_id, "title": c.book, "lang": c.lang, "chapters": c.chapters},
        "chapter": {"seq": c.seq, "title": c.title, "done": c.seq in set(c.chapters_done or []), "words": c.words,
                    "minutes": round(sum(r.seconds for r in rows) / 60)},
        "days": days,
        "words": words,
        "questions": _questions_by_chapter(conn, kid_id, article_id).get(seq, _NO_QUESTIONS),
    }
