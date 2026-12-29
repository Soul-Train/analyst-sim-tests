// Boot: register apps, "Clock in" (unlocks audio), create your password, start the day.
// Day 1 is the quick demo: later-day tools (Snip, the IT helpdesk portal) are hidden until their features switch on.
if (!Game.features.snip) { SnipApp.noIcon = true; document.getElementById('snip-btn').style.display = 'none'; }
[InboxApp, BoardApp, QuackApp, CalendarApp, FilesApp, GridApp, InsightApp, HelpdeskApp, TrainingApp, SnipApp,
  PicturesApp, NotesApp, Meeting.app, WarehouseApp, SlidesApp, Careers.app, Careers.panelApp, RadioApp, SharePitApp].forEach(app => OS.registerApp(app));

document.getElementById('start-btn').addEventListener('click', () => {
  Sound.unlock(); Sound.click();
  Security.workMenu(document.getElementById('start-btn'));     // Help, Settings, Restart, Shut down (js/security.js)
});
document.getElementById('snip-btn').addEventListener('click', e => { e.currentTarget.classList.remove('pulse-me'); SnipApp.start(); });
// The tray (Josh, Nov 8): each app's own logo; click to open it. Badges come from OS.badge / Comms.drawTray.
(() => {
  const logo = id => (OS.app(id) || {}).iconSvg || '';
  document.getElementById('snip-btn').insertAdjacentHTML('afterbegin', logo('snip'));
  document.querySelector('#notif .n-bell').innerHTML = logo('quack');
  document.getElementById('notif').addEventListener('click', () => { Sound.unlock(); Sound.click(); OS.open('quack'); });
  // Pin to tray (Josh, Nov 8; a Gary tip teaches it): right-click any desktop icon ▸ "Pin to tray"; its logo joins the
  // tray, before the clock, with its count circle. Right-click it there ▸ "Unpin". Kept in Game.stats (pin_<id>), so saves keep it.
  const clock = document.getElementById('clock');
  const pinned = id => !!Game.stats['pin_' + id];
  function drawPins() {
    document.querySelectorAll('#tray [data-tray]').forEach(b => { if (!pinned(b.dataset.tray)) b.remove(); });
    Object.keys(Game.stats).filter(k => k.startsWith('pin_') && Game.stats[k]).map(k => k.slice(4)).forEach(id => {
      if (document.querySelector(`#tray [data-tray="${id}"]`) || !OS.app(id)) return;
      const b = document.createElement('button');
      b.className = 'tray-ic'; b.dataset.tray = id; b.title = OS.app(id).title;
      b.innerHTML = logo(id) + '<b class="tray-badge"></b>';
      b.addEventListener('click', () => { Sound.unlock(); Sound.click(); OS.open(id); });
      clock.before(b);
      OS.badge(id, OS.badgeOf(id));
    });
  }
  function pin(id, on) { Game.stats['pin_' + id] = on ? 1 : 0; if (on) Game.stat('pinned'); Sound.pop(); drawPins(); }
  Clip.provide(t => {
    const ic = t.closest('#desktop .icon[data-icon]'), tr = t.closest('#tray [data-tray]');
    const id = ic ? ic.dataset.icon : tr ? tr.dataset.tray : null;
    if (!id || !OS.app(id)) return null;
    return [{ label: 'Open', fn: () => OS.open(id) }, '-',
      pinned(id) ? { label: 'Unpin from tray', fn: () => pin(id, false) } : { label: '\u{1F4CC} Pin to tray', fn: () => pin(id, true) }];
  });
  window.addEventListener('load', drawPins);
  setTimeout(drawPins, 0);
  Game.on('files', drawPins);                                 // a loaded save emits this (js/save.js)
})();
// Ctrl+Shift+S = Snip, anywhere, once you have Snip (Josh, Nov 8; taught only by the LearnZone Snip course).
// Capture phase on window, so it beats Grid's Ctrl+S (save).
window.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.key.toLowerCase() !== 's') return;
  const b = document.getElementById('snip-btn');
  if (!b || b.style.display === 'none' || Game.over || document.getElementById('snip-layer')) return;
  e.preventDefault(); e.stopPropagation();
  b.classList.remove('pulse-me');
  Game.stat('snipKey');
  SnipApp.start();
}, true);
document.getElementById('fs-btn').addEventListener('click', () => { Sound.click(); OS.toggleFullscreen(); });

// The desk at the start of work: empty. You double-click Inbox yourself (its icon shows the unread count).
function openDesk() {}

// New game: Day 0 (the interview), then the hard cut to Day 1.
document.getElementById('interview-btn').addEventListener('click', async () => {
  Sound.unlock();
  RadioApp.titleMusic(false);             // the title music fades out
  Sound.chime();
  document.getElementById('start-screen').remove();
  await Interview.run();
  startDay1();
});
// (There's no "Skip the interview" button: Josh, Nov 7. Testers use tests/boss-call.html or F1.)
async function startDay1() {
  await Password.createMain();
  Day.start();
  openDesk();
  Onboard.run();                          // the Boss calls and walks you to your Inbox and the first task
  Save.autosave();                        // autosave at the start of the day
}

// A new morning (Day 2+): log in first (nothing of the desktop shows), then the day starts.
async function newDay() {
  OS.stopClock();
  if (!Dev.skipLogin()) await Password.login();          // the F1 dev menu's day jump skips the login
  if (BUILD.demo && Game.day >= 2) { demoEnd(); return; }   // the demo is Day 1: it ends once you log in on Tuesday
  Day.start();
  openDesk();
  if (Game.day === 1) Onboard.run();    // F1's "Jump to Day 1" lands here: Day 1 always starts with the Boss's call (Josh, Nov 8)
  Save.autosave();
}

// End of the demo: you remembered your password. Tuesday will have to wait.
function demoEnd() {
  const el = document.createElement('div');
  el.id = 'login';
  el.innerHTML = `<div class="demo-end-card">
    <div class="de-big">\u{1F389} That's the demo!</div>
    <div class="de-sub">You survived Monday and remembered your password.<br>Tuesday (and the rest of the week) is coming in the full game.</div>
    <div class="de-sub small">Thanks for playing Data Analyst Simulator.</div>
    <button class="bevel-btn de-btn" data-again>\u{1F501} Play Monday again</button></div>`;
  OS.stage.appendChild(el);
  Sound.chime();
  el.querySelector('[data-again]').addEventListener('click', () => {
    try { ['1', '2', '3', 'auto'].forEach(s => localStorage.removeItem('analystsim.slot.' + s)); } catch (e) { /* storage off */ }
    location.reload();
  });
}

// Continue / Load
function resumeFrom(slot) {
  RadioApp.titleMusic(false);
  const ss = document.getElementById('start-screen');
  if (ss) ss.remove();
  const r = Save.restore(slot);
  if (!r) { OS.toast('<div><b>That save could not be loaded.</b></div>'); return; }
  if (r === 'fresh') { newDay(); return; }   // clocked out yesterday: today starts at the login
  openDesk();
  OS.startClock();
  OS.toast(`<div><b>Welcome back.</b><br>${OS.fmt(OS.minutes)} • ${Game.title}</div>`, { timeout: 3500 });
}
// Test pages (tests/*.html open index.html?test=...): straight into one feature, no start screen, clock stopped.
//   wheel = Day 2's staff list in Grid (the fix wheel, typed blanks, red cells, DUP rows)
//   interview = Day 0, straight from the start (then on into Day 1 as usual)
//   bosscall = Day 1 at your desk (no password step): the Boss's welcome call
function testBoot(kind) {
  // timeline = Josh's drag-and-drop view of every day (tests/timeline.html, tools/timeline.js). Loaded only here.
  if (kind === 'timeline') {
    OS.stopClock();
    const s = document.createElement('script');
    s.src = 'tools/timeline.js';
    document.body.appendChild(s);
    return true;
  }
  // manager = the Manager job's one sample project (tests/manager-project.html, js/manager.js). Loaded only here.
  // standup = only the Manager's meeting, as a cooking game to try (tests/standup.html, js/standup.js).
  if (kind === 'manager' || kind === 'standup') {
    OS.stopClock();
    document.getElementById('start-screen').remove();
    const s = document.createElement('script');
    s.src = `js/${kind}.js`;
    document.body.appendChild(s);
    return true;
  }
  if (!['wheel', 'moral', 'sendback', 'interview', 'bosscall', 'offer', 'offeredit', 'sharepit', 'sharepitfolders', 'dalecourse', 'dogpile', 'prequel', 'highlight', 'finalnumbers', 'review', 'panic'].includes(kind)) return false;
  const ss = document.getElementById('start-screen');
  if (ss) ss.remove();
  // highlight = Day 4, the Boss's "which region is our best?" just arrived (tests/highlight.html): chart it, click the biggest bar.
  // review = Friday 3:28, the Q3 Strategic Review is about to start (tests/review.html); panic = Friday 4:20, the Boss's
  // call and the secret channel (tests/panic-channel.html). Day.test switches the rest of the day off.
  // finalnumbers = Friday 1:00, the Boss's "final numbers 🙏" just arrived (tests/final-numbers-tabs.html): Grid tabs.
  if (kind === 'highlight' || kind === 'finalnumbers' || kind === 'review' || kind === 'panic') {
    Access.state.insight = 'ready'; Access.state.quack = 'ready';
    OS.stopClock();
    Day.test(kind);
    OS.toast({ highlight: '<div><b>Test: click to highlight (Day 4)</b><br>The Boss\'s email is in the Inbox. Reload to reset.</div>',
      finalnumbers: '<div><b>Test: Grid tabs (Friday 1:00)</b><br>The Boss\'s "final numbers" email is in the Inbox. Reload to reset.</div>',
      review: '<div><b>Test: Friday\'s review</b><br>It starts in a moment: join it. Reload to reset.</div>',
      panic: '<div><b>Test: Friday, after the review</b><br>The Boss is about to call. Reload to reset.</div>' }[kind], { timeout: 8000 });
    return true;
  }
  // moral = Day 1, 3:45: Gary's favor is in Quack; clean it or say No and the Boss's "how many reams left?" follows
  // (tests/moral-day1.html): the shaking 0 in his sheet, the wheel, send it back, the reactions.
  if (kind === 'moral') {
    Access.state.insight = 'ready'; Access.state.quack = 'ready';
    OS.stopClock();
    Day.test('moral');
    OS.toast('<div><b>Test: Day 1\'s moral choice</b><br>Clean Gary\'s file (Quack), or tell him No. The Boss emails about 16 seconds later. Reload to reset.</div>', { timeout: 9000 });
    return true;
  }
  // sendback = Grid's "Send back" button (tests/send-back.html): Dana's expenses by email, Lee's favor in Quack.
  if (kind === 'sendback') {
    Access.state.insight = 'ready'; Access.state.quack = 'ready';
    Game.day = 4; OS.stopClock();
    Work.release('l2'); Work.release('c4');
    OS.toast('<div><b>Test: Send back</b><br>Dana\'s sheet is in the Inbox, Lee\'s is in Quack. Reload to reset.</div>', { timeout: 8000 });
    return true;
  }
  // sharepit = Day 3, the Boss's "Q3 review numbers (live)" email just arrived (tests/sharepit.html): find the link, fix his cells.
  if (kind === 'sharepit') {
    Game.day = 3; OS.stopClock();
    Work.release('sp3');
    OS.toast('<div><b>Test: the Boss\'s SharePit link (Day 3)</b><br>His email is in the Inbox. Reload to reset.</div>', { timeout: 8000 });
    return true;
  }
  // sharepitfolders = Day 4, the SharePit icon on the desktop (tests/sharepit-folders.html): open it, browse the folders.
  if (kind === 'sharepitfolders') {
    Game.day = 4; OS.stopClock();
    OS.showIcon('sharepit');
    OS.toast('<div><b>Test: SharePit\'s folders (Day 4)</b><br>Double-click SharePit on the desktop. Reload to reset.</div>', { timeout: 8000 });
    return true;
  }
  // dalecourse = Day 4, LearnZone open (tests/dale-course.html): pass the inventory course, press its button, clean Dale's sheets.
  if (kind === 'dalecourse') {
    Game.day = 4; OS.stopClock();
    OS.open('training');
    OS.toast('<div><b>Test: Dale\'s forgotten course (Day 4)</b><br>LearnZone, near the bottom: "Handling and Updating the Inventory". Reload to reset.</div>', { timeout: 9000 });
    return true;
  }
  // dogpile = Day 2, the job board with a new, an overdue, a started and a finished job (tests/dogpile.html).
  if (kind === 'dogpile') {
    Game.day = 2; OS.stopClock();
    Access.state.insight = 'ready'; Access.state.quack = 'ready';
    ['c1', 't1', 't3', 't4'].forEach(id => Work.release(id));
    Object.assign(Work.get('c1'), { state: 'done', col: 'done', doneAt: OS.minutes });
    Object.assign(Work.get('t1'), { col: 'doing', connected: true, due: OS.minutes - 10, nagged: true });
    OS.showIcon('board');
    OS.open('board');
    return true;
  }
  // prequel = Day 8, Lee's "table by region from PreQueL" (t16) just arrived (tests/prequel.html): connect, query, save.
  if (kind === 'prequel') {
    Game.day = 8; OS.stopClock();
    Access.state.insight = 'ready'; Access.state.quack = 'ready';
    OS.showIcon('warehouse');
    Work.release('t16');
    OS.toast('<div><b>Test: PreQueL, the database (Day 8)</b><br>Lee\'s email is in the Inbox; the PreQueL icon is on the desktop. Reload to reset.</div>', { timeout: 8000 });
    return true;
  }
  if (kind === 'offer') { Offer.run().then(startDay1); return true; }
  if (kind === 'offeredit') { Offer.run({ edit: true }); return true; }   // Josh's one-off letter editor
  if (kind === 'interview') { Interview.run().then(startDay1); return true; }
  if (kind === 'bosscall') { Day.start(); Onboard.run(); return true; }
  Game.day = 2;
  OS.stopClock();
  const f = Files.download('c3');
  OS.open('grid', f.id);
  OS.toggleMax('grid', true);
  OS.toast('<div><b>Test sheet: the fix wheel</b><br>Press on a colored cell and drag to the match.<br>Blanks: double-click and type. Reload to reset.</div>', { timeout: 8000 });
  return true;
}
(function bootSaves() {
  if (testBoot(BUILD.test || new URLSearchParams(location.search).get('test'))) return;
  const pending = Save.pendingLoad();
  if (pending) { resumeFrom(pending); return; }
  const last = Save.latest();
  const btn = document.getElementById('continue');
  if (last) {
    btn.hidden = false;
    btn.innerHTML = `▶ Continue • Day ${last.rec.meta.day}, ${last.rec.meta.time}`;
    btn.addEventListener('click', () => { Sound.unlock(); Sound.chime(); resumeFrom(last.id); });
  }
  document.getElementById('load-btn').addEventListener('click', () => { Sound.unlock(); Save.dialog('load'); });
  // Title music (Josh, Nov 9): the Company Anthem from Elevator FM. Browsers only allow sound after a click or key,
  // so it starts on the first one on the title screen (or right away if the browser already allows it).
  RadioApp.titleMusic(true);
  const wake = () => { if (document.getElementById('start-screen')) Sound.unlock(); };
  document.addEventListener('pointerdown', wake, { once: true, capture: true });
  document.addEventListener('keydown', wake, { once: true, capture: true });
})();
