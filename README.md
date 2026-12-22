# codetree

A collection of personal projects and experiments.

## Projects

### Budget Advisor

An AI-powered personal finance advisor that analyzes budget data and provides weekly financial advice.

- **Location**: `budget-advisor/`
- **Status**: PostgreSQL MCP Server implemented
- **Tech Stack**: Ollama, PostgreSQL, MCP, Email/SMS

See [budget-advisor/README.md](budget-advisor/README.md) for more details. Includes `budget-dashboard/`, a Streamlit page for browsing the expense/income data, uploading receipts, and building pivot-table style summaries — see [budget-advisor/budget-dashboard/README.md](budget-advisor/budget-dashboard/README.md).

### Obsidian Vault Embedding & Retrieval Service

A standalone service that embeds an Obsidian vault into pgvector so multiple AI clients (Zed, Claude Desktop, others) can semantically search it via MCP instead of each building their own index. Indexer (watch/chunk/embed/upsert), a FastAPI query service, and a thin stdio MCP wrapper exposing `search_vault` / `get_note`.

- **Location**: `obsidian-vault-retrieval/`
- **Status**: Scaffolded — chunker/hashing unit-tested, indexer/API/MCP wiring not yet run against a live Postgres + LM Studio
- **Tech Stack**: Python, FastAPI, Postgres/pgvector, MCP

See [obsidian-vault-retrieval/README.md](obsidian-vault-retrieval/README.md) for more details. Distinct from `obsidian-mcp-server/`, which wraps Obsidian's Local REST API plugin for live CRUD + keyword search rather than semantic search over an embedded index.

### Talent vs Luck

A code implementation of the agent-based model from Pluchino, Biondo &
Rapisarda (2018), *"Talent vs. Luck: The Role of Randomness in Success and
Failure"* (arXiv:1802.07068) — normally-distributed talent plus random
lucky/unlucky events over a 40-year career produces a heavily unequal,
Pareto-like wealth distribution, and the wealthiest agents are usually not
the most talented ones.

- **Location**: `talent-vs-luck/`
- **Status**: Both implementations complete and tested
- **Tech Stack**: Python, NumPy, Pygame, Matplotlib

See [talent-vs-luck/README.md](talent-vs-luck/README.md) for more details.
Includes `simulation/`, a fully vectorized NumPy Monte Carlo model for fast
batch statistics, and `spatial_sim/`, a Pygame recreation of the paper's
literal 2D grid mechanic with a live dashboard where you can click any
agent to inspect it. Both save a numeric JSON report and a self-contained,
interactive HTML report letting you browse any agent's full life story.

### Story Forge

An AI-assisted novel writing tool structured like a software project: a story bible
(the Epic) breaks down into chapter briefs (Jira-style tickets with requirements,
acceptance criteria, and considerations), worked through detail by detail using
lenses — focused prompts for 5W1H, character voice, transitions, contrast,
foreshadowing, pacing, dialogue, setting, and continuity — before generating prose.

- **Location**: `story-forge/`
- **Status**: CLI complete and tested (init/bible/character/chapter/status/config flows), against both the Anthropic API and a local Ollama model
- **Tech Stack**: Python, Typer, Jinja2, Anthropic SDK, Ollama (pluggable LLM backend)

See [story-forge/README.md](story-forge/README.md) for more details. Projects live as
plain YAML/Markdown under `story-forge/projects/<slug>/`, so they're human-readable
and git-diffable.

### Math Contest Lab (MathCompetition)

Weekly math-contest prep (CJMC / Gauss level) turned into interactive, kid-friendly web pages: hands-on labs (sliders,
simulators, predict-then-check games), guided worked examples where the child answers every step, and a practice/homework
engine with hint ladders, "trap" explanations for wrong answers, stars, XP and skill badges. Each week is a folder under
`weeks/` and is auto-discovered by the server, so adding next week's material is just adding a folder.

- **Location**: `MathCompetition/`
- **Status**: Weeks 7–15, AQJM sample papers and timed past exams (CJMC 2021/2024/2026, Gauss 2025 Gr. 7, AMC 8 2022/2025). Week 8 (Rates, Ratio, Percent & Mean) — 4 concept explorers + 14 labs, 14 exercise-bank + 3 boss questions, 6 homework + 1 optional; tested in headless Chromium
- **Tech Stack**: Python 3 standard library (optional `psycopg` + `argon2-cffi` for child/parent profiles, shared with Lecture Magique, in Postgres), vanilla HTML/CSS/JS

See [MathCompetition/README.md](MathCompetition/README.md) for how to run it and add a week, and
[MathCompetition/CLAUDE.md](MathCompetition/CLAUDE.md) for the authoring playbook used to convert each week's PDFs.

### Lecture Magique

A home French reading site for a child: read an article chapter by chapter, tap any word for its Petit Robert
definition (lemma, IPA, examples, read-aloud), and every tap is logged so word familiarity can be tracked (phase 2 adds
FSRS review quizzes). Works on iPad Safari and a Chromebook on the home network.

- **Location**: `lecture-magique/`
- **Status**: Phase 1 (read, tap, record) complete — schema, dictionary and article importers, auth, API, React reader; 24 backend tests + browser checks
- **Tech Stack**: Python (FastAPI, spaCy, Alembic), Postgres, React + Vite + TypeScript

See [lecture-magique/README.md](lecture-magique/README.md) for setup and the weekly article workflow.

### Fund Accounting Academy

A self-paced training website for fund accountants: 13 modules from fund structures and NAV mechanics to investor accounting,
fees/waterfalls and audit, a dedicated **Advent Geneva** track (mental model, daily/month-end workflow, reports and
troubleshooting), calculators (accrued interest, performance fee with HWM/hurdle, waterfall, IRR/TVPI, journal-entry trainer),
a glossary, and a quiz per module.

- **Location**: `fund-accounting-academy/`
- **Status**: All 13 modules, tools and quizzes written; calculator logic unit-tested; pages checked in a browser
- **Tech Stack**: Static HTML/CSS/vanilla JS, no build step (optional Python static server)

See [fund-accounting-academy/README.md](fund-accounting-academy/README.md) for more details.

### Hosting Gateway

One Caddy gateway that serves several projects from one machine and one address on paths (`/fund/`, `/math/`, `/notes/`, `/budget/`),
plus a portal page. Includes the Streamlit family budget dashboard (behind the same login) and a Quartz-based publisher for the family Obsidian vault (password-protected) and a launchd job.

- **Location**: `hosting/`
- **Status**: Config and scripts written; not yet run end to end (Caddy not installed when written)
- **Tech Stack**: Caddy, Quartz, bash

See [hosting/README.md](hosting/README.md) for setup and the options for reaching it from outside your home network.

## Structure

Each subdirectory contains a self-contained project with its own documentation and dependencies.