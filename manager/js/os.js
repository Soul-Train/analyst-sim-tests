// Fake OS: scaling, desktop icons, draggable windows, taskbar, game clock, dialogs, toasts.
const OS = (() => {
  const W = 1280, H = 720, TASKBAR = 36, HUD_W = 0;   // meters live on the desktop background now
  const stage = document.getElementById('stage');
  const desktop = document.getElementById('desktop');
  const tabsEl = document.getElementById('task-tabs');
  const clockEl = document.getElementById('clock');

  let scale = 1;
  let zTop = 10;
  const apps = {};      // id -> app definition
  const wins = {};      // id -> { el, tab, app }
  const icons = {};     // id -> icon element
  let iconCount = 0;

  // ---------- letterboxed scaling ----------
  // Refit on anything that can change the visible area (resize, bookmarks bar, alt-tab, fullscreen).
  // The whole monitor (bezel + screen) is what gets scaled; the screen keeps its 1280x720 coordinates.
  const monitor = document.getElementById('monitor');
  const MW = 1400, MH = 830;
  function fit() {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    scale = Math.min(vw / MW, vh / MH);
    const x = (vw - MW * scale) / 2;
    const y = (vh - MH * scale) / 2;
    monitor.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }
  ['resize', 'focus', 'fullscreenchange', 'pageshow'].forEach(ev => window.addEventListener(ev, fit));
  document.addEventListener('fullscreenchange', fit);
  document.addEventListener('visibilitychange', fit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  setInterval(fit, 1000);              // belt and braces: some browser chrome changes fire no event
  fit();

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen && document.exitFullscreen();
    else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
  }

  // ---------- game clock: minutes since midnight. 9:00 AM -> 5:00 PM is the day ----------
  const SECONDS_PER_MINUTE = 1.6;       // 9:00 -> 5:00 is about 13 real minutes (the quick Day 1 demo)
  let minutes = 9 * 60;
  let running = false;
  const minuteFns = [];
  function fmt(m) {
    const h24 = Math.floor(m / 60) % 24, mm = m % 60;
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(mm).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
  }
  // A slight red glow from 4:50 PM, when the day is nearly over (Josh, Nov 8).
  function drawClock() { clockEl.textContent = fmt(minutes); clockEl.classList.toggle('late', minutes >= 16 * 60 + 50); }
  // after(n, fn): run fn once, n game minutes from now
  const pending = [];
  function after(n, fn) { pending.push({ at: minutes + n, fn }); }
  function tick() {
    minutes++;
    drawClock();
    minuteFns.slice().forEach(fn => fn(minutes));
    for (let i = pending.length - 1; i >= 0; i--) if (pending[i].at <= minutes) { const p = pending.splice(i, 1)[0]; p.fn(); }
  }
  let clockTimer = setInterval(() => { if (running) tick(); }, SECONDS_PER_MINUTE * 1000);
  let spmNow = SECONDS_PER_MINUTE;
  function setSpeed(spm) { spmNow = spm; clearInterval(clockTimer); clockTimer = setInterval(() => { if (running && !(typeof Game !== 'undefined' && Game.paused)) tick(); }, spm * 1000); }   // Esc pause always wins, even if something restarted the clock
  drawClock();

  // ---------- icons ----------
  function addIcon(app) {
    const el = document.createElement('div');
    el.className = 'icon';
    el.dataset.icon = app.id;
    if (app.iconAt) { el.style.left = app.iconAt.x + 'px'; el.style.top = app.iconAt.y + 'px'; }   // a fixed spot (the IT Helpdesk, top right)
    else { el.style.left = '12px'; el.style.top = (8 + iconCount++ * 76) + 'px'; }
    el.innerHTML = app.iconSvg + `<span>${app.title}</span><b class="badge"></b>`;
    el.addEventListener('pointerdown', e => {
      e.stopPropagation();
      document.querySelectorAll('.icon.selected').forEach(i => i.classList.remove('selected'));
      el.classList.add('selected');
      // Drag it anywhere on the desktop (Josh, Nov 11: icons were locked in place). A small move is still a click,
      // so double-click to open is unchanged. Where you leave it lasts until the page reloads (not saved).
      if (e.button !== 0) return;
      const sx = e.clientX, sy = e.clientY, ox = el.offsetLeft, oy = el.offsetTop;
      let moved = false;
      const move = ev => {
        const dx = (ev.clientX - sx) / scale, dy = (ev.clientY - sy) / scale;
        if (!moved && Math.hypot(dx, dy) < 5) return;
        moved = true;
        el.classList.add('dragging');
        el.style.left = Math.max(0, Math.min(W - el.offsetWidth, ox + dx)) + 'px';
        el.style.top = Math.max(0, Math.min(H - TASKBAR - el.offsetHeight, oy + dy)) + 'px';
      };
      const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); el.classList.remove('dragging'); };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    });
    el.addEventListener('dblclick', () => { Sound.unlock(); open(app.id); });
    desktop.appendChild(el);
    icons[app.id] = el;
  }
  desktop.addEventListener('pointerdown', () => {
    document.querySelectorAll('.icon.selected').forEach(i => i.classList.remove('selected'));
  });

  const badges = {};
  function badge(id, n) {
    badges[id] = n;
    const txt = n > 0 ? (n > 99 ? '99+' : String(n)) : '';
    const ic = icons[id] && icons[id].querySelector('.badge');
    if (ic) { ic.textContent = txt; ic.style.display = txt ? 'block' : 'none'; }
    const tr = document.querySelector(`#tray [data-tray="${id}"] .tray-badge`);   // the taskbar tray (Nov 8)
    if (tr) tr.textContent = txt;
    const w = wins[id];
    if (w) {
      let b = w.tab.querySelector('.badge');
      if (!b) { b = document.createElement('b'); b.className = 'badge'; w.tab.appendChild(b); }
      b.textContent = txt; b.style.display = txt ? 'block' : 'none';
    }
  }

  // ---------- windows ----------
  let activeId = null;
  function focus(id) {
    if (activeId && activeId !== id && wins[activeId] && wins[activeId].app.onBlur) wins[activeId].app.onBlur();
    activeId = id;
    Object.keys(wins).forEach(k => {
      const w = wins[k];
      const active = k === id;
      w.el.classList.toggle('inactive', !active);
      w.tab.classList.toggle('active', active);
    });
    const w = wins[id];
    if (w) {
      w.el.style.zIndex = ++zTop;
      w.tab.classList.remove('flash');
      if (w.app.onFocus) w.app.onFocus();
    }
  }

  function makeDraggable(win, bar, id) {
    bar.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      if (win.classList.contains('maxed')) return;
      const sx = e.clientX, sy = e.clientY;
      const ox = win.offsetLeft, oy = win.offsetTop;
      bar.setPointerCapture(e.pointerId);
      const move = ev => {
        let x = ox + (ev.clientX - sx) / scale;
        let y = oy + (ev.clientY - sy) / scale;
        x = Math.max(-win.offsetWidth + 80, Math.min(W - 80, x));
        y = Math.max(0, Math.min(H - TASKBAR - win.offsetHeight, y));   // never over the taskbar
        win.style.left = x + 'px';
        win.style.top = y + 'px';
      };
      const up = () => {
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', up);
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
    });
    bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) toggleMax(id); });
  }

  // Drag a window's edge or corner to resize it (Josh, Nov 12). Never smaller than about 3/4 of the app's own size
  // (an app can set minW/minH), so nothing inside gets cut off; never past the screen or over the taskbar.
  function makeResizable(win, id) {
    const app = apps[id];
    const minW = app.minW || Math.max(280, Math.round(app.width * 0.75));
    const minH = app.minH || Math.max(180, Math.round(app.height * 0.75));
    ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(dir => {
      const h = document.createElement('div');
      h.className = 'rz rz-' + dir;
      win.appendChild(h);
      h.addEventListener('pointerdown', e => {
        if (e.button !== 0 || win.classList.contains('maxed')) return;
        e.preventDefault(); e.stopPropagation();
        focus(id);
        const sx = e.clientX, sy = e.clientY;
        const L = win.offsetLeft, T = win.offsetTop, R = L + win.offsetWidth, B = T + win.offsetHeight;
        const maxB = H - TASKBAR;
        h.setPointerCapture(e.pointerId);
        document.body.classList.add('resizing');
        const move = ev => {
          const dx = (ev.clientX - sx) / scale, dy = (ev.clientY - sy) / scale;
          let l = L, t = T, r = R, b = B;
          if (dir.includes('e')) r = Math.min(W, Math.max(L + minW, R + dx));
          if (dir.includes('w')) l = Math.max(0, Math.min(R - minW, L + dx));
          if (dir.includes('s')) b = Math.min(maxB, Math.max(T + minH, B + dy));
          if (dir.includes('n')) t = Math.max(0, Math.min(B - minH, T + dy));
          Object.assign(win.style, { left: l + 'px', top: t + 'px', width: (r - l) + 'px', height: (b - t) + 'px' });
        };
        const up = () => {
          h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up);
          document.body.classList.remove('resizing');
          if (app.onResize) app.onResize();
        };
        h.addEventListener('pointermove', move);
        h.addEventListener('pointerup', up);
      });
    });
  }

  function winTitle(app) {
    const t = typeof app.windowTitle === 'function' ? app.windowTitle() : app.windowTitle;
    return t || app.title;
  }
  function setTitle(id) {
    const w = wins[id];
    if (!w) return;
    const t = winTitle(w.app);
    w.el.querySelector('.t-text').textContent = t;
    w.tab.querySelector('.tab-text').textContent = t;
  }

  // open(id, arg): opens or restores; `arg` is passed to build() or onArg() (e.g. which file to show)
  function open(id, arg) {
    const app = apps[id];
    if (!app) return;
    if (app.launch) { app.launch(); return; }        // tools with no window (Snip)
    if (app.gate && !Access.has(app.gate)) {          // locked until IT grants access
      Access.gate(app.gate).then(ok => { if (ok) open(id, arg); });
      return;
    }
    if (wins[id]) {
      wins[id].el.classList.remove('minimized');
      focus(id);
      if (arg !== undefined && app.onArg) app.onArg(arg);
      return;
    }
    const el = document.createElement('div');
    el.className = 'win bevel-out';
    el.dataset.app = id;
    el.style.width = app.width + 'px';
    el.style.height = app.height + 'px';
    el.style.left = (app.x ?? 120) + 'px';
    el.style.top = (app.y ?? 40) + 'px';
    el.innerHTML = `
      <div class="titlebar">
        <span class="t-icon">${app.iconSvg}</span>
        <span class="t-text"></span>
        <button class="b-min" title="Minimize">_</button>
        <button class="b-max" title="Maximize">□</button>
        <button class="b-close" title="Close">X</button>
      </div>
      <div class="content"></div>`;
    desktop.appendChild(el);

    const tab = document.createElement('button');
    tab.className = 'task-tab bevel-btn';
    tab.dataset.app = id;
    tab.innerHTML = `<span class="tab-ico">${app.iconSvg}</span><span class="tab-text"></span>`;
    tabsEl.appendChild(tab);

    wins[id] = { el, tab, app };
    setTitle(id);
    makeDraggable(el, el.querySelector('.titlebar'), id);
    if (app.openFile && typeof Clip !== 'undefined') Clip.fileHandle(el.querySelector('.t-icon'), app);   // drag the open file into a reply
    if (!app.noResize) makeResizable(el, id);
    el.addEventListener('pointerdown', () => { if (!el.classList.contains('inactive')) return; focus(id); }, true);
    el.querySelector('.b-min').addEventListener('click', () => minimize(id));
    el.querySelector('.b-max').addEventListener('click', () => toggleMax(id));
    el.querySelector('.b-close').addEventListener('click', () => requestClose(id));
    // Drag a taskbar button sideways to change the order (Josh, Nov 8). A drag isn't a click.
    tab.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const sx = e.clientX;
      let dragging = false;
      const move = ev => {
        if (!dragging && Math.abs(ev.clientX - sx) > 6) { dragging = true; tab.classList.add('dragging'); }
        if (!dragging) return;
        const others = [...tabsEl.querySelectorAll('.task-tab')].filter(t => t !== tab);
        const before = others.find(t => { const r = t.getBoundingClientRect(); return ev.clientX < r.left + r.width / 2; });
        if (before) { if (tab.nextElementSibling !== before) tabsEl.insertBefore(tab, before); }
        else if (tabsEl.lastElementChild !== tab) tabsEl.appendChild(tab);
      };
      const up = () => {
        document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
        if (!dragging) return;
        tab.classList.remove('dragging');
        tab.dataset.dragged = '1';
        setTimeout(() => { delete tab.dataset.dragged; }, 0);   // the click that follows the drop is ignored
      };
      document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
    });
    tab.addEventListener('click', () => {
      if (tab.dataset.dragged) return;
      const w = wins[id];
      if (w.el.classList.contains('minimized')) { w.el.classList.remove('minimized'); focus(id); }
      else if (w.tab.classList.contains('active')) minimize(id);
      else focus(id);
    });

    if (badges[id]) badge(id, badges[id]);
    // fit above the taskbar
    const maxH = H - TASKBAR;
    if (app.height > maxH) el.style.height = maxH + 'px';
    if (el.offsetTop + el.offsetHeight > maxH) el.style.top = Math.max(0, maxH - el.offsetHeight) + 'px';
    if (app.maximized) toggleMax(id, true);
    app.build(el.querySelector('.content'), arg);
    focus(id);
    Sound.thunk();
    if (app.onOpen) app.onOpen();
  }

  function toggleMax(id, quiet) {
    const w = wins[id];
    if (!w) return;
    const el = w.el;
    if (el.classList.contains('maxed')) {
      el.classList.remove('maxed');
      Object.assign(el.style, w.prev);
    } else {
      w.prev = { left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height };
      el.classList.add('maxed');
      // leave the right-hand column free for the corporate meters
      Object.assign(el.style, { left: '0px', top: '0px', width: (W - HUD_W) + 'px', height: (H - TASKBAR) + 'px' });
    }
    if (!quiet) Sound.thunk();
    if (w.app.onResize) w.app.onResize();
  }

  function minimize(id) {
    const w = wins[id];
    if (!w) return;
    w.el.classList.add('minimized');
    w.tab.classList.remove('active');
    Sound.thunk();
    if (w.app.onMinimize) w.app.onMinimize();
  }

  // Apps may veto/handle closing (e.g. "Save changes?").
  async function requestClose(id) {
    const w = wins[id];
    if (!w) return;
    if (w.app.beforeClose && (await w.app.beforeClose()) === false) return;
    close(id);
  }

  function close(id) {
    const w = wins[id];
    if (!w) return;
    w.el.remove();
    w.tab.remove();
    delete wins[id];
    Sound.thunk();
    if (w.app.onClose) w.app.onClose();
  }

  const isOpen = id => !!wins[id];
  const isVisible = id => !!wins[id] && !wins[id].el.classList.contains('minimized');
  const isFocused = id => !!wins[id] && !wins[id].el.classList.contains('inactive') && isVisible(id);

  function flashTab(id) {
    const w = wins[id];
    if (w && !isFocused(id)) w.tab.classList.add('flash');
  }

  // Show a desktop icon later (an app that unlocks on a later day).
  function showIcon(id) { if (apps[id] && !icons[id]) { addIcon(apps[id]); if (badges[id]) badge(id, badges[id]); } }

  function registerApp(app) {
    apps[app.id] = app;
    if (!app.noIcon) addIcon(app);
  }

  // ---------- modal dialog (inside the fake OS) ----------
  // dialog({ title, html, buttons:[{label, value, cls}], width, build(el, done), within, modeless }) -> Promise<value>
  // within: a window element; the dialog only blocks that window (progress bars: the rest of the desktop keeps working).
  // modeless: blocks nothing (the dialog floats on top, everything else stays clickable).
  function dialog({ title = 'Grid', html = '', buttons = [{ label: 'OK', value: true }], width = 380, build, within = null, modeless = false } = {}) {
    return new Promise(resolve => {
      const host = (within && within.isConnected) ? within : stage;
      const shade = document.createElement('div');
      shade.className = 'modal-shade' + (host !== stage ? ' in-win' : '') + (modeless ? ' modeless' : '');
      const box = document.createElement('div');
      box.className = 'win bevel-out modal';
      box.style.width = width + 'px';
      box.innerHTML = `<div class="titlebar"><span class="t-text">${title}</span><button class="b-close">X</button></div>
        <div class="modal-body">${html}</div>
        <div class="modal-btns">${buttons.map((b, i) => `<button class="bevel-btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div>`;
      shade.appendChild(box);
      host.appendChild(shade);
      const done = v => { shade.remove(); resolve(v); };
      box.querySelector('.b-close').addEventListener('click', () => done(null));
      box.querySelectorAll('.modal-btns button').forEach(b =>
        b.addEventListener('click', () => { Sound.click(); done(buttons[+b.dataset.i].value); }));
      if (build) build(box.querySelector('.modal-body'), done, box);
      // Dialogs can be dragged by their title bar (e.g. to read a passcode underneath).
      const bar = box.querySelector('.titlebar');
      bar.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
        const r = box.getBoundingClientRect(), sr = shade.getBoundingClientRect();
        const ox = (r.left - sr.left) / scale, oy = (r.top - sr.top) / scale, sx = e.clientX, sy = e.clientY;
        Object.assign(box.style, { position: 'absolute', left: ox + 'px', top: oy + 'px', margin: '0' });
        try { bar.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
        const move = ev => {
          box.style.left = Math.max(-box.offsetWidth + 60, Math.min(W - 60, ox + (ev.clientX - sx) / scale)) + 'px';
          box.style.top = Math.max(0, Math.min(H - 60, oy + (ev.clientY - sy) / scale)) + 'px';
        };
        const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); };
        bar.addEventListener('pointermove', move);
        bar.addEventListener('pointerup', up);
      });
      shade.style.pointerEvents = modeless ? 'none' : 'auto';
      Sound.thunk();
    });
  }

  // ---------- toast (bottom right) ----------
  const toastsEl = document.createElement('div');
  toastsEl.id = 'toasts';
  stage.appendChild(toastsEl);
  // onClick: clicking the notice itself (not a button) does this and closes it (Josh, Nov 11).
  function toast(html, { buttons = [], timeout = 6000, cls = '', onClick = null } = {}) {
    const t = document.createElement('div');
    t.className = 'toast bevel-out ' + cls;
    t.innerHTML = `<div class="toast-body">${html}</div>` +
      (buttons.length ? `<div class="toast-btns">${buttons.map((b, i) => `<button class="bevel-btn" data-i="${i}">${b.label}</button>`).join('')}</div>` : '');
    toastsEl.appendChild(t);
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
    if (onClick) { t.style.cursor = 'pointer'; t.addEventListener('click', e => { if (e.target.closest('button')) return; kill(); onClick(); }); }
    t.querySelectorAll('.toast-btns button').forEach(b => b.addEventListener('click', () => { kill(); buttons[+b.dataset.i].fn(); }));
    if (timeout) setTimeout(kill, timeout);
    return kill;
  }

  return {
    W, H, toggleFullscreen, registerApp, showIcon, open, close, requestClose, minimize, toggleMax, focus, setTitle,
    isOpen, isVisible, isFocused, flashTab, openIds: () => Object.keys(wins), app: id => apps[id], badge, badgeOf: id => badges[id] || 0, dialog, toast, fmt,
    get scale() { return scale; },
    get minutes() { return minutes; },
    onMinute(fn) { minuteFns.push(fn); },
    setSpeed,
    get speed() { return spmNow; },
    NORMAL_SPEED: SECONDS_PER_MINUTE,
    after,
    flushPending() { pending.splice(0).forEach(p => p.fn()); },   // (saving: deliver anything scheduled right now)
    // fast-forward (time lost on hold): runs every skipped minute so scripted beats still fire
    skip(n) { for (let i = 0; i < n; i++) tick(); },
    get running() { return running; },
    startClock() { running = true; },
    stopClock() { running = false; },
    setMinutes(m) { minutes = m; drawClock(); },
    get stage() { return stage; }
  };
})();
