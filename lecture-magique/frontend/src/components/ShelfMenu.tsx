import { useEffect, useRef } from "react";
import { ArticleCard, Me } from "../api";
import { go } from "../App";
import { LANGS, Lang } from "../i18n";
import { ThemePref } from "../prefs";
import ThemeButton from "./ThemeButton";

export type MenuGroup = { tab: string; label: string; books: ArticleCard[] };

/** The bookshelf's ☰ menu: a panel from the left with the page's sections, the books by status, the shortcuts and
 *  Sortir. Closes with Esc, a tap outside, or after choosing something. */
export default function ShelfMenu({ open, setOpen, me, lang, setLang, langCounts, groups, onTab, onBook, onLogout, theme }: {
  open: boolean; setOpen: (o: boolean) => void; me: Me; lang: Lang; setLang: (l: Lang) => void;
  langCounts: Record<string, number>; groups: MenuGroup[]; onTab: (tab: string) => void;
  onBook: (a: ArticleCard) => void; onLogout: () => void; theme: [ThemePref, (t: ThemePref) => void, boolean];
}) {
  const panel = useRef<HTMLElement>(null);
  const en = lang === "en";
  const sfx = en ? "/en" : "";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("menu-open");
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.classList.remove("menu-open"); };
  }, [open, setOpen]);

  const then = (f: () => void) => () => { setOpen(false); f(); };
  const toTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
  const toLibrary = () => document.getElementById("shelf-title")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <>
      <button className={`menu-btn${open ? " on" : ""}`} aria-label="Menu" aria-expanded={open}
              aria-controls="shelf-menu" onClick={() => setOpen(!open)}>
        <span /><span /><span />
      </button>
      {open && <div className="menu-backdrop" onClick={() => setOpen(false)} />}
      <nav id="shelf-menu" ref={panel} className={`menu-panel${open ? " open" : ""}`} aria-hidden={!open}
           aria-label="Menu">
        <div className="menu-head">
          <b>{me.display_name}</b>
          <button className="btn ghost icon" aria-label={en ? "Close" : "Fermer"} onClick={() => setOpen(false)}>✕</button>
        </div>

        <p className="menu-h">{en ? "Go to" : "Aller à"}</p>
        <button className="menu-item" onClick={then(toTop)}>⬆️ {en ? "Top of the page" : "Haut de la page"}</button>
        <button className="menu-item" onClick={then(toLibrary)}>📚 {en ? "My English library" : "Ma bibliothèque"}</button>

        <p className="menu-h">{en ? "Language" : "Langue"}</p>
        <div className="menu-langs">
          {LANGS.map((l) => (
            <button key={l.lang} className={`chip${lang === l.lang ? " on" : ""}`} aria-pressed={lang === l.lang}
                    onClick={() => setLang(l.lang)}>
              {l.label} <span className="count">{langCounts[l.lang] ?? 0}</span>
            </button>
          ))}
        </div>

        <p className="menu-h">{en ? "My books" : "Mes livres"}</p>
        {groups.every((g) => g.books.length === 0) && <p className="small muted menu-note">{en ? "No books yet." : "Pas encore de livre."}</p>}
        {groups.filter((g) => g.books.length > 0).map((g) => (
          <div key={g.tab} className="menu-group">
            <button className="menu-item menu-group-h" onClick={then(() => onTab(g.tab))}>
              {g.label} <span className="count">{g.books.length}</span> <span className="chev">›</span>
            </button>
            {g.books.map((a) => (
              <button key={a.id} className="menu-book" onClick={then(() => onBook(a))}>{a.title}</button>
            ))}
          </div>
        ))}

        <p className="menu-h">{en ? "Shortcuts" : "Raccourcis"}</p>
        <button className="menu-item" onClick={then(() => go(`/defi${sfx}`))}>⭐ {en ? "Weekly challenge" : "Défi de la semaine"}</button>
        <button className="menu-item" onClick={then(() => go(`/mots${sfx}`))}>👜 {en ? "My word bag" : "Mon sac à mots"}</button>
        {me.role === "student" && <button className="menu-item" onClick={then(() => go("/progres"))}>📊 Mes progrès</button>}
        {(me.role === "parent" || me.role === "admin") && <button className="menu-item" onClick={then(() => go("/suivi"))}>📊 Suivi</button>}

        <div className="menu-foot">
          <ThemeButton theme={theme} />
          <button className="btn ghost small" onClick={then(onLogout)}>Sortir</button>
        </div>
      </nav>
    </>
  );
}
