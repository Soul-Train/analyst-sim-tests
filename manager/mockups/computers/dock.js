// The Manager's computer works like a Mac (Josh, Dec 25; looks: css/theme-mac.css; js/desktop.js turns it on):
//   - The desktop icons (the real ones) sit in a dock; one click opens the app, a dot marks the open ones. An open window
//     with no icon of its own (a meeting, a picture) gets a place in the dock while it's open.
//   - The bar on top shows the name of the app you're in, with that app's own menus next to it.
//   - An app that wants you bounces in the dock (it would flash its taskbar button on the other computers).
//   - Command shortcuts, with Alt as Command: it sits in the same place on a PC keyboard (KEYS; in Esc > Controls).
const Dock = (() => {
  const desktop = document.getElementById('desktop'), tabs = document.getElementById('task-tabs');
  const ROOM = OS.H - 26 - 68;                             // between the bar and the dock
  const KEYS = [['alt+w', 'close window'], ['alt+m', 'minimize'], ['alt+tab', 'switch windows (alt+q outside full screen)']];
  let on = false, dock = null, name = null, icons = [];

  const wins = () => [...desktop.querySelectorAll(':scope > .win')];
  const activeWin = () => wins().find(w => !w.classList.contains('inactive') && !w.classList.contains('minimized'));
  // (Only when it really changes: any class write wakes the observer below.)
  const mark = (el, cls, v) => { if (el.classList.contains(cls) !== v) el.classList.toggle(cls, v); };

  function sync() {
    if (!on) return;
    desktop.querySelectorAll(':scope > .icon').forEach(ic => { icons.push(ic); dock.insertBefore(ic, dock.querySelector('.guest')); });   // now, and apps that arrive later
    const act = activeWin();
    const title = act ? OS.app(act.dataset.app).title : '';
    if (name.textContent !== title) name.textContent = title;
    document.documentElement.style.setProperty('--menu-x', 60 + name.offsetLeft + name.offsetWidth + 'px');
    const own = id => icons.some(ic => ic.dataset.icon === id);
    dock.querySelectorAll('.guest').forEach(g => { if (!OS.isOpen(g.dataset.guest)) g.remove(); });
    wins().forEach(w => {
      const id = w.dataset.app;
      if (!own(id) && !dock.querySelector(`[data-guest="${id}"]`)) {
        const g = document.createElement('div');
        g.className = 'icon guest'; g.dataset.guest = id;
        g.innerHTML = `${OS.app(id).iconSvg}<span>${OS.app(id).title}</span>`;
        dock.append(g);
      }
      // Power BS's logo lives on its menu line: that line is in the bar now, so the logo goes to the title bar.
      const logo = w.querySelector('.ins-menubar .pbs-logo'), bar = w.querySelector('.titlebar');
      if (logo && !bar.querySelector('.pbs-logo')) bar.append(logo.cloneNode(true));
      // Opened or maximized: never behind the dock.
      if (w.offsetHeight > ROOM) { w.style.height = ROOM + 'px'; if (OS.app(id).onResize) OS.app(id).onResize(); }
      if (!w.dataset.placed) { w.dataset.placed = '1'; if (w.offsetTop + w.offsetHeight > ROOM) w.style.top = Math.max(0, ROOM - w.offsetHeight) + 'px'; }
    });
    dock.querySelectorAll('.icon').forEach(ic => {
      const id = ic.dataset.icon || ic.dataset.guest, tab = tabs.querySelector(`[data-app="${id}"]`);
      mark(ic, 'running', OS.isOpen(id));
      mark(ic, 'bounce', !!tab && tab.classList.contains('flash'));
    });
  }

  const busy = () => Game.paused || Game.over || !!document.querySelector('#start-screen, #login, #interview, #offer, #pause, #snip-layer, .upd-screen, #stage > .modal-shade:not(.modeless)');
  window.addEventListener('keydown', e => {
    if (!on || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.code !== 'KeyW' && e.code !== 'KeyM')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    // Minimizing leaves no window active, so then it's the one on top.
    const act = activeWin() || wins().filter(w => !w.classList.contains('minimized')).sort((a, b) => b.style.zIndex - a.style.zIndex)[0];
    if (e.repeat || busy() || !act) return;
    (e.code === 'KeyW' ? OS.requestClose : OS.minimize)(act.dataset.app);
  }, true);

  function build() {
    dock = document.createElement('div'); dock.id = 'dock';
    name = document.createElement('div'); name.id = 'mac-app';
    dock.addEventListener('click', e => { const ic = e.target.closest('.icon'); if (ic) { Sound.unlock(); OS.open(ic.dataset.icon || ic.dataset.guest); } });
    dock.addEventListener('dblclick', e => e.stopPropagation(), true);         // the first click already opened it
    dock.addEventListener('pointerdown', e => e.stopPropagation(), true);      // no dragging icons out of the dock
    const seen = ms => { if (on && ms.some(m => m.type === 'childList' ? m.target === desktop || m.target === tabs : m.target.parentNode === tabs || (m.target.parentNode === desktop && m.target.classList.contains('win')))) sync(); };
    const watch = new MutationObserver(seen), opts = { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] };
    watch.observe(desktop, opts); watch.observe(tabs, opts);
  }
  function set(v) {
    if (v === on) return;
    if (v && !dock) build();
    on = v;
    if (on) {
      OS.stage.append(dock);
      document.getElementById('start-btn').after(name);
      sync();
    } else {
      dock.querySelectorAll('.guest').forEach(g => g.remove());
      icons.forEach(ic => { ic.classList.remove('running', 'bounce'); desktop.appendChild(ic); });
      icons = []; dock.remove(); name.remove();
    }
  }
  return { set, sync, KEYS, get on() { return on; } };
})();
