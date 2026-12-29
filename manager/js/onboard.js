// The Boss's welcome call (Josh, Nov 6: playtesters "had no idea to check their email inbox"). A moment after you
// first reach the desktop on Day 1, the Boss calls: the same incoming card, call window and minimized pop-out as every
// other call (a scripted Meeting.call). The clock stops for the whole call. One short line per step, each waiting for
// you, and the thing you need pulses. Then he hangs up.
const Onboard = (() => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // The call can end early (you hang up). Then the script stops for good: nothing else pulses, talks or hangs up
  // (it once talked into the standup that came after it, Nov 7).
  let started = false;
  const gone = () => started && !(Meeting.current && Meeting.current.def.scripted && !Meeting.current.ended);
  const until = test => new Promise(r => { const k = () => (test() || gone() ? r() : setTimeout(k, 300)); k(); });
  const unpulse = () => document.querySelectorAll('.ob-pulse').forEach(x => x.classList.remove('ob-pulse'));
  // While he teaches one Grid cell, no other cell or header can be clicked (Josh, Dec 20: "I should not be able to click
  // other cells until I click the highlighted one"). Returns the unlock.
  function lockSheet(want) {
    const EV = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'contextmenu'];
    const block = e => {
      const td = e.target.closest && e.target.closest('.win[data-app="grid"] .sheet td, .win[data-app="grid"] .sheet th');
      if (!td) return;
      const w = want();
      if (w && (td === w || w.contains(td))) return;
      e.stopPropagation(); e.preventDefault();
    };
    EV.forEach(v => document.addEventListener(v, block, true));
    return () => EV.forEach(v => document.removeEventListener(v, block, true));
  }
  const unthrough = () => document.querySelectorAll('.ob-through').forEach(x => x.classList.remove('ob-through'));
  // Spotlight (Josh, Nov 6): while something pulses, the rest of the screen dims a little, so the lit spot is the
  // obvious place to click. One soft hole around whatever is pulsing; clicks still go anywhere.
  let spotEl = null, spotOn = false;
  function spotlight(on) {
    spotOn = on;
    document.body.classList.toggle('ob-spotting', on);
    if (!on) { if (spotEl) spotEl.style.display = 'none'; return; }
    if (!spotEl) { spotEl = document.createElement('div'); spotEl.className = 'ob-spot'; OS.stage.appendChild(spotEl); }
    const follow = () => {
      if (!spotOn) return;
      const lit = [...document.querySelectorAll('.ob-pulse')].filter(x => x.offsetParent);
      if (!lit.length) spotEl.style.display = 'none';
      else {
        const s = OS.stage.getBoundingClientRect(), rs = lit.map(x => x.getBoundingClientRect());
        const pad = 8, x0 = Math.min(...rs.map(r => r.left)), y0 = Math.min(...rs.map(r => r.top));
        const x1 = Math.max(...rs.map(r => r.right)), y1 = Math.max(...rs.map(r => r.bottom));
        Object.assign(spotEl.style, { display: 'block', left: (x0 - s.left) / OS.scale - pad + 'px', top: (y0 - s.top) / OS.scale - pad + 'px',
          width: (x1 - x0) / OS.scale + pad * 2 + 'px', height: (y1 - y0) / OS.scale + pad * 2 + 'px' });
      }
      requestAnimationFrame(follow);
    };
    follow();
  }
  // A target inside a window that's covered by another window (Josh, Nov 8: the Reply highlight sat on top of the
  // spreadsheet): light that window's taskbar button instead, so clicking it brings the window forward.
  function reachable(el) {
    if (!el) return el;
    const w = el.closest('.win');
    // A desktop icon under a window (Josh, Nov 12: Quack, still open from saying hi, hid the glowing Inbox icon): the
    // covering window gets out of the way (minimized; its taskbar button brings it back).
    if (!w && el.offsetParent) {
      const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const cover = hit && !(hit === el || el.contains(hit)) && hit.closest('.win[data-app]');
      if (cover) OS.minimize(cover.dataset.app);
      return el;
    }
    if (!w || !el.offsetParent) return el;
    const hint = scrollHint(el, w);                    // scrolled out of its pane: a glowing "Scroll down" arrow instead
    if (hint) return hint;
    const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (hit && (hit === el || el.contains(hit))) return el;
    // The Boss's own pop-out is in the way (it can sit on Grid's X): it never moves by itself (Josh, Nov 8; you can drag
    // it), it turns see-through and lets clicks pass until this step is done.
    const mini = hit && hit.closest('#meet-mini');
    if (mini) { mini.classList.add('ob-through'); return el; }
    return document.querySelector(`#task-tabs .task-tab[data-app="${w.dataset.app}"]`) || el;
  }
  // A blue bobbing pill pointing at `el` (the "Scroll down" look): above it with ⬇, or below it with ⬆ (`below`).
  // It follows the target; `parent` is where it lives (the stage, or the snip layer so it isn't in the picture).
  // Returns a remove function.
  function pointPill(el, text, below = false, parent = OS.stage, aura = false) {
    const p = document.createElement('div');
    p.className = 'ob-scroll-hint ob-point ob-pulse' + (below ? ' up' : '');
    p.textContent = text;
    parent.appendChild(p);
    const a = aura ? document.createElement('div') : null;           // a glowing ring round a small target
    if (a) { a.className = 'ob-aura'; parent.appendChild(a); }
    let on = true;
    const place = () => {
      if (!on || !p.isConnected) return;
      const s = OS.stage.getBoundingClientRect(), r = el.isConnected ? el.getBoundingClientRect() : null;
      if (!r || !r.width) { p.style.display = 'none'; if (a) a.style.display = 'none'; }
      else {
        p.style.display = '';
        const x = (r.left + r.width / 2 - s.left) / OS.scale;
        if (a) {
          const d = Math.max(r.width, r.height) / OS.scale * 3.2;
          Object.assign(a.style, { display: '', left: x + 'px', top: (r.top + r.height / 2 - s.top) / OS.scale + 'px', width: d + 'px', height: d + 'px' });
        }
        const y = below ? (r.bottom - s.top) / OS.scale + 10 : (r.top - s.top) / OS.scale - p.offsetHeight - 14;
        p.style.left = Math.max(p.offsetWidth / 2 + 4, Math.min(OS.W - p.offsetWidth / 2 - 4, x)) + 'px';
        p.style.top = y + 'px';
      }
      requestAnimationFrame(place);
    };
    place();
    return () => { on = false; p.remove(); if (a) a.remove(); };
  }
  // A target scrolled out of view inside a scroll area (Josh, Nov 8: the attachment sat below the reading pane and the
  // glow fell back to the taskbar): a glowing arrow "Scroll down" (or up) at that edge of the scroll area. It pulses in
  // the target's place; click it to scroll there. It removes itself once the target is in view or nothing lights it.
  function scrollBox(el, w) {
    for (let p = el.parentElement; p && p !== w; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
    }
    return null;
  }
  function inView(el, box) {
    const r = el.getBoundingClientRect(), c = box.getBoundingClientRect();
    return r.top >= c.top - 4 && r.bottom <= c.bottom + 4 || (r.height > c.height && r.top < c.bottom && r.bottom > c.top);
  }
  function scrollHint(el, w) {
    const box = scrollBox(el, w);
    if (!box || inView(el, box)) { if (box && box._obHint) box._obHint.remove(); return null; }
    const down = el.getBoundingClientRect().top >= box.getBoundingClientRect().bottom - 4;
    let hint = box._obHint;
    if (!hint || !hint.isConnected) {
      hint = box._obHint = document.createElement('div');
      hint.className = 'ob-scroll-hint';
      hint.addEventListener('click', () => { Sound.click(); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
      w.appendChild(hint);
      let idle = 0;
      const place = () => {
        if (!hint.isConnected) return;
        const gone = !el.isConnected || !box.isConnected || inView(el, box);
        idle = hint.classList.contains('ob-pulse') ? 0 : idle + 1;          // unlit for ~half a second: the step moved on
        if (gone || idle > 30) { hint.remove(); if (box._obHint === hint) box._obHint = null; return; }
        const wr = w.getBoundingClientRect(), c = box.getBoundingClientRect(), s = OS.scale;
        const up = el.getBoundingClientRect().bottom <= c.top + 4;
        hint.classList.toggle('up', up);
        hint.innerHTML = up ? '⬆ Scroll up' : '⬇ Scroll down';
        hint.style.left = ((c.left + c.right) / 2 - wr.left) / s + 'px';
        hint.style.top = ((up ? c.top + 8 : c.bottom - 46) - wr.top) / s + 'px';
        requestAnimationFrame(place);
      };
      requestAnimationFrame(place);
    }
    hint.classList.toggle('up', !down);
    return hint;
  }
  const pulse = el => {
    el = reachable(el);
    if (el && el.classList.contains('ob-pulse') && document.querySelectorAll('.ob-pulse').length === 1) return;   // already lit
    unpulse(); if (el) el.classList.add('ob-pulse');
  };
  // Ring the player and wait for them to answer THIS call (Josh, Nov 8: a welcome call hung up before answering woke
  // up later on another scripted call and ran on it too). False = it ended unanswered; the script stops.
  // answerOnly (the Day 1 welcome call; Josh, Nov 11: players ignored the ringing call and wandered off): until you
  // answer, nothing on the computer or the sticky notes can be clicked except the Answer button, which glows. The
  // pause menu and the dev menu still work.
  async function ring(title, answerOnly) {
    await until(() => !Meeting.current || Meeting.current.ended);      // never on top of another call or meeting
    OS.stopClock();                                                    // time stands still while he talks
    Meeting.call({ title, scripted: true });
    const mine = Meeting.current && Meeting.current.def;
    if (!mine) return false;
    let unlock = null;
    if (answerOnly) {
      const EV = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'contextmenu'];
      const block = e => {
        const t = e.target;
        if (!t.closest || t.closest('#incoming [data-join], #pause, #devmenu, #dev-auto')) return;
        e.stopPropagation(); e.preventDefault();
      };
      EV.forEach(v => document.addEventListener(v, block, true));
      spotlight(true);
      const glow = setInterval(() => lit([document.querySelector('#incoming [data-join]')]), 300);
      unlock = () => { clearInterval(glow); EV.forEach(v => document.removeEventListener(v, block, true)); unpulse(); spotlight(false); };
    }
    await new Promise(r => { const k = () => { const c = Meeting.current; if (!c || c.def !== mine || c.ended || c.joined) return r(); setTimeout(k, 300); }; k(); });
    if (unlock) unlock();
    const c = Meeting.current;
    if (c && c.def === mine && c.joined && !c.ended) return true;
    OS.startClock();
    return false;
  }
  // Light exactly these things (each one reachable, see above); unchanged = keep pulsing.
  const lit = want => { want = [...new Set(want.map(reachable).filter(Boolean))]; const now = [...document.querySelectorAll('.ob-pulse')];
    if (want.length === now.length && want.every(x => now.includes(x))) return; unpulse(); want.forEach(x => x.classList.add('ob-pulse')); };
  // Walk a reply with a file to a task's email: the email, Reply, Attach, the file in the list + Attach, typing, Send.
  // Resolves once the task is done (a wrong send keeps going).
  async function guideReply(tid, fileOf) {
    const done = () => Work.get(tid).state === 'done';
    spotlight(true);
    const watch = setInterval(() => {
      const mine = Comms.emails.find(x => x.ticketId === tid), f = fileOf();
      const picker = [...document.querySelectorAll('.modal')].find(m => m.querySelector('.pick-list'));
      if (picker) { lit([f && picker.querySelector(`tr[data-id="${f.id}"]`), picker.querySelector('.modal-btns .primary')]); return; }
      const w = document.querySelector('.win[data-app="inbox"]');
      const comp = w && w.querySelector('.compose');
      lit([!w ? document.querySelector('.icon[data-icon="inbox"]')
        : !(mine && w.querySelector(`.mrow.sel[data-id="${mine.id}"]`)) ? mine && w.querySelector(`.mrow[data-id="${mine.id}"]`)
        : !comp ? w.querySelector('[data-act="reply"]')
        : !comp.querySelector('.att-chip') ? comp.querySelector('.attach-btn')
        : comp.querySelector('.send-btn').disabled ? comp.querySelector('.mash')
        : comp.querySelector('.send-btn')]);
    }, 400);
    await until(done);
    clearInterval(watch); unpulse(); spotlight(false);
  }

  // Each step is a short speech bubble on his tile (an emoji, a word or two, an arrow; Josh, Nov 6: no yellow bar),
  // and the minimized pop-out shows the same thing even shorter ("Check inbox!" with the icon).
  const step = (bubble, mini) => {
    unthrough();                                        // the pop-out is solid again at every new step
    if (gone()) { unpulse(); spotlight(false); document.body.classList.remove('ob-typeonly'); OS.startClock(); throw new Error('call ended'); }
    Meeting.talk(bubble); Meeting.tut(mini);
  };
  // Runs a call's script; a hang-up part-way through just ends it quietly.
  const script = fn => async () => { started = false; try { await fn(); } catch (e) { if (e.message !== 'call ended') throw e; } finally { QuackApp.lockTo(null); unthrough(); } };
  const ico = id => { const a = OS.app(id); return a ? `<span class="app-inline">${a.iconSvg}</span>` : ''; };

  // Your hello in #general: the Boss's step waits for it, then the team says hi back, slowly, all day (game minutes).
  let waitingHi = false, saidHi = false;
  // Only a real message counts: mash some keys and Send (a quick reply has e.text; a typed message doesn't).
  Game.on('youSaid', e => { if (waitingHi && e && e.to === '#general' && !e.text) { waitingHi = false; saidHi = true; Game.stat('saidHiGeneral'); } });
  const WAVES = [
    [1, 'pat', [['\u{1F44B}\u{1F44B}', 'hiii!!']]],
    [4, 'lee', [['\u{1F44B}', 'welcome!']]],
    [12, 'dana', [['welcome', '\u{1F389}'], [40, 'good luck', '\u{1F643}']]],   // Josh, Nov 11: "which kitchen is yours?" read like a task you couldn't answer
    [26, 'morgan', [['so glad', "you're here", '\u{1F49B}']]],
    [48, 'sam', [['\u{1F44D}']]],
    [95, 'hr', [['welcome', 'again!', '\u{1F38A}']]],
    [140, 'gary', [['hi', '\u{1F44B}', '(sorry', 'just saw this)']]],
    [210, 'victor', [['welcome', 'aboard', '\u{1F91D}']]]
  ];
  function waveBack() { WAVES.forEach(([m, who, body]) => OS.after(m, () => { if (!Game.over) Comms.quack(who, body, { to: '#general' }); })); }

  const run = script(async () => {
    await sleep(2500);                                        // a moment after you get to your desk
    OS.stopClock();                                           // time stands still while the Boss talks
    if (!(await ring('Welcome call', true))) return;          // nothing else is clickable until you answer
    started = true;
    Game.stat('onboardCall');
    QuackApp.lockTo('#general');                              // no pinging coworkers mid-call (Josh, Nov 8)
    await sleep(900);

    // Friendly first (Josh, Nov 6: "it just sounds like the boss is ordering you around").
    step([['\u{1F389}', "so glad you're here!", '\u{1F60A}']], '\u{1F389} Hi!');
    await sleep(2600);
    step([["let's go", '\u{1F680}']], '\u{1F680}');
    await sleep(2000);

    step([['minimize this window', '↗️']], '');     // Josh, Nov 9 (was "minimize me")
    await until(() => document.querySelector('.win[data-app="meeting"] .b-min'));
    pulse(document.querySelector('.win[data-app="meeting"] .b-min'));
    spotlight(true);
    await until(() => !OS.isVisible('meeting'));
    unpulse();
    Sound.ping && Sound.ping(2);

    // Meet the team first, then the work (Josh, Nov 6: Quack in the middle of the email steps made no sense).
    // Say hi in Quack's #general. The team waves back over the day, a few at a time.
    step([['\u{1F44D}', '@quack', '#general', '➡️', 'say hi!', '\u{1F44B}']], `${ico('quack')} #general: say hi! \u{1F44B}`);
    waitingHi = true;
    // Typing only here: the quick replies are hidden so a one-click "Yes" can't stand in for a hello (Josh, Nov 6).
    document.body.classList.add('ob-typeonly');
    // What lights up follows where you are: the Quack icon, then #general, then the typing box and Send.
    const watchQuack = setInterval(() => {
      const w = document.querySelector('.win[data-app="quack"]');
      const onGeneral = w && /#\s*general/.test((w.querySelector('[data-title]') || {}).textContent || '');
      const want = !w ? [document.querySelector('.icon[data-icon="quack"]')]
        : !onGeneral ? [w.querySelector('.q-item[data-c="#general"]')]
        // The typing box until Send can be clicked, then Send alone (Josh, Dec 20: Send glowed while still grayed out).
        : (() => { const send = w.querySelector('.compose .send-btn'); return [send && !send.disabled ? send : w.querySelector('.compose .mash')]; })();
      const now = [...document.querySelectorAll('.ob-pulse')];
      if (want.length === now.length && want.every(x => x && now.includes(x))) return;      // unchanged: let it keep pulsing
      unpulse(); want.forEach(x => x && x.classList.add('ob-pulse'));
    }, 400);
    await until(() => saidHi);
    clearInterval(watchQuack); unpulse(); spotlight(false);
    document.body.classList.remove('ob-typeonly');
    Sound.ping && Sound.ping(3);
    waveBack();
    // He saw it (Josh, Nov 12: the Boss should acknowledge what you just did before moving on).
    step([['nice!', '\u{1F44F}'], ['excited to have you here', '\u{1F60A}']], '\u{1F44F} Nice!');
    await sleep(2600);

    // Dogpile, the job board (Josh, Dec 20): its icon glows; once it's open, his card does, and clicking the card opens
    // his email (BoardApp.open). Reading the email any other way also moves him on.
    const c1Read = () => { const e = Comms.emails.find(x => x.ticketId === 'c1'); return !e || !e.unread; };
    if (!c1Read()) {
      step([['@board', 'Dogpile', 'your jobs', 'live here', '\u{1F4CB}']], `${ico('board')} your jobs live here \u{1F4CB}`);
      spotlight(true);
      let toldCard = false;
      const watchBoard = setInterval(() => {
        if (OS.isOpen('board') && !toldCard) {
          toldCard = true;
          step([['a card', 'for every job', '✅'], ['click mine', '➡️', 'my email', '\u{1F4E9}']], '\u{1F4CB} click my card ➡️ my email');
        }
        const want = !OS.isOpen('board') ? document.querySelector('.icon[data-icon="board"]')
          : document.querySelector('.win[data-app="board"] .bd-card[data-id="c1"]');
        if (want && !want.classList.contains('ob-pulse')) pulse(want);
      }, 400);
      await until(c1Read);
      clearInterval(watchBoard); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(4);
    }

    // (Until Dec 20 he said "read my email" here and lit the Inbox; now his Dogpile card above leads to it.)

    // He stays on until the file is back in his inbox (Josh, Nov 7): open it, clean it, save it, reply with it.
    step([['@grid', 'clean it', '➡️', 'send it back', '\u{1F642}']], `${ico('grid')} clean ➡️ send back`);
    await sleep(3000);
    const doneC1 = () => Work.get('c1').state === 'done';
    const myFile = () => Files.list.find(x => x.defId === 'c1');
    const isC1 = () => { const f = OS.isOpen('grid') && GridApp.current(); return f && f.defId === 'c1'; };
    // 1. Open the file: the attachment, then the toast's Open (or Grid's icon).
    if (!doneC1()) {
      step([['open', 'the file', '#attach']], `${UI.ATTACH} open the file`);
      spotlight(true);
      const watchOpen = setInterval(() => {
        const openBtn = [...document.querySelectorAll('.toast button')].find(b => /^Open$/.test(b.textContent.trim()));
        lit([myFile() ? (openBtn || document.querySelector('.icon[data-icon="grid"]'))
          : !OS.isOpen('inbox') ? document.querySelector('.icon[data-icon="inbox"]')
          : document.querySelector('.win[data-app="inbox"] .attach[data-def="c1"]')
            || document.querySelector(`.win[data-app="inbox"] .mrow[data-id="${(Comms.emails.find(x => x.ticketId === 'c1') || {}).id}"]`)]);
      }, 400);
      await until(() => isC1() || doneC1());
      clearInterval(watchOpen); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(2);
    }
    // 1b. The Grid lesson that used to be Day 2's call (Josh, Nov 11: merged in here, so Day 1 and the demo show real
    // cleaning; the clock is stopped, so there's no rush). Two specific cells, the clearest ones (Josh, Nov 6).
    const rowOf = re => [...document.querySelectorAll('.win[data-app="grid"] .sheet tr')].find(tr => re.test(tr.textContent));   // cells use non-breaking spaces
    // Eli Moss's missing name: double-click the blank and type (his email says who he is).
    const eliBlank = () => { const tr = rowOf(/eli\.moss/); return tr && tr.querySelector('td.k-missing, td.typing'); };
    if (!doneC1() && isC1() && eliBlank()) {
      step([['blank?', '✏️', 'click it', '➡️', 'type']], '✏️ click ➡️ type');
      spotlight(true);
      const watchBlank = setInterval(() => { const td = eliBlank(); if (td && !td.classList.contains('ob-pulse')) pulse(td); }, 400);
      const unlock = lockSheet(eliBlank);
      await until(() => !isC1() || !eliBlank() || doneC1());          // his name is in: the blank is gone
      unlock(); clearInterval(watchBlank); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(3);
      step([['\u{1F44F}', 'nice!']], '\u{1F44F}');
      await sleep(1800);
    }
    // Fay Lin, just below: "Fay Lin - HR" is two things in one cell. Hold, drag to Split, let go.
    // "#hold" = our hold-the-left-click icon (the wheel around a mouse, left button held).
    const fay = () => { const tr = rowOf(/Fay\s+Lin/); return tr && tr.querySelector('td.dirty.k-split'); };
    const splitSlice = () => document.querySelector('.fix-wheel g[data-w="split"]');
    if (!doneC1() && isC1() && fay()) {
      // One click opens the wheel now (Josh, Nov 11); hold-and-drag still works, he just doesn't teach it.
      // "#hold" = our own picture of the wheel (its four colors around a mouse), not a paint palette (Josh, Nov 11).
      step([['colored cell?', '#hold'], ['click it', '➡️', 'pick ✂️ Split']], `${Comms.HOLD_ICON} click it ➡️ pick ✂️`);
      spotlight(true);
      const watchFix = setInterval(() => {
        // The wheel open: its Split slice is what glows, not the cell under it (Josh, Dec 20: it pointed at Category).
        const want = splitSlice() || fay();
        if (want && !want.classList.contains('ob-pulse')) pulse(want);
      }, 150);
      const unlock = lockSheet(fay);
      await until(() => !isC1() || !fay() || doneC1());               // split: the cell is clean
      unlock(); clearInterval(watchFix); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(4);
      step([['\u{1F44F}', 'nice!']], '\u{1F44F}');
      await sleep(1600);
    }
    // Ana Ruiz is on the list twice ("Ruiz, Ana"): the blue cell. Click it, pick Merge (Josh, Nov 11).
    const ana = () => { const tr = rowOf(/Ruiz,\s+Ana/); return tr && tr.querySelector('td.dirty.k-merge'); };
    if (!doneC1() && isC1() && ana()) {
      step([['same person', 'twice?', '\u{1F440}'], ['click the blue one', '➡️', 'pick Merge']], '\u{1F440} blue cell ➡️ Merge');
      spotlight(true);
      // The wheel open: its Merge slice glows, along its own outline (Josh, Dec 20, as for Split).
      const watchMerge = setInterval(() => {
        const want = document.querySelector('.fix-wheel g[data-w="merge"]') || ana();
        if (want && !want.classList.contains('ob-pulse')) pulse(want);
      }, 150);
      const unlock = lockSheet(ana);
      await until(() => !isC1() || !ana() || doneC1());               // merged: the extra row is gone
      unlock(); clearInterval(watchMerge); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(4);
    }
    // 2. Clean the rest: no glow on the sheet (Josh, Nov 8: the red cells are already highlighted). Only if Grid gets
    // closed does its icon glow.
    const clean = () => { const f = myFile(); return f && Files.problems(f.sheet, f.headers) === 0; };
    if (!doneC1() && !clean()) {
      step([['✨', 'now fix the', 'red cells']], '✨ fix the red cells');
      const watchClean = setInterval(() => lit([isC1() ? null : document.querySelector('.icon[data-icon="grid"]')]), 400);
      await until(() => clean() || doneC1());
      clearInterval(watchClean); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(3);
      step([['\u{1F44F}', 'nice!']], '\u{1F44F}');
      await sleep(1600);
    }
    // 3. Save it.
    if (!doneC1() && myFile() && myFile().unsaved) {
      step([['\u{1F4BE}', 'save it']], '\u{1F4BE} save it');
      spotlight(true);
      const watchSave = setInterval(() => lit([document.querySelector('.win[data-app="grid"] [data-save]')]), 400);
      await until(() => !myFile() || !myFile().unsaved || doneC1());
      clearInterval(watchSave); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(3);
      step([['saved!', '\u{1F44D}']], '\u{1F44D}');
      await sleep(1400);
    }
    // 3b. Close Grid (its X, top right), so his email is right there (Josh, Nov 8).
    if (!doneC1() && OS.isOpen('grid')) {
      step([['close it', '✖️']], '✖️ close Grid');
      spotlight(true);
      const watchClose = setInterval(() => lit([document.querySelector('.win[data-app="grid"] .b-close')]), 400);
      await until(() => !OS.isOpen('grid') || doneC1());
      clearInterval(watchClose); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(3);
    }
    // 4. Email it back: his email, Reply, Attach (the file in the list), type, Send. A wrong send keeps him on the line.
    if (!doneC1()) {
      step([['@inbox', '↩️', 'reply', '#attach', 'attach it', '➡️', 'send']], `${ico('inbox')} reply ➡️ ${UI.ATTACH} attach ➡️ send`);
      await guideReply('c1', myFile);
      Sound.ping && Sound.ping(4);
      step([['got it!', '\u{1F64C}']], '\u{1F64C}');
      await sleep(2200);
    }
    // The last line: the Calendar icon, "@ 10:30 AM", a wave (Josh, Nov 6).
    step([['@-calendar', '@ 10:30 AM', '\u{1F44B}']], `${ico('calendar')} @ 10:30 AM \u{1F44B}`);
    await sleep(2600);
    Meeting.hangup();
    await sleep(1500);
    OS.startClock();
    Game.stat('onboarded');
  });
  // ---------- Day 2: the Boss calls and teaches Power BS's +, a second chart on the page, live (Josh, Nov 15) ----------
  // At the start of the day, like Day 1's (Josh, Nov 15: "not make you clean the file", the Boss calls first thing).
  // The raise joke stays: the raise comes with a second chart. He drops yesterday's region chart in Quack: open it,
  // click + (after Pie), "Same data", drag Status onto it, save, send it to him in Quack. Nothing to clean: it's
  // yesterday's data. (It taught Snip until Nov 15; Snip is now a plain afternoon Quack ask, snipGuide below.)
  const yesterdaysChart = () => {
    // Yesterday's chart for him, else any chart you saved, else one of his own from his Day 1 file (Josh, Nov 13:
    // with no chart, the lesson pointed at an empty Power BS).
    const dashes = Files.list.filter(f => f.kind === 'dash');
    return dashes.filter(f => f.ticketId === 't1').pop() || dashes.pop() || bossChart();
  };
  const day2 = script(async () => {
    await sleep(2500);
    OS.stopClock();
    if (!(await ring('Quick call', true))) return;            // nothing else is clickable until you answer (Josh, Nov 11)
    started = true;
    Game.stat('day2Call');
    await sleep(900);
    step([['\u{1F389}', 'congrats on', 'the raise!', '\u{1F4B8}']], '\u{1F389} \u{1F4B8}');
    await sleep(2800);
    step([['with the raise', 'comes...', '➕', 'a second chart', '\u{1F513}']], '\u{1F513} ➕ a second chart');
    await sleep(3000);
    step([['@insight', 'by Status', 'too'], ['next to', 'your region chart', '\u{1F4CA}\u{1F4CA}', 40]], '\u{1F4CA}\u{1F4CA} Status next to your region chart');
    await sleep(3200);

    step([['minimize this window', '↗️']], '');
    await until(() => document.querySelector('.win[data-app="meeting"] .b-min'));
    pulse(document.querySelector('.win[data-app="meeting"] .b-min'));
    spotlight(true);
    await until(() => !OS.isVisible('meeting'));
    unpulse(); spotlight(false);

    QuackApp.lockTo('boss');
    const ins = s => document.querySelector(`.win[data-app="insight"] ${s}`);
    // 1. Open yesterday's chart: he drops it in Quack; click it and it opens in Power BS.
    const dash = yesterdaysChart();
    if (dash) Comms.quack('boss', [['this one', '\u{1F447}']], { files: [dash.id] });
    // However Power BS gets opened (his file in Quack, or its desktop icon), it shows that chart, never a blank report,
    // until the + makes room for the second one.
    const showChart = setInterval(() => {
      if (!Meeting.current || Meeting.current.ended || InsightApp.slotCount() > 1) { clearInterval(showChart); return; }
      if (!dash || !OS.isOpen('insight')) return;
      const cur = InsightApp.current && InsightApp.current();
      if (!cur || !cur.chart) OS.open('insight', dash.id);
    }, 400);
    if (dash && !OS.isOpen('insight')) {
      step([['open', 'your chart', '\u{1F4CA}']], '\u{1F4CA} open your chart');
      spotlight(true);
      const watchChart = setInterval(() => {
        const w = document.querySelector('.win[data-app="quack"]');
        lit([!w || !OS.isFocused('quack') ? document.querySelector('.icon[data-icon="quack"]') : w.querySelector(`[data-open="${dash.id}"]`)]);
      }, 400);
      await until(() => OS.isOpen('insight'));
      clearInterval(watchChart); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(2);
    }
    // 2. The +, at the end of Bar / Line / Pie (Josh, Nov 15: "a little plus", "Add a new chart" on hover).
    const back = () => (OS.isVisible('insight') ? null : document.querySelector('.icon[data-icon="insight"]'));
    step([['click', '➕', 'after Pie'], ['add a chart', 40]], '➕ click + (after Pie)');
    spotlight(true);
    let watch = setInterval(() => lit([back() || InsightApp.addBtn()]), 400);
    await until(() => InsightApp.slotCount() > 1);
    clearInterval(watch); unpulse();
    Sound.ping && Sound.ping(2);
    // 3. Its data: the same as the region chart ("Same data"; another file picked: File ▸ Connect to that one).
    const srcDef = dash && dash.defId;
    const srcFile = () => Files.list.filter(f => f.kind === 'xlsx' && !f.export && f.defId === srcDef).pop();
    step([['same data', '\u{1F50C}']], '\u{1F50C} Same data');
    watch = setInterval(() => {
      const picker = [...document.querySelectorAll('.modal')].find(m => m.querySelector('.pick-list'));
      if (picker) { const f = srcFile(); lit([f && picker.querySelector(`tr[data-id="${f.id}"]`), picker.querySelector('.modal-btns .primary')]); return; }
      if (back()) { lit([back()]); return; }
      const menu = ins('[data-menu]');
      lit([ins('.ins-vis.sel [data-vsame]') || ins('.ins-vis.sel [data-vconnect]') || (menu && menu.classList.contains('open') ? ins('[data-connect]') : ins('[data-menu] .menu-title'))]);
    }, 400);
    await until(() => InsightApp.connDef() && (!srcDef || InsightApp.connDef() === srcDef));
    clearInterval(watch); unpulse();
    // 4. Status onto it.
    step([['drag', 'Status', 'onto it', '\u{1F449}']], '\u{1F449} drag Status onto it');
    watch = setInterval(() => lit([back() || [...document.querySelectorAll('.win[data-app="insight"] .chip')].find(c => c.textContent.trim() === 'Status')]), 400);
    await until(() => InsightApp.chartCount() > 1);
    clearInterval(watch); unpulse(); spotlight(false);
    Sound.ping && Sound.ping(3);
    step([['\u{1F44F}', 'nice!']], '\u{1F44F}');
    await sleep(1600);
    // 5. Save, and send it to him in Quack (the call's own ask: no task, never graded; js/day.js 'youSaid').
    step([['\u{1F4BE}', 'save it', '➡️', '@quack', 'send it', 'to me', '#attach']], `\u{1F4BE} ➡️ ${ico('quack')} ${UI.ATTACH} send it to me`);
    const page = () => Files.list.filter(f => f.kind === 'dash' && f.slots && f.slots.length > 1).pop();
    spotlight(true);
    watch = setInterval(() => lit([back() || ins('.tb-save')]), 400);
    await until(() => page() || Game.stats.pageSentBoss);
    clearInterval(watch); unpulse();
    watch = setInterval(() => {
      const mine = page();
      const picker = [...document.querySelectorAll('.modal')].find(m => m.querySelector('.pick-list'));
      if (picker) { lit([mine && picker.querySelector(`tr[data-id="${mine.id}"]`), picker.querySelector('.modal-btns .primary')]); return; }
      const w = document.querySelector('.win[data-app="quack"]');
      const comp = w && OS.isFocused('quack') && w.querySelector('.compose');
      lit([!comp ? document.querySelector('.icon[data-icon="quack"]')
        : !comp.querySelector('.att-chip') ? comp.querySelector('.attach-btn')
        : comp.querySelector('.send-btn').disabled ? comp.querySelector('.mash')
        : comp.querySelector('.send-btn')]);
    }, 400);
    await until(() => Game.stats.pageSentBoss);
    clearInterval(watch); unpulse(); spotlight(false);
    Sound.ping && Sound.ping(4);
    step([['got it!', '\u{1F64C}']], '\u{1F64C}');
    await sleep(2200);
    Meeting.hangup();
    await sleep(1500);
    OS.startClock();
    Game.stat('taught_page');
    Game.stat('day2Taught');
  });

  // ---------- Day 2 afternoon: the Boss's Snip ask (Josh, Nov 15: "Snip is pretty basic and easy", so not a call) ----------
  // He Quacks "need a pic of your chart" with the how-to picture (js/day.js snipAsk). This points the way: with a chart
  // in Power BS, a big glowing aura round the tray's ✂ Snip and a blue pill "click Snip" (Josh, Nov 13: the button was
  // too hard to find); once Snip is on, the chart gets a dashed outline and "drag a box around this". Until he has it.
  async function snipGuide() {
    const snipBtn = () => document.getElementById('snip-btn');
    // Mockup B (Josh, Nov 13: "really hard to find where he's telling me to snip"): with the chart on screen, the
    // screen dims round the Snip button and a blue pill above it says "click Snip"; once Snip is on, the chart gets a
    // dashed outline and a pill under it: "drag a box around this". Both live in the snip layer or vanish with it.
    let offSnipPill = null, offDragPill = null, outline = null;
    const clearPointers = () => {
      if (offSnipPill) { offSnipPill(); offSnipPill = null; }
      if (offDragPill) { offDragPill(); offDragPill = null; }
      if (outline) { outline.remove(); outline = null; }
    };
    const mySnips = () => Files.list.filter(f => f.kind === 'png' && f.snip && f.snip.source !== 'incoming');
    const finished = () => Game.over || Game.stats.snipSentBoss || mySnips().some(goodSnip);
    const watchPointers = setInterval(() => {
      if (finished()) { clearInterval(watchPointers); clearPointers(); return; }
      const layer = document.getElementById('snip-layer'), canvas = OS.isVisible('insight') && InsightApp.canvasEl();
      if (layer && canvas) {
        if (offSnipPill) { offSnipPill(); offSnipPill = null; }
        if (!outline || !outline.isConnected) {
          outline = document.createElement('div'); outline.className = 'ob-outline'; layer.appendChild(outline);
          offDragPill = pointPill(canvas, 'drag a box around this ⬆', true, layer);
        }
        const s = OS.stage.getBoundingClientRect(), r = canvas.getBoundingClientRect();
        Object.assign(outline.style, { left: (r.left - s.left) / OS.scale - 4 + 'px', top: (r.top - s.top) / OS.scale - 4 + 'px',
          width: r.width / OS.scale + 2 + 'px', height: r.height / OS.scale + 2 + 'px' });
        return;
      }
      if (outline) { outline = null; offDragPill && offDragPill(); offDragPill = null; }   // went with the layer
      if (canvas && !layer && snipBtn()) {
        if (!offSnipPill) offSnipPill = pointPill(snipBtn(), '✂ click Snip ⬇', false, OS.stage, true);   // no dimming: it isn't a call
      } else if (offSnipPill) { offSnipPill(); offSnipPill = null; }
    }, 200);
    while (!finished()) await sleep(400);
  }
  // (The old Day 2 lesson, kept until Josh has played the new one: Sprintly's intro and the wheel on the v8 list.)
  const day2Old = script(async () => {
    step([['minimize this window', '↗️']], '');

    // Sprintly, the task board: out of the game for now (Josh, Nov 9), so its icon isn't on the desktop and this step
    // never runs. (When it is: its icon glows; open it, or wait a bit and he moves on.)
    if (document.querySelector('.icon[data-icon="board"]')) {
      step([['@board', 'this is where', 'your tasks live', '\u{1F4CB}']], `${ico('board')} your tasks live here \u{1F4CB}`);
      spotlight(true);
      const watchBoard = setInterval(() => lit([OS.isOpen('board') ? null : document.querySelector('.icon[data-icon="board"]')]), 400);
      const t0 = Date.now();
      await until(() => OS.isOpen('board') || Date.now() - t0 > 30000);
      clearInterval(watchBoard); unpulse(); spotlight(false);
      if (OS.isOpen('board')) {
        Sound.ping && Sound.ping(2);
        step([['a card', 'for every task', '✅'], ['click one', '➡️', 'its email', 40]], '\u{1F4CB} a card for every task');
        await sleep(3800);
      }
    }

    // His email first; once it's open, "now open the file" (Josh, Nov 6).
    step([['@inbox', 'open my email', '\u{1F4E9}']], `${ico('inbox')} open my email`);
    const isC3 = () => { const f = OS.isOpen('grid') && GridApp.current(); return f && f.defId === 'c3'; };
    let toldFile = false;
    const watchOpen = setInterval(() => {
      // Read, or open on screen (the Inbox's "Mark as read: Never" setting keeps it unread).
      const mailRead = (() => { const m = Comms.emails.find(x => x.ticketId === 'c3'); return m && (!m.unread || (m.attachments || []).some(d => document.querySelector(`.win[data-app="inbox"] .attach[data-def="${d}"]`))); })();
      if (mailRead && !toldFile) { toldFile = true; step([['now', 'open the file', '#attach']], `${UI.ATTACH} now open the file`); }
      const mine = Comms.emails.find(x => x.ticketId === 'c3');
      const row = mine && document.querySelector(`.win[data-app="inbox"] .mrow[data-id="${mine.id}"]`);
      const got = Files.list.some(x => x.defId === (Work.get('c3').files || [])[0]);
      const openBtn = [...document.querySelectorAll('.toast button')].find(b => /^Open$/.test(b.textContent.trim()));
      // Never lost (Josh, Nov 9): the Inbox closed, minimized or behind something = its desktop icon glows again; the
      // Inbox in front but his email not the one open (you clicked another email, or away) = his email's row glows
      // again; his email open = the attachment glows.
      const att = document.querySelector(`.win[data-app="inbox"] .attach[data-def="${(Work.get('c3').files || [])[0]}"]`);
      const want = got ? (openBtn || document.querySelector('.icon[data-icon="grid"]'))
        : !OS.isOpen('inbox') || !OS.isFocused('inbox') ? document.querySelector('.icon[data-icon="inbox"]')
        : att || row;
      if (want && !want.classList.contains('ob-pulse')) pulse(want);
    }, 400);
    await until(isC3);
    clearInterval(watchOpen); unpulse(); spotlight(false);
    Sound.ping && Sound.ping(2);

    // Two specific cells, the clearest ones (Josh, Nov 6: the first colored cell was hard to read).
    const sheetTd = sel => document.querySelector('.win[data-app="grid"] .sheet ' + sel);
    const rowOf = re => [...document.querySelectorAll('.win[data-app="grid"] .sheet tr')].find(tr => re.test(tr.textContent));   // cells use non-breaking spaces
    // 1. Eli Moss's missing name: double-click the blank and type (his email says who he is).
    const eliBlank = () => { const tr = rowOf(/eli\.moss/); return tr && tr.querySelector('td.k-missing, td.typing'); };
    if (eliBlank()) {
      step([['blank?', '✏️', 'double-click', '➡️', 'type']], '✏️ double-click ➡️ type');
      spotlight(true);
      const watchBlank = setInterval(() => { const td = eliBlank(); if (td && !td.classList.contains('ob-pulse')) pulse(td); }, 400);
      await until(() => !isC3() || !eliBlank());          // his name is in: the blank is gone
      clearInterval(watchBlank); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(3);
      step([['\u{1F44F}', 'nice!']], '\u{1F44F}');
      await sleep(1800);
    }
    // 2. Fay Lin, just below: "Fay Lin - HR" is two things in one cell. Hold, drag to Split, let go.
    const fay = () => { const tr = rowOf(/Fay\s+Lin/); return tr && tr.querySelector('td.dirty.k-split'); };
    if (fay()) {
      // "#hold" = our hold-the-left-click icon (the wheel around a mouse, left button held).
      step([['new colors!', '\u{1F3A8}'], ['#hold', 'hold LEFT click', '➡️', 'drag to ✂️', '➡️', 'let go']], `${Comms.HOLD_ICON} hold left click ➡️ drag to ✂️`);
      spotlight(true);
      const watchFix = setInterval(() => { const td = fay(); if (td && !td.classList.contains('ob-pulse')) pulse(td); }, 400);
      await until(() => !isC3() || !fay());               // split: the cell is clean
      clearInterval(watchFix); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(4);
    }

    step([['you can', 'figure it out', 'from here', '\u{1F60E}\u{1F44B}']], '\u{1F60E} you got this');
    await sleep(3500);
    Meeting.hangup();
    await sleep(1500);
    OS.startClock();
    Game.stat('day2Taught');
  });
  // ---------- Day 1: you sent the Boss the sheet instead of a chart (Josh, Nov 8) ----------
  // A minute later he calls and walks you through Insight, like the Grid call: open it, connect to your file, drag the
  // field onto the canvas, his color, save the dashboard, reply with it. The clock stops for the call.
  const insight = script(async () => {
    const t = Work.get('t1');
    if (!t || t.state !== 'open') return;
    if (!(await ring('Quick call'))) return;
    started = true;
    Game.stat('insightCall');
    await sleep(900);
    step([['got the', 'spreadsheet', '\u{1F44D}'], ['but I need', 'a chart', '\u{1F4CA}']], '\u{1F4CA} a chart');
    await sleep(2800);
    step([['let me', 'show you', '@insight', '\u{1F642}']], `${ico('insight')} let me show you`);
    await sleep(2400);

    step([['minimize this window', '↗️']], '');
    await until(() => document.querySelector('.win[data-app="meeting"] .b-min'));
    pulse(document.querySelector('.win[data-app="meeting"] .b-min'));
    spotlight(true);
    await until(() => !OS.isVisible('meeting'));
    unpulse(); spotlight(false);

    const done = () => t.state === 'done';
    const W = () => document.querySelector('.win[data-app="insight"]');
    const ws = () => InsightApp.dump();
    const src = () => Files.list.find(x => x.defId === t.correct && x.kind === 'xlsx');
    const fieldName = Tickets.fieldName(t.spec);
    // A step: say it, light what `want()` returns every 0.4 s until `ok()`.
    const guide = async (bubble, mini, want, ok) => {
      if (done() || ok()) return;
      step(bubble, mini);
      spotlight(true);
      const iv = setInterval(() => lit(want()), 400);
      await until(() => ok() || done());
      clearInterval(iv); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(2);
    };
    // 1. Open Insight.
    await guide([['open', '@insight']], `${ico('insight')} open Power BS`, () => [document.querySelector('.icon[data-icon="insight"]')], () => OS.isOpen('insight'));
    // 2. Connect to your cleaned file (the big button or File menu; then the file in the list + Connect).
    await guide([['\u{1F50C}', 'connect to', 'your file']], '\u{1F50C} connect to your file', () => {
      const picker = [...document.querySelectorAll('.modal')].find(m => m.querySelector('.pick-list'));
      const f = src();
      if (picker) return [f && picker.querySelector(`tr[data-id="${f.id}"]`), picker.querySelector('.modal-btns .primary')];
      const w = W();
      return [w && w.querySelector('[data-bigconnect]')];
    }, () => !!ws().conn);
    // 3. Drag the field onto the canvas.
    await guide([['drag', fieldName, '➡️', 'onto the chart']], `drag ${fieldName} ➡️ chart`, () => {
      const w = W();
      return w ? [w.querySelector(`.chip[data-field="${t.spec.group}"]`), w.querySelector('[data-canvas]')] : [];
    }, () => ws().chart && ws().chart.group === t.spec.group);
    // 4. Bar (dropping a field makes a bar already; only if you changed it).
    await guide([['\u{1F4CA}', t.spec.type, 'chart']], `\u{1F4CA} ${t.spec.type}`, () => { const w = W(); return [w && w.querySelector(`[data-type="${t.spec.type}"]`)]; },
      () => ws().chart && ws().chart.type === t.spec.type);
    // 5. His color.
    await guide([['\u{1F3A8}', t.spec.color]], `\u{1F3A8} ${t.spec.color}`, () => { const w = W(); return [w && w.querySelector(`.swatch[data-color="${t.spec.color}"]`)]; },
      () => ws().chart && ws().chart.color === t.spec.color);
    step([['\u{1F44F}', 'nice!']], '\u{1F44F}');
    await sleep(1600);
    // 6. Save the dashboard.
    const dash = () => Files.list.filter(x => x.kind === 'dash' && x.ticketId === t.id).slice(-1)[0];
    await guide([['\u{1F4BE}', 'save it']], '\u{1F4BE} save it', () => { const w = W(); return [w && w.querySelector('.tb-save')]; }, () => !!dash());
    // 7. Reply to his email with the dashboard.
    if (!done()) {
      step([['@inbox', '↩️', 'reply', '#attach', 'attach the', 'sprintboard', '➡️', 'send']], `${ico('inbox')} reply ➡️ ${UI.ATTACH} sprintboard ➡️ send`);
      await guideReply(t.id, dash);
      step([['\u{1F64C}', 'perfect']], '\u{1F64C}');
      await sleep(2200);
    }
    Meeting.hangup();
    await sleep(1500);
    OS.startClock();
  });
  // ---------- Day 4: the chart came back with no highlight, or the wrong one (Josh, Nov 9) ----------
  // Like the Insight call: a minute later he calls and walks you through it. Open Power BS with your chart, click the
  // biggest bar, save, reply with it. The clock stops for the call.
  const highlight = tid => script(async () => {
    const t = Work.get(tid);
    if (!t || t.state !== 'open') return;
    if (!(await ring('Quick call'))) return;
    started = true;
    Game.stat('highlightCall');
    await sleep(900);
    step([['got the', 'chart', '\u{1F44D}'], ['but which one', 'is our best?', '\u{1F3C6}']], '\u{1F3C6} which one?');
    await sleep(2800);
    step([['let me', 'show you', '\u{1F642}']], `${ico('insight')} let me show you`);
    await sleep(2200);

    step([['minimize this window', '↗️']], '');
    await until(() => document.querySelector('.win[data-app="meeting"] .b-min'));
    pulse(document.querySelector('.win[data-app="meeting"] .b-min'));
    spotlight(true);
    await until(() => !OS.isVisible('meeting'));
    unpulse(); spotlight(false);

    const done = () => t.state === 'done';
    const W = () => document.querySelector('.win[data-app="insight"]');
    const ws = () => InsightApp.dump();
    const mine = () => !!(ws().conn && ws().conn.ticketId === t.id && ws().chart);
    const dashes = () => Files.list.filter(x => x.kind === 'dash' && x.ticketId === t.id);
    const guide = async (bubble, mini, want, ok) => {
      if (done() || ok()) return;
      step(bubble, mini);
      spotlight(true);
      const iv = setInterval(() => lit(want()), 400);
      await until(() => ok() || done());
      clearInterval(iv); unpulse(); spotlight(false);
      Sound.ping && Sound.ping(2);
    };
    // 1. Power BS, with the chart you sent him on it.
    await guide([['open', '@insight']], `${ico('insight')} open Power BS`, () => [document.querySelector('.icon[data-icon="insight"]')], () => OS.isOpen('insight'));
    await guide([['open', 'your chart', '\u{1F4C2}']], '\u{1F4C2} open your chart', () => {
      const picker = [...document.querySelectorAll('.modal')].find(m => m.querySelector('.pick-list'));
      const f = dashes().slice(-1)[0];
      if (picker) return [f && picker.querySelector(`tr[data-id="${f.id}"]`), picker.querySelector('.modal-btns .primary')];
      const w = W();
      if (!w) return [document.querySelector('.icon[data-icon="insight"]')];
      return [w.querySelector('[data-bigopen]') || w.querySelector('.menu.open [data-open]') || w.querySelector('[data-menu] .menu-title')];
    }, mine);
    // 2. Click the biggest one.
    await guide([['click', 'the biggest bar', '\u{1F446}']], '\u{1F446} click the biggest bar', () => [InsightApp.bestMark()], () => mine() && !!ws().chart.hiMax);
    step([['\u{1F3C6}', 'that one!']], '\u{1F3C6}');
    await sleep(1600);
    // 3. Save it (a new file, with the highlight on it).
    const good = () => dashes().filter(x => x.chart && x.chart.hiMax).slice(-1)[0];
    await guide([['\u{1F4BE}', 'save it']], '\u{1F4BE} save it', () => { const w = W(); return [w && w.querySelector('.tb-save')]; }, () => !!good());
    // 4. Reply to his email with it.
    if (!done()) {
      step([['@inbox', '↩️', 'reply', '#attach', 'attach the', 'new one', '➡️', 'send']], `${ico('inbox')} reply ➡️ ${UI.ATTACH} the new one ➡️ send`);
      await guideReply(t.id, good);
      step([['\u{1F64C}', 'perfect']], '\u{1F64C}');
      await sleep(2200);
    }
    Meeting.hangup();
    await sleep(1500);
    OS.startClock();
  })();

  // ---------- Day 5: after the review, the Boss calls and adds you to the secret channel (Josh, Nov 9) ----------
  // A short call: no steps to do. When he hangs up (or you never answer), `then` opens the channel for you.
  const afterReview = then => script(async () => {
    try {
      // Not answered in 20 seconds: he gives up and just adds you (the channel must still open).
      const giveUp = setTimeout(() => { const c = Meeting.current; if (c && c.def.scripted && !c.joined) Meeting.hangup(); }, 20000);
      const ok = await ring('Quick call');
      clearTimeout(giveUp);
      if (ok) {
        started = true;
        Game.stat('afterReviewCall');
        await sleep(900);
        step([['so', 'that', 'happened', '\u{1F62C}']], '\u{1F62C}');
        await sleep(2800);
        step([['adding you', 'to a channel', '\u{1F92B}'], ["don't", 'tell Pat', 40]], `${ico('quack')} adding you to a channel \u{1F92B}`);
        await sleep(3600);
        Meeting.hangup();
        await sleep(1500);
      }
    } finally { OS.startClock(); then(); }
  })();
  // No sprintboard of yours to send: the Boss's own, from his Day 1 "Report formatting" file and his ask.
  function bossChart() {
    const t = Work.get('t1');
    if (!t || !t.correct) return null;
    // Clean (Josh, Nov 13): your cleaned copy of his file if you have one, else a fresh copy he cleaned himself.
    const src = Files.list.find(f => f.kind === 'xlsx' && !f.export && f.defId === t.correct && f.saved && Files.problems(f.saved, f.savedHeaders) === 0)
      || Files.cleanUp(Files.download(t.correct));
    const s = t.spec || {};
    return Files.saveDash({ ticketId: 't1', defId: t.correct, srcId: src.id, srcName: src.name, clean: true,
      chart: { group: s.group != null ? s.group : 0, type: s.type || 'bar', color: s.color || 'blue', excluded: (s.filters || []).slice(), style: {} } });
  }
  // Day 2's afternoon snip for the Boss: a chart of yours, all of it (Josh, Nov 12; with two charts on the page, a box
  // round the whole page counts).
  function goodSnip(f) {
    const s = f && f.snip;
    return !!s && s.source === 'chart' && !!s.whole;
  }
  return { run, day2, snipGuide, insight, highlight, afterReview, goodSnip };
})();
