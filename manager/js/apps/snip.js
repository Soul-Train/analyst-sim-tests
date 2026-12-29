// Snip (screen snipping tool), Pictures (image viewer), and Notes (plain text viewer).
const SnipApp = (() => {
  // Classic scissors (Josh, Nov 8, option A: centered, both blades through one pivot, a little closed). Each handle's
  // line runs through the pivot to the opposite blade tip, so the parts line up like real scissors.
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg"><g transform="translate(-0.4 0)">
    <path d="M12.3 13.5L29 22.35M12.3 18.5L29 9.65" stroke="#000" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M12.3 13.5L29 22.35M12.3 18.5L29 9.65" stroke="#D9DDE3" stroke-width="1.7" stroke-linecap="round"/>
    <circle cx="8.5" cy="11.5" r="4.3" fill="none" stroke="#000" stroke-width="4.2"/><circle cx="8.5" cy="11.5" r="4.3" fill="none" stroke="#E0161B" stroke-width="2.4"/>
    <circle cx="8.5" cy="20.5" r="4.3" fill="none" stroke="#000" stroke-width="4.2"/><circle cx="8.5" cy="20.5" r="4.3" fill="none" stroke="#E0161B" stroke-width="2.4"/>
    <circle cx="17" cy="16" r="1.7" fill="#000"/></g></svg>`;

  // Drag a box over the screen. What's inside decides what the picture "is".
  function start() {
    Sound.unlock(); Sound.click();
    const layer = document.createElement('div');
    layer.id = 'snip-layer';
    layer.innerHTML = '<div class="snip-help">✂ Drag a box around what you want to snip. Esc to cancel.</div><div class="snip-box"></div>';
    OS.stage.appendChild(layer);
    const box = layer.querySelector('.snip-box');
    let sx, sy, cx0, cy0;
    const toStage = ev => { const r = OS.stage.getBoundingClientRect(); return [(ev.clientX - r.left) / OS.scale, (ev.clientY - r.top) / OS.scale]; };
    const esc = e => { if (e.key === 'Escape') { layer.remove(); document.removeEventListener('keydown', esc, true); } };
    document.addEventListener('keydown', esc, true);
    layer.addEventListener('pointerdown', e => {
      try { layer.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      [sx, sy] = toStage(e); cx0 = e.clientX; cy0 = e.clientY;
      box.style.display = 'block';
      const move = ev => {
        const [x, y] = toStage(ev);
        Object.assign(box.style, { left: Math.min(x, sx) + 'px', top: Math.min(y, sy) + 'px', width: Math.abs(x - sx) + 'px', height: Math.abs(y - sy) + 'px' });
      };
      const up = ev => {
        layer.removeEventListener('pointermove', move);
        layer.removeEventListener('pointerup', up);
        document.removeEventListener('keydown', esc, true);
        const rect = { left: Math.min(cx0, ev.clientX), top: Math.min(cy0, ev.clientY), right: Math.max(cx0, ev.clientX), bottom: Math.max(cy0, ev.clientY) };
        layer.remove();
        if (rect.right - rect.left < 8 || rect.bottom - rect.top < 8) return;
        capture(rect);
      };
      layer.addEventListener('pointermove', move);
      layer.addEventListener('pointerup', up);
    });
  }

  function coverage(rect, el) {
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const w = Math.max(0, Math.min(rect.right, r.right) - Math.max(rect.left, r.left));
    const h = Math.max(0, Math.min(rect.bottom, r.bottom) - Math.max(rect.top, r.top));
    return (w * h) / Math.max(1, r.width * r.height);
  }

  // The picture itself (Josh, Nov 8: "it doesn't take a picture of whatever I highlight"): a frozen copy of exactly what
  // was on screen inside the box. Windows and icons outside the box are dropped; scroll positions are kept.
  function shoot(rect) {
    const sr = OS.stage.getBoundingClientRect(), s = OS.scale;
    const box = { x: (rect.left - sr.left) / s, y: (rect.top - sr.top) / s, w: (rect.right - rect.left) / s, h: (rect.bottom - rect.top) / s };
    const hits = el => { const r = el.getBoundingClientRect(); return r.right > rect.left && r.left < rect.right && r.bottom > rect.top && r.top < rect.bottom; };
    const scrolled = [...OS.stage.querySelectorAll('*')].filter(el => el.scrollTop || el.scrollLeft);
    scrolled.forEach(el => { el.dataset.snipScroll = el.scrollTop + ',' + el.scrollLeft; });
    const sel = '.win, .toast, .icon, .ctx-menu, .modal';
    const orig = [...OS.stage.querySelectorAll(sel)];
    const clone = OS.stage.cloneNode(true);
    scrolled.forEach(el => { delete el.dataset.snipScroll; });
    const copies = [...clone.querySelectorAll(sel)];
    orig.forEach((el, i) => { if (copies[i] && (!hits(el) || el.matches('.ctx-menu'))) copies[i].remove(); });
    clone.querySelectorAll('#snip-layer, #coach, .snip-flash, #toasts .toast').forEach(el => el.remove());
    return Object.assign(box, { html: clone.innerHTML });
  }

  function capture(rect) {
    const shot = shoot(rect);                         // before the flash, so the flash isn't in the picture
    Sound.pop();
    Sound.click();
    const flash = document.createElement('div');
    flash.className = 'snip-flash';
    OS.stage.appendChild(flash);
    setTimeout(() => flash.remove(), 400);

    // What it shows, for judging (a chart for the Boss, a sheet for a slide): unchanged.
    let snip = { source: 'desktop' };
    const canvas = OS.isVisible('insight') && InsightApp.canvasEl();
    const grid = OS.isVisible('grid') && document.querySelector('.win[data-app="grid"] .sheet');
    const cover = canvas ? coverage(rect, canvas) : 0;
    if (canvas && cover >= 0.4) {
      const s = InsightApp.snapshot();
      // whole: the box takes in (almost) all of the chart, not a corner of it (Josh, Nov 12: the Boss's Day 2 snip).
      if (s) snip = { source: 'chart', ticketId: s.ticketId, defId: s.defId, chart: s.chart, clean: s.clean, whole: cover >= 0.9 };
    } else if (grid && coverage(rect, grid) > 0.05) {
      const gf = GridApp.current();                  // which sheet, and was it clean (as shown on screen)
      snip = { source: 'grid', defId: gf && gf.defId, ticketId: gf && gf.ticketId, clean: !!gf && Files.problems(gf.sheet, gf.headers) === 0 };
    }
    // A small piece of the chart (under 40%): still not a chart picture, but the Boss can tell you tried (Day 2's call:
    // "no, the WHOLE chart", Josh Nov 13).
    if (snip.source === 'desktop' && cover > 0.02) snip.chartPart = true;
    const f = Files.saveSnip({ html: '', snip });
    f.shot = shot;
    f.html = `<snip-shot data-f="${f.id}"></snip-shot>`;
    const html = f.html;
    // Like the real thing: a snip goes straight to the clipboard. Paste it (Ctrl+V) or drag the thumbnail.
    Clip.copy(f.id, { quiet: true });
    OS.toast(`<div class="snip-thumb" title="Drag me onto a slide or an email">${html}</div><div><b>Snip copied</b><br>${f.name}${snip.source === 'chart' ? ' (chart)' : snip.source === 'grid' ? ' (spreadsheet)' : ''}<br><small>Paste: Ctrl+V or right-click ▸ Paste, or drag it</small></div>`,
      { buttons: [{ label: 'Open', fn: () => OS.open('pictures', f.id) }], timeout: 7000 });
    const th = document.querySelector('#toasts .toast:last-child .snip-thumb');
    if (th) Clip.draggable(th, f.id);
  }

  return { id: 'snip', title: 'Snip', iconSvg: ICON, launch: start, start };
})();

// <snip-shot data-f="u12">: draws a snip's frozen screen copy (file.shot) wherever the snip's html goes (toast, Pictures,
// slides, attachments). A shadow root keeps the copy's ids and windows out of the game's own lookups; the game's
// stylesheets are linked inside so it looks exactly like the screen. It shrinks to fit whatever box it's put in.
if (!customElements.get('snip-shot')) customElements.define('snip-shot', class extends HTMLElement {
  connectedCallback() {
    const f = Files.byId(this.dataset.f), shot = f && f.shot;
    if (!shot) { this.textContent = '\u{1F5BC}'; return; }
    if (!this.shadowRoot) {
      const css = [...document.querySelectorAll('link[rel="stylesheet"], style')].map(n => n.outerHTML).join('');
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `${css}<style>:host{display:block;position:relative;overflow:hidden;max-width:100%}
        .snip-in{position:absolute;left:0;top:0;width:${shot.w}px;height:${shot.h}px;overflow:hidden;transform-origin:0 0}</style>
        <div class="snip-in"><div id="stage" style="position:absolute;left:${-shot.x}px;top:${-shot.y}px;width:1280px;height:720px;margin:0;transform:none">${shot.html}</div></div>`;
      root.querySelectorAll('[data-snip-scroll]').forEach(el => { const [t, l] = el.dataset.snipScroll.split(','); el.scrollTop = +t; el.scrollLeft = +l; });
      this._fit = () => {
        const p = this.parentElement; if (!p) return;
        const aw = p.clientWidth || shot.w, ah = p.clientHeight || 0;
        const k = Math.min(1, aw / shot.w, ah > 8 ? ah / shot.h : 1);
        this.style.width = shot.w * k + 'px'; this.style.height = shot.h * k + 'px';
        root.querySelector('.snip-in').style.transform = `scale(${k})`;
      };
      if (window.ResizeObserver && this.parentElement) new ResizeObserver(() => this._fit()).observe(this.parentElement);
    }
    requestAnimationFrame(() => this._fit && this._fit());
  }
});

const PicturesApp = (() => {
  const ICON = Files.ICON.png;
  let fileId = null, rootEl = null;
  function build(root, arg) { rootEl = root; if (arg) fileId = arg; render(); }
  function onArg(id) { fileId = id; render(); }
  function render() {
    const f = Files.byId(fileId);
    OS.setTitle('pictures');
    if (!f) { rootEl.innerHTML = '<div class="empty-app">No picture open.</div>'; return; }
    rootEl.innerHTML = `<div class="pic-app">
      <div class="pic-toolbar bevel-out"><button class="bevel-btn" data-grid>Open in Grid</button><button class="bevel-btn" data-ins>Open in Power BS</button></div>
      <div class="pic-frame bevel-in"><div class="pic-img">${f.html}</div></div></div>`;
    const nope = async (app) => {
      Sound.error();
      Game.stat('picturesAsData');
      await OS.dialog({ title: app, html: `<div class="dlg-msg">⚠️ ${app} can't open <b>${f.name}</b>.<br>It's a picture.</div>` });
    };
    rootEl.querySelector('[data-grid]').addEventListener('click', () => nope('Grid'));
    rootEl.querySelector('[data-ins]').addEventListener('click', () => nope('Power BS'));
  }
  return { id: 'pictures', title: 'Pictures', noIcon: true, windowTitle: () => 'Pictures - ' + (Files.byId(fileId) ? Files.byId(fileId).name : ''),
    iconSvg: ICON, width: 560, height: 440, x: 330, y: 120, build, onArg,
    current: () => (Files.byId(fileId) ? fileId : null),
    onCopy: () => (Files.byId(fileId) ? Clip.copy(fileId) : false) };
})();

const NotesApp = (() => {
  const ICON = Files.ICON.list;
  let fileId = null, rootEl = null;
  function build(root, arg) { rootEl = root; if (arg) fileId = arg; render(); }
  function onArg(id) { fileId = id; render(); }
  function render() {
    const f = Files.byId(fileId);
    OS.setTitle('notes');
    if (!f) { rootEl.innerHTML = '<div class="empty-app">No file open.</div>'; return; }
    // The only text file in the game: 40 filter changes from Morgan (Day 6). Apply them in order; each line shows what's
    // filtered out so far, so the list stays readable (Josh, Nov 8: "no way to tell which filter is needed").
    const out = new Set();
    const lines = Tickets.FILTER_OPS.map(o => {
      const k = `${o.f}: ${o.v}`;
      if (o.op === 'remove') out.add(k); else out.delete(k);
      const now = [...out].sort();
      return `<div class="nline"><span class="nn">${o.n}.</span> <b>${o.f}:</b> ${o.op === 'remove' ? '➖ remove' : '➕ add back'} <b>${o.v}</b>
        <span class="sq" style="width:${o.note[0]}px"></span><span class="sq" style="width:${o.note[1]}px"></span>
        <span class="nsofar">filtered out so far: ${now.length ? now.join(', ') : 'nothing'}</span></div>`;
    });
    rootEl.innerHTML = `<div class="notes-app bevel-in"><div class="nline nhead"><b>apply in order, 1 to 40</b></div>${lines.join('')}
      <div class="nline end">-- end of list --</div></div>`;
  }
  return { id: 'notes', title: 'Notes', noIcon: true, windowTitle: () => (Files.byId(fileId) ? Files.byId(fileId).name : 'Notes') + ' - Notes',
    iconSvg: ICON, width: 520, height: 560, x: 600, y: 60, build, onArg };
})();
