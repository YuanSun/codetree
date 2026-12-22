// Thin JSON client for the FastAPI backend (same origin, cookie session).
import type { Lang } from "./i18n";

export type Me = { id: number; username: string; display_name: string; role: string; settings: Record<string, unknown> };

export type ArticleCard = {
  id: number;
  slug: string;
  title: string;
  week_of: string;
  status: "draft" | "published" | "archived";
  source_note: string | null;
  chapter_count: number;
  lang: Lang;
  questions?: { total: number; answered: number };
  progress: null | { last_chapter: number; chapters_done: number[]; seconds_read: number; finished: boolean };
};

// [token_id, char_start, char_end, lemma_id, sense_id, morph (verb forms only, e.g. "Mood=Ind|…|Tense=Pres")]
export type TokenTuple = [number, number, number, number | null, number | null, string | null];

// en: English glosses of a French word from Wiktionary (shown when Petit Robert has no entry)
// forms (English words): inflected forms by code: 3s, past, pp, ing, pl, cmp, sup
export type Lemma = { lemma: string; pos: string; gender: string | null; ipa: string | null; senses: number[]; en: string[];
                      forms?: Record<string, string[]> };
export type Sense = { key: string | null; def: string | null; ex: string[]; en?: string };

export type Conjugation = {
  lemma: string;
  infinitive: string[];
  participle_present: string[];
  participle_past: string[];
  tenses: { key: string; label: string; forms: Record<string, string[]> }[];
  source: string;
};
export type WordState = { status: string; familiarity: number; lookups: number; exposures: number };

/** A picture shown after paragraph `after` (0 = top of the chapter). */
export type Illustration = { id: number; after: number; width: number; height: number; caption: string | null };

export type ChapterData = {
  article: { id: number; slug: string; title: string; status: string; lang: Lang };
  chapter: { id: number; seq: number; title: string | null };
  chapters: { seq: number; title: string | null }[];
  paragraphs: { id: number; seq: number; text: string; tokens: TokenTuple[] }[];
  illustrations?: Illustration[];
  lemmas: Record<string, Lemma>;
  senses: Record<string, Sense>;
  words: Record<string, WordState>;
  question: string | null;
  /** the chapter's question, to answer at the end of the chapter (null: none) */
  chapter_questions?: ChapterQuestion[];
  progress: null | { last_chapter: number; last_paragraph: number; chapters_done: number[] };
};

export type QuizItem = {
  id: number;
  seq: number;
  type: "meaning" | "cloze" | "definition" | "dictation";
  prompt: { word?: string; sentence?: string; definition?: string; say?: string; hint?: string | null;
            choices?: string[]; retry?: boolean };
  answered: boolean;
  correct: boolean | null;
};
export type Quiz = {
  id: number; week_of: string; status: "open" | "done"; lang: Lang; items: QuizItem[];
  summary: { total: number; correct: number; gold: string[]; practice: string[] };
};
export type AnswerResult = {
  correct: boolean; answer: string; hint: string | null; sentence: string | null; familiarity: number | null;
  left: number; already: boolean;
};
export type BagWord = {
  lemma_id: number; lemma: string; pos: string; gender: string | null; ipa: string | null; lang: Lang;
  group: "new" | "learning" | "mastered" | "known"; familiarity: number; lookups: number; due: string | null;
  definition: string | null; gloss: string | null; sentence: string | null; surface: string | null;
};

/** Model answer and rubric of a question: sent only once the child has answered it. */
/** A passage of the book that holds the answer: words copied exactly from one paragraph of that chapter. */
export type Evidence = { chapter: number; quote: string };
export type AnswerKey = { model_answer: string | null; must_answer: string | null; avoid: string | null;
  evidence?: Evidence[];
  correct?: string /* closed questions: the right option */ };
export type Question = {
  id: number; kind: "open" | "choice" | "writing"; prompt: string;
  /** closed questions (multiple choice, vrai/faux): the options; one try, marked at once */
  choices: string[] | null;
  chapter: null | { seq: number; title: string | null };
  skill: string | null; points: number | null;
  answer: null | { body: string; submitted_at: string };
  key: AnswerKey | null;
  /** Latest mark (by Claude or a parent); for_latest=false: it was for an earlier version of her answer. */
  grade: null | { score: number; points: number; feedback: string | null; for_latest: boolean };
};
export type ChapterQuestion = Omit<Question, "chapter">;
export type ChildAnswer = AnswerKey & {
  question_id: number; article: { id: number; title: string; lang: Lang }; chapter_seq: number | null;
  kind: string; prompt: string; choices: string[] | null; skill: string | null; points: number | null;
  answer_id: number; body: string; submitted_at: string; versions: number;
  grade: null | { score: number; points: number; feedback: string | null; by: string | null };
};
export type Grade = { answer_id: number; score: number; feedback: string };
export type GradingExport = { format: string; child: string; instructions: string; answers: unknown[] };

export type ChildReport = {
  child: { id: number; display_name: string };
  lang: Lang;
  bag: { new: number; learning: number; mastered: number; known: number; due_soon: number };
  weeks: {
    week: string; taps: number; words: number; unknown: number; active_days: number; minutes: number;
    defi: null | { status: string; questions: number; answered: number; correct: number };
  }[];
  hard_words: {
    lemma: string; pos: string; lookups: number; lapses: number; familiarity: number; errors: number; asked: number;
    definition: string | null; gloss: string | null; sentence: string | null; surface: string | null; since: string;
  }[];
  days: { day: string; minutes: number; taps: number; words: number; unknown: number; defi: boolean;
          books: { id: number; title: string; minutes: number }[] }[];
  books: { id: number; title: string; chapters_done: number; chapters: number; last_chapter: number; minutes: number;
           finished: boolean; started: string; lookups: number }[];
};

export type QuestionStats = { questions: number; answered: number; graded: number; score: number; points: number };
export type ChapterReport = {
  book: { id: number; title: string; lang: Lang; chapters: number };
  chapter: { seq: number; title: string | null; done: boolean; words: number; minutes: number };
  days: { day: string; minutes: number }[];
  words: { lemma: string; taps: number; unknown: number; familiarity: number | null; status: string | null;
           definition: string | null; gloss: string | null; sentence: string | null; surface: string | null; first_at: string }[];
  questions: QuestionStats;
};
export type BookReport = {
  book: { id: number; title: string; lang: Lang; chapters_done: number; chapters: number; last_chapter: number;
          minutes: number; finished: boolean; started: string };
  chapters: { seq: number; title: string | null; done: boolean; taps: number; words: number; minutes: number;
    questions: QuestionStats }[];
  days: { day: string; minutes: number }[];
  words: { lemma: string; taps: number; unknown: number; chapter: number; familiarity: number | null; status: string | null;
           definition: string | null; gloss: string | null; sentence: string | null; surface: string | null }[];
  questions: { questions: number; answered: number; graded: number; score: number; points: number };
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown, keepalive = false): Promise<T> {
  // Relative URL ("api/..."): resolves to /api/... on port 8090 and to /lecture/api/... behind the gateway.
  const res = await fetch(`api${path}`, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    keepalive,
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      msg = (await res.json()).detail ?? msg;
    } catch {
      /* not JSON */
    }
    if (res.status === 401) window.dispatchEvent(new Event("lm:unauthorized"));
    throw new ApiError(res.status, typeof msg === "string" ? msg : "Erreur");
  }
  return res.json() as Promise<T>;
}

export const api = {
  me: () => call<Me>("GET", "/me"),
  login: (username: string, password: string) => call<Me>("POST", "/auth/login", { username, password }),
  logout: () => call<{ ok: boolean }>("POST", "/auth/logout"),
  articles: () => call<ArticleCard[]>("GET", "/articles"),
  chapter: (articleId: number, seq: number) => call<ChapterData>("GET", `/articles/${articleId}/chapters/${seq}`),
  progress: (articleId: number, chapter: number, paragraph: number, seconds: number, keepalive = false,
             readChapter?: number) =>
    call("PUT", `/progress/${articleId}`, { chapter, paragraph, seconds, read_chapter: readChapter }, keepalive),
  complete: (chapterId: number, openedAt: string) =>
    call<{ next_seq: number | null; exposures: number; finished: boolean; chapters_done: number[] }>(
      "POST", `/chapters/${chapterId}/complete`, { opened_at: openedAt }),
  quiz: (lang: Lang) => call<{ quiz: Quiz | null; message?: string }>("GET", `/quiz/current?lang=${lang}`),
  answer: (itemId: number, response: string, responseMs: number) =>
    call<AnswerResult>("POST", `/quiz/items/${itemId}/answer`, { response, response_ms: responseMs }),
  words: (lang: Lang) => call<BagWord[]>("GET", `/words?lang=${lang}`),
  removeWord: (lemmaId: number) => call("DELETE", `/words/${lemmaId}`),
  restoreWord: (lemmaId: number, status: "learning" | "known") =>
    call("POST", `/words/${lemmaId}/restore`, { status }),
  children: () => call<{ id: number; username: string; display_name: string }[]>("GET", "/parent/children"),
  myReport: (lang: Lang, weeks = 8) => call<ChildReport>("GET", `/me/report?weeks=${weeks}&lang=${lang}`),
  report: (childId: number, lang: Lang, weeks = 8) =>
    call<ChildReport>("GET", `/parent/children/${childId}/report?weeks=${weeks}&lang=${lang}`),
  questions: (articleId: number) =>
    call<{ article: { id: number; title: string; lang: Lang }; chapters: { seq: number; title: string | null }[];
           questions: Question[];
           /** waiting for her to finish these chapters (seqs) / the whole text (count of end questions) */
           locked: { chapters: number[]; end: number } }>("GET", `/articles/${articleId}/questions`),
  saveAnswer: (questionId: number, body: string) =>
    call<{ answer: { body: string; submitted_at: string }; key: AnswerKey; grade: Question["grade"] }>(
      "POST", `/questions/${questionId}/answer`, { body }),
  gradingExport: (childId: number, regrade = false) =>
    call<GradingExport>("GET", `/parent/children/${childId}/grading-export${regrade ? "?regrade=true" : ""}`),
  importGrades: (grades: Grade[]) => call<{ graded: number }>("POST", "/parent/grades", { grades }),
  /** one book in detail: a parent asks about a child, a child (childId null) about herself */
  book: (childId: number | null, articleId: number) =>
    call<BookReport>("GET", childId === null ? `/me/books/${articleId}` : `/parent/children/${childId}/books/${articleId}`),
  chapterReport: (childId: number | null, articleId: number, seq: number) =>
    call<ChapterReport>("GET", childId === null ? `/me/books/${articleId}/chapters/${seq}`
      : `/parent/children/${childId}/books/${articleId}/chapters/${seq}`),
  childAnswers: (childId: number) => call<ChildAnswer[]>("GET", `/parent/children/${childId}/answers`),
  conjugation: (lemmaId: number) => call<Conjugation>("GET", `/lemmas/${lemmaId}/conjugation`),
  lookups: (events: LookupEvent[], keepalive = false) =>
    call<{ accepted: string[]; duplicate: string[]; rejected: string[] }>("POST", "/lookups", { events }, keepalive),
};

export type LookupEvent = {
  id: string;
  token_id: number;
  self_rating: "unknown" | "vague" | "known";
  dwell_ms: number;
  at: string;
};
