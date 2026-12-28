# Lecture Magique — 给 Claude Code 的工作说明

家用阅读网站，给 11 岁的 Grace（以后可能多几个孩子账号）用：读法语书（也有英语书）、点词查词典、后台记录每个词的熟悉度、每周 défi 复习、读完答理解题，家长在 Suivi 看进度。

- 功能现状和每个功能怎么工作：`README.md`（开头的 **Done / Not yet** 是最新的范围）。
- Mac 上的安装、部署和导入步骤：`SETUP.md`。
- 最初的设计：`docs/DESIGN.md`（早期写的，和代码或本文件冲突时以代码和本文件为准）。
- 每周准备新书、批改答案：用 skill `lecture-magique-weekly`（`.claude/skills/lecture-magique-weekly/SKILL.md`）。

## 已定的决定

- 后端：Python 3.12 + FastAPI + SQLAlchemy `text()`，迁移用 Alembic，包管理用 `uv`。
- 数据库：Mac 上现有 Postgres 的 `postgres` 库（记账数据在其中的 `family_budget` schema），本应用只用 schema `lecture`。应用用专用角色 `lecture_app` 连接，**不得访问其他 schema**（尤其是 `family_budget`）。
- 所有 SQL 都显式加 `lecture.` 前缀（连接上也设了 `search_path=lecture`），不要依赖默认的 `public`。
- 前端：React 18 + Vite + TypeScript，hash 路由（`#/lire/…`），构建产物由 FastAPI 作为静态文件提供（单进程）。偏好设置存 localStorage（`usePref`）。
- 设备：iPad（Safari）+ 学校发的 Chromebook（Chrome），手机也要能用。只在家里内网用，**http，不做 PWA / service worker**。
- 词典：法语释义 Petit Robert 2007（`importer/robert.py`，读 `.ld2`）；法语变位、词形和英文释义来自法语 Wiktionary（`importer/wiktionary.py`）；英语书用英文 Wiktionary（`importer/wiktionary_en.py`，词条 `lang='en'`）。两种语言的词条不混用（`lemma`、`article`、`quiz` 都有 `lang` 列）。
- 部署：Mac Studio，launchd 开机自启，地址 `http://mac-studio-sunrya.local:12999/lecture/#/`，代码在 `~/Projects/codetree/src/lecture-magique`。

## 版权与数据（硬性规则）

- Petit Robert 是商业词典。`.ld2` 文件、`robert.jsonl` 以及任何从它导出的数据**都不能提交到 git**，也不能放进测试 fixture。词典路径用环境变量 `ROBERT_LD2_PATH` 传入。
- 书的原文、图片、题目和打包好的 zip 都放在 git 忽略的 `content/` 里（书有版权，只限家用），**绝不提交**。给 Ryan 的 zip 放在 scratchpad 里发给他。
- 测试只用自己写的几个假词条，或公有领域文本。
- 孩子账号只存显示名和学习记录，不存年龄、学校、邮箱。
- 点词事件日志 `lookup_event` 只追加、不能丢：FSRS 状态是从它回放出来的。

## 测试和本地开发

- 测试连独立的测试库（`TEST_DATABASE_URL`，例如 `lecture_test`），**绝不能连正式库**。`backend/tests/conftest.py` 遇到名为 `postgres` 的库或含 `family_budget` schema 的库会直接拒绝运行，不要绕过它。
- 云端容器里：`service postgresql start`，建好 `lecture_test` 和开发用的 `lecture_dev` 库，然后在 `backend/` 下：
  ```bash
  TEST_DATABASE_URL=postgresql+psycopg://postgres:test@localhost:5432/lecture_test uv run pytest -q
  ```
  前端在 `frontend/` 下 `npm ci && npx tsc --noEmit && npm run build`。
- 想在浏览器里看效果：开发库跑迁移，用 `python -m app.cli create-user` 建账号，用 `uvicorn app.main:app --port 8090` 起服务，再用 Playwright 截图（iPad、手机、桌面都看一下）。截图放 scratchpad，不要放进仓库。

## Mac 上的常用命令（给 Ryan 的）

Claude 在云端，碰不到 Mac；要 Ryan 在 Mac 上执行的命令，写成完整的可复制命令。

| 做什么 | 命令 |
|---|---|
| 合并 PR 后更新网站（构建前端 + 迁移 + 重启） | `cd ~/Projects/codetree/src/lecture-magique && git pull && deploy/deploy.sh` |
| 导入每周的书（检查、导入草稿、问是否发布） | `tools/weekly.sh ~/Downloads/<book>-week.zip` |
| 导入英文词典（只需一次，约 5 分钟） | `cd backend && uv run python -m importer.wiktionary_en` |
| 词典更新后重新匹配已导入的书（保留她的点词和进度） | `cd backend && uv run python -m importer.article rematch` |
| 查英文词典是否已导入 | `cd backend && uv run python -c "from app.db import get_engine; from sqlalchemy import text; c=get_engine().connect(); print(c.execute(text(\"select count(*) from lecture.lemma where lang='en'\")).scalar())"` |

英文书点词时卡片显示 "This word isn't in the dictionary yet"：先查上面那个数（应该约 55 万）。是 0 就导入英文词典，再 rematch。

## 工作方式

- 碰到会影响数据模型的改动（新表、新列、改约束），**先停下来问 Ryan**；纯实现细节自己决定，在 commit / PR 里写明。新迁移放 `backend/migrations/versions/`，编号接着往下排。
- commit 信息用英文。只有 Ryan 要求时才开 PR。
- 改了功能就顺手更新 `README.md`（必要时 `SETUP.md`），保持 **Done / Not yet** 准确。
- 测试和 `tsc` 都过了再推送。
- 还没做的（见 README 的 **Not yet**）：大模型选词义；第三期的开放题和写作自动批改（目前是导出给 Claude 批改，再把分数贴回 Suivi）。
