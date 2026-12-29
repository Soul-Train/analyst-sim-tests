// Security (Josh, Nov 6): spam emails, the Report spam button, viruses from spam attachments, the Work menu's Restart,
// the security training, the spam prank, and Gary's one useful spam (skip LearnZone).
//  - Report spam on real spam: thanks from IT. On a real person: their mail goes to Junk for you (tasks too!) until
//    you click "Not spam" in Junk. Reporting the Boss: IT opens a ticket and tells him.
//  - Opening a spam attachment (.exe) gives you a funny virus. Fix: Work > Restart (10 minutes, unsaved work lost) or
//    call IT (on hold, then Dale: "did u open the attachment? 🙄", and the security course again).
const Security = (() => {
  const st = { blocked: [], virus: null, spamDays: [], introduced: false, prank: null, reports: 0 };
  const P = (id, name, title, color) => ({ id, name, title, color, skin: '#D1C4A8', hair: '#333', prefers: 'email', voice: 'dale' });
  Object.assign(Game.people, {
    sp_it: P('sp_it', 'IT Suport', 'it-suport@synergex-secure.biz', '#8A8F98'),
    sp_prince: P('sp_prince', 'Prince Synergio', 'Royal Treasury', '#B8860B'),
    sp_deals: P('sp_deals', 'FREE STAPLERS', 'deals@free-staplers.web', '#D9342B'),
    sp_ceo: P('sp_ceo', 'CEO (real)', 'ceo.real@synergex.co.biz', '#1C2833'),
    g4ry: P('g4ry', 'g4ry', 'not.gary@mail.web', '#7D8C2E')
  });

  // Attachments that are viruses. One isn't (g4ry's LearnZone skip).
  const X = (name, virus) => ({ name, kind: 'exe', virus, modified: 'today' });
  Object.assign(Tickets.FILES, {
    vx_flip: X('mailbox_upgrade_TOOL.exe', 'flip'),
    vx_comic: X('FREE_stapler_voucher.pdf.exe', 'comic'),
    vx_popup: X('inheritance_FORM_signed.exe', 'popup'),
    vx_duck: X('invoice_OVERDUE.pdf.exe', 'duck'),
    vx_skip: X('learnzone_SKIP_100%_REAL.exe', 'skip')
  });
  const SPAM = [
    { from: 'sp_it', subj: 'URGENT: your mailbox is 104% full', body: [['your mailbox', 'is 104% full', '⚠️'], [70, 'run the', 'upgrade tool', '\u{1F447}']], att: 'vx_flip' },
    { from: 'sp_deals', subj: 'You won a FREE red stapler!!!', body: [['congratulations', '\u{1F389}'], ['FREE', 'red stapler'], ['open', 'your voucher', '\u{1F447}']], att: 'vx_comic' },
    { from: 'sp_prince', subj: 'Business proposal (confidential)', body: [['greetings', 40], ['$4,000,000', 'inheritance'], ['sign the', 'form', '\u{1F447}']], att: 'vx_popup' },
    { from: 'sp_ceo', subj: 'are you at your desk?', body: [['are you', 'at your desk?'], ['need', 'gift cards', 'urgently'], ['see', 'invoice', '\u{1F447}']], att: 'vx_duck' }
  ];
  const blocked = id => st.blocked.includes(id);

  // ---------- spam arrives (from Day 2: one a day) ----------
  const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  OS.onMinute(m => {
    if (Game.over) return;
    // Day 2: IT introduces the button, and the (very stupid) security course.
    if (Game.day >= 2 && m >= 9 * 60 + 35 && !st.introduced) {
      st.introduced = true;
      Comms.email({ from: 'it', subj: 'NEW: the Report spam button \u{1F6A9}', body: [['new', 'Report spam', 'button', '\u{1F6A9}'], [70, 'only spam', 'please', 40], ['also:', 'Security Awareness', 'due 4:00 PM', 40]] });
      TrainingApp.assign('security');
    }
    const r = seeded(Game.day * 4421 + 7); r(); r();
    const at = 11 * 60 + Math.floor(r() * 240);
    if (Game.day >= 2 && m >= at && !st.spamDays.includes(Game.day)) {
      st.spamDays.push(Game.day);
      const s = SPAM[(Game.day - 2) % SPAM.length];
      Comms.email({ from: s.from, subj: s.subj, body: s.body, attachments: [s.att] }).spam = true;
    }
    // Day 9 (the LearnZone refresher): Gary's "spam". The one attachment worth opening.
    if (Game.day === 9 && m >= 10 * 60 + 20 && !st.spamDays.includes('g4ry')) {
      st.spamDays.push('g4ry');
      Comms.email({ from: 'g4ry', subj: 'FREE LEARNZONE SKIP!!! 100% REAL (not a virus)', body: [['skip', 'LearnZone', '✅'], [60, 'trust me', 40], ['-G', '\u{1F92B}']], attachments: ['vx_skip'] }).spam = true;
    }
    prankTick(m);
  });

  // ---------- Report spam / Not spam (Inbox toolbar) ----------
  function report(e) {
    Comms.move(e, 'Junk');
    Game.stat('spamReports');
    if (e.spam || /^sp_|^g4ry$/.test(e.from)) {
      Game.stat('spamReported');
      Game.adjust('synergy', 1, 'reported spam');
      if (!Game.stats.spamThanked) { Game.stat('spamThanked'); OS.after(4, () => Comms.email({ from: 'it', subj: 'Thank you for reporting \u{1F6A9}', body: [['thank you', 'for reporting', '\u{1F6A9}'], [70, 'you are', 'a hero', 40]] })); }
      return;
    }
    if (st.prank && st.prank.state === 'armed' && e.from === st.prank.target) { st.prank.you = true; Game.stat('prankReported'); }
    if (blocked(e.from)) return;
    st.blocked.push(e.from);
    Game.stat('falseSpam');
    const who = Comms.person(e.from).name;
    if (e.from === 'boss') {
      Game.adjust('synergy', -6, 'reported your boss as spam');
      OS.after(3, () => Comms.email({ from: 'it', subj: 'Ticket #4471: user reported their manager as spam', body: [['you reported', 'your manager', 'as spam', '\u{1F6A9}'], [70, 'a ticket', 'has been opened', 40], ['he has', 'been notified', '\u{1F642}']] }));
      // Each quick reply gets its own answer (Josh, Nov 15: "Yes" got his generic "💯 👍").
      OS.after(5, () => { Comms.quack('boss', [['did you', 'mark me', 'as SPAM?', '\u{1F620}']], { needsReply: true }); Work.ask('spamBoss', 'boss'); });
    } else {
      Game.adjust('synergy', -2, 'that was not spam');
      if (Game.people[e.from] && Game.people[e.from].prefers !== 'portal') OS.after(25, () => Comms.quack(e.from, [['did my email', 'go to spam??', '\u{1F914}']]));
    }
    OS.toast(`<div>\u{1F6A9} <b>Reported as spam.</b><br>Mail from ${who} now goes to Junk. (Open Junk and click "Not spam" to undo.)</div>`, { timeout: 5000 });
  }
  // His "did you mark me as SPAM? 😡": an answer for each quick reply. Owning up costs a little more; "On it" means
  // you're undoing it; "What?" gets the IT ticket number and the question again.
  const bossSays = (body, after = 2200) => setTimeout(() => { if (!Game.over) Comms.quack('boss', body); }, after);
  Work.defineJudgment('spamBoss', {
    yes: () => { Game.adjust('synergy', -2, 'you admitted it'); bossSays([['WHAT', '\u{1F621}'], ['un-spam me', 'NOW', 40], [60, 'Junk', '▸', 'Not spam', 40]]); },
    no: () => bossSays([['IT says', 'you did', '\u{1F928}'], ['ticket', '#4471', 40], [60, 'just fix it', 40]]),
    onit: () => bossSays([['good', '\u{1F612}'], [60, 'Junk', '▸', 'Not spam', 40]]),
    what: () => { bossSays([['IT opened', 'a ticket', '\u{1F6A9}'], ['about', 'ME', '\u{1F620}', 40], ['did you', 'mark me', 'as SPAM?', 40]]); Work.ask('spamBoss', 'boss'); },
    other: () => bossSays([['...', 40], ['un-spam me', '\u{1F620}', 40]])
  });
  function notSpam(e) {
    st.blocked = st.blocked.filter(x => x !== e.from);
    Comms.emails.filter(x => x.from === e.from && x.folder === 'Junk').forEach(x => Comms.move(x, 'Inbox'));
    Game.stat('notSpam');
    Sound.click();
  }

  // ---------- viruses ----------
  const stage = () => OS.stage;
  let fx = null;
  function infect(kind) {
    if (st.virus) return;
    st.virus = kind;
    Game.stat('viruses');
    apply();
    setTimeout(() => warn(), 2500);
  }
  // While you have a virus, the IT Helpdesk icon on the desktop pulses (Josh, Nov 6): that's who to call.
  const itIcon = on => { const i = document.querySelector('.icon[data-icon="helpdesk"]'); if (i) i.classList.toggle('help-me', on); };
  function warn() {
    if (!st.virus || Game.over) return;
    OS.toast('<div>⚠️ <b>Your computer is acting weird.</b><br>Restart it (Work menu), or call IT.</div>', {
      timeout: 9000, buttons: [{ label: '\u{1F504} Restart', fn: () => restart() }, { label: '\u{1F4DE} Call IT', fn: () => callIT() }]
    });
  }
  function apply() {
    clearFx();
    itIcon(true);
    const s = stage();
    if (st.virus === 'flip') s.classList.add('vx-flip');
    if (st.virus === 'comic') s.classList.add('vx-comic');
    if (st.virus === 'duck') fx = setInterval(() => {
      if (Game.paused) return;
      const d = document.createElement('div'); d.className = 'vx-duck'; d.textContent = '\u{1F986}';
      d.style.top = (60 + Math.random() * 560) + 'px';
      s.appendChild(d); Sound.quack();
      d.addEventListener('animationend', () => d.remove());
    }, 3500);
    if (st.virus === 'popup') fx = setInterval(() => {
      if (Game.paused || s.querySelectorAll('.vx-pop').length >= 6) return;
      const p = document.createElement('div'); p.className = 'vx-pop win bevel-out';
      p.style.left = (80 + Math.random() * 900) + 'px'; p.style.top = (40 + Math.random() * 480) + 'px';
      p.innerHTML = `<div class="titlebar"><span class="t-text">CONGRATULATIONS!!!</span><button class="vx-x">✕</button></div>
        <div class="vx-body">\u{1F389} You are the <b>1,000,000th</b> analyst!<br><button class="bevel-btn">Claim prize</button></div>`;
      p.querySelector('.vx-x').addEventListener('click', () => { Sound.click(); p.remove(); });
      p.querySelector('.vx-body button').addEventListener('click', () => Sound.error());   // there is no prize
      s.appendChild(p); Sound.ding();
    }, 5000);
  }
  function clearFx() {
    const s = stage();
    s.classList.remove('vx-flip', 'vx-comic');
    s.querySelectorAll('.vx-duck, .vx-pop').forEach(x => x.remove());
    if (fx) { clearInterval(fx); fx = null; }
    itIcon(false);
  }
  function cure() { st.virus = null; clearFx(); }

  // Opening an .exe: a virus, except g4ry's LearnZone skip (it works, and it's logged).
  function run(f) {
    const def = Tickets.FILES[f.defId] || {};
    Sound.click();
    if (def.virus === 'skip') {
      Game.stat('skippedTraining'); Game.stat('morality', -1);
      TrainingApp.hack();
      OS.toast('<div>✅ <b>LearnZone:</b> course complete in 0:04.<br><small>(nobody will ever check this)</small></div>', { timeout: 6000 });
      return;
    }
    OS.toast('<div>⏳ <b>Installing...</b></div>', { timeout: 1500 });
    setTimeout(() => infect(def.virus || 'duck'), 1500);
  }

  // ---------- restart (Work menu) and calling IT ----------
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let restarting = false;
  async function restart() {
    if (restarting || Game.over) return;
    restarting = true;
    let lost = 0;
    Files.list.forEach(f => {
      if (f.unsaved && f.saved) { Files.revert(f); f.unsaved = false; lost++; }
    });
    if (lost) Game.stat('unsavedLost', lost);
    OS.openIds().forEach(id => OS.close(id));
    Game.stat('restarts');
    const scr = document.createElement('div');
    scr.className = 'upd-screen black';
    scr.innerHTML = '<div class="upd-msg">Restarting...</div>';
    stage().appendChild(scr);
    cure();
    OS.skip(10);
    await sleep(2200);
    scr.innerHTML = '<div class="upd-msg">Welcome</div>';
    await sleep(1000);
    scr.remove();
    restarting = false;
    if (lost) OS.toast(`<b>Grid Document Recovery</b><br>Recovered 0 of ${lost} unsaved file${lost > 1 ? 's' : ''}.`, { timeout: 6000 });
  }
  // Calling IT about a virus is the real hold line: the 👾 option on the menu, then 👾 for Dale.
  async function callIT() {
    if (!st.virus || Game.over) return;
    const ok = await Password.hold({ want: 'virus' });
    if (ok) dale();
    else if (ok === false) OS.toast('\u{1F4DE}<div><b>Dale hung up.</b><br>The virus is still there. Restart, or call again.</div>', { timeout: 4000 });
  }
  // Dale fixes it remotely, and it takes a moment (Josh, Nov 12: the screen cleared the instant the call ended).
  // The virus keeps going while his bar fills; the steps say what he's doing.
  // kind 'access' (an app Dale unlocks, js/access.js) says so instead.
  function remoteFix(kind) {
    const STEPS = kind === 'access'
      ? [[0, 'Dale is connecting to your PC'], [30, 'Finding your account'], [60, 'Granting access'], [90, 'Updating your permissions']]
      : [[0, 'Dale is connecting to your PC'], [25, 'Scanning for viruses'], [55, 'Removing the virus'], [85, 'Cleaning up']];
    return OS.dialog({
      title: 'ServiceNever: Remote Fix', width: 440, buttons: [],
      build(body, done, box) {
        box.querySelector('.b-close').style.visibility = 'hidden';
        body.innerHTML = `<div class="dlg-msg"></div><div class="progress bevel-in"><i></i></div><div class="pct">0%</div>`;
        const msg = body.querySelector('.dlg-msg'), bar = body.querySelector('.progress i'), pct = body.querySelector('.pct');
        let p = 0;
        const iv = setInterval(() => {
          p += 1.6 + Math.random() * 2.4;
          const v = Math.min(100, p);
          bar.style.width = v + '%'; pct.textContent = Math.floor(v) + '%';
          msg.textContent = STEPS.filter(([at]) => v >= at).pop()[1] + '...';
          if (v >= 100) { clearInterval(iv); setTimeout(() => done(), 400); }
        }, 140);
      }
    });
  }
  async function dale() {
    if (!st.virus) return;
    await remoteFix();
    if (!st.virus) return;
    cure();
    Game.stat('itVirusCalls');
    Comms.quack('dale', [['did u', 'open', 'the attachment?', '\u{1F644}'], ['#!'], ['fixed', '✅']]);
    OS.after(2, () => { Comms.email({ from: 'it', subj: 'ACTION REQUIRED: Security Awareness (again)', body: [['you opened', 'an attachment', '\u{1F6A9}'], [70, 'please', 'retake', 'Security Awareness', 40]] }); TrainingApp.again('security'); });
  }

  // ---------- the Work menu ----------
  let menu = null;
  function workMenu(btn) {
    if (menu) { menu.remove(); menu = null; return; }
    menu = document.createElement('div');
    menu.className = 'work-menu bevel-out';
    // Snip is in the Work menu too (Josh, Nov 8), once you have it.
    const snipOn = (document.getElementById('snip-btn') || {}).style && document.getElementById('snip-btn').style.display !== 'none';
    menu.innerHTML = `<div class="wm-side">Work</div><div class="wm-items">
      ${snipOn ? '<div class="wm-i" data-w="snip">✂ Snip (screenshot)</div><hr>' : ''}
      <div class="wm-i" data-w="help">❓ Help</div>
      <div class="wm-i" data-w="settings">⚙️ Settings</div>
      <div class="wm-i dis" data-w="run">▶ Run... <small>(disabled by IT)</small></div>
      <hr><div class="wm-i" data-w="restart">\u{1F504} Restart</div>
      <div class="wm-i" data-w="shutdown">⏻ Shut down</div></div>`;
    stage().appendChild(menu);
    const close = () => { if (menu) { menu.remove(); menu = null; } document.removeEventListener('pointerdown', away, true); };
    const away = e => { if (menu && !menu.contains(e.target) && e.target !== btn) close(); };
    setTimeout(() => document.addEventListener('pointerdown', away, true), 0);
    menu.addEventListener('click', async e => {
      const i = e.target.closest('[data-w]'); if (!i) return;
      const w = i.dataset.w;
      Sound.click();
      close();
      if (w === 'restart') {
        const ok = await OS.dialog({ title: 'Restart', html: '<div class="dlg-msg">\u{1F504} Restart your computer?<br><small>Unsaved work will be lost. Takes about 10 minutes.</small></div>', buttons: [{ label: 'Restart', value: true, cls: 'primary' }, { label: 'Cancel', value: false }] });
        if (ok) restart();
      }
      if (w === 'shutdown') OS.dialog({ title: 'Shut down', html: '<div class="dlg-msg">⏻ You cannot shut down during business hours.<br><small>Business hours: always.</small></div>' });
      if (w === 'run') Sound.error();
      if (w === 'snip') SnipApp.start();
      if (w === 'settings') Pause.show();
      if (w === 'help') (typeof Stapley !== 'undefined' ? Stapley.summon() : OS.toast('<div><b>Help</b><br>Have you tried asking IT?</div>'));
    });
  }

  // ---------- the spam prank (Day 8): Pat wants everyone to report Lee as spam ----------
  function prankTick(m) {
    if (Game.day !== 8) return;
    if (!st.prank && m >= 11 * 60 + 10) {
      st.prank = { target: 'lee', state: 'asked', you: false };
      Comms.quack('pat', [['everyone', 'report', "Lee's emails", 'as spam', 'at 2:00', '\u{1F602}'], [60, 'you in?', 40]], { needsReply: true });
      Work.ask('prank', 'pat');
    }
    if (st.prank && st.prank.state === 'armed' && m >= 13 * 60 + 50 && !st.prank.bait) {
      st.prank.bait = true;
      Comms.email({ from: 'lee', subj: 'lunch tomorrow?', body: [['lunch', 'tomorrow?', '\u{1F355}'], [60, 'anyone', 40]] });
    }
    if (st.prank && st.prank.state === 'armed' && m >= 14 * 60 + 10) {
      st.prank.state = 'done';
      if (!st.prank.you) { Comms.quack('pat', [['we were', '1 short', '\u{1F629}'], [60, 'thanks a lot', 40]]); return; }
      Game.stat('morality', -1); Game.stat('prankDone');
      Comms.email({ from: 'it', subj: "Lee's mailbox has been quarantined", body: [['mailbox', 'quarantined', '\u{1F6A7}'], [70, 'spam score:', '100%', 40], ['hard reset', 'scheduled', 40]] });
      OS.after(4, () => Comms.quack('lee', [['my emails', "aren't sending??", '\u{1F62D}']]));
      OS.after(30, () => {
        Comms.email({ from: 'it', subj: "Lee's mailbox restored", body: [['hard reset', 'complete', '✅'], [70, 'all mail', 'before today', 'deleted', 40]] });
        OS.after(3, () => Comms.quack('lee', [['my inbox', 'is empty', '\u{1F642}'], [60, '8 years', 40]]));
      });
    }
  }
  Work.defineJudgment('prank', {
    yes: () => { st.prank.state = 'armed'; Game.stat('prankJoined'); setTimeout(() => Comms.quack('pat', [['\u{1F602}', 'yesss'], [60, 'at 2:00', 'report', 'anything', 'from Lee', 40]]), 2500); },
    no: () => { st.prank.state = 'armed'; Game.stat('morality', 1); setTimeout(() => Comms.quack('pat', [['lame', '\u{1F644}']]), 2500); },
    onit: () => { st.prank.state = 'armed'; setTimeout(() => Comms.quack('pat', [['\u{1F602}', '2:00!!']]), 2500); },
    what: () => { setTimeout(() => Comms.quack('pat', [['report', "Lee's emails", 'as spam', '\u{1F6A9}'], [60, 'harmless', 'lol', 40]]), 2500); Work.ask('prank', 'pat'); }
  });

  return {
    blocked, report, notSpam, run, restart, callIT, workMenu, infect, cure, dale, remoteFix, infected: () => !!st.virus,
    dump: () => JSON.parse(JSON.stringify(st)),
    load: d => { Object.assign(st, d); if (st.virus) apply(); }
  };
})();
