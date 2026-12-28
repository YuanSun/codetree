# 私募基金会计 70 问

A static study site (served at `/simu/` by the hosting gateway) built from the handbook 《私募基金会计实务疑难问题解答》:
70 questions in 8 chapters.

- **Search:** full text, several words at once, aliases (`carry` / 超额收益分成), and a closest-match fallback for whole sentences. Press `/` to focus.
- **Each question:** the full original text, its source (chapter, question, page in the original), cited laws, related concepts and questions, and a self-check.
- **Test:** 76 single-choice questions by chapter, practice or mock-exam mode, a wrong-answer list and score history. Also flashcards.
- **Original file:** the Word document is served next to the site for reference.
- **校注:** where the handbook is outdated or debatable, a note marked as *not original text* says so, with links.

Progress is stored in the browser; copy it from the home page to move it to another device.

This repository is public, so the handbook's text and the Word file are **not** committed (`content/` and the built site are git-ignored).
Build on the gateway machine, standard library only:

```bash
python3 extract.py "/path/to/私募基金会计实务疑难问题解答.docx"   # writes content/
python3 build.py                                                  # writes ../hosting/sites/simu
node --test tests/core.test.js
```

## Editing

| File | What |
|---|---|
| `data/quiz.json` | `[question id, stem, [right answer, three wrong ones], explanation]`. The page shuffles the options. Add new items at the end: saved answers are keyed by position within a question. |
| `data/terms.json` | `[concept, [aliases]]`. `build.py` finds the questions that mention each one and links related concepts. |
| `data/notes.json` | Editor's notes and their sources. |
| `assets/core.js` | Search, quiz selection and grading (no DOM, covered by the tests). |

`python3 build.py --single page.html` writes one self-contained page without the Word file.
