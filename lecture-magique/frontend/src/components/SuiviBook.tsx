import { useEffect, useState } from "react";
import { api, BookReport, ChildAnswer } from "../api";
import { go } from "../App";
import BarChart, { Bar } from "./BarChart";
import { Highlight, Tile, dayLabel, short } from "./Suivi";

const DAYS_SHOWN = 28; // a long book is read over weeks: the chart shows its last four weeks of reading

/** One book in the progress page: time per day, words looked up per chapter, the words she looked up, and (parents)
 *  her answers to its questions. kid null: the logged-in child's own book. */
export default function SuiviBook({ kid, articleId, back, answers }: {
  kid: number | null; articleId: number; back: string; answers: ChildAnswer[] | null;
}) {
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
        <BarChart title="Mots cherchés par chapitre" color="c2" unit="mots"
                  bars={r.chapters.map((c) => ({ label: String(c.seq), value: c.taps,
                    tip: `Chapitre ${c.seq}${c.title ? ` — ${c.title}` : ""}\n${c.taps} touchés · ${c.words} mots différents${c.done ? "" : "\npas encore lu"}` }))} />
      </div>

      <div className="chapter-chips" aria-label="Chapitres">
        {r.chapters.map((c) => (
          <span key={c.seq} className={`pill${c.done ? " good" : ""}`} title={c.title ?? undefined}>
            {c.done ? "✓ " : ""}{c.seq}
          </span>
        ))}
        {q.questions > 0 && (
          <button className="btn ghost small" onClick={() => go(`/questions/${b.id}`)}>{en ? "Questions →" : "Les questions →"}</button>
        )}
      </div>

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

      {answers !== null && kid !== null && (
        <>
          <h2 className="bag-title">Réponses aux questions</h2>
          <p className="muted small">Dernière version de chaque réponse, avec la réponse modèle pour comparer.</p>
          {answers.length === 0 && <p className="muted">Pas encore de réponse.</p>}
          {[...answers].sort((a, z) => (a.chapter_seq ?? 999) - (z.chapter_seq ?? 999)).map((a) => <AnswerCard key={a.question_id} a={a} />)}
        </>
      )}
    </>
  );
}

function BackLink({ back }: { back: string }) {
  return <button className="btn ghost small back-link" onClick={() => go(back)}>← Tous les livres</button>;
}

function AnswerCard({ a }: { a: ChildAnswer }) {
  return (
    <div className="card ans-card">
      <div className="hard-badges">
        <span className="pill">{a.chapter_seq ? `chapitre ${a.chapter_seq}` : "fin du livre"}</span>
        {a.skill && <span className="pill">{a.skill}</span>}
        {a.points && <span className="pill">{a.points} pt{a.points > 1 ? "s" : ""}</span>}
        {a.grade ? <span className="pill good">{a.grade.score} / {a.grade.points}{a.grade.by === "claude" ? " · Claude" : ""}</span>
          : <span className="pill">pas encore corrigée</span>}
        <span className="small muted">{short(a.submitted_at.slice(0, 10))}{a.versions > 1 ? ` · ${a.versions} versions` : ""}</span>
      </div>
      <p className="ans-prompt"><b>{a.prompt}</b></p>
      <p className="ans-body">{a.body}</p>
      {a.model_answer && <p className="ans-model small">Réponse modèle : {a.model_answer}</p>}
      {a.must_answer && <p className="small muted">Doit contenir : {a.must_answer}</p>}
      {a.evidence?.map((e, i) => (
        <p key={i} className="small muted">📍 Chapitre {e.chapter} : « {e.quote} »</p>
      ))}
      {a.grade?.feedback && <p className="ans-feedback small">💬 {a.grade.feedback}</p>}
    </div>
  );
}
