import { CSSProperties, Fragment, memo, MouseEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { api, ChapterData, ChapterQuestion as CQ, Evidence, Illustration, TokenTuple, WordState } from "../api";
import { go } from "../App";
import { usePref, ThemePref } from "../prefs";
import { lookupQueue, uuid4 } from "../queue";
import { speak } from "../speech";
import { strings } from "../i18n";
import ChapterQuestion from "./ChapterQuestion";
import { findQuote } from "./Questions";
import ThemeButton from "./ThemeButton";
import WordCard, { CardInfo, Rating } from "./WordCard";

const IDLE_MS = 120_000; // reading time stops counting after 2 minutes without any interaction
const REPORT_MS = 30_000;
const EV_KEY = "lm.evidence"; // a passage to highlight when the reader opens another chapter (sessionStorage)

/** Highlight the paragraph that holds the quote and bring it to the middle of the screen. */
function showEvidence(root: HTMLElement | null, quote: string): boolean {
  const paras = Array.from(root?.querySelectorAll<HTMLElement>("p[data-seq]") ?? []);
  const hit = paras.find((p) => findQuote(p.textContent ?? "", quote));
  paras.forEach((p) => p.classList.remove("ev-flash"));
  if (!hit) return false;
  hit.classList.add("ev-flash");
  hit.scrollIntoView({ block: "center", behavior: "smooth" });
  return true;
}

/** One paragraph: the original text with each word wrapped in <span data-t>. Gaps are copied verbatim. */
const Paragraph = memo(function Paragraph({ seq, text, tokens, seen, active, underline }: {
  seq: number; text: string; tokens: TokenTuple[]; seen: Record<string, WordState>; active: number | null;
  underline: boolean;
}) {
  const out: (string | JSX.Element)[] = [];
  let pos = 0;
  for (const [id, s, e, lemmaId] of tokens) {
    if (s > pos) out.push(text.slice(pos, s));
    const w = lemmaId ? seen[lemmaId] : undefined;
    const cls = ["w", underline && w && w.status !== "known" ? "seen" : "", id === active ? "active" : ""]
      .filter(Boolean).join(" ");
    out.push(<span key={id} data-t={id} className={cls}>{text.slice(s, e)}</span>);
    pos = e;
  }
  if (pos < text.length) out.push(text.slice(pos));
  return <p data-seq={seq} className={text.startsWith("–") ? "dialogue" : undefined}>{out}</p>;
});

/** A picture between paragraphs: width/height reserve its place before it loads; small web pictures are not
 * blown up past 1.5×; a tap shows it full screen. */
function Figure({ pic, onOpen }: { pic: Illustration; onOpen: (p: Illustration) => void }) {
  return (
    <figure className="pic">
      <button className="pic-btn" onClick={() => onOpen(pic)} aria-label={pic.caption ?? "Image"}>
        <img src={`api/illustrations/${pic.id}`} width={pic.width} height={pic.height} alt={pic.caption ?? ""}
             loading="lazy" decoding="async" style={{ maxWidth: Math.round(pic.width * 1.5) }} />
      </button>
      {pic.caption && <figcaption>{pic.caption}</figcaption>}
    </figure>
  );
}

const paragraphsOf = (el: HTMLElement | null) => el?.querySelectorAll<HTMLElement>("p[data-seq]");

type Open = CardInfo & { openedAt: number; style: CSSProperties; sheet: boolean };

export default function Reader({ articleId, seq, theme }: {
  articleId: number; seq: number; theme: [ThemePref, (t: ThemePref) => void, boolean];
}) {
  const [data, setData] = useState<ChapterData | null>(null);
  const [error, setError] = useState("");
  const [words, setWords] = useState<Record<string, WordState>>({});
  const [card, setCard] = useState<Open | null>(null);
  const [bigPic, setBigPic] = useState<Illustration | null>(null);
  const [underline, setUnderline] = usePref("lm.underline", true);
  const [done, setDone] = useState<null | { next: number | null; finished: boolean }>(null);
  const [completing, setCompleting] = useState(false);
  const [cqs, setCqs] = useState<CQ[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const cardState = useRef<Open | null>(null);
  const tokenIndex = useRef(new Map<number, TokenTuple>());
  const openedAt = useRef(new Date().toISOString());
  const currentPara = useRef(1);
  const lastActive = useRef(Date.now());
  const lastTick = useRef(Date.now());
  const finishedAt = useRef<{ chapter: number } | null>(null); // after "j'ai fini", the bookmark is the next chapter

  cardState.current = card;

  useEffect(() => {
    api.chapter(articleId, seq).then((d) => {
      tokenIndex.current = new Map(d.paragraphs.flatMap((p) => p.tokens.map((t) => [t[0], t] as const)));
      setWords(d.words);
      setData(d);
      setCqs(d.chapter_questions ?? []);
      document.title = `${d.article.title} · ${seq}`;
    }, (e) => setError(e.message));
    window.scrollTo(0, 0);
  }, [articleId, seq]);

  // A passage asked for from another chapter's question (see onEvidence).
  useEffect(() => {
    if (!data) return;
    let want: { a: number; seq: number; quote: string } | null = null;
    try { want = JSON.parse(window.sessionStorage.getItem(EV_KEY) ?? "null"); window.sessionStorage.removeItem(EV_KEY); }
    catch { want = null; }
    if (want && want.a === articleId && want.seq === seq) window.setTimeout(() => showEvidence(textRef.current, want!.quote), 120);
  }, [data, articleId, seq]);

  const onEvidence = (e: Evidence) => {
    if (e.chapter === seq) { showEvidence(textRef.current, e.quote); return; }
    try { window.sessionStorage.setItem(EV_KEY, JSON.stringify({ a: articleId, seq: e.chapter, quote: e.quote })); }
    catch { /* no storage: just open the chapter */ }
    go(`/lire/${articleId}/${e.chapter}`);
  };

  // Resume where she stopped in this chapter.
  useLayoutEffect(() => {
    if (!data?.progress || data.progress.last_chapter !== seq) return;
    const want = data.progress.last_paragraph;
    if (want > 1) paragraphsOf(textRef.current)?.[want - 1]?.scrollIntoView({ block: "start" });
  }, [data, seq]);

  // ---- reading time + position -------------------------------------------------------------
  const report = useCallback((keepalive = false) => {
    const now = Date.now();
    const active = now - lastActive.current < IDLE_MS && document.visibilityState === "visible";
    const secs = active || keepalive ? Math.round((now - lastTick.current) / 1000) : 0;
    lastTick.current = now;
    const where = finishedAt.current ?? { chapter: seq };
    const para = finishedAt.current ? 1 : currentPara.current;
    void api.progress(articleId, where.chapter, para, Math.min(secs, 600), keepalive, seq).catch(() => undefined);
  }, [articleId, seq]);

  useEffect(() => {
    const bump = () => { lastActive.current = Date.now(); };
    const onScroll = () => {
      bump();
      const ps = paragraphsOf(textRef.current);
      if (!ps) return;
      for (let i = 0; i < ps.length; i++) {
        if (ps[i].getBoundingClientRect().bottom > 90) { currentPara.current = i + 1; break; }
      }
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") { closeCard("unknown"); report(true); }
      else { lastTick.current = Date.now(); bump(); }
    };
    const id = window.setInterval(() => report(), REPORT_MS);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerdown", bump, { passive: true });
    window.addEventListener("keydown", bump);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onVis);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onVis);
      closeCard("unknown");
      report();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report]);

  // ---- word card ------------------------------------------------------------------------------
  const closeCard = useCallback((rating: Rating) => {
    const c = cardState.current;
    if (!c) return;
    cardState.current = null;
    setCard(null);
    lookupQueue.push({
      id: uuid4(), token_id: c.tokenId, self_rating: rating,
      dwell_ms: Math.round(performance.now() - c.openedAt), at: new Date().toISOString(),
    });
    const lemmaId = tokenIndex.current.get(c.tokenId)?.[3];
    if (lemmaId) {
      setWords((w) => {
        const prev = w[lemmaId];
        return {
          ...w,
          [lemmaId]: prev
            ? { ...prev, lookups: prev.lookups + 1 }
            : { status: rating === "known" ? "known" : "learning", familiarity: 0, lookups: 1, exposures: 0 },
        };
      });
    }
  }, []);

  const openCard = useCallback((span: HTMLElement) => {
    if (!data) return;
    const tid = Number(span.dataset.t);
    const tok = tokenIndex.current.get(tid);
    if (!tok) return;
    const [, , , lemmaId, senseId, morph] = tok;
    const root = rootRef.current!.getBoundingClientRect();
    const r = span.getBoundingClientRect();
    const sheet = window.innerWidth < 640;
    const width = Math.min(420, root.width - 24);
    const left = Math.max(12, Math.min(r.left - root.left - 24, root.width - width - 12));
    const below = window.innerHeight - r.bottom > 300 || r.top < 320;
    const style: CSSProperties = sheet ? {} : below
      ? { left, top: r.bottom - root.top + 8, width }
      : { left, bottom: root.bottom - r.top + 8, width };
    setCard({
      tokenId: tid, surface: span.textContent ?? "", senseId, morph, lemmaId,
      lemma: lemmaId ? data.lemmas[lemmaId] ?? null : null,
      word: lemmaId ? words[lemmaId] ?? null : null,
      openedAt: performance.now(), style, sheet,
    });
  }, [data, words]);

  // One delegated handler for the whole reader: tap a word -> card; tap anywhere else -> close.
  const onClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (cardRef.current?.contains(target)) return;
    const span = target.closest<HTMLElement>("[data-t]");
    const hadCard = !!cardState.current;
    if (hadCard) closeCard("unknown");
    if (span && textRef.current?.contains(span)) {
      if (hadCard && Number(span.dataset.t) === card?.tokenId) return; // tapping the same word again just closes
      openCard(span);
    }
  };

  // ---- keyboard (Chromebook) -----------------------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Escape") { closeCard("unknown"); setBigPic(null); }
      else if (e.key === " " && cardState.current) {
        e.preventDefault();
        speak(cardState.current.surface, 0.85, data?.article.lang);
      }
      else if (!cardState.current && data) {
        if (e.key === "ArrowRight" && seq < data.chapters.length) go(`/lire/${articleId}/${seq + 1}`);
        if (e.key === "ArrowLeft" && seq > 1) go(`/lire/${articleId}/${seq - 1}`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data, seq, articleId, closeCard]);

  async function complete(): Promise<boolean> {
    if (!data) return false;
    setCompleting(true);
    closeCard("unknown");
    await lookupQueue.flush(); // exposures must not count words tapped in this reading
    try {
      const r = await api.complete(data.chapter.id, openedAt.current);
      finishedAt.current = { chapter: r.next_seq ?? seq };
      setDone({ next: r.next_seq, finished: r.finished });
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
      return false;
    } finally {
      setCompleting(false);
    }
  }

  if (error) return <main className="reader"><p className="error">{error}</p><button className="btn" onClick={() => go("/")}>← Bibliothèque</button></main>;
  if (!data) return <div className="splash">📖</div>;

  const lang = data.article.lang ?? "fr";
  const t = strings(lang);
  const total = data.chapters.length;
  const alreadyDone = data.progress?.chapters_done.includes(seq);
  const pics = new Map((data.illustrations ?? []).map((i) => [i.after, i]));
  // questions to answer here: the main action is "save and finish", finishing alone is the quiet option
  const open = cqs.filter((q) => q.kind !== "choice");
  const left = open.filter((q) => !q.answer).length;
  const answerFirst = left > 0 && !alreadyDone;

  return (
    <div className="reader" ref={rootRef} onClick={onClick} lang={lang}>
      <header className="reader-bar">
        <button className="btn ghost small" onClick={() => go("/")}>{t.library}</button>
        <div className="reader-title">
          <span className="rt-book">{data.article.title}</span>
          <span className="rt-ch">{t.chapter} {seq} / {total}</span>
        </div>
        <div className="topbar-actions">
          <button className={`btn ghost icon${underline ? " on" : ""}`} onClick={() => setUnderline(!underline)}
                  title={t.underline} aria-label={t.underline}>
            <span className="u-icon">a͟b</span>
          </button>
          <ThemeButton theme={theme} />
        </div>
      </header>

      <article className="page">
        {data.article.status === "draft" && <p className="draft-note">{t.draft}</p>}
        <h1 className="chapter-title"><span className="ch-num">{seq}</span> {data.chapter.title}</h1>
        <div className="text" ref={textRef}>
          {pics.get(0) && <Figure pic={pics.get(0)!} onOpen={setBigPic} />}
          {data.paragraphs.map((p) => (
            <Fragment key={p.id}>
              <Paragraph seq={p.seq} text={p.text} tokens={p.tokens} seen={words}
                         active={card?.tokenId ?? null} underline={underline} />
              {pics.get(p.seq) && <Figure pic={pics.get(p.seq)!} onOpen={setBigPic} />}
            </Fragment>
          ))}
        </div>

        <footer className="chapter-end">
          {open.length > 1 && <p className="cq-intro">{t.cqIntro(open.length)}</p>}
          {open.length > 0 ? open.map((q, i) => (
            <ChapterQuestion key={q.id} q={q} index={i} count={open.length} lang={lang}
                             chapterDone={!!(done || alreadyDone)} finish={complete}
                             onSaved={(nq) => setCqs((all) => all.map((x) => (x.id === nq.id ? nq : x)))}
                             onEvidence={onEvidence} />
          )) : data.question && (
            <div className="card think">
              <div className="think-title">{t.think}</div>
              <p>{data.question}</p>
              <p className="muted small">{t.thinkNote}</p>
            </div>
          )}
          {done ? (
            <div className="card bravo">
              <div className="bravo-pop">{done.finished ? "🏆" : "⭐"}</div>
              <p>{done.finished ? t.bookDone : t.chapterDone}</p>
              {left > 0 && <p className="small cq-left">{t.cqLeft(left)}</p>}
              {open.length > 1 && left === 0 && <p className="muted small">{t.cqLaterMany}</p>}
              {done.next ? (
                <button className="btn primary" onClick={() => go(`/lire/${articleId}/${done.next}`)}>
                  {t.chapter} {done.next} →
                </button>
              ) : (
                <div className="bravo-actions">
                  <button className="btn primary" onClick={() => go(`/questions/${articleId}`)}>{t.qGo}</button>
                  <button className="btn ghost" onClick={() => go("/")}>{t.backToLibrary}</button>
                </div>
              )}
            </div>
          ) : (
            <button className={answerFirst ? "btn ghost" : "btn primary big"} onClick={complete} disabled={completing}>
              {alreadyDone ? t.rereadChapter : answerFirst ? t.finishWithout : t.finishChapter}
            </button>
          )}
          <nav className="ch-nav">
            {seq > 1 ? <button className="btn ghost" onClick={() => go(`/lire/${articleId}/${seq - 1}`)}>← {t.chapter} {seq - 1}</button> : <span />}
            {seq < total && <button className="btn ghost" onClick={() => go(`/lire/${articleId}/${seq + 1}`)}>{t.chapter} {seq + 1} →</button>}
          </nav>
        </footer>
      </article>

      {bigPic && (
        <div className="pic-full" role="dialog" aria-label={bigPic.caption ?? "Image"} onClick={() => setBigPic(null)}>
          <img src={`api/illustrations/${bigPic.id}`} alt={bigPic.caption ?? ""} />
        </div>
      )}

      {card && (
        <>
          {card.sheet && <div className="sheet-backdrop" />}
          <WordCard ref={cardRef} info={card} senses={data.senses} style={card.style} sheet={card.sheet} lang={lang}
                    onRate={(r) => closeCard(r)} />
        </>
      )}
    </div>
  );
}
