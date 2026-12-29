// Alt+Tab between the game's windows (Josh, Nov 7), like a Windows PC: hold Alt and tap Tab to step through the open
// windows, most recent first (Shift goes back); let go of Alt and that window comes up. A quick tap goes straight to
// the window you used last, without showing the switcher.
// A browser normally can't see Alt+Tab (Windows takes it). In full screen the game asks for it with the Keyboard Lock
// API (Chrome / Edge). Alt+Q does the same thing anywhere, full screen or not.
const AltTab = (() => {
  let el = null, list = [], idx = 0, showT = 0, active = false;

  // Open windows, most recently focused first (focus raises z-index, so the highest is the most recent).
  function windows() {
    return OS.openIds().map(id => ({ id, w: document.querySelector(`.win[data-app="${id}"]`) }))
      .filter(x => x.w).sort((a, b) => (+b.w.style.zIndex || 0) - (+a.w.style.zIndex || 0))
      .map(({ id, w }) => ({ id, title: (w.querySelector('.t-text') || {}).textContent || id, icon: (OS.app(id) || {}).iconSvg || '' }));
  }
  function draw() {
    if (!el) {
      el = document.createElement('div');
      el.id = 'alttab';
      OS.stage.appendChild(el);
    }
    el.innerHTML = `<div class="at-row">${list.map((x, i) => `<div class="at-item${i === idx ? ' on' : ''}">${x.icon}</div>`).join('')}</div>
      <div class="at-title">${Comms.esc(list[idx].title)}</div>`;
  }
  function start(back) {
    list = windows();
    if (list.length < 2) { list = []; return; }
    active = true;
    idx = back ? list.length - 1 : 1;
    clearTimeout(showT);
    showT = setTimeout(() => { if (active) draw(); }, 220);            // a quick tap never shows it
  }
  function step(back) {
    if (!active) return start(back);
    idx = (idx + (back ? -1 : 1) + list.length) % list.length;
    clearTimeout(showT);
    draw();
  }
  function finish() {
    if (!active) return;
    active = false;
    clearTimeout(showT);
    const pick = list[idx];
    if (el) { el.remove(); el = null; }
    if (pick) { OS.open(pick.id); Game.stat('altTab'); }
  }
  function cancel() { active = false; clearTimeout(showT); if (el) { el.remove(); el = null; } }

  window.addEventListener('keydown', e => {
    if (!e.altKey) return;
    if (e.key === 'Tab' || e.code === 'KeyQ') {
      e.preventDefault(); e.stopPropagation();
      if (Game.paused) return;
      step(e.shiftKey);
    } else if (e.key === 'Escape' && active) { e.preventDefault(); e.stopPropagation(); cancel(); }
  }, true);
  window.addEventListener('keyup', e => { if (e.key === 'Alt' && active) { e.preventDefault(); finish(); } }, true);
  window.addEventListener('blur', cancel);

  // Full screen: ask to receive Alt+Tab (and Alt on its own) instead of Windows. Not every browser allows it.
  document.addEventListener('fullscreenchange', () => {
    const kb = navigator.keyboard;
    if (!kb || !kb.lock) return;
    try { document.fullscreenElement ? kb.lock(['Tab', 'AltLeft', 'AltRight']).catch(() => {}) : kb.unlock(); } catch (e) { /* not supported */ }
  });

  return { windows };
})();
