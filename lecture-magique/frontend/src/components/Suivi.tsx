import { useEffect, useState } from "react";
import { api, ChildAnswer, ChildReport } from "../api";
import { go } from "../App";
import { ThemePref, usePref } from "../prefs";
import { LANGS, Lang } from "../i18n";
import BarChart, { Bar } from "./BarChart";
import GradingPanel from "./GradingPanel";
import SuiviBook, { SuiviChapter } from "./SuiviBook";
import ThemeButton from "./ThemeButton";

/** Which part of the progress page: overview (tiles + charts), the books list, one book, or the hard words. */
export type SuiviView = { tab: "apercu" } | { tab: "livres" } | { tab: "mots" } | { tab: "livre"; articleId: number }
  | { tab: "chapitre"; articleId: number; seq: number };

export const short = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};
const WEEKDAYS = ["di", "lu", "ma", "me", "je", "ve", "sa"];
const toDate = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const dayLabel = (s: string) => `${WEEKDAYS[toDate(s).getDay()]} ${toDate(s).getDate()}`;
const addDays = (s: string, n: number) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };

export function Tile({ value, label, note }: { value: number | string; label: string; note?: string }) {
  return (
    <div className="card tile">
      <div className="tile-value">{value}</div>
      <div className="tile-label">{label}</div>
      {note && <div className="small muted">{note}</div>}
    </div>
  );
}

export function Highlight({ sentence, surface }: { sentence: string; surface: string | null }) {
  const i = surface ? sentence.indexOf(surface) : -1;
  if (!surface || i < 0) return <>{sentence}</>;
  return <>{sentence.slice(0, i)}<mark>{surface}</mark>{sentence.slice(i + surface.length)}</>;
}

/** Parents: any child's progress (child picker). self: the logged-in child's own progress, kid-friendly words.
 *  Split into tabs so the page stays short: Aperçu (this week + charts), Livres (each book → its own page), Mots. */
export default function Suivi({ theme, view, self = false }: {
  theme: [ThemePref, (t: ThemePref) => void, boolean]; view: SuiviView; self?: boolean;
}) {
  const base = self ? "/progres" : "/suivi";
  const [kids, setKids] = useState<{ id: number; display_name: string }[] | null>(null);
  const [kid, setKid] = usePref<number | null>("lm.suivi.kid", null);
  const [rep, setRep] = useState<ChildReport | null>(null);
  const [error, setError] = useState("");
  const [lang, setLang] = usePref<Lang>("lm.lang", "fr");
  const [answers, setAnswers] = useState<ChildAnswer[] | null>(null);

  useEffect(() => {
    if (self) return;
    api.children().then((k) => {
      setKids(k);
      if (k.length && !k.some((c) => c.id === kid)) setKid(k[0].id);
    }, (e) => setError(e.message));
  }, [self]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!self && (kid === null || !kids)) return;
    setRep(null);
    (self ? api.myReport(lang, 8) : api.report(kid!, lang, 8)).then(setRep, (e) => setError(e.message));
  }, [kid, kids, self, lang]);
  const loadAnswers = () => {
    if (self || kid === null) return;
    api.childAnswers(kid).then(setAnswers, (e) => setError(e.message));
  };
  useEffect(() => { setAnswers(null); loadAnswers(); }, [kid, self]); // eslint-disable-line react-hooks/exhaustive-deps

  const tab = view.tab === "livre" || view.tab === "chapitre" ? "livres" : view.tab;
  const tabs: { id: string; label: string }[] = [
    { id: "apercu", label: "Aperçu" },
    { id: "livres", label: self ? "Mes livres" : "Livres" },
    { id: "mots", label: self ? "Mots à retravailler" : "Mots difficiles" },
  ];

  return (
    <main className="suivi">
      <header className="topbar">
        <button className="btn ghost small" onClick={() => go("/")}>← Bibliothèque</button>
        <h1 className="page-title">{self ? "📊 Mes progrès" : "📊 Suivi"}</h1>
        <ThemeButton theme={theme} />
      </header>
      {error && <p className="error">{error}</p>}
      {kids && kids.length === 0 && <p className="muted">Aucun compte enfant pour l’instant.</p>}
      <div className="suivi-pickers">
        {kids && kids.length > 1 && kids.map((k) => (
          <button key={k.id} className={`chip${k.id === kid ? " on" : ""}`} onClick={() => setKid(k.id)}>{k.display_name}</button>
        ))}
        {kids && kids.length > 1 && <span className="sep" />}
        {LANGS.map((l) => (
          <button key={l.lang} aria-pressed={lang === l.lang} className={`chip${lang === l.lang ? " on" : ""}`}
                  onClick={() => { setLang(l.lang); if (tab === "livres") go(`${base}/livres`); }}>{l.label}</button>
        ))}
      </div>
      <nav className="suivi-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`suivi-tab${tab === t.id ? " on" : ""}`}
                  onClick={() => go(t.id === "apercu" ? base : `${base}/${t.id}`)}>{t.label}</button>
        ))}
      </nav>

      {!rep && (self || kid !== null) && !error && <p className="muted">…</p>}
      {rep && (
        <>
          {!self && view.tab === "apercu" && <h2 className="suivi-name">{rep.child.display_name}</h2>}
          {view.tab === "apercu" && <Overview rep={rep} self={self} />}
          {view.tab === "mots" && <HardWords rep={rep} self={self} lang={lang} />}
          {view.tab === "livres" && (
            <Books rep={rep} self={self} base={base} kid={kid} answers={answers} lang={lang} onImported={loadAnswers} />
          )}
          {view.tab === "livre" && (
            <SuiviBook key={`${kid}/${view.articleId}`} kid={self ? null : kid} articleId={view.articleId} base={base}
                       answers={answers?.filter((a) => a.article.id === view.articleId) ?? null} />
          )}
          {view.tab === "chapitre" && (
            <SuiviChapter key={`${kid}/${view.articleId}/${view.seq}`} kid={self ? null : kid} articleId={view.articleId}
                          seq={view.seq} base={base}
                          answers={answers?.filter((a) => a.article.id === view.articleId && a.chapter_seq === view.seq) ?? null} />
          )}
        </>
      )}
    </main>
  );
}

/** This week in four numbers, then the charts. Each chart shows weeks; tapping a week (or « Jours ») shows its 7 days. */
function Overview({ rep, self }: { rep: ChildReport; self: boolean }) {
  const thisWeek = rep.weeks[rep.weeks.length - 1];
  const lastDefi = [...rep.weeks].reverse().find((w) => w.defi && w.defi.answered > 0);
  const [week, setWeek] = useState<number | null>(null); // index into rep.weeks when showing days
  const wi = week ?? rep.weeks.length - 1;
  const monday = rep.weeks[wi].week;
  const byDay = new Map(rep.days.map((d) => [d.day, d]));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => ({ d, x: byDay.get(d) }));
  const today = rep.days.length ? rep.days[rep.days.length - 1].day : "";

  const dayBars = (f: (x: ChildReport["days"][number]) => number, tip: (x: ChildReport["days"][number]) => string): Bar[] =>
    days.map(({ d, x }) => ({ label: dayLabel(d), value: x ? f(x) : d > today ? null : 0,
                              tip: x ? tip(x) : d > today ? "pas encore" : "rien" }));
  const minutesTip = (x: ChildReport["days"][number]) =>
    `${x.minutes} min${x.books.length ? "\n" + x.books.filter((b) => b.minutes > 0).map((b) => `${b.title} : ${b.minutes} min`).join("\n") : ""}`;

  const switcher = (
    <span className="seg small">
      <button className={week === null ? "on" : ""} onClick={() => setWeek(null)}>Semaines</button>
      <button className={week !== null ? "on" : ""} onClick={() => setWeek(rep.weeks.length - 1)}>Jours</button>
    </span>
  );

  return (
    <>
      <div className="tiles">
        <Tile value={thisWeek.minutes} label="minutes de lecture cette semaine" />
        <Tile value={thisWeek.active_days} label="jours actifs cette semaine" note="lecture ≥ 1 min, mot cherché ou défi" />
        <Tile value={lastDefi?.defi ? `${lastDefi.defi.correct}/${lastDefi.defi.questions}` : "—"}
              label={lastDefi ? `défi du ${short(lastDefi.week)}` : "pas encore de défi"} note="justes du premier coup" />
        <Tile value={rep.bag.new + rep.bag.learning + rep.bag.mastered} label={self ? "mots dans ton sac" : "mots dans son sac"}
              note={`${rep.bag.mastered} en or · ${rep.bag.due_soon} à revoir cette semaine`} />
      </div>

      {week !== null && (
        <div className="week-nav">
          <button className="btn ghost small" disabled={wi === 0} onClick={() => setWeek(wi - 1)} aria-label="Semaine précédente">‹</button>
          <b>Semaine du {short(monday)}</b>
          <button className="btn ghost small" disabled={wi === rep.weeks.length - 1} onClick={() => setWeek(wi + 1)}
                  aria-label="Semaine suivante">›</button>
          <span className="small muted">{rep.weeks[wi].minutes} min · {rep.weeks[wi].active_days} jour(s) actif(s)</span>
        </div>
      )}
      <div className="charts">
        {week === null ? (
          <>
            <BarChart key="wm" title="Minutes de lecture par semaine" color="c1" unit="min" action={switcher} onPick={setWeek}
                      bars={rep.weeks.map((w) => ({ label: short(w.week), value: w.minutes,
                        tip: `${w.minutes} min · ${w.active_days} jour(s) actif(s)` }))} />
            <BarChart key="wt" title="Mots cherchés par semaine" color="c1" unit="mots" onPick={setWeek}
                      bars={rep.weeks.map((w) => ({ label: short(w.week), value: w.taps,
                        tip: `${w.taps} touchés · ${w.words} mots différents · ${w.unknown} « je ne connais pas »` }))} />
          </>
        ) : (
          <>
            <BarChart key="dm" title="Minutes de lecture par jour" color="c1" unit="min" action={switcher}
                      bars={dayBars((x) => x.minutes, minutesTip)} />
            <BarChart key="dt" title="Mots cherchés par jour" color="c1" unit="mots"
                      bars={dayBars((x) => x.taps, (x) => `${x.taps} touchés · ${x.words} mots différents · ${x.unknown} « je ne connais pas »${x.defi ? "\ndéfi fait ce jour" : ""}`)} />
          </>
        )}
        <BarChart title="Défi : % juste du premier coup" color="c2" unit="%" max={100} picked={week}
                  onPick={setWeek}
                  bars={rep.weeks.map((w) => ({ label: short(w.week),
                    value: w.defi && w.defi.answered ? Math.round((100 * w.defi.correct) / w.defi.questions) : null,
                    tip: w.defi ? `${w.defi.correct} / ${w.defi.questions} justes${w.defi.status === "done" ? "" : " (en cours)"}`
                      : "pas de défi" }))} />
      </div>
      <p className="small muted">{week === null
        ? "Touchez une semaine pour voir ses jours. "
        : "Touchez un jour pour le détail (livres lus ce jour-là). "}
        Les minutes par jour sont enregistrées depuis la mise à jour de novembre ; le temps lu avant ne compte que dans le total par livre.</p>
    </>
  );
}

function HardWords({ rep, self, lang }: { rep: ChildReport; self: boolean; lang: Lang }) {
  return (
    <>
      <p className="muted small">{self
        ? "Ces mots te donnent un peu de mal : relis la phrase, écoute-les, ils reviendront au prochain défi."
        : "Classés par erreurs au défi, puis oublis, puis nombre de fois cherchés."}</p>
      {rep.hard_words.length === 0 && <p className="muted">{self ? "Aucun pour l’instant, bravo !" : "Rien à signaler pour l’instant."}</p>}
      <div className="hard-list">
        {rep.hard_words.map((h) => (
          <div key={h.lemma} className="card hard">
            <div className="hard-head">
              <span className="wcard-word">{h.lemma}</span>
              {h.gloss && lang === "fr" && <span className="muted small">{h.gloss}</span>}
            </div>
            <div className="hard-badges">
              {h.errors > 0 && <span className="pill bad">{h.errors} erreur{h.errors > 1 ? "s" : ""} au défi</span>}
              {h.lapses > 0 && <span className="pill">oublié {h.lapses} fois</span>}
              <span className="pill">cherché {h.lookups} fois</span>
              <span className="pill">niveau {h.familiarity}/5</span>
            </div>
            {(h.definition ?? (lang === "en" ? h.gloss : null)) && <p className="hard-def">{h.definition ?? h.gloss}</p>}
            {h.sentence && <p className="wcard-sent">« <Highlight sentence={h.sentence} surface={h.surface} /> »</p>}
          </div>
        ))}
      </div>
    </>
  );
}

/** One row per book; each opens the book's own page. Parents also get Claude marking (all books) here. */
function Books({ rep, self, base, kid, answers, lang, onImported }: {
  rep: ChildReport; self: boolean; base: string; kid: number | null; answers: ChildAnswer[] | null; lang: Lang;
  onImported: () => void;
}) {
  const mine = answers?.filter((a) => a.article.lang === lang) ?? [];
  const graded = mine.filter((a) => a.grade);
  const total = graded.reduce((n, a) => n + a.grade!.score, 0);
  const outOf = graded.reduce((n, a) => n + a.grade!.points, 0);
  return (
    <>
      {rep.books.length === 0 && <p className="muted">Pas encore de lecture.</p>}
      {rep.books.map((b) => {
        const ba = mine.filter((a) => a.article.id === b.id);
        const toGrade = ba.filter((a) => !a.grade).length;
        return (
          <button key={b.id} className="card book-row book-link" onClick={() => go(`${base}/livre/${b.id}`)}>
            <div>
              <b>{b.title}</b>
              <div className="small muted">
                {b.finished ? "terminé 🎉" : `chapitre ${b.last_chapter}`} · {b.minutes} min · {b.lookups} mots cherchés · depuis le {short(b.started)}
              </div>
              {!self && ba.length > 0 && (
                <div className="hard-badges">
                  <span className="pill">{ba.length} réponse{ba.length > 1 ? "s" : ""}</span>
                  {toGrade > 0 ? <span className="pill bad">{toGrade} à corriger</span> : <span className="pill good">tout corrigé</span>}
                </div>
              )}
            </div>
            <div className="progress small-bar" aria-label={`${b.chapters_done} chapitres sur ${b.chapters}`}>
              <div className="bar" style={{ width: `${(100 * b.chapters_done) / Math.max(1, b.chapters)}%` }} />
            </div>
            <span className="small">{b.chapters_done}/{b.chapters} <span className="chev">›</span></span>
          </button>
        );
      })}
      {!self && kid !== null && (
        <>
          <h2 className="bag-title">Correction des réponses</h2>
          <p className="muted small">{graded.length > 0
            ? `${graded.length} réponse(s) corrigée(s) : ${total.toLocaleString("fr")} / ${outOf} points (${Math.round((100 * total) / Math.max(1, outOf))} %). `
            : ""}Les réponses de chaque livre sont sur sa page.</p>
          <GradingPanel kid={kid} name={rep.child.display_name} onImported={onImported} />
        </>
      )}
    </>
  );
}
