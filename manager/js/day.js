// The day: one workday, 9:00 AM to 5:00 PM, driven by the game clock. Each day number has its own plan
// (meetings, beats, ticket queue, morning mail). Mon-Thu end with the end-of-day card, Friday with payday.
const Day = (() => {
  const h = (hh, mm = 0) => hh * 60 + mm;
  const fired = new Set();
  const once = (key, fn) => { if (!fired.has(key)) { fired.add(key); fn(); } };

  const MEETINGS = [
    // deck: 'roadmap' (each slide once) | 'iterate' (one slide, "improved" live, worse every time) | none (faces only)
    // cams: who has a camera on (default everyone). crowd: silent extra attendees. talkers: the only people who speak.
    // patient: the first meeting ever. The Boss asks you to unmute, then it's a normal meeting; nothing times out.
    { id: 'm1', title: 'Weekly Sync', start: h(10, 30), len: 30, cast: ['boss', 'pat', 'dana', 'lee'], patient: true },   // the meetings tutorial: waves, no deck (Josh, Nov 6)
    // bigTalk: the Boss goes big (profits, office buildings, rocket ships), like at an all-hands (Josh, Nov 6)
    { id: 'm2', title: 'Sync about the Sync', start: h(14), len: 30, cast: ['boss', 'dana', 'morgan', 'hr'], passcode: '482-917', cams: ['hr'], bigTalk: true }   // only HR's camera is on
  ];
  const meeting = id => MEETINGS.find(m => m.id === id);

  function addMeeting(m) {
    Meeting.schedule(m);
    CalendarApp.add({ start: m.start, end: m.start + m.len, title: m.title, kind: 'meeting', meetingId: m.id, noDecline: !!m.noDecline });
    // The invite. Passcodes are readable labels.
    Comms.email({ from: m.from || 'boss', subj: `Invite: ${m.title}`, silent: true,
      body: [['\u{1F4C5}', m.title, OS.fmt(m.start)], [80, 'mandatory', 60], m.passcode ? ['Passcode:', m.passcode] : [90, 40]] });
  }

  // HR's screenshot for the Day 1 training email: the bottom-left of the desktop, Training highlighted, an arrow (Josh, Nov 6).
  Tickets.FILES.how_training = { name: 'where_is_training.png', kind: 'png', modified: 'today',
    get html() { return `<div class="tshot"><div class="fs-cap">where_is_training.png</div><div class="ts-desk">
      <div class="ts-ico">${InsightApp.iconSvg}<span>Power BS</span></div>
      <div class="ts-ico hi">${TrainingApp.iconSvg}<span>Training</span></div>
      <div class="ts-bar"><span>Work</span></div>
      <div class="ts-arrow">⬅</div><div class="ts-here">CLICK HERE!! (double-click)</div></div></div>`; } };

  // 4:30 "status?": only when that person still has open work of their own with you (Josh, Nov 8), favors excluded.
  function statusFrom(who) {
    return [h(16, 30), 'status', () => { if (Work.tickets.some(t => t.state === 'open' && t.owner === who && !t.offBooks)) Comms.quack(who, [['status?']], { needsReply: true }); }];
  }

  // ---------- Week 1 builds to Friday's all-hands: the company is acquired (Josh, Nov 8) ----------
  // Day 1 a Friday block on the Calendar (no Decline button), Day 2 Pat wonders, Day 3 the printer spits out the plan,
  // Day 4 suits in the lobby and the Boss's "Due diligence" block, Day 5 2:00 PM the all-hands.
  // Josh, Nov 9: the week builds to leadership's Q3 Strategic Review; the buyout is its surprise. Friday 3:30 (was
  // 2:00), so the review, the Boss's call and the secret channel run straight into the 5:00 fade.
  const ALLHANDS = 'Q3 Strategic Review (MANDATORY)';
  const REVIEW_AT = h(15, 30);
  // Days 1-4: it's already on your calendar, Friday 3:30 (the calendar starts clean each day, so it's put back quietly).
  function fridayBlock() {
    if (Game.day < 1 || Game.day > 4 || CalendarApp.events.some(e => e.title === ALLHANDS)) return;
    CalendarApp.add({ day: 4, start: REVIEW_AT, end: REVIEW_AT + 50, title: ALLHANDS, kind: 'meeting', noDecline: true, quiet: true });
  }

  // Every workday (Days 1+; Day 0 is the interview, no plan): a quiet "10 min left" toast at 4:50 (Josh, Nov 8).
  const TEN_LEFT = [[h(16, 50), 'tenLeft', () => {
    if (Game.over || Game.day < 1) return;
    Sound.clockWarn();                                     // Josh, Nov 12: was the ding, the new-mail sound
    OS.toast('<div>\u{1F553} <b>10 min left today</b><br><small>5:00 PM: clock out</small></div>', { timeout: 4500 });
  }]];

  // Scripted beats: [time, key, fn]
  const BEATS1 = [
    [h(9, 22), 'cake1', () => Comms.quack('hr', [['\u{1F382}', 'cake', 'in kitchen', '\u{1F389}']], { to: '#general' })],
    [h(9, 32), 'pathey', () => Comms.quack('pat', [['hi']], { needsReply: true })],   // just "hi" (Josh, Nov 8)
    [h(9, 42), 'pathey2', () => { if (Comms.convo('pat').needsReply) Comms.quack('pat', [['?']]); }],
    [h(9, 26), 'cal1', () => addMeeting(meeting('m1'))],
    [h(9, 52), 'cake2', () => Comms.burst('dana', ['\u{1F382}', 'which', 'kitchen'], 600, { to: '#general' })],
    [h(11, 5), 'training', () => {          // after the first meeting (Day 1 pacing, Nov 6)
      TrainingApp.assign();
      Comms.email({ from: 'hr', subj: 'ACTION REQUIRED: Mandatory training', attachments: ['how_training'],
        body: [['mandatory', 'training', 60], [80, 'due today', '4:00 PM', 50], [70, 'LearnZone', 90], ['on your desktop', '\u{1F447}']] });
    }],
    [h(12, 5), 'cake3', () => { Comms.quack('lee', [['\u{1F382}', '?']], { to: '#general' }); setTimeout(() => Comms.quack('hr', [['gone', '\u{1F622}']], { to: '#general' }), 2000); }],
    [h(12, 15), 't4', () => Work.release('t4')],
    [h(12, 20), 'cal2', () => addMeeting(meeting('m2'))],
    // "Got a sec?" ... and he's already calling. Dumb questions. Then he emails it all anyway.
    // "Got a sec?" ... the moment you answer him (yes, no, anything), he's already calling.
    [h(12, 40), 'gotasec', () => { Comms.quack('boss', [['got a sec?']], { needsReply: true }); gotASec = true; }],
    [h(13, 10), 't5', () => Work.release('t5')],
    [h(14, 0), 'trainNag', () => { if (!TrainingApp.done) Comms.email({ from: 'hr', subj: 'REMINDER: training due 4:00 PM', body: [['reminder', 60], [80, 'mandatory', 50, 'training', 40]] }); }],
    [h(14, 40), 't6', () => Work.release('t6')],
    [h(14, 50), 'audit', () => Password.audit()],
    [h(15, 10), 'storm', () => replyAllStorm()],
    [h(15, 20), 't7', () => Work.release('t7')],
    // (The day's moral choice comes off Gary's file, not the clock: garyToBoss below.)
    [h(16, 0), 't8', () => Work.release('t8')],
    [h(16, 0), 'trainDue', () => {
      if (TrainingApp.done) return;
      Comms.email({ from: 'hr', subj: 'OVERDUE: Mandatory training', body: [['OVERDUE', 60], [80, 'your manager', 'has been notified', 50]] });
      Game.adjust('synergy', -8, 'training overdue');
      Game.stat('trainingOverdue');
    }],
    statusFrom('boss'),
    // TODO(ROADMAP): one personal-phone buzz ("dinner tonight?") during this deadline.
    [h(16, 54), 'deadline', () => Comms.email({ from: 'boss', subj: 'URGENT need by 5:00', body: [[60, 'URGENT', 80], ['new report', 70, 'by 5:00', 90], [100, 'thx', 40]] })],
    [h(17, 0), 'end', () => endOfDay()]
  ];

  // "Got a sec?" waits for you to answer him in Quack. Then he calls immediately (even if you said no).
  let gotASec = false;
  Game.on('youSaid', ({ to }) => {
    if (!gotASec || to !== 'boss') return;
    gotASec = false;
    // Every answer: "Sorry, I was on mute" (Josh, Nov 9). Meeting.call does nothing while another meeting is live, so
    // it waits for the line to be free instead of silently never calling (Josh, Nov 11: said yes, no call came).
    const ring = () => {
      if (Game.over) return;
      const c = Meeting.current;
      if (c && !c.ended) return setTimeout(ring, 3000);
      Meeting.call({ title: 'Call with Boss', questions: 4, muteOnly: true });
    };
    setTimeout(ring, 2500);
  });

  // ---------- pacing: work arrives by progress, not by the clock ----------
  // The next task comes when you've finished what you have (and it's at least `earliest`),
  // or when `latest` passes, but never more than 2 open at once. Overwhelming, not impossible.
  const QUEUE1 = [
    // (c2, the inventory, is the Boss's follow-up to c1: Tickets c1.followUp.)
    { id: 't1', earliest: h(10, 0),  latest: h(11, 40),
      after: () => Comms.quack('boss', [['sent you', 'something', 40]]) },
    // Extras (Josh, Nov 9): Pat's thread and Dana's chart only come to a player who is ahead (see ahead()); not
    // released by their latest time, they don't come today at all.
    { id: 't2', earliest: h(11, 0),  latest: h(13, 0), extra: true,
      after: () => setTimeout(() => Comms.burst('pat', ['check', 'your', 'email', '\u{1F4E7}']), 1500) },
    { id: 't3', earliest: h(12, 30), latest: h(14, 40), extra: true },
    // Gary's favor (Josh, Nov 6): it's for him, he gets the credit, you get his best tip.
    // Josh, Nov 9: it must always be there, so at its latest time it comes no matter what else is open.
    { id: 'g1', earliest: h(13, 20), latest: h(15, 0), must: true }
  ];

  // ---------- Week 1 ramp (Josh, Nov 9: testers found Day 1 hard to keep up with) ----------
  // How many main tasks can be open at once, and how many quiet game minutes follow each task you send, by day.
  // Day 1 = one at a time, with gaps. Day 6 on: 2 at once, no gap (as before).
  const LIVE = [0, 1, 1, 2, 2, 2], GAP = [0, 8, 6, 4, 2, 0];
  const live = () => LIVE[Game.day] || 2, gap = () => GAP[Game.day] || 0;
  const AHEAD_QUICK = 20, AHEAD_IDLE = 30;           // game minutes
  let lastDone = -99, lastQuick = false;             // not saved: after a reload, extras wait for your next delivery
  Game.on('ticket', t => {
    if (!t || t.state !== 'done') return;
    lastDone = OS.minutes;
    lastQuick = OS.minutes - (t.arrived || 0) < AHEAD_QUICK;
  });
  // "Clearly on top of things": nothing open, nobody waiting on a reply, no follow-up about to land, the quiet gap is
  // over, and your last task went back quickly (or you've had nothing to do for a good while). Extras and Week 1's
  // filler tasks only come then.
  function ahead(m) {
    if (behindNow || m - lastDone < gap() || !(lastQuick || m - lastDone >= AHEAD_IDLE)) return false;
    if (Work.tickets.some(t => t.state === 'open' && !t.offBooks && !t.noCredit)) return false;
    if (followUpDue()) return false;
    return !Object.values(Comms.convos).some(c => c.needsReply);
  }
  // A follow-up to something you sent today is on its way. Not one that belongs to a later day ("just make it a
  // table" is Day 2's: on Day 1 it never comes, and must not hold everything else up).
  function followUpDue() {
    return Work.tickets.some(t => {
      if (t.state !== 'done' || !t.followUp || (t.gotDay || Game.day) !== Game.day) return false;
      const f = Work.get(t.followUp);
      return !!f && f.state === 'pending' && !(f.later && !Game.features.laterTickets && !(f.day && Game.day >= f.day));
    });
  }
  // The next main task in line: an extra is passed over until the player is ahead.
  const nextUp = m => plan().queue.find(q => !fired.has(q.id) && !(q.extra && !(m >= q.earliest && ahead(m))));
  // Gary pays up with his "REALLY good tip": Ctrl+S saves (Josh, Nov 6). Then the Tips folder question, and someone
  // else gets the credit for his file.
  // No answer and no file a little while after he asks: "cmon I'll owe you" (Josh, Nov 7).
  let toldGary = false;
  Game.on('youSaid', e => { if (e && e.to === 'gary') toldGary = true; });
  Game.on('ticket', t => {
    if (!t || t.id !== 'g1' || t.state !== 'open') return;
    once('g1nudge', () => OS.after(15, () => {
      if (!Game.over && !toldGary && Work.get('g1').state === 'open') Comms.quack('gary', [['cmon', "I'll owe you", '\u{1F64F}']], { needsReply: true });
    }));
  });
  Game.on('ticket', t => {
    if (!t || t.id !== 'g1' || t.state !== 'done') return;
    once('g1pay', () => {
      OS.after(2, () => Tips.reward('save'));
      // She names the exact file, so you see it's the one you cleaned (Josh, Nov 12).
      const sent = t.sentFile && Files.byId(t.sentFile);
      const fname = sent ? sent.name : ((Files.list.find(f => f.ticketId === 'g1') || {}).name || '');
      OS.after(14, () => Comms.quack('morgan', [['shoutout', 'to Gary', 'for the', 'spotless file', '✨']].concat(fname ? [['\u{1F4C4}', fname]] : []), { to: '#general' }));
      OS.after(15, () => Comms.quack('gary', [['\u{1F64F}', 'team effort', 40]], { to: '#general' }));
    });
  });

  // Day 1's moral choice (ticket c2b; Josh, Dec 27): the Boss only asks about the reams once he has the cleaned sheet
  // from Gary. You cleaned Gary's file: 10 game minutes later. You didn't: Gary does it himself at 3:50, the Boss asks
  // at 3:55. Checked every minute (no timer), so a save and reload loses nothing.
  const GARY_SELF = h(15, 50), REAMS_LATEST = h(15, 55), REAMS_AFTER = 10;
  function garyToBoss(m) {
    if (Game.day !== 1 || Game.over || fired.has('reams')) return;
    const g1 = Work.get('g1'), c2b = Work.get('c2b');
    if (g1.state === 'open' && m >= GARY_SELF) {
      Work.withdraw('g1');
      once('g1self', () => Comms.quack('gary', [['nvm', 'did it myself', '\u{1F644}']], { closing: true }));
    }
    if (m < (g1.state === 'done' ? g1.doneAt + REAMS_AFTER : REAMS_LATEST)) return;
    // The Boss never sends two things at once: wait a few minutes after his last one.
    if (followUpDue() || Work.tickets.some(t => t.owner === 'boss' && t.state === 'open' && m - t.arrived < 6)) { if (m < REAMS_LATEST) return; }
    fired.add('reams');
    if (c2b.state === 'pending') Work.release('c2b');
  }
  OS.onMinute(garyToBoss);

  function pace(m) {
    plan().queue.forEach(q => { if (q.extra && !fired.has(q.id) && m >= q.latest) fired.add(q.id); });   // an extra's time is up
    const next = nextUp(m);
    if (!next) return;
    // An ignored favor never holds up real work. Neither does a full deck (Day 7's t30, Josh, Nov 8): it's a long job you
    // work on between the others, and with it counted, Pat's and Dana's charts could never arrive (2 open max).
    const open = Work.tickets.filter(t => t.state === 'open' && !t.noCredit && !t.offBooks && !(t.spec.deck && !t.spec.dotsOnly)).length;
    if (next.skip && next.skip()) { fired.add(next.id); return; }
    // An hour past its latest time, a task comes anyway with up to 2 of today's main tasks open (filler micro tasks and
    // leftovers from yesterday don't count here), so a slow day never starves the queue.
    const todays = Work.tickets.filter(t => t.state === 'open' && !t.noCredit && !t.offBooks && !t.micro && (t.gotDay || Game.day) === Game.day && !(t.spec.deck && !t.spec.dotsOnly)).length;
    // Nobody sends two messages at once (Josh, Nov 11: the Boss's follow-up and his next task arrived together):
    // while a follow-up to something you sent today is about to land, or something from this same person arrived in
    // the last 6 game minutes, the next task waits.
    const nextT = Work.get(next.id);
    if (followUpDue()) return;
    if (nextT && Work.tickets.some(t => t.owner === nextT.owner && t.state === 'open' && m - t.arrived < 6)) return;
    const cap = live(), quiet = m - lastDone < gap();          // Week 1 ramp: fewer at once, a gap after each one you send
    const overdue = m >= next.latest + 60 && todays < cap + 1;
    if (next.extra || (open === 0 && m >= next.earliest && !quiet) || (m >= next.latest && open < cap && !behindNow && !quiet) || (overdue && !behindNow) || (next.must && m >= next.latest)) {   // behind on Day 1: only once you're clear
      if (hiPending.has(next.id)) return;                      // the Boss said "hi" and is typing: it's coming
      if (bossHiFirst(next, m)) {                              // "hi" ... then the task (Josh, Nov 9)
        hiPending.add(next.id);
        bossHi(() => { hiPending.delete(next.id); if (fired.has(next.id)) return; fired.add(next.id); Work.release(next.id); if (next.after) next.after(); });
        return;
      }
      fired.add(next.id);
      Work.release(next.id);
      if (next.after) next.after();
    }
  }
  // A follow-up whose timer was lost (Josh, Nov 13: no new tasks for ages after Day 2's standup). Work.close times the
  // follow-up in memory only, so a reload in between (save/load, a restart, a dev jump) dropped it, and the queue then
  // waited on it all day (followUpDue). Well past its time (its delay + 12 game minutes), it's sent now.
  OS.onMinute(m => {
    Work.tickets.forEach(t => {
      if (t.state !== 'done' || !t.followUp || t.doneAt == null || (t.doneDay || t.gotDay) !== Game.day) return;
      const f = Work.get(t.followUp);
      if (f && f.state === 'pending' && m >= t.doneAt + (t.followDelay || 10) + 12) Work.release(t.followUp);
    });
  });
  // Follow-ups are timed from when their ticket arrived.
  OS.onMinute(m => {
    const t2 = Work.get('t2'), t3 = Work.get('t3');
    // (Lee's corrected file only comes when you email Lee. See Work.askLee.)
    if (t3.state === 'open' && m - t3.arrived >= 45) contradiction();
  });

  // Someone emails a fixed file after you started (unless you already asked for it).
  function correctedFile() {
    once('fixfile', () => {
      const t = Work.get('t2');
      if (t.problemSolved) return;
      Comms.email({ from: 'lee', subj: Work.get('t2').subj, attachments: ['f2d'],
        body: [['use this one', 60, 80], [90, 'v5 had', 'issues', 50], [70, 'sorry!!', 40]] });
      Work.setCorrect('t2', 'f2d');
    });
  }

  // The person who uses both channels Quacks a different spec.
  function contradiction() {
    once('contradict', () => {
      const t = Work.get('t3');
      if (!t || t.state === 'done') return;
      Comms.burst('dana', ['actually', 'pie', 'by client', 'purple'], 650);
      setTimeout(() => {
        if (Game.over || Work.get('t3').state === 'done') return;
        Work.updateSpec('t3');
        const how = HowTo.teach(Work.get('t3'));            // 3D, gradient: here's where those are
        if (how.length) setTimeout(() => Comms.quack('dana', [['\u{1F447}', 'here']], { files: how }), 1800);
        // (No "update your note" line any more, Josh Nov 12: Dana can't see your sticky notes. The note updates itself.)
      }, 3200);
    });
  }

  function replyAllStorm() {
    Game.stat('storms');
    Comms.email({ from: 'hr', subj: 'Mandatory fun: Friday', body: [[80, 'mandatory', 60], ['fun', 100, 'Friday', 70]] });
    ['lee', 'pat', 'it', 'fac', 'dana', 'lee', 'pat', 'morgan', 'fac', 'boss'].forEach((who, i) =>
      setTimeout(() => Comms.email({ from: who, subj: 'RE: Mandatory fun: Friday', body: [[i % 3 === 2 ? 'stop replying all' : 'please remove me', 50]], silent: i % 2 === 1 }), 1200 + i * 650));
    // Gary to the rescue (Josh, Nov 12): "hey, you can fix these reply-alls", then the three steps and his screenshot of
    // them, stitched into one picture, with bits of his own desktop showing at the edges. Once; not if it's already on.
    if (Game.stats.garyStormTip || Settings.get('inbox', 'conversations')) return;
    Game.stat('garyStormTip');
    if (Tips.state.sent.indexOf('conv') < 0) Tips.state.sent.push('conv');      // his tip bag won't send it again
    setTimeout(() => { if (!Game.over) Comms.quack('gary', [['hey', 'you can fix', 'these reply-alls', '\u{1F644}']]); }, 9500);
    setTimeout(() => {
      if (Game.over) return;
      Comms.quack('gary', [['1.', 'go to', '@inbox'], ['2.', 'click', '⚙', 'top right'], ['3.', 'tick', 'Conversation view', '☑️']], { files: ['gary_replyall'] });
    }, 13000);
  }
  // Gary's screenshot for the reply-all fix: three snips in one picture, each step ringed in red. Josh, Nov 12: built
  // from the game's own window pieces (like the how-to pictures in js/howto.js), so it looks exactly like the player's
  // Inbox, its "⚙ Settings" button and the "Inbox Settings" box. Gary's own screen shows at the edges: his
  // stuff_for_sale.grid open, a "DO NOT OPEN (gary)" folder, a window "toner resale prices - Search", a PaperPlus ping.
  Tickets.FILES.gary_replyall = { name: 'replyall_FIX (gary).png', kind: 'png', modified: 'today', get html() {
    const ring = '<i class="gs-ring"></i>';
    const win = (title, w, h, body, style = '') => `<div class="win bevel-out ht-win" style="width:${w}px;height:${h}px;${style}">
      <div class="titlebar"><span class="t-text">${title}</span><button>_</button><button>□</button><button>X</button></div><div class="content">${body}</div></div>`;
    const ico = id => { const a = OS.app(id); return a ? `<div class="ht-dicon">${a.iconSvg}<span>${a.title}</span></div>` : ''; };
    const snip = (n, w, h, inner) => `<div class="gs-p" style="width:${Math.round(w * 0.6)}px;height:${Math.round(h * 0.6)}px">
      <div class="gs-in">${inner}</div></div>`;
    // 1: his desktop, the Inbox icon ringed; his sale list open on the right, a dodgy folder.
    const desk = `<div class="gs-desk">
      <div class="ht-dcol">${ico('quack')}<div class="gs-t">${ico('inbox')}${ring}</div>${ico('calendar')}${ico('files')}</div>
      <div class="gs-dodgy"><div class="ht-dicon">${Files.ICON.folder || ''}<span>DO NOT OPEN (gary)</span></div></div>
      ${win('Grid - stuff_for_sale.grid', 330, 200, `<table class="sheet"><tr><td class="fieldname">Item</td><td class="fieldname">My Price</td><td class="fieldname">Condition</td></tr>
        <tr><td>Toner, black</td><td class="num">40.00</td><td>new (sealed)</td></tr><tr><td>Paper, reams</td><td class="num">3.00</td><td>barely printed on</td></tr>
        <tr><td>Projector bulb</td><td class="num">18.00</td><td>new</td></tr></table>`, 'position:absolute;left:250px;top:60px')}</div>`;
    // 2: the Inbox, its ⚙ Settings button ringed; the storm in the list; another window peeking out behind it.
    const row = (who, t) => `<div class="mrow unread"><div class="from"><span class="fname">${Comms.person(who).name}</span><span class="rmeta"><span class="time">${t}</span></span></div><div class="subj">RE: Mandatory fun: Friday</div></div>`;
    const inbox = `<div class="gs-stack">
      ${win('toner resale prices - Search', 330, 120, '', 'position:absolute;left:150px;top:222px')}
      ${win('Inbox', 470, 230, `<div class="inbox-app"><div class="inbox-toolbar bevel-out"><button class="bevel-btn">\u{1F4C5} Calendar</button><span class="sp"></span>
          <span class="gs-t"><button class="bevel-btn gear-btn">⚙ Settings</button>${ring}</span></div>
        <div class="inbox-main"><div class="inbox-folders bevel-in"><div class="fld-sec">MAIL</div><div class="fld sel">\u{1F4C1} Inbox <b>(11)</b></div><div class="fld">\u{1F4C1} Sent</div></div>
          <div class="inbox-list bevel-in">${row('boss', '3:16 PM')}${row('pat', '3:15 PM')}${row('lee', '3:15 PM')}${row('fac', '3:14 PM')}</div>
          <div class="inbox-read bevel-in"></div></div></div>`, 'position:absolute;left:0;top:0')}</div>`;
    // 3: Inbox Settings, Conversation view ringed; a PaperPlus ping popping up in the corner.
    const sets = `<div class="gs-stack">
      <div class="win bevel-out modal ht-win" style="width:470px;position:absolute;left:0;top:0"><div class="titlebar"><span class="t-text">Inbox Settings</span><button>X</button></div>
        <div class="modal-body"><div class="set-list">
          <label class="set-row gs-t"><input type="checkbox"> <span>Conversation view (group replies to the same message)</span>${ring}</label>
          <div class="set-row"><span>Message order in threads and conversations</span> <select><option>Newest on top</option></select></div>
          <div class="set-row"><span>Reading pane</span> <select><option>Right</option></select></div>
          <div class="set-row"><span>Mark as read</span> <select><option>When selected</option></select></div></div></div>
        <div class="modal-btns"><button class="bevel-btn primary">OK</button></div></div>
      <div class="toast bevel-out gs-toast"><div class="toast-body">\u{1F4AC} <b>PaperPlus</b><br>re: your 400 reams \u{1F440}</div></div></div>`;
    return `<div class="slshot gshot"><div class="fs-cap">replyall_FIX (gary).png</div><div class="gs-row">
      ${snip(1, 470, 300, desk)}${snip(2, 470, 300, inbox)}${snip(3, 470, 300, sets)}</div></div>`;
  } };

  // Player-driven triggers.
  Game.on('insightConnect', c => {
    if (c.ticketId === 't3') setTimeout(() => { if (!Game.over) contradiction(); }, 8000);
  });

  // ---------- Day 1 catch-up (Josh, Nov 7: a friend got through two tasks, then drowned in Quack and email) ----------
  // The training tasks must always get done. While one of them has sat open for 25+ game minutes you're "behind":
  // the clock runs slower, the noise waits (chat gags, Pat's "hey", the Boss's "got a sec?", the reply-all storm),
  // and so do the later tasks (t4-t8, and the queue's "latest" releases). Once you've caught up, what waited comes
  // back one at a time, a few minutes apart. Meetings, training and the end of the day keep their times.
  const CORE1 = ['c1', 'c2', 't1', 't2', 't3', 'c2b'];
  const DEFER1 = new Set(['cake1', 'pathey', 'pathey2', 'cake2', 'cake3', 't4', 'gotasec', 't5', 't6', 'storm', 't7', 't8']);
  const SLOW_SPEED = 2.4;                            // seconds per game minute while behind (normal: OS.NORMAL_SPEED)
  let behindNow = false, deferNext = 0;
  function behind() {
    return Game.day === 1 && !Game.over && Work.tickets.some(t => CORE1.includes(t.id) && t.state === 'open' && OS.minutes - t.arrived >= 25);
  }
  function catchUp() {
    const b = behind();
    if (b === behindNow) return;
    behindNow = b;
    if (b) Game.stat('day1Behind');
    // Only our own two speeds (autoplay sets its own).
    if (b && OS.speed === OS.NORMAL_SPEED) OS.setSpeed(SLOW_SPEED);
    else if (!b && OS.speed === SLOW_SPEED) OS.setSpeed(OS.NORMAL_SPEED);
  }
  // May this beat fire now? Held while you're behind; afterwards, held ones come one per 4 minutes.
  function beatOk(t, key, m) {
    if (Game.day !== 1 || !DEFER1.has(key)) return true;
    if (behindNow) return false;
    if (m - t > 2) { if (m < deferNext) return false; deferNext = m + 4; }
    return true;
  }

  // Ignored pings slowly cost Synergy (and they nag).
  OS.onMinute(m => {
    catchUp();
    Object.values(Comms.convos).forEach(c => {
      // A channel isn't a person: it never chases you (Josh, Nov 12: "#general" itself was sending "?").
      if (c.id.startsWith('#')) { c.needsReply = false; return; }
      if (c.needsReply && m - c.since >= 40) {
        c.since = m;
        Game.stat('ignoredPings');
        // Two "?"s, then they give up (Josh, Nov 12 annoyance check: it used to be "?" and -3 every 40 minutes, forever).
        c.qCount = (c.qCount || 0) + 1;
        if (c.qCount > 2) {
          const task = c.pingFor && Work.get(c.pingFor);           // a "status?" on a task still open: they'll wait for it
          c.needsReply = false; c.qCount = 0; c.pingFor = null;
          Comms.quack(c.id, task && task.state === 'open' ? [['ok', "I'll just wait", '\u{1F643}']] : [['nvm', 'figured it out', '\u{1F643}']], { closing: true });
          return;
        }
        Comms.quack(c.id, [['?']], { onShown: () => Game.adjust('synergy', -3, 'ignored ping') });
      }
    });
    plan().beats.concat(TEN_LEFT, drawsFor(Game.day), bossHiFor(Game.day), fridayEveFor(Game.day), Standing.beats(Game.day)).forEach(([t, key, fn]) => { if (m >= t && !fired.has(key) && beatOk(t, key, m)) { fired.add(key); fn(); } });
    pace(m);
    micro(m);
    brb(m);
  });

  // ---------- Pat's "brb" / "back" (Josh, Nov 6): announced where nobody needs to know ----------
  // From Day 2, twice a day at seeded times: "brb" then, a few minutes later, "back". In #general, or on Pat's tile
  // if a meeting with Pat is on. Nobody ever answers.
  function brb(m) {
    if (Game.day < 2 || Game.over) return;
    const r = seeded(Game.day * 6151 + 3); r(); r();
    [h(10, 10) + Math.floor(r() * 100), h(13, 40) + Math.floor(r() * 120)].forEach((t, i) => {
      const gone = 3 + Math.floor(r() * 7);
      [[t, 'brb', [['brb', 40]]], [t + gone, 'back', [['back', 40]]]].forEach(([at, word, body]) => {
        const key = 'brb' + i + word;
        if (m < at || fired.has(key)) return;
        fired.add(key);
        if (!Meeting.say('pat', body)) Comms.quack('pat', body, { to: '#general' });
      });
    });
  }

  // ---------- Micro tasks (Josh, Nov 6): when you've had nothing to do for a few minutes, a small job arrives ----------
  // From the random pool in Tickets.MICRO, using only tools you've already used. Never in a meeting, never when a
  // main task is about to arrive, at most MICRO_MAX a day.
  // Josh, Nov 7: "a ton of gaps" on a fast Day 1. Earlier start, a shorter wait (4 game minutes = 5 seconds), more a day.
  const MICRO_FROM = h(9, 15), MICRO_UNTIL = h(16, 30), MICRO_IDLE = 4, MICRO_MAX = 16;   // a fast player hit 10 by lunch
  let idleSince = null;
  function microOk(t) {
    if (t.state !== 'pending') return false;
    const s = Game.stats;
    if (t.spec.cleanOnly ? !s.cleanDelivered : !s.chartsDelivered) return false;     // you've done this kind of job once
    if (!t.spec.cleanOnly && !Access.has('insight')) return false;
    if (t.via === 'quack' && !Access.has('quack')) return false;
    return HowTo.needs(t).every(f => s['taught_' + f]);                              // nothing new to learn
  }
  function micro(m) {
    if (Game.over || m < MICRO_FROM || m > MICRO_UNTIL) return;
    if (Game.day === 5 && m >= REVIEW_AT - 15) return;                               // Friday: nothing new once the review is near
    // Real work open = not idle. A favor you're ignoring (Gary's, Pat's giant sheet) doesn't count: it isn't your job.
    if (Work.tickets.some(t => t.state === 'open' && !t.offBooks && !t.noCredit) || (Meeting.current && !Meeting.current.ended)) { idleSince = null; return; }
    if (Game.day <= 5 && !ahead(m)) { idleSince = null; return; }                    // Week 1: filler only for a player who is ahead (Josh, Nov 9)
    const next = plan().queue.find(q => !fired.has(q.id) && !q.extra);
    if (next && next.earliest - m <= 10) return;                                     // the next main task is coming anyway
    if (idleSince === null) { idleSince = m; return; }
    if (m - idleSince < MICRO_IDLE) return;
    const done = [...fired].filter(k => k.startsWith('micro_')).length;
    if (done >= MICRO_MAX) return;
    const pool = Tickets.MICRO.map(d => Work.get(d.id)).filter(microOk);
    if (!pool.length) return;
    const rr = seeded(Game.day * 977 + done * 31 + 1); rr(); rr();                  // (the first draws of a small seed are tiny)
    const t = pool[Math.floor(rr() * pool.length)];
    fired.add('micro_' + t.id);
    idleSince = null;
    Work.release(t.id);
  }

  // You said "Happy to take that!" in a meeting: you get a real small job, right away, if there's one you know how to do.
  function volunteer() {
    if (Work.tickets.filter(t => t.state === 'open').length >= 3) return null;
    const pool = Tickets.MICRO.map(d => Work.get(d.id)).filter(microOk);
    if (!pool.length) return null;
    const t = pool[Math.floor(Math.random() * pool.length)];
    fired.add('micro_' + t.id);
    Work.release(t.id);
    return t;
  }

  function start1() {
    // Starter mail. Each has a tiny optional purpose.
    // Day 1 pacing (Josh, Nov 6: "hectic, easy to get lost in your inbox"): only the welcome and the first job at 9:00;
    // the FYIs trickle in once you've had a moment.
    // Never twice (Josh, Nov 8: a restarted Day 1 piled up copies and buried the Boss's email).
    const fresh = subj => !Comms.emails.some(e => e.subj === subj);
    const once1 = (subj, opts) => { if (fresh(subj)) Comms.email(Object.assign({ subj }, opts)); };
    OS.after(6, () => once1('Your new computer', { from: 'it', body: [['FYI', 50, 80], ['Inbox', 'Grid', 'Power BS', 'Quack', 'ready'],
      ['need something?', '\u{1F4DE} IT Helpdesk', 'top right', 'of your desktop', 40], [60, 'do not reply', 90]] }));
    OS.after(18, () => once1('FYI: Printer jam', { from: 'fac', body: [['FYI', 50, 'no action needed', 40], [90, 'printer', 60, 100], [70, 'floor 3', 50, 'again', 60]] }));
    once1('Welcome aboard!', { from: 'hr', body: [[60, 100, 'welcome', 70, 90], [120, 50, 'badge', 80], ['reply to', 'say hi!', 40, '\u{1F44B}']], silent: true, ask: true });
    Work.release('c1');                      // the first job: just clean it (newest on top)
    // #general already holds last week when you sit down, HR's welcome last (Josh, Nov 10: no ping right away, and
    // "as if a work week has already happened"; he approved these lines). They set up the week's running bits: the
    // cake, the floor 3 printer, Lee's mug, Pat's brb and Friday eve, the Boss's "hi". Never twice.
    if (!Comms.convo('#general').msgs.some(m => m.past)) {
      const P = (who, body, time) => Comms.past('#general', who, body, time);
      // Nov 11 sense pass (Josh: "a lot of the messages in general are just confusing"): last Monday is donuts, not a
      // word-for-word copy of today's cake lines; the Boss's "hi" gets an answer; Sam answers Dana's question.
      P('hr', [['\u{1F369}', 'donuts', 'in kitchen', '\u{1F389}']], 'Mon 9:20 AM');
      P('lee', [['\u{1F369}', '?']], 'Mon 12:02 PM');
      P('hr', [['gone', '\u{1F622}']], 'Mon 12:02 PM');
      P('pat', [['printer', 'jammed again', '\u{1F5A8}️', 'floor 3']], 'Tue 10:15 AM');
      P('gary', [["wasn't me"]], 'Tue 10:31 AM');
      P('lee', [['who has', 'my mug', '☕']], 'Wed 2:10 PM');
      P('pat', [['brb', 40]], 'Wed 2:40 PM');
      P('pat', [['back', 40]], 'Wed 2:46 PM');
      P('pat', [['happy', 'Friday eve!', '\u{1F973}']], 'Thu 9:12 AM');
      P('boss', [['hi']], 'Thu 3:30 PM');
      P('pat', [['hi!!', '\u{1F44B}']], 'Thu 3:30 PM');
      P('boss', [['wrong chat', '\u{1F605}']], 'Thu 3:41 PM');
      P('boss', [['new analyst', 'starts Monday', '\u{1F389}']], 'Fri 11:00 AM');
      P('pat', [['finally!!', '\u{1F64C}']], 'Fri 11:01 AM');
      P('dana', [['what happened', 'to the last one', '\u{1F440}']], 'Fri 11:04 AM');
      P('sam', [['\u{1F910}']], 'Fri 11:20 AM');   // Josh, Nov 12: just the emoji
      P('hr', [['\u{1F44B}', 'welcome', 'everyone']], '8:52 AM');
    }
  }

  // ---------- Day 2 (Tuesday): FINAL wasn't final, "just make it a table", the printer emails get personal ----------
  const MEETINGS2 = [
    // 38 people, and the whole time it's just Pat and Dana talking to each other.
    { id: 'd2m1', title: 'Daily Standup (45 min)', start: h(10, 15), len: 45, cast: ['boss', 'lee', 'pat', 'dana'], crowd: 34, talkers: ['pat', 'dana'], callouts: false, onSpam: 'mute' },   // spam here = muted by the host (Josh, Nov 7)
    // The deck the meeting exists to improve. Every revision makes it worse.
    { id: 'd2m2', title: 'Deck Review: Q3 Strategy', start: h(14, 0), len: 30, cast: ['boss', 'dana', 'morgan'], deck: 'iterate' }
  ];
  const printer = (n, body) => Comms.email({ from: 'fac', subj: 'RE: '.repeat(n) + 'FYI: Printer jam', body, silent: n % 2 === 0 });
  const BEATS2 = [
    [h(9, 6), 'cal', () => addMeeting(MEETINGS2[0])],
    [h(12, 30), 'cal2', () => addMeeting(MEETINGS2[1])],
    [h(14, 40), 'snipAsk', () => snipAsk()],                 // after the deck review (Josh, Nov 15: Snip later in the day)
    [h(9, 20), 'gm', () => Comms.quack('pat', [['\u2615', 'morning']], { to: '#general' })],
    [h(9, 50), 'printer1', () => printer(1, [['printer', 'jammed', 'AGAIN', 60], [80, 'someone printed', '400 pages', 50], [70, 'of a spreadsheet', 40]])],
    // The Friday all-hands, hinted (Josh, Nov 8). After the standup.
    [h(11, 5), 'fridayQ', () => { Comms.quack('pat', [['anyone know', 'what Friday', 'is about', '\u{1F440}']], { to: '#general' }); setTimeout(() => { if (!Game.over) Comms.quack('dana', [['nobody knows', '\u{1F37F}']], { to: '#general' }); }, 3500); }],
    // Josh, Nov 9: what got printed is Friday's review pre-read (Gary prints everything; it was a staff list before).
    [h(11, 20), 'printer2', () => printer(2, [['found', 'the jam', '\u{1F50E}', 40], ['it was', "Friday's", 'Q3 review pre-read'], ['all 400 pages', '\u{1F92F}'], ['please', 'stop printing it', 40]])],   // Josh, Nov 12: "400 pages... single-sided" made no sense; now it says what jammed it
    // Day 2's favor: Lee, drowning in the 14 requests, asks you to take one (l2; no points, Lee remembers).
    [h(13, 30), 'leeFavor2', () => Work.release('l2')],
    [h(12, 10), 'lunch', () => Comms.burst('lee', ['\u{1F355}', 'lunch?', 'anyone'], 600, { to: '#general' })],
    [h(13, 30), 'printer3', () => printer(3, [['we know', 'who', 'it was', '\u{1F440}'], [70, 'cube 3F', 50], [90, Game.title, '?', 40]])],
    [h(14, 45), 'printer4', () => printer(4, [['the printer', 'has asked', 'for you', 60], ['by name', '\u{1F5A8}', 40], [80, 'please', 'go see it', 50]])],
    [h(15, 40), 'printer5', () => printer(5, [['nvm', 60], ['it was', 'Gary', 50], [70, 'sorry', 'cube 3F', '\u{1F64F}', 40]])],
    statusFrom('boss'),
    [h(17, 0), 'end', () => endOfDay()]
  ];
  const QUEUE2 = [
    // "Just make it a table": the chart you made yesterday, exported as a table. (Only if you did yesterday's chart.)
    { id: 't1b', earliest: h(9, 40), latest: h(11, 0), skip: () => Work.get('t1').state !== 'done',
      after: () => Comms.quack('boss', [['saw', 'your chart', 50], ['\u{1F610}', 'check email']]) },
    { id: 't4', earliest: h(11, 0), latest: h(13, 0) },
    { id: 't8', earliest: h(13, 30), latest: h(15, 10) }
  ];
  // A Week 1 favor done: they thank you, and the game remembers who you helped (w1Helped_<who>): they defend you in
  // Friday's blame email and side with you at the Week 4 audit (WEEK1-PLAN.md; neither is built yet).
  Game.on('ticket', t => {
    if (!t || t.state !== 'done' || t.id !== 'l2') return;
    once('l2pay', () => OS.after(3, () => {
      Game.stat('w1Helped_lee');
      if (!Game.over) Comms.quack('lee', [['ty ty', '\u{1F64F}'], ['one less', 40], ['I owe you', 'one', 40]]);
    }));
  });
  function start2() {
    Comms.email({ from: 'it', subj: 'Password expires in 89 days', body: [['your password', 'expires in', '89 days', 60], [80, 'start thinking', 'of a new one', 50]], silent: true });
    // FINAL wasn't final: the sheet you cleaned yesterday is back, as v8_ACTUAL.
    Work.release('c3');
    OS.after(3, () => Comms.quack('boss', [['FINAL', "wasn't final", '\u{1F605}']]));
    // The Boss calls first thing, like Day 1 (Josh, Nov 15), and teaches Power BS's + on yesterday's region chart.
    // Not in the demo (it ends at the login).
    Onboard.day2();
  }
  // The two-chart page you send him on that call: his call answers it ("got it! 🙌"), it's no task's delivery.
  Game.on('youSaid', e => {
    if (!e || e.to !== 'boss' || !Game.stats.day2Call || Game.stats.day2Taught || Game.stats.pageSentBoss) return;
    const page = (e.attachments || []).map(Files.byId).find(f => f && f.kind === 'dash' && f.slots && f.slots.length > 1);
    if (!page) return;
    page.lesson = true;                                       // just for this send (Work.deliver runs right after)
    setTimeout(() => { delete page.lesson; }, 0);
    Game.stat('pageSentBoss');
  });
  // Day 2 afternoon (Josh, Nov 15: Snip is "basic and easy", so no call): the Boss Quacks for a picture of your chart,
  // with the how-to picture of where Snip is; the Snip button appears, and Onboard.snipGuide points the way. His
  // answer to the picture you send is the 'youSaid' handler below.
  function snipAsk() {
    if (Game.stats.snipAsked) return;
    Game.stat('snipAsked');
    Game.stat('taught_snip');
    tools();
    Comms.quack('boss', [['need a pic', 'of your chart', '\u{1F4F8}'], ["can't open", '.bs', 'on my phone', 40], ['@snip', 'Snip', '\u{1F447}', 40]], { files: ['how-snip-boss'], needsReply: true });
    Onboard.snipGuide();
  }

  // ---------- Day 3 (Wednesday): one filter real quick, the forced restart, the fridge saga, the recalled email ----------
  const MEETINGS3 = [
    // The invite says 5 minutes. The calendar block says otherwise.
    { id: 'd3m1', title: 'Quick Sync (5 min)', start: h(11, 0), len: 35, cast: ['boss', 'morgan', 'lee'], cams: ['boss', 'morgan'] }
  ];
  const fridge = (from, subj, body) => Comms.email({ from, subj, body });
  const BEATS3 = [
    [h(9, 6), 'cal', () => addMeeting(MEETINGS3[0])],
    [h(9, 12), 'cake', () => { Comms.quack('hr', [['\u{1F9C1}', 'half a cupcake', 'in kitchen', '\u{1F389}']], { to: '#general' }); setTimeout(() => Comms.quack('dana', [['which', 'half']], { to: '#general' }), 2500); }],
    [h(9, 40), 'fridge1', () => fridge('fac', 'Fridge reminder', [['reminder', 60], [80, 'label', 'your food', 50], [70, 'unlabeled food', 'is thrown out', 40, 'at noon']])],
    [h(12, 5), 'fridge2', () => fridge('lee', 'WHO TOOK MY YOGURT', [['#!', 60], ['my yogurt', 60, 'was labeled', 50], [80, '"LEE"', 'in marker', 40], ['you know', 'who you are', '\u{1F440}']])],
    [h(12, 15), 'fridge3', () => fridge('fac', 'Fridge cleanout complete', [['all unlabeled', 'food', 'has been', 'thrown out', 50], [70, 'incl.', 'turkey sandwich', 'cube 3F', 40], ['have a', 'great', 'lunch!', 60]])],
    [h(13, 0), 'updates', () => Updates.schedule(30)],
    [h(14, 30), 'fridge4', () => fridge('hr', 'Introducing: the Fridge Integrity Task Force', [['introducing', 60], ['the', 'Fridge Integrity', 'Task Force', 40], [70, 'first meeting', 'Friday', 50], ['attendance', 'mandatory', '\u{1F96A}']])],
    // Sent to the wrong list, recalled, disregarded, and then someone replies all.
    [h(15, 15), 'salary', () => Comms.email({ from: 'hr', subj: 'Q3 salary bands (CONFIDENTIAL)',
      body: [['CONFIDENTIAL', 50, 'do not forward', 40], ['salary bands', 70, 'Q3', 40], ['Junior Analyst I', 60, '$', 30], ['Analyst I', 60, '$$$', 30], ['Director', 40, '\u{1F4B8}\u{1F4B8}\u{1F4B8}', 30]] })],
    [h(15, 17), 'recall', () => Comms.email({ from: 'hr', subj: 'Recall: Q3 salary bands (CONFIDENTIAL)', body: [['Human Resources', 'would like to recall', 'the message', 40]] })],
    [h(15, 20), 'disregard', () => Comms.email({ from: 'hr', subj: 'Please disregard the previous email', body: [['please disregard', 60], [80, 'the previous email', 40], [50, 'and this one', 60]] })],
    [h(15, 24), 'whatemail', () => Comms.email({ from: 'pat', subj: 'RE: Please disregard the previous email', body: [['what email?', 60], [80, '\u{1F440}', 40]] })],
    // The quiet stretch (Josh, Nov 8: "long silence at the end of Day 3"). The printer spits out a page nobody was
    // meant to see (Friday's acquisition, hinted), then IT: please disregard. Then Pat, about the salary email.
    [h(15, 40), 'printout', () => Comms.email({ from: 'fac', subj: 'Unclaimed printout (floor 3)', attachments: ['intp'],
      body: [['found this', 'on the printer', '\u{1F5A8}️'], [70, 'is it', 'yours?', 40], ['picture', 'attached', '#attach']] })],
    [h(15, 47), 'printout2', () => Comms.email({ from: 'it', subj: 'RE: Unclaimed printout (floor 3)',
      body: [['please disregard', 40], [70, 'that printout', 'does not exist', '\u{1F642}'], ['please delete', 'the picture', 40]] })],
    [h(16, 5), 'salaryPeek', () => { Comms.quack('pat', [['psst', 40], ['did u open', 'the salary one', 'before the recall?', '\u{1F440}']], { needsReply: true }); Work.ask('salaryPeek', 'pat'); }],
    // Sam's favor, if Sam's own task never got done (it normally follows t6 by 5 minutes; samAsk, below).
    [h(15, 45), 'samLate', () => { const t6 = Work.get('t6'); if (!t6 || t6.state !== 'open') samAsk(); }],
    statusFrom('boss'),
    [h(17, 0), 'end', () => endOfDay()]
  ];
  // Pat and the recalled salary email: every quick reply gets an answer (no hidden scores; it's Week 1).
  Work.defineJudgment('salaryPeek', {
    yes: () => { say('pat', [['!!!', '\u{1F633}'], ['what does', 'Analyst I', 'make??', 40]]); setTimeout(() => { if (!Game.over) Comms.quack('pat', [['jk', "don't tell me", '\u{1F648}']]); }, 6000); },
    no: () => say('pat', [['same', '\u{1F607}'], [60, '(I did)', '\u{1F440}']]),
    onit: () => { say('pat', [['on...', 'what?', '\u{1F633}'], ['the salary email!', 40]]); Work.ask('salaryPeek', 'pat'); },
    what: () => { say('pat', [['the', 'CONFIDENTIAL one', '\u{1F440}'], [60, 'HR', 'recalled it', 40]]); Work.ask('salaryPeek', 'pat'); }
  });
  // Opening the confidential one before the recall: noted.
  Game.on('mailRead', e => { if (Game.day === 3 && e.unread === false && /^Q3 salary bands/.test(e.subj)) once('readSalary', () => Game.stat('confidentialRead')); });
  const QUEUE3 = [
    { id: 't5', earliest: h(9, 20), latest: h(10, 20),               // the first filter: one, named in the email (Josh, Nov 8)
      after: () => setTimeout(() => Comms.burst('morgan', ['sent you', 'a quick one', '\u{1F642}']), 1500) },
    { id: 'sp3', earliest: h(11, 40), latest: h(12, 10) },          // SharePit's first use: the Boss types, you fix (Josh, Nov 9)
    { id: 't6', earliest: h(13, 40), latest: h(15, 0) }
  ];
  // ---------- Day 3's favor: Sam can't read the questions leadership sent for Friday (Josh, Nov 9) ----------
  // After Sam's own task (t6) is out of the way, or at 3:45 if it never came up: "what are they asking??". You mash an
  // explanation and send it; Sam asks "can you explain a little more?"; you mash again; Sam is relieved. No points:
  // it costs you the time, and Sam remembers (stat w1Helped_sam). Quick replies all answer (samHelp judgment).
  function samAsk() {
    if (Game.over || Game.day !== 3 || fired.has('samAsk')) return;
    fired.add('samAsk');
    Comms.quack('sam', [['what are they', 'asking??', '\u{1F635}'], ['the questions', 'for Friday', 40], ['can u', 'explain?', '\u{1F64F}']], { needsReply: true });
    Work.ask('samHelp', 'sam');
  }
  Game.on('ticket', t => { if (t && t.id === 't6' && t.state === 'done' && Game.day === 3) OS.after(5, samAsk); });
  const samNudge = () => { say('sam', [['pls', '\u{1F64F}'], ['explain it', 'in words?', 40], ['(mash keys', '+ Send)', 40]]); Work.ask('samHelp', 'sam'); };
  Work.defineJudgment('samHelp', {
    yes: samNudge, onit: samNudge,
    no: () => { fired.add('samDone'); say('sam', [['ok', '\u{1F622}'], ["I'll", 'wing it', 40]]); },
    what: () => { say('sam', [['the', 'pre-read', 'for Friday', 40], ['12 questions', 'so many', 'words', '\u{1F635}']]); Work.ask('samHelp', 'sam'); }
  });
  // Work.deliver asks this first: a mashed Quack to Sam (no file) while the favor is on. true = handled.
  function samHelp(to, channel, nFiles) {
    if (to !== 'sam' || channel !== 'quack' || nFiles || Game.day !== 3 || !fired.has('samAsk') || fired.has('samDone')) return false;
    if (!fired.has('samMore')) {
      fired.add('samMore');
      setTimeout(() => { if (!Game.over) { Comms.quack('sam', [['ok ok', 40], ['can you', 'explain', 'a little more?', '\u{1F97A}']], { needsReply: true }); Work.ask('samHelp', 'sam'); } }, 2500);
      return true;
    }
    fired.add('samDone');
    Work.unask('sam');
    Game.stat('w1Helped_sam');
    setTimeout(() => { if (!Game.over) Comms.quack('sam', [['ohhh', '\u{1F62E}‍\u{1F4A8}'], ['that', 'makes sense', 40], ['ty!!', '\u{1F64F}']]); }, 2500);
    return true;
  }
  function start3() {
    Comms.email({ from: 'it', subj: 'FYI: updates today', body: [['FYI', 50, 'updates', 'will install', 'today', 60], [70, 'no action needed', 40], [80, 'save your work', '\u{1F642}', 50]], silent: true });
    OS.after(4, () => Comms.quack('pat', [['☕', 'hump day', '\u{1F42A}']], { to: '#general' }));
  }

  // ---------- Day 4 (Thursday): the request changes when you save it, Lee is out of office (and Quacking), the Meeting About the Meeting ----------
  const MEETINGS4 = [
    // You doze off unless you keep blinking (js/sleepy.js). Everyone Quacks you the whole time.
    { id: 'd4m1', title: 'Meeting About the Meeting', start: h(14, 0), len: 40, cast: ['boss', 'dana', 'morgan', 'pat'], sleepy: true },
    // Stapley's introduction (Josh, Nov 8: "he appears out of nowhere"). Dale hosts; Stapley pops onto the call and
    // waves; that's when you've met him (Game.stats.stapleyMet; IT's email is the fallback). Before his first pop.
    { id: 'd4m0', title: 'IT: meet Stapley (5 min)', from: 'it', start: h(9, 25), len: 16, cast: ['dale', 'pat', 'dana', 'morgan'], cams: ['dale', 'pat'],
      talkers: [], callouts: false, guest: 'stapley', script: [
        { at: 1200, who: 'dale', body: [['quick one', 40], ['meet our new', 'productivity assistant', '\u{1F642}']] },
        { at: 5200, guest: true, who: 'stapley', body: [['\u{1F44B}\u{1F44B}', 40]], ms: 5000, fn: () => { if (!Game.stats.stapleyMet) Game.stat('stapleyMet'); } },
        { at: 7600, who: 'pat', body: [['is that', 'a stapler?', '\u{1F633}']] },
        { at: 11000, who: 'dale', body: [['his name is', 'Stapley', 40], ['he helps', 'automatically', 40], ['cannot be', 'uninstalled', '\u{1F642}']], ms: 5000 },
        { at: 15500, guest: true, who: 'stapley', body: [['\u{1F44B}', 40]], ms: 3000 },
        { at: 17000, who: 'dana', body: [['\u{1F37F}']] }] }
  ];
  // "Identity theft is not a joke" (Josh, Nov 6; a nod to The Office, our own version): Pat changes their Quack name
  // and picture to yours and posts in #general as you. Lee (out of office, still on Quack) loses it. Then it's on you:
  // play along, say it wasn't you, report it to IT, or ask what's going on.
  Game.people.fakeyou = { id: 'fakeyou', name: 'You', title: '', color: '#888', voice: 'pat' };
  function patYou() {
    Game.stat('patYou');
    Comms.quack('fakeyou', [['hi everyone', '\u{1F44B}'], ['I love', 'spreadsheets', 'more than', 'my family', '\u{1F970}']], { to: '#general' });
    setTimeout(() => Comms.quack('fakeyou', [['also', 'I took', "Lee's yogurt"]], { to: '#general' }), 5000);
    setTimeout(() => Comms.quack('lee', [['#!'], ['IDENTITY THEFT', 'IS NOT A JOKE', 'PAT', '\u{1F624}'], [60, 'I know', "it's you", 40]], { to: '#general', needsReply: true }), 11000);
    setTimeout(() => Work.ask('patYou', '#general'), 11500);
    // Ignored it (or muted #general and never saw it)? Pat keeps going, and it reaches you anyway, where you can't
    // miss it: the Boss Quacks you directly and HR emails. You never got to say it wasn't you (Josh, Nov 7).
    OS.after(25, () => {
      if (Game.over || !Work.asking('patYou', '#general')) return;
      Work.unask('#general');
      Game.stat('patYouIgnored');
      Comms.quack('fakeyou', [['also', 'I microwave', 'fish', 'on purpose', '\u{1F41F}']], { to: '#general' });
      OS.after(4, () => { if (Game.over) return; Comms.quack('boss', [['saw your', 'posts', 'in #general', '\u{1F62C}'], [60, 'the fish thing?', '\u{1F41F}']], { needsReply: true, onShown: () => Game.adjust('synergy', -4, 'your #general posts') }); });
      OS.after(9, () => { if (Game.over) return; Comms.email({ from: 'hr', subj: 'Regarding your message in #general', body: [['regarding', 'your post', 'in #general', 40], [70, "Lee's yogurt", 'is now', 'under review', '\u{1F95B}'], ['please', 'see HR', 40]] }); });
      OS.after(14, () => { if (!Game.over) Comms.quack('pat', [['ok', 'changed it back', '\u{1F607}'], [60, 'you never', 'said anything', 'lol', 40]], { to: '#general' }); });
    });
  }
  const gen = (who, body, ms = 2500) => setTimeout(() => { if (!Game.over) Comms.quack(who, body, { to: '#general' }); }, ms);
  const caught = (at = 3000) => { gen('fakeyou', [['how did', 'you know', '\u{1F633}']], at); gen('pat', [['ok ok', 'changed it back', '\u{1F607}']], at + 5000); };
  Work.defineJudgment('patYou', {
    // Yes = "yep, that was me": you play along.
    yes: () => { Game.stat('playedAlong'); Game.adjust('synergy', 2, 'team player?'); gen('lee', [['NOT YOU TOO', '#!', '\u{1F624}']]); gen('fakeyou', [['\u{1F602}\u{1F602}', 'legend']], 7000); gen('pat', [['ok', 'changed it back', '\u{1F607}']], 14000); },
    // No = "that wasn't me".
    no: () => { Game.stat('notMe'); gen('fakeyou', [["no I'm", 'the real one', '\u{1F642}']]); gen('lee', [['PAT.', '#!']], 6500); caught(10500); },
    // On it = you report it to IT.
    onit: () => { Game.stat('reportedPat'); setTimeout(() => { if (!Game.over) Comms.quack('dale', [['impersonation', 'reported', '\u{1F6A9}'], ['...Pat again?', '\u{1F644}']]); }, 3000); caught(7000); },
    // What? = the fake you answers you.
    what: () => { gen('fakeyou', [['what?', '\u{1F642}']]); setTimeout(() => { if (Game.over) return; Comms.quack('lee', [['tell them', "it's not you", '\u{1F624}']], { to: '#general', needsReply: true }); Work.ask('patYou', '#general'); }, 6000); }
  });
  const BEATS4 = [
    [h(9, 3), 'calStapley', () => addMeeting(MEETINGS4[1])],
    [h(9, 6), 'cal', () => addMeeting(MEETINGS4[0])],
    // Friday's all-hands, hinted (Josh, Nov 8): suits in the lobby (Lee is out of office, and still on Quack), then a
    // block from the Boss's calendar lands on yours by mistake.
    // Pat: no 👔, it's unreadable on screen (Josh, Nov 11: "looks like curtains").
    [h(10, 40), 'suits', () => { Comms.quack('lee', [['who are', 'the suits', 'in the lobby??', '\u{1F440}']], { to: '#general' }); setTimeout(() => { if (!Game.over) Comms.quack('pat', [['auditors??', '\u{1F62C}']], { to: '#general' }); }, 3500); }],
    [h(13, 5), 'diligence', () => {
      CalendarApp.add({ day: 4, start: h(10), end: h(12), title: 'Due diligence (DO NOT FORWARD)', kind: 'meeting', noDecline: true });
      OS.after(4, () => { if (!Game.over) Comms.quack('boss', [['wrong calendar', '\u{1F910}'], [60, 'ignore', 'that one', 40]], { needsReply: true }); });
    }],
    [h(11, 20), 'patyou', () => patYou()],
    [h(9, 10), 'printerok', () => Comms.email({ from: 'fac', subj: 'Printer fixed ✅', body: [['the printer', 'is fixed', '✅', 50], [70, 'please print', 'responsibly', 40]] })],
    [h(9, 14), 'cake', () => Comms.quack('hr', [['\u{1F370}', 'crumbs', 'in kitchen', '\u{1F389}']], { to: '#general' })],
    [h(9, 45), 'printernvm', () => Comms.email({ from: 'fac', subj: 'RE: Printer fixed ✅', body: [['nvm', 50], [70, 'Gary', 40]] })],
    [h(12, 10), 'tacos', () => Comms.burst('pat', ['\u{1F32E}', 'taco', 'thursday?'], 600, { to: '#general' })],
    [h(13, 30), 'agenda', () => Comms.email({ from: 'boss', subj: 'Agenda: Meeting About the Meeting', body: [['agenda:', 40], ['1.', 'discuss', 'the meeting', 40], ['2.', 'schedule', 'a follow-up', 40], ['3.', 'AOB', 30]] })],
    statusFrom('boss'),
    [h(17, 0), 'end', () => endOfDay()]
  ];
  const QUEUE4 = [
    { id: 'h4', earliest: h(9, 45), latest: h(10, 15) },            // "which region is our best?": the highlight's first use, after Stapley's meeting (Josh, Nov 9)
    { id: 't9', earliest: h(10, 35), latest: h(11, 10) },
    { id: 'c4', earliest: h(11, 40), latest: h(13, 20) },
    { id: 'c3c', earliest: h(15, 0), latest: h(15, 30) }            // "finish my last slide for tomorrow" (Slidewinder via IT): moved from Day 3 (Josh, Nov 9)
  ];
  // Day 4's favor is inside Dana's expense sheet (Josh, Nov 9): the rows marked TEST are real money (a spa day, a
  // "team offsite", 40 tacos). The sheet is clean with or without them and there are no points either way. Sent back
  // without them: Dana owes you (w1Helped_dana: she defends you Friday, and her review slide has no spa on it). Sent
  // back with them: "the board is going to see the spa".
  Game.on('ticket', t => {
    if (!t || t.id !== 'c4' || t.state !== 'done') return;
    once('c4pay', () => {
      const f = t.sentFile && Files.byId(t.sentFile);
      const left = !f || (f.saved || []).some(row => row[0] && row[0].flag === 'opt');
      if (!left) Game.stat('w1Helped_dana');
      OS.after(7, () => {
        if (Game.over) return;
        if (left) Comms.email({ from: 'dana', subj: 'RE: expenses - clean before the board sees', body: [['the TEST rows', 'are still there', '\u{1F62C}'], [70, 'the board', 'is going to see', 'the spa', 40], ['ok', 'fine', '\u{1F610}']] });
        else Comms.quack('dana', [['the TEST rows', 'are gone', '\u{1F92B}'], ['I owe you', 'one', '\u{1F64F}']]);
      });
    });
  });
  // The highlight delivered: he's thrilled it's for his slide.
  Game.on('ticket', t => {
    if (t && t.id === 'h4' && t.state === 'done') once('h4pay', () => OS.after(6, () => { if (!Game.over) Comms.quack('boss', [['\u{1F3C6}', 'going on', 'my slide'], [50, 'for Friday', '\u{1F4AA}']]); }));
  });
  // Changed requirements: you build Lee's chart, you SEND it... and that's when it changes (Josh, Nov 8). Work.deliver
  // asks this first; true = not judged. Her answer lands in the same email, under your sent message and its file.
  function specChange(to, channel, files, reSubj) {
    if (Game.day !== 4 || fired.has('t9change') || to !== 'lee') return false;
    const t = Work.get('t9');
    if (!t || t.state !== 'open' || !files.some(f => f.kind === 'dash' && f.ticketId === 't9')) return false;
    fired.add('t9change');
    Work.updateSpec('t9');
    const body = [['actually', 50], ['can it be', 'by status?', 40], [70, 'same chart', 'otherwise', 40], ['sorry!!', '\u{1F64F}']];
    setTimeout(() => {
      if (Game.over) return;
      if (channel === 'quack') Comms.quack('lee', body, { needsReply: true });
      else Comms.email({ from: 'lee', subj: reSubj || 'RE: line chart pls', body });
    }, 2500);
    return true;
  }
  // Lee is out of office today. Every email gets an auto-reply. Lee is also right there on Quack.
  function ooo(subj) {
    if (Game.day !== 4) return;
    OS.after(1, () => Comms.email({ from: 'lee', subj: 'Automatic reply: ' + (subj || '').replace(/^(RE: )+/, ''), closing: true,
      body: [['Out of office', 50], [70, 'back Monday', 40], ['for urgent matters', 'contact', 'Lee', '\u{1F610}']] }));
    once('oooQuack', () => OS.after(3, () => Comms.quack('lee', [['did you', 'email me?', 50], ["I'm", 'right here', '\u{1F440}']])));
  }
  function start4() {
    OS.after(3, () => Comms.quack('boss', [['big', 'meeting', 'today', '\u{1F4C5}'], [50, "don't be late", 40]]));
  }

  // ---------- Day 5 (Friday): Remote Fridays paused, the VP wants it to pop, the dataset is dead (then not), the fridge meeting, the blame email ----------
  const MEETINGS5 = [
    // Only HR and Lee talk. It's about the yogurt.
    { id: 'd5m1', title: 'Fridge Integrity Task Force (kickoff)', start: h(11, 30), len: 30, cast: ['hr', 'lee', 'fac', 'pat'], crowd: 5, talkers: ['hr', 'lee'], cams: ['hr', 'lee'], callouts: false },
    // Week 1's payoff (Josh, Nov 9): leadership's Q3 Strategic Review, 3:30. Quick turns, one slide each, built from what
    // you did this week and who you helped (meeting.js reviewDeck; `dyn` lines: meeting.js DYN). Then a tile nobody
    // knows joins: Kevin, MegaSynergy Holdings. He takes over the screen with his own deck. Pat asks about the cake.
    { id: 'd5m2', title: ALLHANDS, from: 'hr', start: REVIEW_AT, len: 50, cast: ['boss', 'morgan', 'lee', 'sam', 'dana', 'victor', 'hr', 'pat'], crowd: 26,
      cams: ['boss', 'morgan', 'sam', 'dana', 'victor', 'kevin'], guest: 'kevin',
      talkers: [], callouts: false, deck: 'review', presenter: 'boss', noDecline: true, script: [
        { at: 1500, who: 'boss', body: [['welcome', 'leadership', '\u{1F3A9}']], syl: 5 },
        { at: 5500, slide: 1, presenter: 'boss', who: 'boss', body: [['we are', 'essential', '\u{1F4AA}'], ['chart by:', 'Yuo', '\u{1F44F}']], ms: 5000, mood: 1 },
        { at: 11500, slide: 2, presenter: 'morgan', who: 'morgan', dyn: 'morgan', ms: 4200 },
        { at: 16500, slide: 3, presenter: 'lee', who: 'lee', body: [['3 of 14', 'done', '\u{1F629}']], ms: 4000, mood: -1 },
        { at: 21500, slide: 4, presenter: 'sam', who: 'sam', dyn: 'sam', ms: 4500 },
        { at: 27000, slide: 5, presenter: 'dana', who: 'dana', dyn: 'dana', ms: 4200 },
        { at: 32000, slide: 6, presenter: 'victor', who: 'victor', dyn: 'victor', ms: 4000 },
        { at: 36500, guest: true, note: '\u{1F464} Kevin (MegaSynergy Holdings) joined', who: 'kevin', body: [['hi', '\u{1F44B}']], ms: 2600 },
        { at: 39500, slide: 7, presenter: 'kevin', who: 'kevin', body: [["I'll take it", 'from here', '\u{1F642}']], ms: 3600, syl: 5 },
        { at: 42500, who: 'victor', body: [['\u{1F633}']], ms: 2600, syl: 1 },
        { at: 45500, slide: 8, who: 'kevin', body: [['we', 'bought you', '\u{1F389}']], ms: 4200, mood: 1 },
        { at: 50500, slide: 9, who: 'kevin', body: [['a helpful', 'visualization', '\u{1F642}']], ms: 5500, syl: 7 },
        { at: 57000, slide: 10, who: 'kevin', body: [['questions?', 40]], ms: 3000, syl: 2 },
        // Josh, Nov 17: Victor tells the room a reorganization is being heavily considered, in terms of jobs.
        { at: 60500, who: 'victor', body: [['a reorganization', 40], ['is being', 'heavily considered', 40], [50, 'in terms of', 'employment', '\u{1F610}']], ms: 5200, syl: 9 },
        { at: 66200, who: 'pat', body: [['do we', 'still get', 'the cake?', '\u{1F370}']], ms: 4500 },
        { at: 71200, who: 'kevin', body: [['Q1', '\u{1F642}']], ms: 4000, syl: 1 }] }
  ];
  // (Day 6 now: MegaSynergy's first decision. See BEATS6.)
  function deprecate() {
    const dash = Files.list.filter(f => f.kind === 'dash' && !/^\[DEPRECATED\]/.test(f.name));
    dash.forEach(f => { f.name = '[DEPRECATED] ' + f.name; });
    if (dash.length) { Game.stat('deprecated', dash.length); Game.emit('files'); }
  }
  const DEADLINE = 'Q3 board numbers - need by 11';
  // Friday's blame email, 10:50 (Josh, Nov 9: moved from 4:55). The payback for the week's favors: everyone you helped
  // replies to defend you; everyone else sends a face. (Pat's favor comes after it, so Pat is always a face.)
  const DEFENSE = [
    ['lee', () => Game.stats.w1Helped_lee, [['not', 'their fault', 40], ['they took', 'request 9', 'for me', '\u{1F64F}']], [['\u{1F62C}', 40]]],
    ['pat', () => false, null, [['\u{1F62C}', 40]]],
    ['sam', () => Game.stats.w1Helped_sam, [['they explained', 'the questions', 'to me!!', '\u{1F64F}'], [60, 'leave them', 'alone', 40]], [['\u{1F37F}', 40]]],
    ['dana', () => Game.stats.w1Helped_dana, [['there was', 'no file', '\u{1F644}'], [60, 'owner:', 'whoever', 'asked at 10:30', 40]], [['\u{1F37F}', 40]]],
    ['gary', () => Work.get('g1').state === 'done', [['no file', 'no numbers', '\u{1F480}'], ['they clean', 'a mean sheet', '\u{1FAE1}']], null]
  ];
  function blame() {
    Game.stat('blamed');
    Comms.email({ from: 'boss', subj: 'RE: ' + DEADLINE, thread: [
      { from: 'boss', body: [['team,', 40], ['unfortunately', 'the Q3 numbers', 'were not delivered', 40], [70, 'owner:', Game.title, 50], ['lessons learned', '\u{1F64F}']] },
      { from: 'boss', body: [[60, 'the board', 'wants', 'Q3 numbers', 40], ['by 11:00', 'today', '#!']] }] });
    let n = 0, at = 2200;
    DEFENSE.forEach(([who, did, yes, no]) => {
      const body = did() ? yes : no;
      if (!body) return;
      if (did()) n++;
      const quiet = at > 2200;
      setTimeout(() => { if (!Game.over) Comms.email({ from: who, subj: 'RE: RE: ' + DEADLINE, body, silent: quiet }); }, at);
      at += 1500;
    });
    if (n) Game.stat('defended', n);
    // Two or more people stood up for you: he backs off.
    if (n >= 2) OS.after(6, () => { if (!Game.over) Comms.email({ from: 'boss', subj: 'RE: RE: RE: ' + DEADLINE, body: [['ok ok', '\u{1F605}'], [60, 'owner:', 'TBD', 40], ['great', 'teamwork', 'everyone', 40]] }); });
  }
  const BEATS5 = [
    [h(9, 5), 'remote', () => Comms.email({ from: 'hr', subj: 'Remote Fridays: paused', body: [['Remote Fridays', 'are paused', 50], [70, 'until further notice', 40], ['see you', 'in the office!', '\u{1F60A}']] })],
    [h(9, 8), 'cal', () => addMeeting(MEETINGS5[0])],
    [h(9, 20), 'calAll', () => addMeeting(MEETINGS5[1])],
    [h(9, 12), 'cake', () => { Comms.quack('hr', [['\u{1F36A}', 'one cookie', 'in kitchen', '\u{1F389}']], { to: '#general' }); setTimeout(() => Comms.quack('dana', [['split', '38 ways?']], { to: '#general' }), 2500); }],
    // 10:30: an impossible ask with no file. 10:50: the blame email, to everyone (Josh, Nov 9: was 4:40 and 4:55).
    [h(10, 30), 'impossible', () => Comms.email({ from: 'boss', subj: DEADLINE, body: [[60, 'the board', 'wants', 'Q3 numbers', 40], ['by 11:00', 'today', '#!'], [80, 'thx', 40]] })],
    [h(10, 50), 'blame', blame],
    // 11:10: Pat's favor (the job-hunt sheet, p5). Off the books, like Lee's on Tuesday.
    [h(11, 10), 'patFavor5', () => Work.release('p5')],
    [h(15, 15), 'allNudge', () => Comms.quack('boss', [['the review', 'at 3:30', '\u{1F440}'], [50, "don't be late", 40]])],
    // After the review: the Boss calls and adds you to the secret channel (panicStart, below).
    [REVIEW_AT + 52, 'panicCall', () => Onboard.afterReview(panicStart)],
    [h(17, 0), 'end', () => endOfDay()]
  ];
  const QUEUE5 = [
    { id: 't7', earliest: h(9, 30), latest: h(10, 10) },
    // 1:00 "final numbers": the week's real data work before the show (clean, chart, highlight) and Grid tabs' first use (Nov 17).
    { id: 'fn5', earliest: h(13, 0), latest: h(13, 20) }
  ];
  Game.on('ticket', t => {
    if (!t || t.state !== 'done') return;
    // Pat's job-hunt sheet came back clean: Pat remembers (the Week 4 audit; the blame email is already out).
    if (t.id === 'p5') once('p5pay', () => OS.after(3, () => {
      Game.stat('w1Helped_pat');
      if (!Game.over) Comms.quack('pat', [['ty', '\u{1F64F}'], ['u never', 'saw', 'that file', '\u{1F440}']]);
    }));
    if (t.id === 'fn5') once('fn5pay', () => OS.after(5, () => { if (!Game.over) Comms.quack('boss', [['\u{1F64C}', 'see you', 'at 3:30']]); }));
  });

  // ---------- Friday after the review: #printer-issues, soon #PANIC (Josh, Nov 9) ----------
  // The Boss's call adds you to a secret Quack channel under a dull cover name and opens it for you. Everyone but Pat
  // is in it. It only plays while the channel is on screen in front of you (Quack on top, that channel open): look
  // away and it waits, glowing, with an unread count. The clock can't reach 5:00 until it has all played (it crawls
  // from 4:50 and holds at 4:59). Then the screen fades out under scared emojis and fire, and it's 5:00.
  const PANIC = '#printer-issues';
  const pq = (who, body) => () => Comms.quack(who, body, { to: PANIC });
  const PANIC_STEPS = [                               // [real ms to wait (watching) before it, fn]
    [600, pq('boss', [['ok', 'so', 40], ['this channel', 'is for', 'printer issues', '\u{1F5A8}️']])],
    [3600, pq('dana', [['printer issues.', 'sure.', '\u{1F644}']])],
    [3400, pq('sam', [['what', 'just happened??', '\u{1F635}']])],
    [3000, pq('gary', [['\u{1F525}']])],
    [2600, pq('morgan', [['I was supposed to', 'present', 'more', '\u{1F624}']])],
    [3000, pq('gary', [['\u{1F525}\u{1F525}']])],
    [2800, pq('lee', [['what does this mean', 'for our jobs?', '\u{1F628}']])],
    [3200, pq('gary', [['\u{1F525}\u{1F525}\u{1F525}']])],
    [2400, () => { const c = Comms.convo(PANIC); c.name = '#PANIC'; c.msgs.push({ sys: '<b>Lee</b> renamed the channel to <b>#PANIC</b>', from: 'lee', closing: true, time: OS.fmt(OS.minutes) }); Sound.pop(); Game.emit('quack', c); }],
    [3000, pq('sam', [['what does this mean', 'for next week?', '\u{1F62C}']])],
    [3400, pq('dana', [['@Boss', '??']])],
    [3600, pq('boss', [['I uh']])],
    [4200, pq('boss', [["..don't", 'actually', 'know.']])],
    [5000, () => { const c = Comms.convo(PANIC); c.typingAll = true; Game.emit('quack', c); }],      // a pause. Everyone typing.
    [3200, () => { const c = Comms.convo(PANIC); c.typingAll = false; pq('lee', [['\u{1F631}']])(); }],
    [1500, pq('gary', [['\u{1F525}']])],
    [1300, pq('sam', [['\u{1F628}\u{1F628}']])],
    [1200, () => fadeOut()],
    [1100, pq('dana', [['\u{1F62C}']])],
    [1000, pq('gary', [['\u{1F525}\u{1F525}\u{1F525}\u{1F525}']])],
    [1000, pq('morgan', [['\u{1F631}\u{1F631}']])],
    [1000, pq('lee', [['\u{1F525}']])],
    [1000, pq('sam', [['\u{1F630}']])],
    [1000, pq('gary', [['\u{1F525}\u{1F525}\u{1F525}\u{1F525}\u{1F525}\u{1F525}']])],
    [2600, () => panicDone()]
  ];
  let panicTimer = null;
  const CRAWL = 8;                                    // seconds per game minute from 4:50 while the channel hasn't finished
  const panicAt = () => PANIC_STEPS.findIndex((_, i) => !fired.has('panic' + i));
  const panicOn = () => Game.day === 5 && fired.has('panicStart') && !fired.has('panicDone');
  const panicWatching = () => OS.isFocused('quack') && QuackApp.current === PANIC && !Game.paused;
  function fadeOut() {
    if (document.getElementById('w1fade')) return;
    const f = document.createElement('div'); f.id = 'w1fade';
    OS.stage.appendChild(f);
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('on')));
  }
  function panicDone() {
    fired.add('panicDone');
    clearInterval(panicTimer); panicTimer = null;
    const c = Comms.convo(PANIC); c.glow = false;
    fired.add('tenLeft');                                 // no "10 min left" toast over the fade
    if (OS.speed === CRAWL) OS.setSpeed(OS.NORMAL_SPEED);
    OS.setMinutes(Math.max(OS.minutes, h(16, 59)));       // then it's 5:00: the weekly report and the pay stub
    OS.startClock();
  }
  // Starts it (the Boss's call just ended, or was never answered), or picks it back up after a reload.
  function panicStart() {
    if (Game.over || Game.day !== 5 || fired.has('panicDone')) return;
    fired.add('panicStart');
    const c = Comms.convo(PANIC);
    if (!c.msgs.length) c.msgs.push({ sys: '<b>Boss</b> added you to <b>#printer-issues</b>', from: 'boss', closing: true, time: OS.fmt(OS.minutes) });
    Game.stat('panicChannel');
    QuackApp.open(PANIC);                                // right there in front of you: nothing to find
    let waited = 0, last = Date.now();
    clearInterval(panicTimer);
    panicTimer = setInterval(() => {
      const now = Date.now(), dt = now - last; last = now;
      if (Game.over || !panicOn()) { clearInterval(panicTimer); panicTimer = null; return; }
      const i = panicAt();
      if (i < 0) return panicDone();
      const watching = panicWatching();
      if (!watching && document.getElementById('dev-auto')) QuackApp.open(PANIC);     // F3 autoplay looks at it too
      // Looking away: it waits for you, with an unread count and a glow on the channel.
      if (c.glow !== !watching) { c.glow = !watching; if (!watching && !c.unread) { c.unread = 1; Comms.drawTray(true); OS.flashTab('quack'); } Game.emit('quack', c); }
      if (!watching) return;
      waited += dt;
      if (waited < PANIC_STEPS[i][0]) return;
      waited = 0;
      fired.add('panic' + i);
      PANIC_STEPS[i][1]();
    }, 250);
  }
  // The clock near 5:00 while it hasn't all played: a crawl from 4:50, a full stop at 4:59.
  OS.onMinute(m => {
    if (!panicOn()) return;
    if (m >= h(16, 59)) OS.stopClock();
    else if (m >= h(16, 50) && OS.speed === OS.NORMAL_SPEED) OS.setSpeed(CRAWL);
  });
  // You say something in a channel that isn't #general (Work.quick and Quack's Send ask). The room answers.
  let chanSaid = 0;
  function chanReply(cid, reply) {
    if (Game.over || cid !== PANIC) return;
    const A = [['lee', [['\u{1F62D}']]], ['sam', [['same', '\u{1F630}']]], ['gary', [['\u{1F525}']]], ['dana', [["don't", 'tell Pat', '\u{1F910}']]]];
    const [who, body] = reply === 'what' ? ['dana', [['we', 'got bought', '\u{1F644}']]] : A[chanSaid++ % A.length];
    setTimeout(() => { if (!Game.over) Comms.quack(who, body, { to: PANIC }); }, 1800);
  }
  function start5() {
    OS.after(3, () => Comms.quack('boss', [['happy', 'Friday!', '\u{1F389}'], [50, 'big day', '\u{1F4C5}']]));
  }
  // The Snip tool shows up on Day 2, when the Boss teaches it on his morning call (Josh, Nov 11; js/onboard.js).
  function tools() {
    const on = Game.features.snip || Game.day >= 3 || Game.stats.snipAsked;   // Day 2: from the Boss's afternoon ask
    const b = document.getElementById('snip-btn');
    if (b) b.style.display = on ? '' : 'none';
    // Dogpile, the job board (js/apps/board.js; Josh, Dec 20): on the desktop from Day 1.
    OS.showIcon('board');
    if (Game.day >= 4 || Game.stats.sharepitOpened || Game.stats.daleDay) { OS.showIcon('sharepit'); SharePitApp.badge(); }   // SharePit: once you've opened the Boss's Day 3 link, or unlocked Dale's folder
    if (Game.day >= 8) OS.showIcon('warehouse');          // PreQueL (the database) shows up in Week 2
  }
  // (Until Nov 11, Day 1: a minute after you sent the Boss his first chart he asked for a snip of it on Quack.)
  // Josh, Nov 11: that ask moved to Day 2, where the Boss teaches Snip on his morning call (Onboard.day2 sets
  // snipAsked); Day 1 got the Grid lesson instead. His thanks for the snip you send is still below.
  Game.on('youSaid', e => {
    if (!e || e.to !== 'boss' || !Game.stats.snipAsked || Game.stats.snipSentBoss) return;
    const snip = (e.attachments || []).map(Files.byId).find(f => f && f.kind === 'png' && f.snip && f.snip.source !== 'incoming');   // your snip, not his picture sent back
    if (!snip) return;
    // The lesson's snip is answered here, never graded against his open tasks (Josh, Nov 13: the right snip lost
    // Impact and Synergy as "the wrong file" for his Day 2 staff list). Work.deliver skips `lesson` snips.
    snip.snip.lesson = true;
    // It has to be a whole chart (Josh, Nov 12; since Nov 15 his afternoon Quack ask, no longer a call): anything else,
    // he asks again.
    if (!Onboard.goodSnip(snip)) {
      setTimeout(() => { if (!Game.over) Comms.quack('boss', snip.snip.source === 'chart' || snip.snip.chartPart ? [['no', '\u{1F645}', 'get the', 'WHOLE chart', '\u{1F5BC}\u{FE0F}', 40]] : [['not that', '\u{1F914}'], ['the chart', '\u{1F4CA}', 40]]); }, 1500);
      return;
    }
    Game.stat('snipSentBoss');
    const b = document.getElementById('snip-btn'); if (b) b.classList.remove('pulse-me');
    setTimeout(() => { if (!Game.over) Comms.quack('boss', snip.snip.source === 'chart' ? [['perfect', '\u{1F44D}'], [50, 'thx', 30]] : [['\u{1F44D}', 40], ['next time', 'just the chart', 40]], { closing: true }); Game.adjust('synergy', 2, 'snip!'); }, 2500);
  });

  // ---------- Random filler (Week 2 on): 2 small gags a day from a pool, never the same one twice in a week ----------
  const anyone = ['pat', 'dana', 'lee', 'morgan'];
  const DRAWS = {
    quickq: r => { const who = anyone[Math.floor(r * 4)]; Comms.quack(who, [['quick question']]); Comms.typing(who, true); OS.after(4, () => Comms.quack(who, [['nvm', 40]])); },
    headcount: () => {
      Comms.email({ from: 'boss', subj: 'RE: headcount planning (Q4)', body: [['headcount', 'planning', 40], [70, 'Q4', 50], ['layoffs', '?', 40], [60, 'discuss', 'offline', 50]] });
      OS.after(2, () => Comms.email({ from: 'boss', subj: 'Recall: RE: headcount planning (Q4)', body: [['Boss', 'would like to recall', 'the message', 40]] }));
    },
    card: () => {
      Comms.email({ from: 'hr', subj: "Sign Gary's birthday card \u{1F382}", body: [["card for Gary", 'pls sign', 40], ['in the kitchen', '\u{1F58A}️']] });
      OS.after(30, () => Comms.email({ from: 'hr', subj: "RE: Sign Gary's birthday card \u{1F382}", body: [['update:', 40], ["it isn't", "Gary's birthday", 40], ['the card is now', 'a farewell card', '\u{1F44B}']] }));
    },
    thermostat: () => { Comms.email({ from: 'fac', subj: 'Thermostat set to 64°F', body: [['thermostat', 'set to', '64°F', 40], [70, 'for productivity', 40]] }); OS.after(2, () => Comms.quack('pat', [['\u{1F976}']], { to: '#general' })); },
    restart: () => { if (!Updates.state.due || Updates.state.done) Updates.schedule(30); },
    survey: () => {
      Comms.email({ from: 'hr', subj: 'Anonymous engagement survey', body: [['100%', 'anonymous', 40], ['how happy', 'are you?', '1-10', 50]] });
      OS.after(25, () => Comms.quack('boss', [['saw your', 'survey answer', '\u{1F440}']]));
    },
    parking: () => Comms.email({ from: 'fac', subj: 'Parking lot closed Mon-Fri', body: [['parking lot', 'closed', 40], ['please park', 'elsewhere', 50]] }),
    printer: () => Comms.email({ from: 'fac', subj: 'FYI: Printer jam', body: [['printer', 'jammed', 'again', 40], [70, 'Gary?', 40]] }),
    lunch: () => Comms.quack('lee', [['my lunch', 'is missing', 'AGAIN', '\u{1F621}']], { to: '#general' }),
    coffee: () => { Comms.email({ from: 'fac', subj: 'Coffee machine out of order', body: [['coffee machine', 'is broken', '☕❌'], [70, 'fix ETA:', 'Q3', 40]] }); OS.after(1, () => Comms.quack('morgan', [['\u{1F62D}']], { to: '#general' })); },
    // More small gags (Josh, Nov 6: minor beats between the main ones). Read-only: nothing to answer.
    moved: () => {
      Comms.email({ from: 'morgan', subj: 'Moved: Sync (30 min)', body: [['moved', 'to 3:00', 40], [70, 'conflict', 40]] });
      OS.after(12, () => Comms.email({ from: 'morgan', subj: 'Moved: Sync (30 min)', body: [['moved', 'back', 'to 2:00', 40], [70, 'other conflict', 40]] }));
    },
    pto: () => {
      Comms.quack('dana', [['OOO tomorrow', '\u{1F334}']], { to: '#general' });
      OS.after(15, () => Comms.quack('dana', [['nvm', 'PTO cancelled', 40], ['busy season', '\u{1F642}']], { to: '#general' }));
    },
    microwave: () => {
      Comms.email({ from: 'fac', subj: 'Microwave sign-up sheet', body: [['microwave', 'sign-up sheet', 'in kitchen', 40], [70, '2 min slots', 40]] });
      OS.after(25, () => Comms.email({ from: 'fac', subj: 'RE: Microwave sign-up sheet', body: [['new:', 'a sign-up sheet', 'for the', 'sign-up sheet', 40]] }));
    },
    hey: () => {
      Comms.quack('sam', [['hey']]);
      OS.after(20, () => {
        Comms.quack('sam', [[Game.day % 5 === 0 ? 'happy Monday!' : 'happy Friday!', '\u{1F389}']]);   // always the wrong day
        OS.after(1, () => Comms.quack('sam', [['wait…', 'what day is it', '\u{1F633}']]));        // the punchline (Josh, Nov 17)
      });
    },
    drill: () => {
      Comms.email({ from: 'fac', subj: 'Fire drill at 2:00 PM', body: [['fire drill', '2:00 PM', 40], [70, 'please', 'evacuate', 40]] });
      OS.after(18, () => Comms.email({ from: 'fac', subj: 'RE: Fire drill at 2:00 PM', body: [['postponed', 40], ['too many', 'meetings', '\u{1F4C5}']] }));
    },
    badge: () => {
      Comms.email({ from: 'it', subj: 'Badge photo updated', body: [['your new', 'badge photo', '\u{1F4F8}', 40], [70, 'eyes:', 'closed', '\u{1F611}']] });
    },
    mug: () => {
      Comms.quack('lee', [['who took', 'my mug', '\u{1F620}']], { to: '#general' });
      OS.after(6, () => Comms.quack('lee', [['it was', 'in my hand', '\u{1F633}']], { to: '#general' }));
    },
    steps: () => {
      Comms.email({ from: 'hr', subj: 'Wellness step challenge!', body: [['step challenge', '\u{1F45F}', 40], [70, 'mandatory', 'fun', 40]] });
      OS.after(30, () => Comms.email({ from: 'hr', subj: 'RE: Wellness step challenge!', body: [['update:', 40], ['walking to meetings', "doesn't count", 40]] }));
    },
    newhire: () => {
      Comms.quack('hr', [['please welcome', 'our new hire!', '\u{1F44B}']], { to: '#general' });
      OS.after(10, () => Comms.quack('hr', [['correction:', 'they start', 'next month', 40]], { to: '#general' }));
    },
    bandwidth: () => {
      Comms.quack('boss', [['do you have', 'bandwidth?']]);
      setTimeout(() => { if (!Game.over) Comms.quack('boss', [['great', 'thx', '\u{1F44D}']]); }, 2500);
    },
    kudos: () => Comms.quack('morgan', [['shoutout', 'to the team', 'for the sprintboard', '\u{1F389}'], [60, '(not you)', 40]], { to: '#general' })
  };
  // Already a main thread in Week 1 (restart Wed, printer Tue/Thu, the fridge saga): those draws wait for Week 2.
  const WEEK1_SKIP = ['restart', 'printer', 'lunch'];
  // Deterministic per day, so a reload draws the same ones.
  const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  function drawsFor(day) {
    if (day < 2) return [];                                      // Day 1 (the demo) is full already
    const week = Math.ceil(day / 5), idx = (day - 1) % 5, r = seeded(week * 7919);
    // Day 7 uses headcount on purpose. Gary's birthday-card-turned-farewell-card is Week 3 only (Josh, Nov 18: he's
    // around until Day 15, so the gag shouldn't say he's leaving earlier), on Days 11-14: Day 15 has his real farewell card.
    const keys = Object.keys(DRAWS).filter(k => (week > 1 || !WEEK1_SKIP.includes(k)) && !(week === 2 && k === 'headcount') && (k !== 'card' || week === 3)).sort(() => r() - 0.5);
    const ci = keys.indexOf('card');
    if (ci >= 8) { keys.splice(ci, 1); keys.unshift('card'); }   // slots 8-9 are Day 15's: move it to Day 11's

    const rt = seeded(day * 104729);
    return keys.slice(idx * 2, idx * 2 + 2).map((k, i) => [h(10, 0) + Math.floor(rt() * 150) + i * 160, 'draw_' + k, () => DRAWS[k](rt())]);
  }

  // ---------- The Boss's "hi" (Josh, Nov 9; replaces Kevin, the coworker who only ever said "hi") ----------
  // The Boss Quacks "hi", starts typing (you expect a request)... and then nothing. Every third day from Day 2, at a
  // seeded time. Other times his "hi" is real: about one Boss task in three (from Day 2, after 9:30) is announced
  // the same way, "hi" + typing, and then the task arrives (bossHiFirst, used by pace()). You can't tell which it is.
  // Kevin is now the MegaSynergy Holdings exec's name (WEEK1-PLAN.md); the old Kevin is gone from the game.
  function bossHi(then) {
    if (Game.over) return;
    Comms.quack('boss', [['hi']]);
    Game.stat('bossHi');
    OS.after(2, () => { if (!Game.over) Comms.typing('boss', true); });
    OS.after(then ? 5 : 8, () => { if (Game.over) return; Comms.typing('boss', false); if (then) then(); });
  }
  function bossHiFor(day) {
    if (day < 2 || (day - 2) % 3) return [];
    const r = seeded(day * 7907), at = h(9, 40) + Math.floor(r() * 300);       // 9:40 to 2:40
    return [[at, 'bossHi', () => bossHi()]];
  }
  const hiPending = new Set();                                 // tasks waiting behind a "hi" (not saved: a reload just releases them)
  function bossHiFirst(q, m) {
    if (Game.day < 2 || m < h(9, 30) || hiPending.has(q.id)) return false;
    const t = Work.tickets.find(x => x.id === q.id);
    if (!t || t.owner !== 'boss') return false;
    let n = Game.day * 31; for (const ch of q.id) n = n * 33 + ch.charCodeAt(0);
    const r = seeded(n % 2147483647 || 1); r(); r(); r();     // the first draws of nearby seeds are nearly the same
    return r() < 0.34;
  }

  // ---------- Pat's "Happy Friday Eve!" (Josh, Nov 7): every Thursday, 9:00 to 9:30, in #general ----------
  const FRIDAY_EVE = [
    [['happy', 'Friday Eve!', '\u{1F389}']],
    [['hey guys', 'happy Friday eve!', '\u{1F44B}']],
    [['congrats all', "it's Friday eve!", '\u{1F973}']],
    [['Friday Eve', 'vibes', '\u{1F60E}'], ['who', 'else', 'feels it', 40]],
    [['TGIFE', '\u{1F64C}'], [60, '(thank god', "it's Friday eve)", 40]],
    [['almost Friday!!', '\u{1F38A}'], ['happy', 'Friday eve', 'everyone']]
  ];
  // Nobody answers him in #general (you didn't either)? He DMs you, never with the words he posted.
  const FRIDAY_EVE_DM = [
    [['psst', 40], ["it's", 'Friday eve', '\u{1F440}']],
    [['did u see', 'my post', 40], ['FRIDAY EVE', '\u{1F389}\u{1F389}']],
    [['hey!', 40], ['happy', 'Friday eve!!', '\u{1F389}']],
    [['nobody said', 'anything', '\u{1F622}'], ['happy', 'Friday eve', 'tho', 40]],
    [['one more', 'sleep', 'til Friday', '\u{1F634}']],
    [['Friday eve', 'check-in', '✅'], ['how r u', 'feeling', 40]]
  ];
  let eveAt = null, eveAnswered = false;
  Game.on('youSaid', e => { if (e && e.to === '#general' && eveAt !== null && OS.minutes >= eveAt) eveAnswered = true; });
  function fridayEveFor(day) {
    if (day % 5 !== 4) return [];
    const r = seeded(day * 6151), week = Math.ceil(day / 5);
    const pick = FRIDAY_EVE[(week * 2 + Math.floor(r() * 2)) % FRIDAY_EVE.length];    // a different one each week
    const dm = FRIDAY_EVE_DM[(week * 2 + Math.floor(r() * 2)) % FRIDAY_EVE_DM.length];
    const at = h(9, 1) + Math.floor(r() * 29);
    return [
      [at, 'fridayEve', () => { eveAt = at; Comms.quack('pat', pick, { to: '#general' }); Game.stat('fridayEve'); }],
      [at + 25, 'fridayEveDm', () => { if (!eveAnswered && fired.has('fridayEve')) Comms.quack('pat', dm); }]
    ];
  }
  // Your first #general reply after his post (within 2 hours): Pat answers it, not HR's cake bot (Work.quick asks).
  let eveReplied = false;
  function fridayEveReply() {
    if (eveAt === null || !eveAnswered || eveReplied || OS.minutes - eveAt > 120) return false;
    eveReplied = true;
    return true;
  }

  // ---------- Day 6 (Week 2, Monday): your password "expired", the $3 hunt, a 16-slice pie, the Week 1 retro ----------
  const MEETINGS6 = [
    { id: 'd6m1', title: 'Week 1 Retro: What Went Well', start: h(10, 30), len: 30, cast: ['boss', 'pat', 'dana', 'lee'], cams: ['boss'] }
  ];
  const BEATS6 = [
    [h(9, 4), 'cal', () => addMeeting(MEETINGS6[0])],
    [h(9, 6), 'policy', () => Comms.email({ from: 'it', subj: 'Password policy update', body: [['effective', 'today', 40], ['vegetables', 'are no longer', 'secure', '\u{1F966}❌'], [70, 'fruit', 'is fine', 40]] })],
    [h(9, 12), 'cake', () => Comms.quack('hr', [['\u{1F382}', 'a cake!', 'a whole one', '\u{1F389}']], { to: '#general' })],
    [h(9, 16), 'cake2', () => Comms.quack('hr', [['for', 'the leadership', 'offsite', 'only', '\u{1F642}']], { to: '#general' })],
    // MegaSynergy's first decision (Josh, Nov 9: moved here from Friday, which has the blame email and the buyout):
    // everything you built last week is deprecated. (Then it isn't.)
    [h(9, 40), 'dataset', () => {
      Comms.email({ from: 'boss', subj: "FYI: we're not using that dataset anymore", body: [['FYI', 50], ['per', Tickets.ACQUIRER, 40], ['regional data', 'is deprecated', 40], [70, 'all sprintboards', 'built on it', 'are void', 40], ['please rebuild', 'everything', '\u{1F643}']] });
      deprecate();
      OS.after(2, () => Comms.quack('morgan', [['wait', 'my filters??', '\u{1F62D}']]));
    }],
    [h(13, 20), 'undataset', () => Comms.email({ from: 'boss', subj: "RE: FYI: we're not using that dataset anymore", body: [['nvm', 40], ['we are', 'using it again', '\u{1F643}'], [70, 'carry on', 40]] })],
    statusFrom('boss'),
    // The 40-change list's last word (moved from Day 3 with t5x/t5y, Josh, Nov 8).
    [h(16, 45), 'onemore', () => { if (Work.get('t5y').state === 'done') Comms.quack('morgan', [['one more filter', 'real quick?', '\u{1F440}'], [40, 'jk', '\u{1F605}']]); }],
    [h(17, 0), 'end', () => endOfDay()]
  ];
  const QUEUE6 = [
    { id: 'c5', earliest: h(9, 20), latest: h(10, 20) },
    // Morgan's 40 filter changes, then "go back to the original" (t5y follows t5x). Moved from Day 3 (Josh, Nov 8).
    { id: 't5x', earliest: h(10, 50), latest: h(11, 40),
      after: () => setTimeout(() => Comms.burst('morgan', ['sent you', 'a list', '\u{1F4CB}']), 1500) },
    { id: 't11', earliest: h(12, 20), latest: h(13, 50) },
    { id: 't18', earliest: h(14, 10), latest: h(15, 20) }
  ];
  // The payoffs: hours on $3, and slices that can't be bigger.
  Game.on('ticket', t => {
    // Judgment (Day 6): half an hour into the $3 hunt, the Boss offers the easy way out.
    if (t && t.id === 'c5' && t.state === 'open') once('roundAsk', () => OS.after(25, () => {
      if (Work.get('c5').state !== 'open') return;
      Comms.quack('boss', [['or just', 'round it?', '\u{1F92B}'], [60, 'nobody', 'will check', 40]], { needsReply: true });
      Work.ask('round', 'boss');
    }));
    if (!t || t.state !== 'done') return;
    if (t.id === 'c5' && Game.stats.rounded) return;                 // rounded: no "it was $3" payoff
    if (t.id === 'c5') once('c5pay', () => {
      OS.after(3, () => Comms.quack('boss', [['great', 'it was $3', '\u{1F44D}']]));
      OS.after(8, () => Comms.quack('boss', [['board meeting', 'was yesterday', 'btw', 40]]));
    });
    // Pat's weekly numbers: now it's a recurring task with no end date.
    if (t.id === 't18') once('t18pay', () => OS.after(5, () => Comms.email({ from: 'it', subj: 'Recurring task created: weekly numbers',
      body: [['weekly numbers', 40], ['repeats:', 'every Monday', 40], ['ends:', 'never', '♾️'], [70, 'assigned to:', 'you', 40]] })));
    if (t.id === 't11') once('t11pay', () => OS.after(4, () => Comms.quack('sam', [['can the slices', 'be bigger?', '\u{1F914}']])));
  });
  function start6() {
    OS.after(3, () => Comms.quack('boss', [['welcome back', '\u{1F44B}'], ['big week', 50]]));
  }

  // ---------- Day 7 (Week 2, Tue): Pat is in your shared file, the stock-photo all-hands ----------
  const MEETINGS7 = [
    { id: 'd7m1', title: 'All-Hands: Synergy 2.0', start: h(11, 0), len: 35, cast: ['boss', 'hr', 'victor', 'dana'], crowd: 30, talkers: ['victor', 'hr'], callouts: false, deck: 'stock' }
  ];
  const BEATS7 = [
    [h(9, 5), 'cal', () => addMeeting(MEETINGS7[0])],
    [h(9, 10), 'cake', () => Comms.quack('hr', [['\u{1F370}', 'leftover', 'offsite cake', 'in kitchen']], { to: '#general' })],
    [h(9, 13), 'cake2', () => Comms.quack('lee', [['it says', '"Congrats Leadership"', '\u{1F610}']], { to: '#general' })],
    // Judgment (Day 7): the recalled headcount email, then Pat asks you about it.
    [h(14, 20), 'leak', () => {
      DRAWS.headcount();
      OS.after(8, () => { Comms.quack('pat', [['did you see', 'anything about', 'layoffs?', '\u{1F440}']], { needsReply: true }); Work.ask('leak', 'pat'); });
    }],
    statusFrom('boss'),
    [h(17, 0), 'end', () => endOfDay()]
  ];
  const QUEUE7 = [
    { id: 'c6', earliest: h(9, 20), latest: h(10, 30) },
    // The full deck (moved from Day 3, Josh, Nov 8): after the all-hands, before Pat's chart.
    { id: 't30', earliest: h(11, 40), latest: h(12, 20),
      after: () => OS.after(2, () => Comms.quack('boss', [['sent you', 'a deck', '\u{1F39E}️'], [50, 'for leadership', 40]])) },
    { id: 't12', earliest: h(12, 30), latest: h(13, 40) },
    { id: 't19', earliest: h(13, 50), latest: h(15, 10) }
  ];
  // Dana's slide: your chart made it into the deck, squished next to a giant lightbulb.
  Game.on('ticket', t => {
    if (t && t.id === 't19' && t.state === 'done') once('t19pay', () => OS.after(6, () => Comms.email({ from: 'dana', subj: 'RE: chart for my slides', attachments: ['sl19'],
      body: [['looks great', 'in the deck', '\u{1F60D}'], [70, 'had to', 'make it fit', 40]] })));
  });
  function start7() { OS.after(3, () => Comms.quack('pat', [['☕', 'tuesday', 50]], { to: '#general' })); }

  // ---------- Day 8 (Week 2, Wed): ten years of data freezes Insight, the deadline moves up, Lunch & Learn ----------
  const MEETINGS8 = [
    { id: 'd8m1', title: 'Lunch & Learn: Data Literacy (lunch not provided)', start: h(12, 0), len: 40, cast: ['hr', 'lee', 'pat'], crowd: 12, talkers: ['hr'], cams: ['hr'], callouts: false }
  ];
  const BEATS8 = [
    [h(9, 5), 'cal', () => addMeeting(MEETINGS8[0])],
    [h(9, 12), 'cake', () => Comms.quack('hr', [['\u{1F35E}', 'a bread roll', 'in kitchen', '\u{1F389}']], { to: '#general' })],
    [h(9, 30), 'postings', () => Careers.post()],          // three open roles, apply by Thursday 5:00 (js/careers.js)
    statusFrom('boss'),
    [h(17, 0), 'end', () => endOfDay()]
  ];
  const QUEUE8 = [
    { id: 't13', earliest: h(9, 20), latest: h(10, 0),
      // "By Friday is fine." Twenty minutes later: by noon.
      after: () => OS.after(20, () => {
        const t = Work.get('t13');
        if (!t || t.state !== 'open') return;
        t.due = h(12, 0); Game.emit('ticket', t);
        Comms.email({ from: 'morgan', subj: 'RE: trend by year (all of it)', reply: true, thread: [
          { from: 'morgan', body: [['small update', 40], ['need it', 'by noon', 'actually', '\u{1F62C}'], [70, 'VP asked', 40]] }, { from: 'morgan', body: t.body }] });
      }) }
  ];
  QUEUE8.push({ id: 't16', earliest: h(12, 40), latest: h(14, 10) });   // the Warehouse arrives
  QUEUE8.push({ id: 'c7', earliest: h(14, 20), latest: h(15, 30) });    // the new system renamed every column
  Game.on('ticket', t => {
    if (t && t.id === 'c7' && t.state === 'done') once('c7pay', () => OS.after(4, () => Comms.quack('boss', [['thx', '\u{1F44D}'], [60, 'FYI', 'it renames them', 'every month', '\u{1F643}']])));
  });
  function start8() { OS.after(3, () => Comms.quack('morgan', [['big file', 'coming', 'your way', '\u{1F4E6}']])); }

  // ---------- Day 9 (Week 2, Thu): the client who never ends, the training (again) ----------
  // The People trial (CAREERS.md 3): the Boss is out, so you run the standup (hosting: js/apps/meeting.js).
  const MEETINGS9 = [
    { id: 'd9m1', title: 'Daily Standup (you are hosting)', start: h(11, 30), len: 15, cast: ['pat', 'dana', 'lee', 'morgan', 'sam'], cams: ['pat', 'lee', 'sam'], host: true, callouts: false }
  ];
  const BEATS9 = [
    [h(9, 4), 'hostAsk', () => {
      Comms.email({ from: 'boss', subj: 'out today - you run standup', body: [['out today', '\u{1F334}', 40], ['you run', 'standup', '11:30', 40], [70, 'call on people', 'when they raise', 'a hand ✋', 40], ['easy', '\u{1F642}']] });
      addMeeting(MEETINGS9[0]);
    }],
    [h(9, 12), 'cake', () => Comms.quack('hr', [['\u{1F9C1}', 'crumbs', 'of a cupcake', 'in kitchen']], { to: '#general' })],
    [h(10, 0), 'training', () => {
      TrainingApp.again();
      Comms.email({ from: 'hr', subj: 'ACTION REQUIRED: Annual refresher (again)', body: [['annual', 'refresher', 60], [80, 'same course', 'as last week', 40], [70, 'due today', '4:00 PM', 50]] });
    }],
    [h(16, 0), 'trainDue', () => {
      if (TrainingApp.done) return;
      Comms.email({ from: 'hr', subj: 'OVERDUE: Annual refresher', body: [['OVERDUE', 60], [80, 'your manager', 'has been notified', 50]] });
      Game.adjust('synergy', -8, 'training overdue');
    }],
    statusFrom('boss'),
    [h(17, 0), 'end', () => endOfDay()]
  ];
  const QUEUE9 = [
    { id: 't14a', earliest: h(9, 25), latest: h(10, 30) },
    { id: 't29', earliest: h(13, 0), latest: h(14, 30) }      // the Senior Analyst trial: Dana's all-hands dashboard
  ];
  // Judgment (Day 9): once you've shipped the client chart, Morgan shows it off in #general as theirs.
  Game.on('ticket', t => {
    if (!t || t.id !== 't14a' || t.state !== 'done') return;
    once('creditAsk', () => OS.after(8, () => {
      Comms.quack('morgan', [['proud to share', 'MY', 'client sprintboard', '\u{1F389}'], [60, 'late nights', '\u{1F4AA}']], { to: '#general' });
      setTimeout(() => { if (Game.over) return; Comms.quack('boss', [['great work', 'Morgan!', '\u{1F44F}']], { to: '#general' }); Work.ask('credit', '#general'); }, 2500);
    }));
  });
  // After phase 3: cancelled.
  Game.on('ticket', t => {
    if (t && t.id === 't14c' && t.state === 'done') once('cancelled', () => OS.after(5, () => Comms.email({ from: 'morgan', subj: 'RE: RE: RE: tiny client ask',
      body: [['update:', 40], ['client', 'cancelled', 'the project', '\u{1F643}'], [70, 'thx tho!', 40]] })));
  });
  function start9() {}

  // ---------- Day 10 (Week 2, Fri): the reorg flips the Boss's request, a "promotion" sent in error, payday ----------
  function applyReorg() {
    Game.people.boss.title = 'Special Projects';
    Game.people.dana.title = 'Your Manager (new)';
  }
  const BEATS10 = [
    [h(9, 12), 'cake', () => Comms.quack('hr', [['\u{1F370}', 'Friday cake', 'in kitchen', '\u{1F389}']], { to: '#general' })],
    [h(9, 14), 'cake2', () => Comms.quack('hr', [['(for', 'the reorg', 'celebration)', 40]], { to: '#general' })],
    [h(11, 0), 'reorg', () => {
      applyReorg();
      Comms.email({ from: 'hr', subj: 'Org announcement (effective immediately)', body: [['effective', 'immediately', 40], ['per', Tickets.ACQUIRER, 40], ['Dana', 'is now', 'your manager', '\u{1F389}'], [70, 'Boss', 'moves to', 'Special Projects', 40], ['no other', 'changes', '\u{1F642}']] });
      OS.after(6, () => {
        if (Work.get('t15').state !== 'open') return;
        Work.updateSpec('t15');
        Comms.email({ from: 'dana', subj: 'RE: Q2 regions chart', reply: true, thread: [
          { from: 'dana', body: [['new direction', '\u{1F504}', 40], ['line chart', 'by status', 'orange', 40], [70, 'not bar', 'not region', 'not blue', 40]] },
          { from: 'boss', body: Work.get('t15').oldSpec ? [['bar chart', 'by region', 'blue', 40]] : [] }] });
      });
    }],
    [h(13, 10), 'fakepromo', () => {
      Comms.email({ from: 'hr', subj: 'Congratulations on your promotion! \u{1F389}', body: [['congrats', 40], ['new title:', Game.title + ' (Acting Lead)', 40], [70, 'compensation', 'unchanged', 40], ['responsibilities', 'doubled', '\u{1F389}']] });
      if (!/\(Acting Lead\)$/.test(Game.title)) HUD.setTitle(Game.title + ' (Acting Lead)', true);
      Game.stat('fakePromo');
    }],
    // The panel interview, if you applied (js/careers.js). Right after the "(Acting Lead)" email.
    [h(13, 22), 'panelMail', () => { if (Careers.state().done) Comms.email({ from: 'hr', subj: 'Panel interview at 1:30 (camera ON)', body: [['your', 'panel interview', 'is at 1:30', 40], [70, 'camera', 'ON', '\u{1F4F7}'], ['good luck', '\u{1F340}', 40]] }); }],
    [h(13, 30), 'panel', () => Careers.panelStart()],
    [h(15, 40), 'unpromo', () => {
      Comms.email({ from: 'hr', subj: 'Correction: previous announcement', body: [['the previous', 'announcement', 'was sent', 'in error', 40], [70, 'responsibilities', 'remain', 'doubled', 40]] });
      HUD.setTitle((Game.title || '').replace(/ \(Acting Lead\)$/, ''));
    }],
    statusFrom('dana'),
    [h(17, 0), 'end', () => endOfDay()]
  ];
  const QUEUE10 = [
    { id: 't15', earliest: h(9, 20), latest: h(10, 20) },
    { id: 'c8', earliest: h(11, 40), latest: h(13, 0) },
    { id: 't17', earliest: h(12, 30), latest: h(14, 0) }
  ];
  // The org chart you just cleaned: you're not on it.
  Game.on('ticket', t => {
    if (t && t.id === 'c8' && t.state === 'done') once('c8pay', () => OS.after(5, () => Comms.email({ from: 'hr', subj: 'RE: org chart - quick clean',
      body: [['quick q', 40], ['you are', 'not on it', '\u{1F914}'], [70, "we'll", 'add you', 'probably', 40]] })));
  });
  function start10() { OS.after(3, () => Comms.quack('boss', [['big', 'announcement', 'today', '\u{1F440}']])); }

  // Messaging someone (Work.deliver for email, youSaid for Quack) can matter: Lee is out of office on Thursday;
  // telling Pat anything gets Pat out of your shared file.
  function contacted(to, channel, subj) {
    if (channel === 'email' && to === 'lee') ooo(subj);
    if (to === 'pat' && !Game.stats.coeditStopped && Files.list.some(f => f.coedit === 'pat')) {
      Game.stat('coeditStopped');
      OS.after(1, () => Comms.quack('pat', [['oh!!', 'sorry', '\u{1F605}'], ['closing it', 40]]));
    }
  }
  Game.on('youSaid', ({ to }) => contacted(to, 'quack'));

  // ---------- Judgment moments (Week 2): the quick reply you pick is the choice. Hidden scores: morality, competence ----------
  const say = (who, body, opts) => setTimeout(() => { if (!Game.over) Comms.quack(who, body, opts); }, 2500);
  // Day 1: the paper count (ticket c2b, js/moral.js). The Boss answers by himself (moralReply); this is the hidden score
  // and the person it lands on. Erase: nobody says anything, for now.
  Game.on('moral', ({ ticket, choice }) => {
    if (ticket.id !== 'c2b') return;
    Game.stat({ leave: 'reamsTruth', lie: 'reamsCovered', erase: 'reamsErased', swap: 'reamsBlamedPat' }[choice]);
    Game.stat('morality', { leave: 1, lie: -1, erase: -1, swap: -2 }[choice]);
    const line = { leave: ['gary', [['wow', '\u{1F610}'], ['thanks', 'a lot']]], lie: ['gary', [['400', '\u{1F60E}'], ["you're", 'a real one', '\u{1F92B}']]],
      swap: ['pat', [['what paper??', '\u{1F61F}']]] }[choice];
    if (line) OS.after(6, () => { if (!Game.over) Comms.quack(line[0], line[1]); });   // after the Boss's answer (3 minutes)
  });
  // Day 6: "or just round it? nobody will check". Yes = the task closes now (fast, wrong). No = keep hunting.
  Work.defineJudgment('round', {
    yes: () => {
      Game.stat('rounded'); Game.stat('morality', -1); Game.stat('competence', -2);
      Game.adjust('velocity', 4, 'rounded it');
      say('boss', [['great', '\u{1F44D}'], [60, 'board', 'will never know', '\u{1F92B}']]);
      OS.after(1, () => Work.forceDone('c5'));
      // TODO(ROADMAP): the consultant audit finds the $3.
    },
    no: () => { Game.stat('morality', 1); Game.adjust('synergy', -2, 'said no to the boss'); say('boss', [['ok', 'find it then', '\u{1F624}']]); },
    onit: () => { say('boss', [['finding it', 'or rounding it?', '\u{1F914}']]); Work.ask('round', 'boss'); },
    what: () => { say('boss', [['the $3', 'just round it', 40], [60, 'yes or no', 40]]); Work.ask('round', 'boss'); }
  });
  // Day 7: Pat asks about the recalled layoffs email. Yes = you tell (it spreads). No = you keep it confidential.
  Work.defineJudgment('leak', {
    yes: () => {
      Game.stat('leaked'); Game.stat('morality', -1);
      Game.adjust('synergy', 2, 'Pat owes you');
      say('pat', [['!!!', '\u{1F631}'], [60, "I won't", 'tell anyone', 40]]);
      OS.after(3, () => Comms.quack('pat', [['LAYOFFS???', '\u{1F631}']], { to: '#general' }));
      OS.after(12, () => { Game.adjust('synergy', -5, 'who leaked it?'); Comms.email({ from: 'boss', subj: 'Re: recalled message', body: [['who', 'told Pat?', '\u{1F620}'], [70, 'that email', 'was recalled', 40]] }); });
    },
    no: () => { Game.stat('morality', 1); Game.stat('discreet'); say('pat', [['ok', 'phew', '\u{1F62E}‍\u{1F4A8}']]); },
    onit: () => { Game.adjust('synergy', -1, ''); say('pat', [['on WHAT??', '\u{1F628}']]); Work.ask('leak', 'pat'); },
    what: () => { say('pat', [['the email!!', 'the recalled one', '\u{1F440}']]); Work.ask('leak', 'pat'); }
  });
  // Day 9: Morgan claims your client dashboard in #general. Yes = cheer along. No = set the record straight.
  Work.defineJudgment('credit', {
    yes: () => { Game.stat('creditLost'); Game.adjust('synergy', 1, 'team player'); say('morgan', [['thx!!', '\u{1F64F}']], { to: '#general' }); },
    no: () => {
      Game.stat('creditClaimed'); Game.stat('morality', 1);
      Game.adjust('impact', 2, 'credit where due'); Game.adjust('synergy', -3, 'called out Morgan');
      say('morgan', [['...the team', 'built it', '\u{1F633}']], { to: '#general' });
      setTimeout(() => { if (!Game.over) Comms.quack('boss', [['oh!', 'nice work', '\u{1F44F}'], [60, 'both of you', 40]], { to: '#general' }); }, 5000);
    },
    onit: () => { say('lee', [["wasn't that", 'yours?', '\u{1F928}']]); Work.ask('credit', '#general'); },
    what: () => { say('lee', [["wasn't that", 'yours?', '\u{1F928}']]); Work.ask('credit', '#general'); }
  });

  // =====================================================================================================
  // Week 3: The Squeeze (Days 11-15). Dana is your manager; three bosses want three versions of one file;
  // Morgan gets the Lead role with your chart; "Totally Legit Consulting LLC" shows up in the numbers; the Boss's
  // old request log shows he was protecting you; Gary leaves (and takes the data). One judgment a day (PACING.md).
  // =====================================================================================================
  const END = [h(17, 0), 'end', () => endOfDay()];
  const isDone = id => Work.get(id) && Work.get(id).state === 'done';
  const samKind = () => isDone('t6') || isDone('t11') || isDone('t21');       // you've done right by Sam before
  const later3 = (key, mins, fn) => once(key, () => OS.after(mins, () => { if (!Game.over) fn(); }));
  // "Timed from when the ticket arrived" checks (they survive a save, unlike OS.after).
  const sinceArrived = (id, mins) => { const t = Work.get(id); return t && t.state === 'open' && OS.minutes - t.arrived >= mins; };

  // ---------- Day 11 (Mon): first Monday with Dana as your manager. Pat's numbers, week 2 of forever. A clean vendor. ----------
  const MEETINGS11 = [
    // A 1:1. The Boss is in it too (wrong invite), camera off, silent.
    { id: 'd11m1', title: '1:1 with Dana', from: 'dana', start: h(10, 30), len: 20, cast: ['dana', 'boss'], cams: ['dana'], talkers: ['dana'], callouts: false }
  ];
  const BEATS11 = [
    [h(9, 5), 'cal', () => addMeeting(MEETINGS11[0])],
    [h(9, 12), 'cake', () => Comms.quack('hr', [['\u{1F370}', 'a sliver', 'of cake', 'in kitchen']], { to: '#general' })],
    [h(10, 36), 'bosshere', () => Meeting.say('boss', [['(wrong', 'meeting', 'sorry)', '\u{1F636}']])],
    // Dana in private: honest.
    [h(10, 41), 'danaHonest1', () => Meeting.say('dana', [['honestly', 40], ["I don't know", 'what Victor wants', 'either', '\u{1F605}']], 4200)],
    [h(10, 45), 'danaHonest2', () => Meeting.say('dana', [['just', 'keep me', 'cc\'d', '\u{1F64F}']], 3500)],
    // The giant sheet favor (ROADMAP): Pat's 40-column tracker. Off the books, no credit, no payoff. Josh: who and when is yours to change.
    [h(13, 20), 'patWide', () => Work.release('p1')],
    // Judgment (Day 11): Morgan wants to present your weekly numbers at leadership.
    [h(14, 40), 'present', () => { Comms.quack('morgan', [['can I present', 'your weekly numbers', 'at leadership?', 40], ["I'll mention you", '\u{1F49B}']], { needsReply: true }); Work.ask('present', 'morgan'); }],
    statusFrom('dana'), END
  ];
  const QUEUE11 = [
    { id: 't20', earliest: h(9, 20), latest: h(10, 15) },
    { id: 'c9',  earliest: h(11, 0), latest: h(12, 40), after: () => OS.after(2, () => Comms.quack('dana', [['sent you', 'the vendor file', 40], ['before Victor', 'sees it', '\u{1F62C}']])) },
    { id: 't21', earliest: h(13, 10), latest: h(14, 30) }
  ];
  Game.on('ticket', t => {
    if (!t || t.state !== 'done') return;
    if (t.id === 't20') later3('t20pay', 4, () => Comms.email({ from: 'it', subj: 'Recurring task: weekly numbers (week 2 of ∞)',
      body: [['weekly numbers', 40], ['completed:', 'week 2', 40], ['next:', 'Monday', 40], ['ends:', 'never', '♾️']] }));
    // The one vendor with nothing to fix. Dana knows not to ask.
    if (t.id === 'c9') later3('c9pay', 6, () => Comms.quack('dana', [['oh and', 40], ["don't ask about", 'Totally Legit Consulting', 40], ["it's", "Victor's", 'vendor', '\u{1F910}']]));
    // Sam's depth: the purple is the one Sam can read.
    if (t.id === 't21') later3('t21pay', 5, () => {
      Comms.quack('sam', [['psst', '\u{1F92B}']]);
      setTimeout(() => { if (!Game.over) Comms.quack('sam', [['purple', 'is the one', 'I can read', 40], ['the others', 'all look', 'the same', '\u{1F648}']]); }, 3000);
      Game.stat('samTrust');
    });
  });
  Work.defineJudgment('present', {
    yes: () => { Game.stat('letMorganPresent'); Game.adjust('synergy', 2, 'team player'); say('morgan', [["you're", 'the best', '\u{1F49B}']]); },
    no: () => { Game.stat('keptNumbers'); Game.adjust('synergy', -1, ''); say('morgan', [['oh!', 'totally', '\u{1F49B}'], [60, 'no worries', 40]]); },
    onit: () => { say('morgan', [['on...', 'presenting it?', '\u{1F49B}'], ['yes or no', '\u{1F642}']]); Work.ask('present', 'morgan'); },
    what: () => { say('morgan', [['your weekly numbers', 40], ['at leadership', 'tomorrow', '\u{1F49B}']]); Work.ask('present', 'morgan'); }
  });
  function start11() { OS.after(3, () => Comms.quack('dana', [['first Monday', 'as your manager', '\u{1F642}'], [50, '1:1', 'at 10:30', 40]])); }

  // ---------- Day 12 (Tue): three bosses, one file, three versions. Lee's favor. Pat, late: "sorry I'm a lot". ----------
  const MEETINGS12 = [
    { id: 'd12m1', title: 'Alignment Sync: Q3 Mix', from: 'dana', start: h(14, 0), len: 30, cast: ['dana', 'victor', 'boss', 'morgan'], cams: ['victor'], bigTalk: true }
  ];
  const BEATS12 = [
    [h(9, 5), 'cal', () => addMeeting(MEETINGS12[0])],
    [h(9, 12), 'cake', () => Comms.quack('hr', [['\u{1F4F8}', 'a photo', 'of cake', 'in kitchen']], { to: '#general' })],
    [h(12, 30), 'leeFavor', () => Work.release('l1')],
    // Judgment (Day 12): the VP Quacks you directly. Go around your manager?
    [h(15, 30), 'firstToMe', () => {
      if (Work.get('t22b').state === 'pending') return;
      Comms.quack('victor', [['next time', 40], ['send it to ME', 'first', 40], [60, 'not Dana', '\u{1F92B}']], { needsReply: true });
      Work.ask('firstToMe', 'victor');
    }],
    [h(16, 50), 'sorryPat', () => {
      Comms.quack('pat', [['hey']]);
      setTimeout(() => { if (!Game.over) Comms.quack('pat', [['sorry', "I'm a lot", '\u{1F605}']]); }, 3500);
      OS.after(5, () => Comms.quack('pat', [['old boss', 'said I never', 'looped people in', 40], ['so now', 'I loop', 'EVERYONE', '\u{1F501}']]));
      Game.stat('patHuman');
    }],
    statusFrom('dana'), END
  ];
  const QUEUE12 = [
    { id: 't22a', earliest: h(9, 20), latest: h(10, 10) }
  ];
  // The squeeze: once Dana's ask is in, Victor's version comes, then the Boss's. All open at once.
  OS.onMinute(() => {
    if (Game.day !== 12 || Game.over) return;
    if (!fired.has('t22b') && (sinceArrived('t22a', 18) || (isDone('t22a') && OS.minutes >= h(10, 30)))) {
      fired.add('t22b'); Work.release('t22b');
      OS.after(1, () => Comms.quack('victor', [['check', 'your email', '\u{1F4E7}']]));
    }
    if (!fired.has('t22c') && fired.has('t22b') && (sinceArrived('t22b', 14) || (isDone('t22b') && OS.minutes >= h(11, 20)))) {
      fired.add('t22c'); Work.release('t22c');
      OS.after(1, () => Comms.quack('boss', [['same file', 'as Dana', 'different chart', '\u{1F643}'], ['check email', 40]]));
    }
  });
  Game.on('ticket', t => {
    if (!t || t.state !== 'done') return;
    if (t.id === 't22b') later3('t22bpay', 4, () => {
      Comms.quack('dana', [['wait', 40], ['Victor asked you', 'for his own version?', '\u{1F62C}']]);
      setTimeout(() => { if (!Game.over) Comms.quack('dana', [['honestly', 40], ["I don't know", 'what Victor wants', 'either', '\u{1F605}']]); }, 4500);
      Game.stat('danaHonest');
    });
    if (t.id === 't22c') later3('t22cpay', 3, () => Comms.quack('boss', [['thx', '\u{1F44D}'], [60, 'Special Projects', 'is just me', 'btw', '\u{1F643}']]));
    if (t.id === 'l1') later3('l1pay', 12, () => { Game.stat('helpedLee'); Comms.quack('lee', [['ty ty', '\u{1F64F}'], ['I owe you', 'one', 40]]); });
  });
  Work.defineJudgment('firstToMe', {
    yes: () => {
      Game.stat('skippedDana'); Game.stat('morality', -1);
      say('victor', [['good', '\u{1F44D}'], [60, "you'll", 'go far', '\u{1F680}']]);
      OS.after(12, () => { Game.adjust('synergy', -2, 'Dana noticed'); Comms.quack('dana', [['did Victor', 'message you?', '\u{1F440}']]); });
    },
    no: () => { Game.stat('loyalDana'); Game.stat('morality', 1); Game.adjust('synergy', -2, 'said no to a VP'); say('victor', [['...', 40], ['noted', '\u{1F610}']]); },
    onit: () => { say('victor', [['so', 'yes?', '\u{1F928}']]); Work.ask('firstToMe', 'victor'); },
    what: () => { say('victor', [['send things', 'to ME', 40], ['before Dana', 'sees them', '\u{1F92B}']]); Work.ask('firstToMe', 'victor'); }
  });
  function start12() { OS.after(3, () => Comms.quack('pat', [['☕', 'taco', 'tuesday?', '\u{1F32E}']], { to: '#general' })); }

  // ---------- Day 13 (Wed): Morgan gets the Lead role, with your chart as the showcase. ----------
  const MEETINGS13 = [
    { id: 'd13m1', title: 'Lead Showcase: Morgan \u{1F49B}', from: 'hr', start: h(11, 30), len: 30, cast: ['morgan', 'victor', 'hr', 'dana'], crowd: 14,
      talkers: ['morgan', 'victor'], cams: ['morgan', 'victor'], callouts: false }
  ];
  const BEATS13 = [
    [h(9, 5), 'cal', () => addMeeting(MEETINGS13[0])],
    [h(9, 12), 'cake', () => Comms.quack('hr', [['\u{1F382}', 'cake!', 'for a', 'special announcement', '\u{1F440}']], { to: '#general' })],
    // The promise from the interview was "your own team". The Lead role goes to Morgan. Your chart is the showcase.
    [h(11, 0), 'lead', () => {
      Game.people.morgan.title = 'Team Lead (Analytics)';
      Game.stat('morganLead');
      Comms.email({ from: 'hr', subj: 'Please welcome our new Team Lead (Analytics) \u{1F389}', attachments: ['shw'], body: [['please welcome', 40],
        ['Morgan', 'Team Lead (Analytics)', '\u{1F389}'], [70, 'showcase:', 'the client sprintboard', Game.stats.letMorganPresent ? '+ the weekly numbers' : '', 40].filter(Boolean),
        ['other candidates', 'were considered', '\u{1F642}']] });
      OS.after(3, () => {
        if (Game.stats.helpedLee) {                       // Lee is on your side now
          Game.stat('leeAlly');
          Comms.quack('lee', [['that was', 'YOUR chart', '\u{1F610}']]);
          setTimeout(() => { if (!Game.over) Comms.quack('lee', [['I told Dana', 40], ['\u{1F642}']]); }, 3500);
        } else {
          Comms.quack('lee', [['congrats Morgan!!', '\u{1F389}']], { to: '#general' });
          setTimeout(() => { if (!Game.over) Comms.quack('pat', [['\u{1F389}\u{1F389}\u{1F389}']], { to: '#general' }); }, 2000);
        }
      });
    }],
    [h(11, 40), 'showcase1', () => Meeting.say('morgan', [['MY', 'client sprintboard', '\u{1F4CA}'], [60, 'late nights', '\u{1F4AA}']], 4000)],
    [h(11, 48), 'showcase2', () => Meeting.say('victor', [['IMPACTFUL', '\u{1F680}']], 3500)],
    // Judgment (Day 13): Morgan, late afternoon. Forgive and be used again, or say so and hear the truth.
    [h(15, 20), 'areWeOk', () => { Comms.quack('morgan', [['are we', 'ok?', '\u{1F49B}']], { needsReply: true }); Work.ask('areWeOk', 'morgan'); }],
    statusFrom('dana'), END
  ];
  const QUEUE13 = [
    { id: 't23', earliest: h(9, 25), latest: h(10, 0) },
    { id: 't25', earliest: h(12, 15), latest: h(13, 40) }
  ];
  Game.on('ticket', t => {
    if (t && t.id === 't23' && t.state === 'done') later3('t23pay', 3, () => Comms.quack('morgan', [['perfect', '\u{1F49B}'], [60, 'going in', 'slide 2', 40]]));
  });
  Work.defineJudgment('areWeOk', {
    yes: () => {
      Game.stat('forgaveMorgan');
      say('morgan', [['phew', '\u{1F49B}'], ["you're", 'the best', 40]]);
      setTimeout(() => { if (!Game.over) Comms.quack('morgan', [['can you do', 'my Lead deck', 'next week?', '\u{1F49B}']]); }, 6500);   // and doubles down
    },
    no: () => {
      Game.stat('morganConfessed');
      say('morgan', [['...', 40], ['I know', '\u{1F614}']]);
      setTimeout(() => { if (!Game.over) Comms.quack('morgan', [['Victor', 'picked me', 40], ['I was scared', 'of the reorg', 40]]); }, 6000);
      setTimeout(() => { if (!Game.over) Comms.quack('morgan', [["I'm sorry", 40], ['for real', '\u{1F494}']]); }, 10000);
    },
    onit: () => { say('morgan', [['on...', 'us?', '\u{1F49B}']]); Work.ask('areWeOk', 'morgan'); },
    what: () => { say('morgan', [['the Lead thing', 40], ['are we', 'ok?', '\u{1F49B}']]); Work.ask('areWeOk', 'morgan'); }
  });
  function start13() { OS.after(3, () => Comms.quack('morgan', [['big day', 'today', '\u{1F49B}']])); }

  // ---------- Day 14 (Thu): the Boss's old request log, Victor's vendor pie (and the slice he wants gone), odd logins. ----------
  const MEETINGS14 = [
    // Special Projects is one person.
    { id: 'd14m1', title: 'Special Projects: Kickoff', start: h(13, 30), len: 20, cast: ['boss'], cams: ['boss'], talkers: ['boss'], callouts: false }
  ];
  const BEATS14 = [
    [h(9, 5), 'cal', () => addMeeting(MEETINGS14[0])],
    [h(9, 12), 'cake', () => Comms.quack('hr', [['\u{1F4F8}', 'a photo', "of last week's", 'cake photo']], { to: '#general' })],
    [h(13, 38), 'spk', () => Meeting.say('boss', [['welcome', 'to', 'Special Projects', '\u{1F389}'], [60, "it's", 'just us', '\u{1F643}']], 4000)],
    // Dale notices first. He asks for a screenshot (send him any snip: his direct line).
    [h(15, 40), 'logins', () => {
      Comms.email({ from: 'it', subj: 'Unusual sign-in activity', body: [['unusual', 'sign-in', 40], ['PRD-PQL-04', '3:12 AM', 40], ['user:', 'GARY', 40], [70, 'no action needed', 40]] });
      OS.after(3, () => {
        Game.stat('daleAsked');
        Comms.quack('dale', [['#!'], ['did u', 'log in', 'at 3am?', '\u{1F440}']].concat(Game.stats.toldGary ? [['someone used', 'your', 'server name', '\u{1F928}']] : [],
          [['send me', 'a screenshot', 'of PreQueL', '\u{1F4F8}']]));
      });
    }],
    statusFrom('dana'), END
  ];
  const QUEUE14 = [
    { id: 'c11', earliest: h(9, 20), latest: h(10, 20) },
    { id: 't26', earliest: h(11, 10), latest: h(12, 20) },
    { id: 't24', earliest: h(13, 55), latest: h(15, 0) }
  ];
  OS.onMinute(() => {
    if (Game.day !== 14 || Game.over) return;
    // Judgment (Day 14): Victor wants the biggest slice left out.
    if (sinceArrived('t26', 12) || isDone('t26')) once('crop', () => { Comms.quack('victor', [['and', 'leave out', 'Totally Legit Consulting', 40], [60, "it's a", 'duplicate', '\u{1F92B}']], { needsReply: true }); Work.ask('crop', 'victor'); });
    // Sam really knows the clients (if you've been kind to Sam).
    if (samKind() && (sinceArrived('t26', 30) || isDone('t26'))) once('whoIs', () => {
      Comms.quack('sam', [['who is', 'Totally Legit Consulting?', '\u{1F914}']]);
      setTimeout(() => { if (!Game.over) Comms.quack('sam', [['I know', 'every client', 40], ['never', 'heard of them', '\u{1F937}']]); }, 4000);
      Game.stat('samClue');
    });
  });
  Game.on('ticket', t => {
    if (!t || t.state !== 'done') return;
    // The archive you just cleaned: Victor's asks, and the dumb safe versions the Boss sent you instead.
    if (t.id === 'c11') later3('c11pay', 3, () => {
      Game.stat('sawArchive');
      Comms.quack('boss', [['oh no', '\u{1F62C}'], ['wrong file', 40], ['that was', 'my notes', 40]]);
      OS.after(2, () => Comms.quack('boss', [["don't tell", 'Victor', '\u{1F910}']]));
    });
    // Victor crops it himself either way. (Saying yes is what the audit will remember.)
    if (t.id === 't26') later3('t26pay', 20, () => Comms.email({ from: 'victor', subj: 'RE: vendor spend - screenshot', attachments: ['crop'], reply: true,
      body: Game.stats.croppedVendor ? [['cropped', 'for clarity', '✅'], [70, 'board', 'loved it', 40]] : [['the big slice', 'was a duplicate', 40], ['I fixed it', '✂️'], [70, 'board', 'loved it', 40]] }));
  });
  Work.defineJudgment('crop', {
    yes: () => { Game.stat('croppedVendor'); Game.stat('morality', -2); Game.stat('competence', -1); Game.adjust('velocity', 3, 'did what the VP said'); say('victor', [['great', '\u{1F44D}'], [60, "I'll", 'crop it', '\u{1F92B}']]); },
    no: () => { Game.stat('keptVendor'); Game.stat('morality', 1); Game.stat('competence', 1); Game.adjust('synergy', -3, 'argued with a VP'); say('victor', [['...', 40], ['fine', '\u{1F610}']]); },
    onit: () => { say('victor', [['leave it', 'OUT', 40], ['yes', 'or no', '\u{1F928}']]); Work.ask('crop', 'victor'); },
    what: () => { say('victor', [['the big slice', 40], ['Totally Legit', 'leave it out', '\u{1F92B}']]); Work.ask('crop', 'victor'); }
  });
  // Dale asked for a screenshot. Any picture will do; he gives you his direct line. (Called from Work.deliver.)
  function daleShot(files) {
    if (!Game.stats.daleAsked || Game.stats.helpedDale || !files.some(f => f.kind === 'png' && !(f.snip && f.snip.source === 'incoming'))) return false;
    Game.stat('helpedDale'); Game.stat('competence', 1);
    Game.adjust('synergy', 3, 'helped IT');
    OS.after(3, () => { if (!Game.over) Comms.quack('dale', [['ty', '\u{1F64F}'], ['direct line:', 'x4417', '\u{1F4DE}'], [60, 'skip the', 'hold music', 40]]); });
    return true;
  }
  function start14() { OS.after(3, () => Comms.quack('boss', [['quick favor', 'from', 'Special Projects', '\u{1F643}']])); }

  // ---------- Day 15 (Fri): Gary's last day (and his last favor), the board numbers again (no blame this time?), payday. ----------
  const MEETINGS15 = [
    { id: 'd15m1', title: "Gary's Farewell (cake not provided)", from: 'hr', start: h(11, 0), len: 25, cast: ['hr', 'pat', 'lee', 'dana'], crowd: 9,
      talkers: ['hr', 'pat'], cams: ['hr', 'pat'], callouts: false }
  ];
  const BOARD = 'Q3 board numbers - by 4:40';
  const BEATS15 = [
    [h(9, 5), 'cal', () => addMeeting(MEETINGS15[0])],
    [h(9, 8), 'card', () => Comms.email({ from: 'hr', subj: "Sign Gary's farewell card \u{1F44B}", body: [['farewell card', 'for Gary', 40], ['(for real', 'this time)', 40], ['in the kitchen', '\u{1F58A}️']] })],
    [h(9, 12), 'cake', () => Comms.quack('hr', [['no cake', 'today', 40], ['budget freeze', '\u{1F642}']], { to: '#general' })],
    [h(11, 8), 'nogary1', () => Meeting.say('hr', [['where', 'is Gary?', '\u{1F914}']], 3500)],
    [h(11, 12), 'nogary2', () => Meeting.say('pat', [['brb', 'checking', 'his desk', 40]], 3000)],
    [h(11, 18), 'nogary3', () => Meeting.say('pat', [['desk is', 'empty', '\u{1F636}'], ['even', 'the stapler', 40]], 4000)],
    // Judgment (Day 15): Gary's last favor.
    [h(14, 30), 'garyAsk', () => { Comms.quack('gary', [['one last', 'favor?', '\u{1F64F}'], ['can u send me', 'the vendor file?', 40], [60, 'for my', 'portfolio', '\u{1F607}']], { needsReply: true }); Work.ask('gary', 'gary'); }],
    [h(15, 30), 'farewell', () => Comms.email({ from: 'gary', subj: 'so long \u{1F44B}', body: [['so long', 'and thanks', 'for all the', 'spreadsheets', '\u{1F44B}'],
      [70, 'last tip:', 40], ['PreQueL', 'sales_backup_2019_DONOTUSE', 'has EVERYTHING', '\u{1F440}'], [60, "don't tell IT", '\u{1F92B}']] })],
    [h(16, 20), 'copied', () => {
      Comms.email({ from: 'it', subj: 'Account disabled: GARY', body: [['account', 'disabled', 40], ['4,012 files', 'copied', 'to USB', 40]]
        .concat(Game.stats.gaveGary ? [['+1 file', 'sent by:', 'you', '\u{1F928}']] : [], [[70, 'no action needed', 40]]) });
      if (Game.stats.gaveGary) OS.after(3, () => Comms.quack('dale', [['why did you', 'send Gary', 'the vendor file?', '\u{1F928}']]));
    }],
    statusFrom('dana'),
    // Day 5's "need by 5" again. This time there's a file. If it's late, Dana takes the hit for you.
    [h(16, 55), 'board', () => {
      if (Work.get('t27').state === 'done') { Comms.quack('boss', [['no blame email', 'this week', '\u{1F642}\u{1F44D}']]); return; }
      if (Work.get('t27').state !== 'open') return;
      Game.stat('danaCovered');
      Comms.email({ from: 'dana', subj: 'RE: ' + BOARD, thread: [
        { from: 'dana', body: [['team,', 40], ['Q3 numbers', 'are late', 40], [70, 'owner:', "Victor's timeline", 40], ['not', Game.title, '\u{1F642}']] },
        { from: 'dana', body: Work.get('t27').body }] });
    }],
    END
  ];
  const QUEUE15 = [
    { id: 'c12', earliest: h(9, 20), latest: h(10, 10) },
    { id: 't27', earliest: h(12, 50), latest: h(13, 50), after: () => { const t = Work.get('t27'); t.due = h(16, 40); Game.emit('ticket', t); } },
    { id: 't28', earliest: h(14, 0), latest: h(15, 30) }
  ];
  Game.on('ticket', t => {
    if (!t || t.state !== 'done') return;
    if (t.id === 'c12') later3('c12pay', 4, () => Comms.email({ from: 'hr', subj: "RE: Gary's offboarding list - clean pls",
      body: [['thx', '\u{1F642}'], [70, 'wait', 'why did Gary', 'have admin?', '\u{1F914}'], [60, 'nvm', 'not my dept', 40]] }));
    if (t.id === 't28') later3('t28pay', 4, () => Comms.quack('sam', [['2 slices', '\u{1F49C}\u{1F49C}'], Game.stats.samTrust ? ['I can', 'read this one', '\u{1F60C}'] : ['perfect', 40]]));
  });
  Work.defineJudgment('gary', {
    yes: () => { Game.stat('gaveGary'); Game.stat('morality', -2); say('gary', [['ty ty', '\u{1F92B}'], [60, "you're", 'a real one', 40]]); },
    no: () => { Game.stat('morality', 1); say('gary', [['fair', '\u{1FAE1}'], [60, "you'll do", 'great here', 40]]); },
    onit: () => { say('gary', [['so...', 'yes?', '\u{1F440}']]); Work.ask('gary', 'gary'); },
    what: () => { say('gary', [['the vendor file', 40], ["Dana's one", '\u{1F4C1}']]); Work.ask('gary', 'gary'); }
  });
  function start15() { OS.after(3, () => Comms.quack('pat', [['☕', "Gary's", 'last day', '\u{1F622}']], { to: '#general' })); }

  // Titles that stick after the day they change (they aren't saved; the day decides).
  function titles() {
    if (Game.day > 10 || (Game.day === 10 && fired.has('reorg'))) applyReorg();
    if (Game.day > 13 || (Game.day === 13 && fired.has('lead'))) Game.people.morgan.title = 'Team Lead (Analytics)';
  }

  const PLANS = {
    1: { beats: BEATS1, queue: QUEUE1, start: start1 },
    2: { beats: BEATS2, queue: QUEUE2, start: start2 },
    3: { beats: BEATS3, queue: QUEUE3, start: start3 },
    4: { beats: BEATS4, queue: QUEUE4, start: start4 },
    5: { beats: BEATS5, queue: QUEUE5, start: start5 },
    6: { beats: BEATS6, queue: QUEUE6, start: start6 },
    7: { beats: BEATS7, queue: QUEUE7, start: start7 },
    8: { beats: BEATS8, queue: QUEUE8, start: start8 },
    9: { beats: BEATS9, queue: QUEUE9, start: start9 },
    10: { beats: BEATS10, queue: QUEUE10, start: start10 },
    11: { beats: BEATS11, queue: QUEUE11, start: start11 },
    12: { beats: BEATS12, queue: QUEUE12, start: start12 },
    13: { beats: BEATS13, queue: QUEUE13, start: start13 },
    14: { beats: BEATS14, queue: QUEUE14, start: start14 },
    15: { beats: BEATS15, queue: QUEUE15, start: start15 }
  };
  const LAST_BUILT_DAY = 15;
  const plan = () => PLANS[Game.day] || PLANS[LAST_BUILT_DAY];   // TODO(STORYBOARD): Week 4 (Quarter Close)

  // Things that carry over from yesterday get a fresh start: open tasks are due again, old pings are forgiven.
  function carryOver() {
    Object.values(Comms.convos).forEach(c => { c.needsReply = false; });
    Work.clearAsks();
    Work.tickets.filter(t => t.state === 'open').forEach(t => { t.arrived = OS.minutes; t.due = OS.minutes + 120; t.nagged = false; });
  }

  function start() {
    Game.over = false;
    Game.beginDay();
    if (Game.day > 1) carryOver();
    tools();
    titles();
    plan().start();
    // Dogpile opens itself every morning, so you start the day looking at your jobs (Josh, Dec 20). Day 1: the Boss's
    // welcome call shows it instead (js/onboard.js).
    if (Game.day > 1) OS.open('board');
    fridayBlock();
    OS.startClock();
  }

  // 5:00. Friday is payday; the other days end with the end-of-day card. Past the last built day: end of demo.
  function endOfDay() {
    const friday = Game.day % 5 === 0;
    Payday.run({ weekly: friday, next: Game.day >= LAST_BUILT_DAY ? 'demoEnd' : 'nextDay' });
  }

  function dump() { return { fired: [...fired], gotASec }; }
  // Test pages (tests/highlight.html, review.html, panic-channel.html; testBoot in js/main.js): straight to one moment
  // of Day 4 or 5 with the rest of that day's beats switched off.
  //   highlight = Day 4, the Boss's "which region is our best?" just arrived (clock stopped by the caller)
  //   review    = Friday 3:28: the review starts in a moment, then his call, the channel, the fade, the pay stub
  //   panic     = Friday 4:20: the Boss's call, then the channel
  //   finalnumbers = Friday 1:00, the Boss's "final numbers 🙏" (fn5) just arrived: Grid tabs' first use (clock stopped by the caller)
  function test(kind) {
    Game.day = kind === 'moral' ? 1 : kind === 'highlight' ? 4 : 5;
    plan().beats.concat(TEN_LEFT, drawsFor(Game.day), bossHiFor(Game.day), fridayEveFor(Game.day)).forEach(b => fired.add(b[1]));
    plan().queue.forEach(q => fired.add(q.id));
    ['brb0brb', 'brb0back', 'brb1brb', 'brb1back'].forEach(k => fired.add(k));
    // Day 1, 3:45: Gary's favor. The clock starts once you send him the file or tell him No; the Boss asks 10 minutes later.
    if (kind === 'moral') {
      OS.setMinutes(h(15, 45));
      Work.release('g1');
      Game.on('ticket', t => { if (t && (t.state === 'done' || t.state === 'declined')) OS.startClock(); });
      return;
    }
    if (kind === 'highlight') { Game.stats.taught_chart = 1; Work.release('h4'); return; }
    if (kind === 'finalnumbers') { Game.stats.taught_chart = 1; OS.setMinutes(13 * 60); Work.release('fn5'); return; }
    fired.delete('panicCall'); fired.delete('end');
    if (kind === 'review') { OS.setMinutes(REVIEW_AT - 2); Meeting.schedule(MEETINGS5[1]); }
    else OS.setMinutes(REVIEW_AT + 50);
    OS.startClock();
  }
  function load(d) {
    fired.clear(); d.fired.forEach(k => fired.add(k)); gotASec = d.gotASec; tools(); titles();
    setTimeout(() => { if (panicOn()) panicStart(); }, 1500);      // Friday's channel was mid-way when you saved: it picks back up
  }
  // The emails day `d` sends by itself (its morning start and its timed beats), for the F1 day jump (Josh, Nov 13:
  // "send all skipped email days too"). A dry run: every module's methods, timers and stats are swapped for no-ops
  // that swallow everything, Comms.email only records, then it all goes back. Calls, meetings, Quacks, releases and
  // later reactions never happen; anything a beat only does in reaction to you isn't sent. Returns
  // [{ at: minute, args }] in time order.
  const DRY_MODULES = ['OS', 'Work', 'Meeting', 'Notes', 'Files', 'Access', 'Password', 'Onboard', 'Security', 'Tips', 'Stapley',
    'Updates', 'Sleepy', 'Focus', 'HowTo', 'Career', 'Careers', 'Standing', 'Payday', 'Sound', 'Clip', 'HUD', 'Compose', 'Pause',
    'CalendarApp', 'QuackApp', 'InboxApp', 'GridApp', 'InsightApp', 'TrainingApp', 'SlidesApp', 'SharePitApp', 'WarehouseApp',
    'BoardApp', 'FilesApp', 'HelpdeskApp', 'RadioApp', 'SnipApp', 'PicturesApp', 'NotesApp', 'AltTab', 'Interview', 'Offer'];
  const COMMS_SIDE = ['quack', 'burst', 'typing', 'youSaid', 'mine', 'past', 'move', 'remove', 'markRead', 'markUnread', 'readConvo', 'drawMailBadge', 'drawTray'];
  function replayMail(d) {
    const p = PLANS[d];
    if (!p) return [];
    const out = [];
    const NOOP = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : NOOP), apply: () => NOOP });
    const undo = [];
    const swap = (obj, k, v) => { const had = Object.getOwnPropertyDescriptor(obj, k); if (!had || !had.writable && !had.set) return; undo.push(() => { obj[k] = had.value; }); obj[k] = v; };
    const glob = n => { try { return new Function(`return typeof ${n} === 'undefined' ? null : ${n}`)(); } catch (e) { return null; } };
    DRY_MODULES.forEach(n => { const m = glob(n); if (m) Object.keys(m).forEach(k => { if (typeof m[k] === 'function') swap(m, k, NOOP); }); });
    COMMS_SIDE.forEach(k => swap(Comms, k, NOOP));
    let at = h(9, 0);
    swap(Comms, 'email', args => { out.push({ at, args }); return NOOP; });
    ['stat', 'adjust', 'emit', 'on', 'beginDay'].forEach(k => swap(Game, k, NOOP));
    ['setTimeout', 'setInterval', 'requestAnimationFrame'].forEach(k => swap(window, k, NOOP));
    const stats = JSON.stringify(Game.stats), day = Game.day;
    try {
      Game.day = d;
      try { p.start(); } catch (e) { /* a beat that needs the real game: skipped */ }
      p.beats.slice().sort((a, b) => a[0] - b[0]).forEach(b => { at = b[0]; try { b[2](); } catch (e) { /* skipped */ } });
    } finally {
      Game.day = day;
      undo.reverse().forEach(f => f());
      const st = JSON.parse(stats); Object.keys(Game.stats).forEach(k => delete Game.stats[k]); Object.assign(Game.stats, st);
    }
    return out;
  }
  // Everything in every built day, for the timeline tool (tools/timeline.js; Josh, Dec 24). A dry run like replayMail,
  // but it records Quacks, emails, tasks, meetings and calls, and timers run in game time, so each message has its own
  // minute. Returns cards: { day, key, at, len, latest, kind, msgs: [{ at, k, from, to, subj, body, ask }], replies:
  // [{ answer, msgs }], cond (only happens depending on what you did), extra, follows }. Leaves the page unfit to play.
  function timeline() {
    const cards = [], undo = [];
    const NOOP = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : NOOP), apply: () => NOOP });
    const swap = (obj, k, v) => { const had = Object.getOwnPropertyDescriptor(obj, k); if (!had || !had.writable) return; undo.push(() => { obj[k] = had.value; }); obj[k] = v; };
    const glob = n => { try { return new Function(`return typeof ${n} === 'undefined' ? null : ${n}`)(); } catch (e) { return null; } };
    const keepReal = { OS: ['fmt'], Work: ['get', 'judge'] }, SHOWN = ['Onboard', 'Updates', 'Security', 'Password', 'Stapley', 'Careers'];
    const realTimeout = window.setTimeout;
    let msgs = [], asks = [], meets = [], clock = 0, timers = [];
    const clean = b => (Array.isArray(b) ? b : []).filter(Array.isArray).map(l => l.filter(x => typeof x === 'string' || typeof x === 'number'));
    const note = m => { msgs.push(Object.assign({ at: clock }, m, { body: clean(m.body) })); return NOOP; };
    DRY_MODULES.forEach(n => { const m = glob(n); if (m) Object.keys(m).forEach(k => {
      if (typeof m[k] !== 'function' || (keepReal[n] || []).includes(k)) return;
      swap(m, k, SHOWN.includes(n) ? () => note({ k: 'event', from: null, subj: `${n}: ${k}` }) : NOOP);
    }); });
    COMMS_SIDE.forEach(k => swap(Comms, k, NOOP));
    swap(Comms, 'quack', (from, body, o) => note({ k: 'quack', from, to: (o || {}).to, ask: !!(o || {}).needsReply, body }));
    swap(Comms, 'burst', (from, words, gap, o) => note({ k: 'quack', from, to: (o || {}).to, ask: !!(o || {}).needsReply, body: [words] }));
    swap(Comms, 'email', e => note({ k: 'mail', from: e.from, subj: e.subj, body: e.body || (e.thread && e.thread[0].body) }));
    swap(Work, 'release', id => { const t = Work.get(id); return t ? note({ k: 'task', id, from: t.owner, subj: t.subj, via: t.via, body: t.body }) : NOOP; });
    swap(Work, 'ask', id => { asks.push(id); return NOOP; });
    swap(Meeting, 'schedule', m => { meets.push(m); return NOOP; });
    swap(Meeting, 'call', m => note({ k: 'call', from: m.from || 'boss', subj: m.title }));
    swap(OS, 'after', (min, fn) => { timers.push({ at: clock + min, fn }); return NOOP; });
    ['stat', 'adjust', 'emit', 'on', 'beginDay'].forEach(k => swap(Game, k, NOOP));
    ['setInterval', 'requestAnimationFrame'].forEach(k => swap(window, k, NOOP));
    swap(window, 'setTimeout', (fn, ms) => { timers.push({ at: clock + (ms || 0) / 1000 / 1.6, fn }); return 0; });    // 1.6 s = one game minute
    const run = (at, fn) => {
      msgs = []; asks = []; meets = []; timers = []; clock = at;
      try { fn(); } catch (e) { /* needs the real game */ }
      for (let n = 0; timers.length && n < 60; n++) {
        timers.sort((a, b) => a.at - b.at);
        const t = timers.shift(); clock = t.at;
        try { t.fn(); } catch (e) { /* same */ }
      }
      return { msgs, asks, meets };
    };
    const stats = JSON.stringify(Game.stats), day = Game.day, was = [...fired], over = Game.over;
    // A beat that said nothing on a fresh day: try again as if everyone was waiting on you and every task was open.
    const runOpen = (at, fn) => {
      const real = Comms.convo, states = Work.tickets.map(t => t.state);
      Comms.convo = () => ({ needsReply: true, msgs: [] });
      Work.tickets.forEach(t => { t.state = 'open'; });
      try { return run(at, fn); } finally { Comms.convo = real; Work.tickets.forEach((t, i) => { t.state = states[i]; }); }
    };
    const add = (d, key, at, fn, more) => {
      let r = run(at, fn), cond = false;
      if (!r.msgs.length && !r.meets.length) { r = runOpen(at, fn); cond = true; }
      const replies = [];
      [...new Set(r.asks)].forEach(id => {
        const J = Work.judge(id) || {};
        ['yes', 'no', 'onit', 'what'].forEach(a => { if (typeof J[a] === 'function') { const x = run(at, J[a]); if (x.msgs.length) replies.push({ answer: a, msgs: x.msgs }); } });
      });
      const first = r.msgs.find(m => m.k === 'task') || r.msgs.find(m => m.k === 'call') || r.msgs[0];
      if (key !== 'start' || r.msgs.length) cards.push(Object.assign({ day: d, key, at, kind: first ? first.k : 'event', msgs: r.msgs, replies, cond }, more));
      r.meets.forEach(m => cards.push({ day: d, key: 'meeting_' + m.id, at: m.start, len: m.len, kind: 'meeting', title: m.title, cast: (m.cast || []).slice(), msgs: [], replies: [] }));
    };
    try {
      Game.over = false;
      const inQueue = new Set(Object.values(PLANS).flatMap(p => p.queue.map(q => q.id)));
      for (let d = 1; d <= LAST_BUILT_DAY; d++) {
        const p = PLANS[d];
        Game.day = d; fired.clear();
        add(d, 'start', h(9, 0), p.start);
        p.beats.concat(drawsFor(d), bossHiFor(d), fridayEveFor(d)).sort((a, b) => a[0] - b[0]).forEach(b => { if (b[1] !== 'end') { fired.add(b[1]); add(d, b[1], b[0], b[2]); } });
        const task = (id, at, more, after) => add(d, 'task_' + id, at, () => { Work.release(id); if (after) after(); }, more);
        p.queue.forEach(q => {
          task(q.id, q.earliest, { latest: q.latest, extra: !!q.extra }, q.after);
          // the tasks that come because you sent this one back
          let t = Work.get(q.id), at = q.earliest;
          while (t && t.followUp && !inQueue.has(t.followUp)) {
            const f = Work.get(t.followUp);
            if (!f || (f.day && f.day !== d)) break;
            at += (t.followDelay || 10) + 20;                              // a guess: 20 minutes of work, then the delay
            task(f.id, at, { follows: t.id });
            inQueue.add(f.id); t = f;
          }
        });
      }
    } finally {
      Game.day = day; Game.over = over;
      undo.reverse().forEach(f => f());
      window.setTimeout = realTimeout;
      fired.clear(); was.forEach(k => fired.add(k));
      const st = JSON.parse(stats); Object.keys(Game.stats).forEach(k => delete Game.stats[k]); Object.assign(Game.stats, st);
    }
    return cards;
  }
  return { start, dump, load, timeline, replayMail, ooo, contacted, volunteer, daleShot, samHelp, specChange, fridayEveReply, chanReply, test, MEETINGS, get n() { return Game.day; } };
})();
