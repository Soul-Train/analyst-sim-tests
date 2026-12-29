// The three corporate meters, top right. Hopeful, beautiful, meaningless.
const HUD = (() => {
  const LABELS = { impact: 'Impact', velocity: 'Velocity', synergy: 'Synergy' };
  const el = document.createElement('div');
  el.id = 'hud';
  // Your ID badge sits above the meters: name + current title (minor promotions change it).
  el.innerHTML = `<div class="id-badge" data-badge>
      <div class="idb-clip"></div>
      <div class="idb-photo">\u{1F642}</div>
      <div class="idb-text"><div class="idb-name">You</div><div class="idb-title" data-title></div></div>
    </div>` + Object.keys(LABELS).map(k => `
    <div class="meter-card" data-k="${k}">
      <div class="m-top"><span class="m-title">${LABELS[k]}</span><span class="m-chip"></span><span class="m-val">0</span></div>
      <div class="m-track"><div class="m-fill"></div><div class="m-shine"></div></div>
      <div class="m-why"></div>
    </div>`).join('');
  document.getElementById('desktop').appendChild(el);   // on the background: windows go on top

  // What each card shows. It catches up to Game.meters by counting, one change at a time.
  const shown = {};
  function draw(k, v = Game.meters[k]) {
    shown[k] = v;
    const card = el.querySelector(`[data-k="${k}"]`);
    card.querySelector('.m-fill').style.width = v + '%';
    card.querySelector('.m-val').textContent = Math.round(v);
  }
  Object.keys(LABELS).forEach(k => draw(k));

  // Gains and losses show at the meter itself (Josh, Nov 8: the "+3 Synergy" floating from the click was hard to read):
  // a "+18" chip in the meter's color next to its name, the score counting up, the reason under the bar for 0.9 s, the chip for about 1.2 s.
  // Several at once go one after another. While it shows, that card rises above any window covering it.
  let lastSound = 0, nextSlot = 0;
  const live = {};                                     // per meter: { sum, hideT }
  // Flying numbers (Josh, Nov 8, trying it out in the game): "+10" pops up where you just clicked (the Send button,
  // a quick reply...) and arcs over into its meter; the chip and count start when it lands. ?meters=chip in the URL
  // shows the old way (the chip only), for comparing.
  const FLY = !/[?&]meters=chip\b/.test(location.search);
  const stage = document.getElementById('stage');
  let lastClick = null;                                // { x, y, t } in screen (stage) coordinates
  stage.addEventListener('pointerdown', e => {
    const r = stage.getBoundingClientRect();
    lastClick = { x: (e.clientX - r.left) / OS.scale, y: (e.clientY - r.top) / OS.scale, t: performance.now() };
  }, true);
  function fly(key, delta, done) {
    const card = el.querySelector(`[data-k="${key}"]`), sr = stage.getBoundingClientRect(), cr = card.getBoundingClientRect();
    const tx = (cr.left - sr.left) / OS.scale + 78, ty = (cr.top - sr.top) / OS.scale + 12;   // lands on the chip, next to the name
    // From your last click if it was just now; otherwise from the middle of the screen (a reply arriving later).
    const src = lastClick && performance.now() - lastClick.t < 4000 ? lastClick : { x: 640, y: 380 };
    const n = document.createElement('div');
    n.className = 'm-fly ' + key + (delta < 0 ? ' down' : '');
    n.textContent = (delta > 0 ? '+' : '−') + Math.abs(delta);
    n.style.left = src.x + 'px'; n.style.top = src.y + 'px';
    stage.appendChild(n);
    // A short pop where you clicked, then the arc to the meter.
    setTimeout(() => { n.classList.add('go'); n.style.left = tx + 'px'; n.style.top = ty + 'px'; }, 260);
    setTimeout(() => { n.remove(); done(); }, 260 + 700);
  }
  Game.on('meter', ({ key, delta, reason }) => {
    if (!delta) return;
    const now = performance.now(), at = Math.max(now, nextSlot);
    nextSlot = at + (FLY ? 300 : 500);
    setTimeout(() => (FLY && !Game.over ? fly(key, delta, () => showChange(key, delta, reason)) : showChange(key, delta, reason)), at - now);
  });
  function showChange(key, delta, reason) {
    const card = el.querySelector(`[data-k="${key}"]`);
    const L = live[key] = live[key] || { sum: 0, hideT: null };
    L.sum += delta;
    card.classList.remove('up', 'down', 'gone');
    void card.offsetWidth;
    card.classList.add('lifted', 'showing', L.sum >= 0 ? 'up' : 'down');
    // Just above the top window (not above dialogs, the report or the login).
    const wins = [...document.querySelectorAll('#desktop > .win')].filter(w => w.offsetParent && !w.classList.contains('minimized'));
    card.style.zIndex = Math.max(10, ...wins.map(w => +w.style.zIndex || 0)) + 1;
    // Over a window it's see-through glass with bright numbers (Josh, Nov 8: option B), so the window shows through.
    const r = card.getBoundingClientRect();
    const over = wins.some(w => { const q = w.getBoundingClientRect(); return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; });
    card.classList.toggle('over', over);
    const chip = card.querySelector('.m-chip');
    chip.textContent = (L.sum > 0 ? '+' : L.sum < 0 ? '−' : '') + Math.abs(L.sum);
    card.querySelector('.m-why').textContent = reason || '';
    card.classList.toggle('has-why', !!reason);
    // Count from what's on screen to the new value.
    const from = shown[key], to = Math.max(0, Math.min(100, from + delta));
    const steps = Math.max(1, Math.round(Math.abs(to - from))), stepMs = Math.max(20, Math.min(50, 450 / steps));
    let i = 0;
    const tick = () => { i++; draw(key, i >= steps ? to : from + (to - from) * i / steps); if (i < steps) setTimeout(tick, stepMs); };
    tick();
    const now = performance.now();
    if (now - lastSound > 250) { lastSound = now; delta > 0 ? Sound.meterUp() : Sound.meterDown(); }
    clearTimeout(L.hideT); clearTimeout(L.whyT);
    // Shorter (Josh, Nov 8: chips stayed too long): the reason only flickers up, the number holds about 1.2 s.
    // A meter covered by a window (Josh, Nov 9): it only fades in over the window for a beat and back out, quickly
    // (css/hud.css .lifted.over): 0.7 s instead of 1.2, no bounce.
    L.whyT = setTimeout(() => card.classList.remove('has-why'), over ? 650 : 900);
    L.hideT = setTimeout(() => {
      L.sum = 0;
      draw(key);                                       // settle on the real value
      card.classList.remove('showing', 'has-why');
      setTimeout(() => { if (!card.classList.contains('showing')) { card.classList.remove('lifted', 'over'); card.style.zIndex = ''; } }, 300);
    }, (over ? 700 : 1200) + steps * stepMs);
  }

  function setTitle(t, celebrate = false) {
    Game.title = t;
    const b = el.querySelector('[data-badge]');
    el.querySelector('[data-title]').textContent = t;
    if (celebrate) { b.classList.remove('promo'); void b.offsetWidth; b.classList.add('promo'); }
  }
  setTitle(Game.title || 'Junior Analyst I');

  return { el, setTitle };
})();
