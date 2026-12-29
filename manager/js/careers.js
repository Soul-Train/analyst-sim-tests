// Careers (CAREERS.md 3; Josh, Nov 7): the Week 2 job posting, the application, and the Day 10 offer.
//  - Day 8, 9:30: HR's "Internal Opportunities" email lists three roles (cards in the email, readable labels).
//    HR recommends People Manager, always, "because you attended N meetings" (whatever your strengths say).
//  - Apply opens the Careers Portal window: pick a resume (the Day 0 files again), ask a coworker for a reference,
//    mash a cover letter, Submit. One application per cycle. "Not at this time" = stay, plus $0.03/hr.
//  - Deadline Thursday 5:00 PM. Friday's report (Day 10) has the offer: your strength for that role + the career
//    bar + resume + reference. A strong fit always gets it. Losing lands you on Senior Analyst.
// State lives in Career.state (saved with Career): app = { route, resume, ref, done, declined }, path = the role.
const Careers = (() => {
  const ROUTES = {
    lead:   { title: 'Analytics Team Lead', lean: 'people', reports: 'victor', req: ['leadership presence', 'executive communication', '5+ years'],
              fine: 'Grid access will be transitioned to a more strategic toolset.' },
    senior: { title: 'Senior Analyst', lean: 'insight', reports: 'dana', req: ['Power BS', 'storytelling', 'self-starter'],
              fine: 'Will support all stakeholders.' },
    eng:    { title: 'Data Engineer I', lean: 'plumbing', reports: null, req: ['PQL', 'PreQueL', 'on-call (optional) (required)'],
              fine: 'Must be comfortable with 3:00 AM.' }
  };
  const ORDER = ['lead', 'senior', 'eng'];
  const DEADLINE_DAY = 9, DEADLINE = 17 * 60;
  // Your own computer, again (the Day 0 interview's files). One of them is the resume.
  const MY_FILES = [
    { name: 'interview_cheat_sheet.txt', icon: () => Files.ICON.list },
    { name: 'angry_letter_to_old_boss_DONT_SEND.txt', icon: () => Files.ICON.list },
    { name: 'Resume_FINAL_v3.txt', icon: () => Files.ICON.list, resume: true },
    { name: 'me_crying_in_the_car.png', icon: () => Files.ICON.png },
    { name: 'rejection_letters (47).zip', icon: () => Files.ICON.folder || Files.ICON.list }
  ];
  const LETTER_KEYS = 40;

  const app = () => Career.state.app || (Career.state.app = {});
  const open = () => Game.day === 8 || (Game.day === DEADLINE_DAY && OS.minutes < DEADLINE);
  const closedFor = () => app().done || app().declined || !open();

  // ---------- Day 8: the posting ----------
  function post() {
    const n = Game.stats.meetings || 0;
    const e = Comms.email({ from: 'hr', subj: 'Internal Opportunities \u{1F680} (apply by Thu 5:00 PM)',
      body: [['exciting', 'internal', 'opportunities', '\u{1F680}', 40], [70, 'apply by', 'Thursday 5:00 PM', 40],
        ['based on', 'your profile', 40], ['we recommend:', Career.standing() === 'low' ? 'your current role' : 'People Manager', '\u{1F3AF}'], [60, 'you attended', n + (n === 1 ? ' meeting' : ' meetings'), 40]] });
    e.postings = true;
    Game.stat('postingsSeen');
    // Pat replies all. Of course.
    OS.after(4, () => Comms.email({ from: 'pat', subj: 'RE: Internal Opportunities \u{1F680} (apply by Thu 5:00 PM)', body: [['congrats', 'everyone!!', '\u{1F389}'], [60, 'wait', 40]] }));
    OS.after(5, () => Comms.email({ from: 'pat', subj: 'RE: Internal Opportunities \u{1F680} (apply by Thu 5:00 PM)', body: [['sorry', 'reply all', '\u{1F605}', 40]] }));
  }

  // The three cards inside the email (Inbox calls this; data-apply / data-decline buttons are wired by wire()).
  function postingsHtml() {
    const a = app();
    const status = id => a.done ? (a.route === id ? '<span class="cp-tag ok">✔ Applied</span>' : '<span class="cp-tag">One application per cycle</span>')
      : a.declined ? '<span class="cp-tag">Not at this time</span>'
      : !open() ? '<span class="cp-tag">Closed</span>'
      : `<button class="bevel-btn cp-apply" data-apply="${id}">Apply</button>`;
    return `<div class="cp-posts">${ORDER.map(id => {
      const r = ROUTES[id];
      const boss = r.reports ? Comms.person(r.reports).name : '<s>Gary</s> TBD';
      return `<div class="cp-post bevel-out">
        <div class="cp-title">${r.title}</div>
        <div class="cp-meta">Reports to: <b>${boss}</b></div>
        <div class="cp-req">${r.req.map(q => `<span>${q}</span>`).join('')}</div>
        <div class="cp-fine">${r.fine}</div>
        <div class="cp-act">${status(id)}</div></div>`;
    }).join('')}</div>
    ${a.done || a.declined || !open() ? '' : '<div class="cp-no"><button class="bevel-btn" data-decline>Not at this time</button></div>'}`;
  }
  function wire(root, rerender) {
    root.querySelectorAll('[data-apply]').forEach(b => b.addEventListener('click', () => { Sound.click(); OS.open('careers', b.dataset.apply); }));
    root.querySelectorAll('[data-decline]').forEach(b => b.addEventListener('click', async () => {
      Sound.click();
      const ok = await OS.dialog({ title: 'Careers Portal', html: '<div class="dlg-msg">Withdraw from this cycle?<br><small>You can apply again next cycle (date TBD).</small></div>',
        buttons: [{ label: 'Not at this time', value: true, cls: 'primary' }, { label: 'Cancel', value: false }] });
      if (!ok) return;
      decline();
      rerender();
    }));
  }
  function decline() {
    app().declined = true;
    Game.stat('declinedRoles');
    OS.close('careers');
    OS.after(3, () => Comms.quack('dana', [['glad', "you're staying", '\u{1F642}']]));
  }

  // ---------- the Careers Portal window ----------
  let rootEl = null, route = null, draft = null;
  function build(root, arg) { rootEl = root; onArg(arg); }
  function onArg(id) {
    if (id && ROUTES[id] && id !== route) { route = id; draft = { resume: null, ref: null, asked: {}, keys: 0, text: '' }; }
    render();
  }
  // Who will vouch for you depends on Week 2 (CAREERS.md 3, moved up: Lee's favor and Morgan's confession are Week 3).
  function refAnswer(who) {
    if (who === 'lee') {
      const ok = Work.get('t16') && Work.get('t16').state === 'done' && !Game.stats.prankReported;
      return ok ? { ok: true, body: 'sure! \u{1F44D}' } : Game.stats.prankReported ? { ok: false, body: 'you reported me as spam \u{1F610}' } : { ok: false, body: 'who? \u{1F605}' };
    }
    if (who === 'morgan') {
      if (route === 'lead') return { ok: false, body: 'conflict of interest \u{1F62C}' };
      return Game.stats.creditLost ? { ok: true, body: 'happy to!! \u{1F64F}' } : { ok: false, body: 'swamped \u{1F643}' };
    }
    return { ok: true, gary: true, body: 'ya \u{1F44D} sending it now' };     // Gary: always yes. His reference is a virus.
  }
  const REFS = ['lee', 'morgan', 'gary'];
  function render() {
    if (!rootEl || !route) return;
    const r = ROUTES[route], d = draft;
    if (closedFor()) {
      rootEl.innerHTML = `<div class="cp-app"><div class="cp-done">${app().done ? '✔ Application submitted.<br><small>Position may already be filled.</small>' : 'This posting is closed.'}</div></div>`;
      return;
    }
    const ready = d.resume != null && d.ref && d.keys >= LETTER_KEYS;
    rootEl.innerHTML = `<div class="cp-app">
      <div class="cp-head"><b>Apply:</b> ${r.title} <small>Internal candidates • 1 application per cycle</small></div>
      <div class="cp-step"><div class="cp-n">1</div><div class="cp-body"><b>Resume</b> <small>(from My Computer)</small>
        <div class="cp-files bevel-in">${MY_FILES.map((f, i) => `<div class="cp-file${d.resume === i ? ' on' : ''}" data-file="${i}">${f.icon()}<span>${Comms.esc(f.name)}</span></div>`).join('')}</div></div></div>
      <div class="cp-step"><div class="cp-n">2</div><div class="cp-body"><b>Reference</b> <small>(ask a coworker)</small>
        <div class="cp-refs">${REFS.map(id => { const p = Comms.person(id), a = d.asked[id];
          return `<div class="cp-ref bevel-out${d.ref === id ? ' on' : ''}${a && !a.ok ? ' no' : ''}" data-ref="${id}">
            <span class="avatar" style="width:26px;height:26px;background:${p.color}">${p.name[0]}</span><b>${p.name}</b>
            <small>${a ? Comms.esc(a.body) : 'Ask'}</small></div>`; }).join('')}</div></div></div>
      <div class="cp-step"><div class="cp-n">3</div><div class="cp-body"><b>Cover letter</b> <small>(mash keys)</small>
        <div class="cp-mash bevel-in" tabindex="0">${d.words && d.words.length ? Comms.bodyHtml([d.words]) : '<span class="cp-ph">MASH KEYS HERE</span>'}</div>
        <div class="meter bevel-in cp-meter"><i style="width:${Math.min(100, 100 * d.keys / LETTER_KEYS)}%"></i></div></div></div>
      <div class="cp-foot"><button class="bevel-btn cp-submit"${ready ? '' : ' disabled'}>Submit application</button></div>
    </div>`;
    rootEl.querySelectorAll('[data-file]').forEach(el => el.addEventListener('click', () => { Sound.click(); d.resume = +el.dataset.file; render(); }));
    rootEl.querySelectorAll('[data-ref]').forEach(el => el.addEventListener('click', () => {
      const id = el.dataset.ref;
      if (!d.asked[id]) { d.asked[id] = refAnswer(id); Sound.pop(); }
      else Sound.click();
      if (d.asked[id].ok) d.ref = id; else Sound.error();
      render();
    }));
    const mash = rootEl.querySelector('.cp-mash');
    mash.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || e.key === 'Escape') return;
      e.preventDefault();
      d.keys++;
      // Same gibberish as every other message (the player's Gibberish style; Josh, Nov 8).
      d.words = d.words || [];
      if (!d.words.length || !(d.left > 0)) { d.words.push(10); d.left = 2 + Math.floor(Math.random() * 4); }
      else { d.words[d.words.length - 1] += 9; d.left--; }
      Sound.clack();
      mash.innerHTML = Comms.bodyHtml([d.words]);
      rootEl.querySelector('.cp-meter i').style.width = Math.min(100, 100 * d.keys / LETTER_KEYS) + '%';
      const sub = rootEl.querySelector('.cp-submit');
      sub.disabled = !(d.resume != null && d.ref && d.keys >= LETTER_KEYS);
    });
    mash.addEventListener('click', () => mash.focus());
    rootEl.querySelector('.cp-submit').addEventListener('click', submit);
    if (d.resume != null && d.ref) mash.focus();
  }

  function submit() {
    if (!open() || app().done) return;
    const d = draft, a = app();
    Object.assign(a, { route, resume: MY_FILES[d.resume].resume ? 'ok' : MY_FILES[d.resume].name, ref: d.ref, done: true, at: Game.day });
    Game.stat('applied');
    Sound.chime();
    OS.close('careers');
    OS.toast(`<div>✔ <b>Application submitted</b><br>${ROUTES[route].title}</div>`, { timeout: 4000 });
    const subj = 'Application received: ' + ROUTES[route].title;
    OS.after(1, () => Comms.email({ from: 'hr', subj, body: [['your application', 'has been received', 40], [70, 'position may', 'already be filled', 40], [50, 'do not reply', 30]] }));
    if (a.resume !== 'ok') OS.after(8, () => Comms.email({ from: 'hr', subj: 'RE: ' + subj, body: [['\u{1F633}', 40], ['we received', a.resume, 40], [70, 'was this', 'your resume?', 40], [60, 'it has been', 'added to your file', 40]] }));
    if (a.ref === 'gary') OS.after(12, () => Comms.email({ from: 'it', subj: 'Quarantined: reference_letter.exe', body: [['an attachment', 'from Gary', 40], ['was quarantined', '\u{1F9A0}', 40], [70, 'reference', 'not delivered', 40]] }));
    if (a.ref && a.ref !== 'gary') OS.after(6, () => Comms.quack(a.ref, [['sent HR', 'your reference', '\u{1F44D}'], [60, 'you owe me', 40]]));
    Game.emit('applied', a);
  }

  // ---------- Day 10, 1:30 PM: the panel interview (Day 0 again, but now they're tough) ----------
  // A video call with the route's panel: two questions (one good answer each), then one live test from the role.
  // The score (0-1) feeds the offer. Only if you applied. Closing the window walks out of your own interview.
  const PANEL = { lead: ['victor', 'hr', 'morgan'], senior: ['dana', 'lee'], eng: ['dale', null] };
  const QS = [
    { q: [['where do you see', 'yourself', 'in 5 years?', 40]], a: [['\u{1F4C8}', 'Here, but higher', 1], ['\u{1F3D6}️', 'Retired', 0], ['\u{1FA91}', 'In your chair', 0]] },
    { q: [['your biggest', 'weakness?', 40]], a: [['\u{1F369}', 'The donuts', 0], ['\u{1F4BC}', 'I care too much', 1], ['\u{1F937}', 'Meetings', 0]] }
  ];
  // The live test, by route. `ok` = the index of the right choice.
  const TESTS = {
    lead: { ask: [['delegate', 'this card', '\u{1F4CB}', 40]], card: 'Q3 board deck (due today)', ok: 1,
      choices: [['\u{1F334}', 'Pat', 'Out of office'], ['\u{1F7E2}', 'Lee', 'Free'], ['\u{1F9D1}‍⚖️', 'Morgan', 'On this panel']] },
    senior: { ask: [['fix', 'this chart', 'in 60 seconds', '⏱️', 40]], card: 'Revenue by Region: a pie with 16 slices', ok: 0, timed: 60,
      choices: [['\u{1F4CA}', 'Bar chart', 'by region'], ['\u{1F369}', '3D donut', 'more slices'], ['\u{1F967}', 'Bigger pie', 'same slices']] },
    eng: { ask: [['why is', 'Region', 'NULL?', '\u{1F914}', 40]], card: 'Click the line with the bug', ok: 2, code: true,
      choices: [['', 'SELECT s.client, r.region, s.revenue', ''], ['', 'FROM sales s', ''], ['', 'LEFT JOIN regions r ON s.client = r.region', ''], ['', 'WHERE s.status = \'Open\'', '']] }
  };
  let pRoot = null, pTimer = null;
  const iv = () => app().interview || (app().interview = { step: 0, score: 0, pts: 0 });
  function panelStart() {
    const a = app();
    if (!a.done || a.interview) return;
    iv();
    Sound.alert();
    OS.open('panel');
    OS.toast(`\u{1F4F9}<div><b>Your panel interview</b><br>${ROUTES[a.route].title}: now</div>`, { timeout: 5000, cls: 'urgent' });
  }
  function panelBuild(root) { pRoot = root; panelRender(); }
  function face(id, size = 84) {
    if (!id) return `<div class="pn-tile"><div class="pn-black"></div><div class="pn-name">g4ry <small>(camera off)</small></div><div class="bub pn-bub"></div></div>`;
    return `<div class="pn-tile" data-who="${id}">${UI.head(Comms.person(id), { size })}<div class="pn-name">${Comms.person(id).name}</div><div class="bub pn-bub"></div></div>`;
  }
  function say(who, body, ms = 3500) {
    const b = pRoot && pRoot.querySelector(`.pn-tile[data-who="${who}"] .pn-bub`);
    if (!b) return;
    b.innerHTML = Comms.bodyHtml(body, { chat: true }); b.classList.add('show');
    Sound.speak(who, { syllables: 4, vol: 0.12 });
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), ms);
  }
  function panelRender() {
    if (!pRoot) return;
    const a = app(), s = a.interview;
    if (!a.done || !s) { pRoot.innerHTML = '<div class="empty-app">No interview scheduled.</div>'; return; }
    const cast = PANEL[a.route], lead = cast[0];
    const tiles = `<div class="pn-tiles">${cast.map(id => face(id)).join('')}<div class="pn-tile you"><div class="cam-off">You</div><div class="pn-name">You</div></div></div>`;
    let stage = '';
    if (s.done) stage = `<div class="pn-q"><b>That's the interview.</b><br><small>We'll be in touch. Position may already be filled.</small></div>`;
    else if (s.step < QS.length) {
      const q = QS[s.step];
      stage = `<div class="pn-q">Question ${s.step + 1} of ${QS.length + 1}</div><div class="pn-ans">${q.a.map((x, i) => `<button class="bevel-btn pn-btn" data-a="${i}">${x[0]} ${x[1]}</button>`).join('')}</div>`;
    } else {
      const t = TESTS[a.route];
      stage = `<div class="pn-q">Live test: <b>${t.card}</b>${t.timed ? ` <span class="pn-timer" data-timer>${s.left ?? t.timed}s</span>` : ''}</div>
        <div class="pn-ans${t.code ? ' code' : ''}">${t.choices.map((c, i) => `<button class="bevel-btn pn-btn" data-t="${i}">${c[0] ? c[0] + ' ' : ''}<b>${Comms.esc(c[1])}</b>${c[2] ? ` <small>${c[2]}</small>` : ''}</button>`).join('')}</div>`;
    }
    pRoot.innerHTML = `<div class="pn-app"><div class="pn-top"><b>Panel interview: ${ROUTES[a.route].title}</b><span class="rec">● REC</span></div>${tiles}<div class="pn-stage">${stage}</div></div>`;
    pRoot.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => answer(+b.dataset.a)));
    pRoot.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => test(+b.dataset.t)));
    if (s.done) return;
    // Each step opens with the panel asking.
    if (s.step < QS.length) setTimeout(() => say(lead, QS[s.step].q), 300);
    else {
      const t = TESTS[a.route];
      setTimeout(() => say(lead, t.ask), 300);
      if (t.timed && !pTimer) {
        s.left = s.left ?? t.timed;
        pTimer = setInterval(() => {
          if (Game.paused) return;
          s.left--;
          const el = pRoot && pRoot.isConnected && pRoot.querySelector('[data-timer]');
          if (el) el.textContent = s.left + 's';
          if (s.left <= 0) test(-1);
        }, 1000);
      }
    }
    if (a.route === 'lead' && s.step === 0 && !s.morganSaid) { s.morganSaid = true; setTimeout(() => say('morgan', [['fun fact', 40], ['I also', 'applied', '\u{1F642}']]), 2200); }
  }
  function answer(i) {
    const s = iv(), q = QS[s.step], a = app();
    if (!q) return;
    const good = q.a[i][2];
    s.pts += good; s.step++;
    Sound.click();
    const who = PANEL[a.route].filter(Boolean)[s.step % PANEL[a.route].filter(Boolean).length];
    panelRender();
    setTimeout(() => say(who, good ? [['\u{1F44D}', 'great answer', 40]] : [['\u{1F610}', 40], ['noted', 30]], 1800), 50);
  }
  function test(i) {
    const s = iv(), a = app(), t = TESTS[a.route];
    if (s.done) return;
    clearInterval(pTimer); pTimer = null;
    const good = i === t.ok;
    s.pts += good ? 2 : 0;
    s.score = s.pts / (QS.length + 2);
    s.done = true;
    Game.stat('panelDone');
    good ? Sound.toot() : Sound.wahwah();
    panelRender();
    const lead = PANEL[a.route][0];
    setTimeout(() => say(lead, i < 0 ? [['⏰', "time's up", 40]] : good ? [['\u{1F4AF}', 40], ['impressive', 40]] : [['hm', 40], ['interesting', 'choice', 40]], 2600), 100);
    setTimeout(() => say(lead, [['thanks', '\u{1F44B}', 40], [60, "we'll be", 'in touch', 40]], 3000), 2900);
    setTimeout(() => OS.close('panel'), 6500);
  }
  // Walking out of your own interview: it counts as what you'd done so far.
  function panelClose() {
    const s = app().interview;
    clearInterval(pTimer); pTimer = null;
    if (s && !s.done) { s.done = true; s.walked = true; s.score = s.pts / (QS.length + 2); Game.stat('panelWalkout'); }
    pRoot = null;
  }

  // ---------- Day 10: the offer (Friday's report) ----------
  // Fit = your strength for that role as a share of your strongest. Plus the career bar, a real resume, a real reference.
  function decide() {
    const a = app();
    if (Career.state.path) return Career.state.offer;
    let res;
    if (!a.done) res = { path: 'senior', stayed: true };
    else {
      const r = ROUTES[a.route], lean = Career.state.lean || {};
      const top = Math.max(1, ...Object.values(lean));
      const fit = (lean[r.lean] || 0) / top;
      const panel = a.interview && a.interview.done ? a.interview.score : 0;
      const score = 0.5 * fit + 0.15 * (Career.state.points / Career.END.at) + 0.15 * panel + (a.resume === 'ok' ? 0.1 : 0) + (a.ref && a.ref !== 'gary' ? 0.1 : 0);
      // A strong fit plus a decent interview always gets it (CAREERS.md 3).
      const won = a.route === 'senior' || (fit >= 0.999 && panel >= 0.5) || score >= 0.6;
      res = won ? { path: a.route } : { path: 'senior', lost: a.route, to: a.route === 'lead' ? 'Morgan' : 'a contractor (start date TBD)' };
      res.score = Math.round(score * 100) / 100;
    }
    res.title = ROUTES[res.path].title;
    Career.state.path = res.path;
    Career.state.offer = res;
    if (res.stayed) Career.state.raise += 0.03;            // the retention bonus
    Game.title = res.title;
    return res;
  }
  function offer(box) {
    const res = decide(), a = app();
    const lines = [];
    if (res.lost) lines.push(`<span class="cr-sys">\u{1F4C4} Application: <b>${ROUTES[res.lost].title}</b></span> <span class="pdo-no">Not selected</span> <small>(we went with an internal candidate: ${res.to})</small>`);
    else if (a.done) lines.push(`<span class="cr-sys">\u{1F4C4} Application: <b>${ROUTES[a.route].title}</b></span> <span class="pdo-yes">Offer extended \u{1F389}</span>`);
    else lines.push(`<span class="cr-sys">\u{1F4C4} Applications: none</span> <small>(retention bonus: <b class="cr-raise">+$0.03/hr</b>)</small>`);
    lines.push(`<span class="cr-sys">\u{1F4BE} HR record updated <span class="cr-field">Title: <b>${res.title}</b></span></span> <small>Effective Monday</small>`);
    box.innerHTML = `<div class="cr-head">Internal Opportunities <span>(cycle closed)</span></div>${lines.map(l => `<div class="pdo-line">${l}</div>`).join('')}`;
    Sound.chime();
    HUD.setTitle(res.title, true);
  }

  // Thursday 5:00 PM: the cycle closes. Not applying is a choice too.
  OS.onMinute(m => {
    if (Game.day === DEADLINE_DAY && m >= DEADLINE && !app().done && !app().declined && !app().closed) app().closed = true;
  });

  const windowApp = { id: 'careers', title: 'Careers Portal', noIcon: true, iconSvg: TrainingApp.iconSvg || '',
    windowTitle: () => 'Careers Portal' + (route ? ' - ' + ROUTES[route].title : ''), width: 560, height: 560, x: 360, y: 40, build, onArg };
  const panelApp = { id: 'panel', title: 'Panel Interview', noIcon: true, iconSvg: TrainingApp.iconSvg || '',
    windowTitle: () => 'Video call - Panel interview', width: 640, height: 470, x: 320, y: 50, build: panelBuild, onClose: panelClose };
  return { ROUTES, post, postingsHtml, wire, decide, offer, panelStart, app: windowApp, panelApp, state: app };
})();
