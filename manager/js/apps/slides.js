// Slidewinder: the slide deck app (Josh, Nov 6). Juniors don't make decks, they fill in the Boss's template:
// drag (or Ctrl+V) snips onto the slides, connect the dots, Save, send it back. Not installed until you call IT.
// A deck file: { kind:'deck', slides (working), saved (on disk), unsaved, theme, transition }.
// Each slide: { title, want: 'data'|'chart'|'dots', hint, pic: {fileId, html, snip, x, y, w, h} | null, line: bool }
const SlidesApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="5" width="26" height="18" fill="#fff" stroke="#000" stroke-width="2"/><rect x="3" y="5" width="26" height="5" fill="#C0392B" stroke="#000" stroke-width="2"/>
    <path d="M8 19 C11 12 14 22 17 15 S23 12 25 17" fill="none" stroke="#E67E22" stroke-width="2.5"/>
    <path d="M16 23v5M11 28h10" stroke="#000" stroke-width="2"/></svg>`;
  const SW = 560, SH = 315;                                  // a slide, in slide units (16:9)
  const DOTS = [[110, 235], [450, 120]];                     // A and B
  const THEMES = ['Corporate Blue', 'Synergy Sunset', 'Comic Neon'];
  const TRANSITIONS = ['None', 'Fade', 'Star Wipe', 'Spin (x3)', 'Boardroom Bounce'];
  let installed = false, deckId = null, cur = 0, selPic = false, rootEl = null;

  const deck = () => Files.byId(deckId);
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- getting it: IT installs it ----------
  function openDeck(id) {
    if (!installed) { notInstalled(id); return; }
    OS.open('slides', id);
  }
  async function notInstalled(id) {
    Sound.error();
    const f = Files.byId(id);
    const v = await OS.dialog({ title: 'Open', width: 420,
      html: `<div class="dlg-msg">⚠️ No app on this computer can open <b>${f ? f.name : '.slides files'}</b>.<br>
        <b>Slidewinder</b> is not installed.<br><small>Software is installed by IT (\u{1F4DE} IT Helpdesk, top right of your desktop).</small></div>`,
      buttons: [{ label: '\u{1F4DE} Call the IT Helpdesk', value: 'call', cls: 'primary' }, { label: 'OK', value: null }] });
    if (v !== 'call') return;
    Game.stat('slidesCalls');
    const ok = await Password.hold({ want: 'slides' });
    if (ok) install(id);
  }
  function install(openId) {
    OS.dialog({ title: 'Slidewinder 97 Setup', width: 420, buttons: [], modeless: true,   // keep working while it installs
      build(body, done, box) {
        box.querySelector('.b-close').style.visibility = 'hidden';
        body.innerHTML = '<div class="dlg-msg">Installing <b>Slidewinder 97</b> (Business Edition)...<br><small>Do not turn off your computer.</small></div><div class="progress bevel-in"><i></i></div><div class="pct">0%</div>';
        const bar = body.querySelector('.progress i'), pct = body.querySelector('.pct');
        let p = 0, stall = 0;
        const iv = setInterval(() => {
          if (p >= 97 && stall++ < 14) { pct.textContent = '97% (installing clip art)'; return; }
          p = Math.min(100, p + 7);
          bar.style.width = p + '%'; pct.textContent = p + '%';
          if (p >= 100) { clearInterval(iv); setTimeout(() => done(), 300); }
        }, 120);
      } }).then(() => {
      installed = true;
      OS.showIcon('slides');
      Game.stat('slidesInstalled');
      Sound.chime();
      Comms.email({ from: 'it', subj: 'Software installed: Slidewinder 97', silent: true,
        body: [['Slidewinder', 'installed', '✅', 40], [70, 'license', 'expires', 'Friday', 50], [60, 'do not reply', 40]] });
      if (openId) OS.open('slides', openId);
    });
  }

  // ---------- undo / redo (per deck) ----------
  const hist = {};
  const Hs = () => (hist[deckId] = hist[deckId] || { u: [], r: [] });
  const state = d => JSON.stringify({ slides: d.slides, theme: d.theme, transition: d.transition });
  function remember(pre) {
    const d = deck(); if (!d) return;
    const h = Hs(); h.u.push(pre || state(d)); if (h.u.length > 60) h.u.shift(); h.r = [];
  }
  function step(from, to, sound) {
    const d = deck(); if (!d) return false;
    const h = Hs();
    if (!h[from].length) { Sound.error(); return false; }
    h[to].push(state(d));
    Object.assign(d, JSON.parse(h[from].pop()));
    selPic = false; Game.stat(from === 'u' ? 'undos' : 'redos'); Sound.ping(sound); changed();
    return true;
  }
  const undo = () => step('u', 'r', 0), redo = () => step('r', 'u', 2);
  const undoItems = () => { const h = deckId ? Hs() : { u: [], r: [] }; return [{ label: 'Undo (Ctrl+Z)', disabled: !h.u.length, fn: undo }, { label: 'Redo (Ctrl+Y)', disabled: !h.r.length, fn: redo }, '-']; };

  // ---------- editing ----------
  function changed() { const d = deck(); if (d) { d.unsaved = true; OS.setTitle('slides'); } render(); }
  function placePic(i, fileId) {
    const d = deck(), f = Files.byId(fileId);
    if (!d || !f || f.kind !== 'png') return false;
    const s = d.slides[i];
    if (!s || s.want === 'dots' || s.locked) return false;          // a locked slide is the Boss's (Day 3)
    const chart = f.snip && f.snip.source === 'chart';
    const w = chart ? 300 : 420, h = chart ? 225 : 210;
    remember();
    s.pic = { fileId, html: f.html, snip: clone(f.snip || {}), x: (SW - w) / 2, y: 70, w, h };
    cur = i; selPic = true;
    Game.stat('slidePastes');
    Sound.pop(); setTimeout(() => Sound.ping(3), 120);
    changed();
    check(i);
    return true;
  }
  // The little green checkmark when something lands on a slide.
  function check(i) {
    const el = rootEl && rootEl.querySelector('.sw-slide');
    if (!el) return;
    const c = document.createElement('div');
    c.className = 'sw-check';
    c.textContent = '✅';
    el.appendChild(c);
    setTimeout(() => c.remove(), 1200);
  }
  function deletePic() {
    const d = deck(); const s = d && d.slides[cur];
    if (!s || !s.pic || s.locked) return false;
    remember();
    s.pic = null; selPic = false; Sound.click(); changed();
    return true;
  }
  async function save() {
    const d = deck();
    if (!d) { Sound.error(); return; }
    d.saved = clone(d.slides);
    d.unsaved = false;
    d.modified = 'today';
    Game.stat('deckSaves');
    Sound.pop();
    OS.toast(`${Files.ICON.deck}<div><b>Saved</b><br>${d.name}</div>`, { timeout: 3000 });
    OS.setTitle('slides');
    Game.emit('files');
    render();
  }
  async function openPicker() {
    const f = await Files.pick({ title: 'Open', kinds: ['deck'] });
    if (f) { deckId = f.id; cur = firstOpen(f.id); selPic = false; OS.setTitle('slides'); render(); }
  }

  // ---------- the walkthrough: the Boss's checklist, computed from what you've done ----------
  // [text, done, 'snip' when the step is "click ✂ Snip"]. Built from the deck's own slides: a locked slide (the Boss
  // made it, Day 3) is already done; a data / chart slide wants a snip; a dots slide wants the line.
  function steps(d) {
    const pngs = Files.list.filter(f => f.kind === 'png' && f.snip && f.snip.source !== 'incoming');
    const want = (s, src) => s && s.pic && s.pic.snip && s.pic.snip.source === src;
    const dataSnip = pngs.some(f => f.snip.source === 'grid');
    const chartSnip = pngs.some(f => f.snip.source === 'chart');
    // Which file and which chart, by name (Josh, Nov 8 findability test: "your cleaned sheet" didn't say which).
    const def = Tickets.FILES[d.defId] || {}, from = def.snipFrom || {};
    const out = [];
    d.slides.forEach((s, i) => {
      const n = i + 1;
      if (s.locked) out.push([`Slide ${n}: done by the Boss`, true]);
      else if (s.want === 'data') out.push([from.sheet ? `✂ Snip ${from.sheet} (cleaned) in Grid` : '✂ Snip your cleaned sheet in Grid', dataSnip || want(s, 'grid'), 'snip'],
        [`Drag it onto slide ${n} (or Ctrl+V / right-click ▸ Paste)`, want(s, 'grid')]);
      else if (s.want === 'chart') out.push([from.chart ? `✂ Snip your "${from.chart}" chart in Power BS` : '✂ Snip your chart in Power BS', chartSnip || want(s, 'chart'), 'snip'],
        [`Drag it onto slide ${n}`, want(s, 'chart')]);
      else out.push([`Slide ${n}: connect the dots (drag from A to B)`, !!s.line]);
    });
    out.push(['File ▸ Save, then attach it to a reply', !d.unsaved && JSON.stringify(d.saved) !== JSON.stringify(def.slides || [])]);
    return out;
  }

  // ---------- drawing ----------
  function picHtml(p, sel) {
    const chart = p.snip && p.snip.source === 'chart';
    const nw = chart ? 440 : 640, nh = chart ? 330 : 320;
    return `<div class="sw-pic${sel ? ' sel' : ''}" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px">
      <div class="sw-pic-in" style="width:${nw}px;height:${nh}px;transform:scale(${p.w / nw},${p.h / nh})">${p.html}</div>
      ${sel ? '<i class="sw-handle"></i>' : ''}</div>`;
  }
  function slideBody(s, big) {
    if (s.want === 'dots') {
      const [a, b] = DOTS;
      return `<svg class="sw-dots" viewBox="0 0 ${SW} ${SH}">
        ${s.line ? `<line class="sw-line" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>` : ''}
        <line class="sw-temp" x1="0" y1="0" x2="0" y2="0" visibility="hidden"/>
        ${DOTS.map(([x, y], i) => `<g class="sw-dot" data-dot="${i}"><circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y + 34}" text-anchor="middle">${'AB'[i]}</text></g>`).join('')}
        ${big && !s.line ? `<text class="sw-prompt" x="${SW / 2}" y="${SH - 18}" text-anchor="middle">Connect the dots: drag from A to B</text>` : ''}</svg>`;
    }
    if (s.pic) return picHtml(s.pic, big && selPic && !s.locked) + (big && s.locked ? '<div class="sw-locked">✅ done by the Boss</div>' : '');
    return `<div class="sw-zone">${big ? `<span>\u{1F4CB} ${s.hint}</span><small>Drag a snip here, Ctrl+V, or right-click ▸ Paste</small>` : ''}</div>`;
  }
  function render() {
    if (!rootEl || !rootEl.isConnected) return;
    OS.setTitle('slides');
    const d = deck();
    if (!d) {
      rootEl.innerHTML = `<div class="sw-app"><div class="sw-empty"><div class="sw-logo">${ICON}</div><b>Slidewinder 97</b>
        <button class="bevel-btn" data-open>\u{1F4C2} Open a deck...</button><small>(Decks come as email attachments: .slides)</small></div></div>`;
      rootEl.querySelector('[data-open]').addEventListener('click', openPicker);
      return;
    }
    cur = Math.min(cur, d.slides.length - 1);
    const s = d.slides[cur];
    const st = steps(d), next = st.findIndex(x => !x[1]);
    const snips = Files.list.filter(f => f.kind === 'png' && f.snip && f.snip.source !== 'incoming').slice().reverse();   // only YOUR snips, not pictures people sent (Nov 8)
    const filled = x => (x.want === 'dots' ? x.line : !!x.pic);
    const theme = 'th-' + (d.theme || THEMES[0]).toLowerCase().replace(/\W+/g, '-');
    rootEl.innerHTML = `
      <div class="sw-app">
        <div class="ins-menubar">
          ${menu('File', [['\u{1F4C2} Open...', 'open'], ['\u{1F4BE} Save (Ctrl+S)', 'save']])}
          ${menu('Design', THEMES.map(t => [(t === d.theme ? '● ' : '○ ') + t, 'theme:' + t]))}
          ${menu('Transitions', TRANSITIONS.map(t => [(t === d.transition ? '● ' : '○ ') + t, 'trans:' + t]))}
          <span class="menu-help" title="Help is not available">Help</span>
        </div>
        <div class="sw-main">
          <div class="sw-thumbs bevel-in">${d.slides.map((x, i) => `
            <div class="sw-thumb${i === cur ? ' cur' : ''}" data-s="${i}"><span class="n">${i + 1}</span>
              <div class="sw-mini ${theme}"><b>${x.title}</b><div class="sw-mini-body">${slideBody(x, false)}</div></div>
              ${filled(x) ? '<em class="ok">✅</em>' : ''}</div>`).join('')}</div>
          <div class="sw-stage">
            <div class="sw-slide ${theme} tr-${(d.transition || 'None').toLowerCase().replace(/\W+/g, '-')}" data-slide>
              <div class="sw-title">${s.title}</div>
              <div class="sw-body" data-body>${slideBody(s, true)}</div>
              <div class="sw-foot">Synergex • CONFIDENTIAL • ${cur + 1}</div>
            </div>
            <div class="sw-under">Slide ${cur + 1} of ${d.slides.length} • ${d.theme} • Transition: ${d.transition}</div>
          </div>
          <div class="sw-side bevel-in">
            <div class="ins-head">\u{1F4CB} To do</div>
            <ol class="sw-steps">${st.map(([t, ok], i) => `<li class="${ok ? 'ok' : ''}${i === next ? ' next' : ''}">${ok ? '✅' : '⬜'} ${t}</li>`).join('')}</ol>
            <div class="ins-head">\u{1F5BC} Your snips</div>
            <div class="sw-tray">${snips.length ? snips.map(f => `<div class="sw-tthumb" data-file="${f.id}" title="${f.name}: drag onto a slide"><div class="sw-tpic">${f.html}</div><small>${f.name}</small></div>`).join('')
              : '<div class="sw-traynone">No snips yet.<br>Click ✂ Snip on the taskbar (or Work ▸ Snip).</div>'}</div>
          </div>
        </div>
        <div class="ins-status bevel-out"><span>${d.name}${d.unsaved ? ' • <b>unsaved</b>' : ''}</span><span class="sp"></span><span data-msg>${next < 0 ? 'All done. Attach it to a reply to the Boss.' : st[next][0]}</span></div>
      </div>`;
    wire(d, s);
    // The walkthrough points at the taskbar's Snip button when that's the next thing to do.
    const sb = document.getElementById('snip-btn');
    if (sb) sb.classList.toggle('pulse-me', OS.isFocused('slides') && next >= 0 && st[next][2] === 'snip');
  }
  const menu = (name, items) => `<div class="menu"><button class="menu-title">${name} ▾</button><div class="menu-list bevel-out">${items.map(([l, a]) => `<button data-act="${a}">${l}</button>`).join('')}</div></div>`;

  function wire(d, s) {
    const root = rootEl;
    root.querySelectorAll('.menu').forEach(m => m.querySelector('.menu-title').addEventListener('click', e => {
      e.stopPropagation(); Sound.click();
      const was = m.classList.contains('open');
      root.querySelectorAll('.menu.open').forEach(x => x.classList.remove('open'));
      if (!was) m.classList.add('open');
    }));
    root.addEventListener('click', e => { if (!e.target.closest('.menu')) root.querySelectorAll('.menu.open').forEach(x => x.classList.remove('open')); });
    root.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.act;
      root.querySelectorAll('.menu.open').forEach(x => x.classList.remove('open'));
      if (a === 'open') openPicker();
      else if (a === 'save') save();
      else if (a.startsWith('theme:')) { remember(); d.theme = a.slice(6); Game.stat('slideThemes'); Sound.pop(); changed(); }
      else if (a.startsWith('trans:')) { remember(); d.transition = a.slice(6); Game.stat('transitions'); Sound.pop(); changed(); playTransition(); }
    }));
    root.querySelectorAll('.sw-thumb').forEach(t => t.addEventListener('click', () => {
      const i = +t.dataset.s;
      if (i === cur) return;
      cur = i; selPic = false; Sound.click(); render(); playTransition();
    }));
    // drop zones: the current slide (and each thumbnail, for the non-dots slides)
    const body = root.querySelector('[data-body]');
    if (s.want !== 'dots' && !s.locked) Clip.dropzone(body, id => placePic(cur, id));
    root.querySelectorAll('.sw-thumb').forEach(t => { const i = +t.dataset.s; if (d.slides[i].want !== 'dots' && !d.slides[i].locked) Clip.dropzone(t, id => placePic(i, id)); });
    root.querySelectorAll('.sw-tthumb').forEach(t => { Clip.draggable(t, t.dataset.file); t._onClick = () => { Sound.click(); }; });
    // the picture on the slide: select, move, resize (not the Boss's own)
    const pic = body.querySelector('.sw-pic');
    if (pic && !s.locked) wirePic(pic, s);
    body.addEventListener('pointerdown', e => { if (!e.target.closest('.sw-pic') && selPic) { selPic = false; render(); } });
    if (s.want === 'dots') wireDots(body, s);
  }

  // Slide units <-> screen pixels (the stage is scaled).
  const unit = el => { const r = el.getBoundingClientRect(); return { r, k: SW / r.width }; };
  function wirePic(pic, s) {
    pic.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.stopPropagation(); e.preventDefault();
      if (!selPic) { selPic = true; Sound.click(); render(); return; }
      const resize = e.target.classList.contains('sw-handle');
      const { k } = unit(rootEl.querySelector('[data-body]'));
      const p = s.pic, sx = e.clientX, sy = e.clientY, o = { ...p }, pre = state(deck());
      try { pic.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
      let moved = false;
      const move = ev => {
        const dx = (ev.clientX - sx) * k, dy = (ev.clientY - sy) * k;
        if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
        if (resize) {
          const w = Math.max(80, Math.min(SW - o.x, o.w + dx));
          p.w = w; p.h = Math.round(w * o.h / o.w);
        } else {
          p.x = Math.max(-p.w + 40, Math.min(SW - 40, o.x + dx));
          p.y = Math.max(0, Math.min(SH - 60, o.y + dy));
        }
        pic.style.left = p.x + 'px'; pic.style.top = p.y + 'px'; pic.style.width = p.w + 'px'; pic.style.height = p.h + 'px';
        const inner = pic.querySelector('.sw-pic-in');
        inner.style.transform = `scale(${p.w / parseFloat(inner.style.width)},${p.h / parseFloat(inner.style.height)})`;
      };
      const up = () => {
        pic.removeEventListener('pointermove', move); pic.removeEventListener('pointerup', up);
        if (moved) { remember(pre); Game.stat(resize ? 'slideResizes' : 'slideMoves'); changed(); }
      };
      pic.addEventListener('pointermove', move); pic.addEventListener('pointerup', up);
    });
  }
  // Drag from one dot to the other: a straight line. (Everyone draws a straight line.)
  function wireDots(body, s) {
    const svg = body.querySelector('svg'), temp = svg.querySelector('.sw-temp');
    svg.querySelectorAll('.sw-dot').forEach(g => g.addEventListener('pointerdown', e => {
      e.preventDefault();
      const i = +g.dataset.dot, from = DOTS[i], to = DOTS[1 - i];
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
      const pt = ev => { const { r, k } = unit(svg); return [(ev.clientX - r.left) * k, (ev.clientY - r.top) * k]; };
      temp.setAttribute('x1', from[0]); temp.setAttribute('y1', from[1]); temp.setAttribute('x2', from[0]); temp.setAttribute('y2', from[1]);
      temp.setAttribute('visibility', 'visible');
      Sound.click();
      const move = ev => { const [x, y] = pt(ev); temp.setAttribute('x2', x); temp.setAttribute('y2', y); };
      const up = ev => {
        svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerup', up);
        temp.setAttribute('visibility', 'hidden');
        const [x, y] = pt(ev);
        if (Math.hypot(x - to[0], y - to[1]) < 30) {
          remember();
          s.line = true;
          Game.stat('dotsConnected');
          Sound.ping(4);
          changed();
          check(cur);
        }
      };
      svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up);
    }));
  }
  function playTransition() {
    const d = deck(), el = rootEl && rootEl.querySelector('.sw-slide');
    if (!d || !el || d.transition === 'None') return;
    el.classList.remove('play'); void el.offsetWidth; el.classList.add('play');
    if (d.transition === 'Star Wipe' || d.transition === 'Boardroom Bounce') Sound.chime();
  }

  // ---------- right-click menu ----------
  Clip.provide(t => {
    if (!t.closest('.win[data-app="slides"]')) return null;
    const d = deck(), s = d && d.slides[cur];
    const th = t.closest('.sw-tthumb');
    if (th) return [{ label: 'Copy', fn: () => Clip.copy(th.dataset.file) }, { label: 'Paste', disabled: true }];
    const tail = ['-', { label: '\u{1F5A8}️ Print', disabled: !d, fn: () => Clip.print(d.name) }, Clip.stapley()];
    if (t.closest('.sw-pic') && s && !s.locked) return undoItems().concat([{ label: 'Copy', fn: () => Clip.copy(s.pic.fileId) }, { label: 'Paste', disabled: !Clip.get(), fn: () => placePic(cur, Clip.get().fileId) }, '-', { label: 'Delete', fn: deletePic }], tail);
    if (t.closest('.sw-line')) return undoItems().concat([{ label: 'Delete line', fn: () => { remember(); s.line = false; Sound.click(); changed(); } }], tail);
    if (t.closest('[data-slide]') && s) return undoItems().concat([{ label: 'Copy', disabled: true }, { label: 'Paste', disabled: !Clip.get() || s.want === 'dots', fn: () => placePic(cur, Clip.get().fileId) }], tail);
    if (d) return undoItems().concat([{ label: 'Copy', disabled: true }, { label: 'Paste', disabled: true }], tail);
    return null;
  });

  // A deck opens on its first slide that's still yours to do (Day 3: slide 3; the Boss did 1 and 2).
  const firstOpen = id => { const d = Files.byId(id); const i = d && d.slides ? d.slides.findIndex(s => !s.locked) : 0; return Math.max(0, i); };
  function build(root, arg) {
    rootEl = root;
    if (arg) { deckId = arg; cur = firstOpen(arg); selPic = false; }
    render();
    Game.on('files', () => render(), root);
    Game.on('clip', () => render(), root);
  }
  function onArg(id) { deckId = id; cur = firstOpen(id); selPic = false; render(); }
  // Keys while Slidewinder is focused: Ctrl+S saves, Delete removes the selected picture, arrows change slides.
  document.addEventListener('keydown', e => {
    if (!OS.isFocused('slides') || document.querySelector('.modal-shade')) return;
    const d = deck(); if (!d) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save(); }
    else if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); (k === 'y' || e.shiftKey) ? redo() : undo(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && selPic) { e.preventDefault(); deletePic(); }
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') { if (cur < d.slides.length - 1) { cur++; selPic = false; render(); playTransition(); } }
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') { if (cur > 0) { cur--; selPic = false; render(); playTransition(); } }
  });

  async function beforeClose() {
    const d = deck();
    if (!d || !d.unsaved) return true;
    const v = await OS.dialog({ title: 'Slidewinder', html: `<div class="dlg-msg">Save changes to <b>${d.name}</b>?</div>`,
      buttons: [{ label: 'Save', value: 'save', cls: 'primary' }, { label: "Don't save", value: 'no' }, { label: 'Cancel', value: null }] });
    if (v === null) return false;
    if (v === 'save') await save();
    else { d.slides = clone(d.saved); d.unsaved = false; Game.emit('files'); }
    return true;
  }

  return {
    id: 'slides', title: 'Slidewinder', noIcon: true, iconSvg: ICON, width: 940, height: 600, x: 150, y: 16,
    windowTitle: () => { const d = deck(); return 'Slidewinder 97 - ' + (d ? d.name + (d.unsaved ? ' *' : '') : '(no deck)'); },
    build, onArg, beforeClose,
    onClose() { const sb = document.getElementById('snip-btn'); if (sb) sb.classList.remove('pulse-me'); },
    onBlur() { const sb = document.getElementById('snip-btn'); if (sb) sb.classList.remove('pulse-me'); },
    onFocus() { render(); },
    onCopy: () => { const d = deck(), s = d && d.slides[cur]; return s && s.pic && selPic ? Clip.copy(s.pic.fileId) : false; },
    onPaste: id => placePic(cur, id),
    openDeck, install,
    get installed() { return installed; },
    dump: () => ({ installed }),
    load: d => { installed = !!d.installed; if (installed) OS.showIcon('slides'); }
  };
})();
