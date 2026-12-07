import { useEffect, useState } from "react";
import { api, BookReport, ChapterReport, ChildAnswer, QuestionStats } from "../api";
import { go } from "../App";
import { frTypo } from "../i18n";
import BarChart, { Bar } from "./BarChart";
import { Highlight, Tile, dayLabel, short } from "./Suivi";

const DAYS_SHOWN = 28; // a long book is read over weeks: the chart shows its last four weeks of reading

/** One book in the progress page: time per day, words looked up per chapter, the words she looked up, and (parents)
 *  her answers to its questions. kid null: the logged-in child's own book. */
export default function SuiviBook({ kid, articleId, base, answers }: {
  kid: number | null; articleId: number; base: string; answers: ChildAnswer[] | null;
}) {
  const back = `${base}/livres`;
  const [r, setR] = useState<BookReport | null>(null);
  const [error, setError] = useState("");
  const [allWords, setAllWords] = useState(false);
  useEffect(() => { api.book(kid, articleId).then(setR, (e) => setError(e.message)); }, [kid, articleId]);

  if (error) return <><BackLink back={back} /><p className="error">{error}</p></>;
  if (!r) return <p className="muted">…</p>;
  const b = r.book;
  const en = b.lang === "en";

  // every day from the first day read (or 4 weeks ago) to today, so days off show as gaps
  const byDay = new Map(r.days.map((d) => [d.day, d.minutes]));
  const dayBars: Bar[] = [];
  if (r.days.length) {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - (DAYS_SHOWN - 1));
    const first = new Date(r.days[0].day + "T00:00");
    for (let d = first > start ? first : start; d <= end; d.setDate(d.getDate() + 1)) {
      const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const m = byDay.get(s) ?? 0;
      dayBars.push({ label: short(s), value: m,
                     tip: `${dayLabel(s)} ${short(s)} : ${m} min` });
    }
  }
  const tapsTotal = r.chapters.reduce((n, c) => n + c.taps, 0);
  const chapterMinutes = r.chapters.reduce((n, c) => n + c.minutes, 0);
  const q = r.questions;
  const shownWords = allWords ? r.words : r.words.slice(0, 12);

  return (
    <>
      <BackLink back={back} />
      <h2 className="suivi-name">{b.title}</h2>
      <p className="small muted">
        {b.finished ? "Terminé 🎉" : `En cours, chapitre ${b.last_chapter}`} · commencé le {short(b.started)}
      </p>
      <div className="tiles">
        <Tile value={b.minutes} label="minutes de lecture" />
        <Tile value={`${b.chapters_done}/${b.chapters}`} label="chapitres lus" />
        <Tile value={tapsTotal} label="mots cherchés" note={`${r.words.length >= 40 ? "40+" : r.words.length} mots différents`} />
        <Tile value={q.graded ? `${q.score.toLocaleString("fr")}/${q.points}` : `${q.answered}/${q.questions}`}
              label={q.graded ? "points aux questions" : "questions répondues"}
              note={q.graded ? `${q.graded} corrigée(s) · ${q.answered}/${q.questions} répondues` : undefined} />
      </div>

      <div className="charts two">
        {dayBars.length > 0 ? (
          <BarChart title={r.days.length && dayBars.length >= DAYS_SHOWN ? "Minutes par jour (4 dernières semaines)" : "Minutes par jour"}
                    color="c1" unit="min" bars={dayBars} />
        ) : <div className="chart muted small">Pas encore de temps de lecture enregistré par jour pour ce livre.</div>}
        <BarChart title="Minutes par chapitre" color="c2" unit="min"
                  bars={r.chapters.map((c) => ({ label: String(c.seq), value: c.minutes,
                    tip: `Chapitre ${c.seq}${c.title ? ` — ${c.title}` : ""}\n${c.minutes} min · ${c.taps} mots cherchés${c.done ? "" : "\npas encore lu"}` }))} />
      </div>
      {chapterMinutes < b.minutes - 1 && (
        <p className="muted small">Le temps par chapitre est compté depuis le 7 décembre 2026 : {b.minutes - chapterMinutes} min lues avant ne sont comptées que pour le livre.</p>
      )}

      <h2 className="bag-title">Chapitre par chapitre</h2>
      <p className="muted small">Touchez un chapitre pour voir les mots cherchés et {kid !== null ? "ses réponses" : "tes réponses"}.</p>
      <div className="ch-table" role="list">
        {r.chapters.map((c) => {
          const toGrade = answers?.filter((a) => a.chapter_seq === c.seq && !a.grade).length ?? 0;
          return (
            <button key={c.seq} role="listitem" className={`card ch-row${c.done ? " done" : ""}`}
                    onClick={() => go(`${base}/livre/${b.id}/ch/${c.seq}`)}>
              <span className="ch-row-num">{c.done ? "✓" : c.seq}</span>
              <span className="ch-row-title"><b>{c.seq}. {c.title ?? `Chapitre ${c.seq}`}</b>
                <span className="small muted">{c.done ? "lu" : "pas encore lu"}{c.minutes > 0 && ` · ${c.minutes} min`} · {c.taps} mot{c.taps > 1 ? "s" : ""} cherché{c.taps > 1 ? "s" : ""}</span>
              </span>
              <span className="ch-row-q">
                <QStats q={c.questions} />
                {toGrade > 0 && <span className="pill bad">{toGrade} à corriger</span>}
              </span>
              <span className="chev">›</span>
            </button>
          );
        })}
      </div>
      {q.questions > 0 && (
        <button className="btn ghost small" onClick={() => go(`/questions/${b.id}`)}>{en ? "Questions page →" : "La page des questions →"}</button>
      )}

      <h2 className="bag-title">Mots cherchés dans ce livre</h2>
      {r.words.length === 0 && <p className="muted">Aucun mot cherché.</p>}
      <div className="book-words">
        {shownWords.map((w) => (
          <details key={w.lemma} className="card bw">
            <summary>
              <span className="wcard-word">{w.lemma}</span>
              <span className="small muted">×{w.taps} · ch. {w.chapter}</span>
              {w.status === "known" ? <span className="pill good">connu</span>
                : w.familiarity !== null && <span className="pill">niveau {w.familiarity}/5</span>}
            </summary>
            {w.definition && <p className="hard-def">{w.definition}</p>}
            {w.sentence && <p className="wcard-sent">« <Highlight sentence={w.sentence} surface={w.surface} /> »</p>}
          </details>
        ))}
      </div>
      {r.words.length > 12 && (
        <button className="btn ghost small" onClick={() => setAllWords(!allWords)}>
          {allWords ? "Moins" : `Voir les ${r.words.length} mots`}
        </button>
      )}

      {answers !== null && kid !== null && answers.some((a) => a.chapter_seq === null) && (
        <>
          <h2 className="bag-title">Réponses sur tout le livre</h2>
          <p className="muted small">Les réponses aux questions d’un chapitre sont sur la page du chapitre.</p>
          {answers.filter((a) => a.chapter_seq === null).map((a) => <AnswerCard key={a.question_id} a={a} />)}
        </>
      )}
    </>
  );
}

function BackLink({ back, label = "← Tous les livres" }: { back: string; label?: string }) {
  return <button className="btn ghost small back-link" onClick={() => go(back)}>{label}</button>;
}

/** "2/3 répondues" or, once marked, "3,5/4 pts". */
function QStats({ q }: { q: QuestionStats }) {
  if (!q.questions) return <span className="small muted">pas de question</span>;
  return (
    <span className="ch-row-stats">
      <span className={`pill${q.answered === q.questions ? " good" : ""}`}>{q.answered}/{q.questions} répondue{q.answered > 1 ? "s" : ""}</span>
      {q.graded > 0 && <span className="pill">{q.score.toLocaleString("fr")}/{q.points} pts</span>}
    </span>
  );
}

/** One chapter of a book: read or not, every word she looked up in it, and (parents) her answers to its questions. */
export function SuiviChapter({ kid, articleId, seq, base, answers }: {
  kid: number | null; articleId: number; seq: number; base: string; answers: ChildAnswer[] | null;
}) {
  const [r, setR] = useState<ChapterReport | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api.chapterReport(kid, articleId, seq).then(setR, (e) => setError(e.message)); }, [kid, articleId, seq]);
  const book = `${base}/livre/${articleId}`;
  if (error) return <><BackLink back={book} label="← Le livre" /><p className="error">{error}</p></>;
  if (!r) return <p className="muted">…</p>;
  const c = r.chapter;
  const taps = r.words.reduce((n, w) => n + w.taps, 0);
  const q = r.questions;
  return (
    <>
      <div className="ch-nav-top">
        <BackLink back={book} label={`← ${r.book.title}`} />
        <span className="grow" />
        {seq > 1 && <button className="btn ghost small" onClick={() => go(`${book}/ch/${seq - 1}`)}>‹ Ch. {seq - 1}</button>}
        {seq < r.book.chapters && <button className="btn ghost small" onClick={() => go(`${book}/ch/${seq + 1}`)}>Ch. {seq + 1} ›</button>}
      </div>
      <h2 className="suivi-name">Chapitre {c.seq}{c.title ? ` — ${c.title}` : ""}</h2>
      <div className="tiles">
        <Tile value={c.done ? "✓" : "—"} label={c.done ? "chapitre lu" : "pas encore lu"} note={`~${c.words} mots, ~${Math.max(1, Math.round(c.words / 120))} min attendues`} />
        <Tile value={taps} label="mots cherchés" note={`${r.words.length} mots différents`} />
        <Tile value={c.minutes} label="minutes de lecture"
              note={r.days.length > 1 ? `sur ${r.days.length} jours` : r.days.length === 1 ? `le ${short(r.days[0].day)}` : "compté depuis le 7 déc."} />
        <Tile value={q.graded ? `${q.score.toLocaleString("fr")}/${q.points}` : `${q.answered}/${q.questions}`}
              label={q.graded ? "points aux questions" : "questions répondues"}
              note={q.graded ? `${q.graded} corrigée(s) · ${q.answered}/${q.questions} répondues` : q.questions ? "pas encore corrigé" : undefined} />
      </div>
      <button className="btn ghost small" onClick={() => go(`/lire/${articleId}/${seq}`)}>Lire ce chapitre →</button>

      {answers !== null && kid !== null && (
        <>
          <h2 className="bag-title">Ses réponses</h2>
          <p className="muted small">Dernière version de chaque réponse, avec la réponse modèle pour comparer.</p>
          {answers.length === 0 && <p className="muted">{q.questions ? "Pas encore de réponse." : "Ce chapitre n’a pas de question."}</p>}
          {answers.map((a) => <AnswerCard key={a.question_id} a={a} />)}
        </>
      )}

      <h2 className="bag-title">Mots cherchés dans ce chapitre</h2>
      {r.words.length === 0 && <p className="muted">Aucun mot cherché.</p>}
      <div className="book-words">
        {r.words.map((w) => (
          <details key={w.lemma} className="card bw">
            <summary>
              <span className="wcard-word">{w.lemma}</span>
              <span className="small muted">×{w.taps}{w.unknown ? ` · ${w.unknown}× « je ne connais pas »` : ""}</span>
              {w.status === "known" ? <span className="pill good">connu</span>
                : w.familiarity !== null && <span className="pill">niveau {w.familiarity}/5</span>}
            </summary>
            {w.definition && <p className="hard-def">{w.definition}</p>}
            {w.sentence && <p className="wcard-sent">« <Highlight sentence={w.sentence} surface={w.surface} /> »</p>}
          </details>
        ))}
      </div>
    </>
  );
}

function AnswerCard({ a }: { a: ChildAnswer }) {
  return (
    <div className="card ans-card">
      <div className="hard-badges">
        {!a.chapter_seq && <span className="pill">tout le livre</span>}
        {a.skill && <span className="pill">{a.skill}</span>}
        {a.points && <span className="pill">{a.points} pt{a.points > 1 ? "s" : ""}</span>}
        {a.grade ? <span className="pill good">{a.grade.score} / {a.grade.points}{a.grade.by === "claude" ? " · Claude" : ""}</span>
          : <span className="pill">pas encore corrigée</span>}
        <span className="small muted">{short(a.submitted_at.slice(0, 10))}{a.versions > 1 ? ` · ${a.versions} versions` : ""}</span>
      </div>
      <p className="ans-prompt"><b>{frTypo(a.prompt, a.article.lang)}</b></p>
      <p className="ans-body">{a.body}</p>
      {a.model_answer && <p className="ans-model small">Réponse modèle : {frTypo(a.model_answer, a.article.lang)}</p>}
      {a.must_answer && <p className="small muted">Doit contenir : {a.must_answer}</p>}
      {a.evidence?.map((e, i) => (
        <p key={i} className="small muted">📍 Chapitre {e.chapter} : « {e.quote} »</p>
      ))}
      {a.grade?.feedback && <p className="ans-feedback small">💬 {a.grade.feedback}</p>}
    </div>
  );
}
