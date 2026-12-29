// Focus mode, level 1 "flow" (Josh, Nov 9; on trial). No button: steady work in a work app (Grid, Insight, PreQueL,
// Slidewinder) fills the Focus gauge under the meters. Full = flow: the screen edges darken, the work window glows,
// Quack and mail pings soften to a quiet tick and toasts fade back, and what arrives meanwhile piles up. Stop working
// and it fades quietly; switch to another app, or a call / meeting cuts in, and it shatters, then the pile lands.
// From Day 2 (Day 1 is the scripted demo). ?focus=off turns it off.
const Focus = (() => {
  const OFF = /[?&]focus=off\b/.test(location.search);
  const WORK = ['grid', 'insight', 'warehouse', 'slides'];
  const stage = document.getElementById('stage');
  const veil = document.createElement('div');
  veil.id = 'focus-veil';
  stage.appendChild(veil);
  const hud = document.getElementById('hud');
  const gauge = document.createElement('div');
  gauge.className = 'focus-gauge';
  gauge.innerHTML = '<span class="fg-name">Focus</span><div class="fg-track"><div class="fg-fill"></div></div><span class="fg-state"></span>';
  if (hud) hud.appendChild(gauge);

  let level = 0, flow = false, lastWork = 0, pile = { quack: 0, mail: 0 }, glowWin = null, taught = false, slowed = false;
  const FLOW_SLOW = 1.5;
  const on = () => !OFF && Game.day >= 2 && !Game.over && !Game.paused;
  const workWin = () => { const id = OS.openIds().find(k => OS.isFocused(k)); return id && WORK.includes(id) ? id : null; };

  // A click or key inside a work window only keeps the gauge from draining; it never fills it (Josh, Nov 15: clicking
  // on nothing, or flipping between two colors in Power BS, filled it fast).
  const nudge = e => {
    if (!on()) return;
    const w = e.target.closest && e.target.closest('.win');
    if (!w || !WORK.includes(w.dataset.app)) return;
    lastWork = performance.now();
  };
  stage.addEventListener('pointerdown', nudge, true);
  document.addEventListener('keydown', nudge, true);
  // What fills it: real progress, as the work apps record it. Fixes can't be repeated (each cell is fixed once);
  // the things you could do over and over (drop the same field, re-save, re-connect) count once per few seconds.
  const PROGRESS = {
    cellsCleaned: 0.12, headersFixed: 0.12, rowsDeleted: 0.1, colsDeleted: 0.1, columnsCleaned: 0.1, sheetsCleaned: 0.2, dotsConnected: 0.08,
    saves: 0.12, fieldsDropped: 0.15, connects: 0.15, dashSaves: 0.15, highlights: 0.1, chartsAdded: 0.15, exports: 0.15,
    queries: 0.15, whConnects: 0.1, whExports: 0.15, slidePastes: 0.15, deckSaves: 0.15
  };
  const ONCE = new Set(['cellsCleaned', 'headersFixed', 'rowsDeleted', 'colsDeleted', 'columnsCleaned', 'sheetsCleaned', 'dotsConnected']);
  const lastGain = {};
  Game.on('stat', k => {
    if (!on() || !PROGRESS[k] || !workWin()) return;
    const now = performance.now();
    if (!ONCE.has(k) && now - (lastGain[k] || 0) < 4000) return;   // a repeatable action: once per 4 seconds
    lastGain[k] = now;
    lastWork = now;
    level = Math.min(1, level + PROGRESS[k]);
  });

  setInterval(() => {
    if (!on()) { if (flow) leave(false); level = 0; draw(); return; }
    const idle = performance.now() - lastWork;
    if (flow && !workWin()) return leave(true);                  // you went somewhere else: shatter
    if (idle > 3500) level = Math.max(0, level - 0.04);           // stopped working: drains quietly
    if (!flow && level >= 1) enter();
    if (flow && level <= 0.35) leave(false);
    draw();
  }, 250);

  function draw() {
    gauge.style.setProperty('--f', level);
    gauge.classList.toggle('flow', flow);
    gauge.style.display = OFF || Game.day < 2 ? 'none' : '';
    veil.style.opacity = flow ? 0.25 + level * 0.55 : level * 0.25;
    gauge.querySelector('.fg-state').textContent = flow ? (pile.quack + pile.mail ? `${pile.quack + pile.mail} waiting` : 'flow') : '';
  }
  function enter() {
    flow = true;
    pile = { quack: 0, mail: 0 };
    stage.classList.add('in-flow');
    glowWin = document.querySelector(`.win[data-app="${workWin()}"]`);
    if (glowWin) glowWin.classList.add('focus-glow');
    Sound.focusIn();
    Game.stat('flows');
    // Time slows a bit while you're in flow (Josh, Nov 9): game minutes take 1.5x as long. Only from normal speed
    // (never during autoplay or another slowdown).
    if (OS.speed === OS.NORMAL_SPEED) { OS.setSpeed(OS.NORMAL_SPEED * FLOW_SLOW); slowed = true; }
    if (!taught && !Game.stats.focusTaught) {                    // one plain line the first time (first use is never a joke)
      taught = true; Game.stats.focusTaught = 1;
      OS.toast('\u{1F3AF}<div><b>Focus</b><br>Keep working: the noise fades.<br><small>Switching apps breaks it.</small></div>', { timeout: 4500 });
    }
  }
  function leave(shatter) {
    if (!flow) return;
    flow = false;
    stage.classList.remove('in-flow');
    if (slowed && OS.speed === OS.NORMAL_SPEED * FLOW_SLOW) OS.setSpeed(OS.NORMAL_SPEED);
    slowed = false;
    if (glowWin) glowWin.classList.remove('focus-glow');
    glowWin = null;
    if (shatter) {
      level = 0.3;
      Sound.shatter();
      veil.classList.remove('crack'); void veil.offsetWidth; veil.classList.add('crack');
    }
    // The pile lands.
    const n = pile.quack + pile.mail;
    if (n) {
      if (pile.quack) Sound.quack();
      OS.toast(`\u{1F4EC}<div><b>While you were focused:</b><br>${pile.quack ? pile.quack + ' Quack ' : ''}${pile.quack && pile.mail ? '+ ' : ''}${pile.mail ? pile.mail + ' email' + (pile.mail > 1 ? 's' : '') : ''}</div>`, { timeout: 4000 });
    }
    pile = { quack: 0, mail: 0 };
    draw();
  }

  // Called where a ping would sound: true = held (a quiet tick instead), false = notify as usual.
  function absorb(kind) {
    if (!flow) return false;
    pile[kind === 'mail' ? 'mail' : 'quack']++;
    Sound.focusTick();
    draw();
    return true;
  }
  // A call or a meeting starting: it cuts straight through.
  function interrupt() { if (flow) leave(true); else level = Math.min(level, 0.3); }

  return { absorb, interrupt, get flow() { return flow; }, get level() { return level; } };
})();
