/* AQJM sample papers (page type "aqjm").  MC.aqjm(root, data)
 *
 *   data = weeks/aqjm/samples.json : { categories:[{id,upto,minutes,label}], samples:[{id,year,edition,problems:[…]}] }
 *   One attempt = one sample × one category, saved through MC.store under the item "<sample>.<category>":
 *     { mode:'practice'|'exam', answers:{ "<n>":{ "<field>":"text" } }, secs:<exam seconds used>, done:1, score, total }
 *   - Practice: no clock.  Exam: a countdown (minutes from the category) that only runs while this page is open and visible,
 *     is saved every few seconds, and resumes where it stopped.
 *   - A sample may name an "explain" page (interactive explanations, "#p7" = problem 7). It holds the answers, so it is linked only
 *     from a submitted paper (a signed-in parent always sees the link).
 *   - No answer is ever shown while the paper is open. "Submit" sends the answers to /api/aqjm/grade, which returns the mark,
 *     the key and the worked solutions (see aqjm.py). Once submitted the paper is read-only.
 */
(function () {
  'use strict';
  const { h, $, $$ } = MC;

  MC.aqjm = function (root, data) {
    const d = document.body.dataset, week = d.week, page = d.pageSlug;
    const unitUrl = `${MC.base}/${d.track === 'study' ? 'study' : 'week'}/${week}/`;
    const cats = data.categories;
    const catOf = (id) => cats.find((c) => c.id === id) || cats[0];
    const itemId = (s, c) => `${s.id}.${c.id}`;
    const probsOf = (s, c) => s.problems.filter((p) => p.n <= c.upto);
    const rec = (s, c) => MC.store.get(week, page, itemId(s, c));
    const pref = () => (MC.store.get(week, page, 'meta.cat') || {}).v;
    let cat = catOf(pref() || (cats.find((c) => c.id === 'P2') || cats[0]).id);     // most children start at P2; the choice is remembered
    let timer = null, last = 0, saveTimer = 0, st = null, cur = null; // st = the open attempt, cur = {sample, cat}

    /* French is the contest language; the parent can flip the problem text to English (answers are still typed as in the contest). */
    let lang = (MC.store.get(week, page, 'meta.lang') || {}).v === 'en' ? 'en' : 'fr';
    let redraw = () => {};
    const isEn = () => lang === 'en';
    const ttl = (p) => (isEn() && p.en ? p.en.title : p.title);
    const lex = (t) => (isEn() && data.en && data.en.lex && data.en.lex[t]) || t;
    const langLabel = () => (isEn() ? '🇫🇷 Voir en français' : '🇬🇧 Read in English');
    const core = () => (cats[0] && cats[0].core) || 0;
    const coreNote = () => (core() && cats[0].upto > core()
      ? h('div', { class: 'aq-grade' }, h('b', {}, '🎓 Grade 6–7 (category P3): problems 1 to ' + core() + '.'),
        ` The exam time is ${cats[0].minutes / 60} hours. Problems ${core() + 1}–${cats[0].upto} are harder (secondary school level): optional bonus.`) : null);
    const tagOf = (n) => (n > 16 ? ['hard', 'Bonus · hardest'] : n > 14 ? ['hard', 'Bonus · S2'] : n > 11 ? ['medium', 'Bonus · S1'] : n > 8 ? ['medium', 'P3'] : n > 5 ? ['', 'P2'] : ['easy', 'P1']);
    function langBtn() {
      return h('button', { class: 'btn ghost small aq-lang', title: 'Switch the problem text between French and English', onclick: () => {
        lang = isEn() ? 'fr' : 'en';
        MC.store.set(week, page, 'meta.lang', { v: lang });
        const y = window.scrollY; redraw(); window.scrollTo(0, y);
        MC.toast(isEn() ? '🇬🇧 Problems are now shown in English' : '🇫🇷 Problèmes affichés en français');
        Array.from(root.querySelectorAll('.aq-lang')).forEach((b) => { b.textContent = langLabel(); });
      } }, langLabel());
    }
    const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const stop = () => { clearInterval(timer); timer = null; clearTimeout(saveTimer); };

    /* ------------------------------------------------------------- saving */
    function persist() {
      clearTimeout(saveTimer);
      if (!cur || !st || st.done) return;
      const v = { mode: st.mode, answers: st.answers, secs: Math.round(st.secs || 0) };
      if (st.overtime) v.overtime = 1;
      MC.store.set(week, page, itemId(cur.sample, cur.cat), v);
    }
    const later = () => { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 500); };
    addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });

    const answered = (n) => Object.values(st.answers[n] || {}).some((v) => String(v).trim());
    const done = (r) => !!(r && r.done);
    const isParent = ((MC.session || {}).user || {}).role === 'parent';
    const explainLink = (s, cls, text, n) => (s.explain ? h('a', { class: cls, href: `${unitUrl}${s.explain}?lang=${lang}${n ? `#p${n}` : ''}` }, text) : null);

    /* --------------------------------------------------------------- home */
    function home() {
      stop(); cur = st = null; redraw = home;
      history.replaceState(null, '', location.pathname);
      const tabs = h('div', { class: 'aq-tabs', role: 'tablist' }, cats.map((c) => h('button', {
        class: 'aq-tab' + (c.id === cat.id ? ' on' : ''), role: 'tab',
        onclick: () => { cat = c; MC.store.set(week, page, 'meta.cat', { v: c.id }); home(); },
      }, h('b', {}, c.id), h('span', {}, `problems 1–${c.upto}`))));
      const list = h('div', { class: 'aq-samples' }, data.samples.map((s) => sampleCard(s)));
      MC.fill(root,
        h('section', { class: 'hero' }, h('div', { class: 'eyebrow' }, 'AQJM · Quebec Math Games'), h('h1', {}, '🏆 Sample papers'), h('div', { class: 'aq-langrow' }, langBtn(), h('span', { class: 'muted' }, isEn() ? ' The problems will open in English.' : ' Les problèmes s’ouvrent en français (the contest language).')),
          h('p', {}, 'Real papers from the quarter-finals of the Championnat international des jeux mathématiques et logiques. The problems are in French, like the contest.')),
        h('div', { class: 'aq-how card' },
          h('div', {}, h('b', {}, '📝 Practice'), ' — no clock. Stop whenever you like; your answers are saved.'),
          h('div', {}, h('b', {}, '⏱ Exam'), ` — the clock runs only while this page is open. It is saved, so you can stop and carry on later.`),
          coreNote(),
          h('div', {}, h('b', {}, '🔒 Answers'), ' appear only after you submit the whole paper. Leave a problem blank if you are stuck — and write the number of solutions on problems 9 and up.')),
        cats.length > 1 ? h('h3', { class: 'aq-pick' }, 'Which category?') : '', cats.length > 1 ? tabs : '', list);
    }

    function sampleCard(s) {
      const r = rec(s, cat), n = probsOf(s, cat).length;
      const head = h('div', { class: 'aq-card-head' }, h('div', { class: 'aq-year' }, s.year), h('div', { class: 'muted aq-ed' }, s.edition));
      let body;
      if (done(r)) {
        const pct = r.total ? Math.round((100 * r.score) / r.total) : 0;
        body = [h('div', { class: 'aq-score' }, h('b', {}, `${r.score} / ${r.total}`), h('span', { class: 'muted' }, ` solved${r.secs ? ` · ⏱ ${mmss(r.secs)}` : ''}`)),
          h('div', { class: 'meter' }, h('i', { style: { width: pct + '%' } })),
          h('div', { class: 'aq-actions' }, h('button', { class: 'btn small', onclick: () => open(s, cat) }, '📖 Results & solutions'),
            h('button', { class: 'btn ghost small', onclick: () => { if (confirm('Start this paper again? Your submitted result is replaced when you submit the new one.')) { keepPast(s, r); MC.store.del(week, page, itemId(s, cat)); home(); } } }, '↺ Again'), explainLink(s, 'btn ghost small', '💡 Explanations'))];
      } else if (r) {
        const got = Object.keys(r.answers || {}).filter((k) => Object.values(r.answers[k]).some((v) => String(v).trim())).length;
        const left = r.mode === 'exam' ? ` · ⏱ ${mmss(cat.minutes * 60 - (r.secs || 0))} left` : '';
        body = [h('div', { class: 'aq-score' }, h('b', {}, `${got} / ${n}`), h('span', { class: 'muted' }, ` answered · ${r.mode === 'exam' ? 'exam' : 'practice'}${left}`)),
          h('div', { class: 'meter' }, h('i', { style: { width: Math.round((100 * got) / n) + '%' } })),
          h('div', { class: 'aq-actions' }, h('button', { class: 'btn go small', onclick: () => open(s, cat) }, '▶ Continue'),
            h('button', { class: 'btn ghost small', onclick: () => { if (confirm(`Start this paper over? ${got ? `Your answers to ${got} problem${got > 1 ? 's' : ''}` : 'Your attempt'}${r.mode === 'exam' ? ' and the time used' : ''} will be erased.`)) { MC.store.del(week, page, itemId(s, cat)); home(); } } }, '↺ Start over'))];
      } else {
        body = [h('div', { class: 'muted' }, `${n} problems${core() && n > core() ? ` (1–${core()} for Grade 6–7)` : ''} · exam clock ${cat.minutes} min`),
          h('div', { class: 'aq-actions' }, h('button', { class: 'btn small', onclick: () => start(s, 'practice') }, '📝 Practice'),
            h('button', { class: 'btn warm small', onclick: () => start(s, 'exam') }, `⏱ Exam · ${cat.minutes} min`))];
      }
      if (s.explain && !done(r)) body.push(h('div', { class: 'muted aq-explain' }, isParent ? explainLink(s, '', '💡 Explanations (parents only until the paper is submitted)') : '💡 Interactive explanations open after you submit.'));
      return h('div', { class: 'aq-sample card' + (done(r) ? ' finished' : '') }, head, body);
    }

    /** Before a submitted paper is erased for another go, keep its mark (the parent report shows the earlier tries). */
    function keepPast(s, r) {
      const id = `past.${itemId(s, cat)}`, old = (MC.store.get(week, page, id) || {}).runs || [];
      MC.store.set(week, page, id, { runs: [...old, { score: r.score, total: r.total, mode: r.mode, secs: r.secs || 0, at: r.at || 0 }].slice(-10) });
    }

    function start(s, mode) { MC.store.set(week, page, itemId(s, cat), { mode, answers: {}, secs: 0 }); open(s, cat); }

    /* -------------------------------------------------------------- paper */
    function open(sample, c) {
      stop(); cur = { sample, cat: c };
      const r = rec(sample, c);
      if (!r) return home();
      st = JSON.parse(JSON.stringify(r)); st.answers = st.answers || {}; st.secs = st.secs || 0;
      cur.qi = 0;
      history.replaceState(null, '', '#' + itemId(sample, c));
      if (done(r)) return results();
      paper();
    }

    const limit = () => cur.cat.minutes * 60;
    const timeLeft = () => limit() - st.secs;
    const timeUp = () => st.mode === 'exam' && timeLeft() <= 0;

    function countTime() {                            // add the time since the last count (a sleeping laptop or hidden page does not eat the clock)
      const now = Date.now();
      if (document.visibilityState === 'visible') st.secs += Math.min(5, (now - last) / 1000);
      last = now;
    }

    function paper() {
      // paper() runs again on every jump (Next, Previous, answer sheet): count the part-second and stop the running clock, never add a second one
      if (timer) { countTime(); clearInterval(timer); timer = null; }
      const { sample, cat: c } = cur, probs = probsOf(sample, c);
      const clock = h('span', { class: 'aq-clock', title: 'Time left' });
      const paintClock = () => {
        if (st.mode !== 'exam') { clock.textContent = ''; return; }
        clock.textContent = '⏱ ' + mmss(timeLeft());
        clock.classList.toggle('low', timeLeft() <= 300 && timeLeft() > 0);
        clock.classList.toggle('out', timeLeft() <= 0);
      };
      const pills = h('div', { class: 'qpills aq-pills' });
      const card = h('div', { class: 'card aq-problem' });
      const banner = h('div', { class: 'aq-banner' });
      const paintPills = () => MC.fill(pills, probs.map((p, i) => h('button', {
        class: 'qpill' + (i === cur.qi ? ' on' : '') + (answered(p.n) ? ' solved' : ''), title: ttl(p), onclick: () => { cur.qi = i; render(); },
      }, String(p.n))), h('button', { class: 'qpill aq-sheet' + (cur.qi === probs.length ? ' on' : ''), title: 'Answer sheet & submit', onclick: () => { cur.qi = probs.length; render(); } }, '✔'));

      function render() {
        paintPills(); paintClock();
        MC.fill(banner, timeUp() ? [h('b', {}, '⏰ Time is up! '), 'The clock has run out.', ' ',
          h('button', { class: 'btn small', onclick: () => submit() }, 'Submit now'), ' ',
          h('button', { class: 'btn ghost small', onclick: () => { st.mode = 'practice'; st.overtime = 1; persist(); paper(); } }, 'Keep going without the clock')] : null);
        if (cur.qi >= probs.length) sheet(card, probs); else problem(card, probs[cur.qi], probs);
        window.scrollTo({ top: 0 });
      }
      const top = h('div', { class: 'aq-top' },
        h('button', { class: 'btn ghost small', onclick: () => { persist(); home(); } }, '← Papers'),
        h('div', { class: 'aq-title' }, h('b', {}, sample.year), ' · ', h('span', { class: 'tag' }, c.id), ' ', h('span', { class: 'tag ' + (st.mode === 'exam' ? 'hard' : 'easy') }, st.mode === 'exam' ? 'Exam' : 'Practice')),
        langBtn(), clock);
      MC.fill(root, top, banner, pills, card);
      redraw = render;
      render();

      if (st.mode === 'exam' && !timeUp()) {
        let n = 0;
        last = Date.now();
        timer = setInterval(() => {
          countTime(); paintClock();
          if (++n % 5 === 0) persist();
          if (timeUp()) { persist(); stop(); render(); MC.toast('⏰ Time is up!'); }
        }, 1000);
      }
    }

    function fields(p, box) {
      const locked = timeUp();
      const get = (id) => (st.answers[p.n] || {})[id] || '';
      const put = (id, v) => { (st.answers[p.n] = st.answers[p.n] || {})[id] = v; if (!v) { const o = st.answers[p.n]; if (!Object.values(o).some((x) => String(x).trim())) delete st.answers[p.n]; } later(); markPills(); };
      const input = (f) => {
        let el;
        if (f.kind === 'choice') {
          el = h('select', { class: 'aq-in', 'aria-label': lex(f.label) || f.id }, h('option', { value: '' }, '—'), f.options.map((o) => h('option', { value: o }, isEn() && lex(o) !== o ? `${o} (${lex(o)})` : o)));
          el.value = get(f.id);
          el.onchange = () => put(f.id, el.value);
        } else {
          el = h('input', { class: 'aq-in' + (f.kind === 'int' ? ' num' : ''), type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': lex(f.label) || f.id, placeholder: lex(f.hint || ''), enterkeyhint: 'next' });
          if (f.kind === 'int') el.setAttribute('inputmode', 'decimal');
          el.value = get(f.id);
          el.oninput = () => put(f.id, el.value.trim());
        }
        if (locked) el.disabled = true;
        return el;
      };
      if (p.grid) {                                  // a partly filled square the child completes
        const g = p.grid, byCell = {};
        p.fields.forEach((f) => { byCell[f.grid.join(',')] = f; });
        const tbl = h('table', { class: 'aq-grid' });
        for (let r = 0; r < g.rows; r++) {
          const tr = h('tr');
          for (let c = 0; c < g.cols; c++) {
            const key = `${r},${c}`, f = byCell[key];
            tr.append(h('td', { class: f ? 'blank' : 'given' }, f ? input(f) : g.given[key]));
          }
          tbl.append(tr);
        }
        box.append(tbl);
        return;
      }
      const rows = h('div', { class: 'aq-fields' + (p.multi ? ' multi' : '') });
      p.fields.forEach((f) => {
        rows.append(h('label', { class: 'aq-field' }, f.label ? h('span', { class: 'aq-lab' }, lex(f.label)) : null, f.before ? h('span', { class: 'aq-pre' }, lex(f.before)) : null, input(f), f.after ? h('span', { class: 'aq-post' }, lex(f.after)) : null));
      });
      box.append(rows);
      if (p.multi) box.append(h('div', { class: 'muted small' }, isEn() ? 'Only one solution? Leave “Solution 2” empty.' : 'Une seule solution ? Laisse « Solution 2 » vide.'));
    }
    function markPills() { $$('.aq-pills .qpill', root).forEach((b, i) => { const p = probsOf(cur.sample, cur.cat)[i]; if (p) b.classList.toggle('solved', answered(p.n)); }); }

    function blocks(p) {
      const tr = (i, fr) => (isEn() && p.en && p.en.blocks && p.en.blocks[i]) || fr;
      return p.blocks.map((b, i) => {
        if (b.img) return h('div', { class: 'aq-figure' }, h('img', { src: unitUrl + b.img, alt: tr(i, b.alt || ''), loading: 'lazy' }));
        if (b.html) return h('div', { class: 'aq-html', html: b.html });
        return h('p', { class: 'aq-text', html: MC.fmt(tr(i, b.p)).replace(/\n/g, '<br>') });
      });
    }

    function problem(card, p, probs) {
      MC.fill(card, h('div', { class: 'qhead' }, h('span', { class: 'src' }, `${cur.sample.year} · ${isEn() ? 'Problem' : 'Problème'} ${p.n}`), h('span', { class: 'tag ' + tagOf(p.n)[0] }, tagOf(p.n)[1])),
        h('h3', { class: 'qtitle' }, `${p.n} – ${ttl(p)}`), blocks(p));
      const box = h('div', { class: 'aq-answer' }, h('div', { class: 'aq-ans-title' }, 'Ta réponse · Your answer'));
      card.append(box); fields(p, box);
      const i = probs.indexOf(p);
      card.append(h('div', { class: 'qfoot' },
        i > 0 ? h('button', { class: 'btn ghost', onclick: () => { cur.qi = i - 1; paper2(); } }, '← Previous') : null,
        i < probs.length - 1 ? h('button', { class: 'btn go', onclick: () => { cur.qi = i + 1; paper2(); } }, 'Next →') : h('button', { class: 'btn go', onclick: () => { cur.qi = probs.length; paper2(); } }, 'Answer sheet ✔')));
    }
    const paper2 = () => paper();

    function sheet(card, probs) {
      const blank = probs.filter((p) => !answered(p.n));
      const blankCore = blank.filter((p) => !core() || p.n <= core());
      MC.fill(card, h('h3', {}, '✔ Answer sheet'), coreNote(),
        h('p', { class: 'muted' }, blank.length ? `${probs.length - blank.length} of ${probs.length} answered. Blank: ${blank.map((p) => p.n).join(', ')}.` : 'Every problem has an answer. Read them over once more.'),
        h('div', { class: 'aq-sheet-list' }, probs.map((p, i) => h('button', { class: 'aq-sheet-row' + (answered(p.n) ? '' : ' blank'), onclick: () => { cur.qi = i; paper(); } },
          h('b', {}, p.n), h('span', {}, ttl(p)), h('em', {}, answered(p.n) ? shortAnswer(p) : 'blank')))),
        h('div', { class: 'aq-submit' },
          h('p', { class: 'muted' }, 'When you submit, the paper is marked and the answers and solutions appear. You cannot change your answers after that.'),
          h('button', { class: 'btn go', onclick: () => { if (confirm(blankCore.length ? `Submit with ${blankCore.length} problem${blankCore.length > 1 ? 's' : ''} blank?` : 'Submit this paper?')) submit(); } }, '📨 Submit paper')));
    }

    const shortAnswer = (p) => {
      const a = st.answers[p.n] || {};
      if (p.grid) return `${Object.keys(a).length} cells`;
      return p.fields.map((f) => a[f.id]).filter((v) => v).join(' · ');
    };

    /* ------------------------------------------------------------- submit */
    function submit() {
      stop(); persist();
      MC.fill(root, h('div', { class: 'card aq-wait' }, h('h3', {}, '📨 Marking…'), h('p', { class: 'muted' }, 'One moment.')));
      grade().then((res) => {
        const first = !done(rec(cur.sample, cur.cat));
        MC.store.set(week, page, itemId(cur.sample, cur.cat), { mode: st.mode, answers: st.answers, secs: Math.round(st.secs || 0), done: 1, score: res.score, total: res.total, at: st.at || Date.now() });
        if (first) { MC.store.addXP(res.score * 10); if (res.score * 10 >= res.total * 6) MC.confetti(120); }
        st.done = 1; st.score = res.score; st.total = res.total;
        show(res);
      }).catch(() => {
        MC.fill(root, h('div', { class: 'card aq-wait' }, h('h3', {}, '📡 Could not reach the server'), h('p', { class: 'muted' }, 'Your answers are safe. Check the connection and try again.'),
          h('button', { class: 'btn', onclick: () => submit() }, 'Try again'), ' ', h('button', { class: 'btn ghost', onclick: () => open(cur.sample, cur.cat) }, 'Back to the paper')));
      });
    }
    const grade = () => fetch(`${MC.base}/api/aqjm/grade`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ week, page, sample: cur.sample.id, category: cur.cat.id, answers: st.answers }),
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));

    function results() {                              // a paper submitted earlier: fetch the key again from the saved answers
      MC.fill(root, h('div', { class: 'card aq-wait' }, h('h3', {}, '📖 Loading your results…')));
      grade().then(show).catch(() => MC.fill(root, h('div', { class: 'card aq-wait' }, h('h3', {}, '📡 Could not reach the server'),
        h('button', { class: 'btn', onclick: () => results() }, 'Try again'), ' ', h('button', { class: 'btn ghost', onclick: home }, '← Papers'))));
    }

    function show(res) {
      const { sample, cat: c } = cur, probs = probsOf(sample, c), by = {};
      redraw = () => show(res);
      res.results.forEach((r) => { by[r.n] = r; });
      const pct = Math.round((100 * res.score) / res.total);
      const coreOk = res.results.filter((r) => r.ok && (!core() || r.n <= core())).length, coreN = core() ? Math.min(core(), res.total) : res.total;
      const cards = probs.map((p) => {
        const r = by[p.n], a = st.answers[p.n] || {};
        const mine = p.grid ? (Object.keys(a).length ? `${Object.keys(a).length} cells filled` : '') : p.fields.map((f) => (a[f.id] ? `${lex(f.label || f.before || '')} ${a[f.id]} ${lex(f.after || '')}`.trim() : '')).filter(Boolean).join(' · ');
        return h('details', { class: 'card aq-res ' + (r.ok ? 'ok' : 'no'), open: !r.ok },
          h('summary', {}, h('span', { class: 'aq-mark' }, r.ok ? '✅' : (r.answered ? '❌' : '⬜')), h('b', {}, ` ${p.n} – ${ttl(p)}`)),
          h('div', { class: 'aq-res-body' }, blocks(p),
            h('div', { class: 'verdict ' + (r.ok ? 'good' : 'bad') }, r.ok ? 'Correct! ' : (r.answered ? 'Not this time. ' : 'Left blank. '), h('span', { class: 'aq-mine' }, mine ? `Your answer: ${mine}` : '')),
            h('div', { class: 'keyidea' }, '✔ ' + r.show),
            h('div', { class: 'solution' }, h('h3', {}, 'How to crack it'), h('ol', {}, r.solution.map((t) => h('li', { html: MC.fmt(t).replace(/\n/g, '<br>') }))),
              explainLink(sample, 'btn ghost small', '💡 See it explained step by step', p.n))));
      });
      MC.fill(root,
        h('div', { class: 'aq-top' }, h('button', { class: 'btn ghost small', onclick: home }, '← Papers'),
          h('div', { class: 'aq-title' }, h('b', {}, sample.year), ' · ', h('span', { class: 'tag' }, c.id)), langBtn()),
        h('section', { class: 'card aq-total' }, h('div', { class: 'aq-big' }, core() && res.total > core() ? `${coreOk} / ${coreN}` : `${res.score} / ${res.total}`),
          h('div', {}, h('b', {}, pct >= 80 ? 'Excellent!' : pct >= 50 ? 'Good work!' : 'Keep going!'), core() && res.total > core() ? h('div', { class: 'muted' }, `Problems 1–${core()} (Grade 6–7). Bonus problems: ${res.score - coreOk} / ${res.total - coreN} right.`) : null, h('div', { class: 'muted' }, `${st.mode === 'exam' && st.secs ? `⏱ ${mmss(st.secs)} of ${c.minutes} min · ` : ''}Open each problem to read the solution — the ones you missed are already open.`)),
          h('div', { class: 'meter' }, h('i', { style: { width: pct + '%' } })), explainLink(sample, 'btn small', '💡 Interactive explanations of all the problems')),
        cards);
      window.scrollTo({ top: 0 });
    }

    /* --------------------------------------------------------------- boot */
    const want = location.hash.slice(1).match(/^([a-z0-9]+)\.([A-Za-z0-9]+)$/);
    const s0 = want && data.samples.find((s) => s.id === want[1]), c0 = want && cats.find((c) => c.id === want[2]);
    if (s0 && c0 && rec(s0, c0)) { cat = c0; open(s0, c0); } else home();
  };
})();
