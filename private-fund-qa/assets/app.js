/* The page. DATA (data.js) is built from the handbook; Core (core.js) holds search and quiz logic.
   Routes are plain fragments: #home #ch-1 #q-1-1 #terms #term-3 #laws #law-3 #test #cards #me.
   Progress lives in localStorage and, once signed in, also on the Hub (sync.js merges, server.py stores). */
{
  const KEY = "simu-qa-v1";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CN = "一二三四五六七八九十";
  const STATE = ["未学", "模糊", "掌握"];

  const chapters = DATA.chapters, laws = DATA.laws, terms = DATA.terms, quiz = DATA.quiz;
  const chById = Object.fromEntries(chapters.map((c) => [c.id, c]));
  const questions = chapters.flatMap((c) => c.questions.map((q) => Object.assign(q, { ch: c.id, notes: DATA.notes.items.filter((n) => n.q.includes(q.id)) })));
  questions.forEach((q) => { q.note = q.notes.map((n) => n.text).join("\n"); });
  const qById = Object.fromEntries(questions.map((q) => [q.id, q]));
  const quizById = Object.fromEntries(quiz.map((x) => [x.id, x]));
  const index = Core.makeIndex(questions), lexicon = Core.makeLexicon(terms, DATA.synonyms, DATA.pinyin);
  let asked = "";      /* the search on the results page */
  try { asked = sessionStorage.getItem(KEY + "-asked") || ""; } catch (e) { /* ignore */ }

  /* ---------- saved progress: k = question state, a = quiz answers, run = test in progress, hist = finished tests, s = when a question was last opened ---------- */
  const clean = (p) => {
    const b = Object.assign(Sync.blank(), p && typeof p === "object" ? p : {});
    if (b.run && !(Array.isArray(b.run.items) && b.run.items.length && b.run.items.every((x) => quizById[x.id]))) b.run = null;
    if (!Array.isArray(b.hist)) b.hist = [];
    if (Array.isArray(b.seen)) b.seen.forEach((id, n) => { b.s[id] = b.s[id] || 100 - n; });      /* the older format: a plain list, newest first */
    delete b.seen;
    return b;
  };
  const seen = () => Object.keys(P.s).filter((id) => qById[id]).sort((a, b) => P.s[b] - P.s[a]);
  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
  const write = (key, v) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } };
  /* One copy per person, so a shared browser keeps people apart; KEY itself is the signed-out copy. */
  const slot = (who) => KEY + (who ? "-u" + who.id : "");
  function open(who) {
    const raw = read(slot(who)), st0 = Sync.empty();
    if (raw && raw.rows && raw.dirty) return raw;
    if (raw && typeof raw === "object") Sync.update(st0, clean(raw), 1);      /* saved before accounts existed */
    return st0;
  }
  let me = DATA.sync ? read(KEY + "-me") : null, store = open(me), P = clean(Sync.fromRows(store.rows));
  let skew = 0, pushTimer = 0;      /* skew = server clock minus this device's */
  const now = () => Date.now() + skew;
  const save = () => {
    Sync.update(store, P, now()); write(slot(me), store);
    if (me) { clearTimeout(pushTimer); pushTimer = setTimeout(sync, 1000); }
  };
  const wipe = () => { Sync.reset(store, now()); P = Sync.blank(); save(); };
  const record = (id, right) => {
    const r = P.a[id] = P.a[id] || { n: 0, ok: 0, last: 0 };
    r.n++; r.last = right ? 1 : 0; if (right) r.ok++;
  };
  const wrongCount = () => quiz.filter((x) => P.a[x.id] && !P.a[x.id].last).length;

  /* ---------- small pieces ---------- */
  const st = (q) => P.k[q.id] || 0;
  const badge = (q) => `<span class="st s${st(q)}">${STATE[st(q)]}</span>`;
  const cite = (q) => `第${CN[q.ch - 1]}章 · 第 ${q.id} 问 · 原文第 ${q.page} 页`;
  const qItem = (q, extra = "") => `<li><span class="no">${q.id}</span><div class="grow"><a href="#q-${q.id}">${esc(q.title)}</a>${extra}</div>${badge(q)}</li>`;
  const termChip = (t) => `<a class="chip" href="#term-${t.id}">${esc(t.term)}</a>`;
  const chStat = (c) => {
    const done = c.questions.filter((q) => st(q) === 2).length;
    return { done, pct: Math.round((100 * done) / c.questions.length) };
  };
  const original = () => DATA.source
    ? `<a class="btn" href="${DATA.source}" download="私募基金会计实务疑难问题解答.docx">下载原始 Word</a>`
    : '<span class="mute">（预览版不带 Word 附件，部署到 Family Hub 后可在此下载）</span>';

  function hl(text, words) {
    /* match on a normalized copy, but only when it lines up with the original character by character */
    const low = Core.norm(text), t = low.length === text.length ? low : text.toLowerCase();
    if (!words.length || t.length !== text.length) return esc(text);
    const on = new Uint8Array(text.length);
    words.forEach((w) => { for (let i = t.indexOf(w); w && i >= 0; i = t.indexOf(w, i + w.length)) on.fill(1, i, i + w.length); });
    let out = "", i = 0;
    while (i < text.length) {
      let j = i;
      while (j < text.length && on[j] === on[i]) j++;
      out += on[i] ? `<mark>${esc(text.slice(i, j))}</mark>` : esc(text.slice(i, j));
      i = j;
    }
    return out;
  }

  function snippet(q, words) {
    const body = q.paras.join(" "), low = Core.norm(body);
    const at = words.map((w) => low.indexOf(w)).filter((i) => i >= 0);
    const from = Math.max(0, (at.length ? Math.min(...at) : 0) - 30);
    return (from ? "…" : "") + hl(body.slice(from, from + 120), words) + "…";
  }

  /* One quiz item. a = chosen option (0 is the right one), show = reveal the answer. */
  function quizCard(x, s, show, label) {
    return `<div class="quiz" data-quiz="${x.id}">${label ? `<div class="mute">${label}</div>` : ""}<div class="stem">${esc(x.stem)}</div>
${s.order.map((o, i) => {
    const cls = show ? (o === 0 ? " right" : o === s.a ? " wrong" : "") : o === s.a ? " sel" : "";
    return `<button type="button" class="opt${cls}" data-o="${o}" aria-pressed="${o === s.a}"${show ? " disabled" : ""}><b>${"ABCD"[i]}</b><span>${esc(x.o[o])}</span></button>`;
  }).join("")}
${show ? `<div class="why"><b class="${s.a === 0 ? "good" : "badc"}">${s.a === 0 ? "答对了。" : s.a === null ? "未作答。" : "答错了。"}</b>${esc(x.why)} <a href="#q-${x.q}">看原文 ${x.q}（第 ${qById[x.q].page} 页）</a></div>` : ""}</div>`;
  }

  /* ---------- views ---------- */
  function home() {
    const done = questions.filter((q) => st(q) === 2).length, tried = quiz.filter((x) => P.a[x.id]);
    const right = tried.filter((x) => P.a[x.id].last).length, next = questions.find((q) => st(q) !== 2);
    return `<section class="hero"><h1>私募基金会计实务 70 问</h1>
<p>用平时说话的方式搜就行：打错同音字、只打拼音或说大白话都可以。也可以做一组题检验自己。</p>
<div class="sbox"><input id="bigq" type="search" placeholder="例如：基金亏了，提成要不要退" aria-label="搜索知识库" role="combobox" aria-expanded="false" aria-controls="drop2" aria-autocomplete="list" autocomplete="off" enterkeyhint="search"><div class="drop" id="drop2" role="listbox" aria-label="搜索建议" hidden></div></div>
<div class="tries">试试：${["上一轮融资价格能不能用", "提成", "高水位", "yjbc", "明股实债", "合伙基金没分钱也要交税吗"].map((t) => `<button type="button" data-ask="${t}">${t}</button>`).join("")}</div>
${seen().length ? `<div class="rec">最近看过：${seen().slice(0, 5).map((id) => `<a href="#q-${id}">${id} ${esc(qById[id].title)}</a>`).join("")}</div>` : ""}
<div class="row"><a class="btn inv" href="#test">${P.run && !P.run.done ? "继续上次测试" : "开始测试"}</a>${next ? `<a class="btn" href="#q-${next.id}">接着读 ${next.id}</a>` : ""}</div>
<div class="figs"><div><b>${done}/${questions.length}</b><span>问已掌握</span></div><div><b>${tried.length}/${quiz.length}</b><span>题已做过</span></div>
<div><b>${tried.length ? Math.round((100 * right) / tried.length) + "%" : "–"}</b><span>最近一次作答正确率</span></div><div><b>${wrongCount()}</b><span>题在错题本</span></div></div></section>
<h2>八章内容</h2>${chapters.map((c) => { const s = chStat(c); return `<a class="chap" href="#ch-${c.id}"><div><h3>第${CN[c.id - 1]}章　${esc(c.title)}</h3><div class="mute">${esc(c.intro)}</div></div>
<div><div class="bar"><i style="width:${s.pct}%"></i></div><div class="mute">掌握 ${s.done}/${c.questions.length}</div></div></a>`; }).join("")}
<h2>原始文件</h2><p class="prose">每一问都保留原文全文，并标注章、问和页码（页码以原文件目录为准）。原文有 ${DATA.notes.items.length} 处需要留意，已在对应条目加了校注（${DATA.notes.checked} 核对）：</p>
<ul class="list">${DATA.notes.items.map((n) => `<li><span class="st s1">${esc(n.level)}</span><div class="grow">${n.q.map((id) => `<a href="#q-${id}">${id} ${esc(qById[id].title)}</a>`).join("<br>")}</div></li>`).join("")}</ul>
<div class="row">${original()}</div>
<h2>进度备份</h2><p class="mute">${me ? "进度已跟随你的账号同步，一般不需要手动备份。“载入”和“清空”会影响你的所有设备。" : `${DATA.sync ? '<a href="#me">登录</a>后进度会在各设备间同步。不登录时，' : ""}进度只存在这个浏览器里；换设备时，复制下面的文字，到新设备粘贴后点“载入”。`}</p>
<textarea id="bk" aria-label="进度数据" spellcheck="false">${esc(JSON.stringify(P))}</textarea>
<div class="row"><button type="button" id="bk-load">载入</button><button type="button" id="bk-reset">清空进度</button><span id="bk-msg" class="mute" role="status"></span></div>`;
  }

  function chapter(id) {
    const c = chById[id];
    if (!c) return missing();
    return `<h1>第${CN[c.id - 1]}章　${esc(c.title)}</h1><p class="prose">${esc(c.intro)}</p>
<div class="row"><button type="button" class="pri" data-start="${c.id}">测试本章（${quiz.filter((x) => qById[x.q].ch === c.id).length} 题）</button></div>
<ul class="list">${c.questions.map((q) => qItem(q)).join("")}</ul>`;
  }

  const related = (q) => {
    const s = {};
    terms.forEach((t) => {
      const me = t.hits.find((h) => h[0] === q.id);
      if (me) t.hits.forEach(([id, w]) => { if (id !== q.id) s[id] = (s[id] || 0) + Math.sqrt(me[1] * w) / t.hits.length; });
    });
    return Object.entries(s).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => qById[id]);
  };

  const inline = {};      /* quiz items shown under a question: option order and choice */
  function question(id) {
    const q = qById[id];
    if (!q) return missing();
    const i = questions.indexOf(q), prev = questions[i - 1], next = questions[i + 1];
    const ts = terms.filter((t) => t.hits.some((h) => h[0] === id)).sort((a, b) => b.hits.find((h) => h[0] === id)[1] - a.hits.find((h) => h[0] === id)[1]).slice(0, 10);
    return `<p class="mute"><a href="#ch-${q.ch}">第${CN[q.ch - 1]}章　${esc(chById[q.ch].title)}</a></p><h1>${q.id}　${esc(q.title)}</h1>
<div class="row" role="group" aria-label="掌握程度">${STATE.map((s, v) => `<button type="button" class="chip" data-st="${v}" aria-pressed="${st(q) === v}">${s}</button>`).join("")}</div>
${q.notes.length ? `<p><button type="button" class="chip" data-sec="note0">这一问有校注：${esc(q.notes.map((n) => n.level).join("、"))}，请和原文一起看</button></p>` : ""}
<h2>原文</h2><div class="prose"><p class="lead">${esc(q.paras[0])}</p>${q.paras.slice(1).map((p) => `<p>${esc(p)}</p>`).join("")}</div>
<div class="cite"><b>原文依据</b><br>${esc(q.basisText)}<div class="chips">${[...new Set(q.basis.map((b) => b.law))].map((l) => `<a class="chip" href="#law-${l}">${esc(laws[l].key)}</a>`).join("")}</div>
<div class="mute">出处：《私募基金会计实务疑难问题解答》${cite(q)}</div></div>
${q.notes.map((n, k) => `<aside class="note" id="note${k}"><b>校注 · ${esc(n.level)}</b>（本站所加，非原文；${DATA.notes.checked} 核对，依据检索到的公开资料，未逐字核对官方原文）<p>${esc(n.text)}</p><p>参考：${n.src.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join("；")}</p></aside>`).join("")}
<h2>自测</h2>${quiz.filter((x) => x.q === id).map((x) => { const s = inline[x.id] = inline[x.id] || { order: Core.shuffle([0, 1, 2, 3]), a: null }; return quizCard(x, s, s.a !== null); }).join("")}
<h2>相关概念</h2><div class="chips">${ts.map(termChip).join("") || '<span class="mute">无</span>'}</div>
<h2>相关问题</h2><ul class="list">${related(q).map((r) => qItem(r)).join("")}</ul>
<div class="row">${prev ? `<a class="btn" href="#q-${prev.id}">上一问 ${prev.id}</a>` : ""}${next ? `<a class="btn" href="#q-${next.id}">下一问 ${next.id}</a>` : ""}</div>`;
  }

  function graph(t) {
    const nb = t.rel, W = 680, H = 400, cx = W / 2, cy = H / 2;
    return `<svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="与${esc(t.term)}相关的概念">${nb.map((id, i) => {
      const a = (2 * Math.PI * i) / nb.length - Math.PI / 2, x = cx + 240 * Math.cos(a), y = cy + 150 * Math.sin(a);
      return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/><a href="#term-${id}"><circle cx="${x}" cy="${y}" r="6"/><text x="${x}" y="${y + (y < cy ? -13 : 24)}" text-anchor="middle">${esc(terms[id].term)}</text></a>`;
    }).join("")}<rect x="${cx - t.term.length * 10 - 10}" y="${cy - 19}" width="${t.term.length * 20 + 20}" height="38" rx="19" fill="var(--bg)" stroke="var(--brand)" stroke-width="2"/><text class="hub" x="${cx}" y="${cy + 6}" text-anchor="middle">${esc(t.term)}</text></svg>`;
  }

  function term(id) {
    const t = terms[+id];
    if (!t) return missing();
    return `<p class="mute"><a href="#terms">全部概念</a></p><h1>${esc(t.term)}</h1>${t.alias.length ? `<p class="mute">也写作或涉及：${t.alias.map(esc).join("、")}</p>` : ""}
<h2>在哪里讲到（相关度从高到低）</h2><ul class="list">${t.hits.map(([q]) => qItem(qById[q], `<div class="mute">${snippet(qById[q], [t.term, ...t.alias].map(Core.norm))}<br>${cite(qById[q])}</div>`)).join("")}</ul>
${t.rel.length ? `<h2>关联概念</h2>${t.rel.length > 2 ? graph(t) : ""}<div class="chips">${t.rel.map((r) => termChip(terms[r])).join("")}</div>` : ""}`;
  }

  const termList = () => `<h1>概念</h1><p class="mute">${terms.length} 个概念，数字是讲到它的问题数。</p>${chapters.map((c) => {
    const ts = terms.filter((t) => qById[t.hits[0][0]].ch === c.id);
    return ts.length ? `<h2>${esc(c.title)}</h2><div class="chips">${ts.map((t) => `<a class="chip" href="#term-${t.id}">${esc(t.term)}&nbsp;<span class="mute">${t.hits.length}</span></a>`).join("")}</div>` : "";
  }).join("")}`;

  const lawQs = (l) => questions.filter((q) => q.basis.some((b) => b.law === l.id));
  const lawList = () => `<h1>法规索引</h1><p class="mute">按被引用次数排序。条文以现行有效文本为准。</p><ul class="list">${laws.slice().sort((a, b) => lawQs(b).length - lawQs(a).length).map((l) => `<li><div class="grow"><a href="#law-${l.id}">${esc(l.name)}</a></div><span class="st">${lawQs(l).length} 问引用</span></li>`).join("")}</ul>`;
  function law(id) {
    const l = laws[+id];
    if (!l) return missing();
    return `<p class="mute"><a href="#laws">法规索引</a></p><h1>${esc(l.name)}</h1>
${l.points.length ? `<h2>原文附录中的条文要点</h2><table>${l.points.map(([a, p]) => `<tr><td>${esc(a)}</td><td>${esc(p)}</td></tr>`).join("")}</table>` : ""}
<h2>引用它的问题</h2><ul class="list">${lawQs(l).map((q) => qItem(q, `<div class="mute">${esc(q.basis.filter((b) => b.law === l.id).map((b) => b.art).filter(Boolean).join("；"))}</div>`)).join("") || "<li>只出现在附录</li>"}</ul>`;
  }

  /* ---------- test ---------- */
  const opt = { chapters: [], source: "all", count: 10, mode: "practice" };
  const seg = (name, items) => `<div class="chips">${items.map(([v, t]) => `<button type="button" class="chip" data-opt="${name}" data-v="${v}" aria-pressed="${name === "chapters" ? opt.chapters.includes(v) : opt[name] === v}">${t}</button>`).join("")}</div>`;
  function test() {
    const R = P.run;
    if (R && R.done) return result(R);
    if (R) {
      const x = R.items[R.i], item = quizById[x.id], last = R.i === R.items.length - 1, left = R.items.filter((y) => y.a === null).length;
      const show = R.mode === "practice" && x.a !== null;
      return `<h1>${R.mode === "practice" ? "练习" : "模拟考试"}　${R.i + 1} / ${R.items.length}</h1><div class="bar"><i style="width:${(100 * (R.items.length - left)) / R.items.length}%"></i></div>
${quizCard(item, x, show, `${esc(chById[qById[item.q].ch].title)}`)}
<div class="row"><button type="button" data-go="-1"${R.i ? "" : " disabled"}>上一题</button>${last ? "" : `<button type="button" class="${x.a === null ? "" : "pri"}" data-go="1">下一题</button>`}
<button type="button" id="submit" class="${last ? "pri" : ""}">交卷${left ? `（还有 ${left} 题未答）` : ""}</button><button type="button" id="quit">放弃</button></div>`;
    }
    const n = Core.pick(quiz, P.a, Object.assign({}, opt, { count: 0 })).length;
    return `<h1>测试</h1><p class="prose">共 ${quiz.length} 道单选题，每一问至少一题，含计算题。选项每次随机排列。</p>
<fieldset><legend>范围（不选就是全部）</legend>${seg("chapters", chapters.map((c) => [c.id, esc(c.title)]))}</fieldset>
<fieldset><legend>题目来源</legend>${seg("source", [["all", "全部"], ["new", "没做过的"], ["wrong", `错题本（${wrongCount()}）`]])}</fieldset>
<fieldset><legend>题数</legend>${seg("count", [[10, "10 题"], [20, "20 题"], [0, "不限"]])}</fieldset>
<fieldset><legend>方式</legend>${seg("mode", [["practice", "练习：答完立刻看解析"], ["exam", "模拟考试：交卷后看解析"]])}</fieldset>
<button type="button" class="pri" id="begin"${n ? "" : " disabled"}>${n ? `开始（${opt.count ? Math.min(opt.count, n) : n} 题）` : "这个范围没有题"}</button>
${P.hist.length ? `<h2>最近成绩</h2><table>${P.hist.slice(-8).reverse().map((h) => `<tr><td>${esc(h.d)}</td><td>${h.mode === "exam" ? "模拟考试" : "练习"}</td><td>${+h.ok} / ${+h.n}（${Math.round((100 * h.ok) / h.n)}%）</td></tr>`).join("")}</table>` : ""}`;
  }
  function result(R) {
    const g = Core.grade(R), bad = R.items.filter((x) => x.a !== 0);
    return `<h1>${g.pct}%：答对 ${g.ok} / ${g.n} 题</h1>
<h2>各章表现</h2>${Object.entries(g.by).map(([c, r]) => `<div class="chap"><h3>${esc(chById[c].title)}</h3><div><div class="bar"><i style="width:${(100 * r.ok) / r.n}%"></i></div><div class="mute">${r.ok}/${r.n}</div></div></div>`).join("")}
<div class="row">${bad.length ? '<button type="button" class="pri" id="retry">重做这些错题</button>' : ""}<button type="button" id="again">新的测试</button></div>
<h2>${bad.length ? `错题和未答（${bad.length}）` : "全部答对"}</h2>${bad.map((x) => quizCard(quizById[x.id], x, true)).join("")}`;
  }
  function start(items, mode) { P.run = Core.newRun(items, mode); save(); go("test"); }

  /* ---------- flashcards ---------- */
  const deck = { ids: null, i: 0, open: false, ch: 0 };
  function deal() {
    const pool = questions.filter((q) => !deck.ch || q.ch === deck.ch);
    deck.ids = [1, 0, 2].flatMap((v) => Core.shuffle(pool.filter((q) => st(q) === v))).map((q) => q.id);
    deck.i = 0; deck.open = false;
  }
  function cards() {
    if (!deck.ids) deal();
    const q = qById[deck.ids[deck.i]];
    const pickCh = `<div class="chips"><button type="button" class="chip" data-deck="0" aria-pressed="${!deck.ch}">全部</button>${chapters.map((c) => `<button type="button" class="chip" data-deck="${c.id}" aria-pressed="${deck.ch === c.id}">${esc(c.title)}</button>`).join("")}</div>`;
    if (!q) return `<h1>速记卡</h1>${pickCh}<div class="flash"><div class="t">这一组看完了。</div></div><div class="row"><button type="button" class="pri" id="redeal">再来一轮</button></div>`;
    return `<h1>速记卡</h1>${pickCh}<p class="mute">第 ${deck.i + 1} / ${deck.ids.length} 张，先出“模糊”，再出“未学”。</p>
<div class="flash"><div class="mute">${q.id}</div><div class="t">${esc(q.title)}</div>${deck.open ? `<p style="margin-top:18px">${esc(q.paras[0])}</p>${q.notes.length ? '<p class="note">这一问有校注，请点开原文查看。</p>' : ""}<a href="#q-${q.id}">看原文（第 ${q.page} 页）</a>` : ""}</div>
<div class="row">${deck.open ? '<button type="button" data-know="1">模糊</button><button type="button" class="pri" data-know="2">掌握</button>' : '<button type="button" class="pri" id="flip">看结论</button>'}<button type="button" id="skip">跳过</button></div>`;
  }

  /* ---------- search ---------- */
  const find = (text) => Core.search(index, text, lexicon);
  const fixNote = (r) => r.fixes.length ? `没有“${esc(r.fixes.map((f) => f.from).join("、"))}”，已按“<b>${esc(r.fixes.map((f) => f.to).join("、"))}</b>”搜索` : "";
  function search() {
    if (!asked) return `<h1>搜索</h1><p>在上方输入要找的内容。</p>`;
    const r = find(asked), w = Core.norm(asked);
    const ls = laws.filter((l) => Core.norm(l.name).includes(w)).slice(0, 6);
    return `<h1>“${esc(asked)}”的搜索结果</h1>${r.fixes.length ? `<p class="note">${fixNote(r)}。</p>` : ""}
${r.terms.length ? `<h2>概念</h2><div class="chips">${r.terms.slice(0, 12).map((i) => termChip(terms[i])).join("")}</div>` : ""}
${ls.length ? `<h2>法规</h2><div class="chips">${ls.map((l) => `<a class="chip" href="#law-${l.id}">${esc(l.name)}</a>`).join("")}</div>` : ""}
<h2>问答（${r.hits.length}）</h2>${r.loose && r.hits.length ? '<p class="mute">没有完全匹配，以下是最接近的。</p>' : ""}
${r.hits.length ? `<ul class="list">${r.hits.map((h) => { const q = qById[h.id]; return `<li><span class="no">${q.id}</span><div class="grow"><a href="#q-${q.id}">${hl(q.title, r.words)}</a><div>${snippet(q, r.words)}</div><div class="mute">${cite(q)}</div></div>${badge(q)}</li>`; }).join("")}</ul>` : "<p>没有找到。换个更短的词试试，例如“估值”“赎回费”。</p>"}`;
  }
  function ask(text) {
    asked = text.trim();
    if (!asked) return;
    try { sessionStorage.setItem(KEY + "-asked", asked); } catch (e) { /* ignore */ }
    go("search");
  }

  /* Suggestions under a search box: concepts, then questions (the other way round for a whole sentence). Arrow keys move, Enter opens, Esc closes. */
  const box = (input) => $(".drop", input.closest(".sbox"));
  function closeDrop(input) { const d = box(input); d.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); }
  function suggest(input) {
    const text = input.value.trim(), d = box(input);
    if (!text) return closeDrop(input);
    const r = find(text), row = (href, main, sub, i) => `<a role="option" aria-selected="false" tabindex="-1" id="${d.id}-${i}" href="${href}"><b>${main}</b>${sub ? `<span class="ds">${sub}</span>` : ""}</a>`;
    const ts = r.terms.slice(0, 3), qs = r.hits.slice(0, 6).map((h) => qById[h.id]);
    const rowsT = ts.map((t) => [`#term-${t}`, hl(terms[t].term, r.words), `概念 · ${terms[t].hits.length} 问讲到`]);
    const rowsQ = qs.map((q) => [`#q-${q.id}`, `${q.id} ${hl(q.title, r.words)}`, hl(q.paras[0], r.words)]);
    d.innerHTML = (r.fixes.length ? `<div class="fix">${fixNote(r)}</div>` : "")
      + (r.loose ? [rowsQ, rowsT] : [rowsT, rowsQ]).flat().map(([href, main, sub], i) => row(href, main, sub, i)).join("")
      + `<a role="option" aria-selected="false" tabindex="-1" id="${d.id}-all" class="all" href="#search">${qs.length ? `查看全部 ${r.hits.length} 条结果` : "没有找到，换个词试试"}</a>`;
    d.hidden = false; d.scrollTop = 0; input.setAttribute("aria-expanded", "true"); input.removeAttribute("aria-activedescendant");
  }
  document.addEventListener("input", (e) => { if (e.target.closest(".sbox")) suggest(e.target); });
  document.addEventListener("focusin", (e) => { if (e.target.matches(".sbox input") && e.target.value.trim() && route()[0] !== "search") suggest(e.target); });
  document.addEventListener("keydown", (e) => {
    if (!e.target.matches(".sbox input") || e.isComposing || e.keyCode === 229) return;      /* Enter while an input method is composing only picks characters */
    const input = e.target, d = box(input), items = [...d.querySelectorAll("a")], at = items.findIndex((a) => a.classList.contains("on"));
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !d.hidden && items.length) {
      e.preventDefault();
      const n = e.key === "ArrowDown" ? (at + 1) % items.length : (at <= 0 ? items.length : at) - 1;
      items.forEach((a, i) => { a.classList.toggle("on", i === n); a.setAttribute("aria-selected", i === n); });
      input.setAttribute("aria-activedescendant", items[n].id);
      items[n].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!d.hidden && at >= 0 && !items[at].classList.contains("all")) go(items[at].getAttribute("href").slice(1));
      else ask(input.value);
    } else if (e.key === "Escape") closeDrop(input);
  });

  /* ---------- account and sync ---------- */
  let mode = "wait", syncedAt = 0, busy = false, again = false, loginMsg = "";      /* mode: wait | none | out | ok | offline | expired */
  const pending = () => Object.keys(store.dirty).length;
  const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && $("#app").contains(document.activeElement);
  const api = (method, path, body, keepalive) => fetch("api/" + path, { method, keepalive, cache: "no-store", headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body) });

  function paintMe() {
    const a = $("#me-link");
    a.hidden = !DATA.sync || (!me && (mode === "none" || mode === "wait"));
    a.textContent = me ? me.name + ({ offline: "（未同步）", expired: "（请重新登录）" }[mode] || "") : "登录";
  }
  function become(who) {
    me = who; write(KEY + "-me", who); store = open(who); P = clean(Sync.fromRows(store.rows));
    Object.keys(inline).forEach((k) => delete inline[k]);
  }
  /* Send what is unsaved, take what is newer. Safe to call at any time. */
  async function sync(keepalive) {
    if (!DATA.sync) return;
    if (busy) { again = true; return; }
    busy = true;
    const who = me, sent = who ? Sync.outbox(store) : {}, before = mode;
    let changed = false;
    try {
      const has = Object.keys(sent).length, r = await api(has ? "PUT" : "GET", "state", has ? { uid: who.id, rows: sent } : null, keepalive === true);
      const d = await r.json();
      if (who !== me) again = true;                                      /* signed in or out meanwhile: this answer is for someone else */
      else if (d.enabled === false) mode = who ? "offline" : "none";
      else if (!("user" in d)) throw new Error(d.error);
      else {
        skew = d.now - Date.now();
        if (!d.user) mode = who ? "expired" : "out";
        else if (!who || who.id !== d.user.id) { become(d.user); changed = again = true; }
        else {
          Sync.ack(store, sent);
          changed = Sync.merge(store, d.rows);
          if (changed) P = clean(Sync.fromRows(store.rows));
          write(slot(me), store); mode = "ok"; syncedAt = Date.now();
        }
      }
    } catch (e) { if (who === me) mode = who ? "offline" : "none"; }
    busy = false;
    paintMe();
    if ((changed || before !== mode || route()[0] === "me") && !typing()) render();
    if (again) { again = false; sync(); }
  }

  const made = (st1) => Object.keys(st1.rows).filter((i) => /^[kah]\//.test(i)).length;
  function account() {
    if (!DATA.sync) return missing();
    if (!me || mode === "expired") {
      return `<h1>登录</h1><p class="prose">用 Lecture Magique 的账号和密码登录。登录后，掌握程度、测试成绩、错题本和最近看过的问题会在你的所有设备间同步。</p>
${mode === "expired" ? `<p class="note">${esc(me.name)} 的登录已过期，或密码已更改。重新登录后，这台设备上的进度会继续同步。</p>` : ""}
${mode === "none" ? '<p class="note">现在连不上同步服务，或者还没有设置好。不登录也能正常使用，进度保存在这个浏览器里。</p>' : ""}
<form id="login"><label>用户名<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
<label>密码<input name="password" type="password" autocomplete="current-password" required></label>
<div class="row"><button class="pri">登录</button><span id="login-msg" class="badc" role="alert">${esc(loginMsg)}</span></div></form>
<p class="mute">没有账号或忘了密码？请管理 Family Hub 的人处理。</p>`;
    }
    const guest = open(null), n = made(guest), wait = pending();
    return `<h1>${esc(me.name)}</h1><p>${mode === "offline" ? `现在连不上服务器，${wait ? "新的进度先保存在这台设备上，" : ""}恢复后会自动同步。` : mode === "ok" && !wait ? `进度已同步（${new Date(syncedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}）。` : "正在同步…"}</p>
${n ? `<div class="note"><b>这个浏览器里还有登录前的进度（${n} 条）</b><p>如果是你的，可以并入账号；同一问或同一题两边都有时，保留较新的一份。如果是家里其他人的，请不要并入。</p><button type="button" id="adopt">是我的，并入</button></div>` : ""}
<div class="row"><button type="button" id="logout">退出登录</button><span id="login-msg" class="badc" role="alert">${esc(loginMsg)}</span></div>
<p class="mute">多人共用一台设备时，用完请退出；每个人的进度分开保存。</p>`;
  }
  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "login") return;
    e.preventDefault();
    const f = e.target, btn = $("button", f), fail = (t) => { $("#login-msg").textContent = t; btn.disabled = false; };
    btn.disabled = true;
    try {
      const r = await api("POST", "login", { username: f.username.value, password: f.password.value }), d = await r.json();
      if (!d.user) return fail(r.status === 401 ? "用户名或密码不对。" : r.status === 429 ? "试错次数太多，请 5 分钟后再试。" : "服务器暂时不可用，请稍后再试。");
      become(d.user); mode = "wait"; loginMsg = ""; document.activeElement.blur(); paintMe(); render(); sync();
    } catch (x) { fail("连不上服务器，请稍后再试。"); }
  });
  async function logout() {
    const who = me;
    try {
      if (pending()) await sync();
      const r = await api("POST", "logout", {});
      if (!r.ok) throw 0;
    } catch (x) { loginMsg = "连不上服务器，暂时不能退出。"; render(); loginMsg = ""; return; }
    clearTimeout(pushTimer);
    if (!pending()) write(slot(who), null);      /* everything is on the server: leave no copy on a shared device */
    become(null); mode = "out"; paintMe(); render();
  }
  document.addEventListener("visibilitychange", () => { if (me) sync(document.hidden); });
  window.addEventListener("online", () => { if (me) sync(); });
  setInterval(() => { if (me && !document.hidden) sync(); }, 60000);
  window.addEventListener("storage", (e) => {      /* another tab of this browser */
    if (e.key === KEY + "-me") location.reload();
    else if (e.key === slot(me) && e.newValue) {
      const o = read(e.key);
      if (o && o.rows && Sync.merge(store, o.rows, !!me)) { P = clean(Sync.fromRows(store.rows)); if (!typing()) render(); }
    }
  });

  /* ---------- routing ---------- */
  const missing = () => '<h1>没有这一页</h1><p><a href="#home">回到首页</a></p>';
  const route = () => { const m = location.hash.slice(1).match(/^([a-z]+)(?:-(.+))?$/); return m ? [m[1], m[2]] : ["home"]; };
  function render() {
    const [kind, arg] = route();
    const views = { home, ch: () => chapter(arg), q: () => question(arg), terms: termList, term: () => term(arg), laws: lawList, law: () => law(arg), test, cards, search, me: account };
    $("#app").innerHTML = (views[kind] || missing)();
    const tab = { term: "terms", law: "laws", ch: "home", q: "home" }[kind] || kind;
    document.querySelectorAll(".tabs a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + tab));
    document.title = (($("#app h1") || {}).textContent || "") + " · 私募基金会计 70 问";
  }
  const leave = () => {
    const [kind, arg] = route();
    if (kind === "q" && qById[arg]) { P.s[arg] = now(); save(); }
    $("#q").value = kind === "search" ? asked : "";
    closeDrop($("#q"));
    render(); window.scrollTo(0, 0); $("#app").focus({ preventScroll: true });
  };
  const go = (r) => { if (location.hash === "#" + r) leave(); else location.hash = r; };
  window.addEventListener("hashchange", leave);

  /* ---------- floating contents panel ---------- */
  const panel = $("#navw-panel"), navBtn = $("#navw-btn");
  function openNav(on) {
    if (on) {
      const [kind, arg] = route(), ch = kind === "q" ? qById[arg] && qById[arg].ch : kind === "ch" ? +arg : 0;
      const heads = [...document.querySelectorAll("#app h2")];
      heads.forEach((h, i) => { h.id = "sec" + i; });
      panel.innerHTML = `<div class="row"><b class="grow">目录</b><button type="button" id="nav-x">关闭</button></div>
${heads.length ? `<details open><summary>本页</summary>${heads.map((h) => `<a href="#" data-sec="${h.id}">${esc(h.textContent)}</a>`).join("")}</details>` : ""}
${chapters.map((c) => `<details${c.id === ch ? " open" : ""}><summary>第${CN[c.id - 1]}章　${esc(c.title)}</summary><a href="#ch-${c.id}">本章概览</a>${c.questions.map((q) => `<a href="#q-${q.id}"${q.id === arg ? ' class="on"' : ""}>${q.id} ${esc(q.title)}</a>`).join("")}</details>`).join("")}`;
    }
    panel.hidden = !on; navBtn.setAttribute("aria-expanded", on);
    if (on) $("#nav-x").focus();
  }
  $("#navw-top").addEventListener("click", () => window.scrollTo(0, 0));
  window.addEventListener("scroll", () => $("#navw-top").classList.toggle("show", window.scrollY > 400), { passive: true });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) { openNav(false); navBtn.focus(); }
    if (e.key === "/" && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); ($("#bigq") || $("#q")).focus(); }
  });

  /* ---------- clicks ---------- */
  let armed = false;
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button,a");
    if (!panel.hidden && !panel.contains(e.target) && b !== navBtn) openNav(false);
    document.querySelectorAll(".sbox input").forEach((i) => { if (!i.closest(".sbox").contains(e.target)) closeDrop(i); });
    if (!b) return;
    if (b.classList.contains("all") && b.closest(".drop")) { e.preventDefault(); return ask($("input", b.closest(".sbox")).value); }
    const d = b.dataset, R = P.run;
    if (b === navBtn) return openNav(panel.hidden);
    if (b.id === "nav-x") { openNav(false); return navBtn.focus(); }
    if (d.sec) { e.preventDefault(); openNav(false); return $("#" + d.sec).scrollIntoView(); }
    if (b.tagName === "A") {
      if (panel.contains(b)) openNav(false);
      if (b.getAttribute("href") === location.hash) leave();      /* same page: from the suggestions, say */
      return;
    }
    if (d.ask) return ask(d.ask);
    if (d.st !== undefined) { P.k[route()[1]] = +d.st; save(); render(); }
    else if (d.o !== undefined) {
      const id = b.closest(".quiz").dataset.quiz, inTest = route()[0] === "test", s = inTest ? R.items[R.i] : inline[id];
      s.a = +d.o;
      if (!inTest || R.mode === "practice") record(id, s.a === 0);
      save(); render();
    }
    else if (d.start) start(Core.pick(quiz, P.a, { chapters: [+d.start], source: "all" }), "practice");
    else if (d.opt) {
      const v = /^\d+$/.test(d.v) ? +d.v : d.v;
      if (d.opt === "chapters") opt.chapters = opt.chapters.includes(v) ? opt.chapters.filter((x) => x !== v) : [...opt.chapters, v];
      else opt[d.opt] = v;
      render();
    }
    else if (b.id === "begin") start(Core.pick(quiz, P.a, opt), opt.mode);
    else if (d.go) { R.i += +d.go; save(); render(); }
    else if (b.id === "submit") {
      if (R.mode === "exam") R.items.forEach((x) => { if (x.a !== null) record(x.id, x.a === 0); });
      const g = Core.grade(R), at = new Date(now());
      R.done = true;
      P.hist = [...P.hist, { at: at.getTime(), d: `${at.getMonth() + 1}月${at.getDate()}日 ${at.getHours()}:${String(at.getMinutes()).padStart(2, "0")}`, mode: R.mode, ok: g.ok, n: g.n }].slice(-50);
      save(); leave();
    }
    else if (b.id === "quit" || b.id === "again") { P.run = null; save(); leave(); }
    else if (b.id === "retry") start(R.items.filter((x) => x.a !== 0).map((x) => quizById[x.id]), "practice");
    else if (d.deck !== undefined) { deck.ch = +d.deck; deal(); render(); }
    else if (b.id === "flip") { deck.open = true; render(); }
    else if (b.id === "skip" || d.know) { if (d.know) { P.k[deck.ids[deck.i]] = +d.know; save(); } deck.i++; deck.open = false; render(); }
    else if (b.id === "redeal") { deal(); render(); }
    else if (b.id === "logout") logout();
    else if (b.id === "adopt") {
      Sync.adopt(store, open(null)); P = clean(Sync.fromRows(store.rows));
      if (write(slot(me), store)) write(KEY, null);
      render(); sync();
    }
    else if (b.id === "bk-load") {
      let ok = true;
      try { const p = JSON.parse($("#bk").value); if (!p || typeof p.k !== "object" || typeof p.a !== "object") throw 0; wipe(); P = clean(p); save(); render(); } catch (x) { ok = false; }
      $("#bk-msg").textContent = ok ? "已载入。" : "这段文字不是有效的进度数据。";
    }
    else if (b.id === "bk-reset") {
      if (!armed) { armed = true; b.textContent = "再点一次确认清空"; setTimeout(() => { armed = false; if (b.isConnected) b.textContent = "清空进度"; }, 4000); return; }
      armed = false; wipe(); render(); $("#bk-msg").textContent = "已清空。";
    }
  });
  leave(); paintMe(); sync();
}
