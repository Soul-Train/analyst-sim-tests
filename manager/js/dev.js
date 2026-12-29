// Dev menu (Josh, Nov 6): F1 opens it. For testing only. Jump to any day (with the story so far filled in),
// move the clock, set meters, grant access, release any ticket, end the day, and set story choices.
const Dev = (() => {
  const SKIP = 'analystsim.devNoLogin';
  let el = null;
  const LAST_DAY = 15;
  const dayOf = t => t.micro ? 0 : (t.day || (t.later ? 99 : 1));     // the day a ticket belongs to (Day 1 = not 'later')

  // Story choices you can set before jumping (or flip now). Each is a stat the game reads.
  const CHOICES = [
    ['rounded', 'Day 6: rounded the $3 (instead of finding it)'],
    ['leaked', 'Day 7: told Pat about the layoffs email'],
    ['discreet', 'Day 7: kept the layoffs email confidential'],
    ['creditLost', 'Day 9: let Morgan take the credit'],
    ['creditClaimed', 'Day 9: corrected Morgan in #general'],
    ['whDirect', 'PreQueL: live Insight connection unlocked'],
    ['angryShot', 'Victor\'s "filters don\'t work" gag already happened'],
    ['toldGary', 'Day 8: told Gary the PreQueL server name'],
    ['letMorganPresent', 'Day 11: let Morgan present your weekly numbers'],
    ['helpedLee', 'Day 12: did Lee\'s favor (cleaned Lee\'s review file)'],
    ['morganConfessed', 'Day 13: told Morgan you\'re not ok (Morgan confessed)'],
    ['croppedVendor', 'Day 14: let Victor leave out Totally Legit Consulting'],
    ['gaveGary', 'Day 15: sent Gary the vendor file']
  ];
  const TAUGHT = ['chart', 'table', 'filters', 'style-logo', 'style-threeD', 'style-gradient', 'style-pop', 'gridrows', 'snip'];

  // Build tomorrow-style save for day `n` and load it: earlier days' tasks done, access granted, tools taught.
  // Josh, Nov 13: "any time I fast forward to any day, the previous work on the other days should be completed, as it
  // is relevant to the events of the current day". Every earlier task you haven't done gets its real finished work in
  // My Files, the way a player would have left it: the cleaned + saved sheet, or the chart / table / snip made from a
  // cleaned copy of its file (so a later day that reopens it, like the Boss's Day 2 snip, finds it). Decks and SharePit
  // fixes are only marked done. (Their request emails from days you skipped were never received, so they aren't there.)
  function finishWork(t) {
    if (t.spec.deck || t.spec.sharepit || !t.correct) return null;
    if (t.spec.cleanOnly) return deliverable(t);
    const def = Tickets.FILES[t.correct] || {};
    const src = (def.kind || 'xlsx') === 'xlsx' ? Files.cleanUp(Files.download(t.correct)) : null;
    const f = deliverable(t);
    if (src && f.kind === 'dash') { f.srcId = src.id; f.srcName = src.name; }
    if (src && f.export) f.export.srcName = src.name;
    return f;
  }
  // Josh, Nov 13: "send all skipped email days too". Each skipped day's own emails (its morning mail and timed ones,
  // from a dry run of that day: Day.replayMail) and each skipped task's request email with your reply and finished
  // file under it, all already read, oldest first. A day counts as skipped when the Inbox has nothing from it.
  // (Emails sent only in reaction to something you do, and Quack messages, aren't recreated.)
  function finishEarlierWork(n) {
    const lived = new Set(Comms.emails.map(e => e.day));
    const quiet = (args, d, at) => {
      if (Comms.emails.some(e => e.from === args.from && e.subj === args.subj)) return null;   // already there
      const e = Comms.email(Object.assign({}, args, { silent: true }));
      if (!e || !e.id) return null;
      e.unread = false; e.day = d; e.time = OS.fmt(at);
      return e;
    };
    const days = [...new Set(Work.tickets.filter(t => !t.micro).map(dayOf))].filter(d => d < n);
    for (let d = 1; d < n; d++) if (!days.includes(d)) days.push(d);
    days.sort((a, b) => a - b).forEach(d => {
      if (!lived.has(d)) (Day.replayMail(d) || []).forEach(m => { try { quiet(m.args, d, m.at); } catch (e) { /* skip */ } });
      Work.tickets.forEach(t => {
        if (t.micro || dayOf(t) !== d || t.state === 'done') return;
        try {
          const f = finishWork(t);
          if (f) t.sentFile = f.id;                                   // a follow-up threads what you sent
          if (t.via === 'quack' || Comms.emails.some(e => e.ticketId === t.id)) return;
          const e = quiet({ from: t.owner, subj: t.subj, body: t.body, thread: t.thread || null, attachments: (t.files || []).slice(), ticketId: t.id }, d, 10 * 60);
          if (e) { Comms.mine(e, f ? { attachments: [f.id] } : { label: '(sent)' }); e.replied = true; e.unread = false; }
        } catch (err) { console.warn('[dev] could not finish', t.id, err); }
      });
    });
  }
  function jump(n, opts = {}) {
    if (n > 1) finishEarlierWork(n);
    const s = Save.snapshot();
    ['Day', 'CalendarApp', 'Meeting', 'Updates'].forEach(k => { delete s.data[k]; });
    s.day = s.data.Game.day = n;
    s.minutes = 9 * 60;
    s.fresh = true;
    const d = s.data;
    // Day 1 is a clean start (Josh, Nov 8: jumping back to Day 1 kept the old mail and finished tasks, so the opening
    // emails piled up again and the Boss's never came). Only the password (or 'dev') and settings carry over.
    if (n === 1) {
      Object.keys(d).forEach(k => { if (!['Password', 'Settings'].includes(k)) delete d[k]; });
      d.Game = { day: 1, title: null, stats: {}, dayStart: {} };
      if (!d.Password.main) d.Password.main = 'dev';
      d.Password.onSticky = false;
    }
    if (n > 1) {
      d.Access.state = { quack: 'ready', insight: 'ready' };
      if (!d.Password.main) d.Password.main = 'dev';
      const st = d.Game.stats;
      // Only what the skipped days really taught (Josh, Nov 13: a Day 2 jump marked every tool taught, so a filler asked
      // for a table before the Boss's "just make it a table" ever came): each earlier task's tools, plus Snip once
      // Day 2's call is behind you.
      const taught = new Set(n > 2 ? ['snip'] : []);
      Work.tickets.filter(t => !t.micro && dayOf(t) < n).forEach(t => HowTo.needs(t).forEach(f => taught.add(f)));
      TAUGHT.forEach(f => { if (taught.has(f)) st['taught_' + f] = st['taught_' + f] || 1; });
      st.cleanDelivered = st.cleanDelivered || 1; st.chartsDelivered = st.chartsDelivered || 1; st.rowsDeleted = st.rowsDeleted || 1;
      const defs = Object.fromEntries(Tickets.LIST.map(t => [t.id, t]));
      d.Work.tickets.forEach(o => {
        const t = defs[o.id];
        if (!t || t.micro) return;
        if (dayOf(t) < n && o.state !== 'done') o.state = 'done';   // t1 too (it used to stay pending; Josh, Nov 13: all earlier work done)
        // Stamp the day it came and went (Nov 15 test: without it, Day 1's t1 counted as done today, so the queue waited
        // all day for its follow-up, "just make it a table", and Day 2 had no tasks after the Boss's call).
        if (dayOf(t) < n && o.state === 'done') { o.gotDay = o.gotDay || dayOf(t); o.doneDay = o.doneDay || dayOf(t); }
      });
    }
    CHOICES.forEach(([k]) => { if (opts[k]) d.Game.stats[k] = 1; else delete d.Game.stats[k]; });
    try {
      localStorage.setItem(Save.KEY + 'auto', JSON.stringify({ meta: { day: n, time: '9:00 AM', title: d.Game.title || 'Junior Analyst I', impact: Math.round((d.Game.meters || {}).impact || 0), savedAt: Date.now() }, s }));
      sessionStorage.setItem(SKIP, '1');
    } catch (e) { console.error('[dev]', e); }
    Save.load('auto');
  }
  function skipLogin() {
    try { const v = sessionStorage.getItem(SKIP); sessionStorage.removeItem(SKIP); return !!v; } catch (e) { return false; }
  }

  // The task you're looking at: the email selected in the Inbox (its ticket, or an open task from that sender), else the oldest open task.
  function lookingAt() {
    const open = Work.tickets.filter(t => t.state === 'open');
    const e = OS.isOpen('inbox') && InboxApp.selectedEmail;
    if (e) {
      const t = open.find(x => x.id === e.ticketId) || open.find(x => x.owner === e.from);
      if (t) return t;
    }
    return open.slice().sort((a, b) => a.arrived - b.arrived)[0] || null;
  }
  const btn = (label, act) => `<button class="bevel-btn" data-act="${act}">${label}</button>`;
  function render() {
    const pending = Work.tickets.filter(t => t.state === 'pending' && !t.micro);
    const open = Work.tickets.filter(t => t.state === 'open');
    el.innerHTML = `
      <div class="dev-head"><b>\u{1F6E0}️ Dev menu</b><span>F1 to close • testing only</span><button class="bevel-btn" data-act="close">✕</button></div>
      <div class="dev-body">
        <section><h4>The task you're looking at</h4>
          ${(() => { const t = lookingAt(); return t ? `<div class="dev-row"><b>${t.id}</b> • ${t.owner}: ${t.subj}${btn('✅ Complete it (perfect delivery)', 'complete')}${btn('📤 Send it for real (F2)', 'auto')}</div>` : '<small>No open task. (Select its email in the Inbox, or it picks the oldest open task.)</small>'; })()}
          <small>F2 anywhere: builds the right file and sends it as your reply, like you did it.</small>
          <div class="dev-row">${btn(autoT ? '⏹ Stop autoplay (F3)' : '▶ Autoplay: watch the day at 4× (F3)', 'autoplay')}</div>
        </section>
        <section><h4>Jump to a day</h4>
          <div class="dev-row">${Array.from({ length: LAST_DAY }, (_, i) => `<button class="bevel-btn dev-day${Game.day === i + 1 ? ' cur' : ''}" data-day="${i + 1}">${i + 1}</button>`).join('')}</div>
          <label><input type="checkbox" data-opt="t1" checked> t1 done (so Day 2's "make it a table" comes)</label>
          <small>Earlier days' tasks are marked done, Quack + Insight granted, every how-to marked seen, password "dev" if none. Skips the login.</small>
        </section>
        <section><h4>Story choices</h4>
          ${CHOICES.map(([k, label]) => `<label><input type="checkbox" data-opt="${k}" ${Game.stats[k] ? 'checked' : ''}> ${label}</label>`).join('')}
          <div class="dev-row">${btn('Apply now (this day)', 'choices')}</div>
        </section>
        <section><h4>Clock • ${OS.fmt(OS.minutes)} • Day ${Game.day}${OS.running ? '' : ' (paused)'}</h4>
          <div class="dev-row">${btn(OS.running ? '⏸ Pause' : '▶ Run', 'clock')}${btn('+15 min', 'skip15')}${btn('+1 hour', 'skip60')}${btn('End the day (5:00)', 'end')}</div>
          <div class="dev-row">Set time <select data-time>${Array.from({ length: 17 }, (_, i) => { const m = 9 * 60 + i * 30; return `<option value="${m}">${OS.fmt(m)}</option>`; }).join('')}</select>${btn('Go (fires beats)', 'time')}</div>
        </section>
        <section><h4>Meters</h4>
          <div class="dev-row">${['impact', 'velocity', 'synergy'].map(k => `<label>${k} <input type="number" min="0" max="100" value="${Math.round(Game.meters[k])}" data-meter="${k}"></label>`).join('')}${btn('Set', 'meters')}</div>
          <div class="dev-row">Hidden: morality ${Game.stats.morality || 0} • competence ${Game.stats.competence || 0}</div>
          <div class="dev-row">Standing: <b>${Career.RATING[Career.standing()]}</b> ${btn('Needs Improvement', 'st_low')}${btn('Meets', 'st_mid')}${btn('Exceeds', 'st_high')}${btn('Just recovered', 'st_up')} <small>(Week 2 on: today's reactions fire right away)</small></div>
        </section>
        <section><h4>Access and features</h4>
          <div class="dev-row">${btn('Grant Quack + Insight', 'access')}${btn('Snip on', 'snip')}${btn('Mute (?mute)', 'mute')}${btn('Game settings (Esc)', 'pause')}</div>
        </section>
        <section><h4>Tickets • ${open.length} open: ${open.map(t => t.id).join(', ') || 'none'}</h4>
          <div class="dev-row"><select data-ticket>${pending.map(t => `<option value="${t.id}">${t.id} • Day ${dayOf(t) === 99 ? '?' : dayOf(t)} • ${t.owner}: ${t.subj}</option>`).join('')}</select>${btn('Release', 'release')}</div>
          <div class="dev-row">${btn('Release a micro task', 'micro')}${btn('Send a Gary tip', 'tip')}</div>
          <div class="dev-row">Virus: ${['duck', 'flip', 'comic', 'popup'].map(v => btn(v, 'vx_' + v)).join('')}${btn('Cure', 'cure')}${btn('Stapley', 'stapley')}${btn('Boss call', 'onboard')}${btn('Close all open', 'closeall')}</div>
        </section>
      </div>`;
  }

  function act(a, target) {
    const opts = {};
    el.querySelectorAll('[data-opt]').forEach(c => { opts[c.dataset.opt] = c.checked; });
    if (a === 'close') return toggle(false);
    if (target && target.dataset.day) { jump(+target.dataset.day, opts); return; }
    if (a === 'choices') CHOICES.forEach(([k]) => { if (opts[k]) Game.stats[k] = 1; else delete Game.stats[k]; });
    if (a === 'clock') OS.running ? OS.stopClock() : OS.startClock();
    if (a === 'skip15') OS.skip(15);
    if (a === 'skip60') OS.skip(60);
    if (a === 'end') { OS.skip(Math.max(1, 17 * 60 - OS.minutes)); toggle(false); return; }
    if (a === 'time') { const m = +el.querySelector('[data-time]').value; m > OS.minutes ? OS.skip(m - OS.minutes) : OS.setMinutes(m); }
    if (a === 'meters') el.querySelectorAll('[data-meter]').forEach(i => { const k = i.dataset.meter; Game.adjust(k, Math.max(0, Math.min(100, +i.value)) - Game.meters[k], ''); });
    if (a === 'access') { Access.state.quack = 'ready'; Access.state.insight = 'ready'; Game.emit('access'); }
    if (a === 'snip') { Game.features.snip = true; document.getElementById('snip-btn').style.display = ''; }
    if (a === 'mute') { location.search = '?mute'; return; }
    if (a === 'pause') { toggle(false); Pause.show(); return; }
    if (a === 'release') { const id = el.querySelector('[data-ticket]').value; const t = Work.get(id); if (t && t.later) t.later = false; Work.release(id); }
    if (a === 'micro') { const t = Tickets.MICRO.map(d => Work.get(d.id)).find(x => x.state === 'pending'); if (t) Work.release(t.id); }
    if (a === 'tip') { const t = Tips.TIPS.find(x => !Tips.state.sent.includes(x.id)); if (t) Tips.send(t); }
    if (a.startsWith('vx_')) { toggle(false); Security.infect(a.slice(3)); return; }
    if (a === 'cure') Security.cure();
    if (a === 'stapley') { toggle(false); Stapley.summon(); return; }
    if (a === 'onboard') { toggle(false); Onboard.run(); return; }
    if (a === 'complete') { const t = lookingAt(); if (t) Work.devComplete(t.id); }
    if (a === 'auto') autoComplete();
    if (a === 'autoplay') { toggle(false); autoplay(); return; }
    if (a.startsWith('st_')) {
      const s = Career.state.standing, b = a.slice(3);
      if (b === 'up') Object.assign(s, { band: 'mid', prev: 'low', moved: 'up' });
      else Object.assign(s, { band: b, prev: b, moved: null });
    }
    if (a === 'closeall') Work.tickets.filter(t => t.state === 'open').forEach(t => Work.forceDone(t.id));
    render();
  }

  function toggle(on = !el) {
    if (!on) { if (el) el.remove(); el = null; return; }
    el = document.createElement('div');
    el.id = 'devmenu';
    OS.stage.appendChild(el);
    render();
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) act(b.dataset.act, b); });
    el.addEventListener('keydown', e => e.stopPropagation());
  }
  // F2 (Josh, Nov 6): auto-complete the task you're looking at, the way you'd really do it. It makes the right
  // deliverable (a cleaned + saved sheet, a .dash, a table export, or a chart snip), puts it in your reply (the task's
  // email gets "You wrote:" + the file; Quack gets your message), and sends it through the normal judging: their real
  // reply, the points, the follow-ups. Slide decks fall back to the dev menu's instant complete.
  function deliverable(t) {
    const s = t.spec, defId = t.correct, src = Tickets.FILES[defId] || {}, srcName = src.name || defId;
    if (s.cleanOnly) return Files.cleanUp(Files.download(defId));
    if (s.table) return Files.saveExport({ ticketId: t.id, defId, group: s.group, clean: true, cols: [], rows: [], srcName });
    const style = !s.style || s.style.clean ? {} : JSON.parse(JSON.stringify(s.style));
    const chart = { group: s.group != null ? s.group : 0, type: s.type || 'bar', color: s.color || 'blue', excluded: (s.filters || []).slice(), style };
    if (s.highlight) { chart.hi = 'best'; chart.hiMax = true; }      // the biggest one, highlighted (Day 4's tool)
    if (s.page) chart.pageCount = s.page;                             // "next to your other chart" (Day 2's +, Nov 15)
    if (s.screenshot) {
      const bars = [60, 90, 45, 75].map((v, i) => `<rect x="${20 + i * 45}" y="${110 - v}" width="30" height="${v}" fill="#1F5FBF"/>`).join('');
      return Files.saveSnip({ html: `<svg viewBox="0 0 200 120" style="width:200px;background:#fff">${bars}</svg>`,
        snip: { source: 'chart', ticketId: t.id, defId, chart, clean: true } });
    }
    return Files.saveDash({ ticketId: t.id, defId, chart, clean: true, srcName });
  }
  function autoComplete(t = lookingAt()) {
    if (!t) { OS.toast && OS.toast('No open task to complete'); return; }
    if (t.spec.deck || t.spec.sharepit) { Work.devComplete(t.id); return; }
    const channel = channelOf(t);                                     // the channel they like (Pat: Quack, even for email tasks); email if they muted you
    const times = t.spec.vibe ? Math.max(1, 3 - (t.attempts || 0)) : 1;      // "I'll know it when I see it" approves try 3
    for (let i = 0; i < times; i++) {
      const f = deliverable(t);
      if (channel === 'quack') {
        Comms.youSaid(t.owner, [f.id], 'send', null);
        Work.deliver({ to: t.owner, channel, attachments: [f.id] });
      } else {
        const e = Comms.emails.find(x => x.ticketId === t.id) || Comms.emails.find(x => x.from === t.owner && x.subj.replace(/^(RE: )+/, '') === t.subj.replace(/^(RE: )+/, ''));
        if (e) { Comms.mine(e, { attachments: [f.id] }); e.replied = true; Game.emit('mail'); }
        Work.deliver({ to: t.owner, channel, attachments: [f.id], subj: e ? e.subj : t.subj });
      }
      last = f;
    }
    if (el) render();
    return last;
  }
  let last = null;
  // Autoplay's version, acted out on screen (Josh, Nov 7: "show the windows popping up and the tasks getting done").
  // Open the request (the email in the Inbox, or the Quack chat), and then:
  //   a sheet to clean: download it, open it in Grid, click the red cells and the junk rows one by one, fix the
  //   rest (the fix-wheel cells), save, and reply with it;
  //   a chart, table or snip: make it, show it (Insight / Pictures) for a moment, and reply with it.
  // Ends on the email or chat, showing your reply with the file.
  // Every autoplay step waits here: it holds while the Esc menu is open, and stops the task dead once F3 turns autoplay off.
  const STOPPED = 'autoplay off';
  const pause = async ms => {
    await new Promise(r => setTimeout(r, ms));
    while (autoT && Game.paused) await new Promise(r => setTimeout(r, 200));
    if (!autoT) throw new Error(STOPPED);
  };
  const quiet = e => { if (!(e && e.message === STOPPED)) console.error('[autoplay]', e); };
  const channelOf = t => { if (Work.mutedMe(t.owner)) return 'email'; const pref =t.offBooks && t.via ? t.via : (Game.people[t.owner] || {}).prefers; return pref === 'quack' || pref === 'email' ? pref : t.via === 'quack' ? 'quack' : 'email'; };
  const emailOf = t => Comms.emails.find(x => x.ticketId === t.id) || Comms.emails.find(x => x.from === t.owner && x.subj.replace(/^(RE: )+/, '') === t.subj.replace(/^(RE: )+/, ''));
  // Josh, Nov 8: "all steps simulated that a real person would do". Real pointer and key events on the real buttons:
  // select the email, click the attachment, Open from the download toast, fix the sheet cell by cell (red = click,
  // fix wheel = hold and drag, blanks = double-click and type, junk rows = click), Save, close Grid, Reply, Attach,
  // pick the file, mash keys until Send lights up, Send. (Still made through the API: the chart / table / snip itself
  // in Insight, and slide decks.)
  const $ = s => document.querySelector(s);
  const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  // Nothing is clicked through another window (Josh, Nov 13: "that's impossible for a player"): scroll it into view,
  // and if its window is minimized or covered, bring that window to the front first (like clicking its taskbar tab).
  function front(el) {
    if (!el || !el.isConnected) return;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const win = el.closest('.win[data-app]');
    if (!win) return;
    const { x, y } = center(el), top = document.elementFromPoint(x, y);
    if (top && (top === el || el.contains(top))) return;
    OS.open(win.dataset.app);                                       // an open window: restores and raises it
  }
  function press(el) {                                             // a real click: down, up, click
    if (!el) return false;
    front(el);
    const { x, y } = center(el), o = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1 };
    el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o));
    el.dispatchEvent(new MouseEvent('click', o));
    return true;
  }
  async function waitFor(fn, ms = 4000) { const end = Date.now() + ms; let v; while (!(v = fn()) && Date.now() < end) await pause(120); return v; }
  async function mash(box) {                                       // type until Send lights up
    const m = box && box.querySelector('.mash'), send = box && box.querySelector('.send-btn');
    if (!m || !send) return false;
    front(m); m.focus();
    for (let i = 0; i < 60 && send.disabled; i++) { m.dispatchEvent(new KeyboardEvent('keydown', { key: 'asdfjkl'[i % 7], bubbles: true, cancelable: true })); await pause(70); }
    return !send.disabled;
  }
  async function attachAndSend(box, f) {
    if (f) {
      press(box.querySelector('.attach-btn'));
      const modal = await waitFor(() => [...document.querySelectorAll('.modal')].find(x => x.querySelector('.pick-list')));
      if (modal) {
        await pause(400); press(modal.querySelector(`tr[data-id="${f.id}"]`)); await pause(400);
        press(modal.querySelector('.modal-btns .primary')); await pause(400);
      }
    }
    if (!(await mash(box))) return false;
    await pause(250); press(box.querySelector('.send-btn'));
    return true;
  }
  async function openRequest(t, channel) {
    if (channel === 'quack') { QuackApp.open(t.owner); await pause(600); return $('.win[data-app="quack"]'); }
    if (!OS.isOpen('inbox')) { press($('.icon[data-icon="inbox"]')); OS.open('inbox'); } else OS.open('inbox');
    await pause(600);
    const e = emailOf(t), w = $('.win[data-app="inbox"]');
    const row = e && w && await waitFor(() => w.querySelector(`.mrow[data-id="${e.id}"]`), 1500);
    if (row) { press(row); await pause(900); }
    return w;
  }
  // The attachment chip, then the toast's Open. The file is downloaded from the message that really has it: in Quack
  // the chat, in email the message in the thread that carries it (Pat's right file sits under Lee's message), not
  // made out of thin air (Josh, Nov 13: autoplay "skips some files").
  const hasDef = (m, def) => (m.attachments || []).includes(def);
  async function downloadAndOpen(t, channel) {
    const app = channel === 'quack' ? 'quack' : 'inbox';
    let chip = $(`.win[data-app="${app}"] .attach[data-def="${t.correct}"]`);
    if (!chip && app === 'inbox') {                                  // another email has it: open that one
      const e = Comms.emails.find(x => hasDef(x, t.correct) || (x.thread || []).some(m => hasDef(m, t.correct)));
      const w = $('.win[data-app="inbox"]'), row = e && w && w.querySelector(`.mrow[data-id="${e.id}"]`);
      if (row) { press(row); await pause(900); chip = $(`.win[data-app="inbox"] .attach[data-def="${t.correct}"]`); }
    }
    if (!chip && app === 'quack') {                                  // another chat has it (sent by someone else)
      const c = Object.values(Comms.convos).find(x => x.msgs.some(m => hasDef(m, t.correct) || (m.files || []).includes(t.correct)));
      const it = c && $(`.win[data-app="quack"] .q-item[data-c="${c.id}"]`);
      if (it) { press(it); await pause(900); chip = $(`.win[data-app="quack"] .attach[data-def="${t.correct}"]`); }
    }
    if (!chip) return null;
    press(chip);
    const btn = await waitFor(() => [...document.querySelectorAll('.toast .toast-btns button')].find(b => b.textContent === 'Open'), 3000);
    await pause(500);
    if (btn) btn.click();
    return waitFor(() => (OS.isOpen('grid') && GridApp.current && GridApp.current()) || null, 2500);
  }
  const DIR = { merge: [0, -1], map: [1, 0], split: [0, 1], outlier: [-1, 0] };   // the fix wheel: top, right, bottom, left
  async function holdDrag(td, kind) {
    front(td);
    const { x, y } = center(td), d = DIR[kind]; if (!d) return;
    const o = (cx, cy) => ({ bubbles: true, cancelable: true, clientX: cx, clientY: cy, button: 0, pointerId: 1 });
    td.dispatchEvent(new PointerEvent('pointerdown', o(x, y)));
    await pause(450);
    const tx = x + d[0] * 60 * OS.scale, ty = y + d[1] * 60 * OS.scale;
    for (let i = 1; i <= 6; i++) { document.dispatchEvent(new PointerEvent('pointermove', o(x + (tx - x) * i / 6, y + (ty - y) * i / 6))); await pause(40); }
    await pause(200);
    document.dispatchEvent(new PointerEvent('pointerup', o(tx, ty)));
  }
  async function cleanInGrid(t) {
    const w = () => $('.win[data-app="grid"]');
    // A cell autoplay has already tried 3 times is skipped, so one fix it can't do never stalls the whole day.
    const tried = new Map(), keyOf = el => el.dataset.r != null ? el.dataset.r + ':' + el.dataset.c : el.dataset.h != null ? 'h' + el.dataset.h : el.dataset.rh != null ? 'r' + el.dataset.rh : 'c' + el.dataset.col;
    const g = s => { const all = w() ? [...w().querySelectorAll(s)] : []; return all.find(el => (tried.get(keyOf(el)) || 0) < 3) || null; };
    const mark = el => { const k = keyOf(el); tried.set(k, (tried.get(k) || 0) + 1); return el; };
    for (let i = 0; i < 80 && t.state === 'open'; i++) {
      const f0 = GridApp.current && GridApp.current();             // a sheet with tabs (Day 5): go to the tab you clean first
      if (f0 && f0.tabs && !f0.tabs[f0.tab != null ? f0.tab : 0].main) {
        const tab = w() && w().querySelector(`.g-tab[data-tab="${f0.tabs.findIndex(x => x.main)}"]`);
        if (tab) { press(tab); await pause(500); continue; }
      }
      const junkCol = g('.sheet th.colh.flagged-col');             // junk columns (Nov 12): one click on the ✕ letter
      if (junkCol) { press(mark(junkCol)); await pause(500); continue; }
      const red = g('.sheet td.dirty:not([data-k])');
      if (red) { press(mark(red)); await pause(260); continue; }
      const junk = g('.sheet th.rowh.flagged');
      if (junk) { press(mark(junk)); await pause(400); continue; }
      const hdr = g('.sheet [data-h].dirty-head');                  // header typos (the class is dirty-head, not dirty)
      if (hdr) { press(mark(hdr)); await pause(300); continue; }
      const blank = g('.sheet td[data-k="missing"]');
      if (blank) mark(blank);
      if (blank) {
        front(blank); blank.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await pause(250);
        for (let k = 0; k < 9; k++) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true, cancelable: true })); await pause(110); }
        await pause(1400); continue;
      }
      const wheel = g('.sheet td[data-k]:not([data-k="mergegap"]):not([data-k="splitto"]):not([data-k="outlier"])') || g('.sheet td[data-k="outlier"]');   // outliers last (Josh, Nov 12)
      if (wheel) { await holdDrag(mark(wheel), wheel.dataset.k); await pause(2600); continue; }   // let the fix's animation land
      break;
    }
    press(g('[data-save]')); await pause(700);
    press(g('.b-close')); await pause(500);
  }
  async function showTask(t) {
    if (t.spec.deck || t.spec.sharepit) { Work.devComplete(t.id); return; }
    const channel = channelOf(t);
    let w = await openRequest(t, channel);
    let f = null;
    if (t.spec.cleanOnly) {
      f = await downloadAndOpen(t, channel);
      if (!f) { console.warn('[autoplay] no attachment to click for', t.id, t.correct); f = Files.download(t.correct); OS.open('grid', f.id); await pause(800); }   // last resort
      await cleanInGrid(t);
    } else {
      await downloadAndOpen(t, channel); await pause(600);
      f = deliverable(t);                                           // the chart itself: made for you (see above)
      Files.openFile(f); await pause(2000);
      const win = $('.win.active .b-close') || null; if (win) press(win);
    }
    if (t.state !== 'open' || !f) return;
    w = await openRequest(t, channel);
    if (!w) return;
    if (channel === 'email') { press(w.querySelector('[data-act="reply"]')); await pause(700); }
    const box = await waitFor(() => w.querySelector('.compose') || (channel === 'quack' && w), 1500);
    if (box) await attachAndSend(box, f);
    await pause(600);
  }
  // Day 1's welcome call, the way you'd do it: join, minimize the call, say hi in #general, then the Boss's file.
  let welcoming = false;
  async function welcomeCall() {
    welcoming = true;
    try {
      await waitFor(() => Meeting.current && Meeting.current.joined, 3000);
      await pause(6000);                                             // he says hi first
      await waitFor(() => $('.win[data-app="meeting"] .b-min.ob-pulse') || $('.ob-pulse'), 20000);
      press($('.win[data-app="meeting"] .b-min')); await pause(900);
      QuackApp.open('#general'); await pause(900);
      const q = $('.win[data-app="quack"]');
      if (q) { await mash(q); press(q.querySelector('.send-btn')); }
      const c1 = await waitFor(() => { const t = Work.get('c1'); return t && t.state === 'open' && emailOf(t) && t; }, 30000);
      if (c1) await showTask(c1);
      await waitFor(() => !Meeting.current || Meeting.current.ended, 30000);
    } finally { welcoming = false; }
  }
  // ---------- F3: autoplay (Josh, Nov 7: "watch a day instead of playing it") ----------
  // The day plays itself at about 4x: it answers calls and joins meetings (passcode too), unmutes, answers when
  // the Boss calls on you, sends each task about 6 game minutes after it arrives (F2's real delivery), skips the
  // scripted onboarding calls, and at 5:00 collects the paycheck and clocks out into the next day (and keeps going).
  // It leaves story choices (judgment questions) to you. F3 again stops it.
  const AUTO = 'analystsim.autoplay', AUTO_SPEED = 0.3;   // seconds per game minute (normal is 1.25)
  let autoT = null, badge = null;
  function autoplay(on = !autoT) {
    clearInterval(autoT); autoT = null;
    if (badge) { badge.remove(); badge = null; }
    try { on ? sessionStorage.setItem(AUTO, '1') : sessionStorage.removeItem(AUTO); } catch (e) { /* storage off */ }
    if (!on) { OS.setSpeed(1.25); OS.toast('<div>⏹ <b>Autoplay off.</b></div>', { timeout: 2500 }); return; }
    OS.setSpeed(AUTO_SPEED);
    badge = document.createElement('div');
    badge.id = 'dev-auto';
    badge.textContent = '▶ Autoplay 4× • F3 to stop';
    OS.stage.appendChild(badge);
    autoT = setInterval(autoStep, 600);
  }
  // The interview and the offer letter (Day 0): click whatever is lit, the way a player would.
  let interviewGap = 0;
  function autoInterview(q) {
    const iv = q('#interview');
    const lit = z => q(`#interview .gz.lit[data-z="${z}"]`);
    if (iv.classList.contains('ringing')) { const a = q('[data-ans]'); if (a) a.click(); return; }
    if (Date.now() < interviewGap) return;                       // one action at a time, like a person
    interviewGap = Date.now() + 900;
    if (lit('qr')) { const b = q('#interview [data-qr] [data-r="yes"]'); if (b) b.click(); return; }
    if (lit('mic')) { q('#interview [data-mic]').click(); return; }
    if (lit('cam')) { q('#interview [data-cam]').click(); return; }
    if (lit('canned') && Interview.want) { const b = [...document.querySelectorAll('#interview [data-say]')].find(x => x.title === Interview.want.say); if (b) b.click(); return; }
    const picker = q('#interview .iv-picker');
    if (picker) { const row = [...picker.querySelectorAll('[data-i]')].find(r => /Resume/.test(r.textContent)); if (row) row.click(); return; }
    if (lit('clip')) { q('#interview [data-clip]').click(); return; }
    const open = q('#interview [data-open]:not([disabled])');
    if (open) { open.click(); return; }
    const att = q('#interview [data-att]:not(.busy)');
    if (att) { att.click(); return; }
    const red = q('#interview [data-gwin]:not([hidden]) td.dirty');
    if (red) { red.click(); return; }
  }
  function autoOffer(q) {
    if (Date.now() < interviewGap) return;
    interviewGap = Date.now() + 900;
    const all = q('#offer [data-all]');
    if (all && !all.classList.contains('on')) { all.click(); return; }
    const accept = q('#offer [data-accept]');
    if (accept && accept.disabled) {                            // sign: a quick scribble on the pad
      const pad = q('#offer [data-pad]'), r = pad.getBoundingClientRect();
      const ev = (t, x, y) => pad.dispatchEvent(new PointerEvent(t, { clientX: r.left + x, clientY: r.top + y, bubbles: true, pointerId: 1 }));   // the mouse's id: the pad captures the pointer
      try { ev('pointerdown', 30, 60); } catch (e) { /* capture needs a real pointer */ }
      for (let i = 0; i < 30; i++) ev('pointermove', 30 + i * 15, 60 + (i % 2 ? 22 : -22));
      ev('pointerup', 480, 60);
      return;
    }
    if (accept && !accept.disabled) accept.click();
  }
  function autoStep() {
    if (Game.paused) return;
    const q = s => document.querySelector(s);
    if (q('#offer')) return autoOffer(q);
    if (q('#interview')) return autoInterview(q);
    // A password box (Clock in, resets, logins): mash keys until it's full, then Enter (passwords are mashed, Josh Nov 8).
    const pw1 = q('.pw-in') || q('.login-in');
    if (pw1) {
      const key = k => pw1.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
      const ok = q('.pw-ok');
      for (let i = 0; i < 40 && (ok ? ok.disabled : !pw1.value); i++) key('asdfjkl'[i % 7]);
      key('Enter');
      return;
    }
    // The end of the day: collect the paycheck, clock out, and come back for tomorrow.
    const pd = q('#payday .pd-btn');
    if (pd) { try { sessionStorage.setItem(SKIP, '1'); } catch (e) { /* storage off */ } pd.click(); return; }
    // A meeting's passcode: it's in the invite.
    const pc = q('.pc-in');
    if (pc && Meeting.current) { pc.value = Meeting.current.def.passcode || ''; q('.pc-ok').click(); return; }
    const m = Meeting.current;
    if (m) {
      // The Boss's Day 1 welcome call: played through like a person would (Josh, Nov 8). His other walkthrough calls
      // (Day 2, the Insight call) are still skipped: autoplay doesn't build charts or use the fix wheel's cut by hand.
      if (m.def.scripted && m.def.title === 'Welcome call' && Game.day === 1) {
        if (!m.joined && !m.ended) Meeting.join(m.def.id);
        if (!welcoming && !showing) { showing = true; welcomeCall().catch(quiet).finally(() => { showing = false; }); }
        return;
      }
      if (m.def.scripted) { Meeting.hangup(); OS.startClock(); return; }
      if (!m.joined && !m.ended) { Meeting.join(m.def.id); return; }
      if (m.joined && !m.ended) {
        if (m.muted && !m.hostMuted) { const mic = q('[data-mic]'); if (mic) mic.click(); }
        if (m.callout) { const b = [...document.querySelectorAll('[data-say]')].find(x => x.title === m.callout.want.say); if (b) b.click(); }
      }
      if (m.ended) { const lv = q('[data-leave2]') || q('[data-leave]'); if (lv) lv.click(); }
    }
    if (welcoming) return;
    if (!OS.running && !Game.over && !q('#payday')) OS.startClock();
    // Tasks: send each one about 6 game minutes after it arrives.
    // New messages first, like a person glancing at the badges: read every unread chat and email, and answer the
    // ones waiting on you with a quick reply (Josh, Nov 13: autoplay "doesn't check notifications, ignores pings").
    const ping = !showing && nextPing();
    if (ping) {
      showing = true;
      answerPing(ping).catch(quiet).finally(() => { showing = false; });
      return;
    }
    // A task tried twice that is still open (a chart sent back, a step autoplay can't do) is left for you, so the
    // newer tasks behind it still get done instead of the oldest one being retried all day.
    const due = Work.tickets.filter(t => t.state === 'open' && OS.minutes - t.arrived >= 6 && (autoTries[t.id] || 0) < 2).sort((a, b) => a.arrived - b.arrived)[0];
    if (due && !showing) {
      showing = true;
      autoTries[due.id] = (autoTries[due.id] || 0) + 1;
      showTask(due).catch(quiet).finally(() => {
        showing = false;
        if (due.state === 'open' && autoTries[due.id] >= 2) console.warn('[autoplay] gave up on', due.id, due.subj);
      });
    }
  }
  let showing = false;
  const autoTries = {};
  // What a player would answer: an open task from them gets "On it", anything else "Yes". Story choices (a judgment
  // question waiting in that chat), spam and strangers are only read, never answered: those are yours.
  const coworker = id => !!(Game.people && Game.people[id]) && id !== 'g4ry' && id !== 'it';   // IT is Do Not Reply
  const answerFor = who => Work.tickets.some(t => t.state === 'open' && t.owner === who) ? 'onit' : 'yes';
  const pinged = new Set();                                         // each ping is handled once, even if a click misses
  function nextPing() {
    const c = Object.values(Comms.convos).find(x => (x.unread > 0 || (x.needsReply && coworker(x.id) && !Work.judging(x.id))) && !pinged.has('q' + x.id + ':' + x.msgs.length));
    if (c) return { kind: 'quack', c };
    const e = Comms.emails.find(x => x.unread && x.folder === 'Inbox' && !pinged.has('e' + x.id + ':' + x.time));
    return e ? { kind: 'email', e } : null;
  }
  async function answerPing(p) {
    if (p.kind === 'quack') {
      const c = p.c; pinged.add('q' + c.id + ':' + c.msgs.length);
      if (!OS.isOpen('quack')) press($('.icon[data-icon="quack"]'));
      OS.open('quack'); await pause(600);
      const it = $(`.win[data-app="quack"] .q-item[data-c="${c.id}"]`);
      if (it) press(it); else QuackApp.open(c.id);
      await pause(1200);
      if (c.needsReply && !c.channel && coworker(c.id) && !Work.judging(c.id) && !Work.mutedMe(c.id)) {
        press($(`.win[data-app="quack"] .quick-btn[data-quick="${answerFor(c.id)}"]`)); await pause(800);
      }
      return;
    }
    const e = p.e; pinged.add('e' + e.id + ':' + e.time);
    if (!OS.isOpen('inbox')) press($('.icon[data-icon="inbox"]'));
    OS.open('inbox'); await pause(600);
    const w = $('.win[data-app="inbox"]'), row = w && await waitFor(() => w.querySelector(`.mrow[data-id="${e.id}"]`), 1500);
    if (row) press(row); else Comms.markRead(e);
    await pause(1200);
    // An ordinary coworker email that isn't a task (the task flow replies to those) and isn't a sign-off: quick reply.
    if (w && !e.ticketId && !e.closing && !e.replied && coworker(e.from) && !(e.attachments || []).length) {
      press(w.querySelector('[data-act="reply"]')); await pause(700);
      const b = await waitFor(() => w.querySelector(`.quick-btn[data-quick="${answerFor(e.from)}"]`), 1200);
      if (b) { press(b); await pause(800); }
    }
  }
  // After a reload (the next day), keep going.
  try { if (sessionStorage.getItem(AUTO)) setTimeout(() => { if (!autoT) autoplay(true); }, 2500); } catch (e) { /* storage off */ }

  // Never in the shared demo build (itch.io): F1 / F2 / F3 do nothing there.
  window.addEventListener('keydown', e => {
    if (typeof BUILD !== 'undefined' && (BUILD.demo || BUILD.test)) return;
    if (e.key === 'F1') { e.preventDefault(); e.stopPropagation(); toggle(); }
    if (e.key === 'F2' && !Game.over) { e.preventDefault(); e.stopPropagation(); autoComplete(); }
    if (e.key === 'F3') { e.preventDefault(); e.stopPropagation(); autoplay(); }
  }, true);

  const css = document.createElement('style');
  css.textContent = `
    #dev-auto { position: absolute; left: 50%; top: 4px; transform: translateX(-50%); z-index: 99990; background: #C0392B; color: #fff; font: bold 12px Tahoma, sans-serif; padding: 3px 10px; border-radius: 3px; pointer-events: none; opacity: .9; }
    #devmenu { position: absolute; right: 8px; top: 8px; width: 520px; max-height: 700px; z-index: 100000; display: flex; flex-direction: column;
      background: #1E1E24; color: #eee; font: 12px Tahoma, sans-serif; border: 2px solid #FFD34D; border-radius: 8px; box-shadow: 0 6px 30px rgba(0,0,0,0.6); }
    #devmenu .dev-head { display: flex; align-items: center; gap: 10px; padding: 6px 10px; background: #2B2B35; border-radius: 6px 6px 0 0; }
    #devmenu .dev-head span { flex: 1; color: #999; }
    #devmenu .dev-body { overflow-y: auto; padding: 4px 10px 10px; }
    #devmenu section { border-top: 1px solid #3A3A46; padding: 6px 0; }
    #devmenu h4 { margin: 2px 0 6px; color: #FFD34D; font-size: 12px; }
    #devmenu label { display: block; margin: 2px 0; }
    #devmenu .dev-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 4px 0; }
    #devmenu .dev-row label { display: inline-block; }
    #devmenu small { color: #999; display: block; }
    #devmenu button { color: #000; font-size: 12px; padding: 2px 8px; }
    #devmenu .dev-day { min-width: 30px; } #devmenu .dev-day.cur { outline: 2px solid #FFD34D; }
    #devmenu select { max-width: 340px; } #devmenu input[type=number] { width: 46px; }`;
  document.head.appendChild(css);

  return { toggle, jump, skipLogin };
})();
