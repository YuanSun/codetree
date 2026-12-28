import { useEffect, useState } from "react";
import { api, ArticleCard, Me } from "../api";
import { go } from "../App";
import { LANGS, Lang, strings } from "../i18n";
import { ThemePref, usePref } from "../prefs";
import ShelfMenu from "./ShelfMenu";
import ThemeButton from "./ThemeButton";

function Ring({ done, total }: { done: number; total: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const f = total ? done / total : 0;
  return (
    <svg className="ring" viewBox="0 0 56 56" aria-label={`${done} chapitres sur ${total}`}>
      <circle cx="28" cy="28" r={r} className="ring-bg" />
      {f > 0 && <circle cx="28" cy="28" r={r} className="ring-fg" strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 28 28)" />}
      <text x="28" y="33" textAnchor="middle">{f >= 1 ? "✓" : `${done}/${total}`}</text>
    </svg>
  );
}

type ShelfTab = "now" | "todo" | "done" | "all";
const TABS: { tab: ShelfTab; fr: string; en: string }[] = [
  { tab: "now", fr: "En cours", en: "Reading" },
  { tab: "todo", fr: "À lire", en: "To read" },
  { tab: "done", fr: "Terminés", en: "Finished" },
  { tab: "all", fr: "Tous", en: "All" },
];
const inTab = (a: ArticleCard, t: ShelfTab) =>
  t === "all" || (t === "now" ? !!a.progress && !a.progress.finished : t === "done" ? !!a.progress?.finished : !a.progress);

function hue(slug: string) {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export default function Shelf({ me, onLogout, theme }: {
  me: Me; onLogout: () => void; theme: [ThemePref, (t: ThemePref) => void, boolean];
}) {
  const [items, setItems] = useState<ArticleCard[] | null>(null);
  const [error, setError] = useState("");
  const [lang, setLang] = usePref<Lang>("lm.lang", "fr");
  const [picked, setPicked] = usePref<ShelfTab | "auto">("lm.shelfTab", "auto");
  const [scrolled, setScrolled] = useState(false);
  const [stuck, setStuck] = useState(false); // the tab row is pinned at the top (make room for the ☰ button)
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    api.articles().then(setItems, (e) => setError(e.message));
  }, []);
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 600);
      const title = document.getElementById("shelf-title");
      setStuck(!!title && title.getBoundingClientRect().bottom < 0);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const inLang = items?.filter((a) => (a.lang ?? "fr") === lang);
  const newest = inLang?.[0]?.week_of;
  const count = (t: ShelfTab) => inLang?.filter((a) => inTab(a, t)).length ?? 0;
  // first visit (or nothing left in the chosen tab): the books she is reading, else the ones to start, else all
  const tab: ShelfTab = picked !== "auto" && count(picked) > 0 ? picked
    : count("now") ? "now" : count("todo") ? "todo" : "all";
  const shown = inLang?.filter((a) => inTab(a, tab));
  const pick = (t: ShelfTab) => {
    setPicked(t);
    // a new tab starts at the top of the list, not halfway down the previous one
    const title = document.getElementById("shelf-title");
    if (title && title.getBoundingClientRect().top < 0) title.scrollIntoView({ block: "start" });
  };
  const openBook = (a: ArticleCard) =>
    go(`/lire/${a.id}/${a.progress && !a.progress.finished ? a.progress.last_chapter : 1}`);
  const groups = TABS.filter((t) => t.tab !== "all").map((t) => ({
    tab: t.tab, label: lang === "en" ? t.en : t.fr, books: inLang?.filter((a) => inTab(a, t.tab)) ?? [],
  }));
  const langCounts: Record<string, number> = {};
  for (const a of items ?? []) langCounts[a.lang ?? "fr"] = (langCounts[a.lang ?? "fr"] ?? 0) + 1;
  const en = lang === "en";
  const sfx = en ? "/en" : "";
  // parents see every book's questions (to preview them); a child sees them once she has started the book
  const parent = me.role === "parent" || me.role === "admin";

  return (
    <main className="shelf">
      <ShelfMenu open={menu} setOpen={setMenu} me={me} lang={lang} setLang={setLang} langCounts={langCounts}
                 groups={groups} onBook={openBook}
                 onTab={(t) => { pick(t as ShelfTab); document.getElementById("shelf-title")?.scrollIntoView({ block: "start" }); }}
                 onLogout={onLogout} theme={theme} />
      <header className="topbar">
        <h1>Bonjour {me.display_name} 👋</h1>
        <div className="topbar-actions">
          <ThemeButton theme={theme} />
          <button className="btn ghost small" onClick={onLogout}>Sortir</button>
        </div>
      </header>
      <div className="lang-switch" role="tablist" aria-label="Langue / Language">
        {LANGS.map((l) => (
          <button key={l.lang} role="tab" aria-selected={lang === l.lang} className={`chip big${lang === l.lang ? " on" : ""}`}
                  onClick={() => setLang(l.lang)}>
            {l.label}
            {items && <span className="count">{items.filter((a) => (a.lang ?? "fr") === l.lang).length}</span>}
          </button>
        ))}
      </div>
      <div className="quick">
        <button className="card quick-btn defi" onClick={() => go(`/defi${sfx}`)}>
          <span className="qi">⭐</span><span><b>{en ? "Weekly challenge" : "Défi de la semaine"}</b><br />
            <span className="small muted">{en ? "Practise your English words" : "Revois tes mots"}</span></span>
        </button>
        <button className="card quick-btn bag" onClick={() => go(`/mots${sfx}`)}>
          <span className="qi">👜</span><span><b>{en ? "My word bag" : "Mon sac à mots"}</b><br />
            <span className="small muted">{en ? "All the English words you looked up" : "Tous les mots que tu as cherchés"}</span></span>
        </button>
        {me.role === "student" && (
          <button className="card quick-btn suivi" onClick={() => go("/progres")}>
            <span className="qi">📊</span><span><b>Mes progrès</b><br /><span className="small muted">Ta lecture et tes mots, semaine par semaine</span></span>
          </button>
        )}
        {(me.role === "parent" || me.role === "admin") && (
          <button className="card quick-btn suivi" onClick={() => go("/suivi")}>
            <span className="qi">📊</span><span><b>Suivi</b><br /><span className="small muted">Progrès des enfants (parents)</span></span>
          </button>
        )}
      </div>
      <h2 id="shelf-title" className="shelf-title">{en ? "My English library" : "Ma bibliothèque"}</h2>
      {error && <p className="error">{error}</p>}
      {inLang && inLang.length === 0 && <p className="muted">{en ? "Nothing to read here yet. Soon!" : "Pas encore de lecture ici. Bientôt !"}</p>}
      {inLang && inLang.length > 0 && (
        <nav id="shelf-nav" className={`shelf-nav${stuck ? " stuck" : ""}`} role="tablist" aria-label={en ? "Books" : "Livres"}>
          {TABS.map(({ tab: t, fr, en: e }) => {
            const n = count(t);
            return (
              <button key={t} role="tab" aria-selected={tab === t} disabled={n === 0 && t !== "all"}
                      className={`chip big${tab === t ? " on" : ""}`} onClick={() => pick(t)}>
                {en ? e : fr}<span className="count">{n}</span>
              </button>
            );
          })}
        </nav>
      )}
      <div className="cards">
        {shown?.map((a) => {
          const done = a.progress?.chapters_done.length ?? 0;
          const start = a.progress && !a.progress.finished ? a.progress.last_chapter : 1;
          return (
            <div key={a.id} className="book-wrap">
            <button className="card book" style={{ ["--h" as string]: hue(a.slug) }}
                    onClick={() => go(`/lire/${a.id}/${start}`)}>
              <div className="book-cover">📚</div>
              <div className="book-body">
                <div className="badges">
                  {a.week_of === newest && !a.progress && <span className="badge new">{en ? "New" : "Nouveau"}</span>}
                  {a.status === "draft" && <span className="badge draft">{en ? "Draft" : "Brouillon"}</span>}
                </div>
                <h3>{a.title}</h3>
                {a.source_note && <p className="muted small">{a.source_note}</p>}
                <p className="small">
                  {en
                    ? (a.progress?.finished ? "Finished! 🎉" : a.progress ? `Continue at chapter ${start}`
                      : a.chapter_count === 1 ? "1 part" : `${a.chapter_count} chapters`)
                    : (a.progress?.finished ? "Terminé ! 🎉" : a.progress ? `Reprendre au chapitre ${start}` : `${a.chapter_count} chapitres`)}
                </p>
              </div>
              <Ring done={done} total={a.chapter_count} />
            </button>
            {a.questions && a.questions.total > 0 && (parent || a.progress || a.questions.answered > 0) && (
              <button className={`chip q-chip${a.questions.answered === a.questions.total ? " on" : ""}`}
                      onClick={() => go(`/questions/${a.id}`)}>
                {strings(a.lang).qShelf(a.questions.answered, a.questions.total)}
              </button>
            )}
            </div>
          );
        })}
      </div>
      {scrolled && (
        <button className="to-top" aria-label={en ? "Back to top" : "Revenir en haut"}
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>↑</button>
      )}
    </main>
  );
}
