// Forced IT updates (Day 3): "Your computer will restart in 30:00." Every Postpone is shorter than the last
// (1 hour, 10 minutes, 1 minute), then both buttons say Restart now. At zero every window closes, unsaved
// Grid work is kept (Josh, Nov 12; it used to be lost), and the update screen lies about how done it is.
const Updates = (() => {
  const POSTPONE = [60, 10, 1];
  const NAMES = ['1 hour', '10 minutes', '1 minute'];
  const state = { due: null, postpones: 0, done: false };
  let box = null;
  const stage = document.getElementById('stage');

  const left = () => state.due - OS.minutes;
  const clock = m => m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:00` : `${m}:00`;

  function schedule(inMinutes = 30) {
    Object.assign(state, { due: OS.minutes + inMinutes, postpones: 0, done: false });
    Sound.ding();
    draw();
  }

  function draw() {
    if (state.due == null || state.done || Game.over) { if (box) box.remove(); box = null; return; }
    if (!box) {
      box = document.createElement('div');
      box.className = 'upd win bevel-out';
      stage.appendChild(box);
      box.addEventListener('click', onClick);
    }
    const m = Math.max(0, left()), canWait = state.postpones < POSTPONE.length;
    box.innerHTML = `<div class="titlebar"><span class="t-text">Updates from IT</span></div>
      <div class="upd-body"><div class="upd-icon">\u{1F504}</div>
        <div>Your computer will restart in<div class="upd-time">${clock(m)}</div><small>Save your work.</small></div></div>
      <div class="upd-btns"><button class="bevel-btn" data-a="now">Restart now</button>
        <button class="bevel-btn" data-a="${canWait ? 'later' : 'now'}">${canWait ? 'Postpone ' + NAMES[state.postpones] : 'Restart now'}</button></div>`;
    box.classList.toggle('urgent', m <= 3);
  }

  function onClick(e) {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    Sound.click();
    if (b.dataset.a === 'later') {
      state.due += POSTPONE[state.postpones++];
      Game.stat('postpones');
      draw();
    } else restart();
  }

  OS.onMinute(() => {
    if (state.due == null || state.done || Game.over) return;
    if (left() <= 0) {
      if (Meeting.current && Meeting.current.joined && !Meeting.current.ended) state.due = OS.minutes + 1;   // waits for the call to end
      else return restart();
    }
    draw();
  });

  const sleep = ms => new Promise(r => { const t0 = Date.now(); const k = () => (Game.paused ? setTimeout(k, 200) : Date.now() - t0 >= ms ? r() : setTimeout(k, 100)); k(); });

  async function restart() {
    if (state.done) return;
    state.done = true;
    draw();
    // Unsaved Grid work is kept, still unsaved (Josh, Nov 12 annoyance check: losing real cleaning was the one place
    // the joke was on the player). Recovery surprises everyone, IT included (the toast below).
    const lost = Files.list.filter(f => f.unsaved && f.saved).length;
    if (lost) Game.stat('unsavedRecovered', lost);
    OS.openIds().forEach(id => OS.close(id));
    Game.stat('restarts');

    const scr = document.createElement('div');
    scr.className = 'upd-screen';
    scr.innerHTML = `<div class="upd-spin"></div><div class="upd-msg">Working on updates <b data-p>0%</b> complete.</div>
      <div class="upd-sub" data-s>Don't turn off your computer.</div>`;
    stage.appendChild(scr);
    const p = scr.querySelector('[data-p]'), sub = scr.querySelector('[data-s]');
    OS.skip(20);                                   // the update takes a while
    for (let i = 0; i <= 99; i += 3 + Math.floor(Math.random() * 9)) { p.textContent = i + '%'; await sleep(140); }
    p.textContent = '99%';
    await sleep(2600);
    sub.textContent = 'This is taking longer than usual.';
    Game.stat('lyingBars');
    await sleep(2600);
    sub.textContent = 'Still 99%. Please stay at your desk.';
    await sleep(2200);
    p.textContent = '100%';
    await sleep(700);
    scr.classList.add('black');
    scr.innerHTML = '<div class="upd-msg">Restarting...</div>';
    await sleep(1600);
    scr.innerHTML = '<div class="upd-msg">Welcome</div>';
    await sleep(1200);
    scr.remove();
    if (Game.over) return;
    Comms.email({ from: 'it', subj: 'Updates installed successfully', body: [['updates', 'installed', '✅', 50], [70, "what's new:", 'the clock', 'is 2px wider', 40], [60, 'more updates', 'tomorrow', 50]] });
    if (lost) OS.toast(`<b>Grid Document Recovery</b><br>Recovered ${lost} of ${lost} unsaved file${lost > 1 ? 's' : ''}.<br><small>This has never happened before. Save it now.</small>`, { timeout: 7000 });
  }

  function dump() { return { ...state }; }
  function load(d) { Object.assign(state, d); draw(); }
  return { schedule, restart, dump, load, get state() { return state; } };
})();
