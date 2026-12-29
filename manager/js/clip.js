// The clipboard (one picture at a time), dragging a picture file onto things, and the right-click menu.
//   Clip.copy(fileId)          put a picture on the clipboard (a snip goes there by itself)
//   Clip.get()                 { fileId } or null
//   Clip.draggable(el, id)     drag this element to drop file `id` on a drop zone
//   Clip.dropzone(el, fn)      fn(fileId) when a file is dropped on el
//   Clip.provide(fn)           fn(target) -> [{label, fn, disabled} | '-'] or null: right-click menu items for that spot
// Ctrl+C / Ctrl+V go to the focused window's app: app.onCopy() -> true if it copied, app.onPaste(fileId) -> true if it pasted.
const Clip = (() => {
  let item = null;
  const get = () => (item && Files.byId(item.fileId) ? item : null);
  function copy(fileId, { quiet = false } = {}) {
    const f = Files.byId(fileId);
    if (!f) return false;
    item = { fileId };
    Game.stat('copies');
    Game.emit('clip', item);
    if (!quiet) { Sound.click(); OS.toast(`${Files.ICON[f.kind]}<div><b>Copied</b><br>${f.name}</div>`, { timeout: 2000 }); }
    return true;
  }

  // ---------- copied text (Josh, Nov 8: meeting passcodes) ----------
  // A separate slot from the picture, so copying a passcode never drops the snip you were about to paste.
  // A passcode anywhere is shown with Clip.codeHtml(code): click it (or its copy icon) to copy; or highlight it and
  // right-click ▸ Copy (or Ctrl+C). The passcode box takes it back with right-click ▸ Paste or Ctrl+V.
  let text = null;
  const getText = () => text;
  function copyText(s, { quiet = false } = {}) {
    s = String(s || '').trim();
    if (!s) return false;
    text = s;
    Game.stat('textCopies');
    if (!quiet) { Sound.click(); OS.toast(`\u{1F4CB}<div><b>Copied</b><br>${Comms.esc(s.length > 40 ? s.slice(0, 40) + '…' : s)}</div>`, { timeout: 1800 }); }
    return true;
  }
  const codeHtml = code => `<span class="pc-copy" data-copy="${Comms.esc(code)}" title="Click to copy">${Comms.esc(code)}<span class="copy-ic" aria-hidden="true"></span></span>`;
  // Text highlighted inside the game screen (not inside an input box).
  function selected() {
    const sel = window.getSelection && window.getSelection();
    const s = sel ? sel.toString().trim() : '';
    return s && sel.anchorNode && OS.stage.contains(sel.anchorNode) ? s : '';
  }
  OS.stage.addEventListener('click', e => {
    const el = e.target.closest('.pc-copy');
    if (!el || selected()) return;                     // a drag that highlighted text is a selection, not a click
    e.stopPropagation();
    copyText(el.dataset.copy);
  }, true);

  // ---------- drag a file onto a drop zone ----------
  // opts.peek() -> the file to show while dragging (null = nothing to drag: the press goes on as usual);
  // opts.resolve() -> Promise of the file id to drop (it may ask "Save first?").
  function draggable(el, fileId, opts = {}) {
    const peek = opts.peek || (() => Files.byId(fileId));
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      if (opts.peek && !peek()) return;
      e.preventDefault();
      e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      const sx = e.clientX, sy = e.clientY;
      let ghost = null, hot = null;
      const zoneAt = ev => {
        if (ghost) ghost.style.display = 'none';
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        if (ghost) ghost.style.display = '';
        return under && under.closest('.dropzone');
      };
      const move = ev => {
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 5) {
          ghost = document.createElement('div');
          ghost.className = 'drag-ghost';
          const f = peek();
          ghost.innerHTML = f && f.kind === 'png' && f.html ? `<div class="dg-pic">${f.html}</div>` : `${Files.ICON[f ? f.kind : 'png']}<span>${f ? f.name : ''}</span>`;
          OS.stage.appendChild(ghost);
        }
        if (!ghost) return;
        const r = OS.stage.getBoundingClientRect();
        ghost.style.left = (ev.clientX - r.left) / OS.scale - 50 + 'px';
        ghost.style.top = (ev.clientY - r.top) / OS.scale - 35 + 'px';
        const z = zoneAt(ev);
        if (z !== hot) { if (hot) hot.classList.remove('drop-hot'); hot = z; if (hot) hot.classList.add('drop-hot'); }
      };
      const up = ev => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', cancel);
        if (hot) hot.classList.remove('drop-hot');
        if (ghost) {
          const z = zoneAt(ev);
          ghost.remove();
          if (z && z._onDrop && opts.resolve) Promise.resolve(opts.resolve()).then(id => { if (id && z.isConnected) { Game.stat('dragDrops'); z._onDrop(id); } });
          else if (z && z._onDrop) { Game.stat('dragDrops'); z._onDrop(fileId); }
        } else if (el._onClick) el._onClick();
      };
      const cancel = () => { if (ghost) ghost.remove(); if (hot) hot.classList.remove('drop-hot'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', cancel);
    });
  }
  function dropzone(el, fn) { el.classList.add('dropzone'); el._onDrop = fn; }

  // ---------- the open file, straight from its window (Josh, Nov 17: "take the file I'm looking at and drop it
  // straight into the chat or email behind it") ----------
  // An app with app.openFile = { peek, id, unsaved, save } (Grid, Power BS): drag the file icon at the left of its title
  // bar onto a reply box or Quack chat, or Ctrl+C in the window and Ctrl+V in the reply. Unsaved changes: "Save first?".
  // The Attach button stays the taught way; Gary's tip teaches these (js/tips.js).
  async function readyFile(app) {
    const o = app.openFile, p = o && o.peek();
    if (!p) return null;
    if (!o.unsaved()) return o.id();
    const v = await OS.dialog({ title: 'Save first?', width: 380,
      html: `<div class="dlg-msg">⚠️ <b>${Comms.esc(p.name)}</b> has changes you haven't saved.<br><br>Save it, so the reply gets this version?</div>`,
      buttons: [{ label: 'Save &amp; attach', value: 'save', cls: 'primary' }, { label: 'Cancel', value: null }] });
    if (v !== 'save') return null;
    Game.stat('saveFirst');
    return o.save();
  }
  function fileHandle(el, app) {
    el.classList.add('file-handle');
    el.title = 'Drag into a reply to attach this file';
    draggable(el, null, { peek: () => app.openFile.peek(), resolve: () => { Game.stat('titleDrags'); return readyFile(app); } });
  }
  async function copyOpen(app) {
    const id = await readyFile(app);
    return id ? copy(id) : false;
  }

  // ---------- the right-click menu ----------
  const providers = [
    // These three come first, so they win over the desktop's or a dialog's own menu.
    // A passcode box: Paste puts the copied text in.
    t => {
      const inp = t.closest('input.pc-in');
      if (!inp) return null;
      const sel = inp.value.slice(inp.selectionStart, inp.selectionEnd);
      return [{ label: 'Copy', disabled: !sel, fn: () => copyText(sel) },
        { label: 'Paste', disabled: !text, fn: () => { inp.value = text; inp.focus(); Sound.click(); inp.dispatchEvent(new Event('input')); } }];
    },
    // Highlighted text anywhere on screen: Copy.
    () => { const s = selected(); return s ? [{ label: 'Copy', fn: () => copyText(s) }, { label: 'Paste', disabled: true }] : null; },
    // A passcode (with its copy icon): Copy without highlighting.
    t => { const el = t.closest('.pc-copy'); return el ? [{ label: 'Copy', fn: () => copyText(el.dataset.copy) }, { label: 'Paste', disabled: true }] : null; }
  ];
  const provide = fn => providers.push(fn);
  let menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  function show(x, y, items) {
    closeMenu();
    menuEl = document.createElement('div');
    menuEl.className = 'ctx-menu bevel-out';
    menuEl.innerHTML = items.map((it, i) => (it === '-' ? '<hr>' : `<button data-i="${i}" ${it.disabled ? 'disabled' : ''}>${it.label}</button>`)).join('');
    OS.stage.appendChild(menuEl);
    const w = menuEl.offsetWidth, h = menuEl.offsetHeight;
    menuEl.style.left = Math.min(x, OS.W - w - 4) + 'px';
    menuEl.style.top = Math.min(y, OS.H - h - 4) + 'px';
    menuEl.querySelectorAll('button[data-i]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const it = items[+b.dataset.i];
      closeMenu();
      if (!it.disabled) it.fn();
    }));
    Sound.click();
  }
  // Wherever you right-click: the first provider that knows the spot decides. Otherwise Copy / Paste, greyed out.
  OS.stage.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (e.target.closest('.ctx-menu')) return;
    let items = null;
    for (const p of providers) { try { items = p(e.target); } catch (err) { console.error('[Clip.provide]', err); } if (items) break; }
    if (!items) items = [{ label: 'Undo', disabled: true }, { label: 'Redo', disabled: true }, '-', { label: 'Copy', disabled: true }, { label: 'Paste', disabled: true }, '-', stapley()];
    const r = OS.stage.getBoundingClientRect();
    Game.stat('rightClicks');
    show((e.clientX - r.left) / OS.scale, (e.clientY - r.top) / OS.scale, items);
  });
  document.addEventListener('pointerdown', e => { if (menuEl && !e.target.closest('.ctx-menu')) closeMenu(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuEl) { closeMenu(); e.stopPropagation(); } }, true);

  // ---------- shared menu actions ----------
  const stapley = () => ({ label: 'Ask Stapley', disabled: Game.day < Stapley.STAPLEY_DAY, fn: () => Stapley.summon() });
  // Print: it goes to the printer on floor 3. Facilities notices.
  function print(name) {
    Game.stat('prints');
    Sound.click();
    OS.toast(`\u{1F5A8}️<div><b>Sent to printer</b><br>FLOOR3-PRN-02 (jammed)<br><small>${Comms.esc(name)}</small></div>`, { timeout: 3500 });
    if (Game.stats.prints === 1 || Game.stats.prints % 4 === 0) OS.after(4, () => Comms.email({ from: 'fac', subj: 'RE: FYI: Printer jam', silent: true,
      body: [['printer', 'jammed', 'again', 50], ['someone printed', name, 40], [70, 'cube 3F', '?', '\u{1F440}']] }));
  }
  function properties(f) {
    OS.dialog({ title: `${f.name} Properties`, width: 360, html: `<div class="props">${Files.ICON[f.kind]}<b>${Comms.esc(f.name)}</b>
      <table><tr><td>Type:</td><td>${f.export ? 'Table export' : { xlsx: 'Spreadsheet', dash: 'Sprintboard', png: 'Picture', list: 'Text', exe: 'Application', deck: 'Slide deck' }[f.kind] || f.kind}</td></tr>
      <tr><td>Location:</td><td>C:\\Synergex\\${f.folder}</td></tr><tr><td>Modified:</td><td>${Files.when(f) || 'unknown'}${f.modified && f.modified !== 'today' ? ` (file dated ${f.modified})` : ''}</td></tr>
      <tr><td>Owner:</td><td>Synergex Corporation</td></tr><tr><td>Attributes:</td><td>☑ Read-only <small>(IT policy)</small><br>☑ Archive <small>(7 years)</small><br>☑ Monitored</td></tr></table></div>` });
  }
  // Rename with name blocks (no typing): the office's naming crimes, one click each.
  const SUFFIXES = ['', '_FINAL', '_v2', '_ACTUAL', '_USE_THIS_ONE', '_old', '_DONOTUSE', ' (Copy)'];
  function rename(f) {
    const dot = f.name.lastIndexOf('.'), ext = dot > 0 ? f.name.slice(dot) : '';
    const base = (dot > 0 ? f.name.slice(0, dot) : f.name);
    let i = 0;
    return OS.dialog({ title: 'Rename', width: 420, buttons: [{ label: 'Rename', value: 'ok', cls: 'primary' }, { label: 'Cancel', value: null }],
      build(body) {
        const draw = () => {
          body.innerHTML = `<div class="dlg-msg">Click to add to the name:</div><div class="rn-blocks">${SUFFIXES.slice(1).map((s, k) => `<button class="bevel-btn" data-k="${k + 1}">${s.trim()}</button>`).join('')}</div>
            <div class="rn-preview bevel-in">${Comms.esc(base + SUFFIXES[i] + ext)}</div><button class="bevel-btn small" data-clear>Undo</button>`;
          body.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { i = +b.dataset.k; Sound.click(); draw(); }));
          body.querySelector('[data-clear]').addEventListener('click', () => { i = 0; Sound.click(); draw(); });
        };
        draw();
      } }).then(v => {
      if (v !== 'ok' || !i) return;
      f.name = base + SUFFIXES[i] + ext;
      Game.stat('renames');
      Game.emit('files');
    });
  }
  // Send to > Mail recipient: straight into the reply you have open (else it's on the clipboard for later).
  function sendTo(f) {
    const c = [...document.querySelectorAll('.compose')].find(x => x._attach && x.offsetParent);
    if (c) { c._attach(f.id); OS.toast(`${Files.ICON[f.kind]}<div><b>Attached</b><br>${Comms.esc(f.name)}</div>`, { timeout: 2500 }); return; }
    item = { fileId: f.id };
    Game.emit('clip', item);
    OS.open('inbox');
    OS.toast(`${Files.ICON[f.kind]}<div><b>No email open.</b><br>Reply to one, then Ctrl+V<br>(or right-click ▸ Paste)<br><small>${Comms.esc(f.name)} is on the clipboard</small></div>`, { timeout: 5000 });
  }

  // A file row (My Files, any Open/Attach picker).
  provide(t => {
    const tr = t.closest('table.flist tr[data-id]');
    const f = tr && Files.byId(tr.dataset.id);
    if (!f) return null;
    return [{ label: '<b>Open</b>', fn: () => Files.openFile(f) }, { label: '\u{1F4E7} Send to ▸ Mail recipient', fn: () => sendTo(f) }, '-',
      { label: 'Copy', disabled: f.kind !== 'png', fn: () => copy(f.id) }, { label: 'Paste', disabled: true }, '-',
      { label: 'Rename...', fn: () => rename(f) }, { label: '\u{1F5A8}️ Print', fn: () => print(f.name) }, '-', { label: 'Properties', fn: () => properties(f) }];
  });
  // The desktop itself.
  provide(t => {
    if (t.closest('.win, .icon, #taskbar, .toast, .stapley, #notes') || !t.closest('#desktop, #stage')) return null;
    return [{ label: 'Refresh', fn: () => { const d = document.getElementById('desktop'); d.style.visibility = 'hidden'; Game.stat('refreshes'); setTimeout(() => { d.style.visibility = ''; }, 120); } }, '-',
      { label: 'Undo', disabled: true }, { label: 'Redo', disabled: true }, { label: 'Paste', disabled: true }, '-', stapley(),
      { label: 'Properties', fn: () => OS.dialog({ title: 'Display Properties', html: '<div class="dlg-msg">\u{1F5A5} Background: <b>Teal (Corporate)</b><br><small>Locked by IT.</small></div>' }) }];
  });

  // A reply box (Inbox, Quack): Paste attaches the copied picture.
  provide(t => {
    const c = t.closest('.compose');
    if (!c || !c._paste) return null;
    return [{ label: 'Copy', disabled: true }, { label: 'Paste', disabled: !get(), fn: () => c._paste() }];
  });
  // The picture viewer: Copy.
  provide(t => {
    if (!t.closest('.win[data-app="pictures"] .pic-frame')) return null;
    const id = PicturesApp.current();
    return [{ label: 'Copy', disabled: !id, fn: () => copy(id) }, { label: 'Paste', disabled: true }];
  });

  // ---------- Ctrl+C / Ctrl+V: the focused window decides ----------
  const focusedApp = () => { const id = OS.openIds().find(k => OS.isFocused(k)); return id ? OS.app(id) : null; };
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k !== 'c' && k !== 'v') return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;           // input boxes handle their own (the passcode box: meeting.js)
    if (k === 'c' && selected()) { e.preventDefault(); copyText(selected()); return; }   // highlighted text
    if (document.querySelector('.modal-shade, #login')) return;
    const app = focusedApp();
    if (!app) return;
    if (k === 'c') {
      if (app.onCopy) { e.preventDefault(); if (!app.onCopy()) Sound.error(); }
      else if (app.openFile) {                                     // Grid / Power BS: the open file itself
        e.preventDefault();
        if (!app.openFile.peek()) { Sound.error(); return; }
        copyOpen(app).then(ok => { if (ok) Game.stat('openFileCopies'); else Sound.error(); });
      } else {
        const tr = document.querySelector(`.win[data-app="${app.id}"] table.flist tr.sel[data-id]`);
        const f = tr && Files.byId(tr.dataset.id);
        if (f && f.kind === 'png') { e.preventDefault(); copy(f.id); }
      }
    } else if (app.onPaste) {
      e.preventDefault();
      const c = get();
      if (!c || !app.onPaste(c.fileId)) Sound.error();
    } else {
      // Inbox / Quack with the reply box showing but not clicked into: Ctrl+V still attaches.
      const c = [...document.querySelectorAll(`.win[data-app="${app.id}"] .compose`)].find(x => x._paste && x.offsetParent);
      if (c) { e.preventDefault(); c._paste(); }
    }
  });

  return { copy, get, copyText, getText, codeHtml, draggable, dropzone, fileHandle, provide, show, closeMenu, print, properties, stapley };
})();
