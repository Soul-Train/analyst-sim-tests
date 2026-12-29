// Insight: connect to a saved spreadsheet, drag a field onto the canvas, pick a chart type, fix the color,
// apply filters, style it (or MAKE IT POP), Save the dashboard, or Export it to a table.
// Insight reads the file as last SAVED (forgot to save = dirty chart). Locked until IT grants access.
const InsightApp = (() => {
  // Our original logo: a line chart going down. Very on brand.
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="2" width="28" height="28" rx="3" fill="#fff" stroke="#000" stroke-width="2"/>
    <path d="M6 9 L12 13 L17 11 L22 19 L26 24" fill="none" stroke="#D9342B" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M26 24 l-5 -1 M26 24 l1 -5" stroke="#D9342B" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M5 27 H27" stroke="#888" stroke-width="1.5"/></svg>`;

  const W = 440, H = 330;
  const FILTERABLE = { Region: { col: 1, values: ['North', 'South', 'East', 'West'] }, Status: { col: 4, values: ['Open', 'Closed'] } };
  // Persistent workspace (survives closing the window).
  const ws = { conn: null, chart: null, firstConnect: true };
  let rootEl = null, animate = true;
  let dragging = false, pendingRender = false;
  let hiKeys = [];                                  // the group keys in drawn order (what a mark's data-hk points at)

  // ---------- several charts on one page (Josh, Nov 15: a small + after Bar / Line / Pie, "Add a new chart") ----------
  // Each chart is a slot with its own data (on Day 2 the Boss's two charts come from two files) and its own chart.
  // ws.conn / ws.chart / ws.pendType always mean the picked slot's, so everything built for the one chart (type,
  // color, style, filters, highlight, export, snip) works on whichever chart you clicked. Up to 4: 2 side by side,
  // 3-4 in a 2×2.
  const MAX_SLOTS = 4;
  function slots() {
    if (!ws.slots || !ws.slots.length) { ws.slots = [{ conn: ws.conn, chart: ws.chart, pendType: ws.pendType || null }]; ws.sel = 0; }
    if (!(ws.sel >= 0 && ws.sel < ws.slots.length)) ws.sel = 0;
    return ws.slots;
  }
  function stash() { const s = slots()[ws.sel]; s.conn = ws.conn; s.chart = ws.chart; s.pendType = ws.pendType || null; }
  // What's on the page, to tell whether it changed since the last save (the "Save first?" box in js/clip.js).
  function pageSig() { stash(); return JSON.stringify(ws.slots.filter(s => s.conn && s.chart).map(s => [s.conn.fileId, s.chart, s.conn.data])); }
  const savedDash = () => (ws.dashId && Files.byId(ws.dashId)) || null;
  function pickSlot(i) { stash(); ws.sel = i; const s = ws.slots[i]; ws.conn = s.conn; ws.chart = s.chart; ws.pendType = s.pendType; }
  const filled = () => { stash(); return ws.slots.filter(s => s.conn && s.chart).length; };
  // Run fn as if slot s were the picked one (drawing the other charts, their clean check), then put it back.
  function withSlot(s, fn) {
    const keep = [ws.conn, ws.chart, ws.pendType];
    ws.conn = s.conn; ws.chart = s.chart; ws.pendType = s.pendType;
    try { return fn(); } finally { [ws.conn, ws.chart, ws.pendType] = keep; }
  }
  // The picked chart with how many charts are on the page (a "next to your other chart" ask checks it: spec.page).
  const withCount = ch => (ch ? Object.assign({}, ch, { pageCount: filled() }) : ch);
  function addChart() {
    Sound.unlock();
    stash();
    if (!slots()[0].chart && slots().length === 1) { Sound.error(); flashMsg('Make your first chart, then + adds another next to it.'); return; }
    if (ws.slots.length >= MAX_SLOTS) { Sound.error(); flashMsg(`A page holds ${MAX_SLOTS} charts.`); return; }
    ws.slots.push({ conn: null, chart: null, pendType: null });
    pickSlot(ws.slots.length - 1);
    Game.stat('chartsAdded');
    Sound.pop(); animate = true;
    render();
    flashMsg('New chart: connect its data, then drag a field onto it.');
  }
  function removeChart() {
    stash();
    if (ws.slots.length > 1) {
      ws.slots.splice(ws.sel, 1);
      ws.sel = Math.max(0, ws.sel - 1);
      const s = ws.slots[ws.sel]; ws.conn = s.conn; ws.chart = s.chart; ws.pendType = s.pendType;
    } else { ws.chart = null; ws.pendType = null; }
    Sound.click(); animate = false;
    render();
  }

  Settings.define('insight', 'Power BS', [
    { key: 'color', label: 'Default chart color', type: 'select', options: ['Pink'], value: 'Pink', locked: 'Set by the Brand Team' },
    { key: 'animate', label: 'Animate charts', type: 'check', value: true },
    { key: 'exec', label: 'Executive mode (always make it pop)', type: 'check', value: false, locked: 'VP and above' },
    { key: 'refresh', label: 'Auto-refresh data', type: 'check', value: false, locked: 'Requires Premium license' }
  ]);

  function mix(hex, t) {
    const n = parseInt(hex.slice(1), 16);
    const ch = s => Math.round(((n >> s) & 255) * (1 - t) + 255 * t);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }
  function shade(hex, t) {
    const n = parseInt(hex.slice(1), 16);
    const ch = s => Math.round(((n >> s) & 255) * (1 - t));
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // Count mode (Josh, Nov 6): a sheet without the sales columns (a staff list...) still charts. Its own columns
  // become the fields and every row counts as 1 ("Headcount by Dept"). DUP/TEST rows left in count twice: messy.
  const counting = () => !!(ws.conn && ws.conn.cols);
  const fields = () => (counting() ? ws.conn.cols : Tickets.FIELDS);
  const chartTitle = g => (counting() ? (ws.conn.cols[0] === 'Name' ? 'Headcount' : 'Count') : 'Revenue') + ' by ' + fields()[g];
  // Group key for a row. Field 5 (Year) is derived from Date.
  function keyOf(row, group) {
    if (group === 5 && !counting()) {
      const d = row[3];
      const m = !d.dirty && /^(\d{4})-/.exec(d.text);
      return { key: m ? m[1] : (d.text.trim() || '(blank)'), bad: !m };
    }
    const kc = row[group];
    return { key: kc.text.trim() === '' ? '(blank)' : kc.text.trim(), bad: kc.dirty };
  }
  function excludedRow(row) {
    const ex = (ws.chart && ws.chart.excluded) || [];
    if (counting()) return false;
    return ex.some(k => { const [f, v] = k.split(':'); return row[FILTERABLE[f].col].text.trim() === v; });
  }
  function groups(group, data = ws.conn.data) {
    const map = new Map();
    data.forEach(row => {
      if (excludedRow(row)) return;
      const { key, bad } = keyOf(row, group);
      const g = map.get(key) || { key, value: 0, bad: false };
      if (counting()) {
        g.value += 1;
        if (bad || row[0].flag) g.bad = true;
        map.set(key, g);
        return;
      }
      const rc = row[2];
      const val = rc.dirty ? 0 : (parseFloat(rc.text) || 0);
      g.value += val;
      if (bad || rc.dirty) g.bad = true;
      map.set(key, g);
    });
    const out = [...map.values()];
    if (group === 5) out.sort((a, b) => a.key.localeCompare(b.key));
    return out;
  }
  const usedClean = () => {
    if (!ws.conn || !ws.chart) return false;
    if (counting()) return Files.dirtyTotal(ws.conn.data) === 0;     // a headcount: duplicates, not-yet-started people and blanks all count wrong
    const col = ws.chart.group === 5 ? 3 : ws.chart.group;
    return Files.dirtyCount(ws.conn.data, col) === 0 && Files.dirtyCount(ws.conn.data, 2) === 0;
  };

  // ---------- drawing ----------
  function defsFor(color) {
    return `<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" fill="#F3B4B0"/><rect width="4" height="8" fill="#D9342B"/></pattern>
      <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(color, 0.55)}"/><stop offset="1" stop-color="${shade(color, 0.25)}"/></linearGradient>
      <radialGradient id="rgrad"><stop offset="0" stop-color="${mix(color, 0.6)}"/><stop offset="1" stop-color="${shade(color, 0.2)}"/></radialGradient>
      <filter id="pop-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="4" dy="5" stdDeviation="2" flood-opacity="0.45"/></filter></defs>`;
  }
  const axes = (x0, x1, y0, y1) => `<line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="#444" stroke-width="2"/>
    <line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}" stroke="#444" stroke-width="2"/>`;
  const xLabel = (x, y, key) => `<text class="lbl" transform="translate(${x + 4},${y + 12}) rotate(-45)" text-anchor="end" font-size="11" fill="#000">${esc(key.slice(0, 11))}</text>`;

  // Highlight (Josh, Nov 9; Day 4): click a bar, slice or dot and it becomes the answer: it keeps its color with a gold
  // edge and a trophy, the others go gray. `hi` = the picked group's key (ws.chart.hi), or null. Each clickable mark
  // carries data-hk = its place in the drawn order (hiKeys, filled by render()).
  const GRAY = '#C9CED6', GOLD = '#FFD34D';
  const trophy = (x, y) => `<text class="hi-trophy" x="${x}" y="${y}" text-anchor="middle" font-size="20">\u{1F3C6}</text>`;
  function barSvg(gs, color, st, hi) {
    const x0 = 44, x1 = W - 16, y0 = 24, y1 = 250;
    const max = Math.max(1, ...gs.map(g => g.value));
    const band = (x1 - x0) / Math.max(1, gs.length), bw = Math.min(46, band * 0.66);
    const fill = st.gradient ? 'url(#grad)' : color;
    let s = axes(x0, x1, y0, y1);
    if (!gs.length) return s + `<text x="${W / 2}" y="140" text-anchor="middle" font-size="15" fill="#888">Everything is filtered out</text>`;
    gs.forEach((g, i) => {
      // (the tallest bar stops a little short when something is highlighted, so its trophy fits above it)
      const h = Math.max(g.value / max * (y1 - y0 - (hi != null ? 22 : 0)), g.bad && g.value === 0 ? 16 : 2);
      const x = x0 + band * i + (band - bw) / 2, y = y1 - h;
      const dim = hi != null && g.key !== hi, lit = hi != null && g.key === hi;
      const f = g.bad ? 'url(#hatch)' : dim ? GRAY : fill;
      s += `<g class="bar" data-hk="${i}" style="--d:${i * 45}ms">`;
      if (st.threeD && !g.bad) {
        const dx = 9, dy = 7;
        s += `<polygon points="${x + bw},${y} ${x + bw + dx},${y - dy} ${x + bw + dx},${y1 - dy} ${x + bw},${y1}" fill="${dim ? '#9AA0A8' : shade(color, 0.4)}" stroke="#222" stroke-width="1"/>
              <polygon points="${x},${y} ${x + dx},${y - dy} ${x + bw + dx},${y - dy} ${x + bw},${y}" fill="${dim ? '#E2E5EA' : mix(color, 0.35)}" stroke="#222" stroke-width="1"/>`;
      }
      if (lit) s += `<rect x="${x - 3}" y="${y - 3}" width="${bw + 6}" height="${h + 3}" fill="${GOLD}"/>`;
      s += `<rect x="${x}" y="${y}" width="${bw}" height="${h}" fill="${f}" stroke="${g.bad ? '#D9342B' : dim ? '#888' : '#222'}" stroke-width="1.5"/></g>`;
      if (lit) s += trophy(x + bw / 2, y - 7);
      else if (g.bad) s += `<text x="${x + bw / 2}" y="${y - 4}" text-anchor="middle" font-size="14" font-weight="bold" fill="#D9342B">!</text>`;
      s += xLabel(x + bw / 2, y1, g.key);
    });
    return s;
  }

  function lineSvg(gs, color, st, hi) {
    const x0 = 44, x1 = W - 10, y0 = 24, y1 = 250;
    const max = Math.max(1, ...gs.map(g => g.value));
    const band = (x1 - x0) / gs.length;
    const pts = gs.map((g, i) => [x0 + band * i + band / 2, y1 - g.value / max * (y1 - y0)]);
    let s = axes(x0, x1, y0, y1);
    if (!pts.length) return s + `<text x="${W / 2}" y="140" text-anchor="middle" font-size="15" fill="#888">Everything is filtered out</text>`;
    if (st.gradient) s += `<path d="M${pts[0][0]} ${y1} L${pts.map(p => p.join(' ')).join(' L')} L${pts[pts.length - 1][0]} ${y1}Z" fill="url(#grad)" opacity="0.6"/>`;
    if (st.threeD) s += `<path d="M${pts.map(p => (p[0] + 6) + ' ' + (p[1] + 6)).join(' L')}" fill="none" stroke="${shade(color, 0.5)}" stroke-width="5" stroke-linejoin="round"/>`;
    s += `<path class="linedraw" pathLength="1" d="M${pts.map(p => p.join(' ')).join(' L')}" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round"/>`;
    pts.forEach((p, i) => {
      const g = gs[i], lit = hi != null && g.key === hi, dim = hi != null && !lit;
      if (lit) s += `<circle cx="${p[0]}" cy="${p[1]}" r="12" fill="${GOLD}"/>` + trophy(p[0], Math.max(18, p[1] - 16));
      s += `<circle class="dot" data-hk="${i}" style="--d:${300 + i * 60}ms" cx="${p[0]}" cy="${p[1]}" r="${lit ? 8 : 6}" fill="${g.bad ? '#D9342B' : lit ? color : dim ? GRAY : '#fff'}" stroke="${g.bad ? '#7A0F0A' : dim ? '#888' : '#222'}" stroke-width="2"/>`;
      s += xLabel(p[0], y1, g.key);
    });
    return s;
  }

  function pieSvg(gs, color, st, hi) {
    const cx = 150, cy = 160, r = 120;
    const live = gs.filter(g => g.value > 0);
    const total = live.reduce((a, g) => a + g.value, 0) || 1;
    if (!live.length) return `<text x="${cx}" y="${cy}" text-anchor="middle" font-size="16" fill="#D9342B">Nothing to slice yet</text>`;
    const isDim = g => hi != null && g.key !== hi;
    const sliceFill = (g, i) => g.bad ? 'url(#hatch)' : isDim(g) ? mix('#9AA0A8', (i % 4) * 0.16) : st.gradient ? (i % 2 ? 'url(#rgrad)' : 'url(#grad)') : mix(color, (i % 4) * 0.16);
    let cup = '';
    const slices = (fillFn, cls) => {
      let a0 = -Math.PI / 2, s = '', top = '';
      live.forEach((g, i) => {
        const a1 = a0 + g.value / total * Math.PI * 2;
        const p = ang => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
        const [sx, sy] = p(a0), [ex, ey] = p(a1);
        const d = live.length === 1 ? `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
          : `M${cx} ${cy}L${sx} ${sy}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${ex} ${ey}Z`;
        const lit = cls === 'slice' && hi != null && g.key === hi;
        const path = `<path class="${cls}"${cls === 'slice' ? ` data-hk="${i}"` : ''} style="--d:${i * 40}ms" d="${d}" fill="${fillFn(g, i)}" stroke="${lit ? GOLD : '#fff'}" stroke-width="${lit ? 5 : 2}"/>`;
        if (lit) { top = path; const m = (a0 + a1) / 2; cup = trophy(cx + r * 0.6 * Math.cos(m), cy + r * 0.6 * Math.sin(m) + 7); } else s += path;   // the picked slice is drawn last, so its gold edge is on top
        a0 = a1;
      });
      return s + top;
    };
    let s;
    if (st.threeD) {
      // Tilted, with a dark extruded edge. Very executive.
      s = `<g transform="translate(0,62) scale(1,0.62)">` +
        [24, 18, 12, 6].map(o => `<g transform="translate(0,${o / 0.62})">${slices((g, i) => shade(color, 0.45 + (i % 2) * 0.1), 'slice-depth')}</g>`).join('') +
        `${slices(sliceFill, 'slice')}${cup}</g>`;
    } else s = slices(sliceFill, 'slice') + cup;
    live.slice(0, 14).forEach((g, i) => {
      const y = 22 + i * 21;
      s += `<rect x="300" y="${y}" width="12" height="12" fill="${g.bad ? 'url(#hatch)' : isDim(g) ? mix('#9AA0A8', (i % 4) * 0.16) : mix(color, (i % 4) * 0.16)}" stroke="#222"/>
            <text class="lbl" x="318" y="${y + 11}" font-size="12" fill="#000">${esc(g.key.slice(0, 11))}</text>`;
    });
    return s;
  }

  function extras(st) {
    let s = '';
    if (st.logo) s += `<g class="logo" transform="translate(${W - 92},4)"><rect width="88" height="26" rx="13" fill="#000080"/>
      <circle cx="14" cy="13" r="8" fill="#F2C230"/><text x="26" y="17" font-size="11" font-weight="bold" fill="#fff">SYNERGEX</text></g>`;
    if (st.pop >= 1) [[30, 40], [400, 70], [210, 30], [90, 230], [360, 210], [250, 150], [140, 100]].forEach(([x, y], i) =>
      s += `<text class="sparkle" style="--d:${i * 0.23}s" x="${x}" y="${y}" font-size="${16 + (i % 3) * 6}">✨</text>`);
    if (st.pop >= 3) s += `<g class="spin-arrow" transform="translate(395,40)"><g><path d="M-24 0 A24 24 0 1 1 0 24" fill="none" stroke="#D9342B" stroke-width="7"/>
      <path d="M0 14 L0 36 L-16 24 Z" fill="#D9342B"/></g></g>`;
    return s;
  }

  // A file too big for Insight: the window goes white and says (Not Responding). Wait it out, or close it.
  async function notResponding() {
    const w = document.querySelector('.win[data-app="insight"]');
    if (!w) return true;
    const t = w.querySelector('.t-text'), old = t.textContent;
    w.classList.add('hung');
    t.textContent = old + ' (Not Responding)';
    Game.stat('notResponding');
    await new Promise(r => setTimeout(r, 3500));
    const v = await OS.dialog({ title: 'Power BS', within: w, html: '<div class="dlg-msg">⚠️ <b>Power BS is not responding.</b><br>If you close the program, you might lose information.</div>',
      buttons: [{ label: 'Wait for the program to respond', value: 'wait', cls: 'primary' }, { label: 'Close the program', value: 'close' }] });
    if (v === 'close') { w.classList.remove('hung'); OS.close('insight'); return false; }
    await new Promise(r => setTimeout(r, 3000));
    if (!w.isConnected) return false;
    w.classList.remove('hung');
    t.textContent = old;
    return true;
  }

  // ---------- connect / refresh / save / export ----------
  async function connect() {
    Sound.unlock(); Sound.click();
    const f = await Files.pick({ title: 'Connect to data', kinds: ['xlsx'], verb: 'Connect' });
    if (!f) return;
    await connectFile(f);
  }
  // Insight -> Warehouse, no file in between (unlocked after the first Warehouse task).
  async function connectLive() {
    Sound.unlock(); Sound.click();
    const f = WarehouseApp.liveFile();
    if (!f) {
      Sound.error();
      await OS.dialog({ title: 'Power BS', html: '<div class="dlg-msg">⚠️ Nothing to connect to yet.<br>Run a query in <b>PreQueL</b> first (one with Client, Region, Revenue, Date, Status).</div>' });
      return;
    }
    Game.stat('liveConnects');
    await connectFile(f);
  }
  async function connectFile(f) {
    // Not the sales columns: count mode (its own columns, every row counts 1).
    // A junk column you didn't delete (always the last one) isn't a field: it doesn't change which kind of sheet this is.
    const real = f.cols && f.cols.filter(c => !c.junk);
    const cols = real && real.map(c => c.name).join() !== Tickets.COLUMNS.map(c => c.name).join() ? real.map(c => c.name) : null;
    if (f.export) {
      Sound.error();
      await OS.dialog({ title: 'Power BS', html: `<div class="dlg-msg">⚠️ <b>${f.name}</b> is an exported table.<br>Power BS can't read this format.</div>` });
      return;
    }
    const def = Tickets.FILES[f.defId];
    if (def && def.huge && !(await notResponding())) return;
    await loadingBar(`Connecting to ${f.name}`, ws.firstConnect);
    ws.firstConnect = false;
    ws.conn = { fileId: f.id, name: f.name, defId: f.defId, ticketId: f.ticketId, data: Files.cloneCells(f.saved), cols };
    if (ws.chart && (cols || ws.chart.group >= fields().length)) ws.chart = null;   // a different kind of sheet: start over
    ws.dashName = null; ws.dashId = null;
    Game.stat('connects');
    Game.emit('insightConnect', ws.conn);
    Sound.pop();
    animate = true;
    render();
  }

  function refresh() {
    if (!ws.conn) return;
    const f = Files.byId(ws.conn.fileId);
    if (!f) return;
    Sound.click();
    ws.conn.data = Files.cloneCells(f.saved);
    animate = false;
    render();
    flashMsg('Refreshed from the saved file.');
  }

  function loadingBar(label, lie, step = 9) {
    return OS.dialog({
      title: 'Power BS', width: 420, buttons: [], within: rootEl && rootEl.closest('.win'),   // only Insight waits
      build(body, done, box) {
        box.querySelector('.b-close').style.visibility = 'hidden';
        body.innerHTML = `<div class="dlg-msg">${label}...</div><div class="progress bevel-in"><i></i></div><div class="pct">0%</div>`;
        const bar = body.querySelector('.progress i'), pct = body.querySelector('.pct');
        let p = 0, phase = 0;
        const set = v => { bar.style.width = v + '%'; pct.textContent = Math.floor(v) + '%'; };
        const iv = setInterval(() => {
          if (!lie) { p += step; set(Math.min(p, 100)); if (p >= 100) { clearInterval(iv); setTimeout(() => done(), 200); } return; }
          if (phase === 0) { p += 11; if (p >= 99) { p = 99; phase = 1; setTimeout(() => { phase = 2; }, 2600); } set(p); }
          else if (phase === 2) { p = 12; set(p); phase = 3; Sound.error(); body.querySelector('.dlg-msg').textContent = label + '... (still)'; }
          else if (phase === 3) { p += 6; set(Math.min(p, 100)); if (p >= 100) { clearInterval(iv); Game.stat('lyingBars'); setTimeout(() => done(), 250); } }
        }, 140);
      }
    });
  }

  async function save() {
    Sound.unlock();
    if (!ws.conn || !ws.chart) { Sound.error(); flashMsg('Nothing to save yet.'); return; }
    await loadingBar('Saving sprintboard', false, 8);
    // Every chart on the page goes in the file; the picked one is also its top-level chart (what one-chart code reads).
    stash();
    const all = ws.slots.filter(s => s.conn && s.chart);
    const page = all.length > 1 ? all.map(s => ({ srcId: s.conn.fileId, srcName: s.conn.name, defId: s.conn.defId, ticketId: s.conn.ticketId,
      cols: s.conn.cols, chart: JSON.parse(JSON.stringify(s.chart)), clean: withSlot(s, usedClean) })) : null;
    const f = Files.saveDash({ ticketId: ws.conn.ticketId, defId: ws.conn.defId, chart: withCount(ws.chart), clean: usedClean(), srcName: ws.conn.name, srcId: ws.conn.fileId, cols: ws.conn.cols,
      slots: page, sel: page ? Math.max(0, all.indexOf(ws.slots[ws.sel])) : 0 });
    ws.dashName = f.name; ws.dashId = f.id; ws.dashSig = pageSig(); OS.setTitle('insight');
    Sound.pop();
    OS.toast(`${Files.ICON.dash}<div><b>Saved to Documents</b><br>${f.name}</div>`, { timeout: 4000 });
    flashMsg(`Saved ${f.name}. Attach it to a reply.`);
  }

  // "Just make it a table": the current chart's numbers as a standalone spreadsheet. Different format from the source.
  async function exportTable() {
    Sound.unlock();
    if (!ws.conn || !ws.chart) { Sound.error(); flashMsg('Build something first.'); return; }
    await loadingBar('Exporting to a table (removing all insight)', false, 4);
    const gs = groups(ws.chart.group);
    const f = Files.saveExport({
      ticketId: ws.conn.ticketId, defId: ws.conn.defId, group: ws.chart.group, clean: usedClean(),
      cols: [fields()[ws.chart.group], counting() ? 'Count' : 'Sum of Revenue'], rows: gs.map(g => [g.key, String(g.value)]), srcName: ws.conn.name
    });
    Sound.pop();
    OS.toast(`${Files.ICON.xlsx}<div><b>Exported table</b><br>${f.name}</div>`, { buttons: [{ label: 'Open', fn: () => OS.open('grid', f.id) }], timeout: 5000 });
  }

  function flashMsg(t) { const m = rootEl && rootEl.querySelector('[data-msg]'); if (m) m.textContent = t; }

  // Opening Insight starts a blank new report. A saved dashboard reopens from My Files (arg = its file id) or File > Open.
  function openDash(id) {
    const d = id && Files.byId(id);
    ws.slots = null; ws.sel = 0; ws.pendType = null;
    if (!d || d.kind !== 'dash') { ws.conn = null; ws.chart = null; ws.dashName = null; ws.dashId = null; return; }
    const connOf = s => {
      const src = Files.byId(s.srcId) || Files.list.find(f => f.kind === 'xlsx' && !f.export && f.name === s.srcName);
      return { fileId: src ? src.id : null, name: s.srcName, defId: s.defId, ticketId: s.ticketId, data: src ? Files.cloneCells(src.saved) : [], cols: s.cols || null };
    };
    const chartOf = c => { const x = JSON.parse(JSON.stringify(c)); delete x.pageCount; return x; };
    // A page with several charts reopens with all of them (d.slots); an older one-chart file as one.
    const list = d.slots && d.slots.length ? d.slots : [{ srcId: d.srcId, srcName: d.srcName, defId: d.defId, ticketId: d.ticketId, cols: d.cols, chart: d.chart }];
    ws.slots = list.map(s => ({ conn: connOf(s), chart: chartOf(s.chart), pendType: null }));
    ws.sel = Math.min(d.sel || 0, ws.slots.length - 1);
    ws.conn = ws.slots[ws.sel].conn; ws.chart = ws.slots[ws.sel].chart;
    ws.dashName = d.name; ws.dashId = d.id; ws.dashSig = pageSig();
    Game.emit('insightConnect', ws.conn);
  }
  function onArg(id) { openDash(id); animate = true; render(); }
  // File > Open dashboard... (and the big "Open existing file" button): pick a saved .dash, it opens here.
  async function openPicked() {
    Sound.unlock(); Sound.click();
    const f = await Files.pick({ title: 'Open sprintboard', kinds: ['dash'], verb: 'Open' });
    if (!f || !rootEl || !rootEl.isConnected) return;
    openDash(f.id);
    OS.setTitle('insight');
    animate = true; render();
  }

  function build(root, arg) {
    openDash(arg);
    rootEl = root;
    root.innerHTML = `
      <div class="insight-app">
        <div class="ins-menubar">
          <div class="menu" data-menu>
            <button class="menu-title">File ▾</button>
            <div class="menu-list bevel-out">
              <button data-connect>\u{1F50C} Connect to data...</button>
              <button data-open>\u{1F4C2} Open sprintboard...</button>
              <button data-wh hidden>\u{1F5C4} Connect to PreQueL (live)</button>
              <button data-refresh>↻ Refresh data</button>
              <hr>
              <button data-save>\u{1F4BE} Save sprintboard</button>
              <button data-export>\u{1F4C4} Export to table</button>
            </div>
          </div>
          <span class="menu-help" title="Help is not available">Help</span>
          <!-- The program's own little logo, top right, with the name spelled out (Josh, Nov 9; the words are "for now"). -->
          <span class="pbs-logo" title="Power BS"><b>Power BS</b><small>Believable Statistics™</small></span>
        </div>
        <div class="ins-toolbar bevel-out">
          <button class="bevel-btn save-btn tb-save" data-save title="Save sprintboard">\u{1F4BE}</button>
          <span class="tb-sep"></span>
          <button class="bevel-btn type-btn" data-type="bar"><i>${UI.TYPE_ICON.bar}</i>Bar</button>
          <button class="bevel-btn type-btn" data-type="line"><i>${UI.TYPE_ICON.line}</i>Line</button>
          <button class="bevel-btn type-btn pie-btn" data-type="pie"><i>${UI.TYPE_ICON.pie}</i>Pie</button>
          <button class="bevel-btn add-chart" data-add title="Add a new chart">+</button>
          <span class="sp"></span>
          ${Settings.gear('insight')}
        </div>
        <div class="ins-main">
          <div class="ins-fields bevel-in">
            <div class="ins-head">Fields</div>
            <div class="ins-src" data-src></div>
            <div data-chips></div>
            <div data-filters></div>
          </div>
          <div class="ins-canvas bevel-in" data-canvas></div>
          <div class="ins-colors bevel-in">
            <div class="ins-head">Color</div>
            ${UI.PICKABLE.map(n => `<button class="swatch" data-color="${n}" style="background:${UI.COLORS[n]}" title="${n}"></button>`).join('')}
            <div class="ins-head st-head">Style</div>
            <button class="bevel-btn sty" data-sty="logo">\u{1F3F7} Logo</button>
            <button class="bevel-btn sty" data-sty="threeD">\u{1F9CA} 3D</button>
            <button class="bevel-btn sty" data-sty="gradient">\u{1F308} Gradient</button>
            <button class="pop-btn" data-pop>✨ MAKE IT POP ✨</button>
            <button class="bevel-btn sty plain" data-plain>Plain</button>
          </div>
        </div>
        <div class="ins-status bevel-out">
          <span data-chipsbar></span>
          <span class="sp"></span>
          <span data-msg></span>
        </div>
      </div>`;
    Settings.wire(root);
    // File menu
    const menu = root.querySelector('[data-menu]');
    const closeMenu = () => menu.classList.remove('open');
    menu.querySelector('.menu-title').addEventListener('click', e => { e.stopPropagation(); Sound.click(); menu.classList.toggle('open'); });
    root.addEventListener('click', e => { if (!e.target.closest('[data-menu]')) closeMenu(); });
    const item = (sel, fn) => root.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => { closeMenu(); fn(); }));
    item('[data-connect]', connect);
    item('[data-open]', openPicked);
    item('[data-wh]', connectLive);
    const whItem = () => { const b = root.querySelector('[data-wh]'); if (b) b.hidden = !Game.stats.whDirect; };
    whItem();
    Game.on('stat', k => { if (k === 'whDirect') whItem(); }, root);
    item('[data-refresh]', refresh);
    item('[data-save]', save);
    item('[data-export]', exportTable);
    root.querySelector('[data-add]').addEventListener('click', addChart);
    const needChart = () => { if (!ws.chart) { Sound.error(); flashMsg('Drop a field on the canvas first.'); return true; } return false; };
    root.querySelectorAll('.type-btn').forEach(b => b.addEventListener('click', () => {
      Sound.unlock();
      // No field yet (Josh, Nov 12: no error): an empty gray chart of that type, "Pick a field on the left".
      if (!ws.chart) { ws.pendType = b.dataset.type; Sound.click(); animate = false; render(); return; }
      animate = true; Sound.pop();
      ws.chart.type = b.dataset.type;
      if (b.dataset.type === 'pie') Game.stat('pies');
      render();
    }));
    root.querySelectorAll('.swatch').forEach(b => b.addEventListener('click', () => {
      Sound.unlock();
      if (needChart()) return;
      animate = false; Sound.click();
      ws.chart.color = b.dataset.color;
      render();
    }));
    root.querySelectorAll('[data-sty]').forEach(b => b.addEventListener('click', () => {
      Sound.unlock();
      if (needChart()) return;
      const k = b.dataset.sty;
      ws.chart.style[k] = !ws.chart.style[k];
      animate = true; Sound.pop();
      render();
    }));
    root.querySelector('[data-pop]').addEventListener('click', () => {
      Sound.unlock();
      if (needChart()) return;
      ws.chart.style.pop = Math.min(3, (ws.chart.style.pop || 0) + 1);
      Game.stat('pops');
      Sound.sparkle();                                    // Josh, Nov 12: not the chime (that's Grid's "clean")
      animate = true;
      render();
    });
    root.querySelector('[data-plain]').addEventListener('click', () => {
      Sound.unlock();
      if (needChart()) return;
      ws.chart.style = {};
      Sound.click(); animate = false;
      render();
    });

    // Click a bar, slice or dot: it's the highlight (again = off, another = it moves). Hovering one shows the hand
    // and a small "click to highlight" tag (Josh, Nov 9).
    const cv = root.querySelector('[data-canvas]');
    cv.addEventListener('click', e => {
      // Several charts: a click on another chart picks it (the toolbar, colors and ⋯ then act on that one).
      const vis = e.target.closest('[data-vis]');
      if (vis && +vis.dataset.vis !== ws.sel) { Sound.click(); pickSlot(+vis.dataset.vis); animate = false; render(); return; }
      // The chart's ⋯ menu (Josh, Nov 13: like the real tool's three dots on every visual).
      if (e.target.closest('[data-dots]')) { e.stopPropagation(); Sound.click(); toggleDots(); return; }
      const mi = e.target.closest('[data-vm]');
      if (mi) { closeDots(); if (mi.dataset.vm === 'export') exportTable(); else removeChart(); return; }
      if (!e.target.closest('.vis-menu')) closeDots();
      const m = e.target.closest('[data-hk]');
      if (!m || !ws.chart) return;
      const key = hiKeys[+m.dataset.hk];
      if (key == null) return;
      Sound.unlock();
      ws.chart.hi = ws.chart.hi === key ? null : key;
      // A plain pop, the same for any bar (Josh, Nov 9: the chime is Grid's "column clean" sound, so it said "correct"
      // no matter which one you clicked).
      if (ws.chart.hi != null) { Sound.pop(); Game.stat('highlights'); } else Sound.click();
      animate = false;
      render();
    });
    cv.addEventListener('mousemove', e => {
      const tip = cv.querySelector('.hi-tip');
      if (!tip) return;
      const on = !!e.target.closest('[data-hk]');
      tip.classList.toggle('show', on);
      if (!on) return;
      const r = (tip.offsetParent || cv).getBoundingClientRect();     // the chart's own spot when there are several
      tip.style.left = (e.clientX - r.left) / OS.scale + 14 + 'px';
      tip.style.top = (e.clientY - r.top) / OS.scale + 16 + 'px';
    });
    cv.addEventListener('mouseleave', () => { const tip = cv.querySelector('.hi-tip'); if (tip) tip.classList.remove('show'); });

    Game.on('ticket', () => { animate = false; render(); }, root);
    Game.on('files', () => drawSrc(), root);
    Game.on('settings', s => { if (s.app === 'insight') render(); }, root);
    animate = true;
    render();
  }

  function drawSrc() {
    if (!rootEl || !rootEl.isConnected) return;
    const src = rootEl.querySelector('[data-src]');
    if (!ws.conn) { src.innerHTML = '<div class="ins-nodata">Not connected</div>'; return; }
    const f = Files.byId(ws.conn.fileId);
    if (!f) { src.innerHTML = `${Files.ICON.xlsx}<span>${ws.conn.name}</span><em>source file missing</em>`; return; }
    const stale = f && (f.unsaved || JSON.stringify(f.saved) !== JSON.stringify(ws.conn.data));
    src.innerHTML = `${Files.ICON.xlsx}<span>${ws.conn.name}</span>${stale ? '<em>file changed: Refresh</em>' : ''}`;
  }

  // The empty placeholder for a chart type picked before any field: light gray shapes, no labels, no numbers.
  function ghostSvg(type) {
    const g = '#D5D5D5', axis = '<path d="M50 30 V250 H450" fill="none" stroke="#C4C4C4" stroke-width="3"/>';
    const body = type === 'pie'
      ? `<circle cx="250" cy="140" r="105" fill="${g}"/><path d="M250 140 V35 M250 140 L341 192 M250 140 L160 200" stroke="#fff" stroke-width="5"/>`
      : type === 'line'
        ? `${axis}<polyline points="80,200 160,150 240,175 320,100 410,125" fill="none" stroke="${g}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>`
        : `${axis}${[[90, 120], [180, 70], [270, 150], [360, 100]].map(([x, h]) => `<rect x="${x}" y="${250 - h}" width="60" height="${h}" fill="${g}"/>`).join('')}`;
    return `<svg viewBox="0 0 500 280" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
  }

  // One chart's spot on the page: for the picked chart (sel: its marks are the clickable highlight, hiKeys) or, inside
  // withSlot, another one. i = its spot, for the buttons of an empty spot.
  function paneHtml(sel, i) {
    const ch = ws.chart;
    if (!ws.conn) {
      const other = ws.slots && ws.slots.find(s => s.conn);
      return `<div class="vis-start"><button class="bevel-btn" data-vconnect="${i}">\u{1F50C} Connect to data</button>${other
        ? `<button class="bevel-btn" data-vsame="${i}">Same data as<br><b>${esc(other.conn.name)}</b></button>` : ''}</div>`;
    }
    if (!ch && ws.pendType) return `<div class="ghost-chart">${ghostSvg(ws.pendType)}<div class="ghost-msg">Pick a field on the left</div></div>`;
    if (!ch) return '<div class="drop-hint">Drop a field here</div>';
    const st = ch.style;
    const gs = groups(ch.group);
    const color = UI.COLORS[ch.color];
    // The highlight: gone if its group is (another field, a filter). hiMax = it's on the biggest one (what "our best" asks for).
    if (ch.hi != null && !gs.some(g => g.key === ch.hi)) ch.hi = null;
    const top = Math.max(0, ...gs.map(g => g.value));
    ch.hiMax = ch.hi != null && gs.some(g => g.key === ch.hi && g.value === top && !g.bad);
    if (sel) hiKeys = (ch.type === 'pie' ? gs.filter(g => g.value > 0) : gs).map(g => g.key);
    const hi = ch.hi == null ? null : ch.hi;
    let body = ch.type === 'pie' ? pieSvg(gs, color, st, hi) : ch.type === 'line' ? lineSvg(gs, color, st, hi) : barSvg(gs, color, st, hi);
    if (!sel) body = body.replace(/ data-hk="\d+"/g, '');                // only the picked chart's marks are clickable
    // Only the chart you're working on animates (Josh, Nov 15: changing one chart replayed the others' grow-in, so they
    // looked changed too).
    const anim = sel && animate && Settings.get('insight', 'animate');
    // The ⋯ (Josh, Nov 13): on the picked chart, top right, like the real tool. Export data as a table, Remove.
    const dots = sel ? `<button class="bevel-btn vis-dots" data-dots title="More options">⋯</button>
      <div class="vis-menu bevel-out"><button data-vm="export">\u{1F4C4} Export data as a table</button><button data-vm="remove">\u{1F5D1} Remove this chart</button></div>` : '';
    return `<div class="ins-title">${chartTitle(ch.group)}${ch.excluded.length ? ` <small>(${ch.excluded.length} filter${ch.excluded.length > 1 ? 's' : ''})</small>` : ''}</div>${dots}
      <svg class="${anim ? '' : 'noanim'}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${defsFor(color)}
        <g ${st.pop >= 2 ? 'filter="url(#pop-shadow)"' : ''}>${body}</g>${extras(st)}</svg>${sel ? '<div class="hi-tip">\u{1F446} click to highlight</div>' : ''}`;
  }
  const dotsMenu = () => rootEl && rootEl.isConnected && rootEl.querySelector('[data-canvas] .vis-menu');
  function toggleDots() { const m = dotsMenu(); if (m) m.classList.toggle('open'); }
  function closeDots() { const m = dotsMenu(); if (m) m.classList.remove('open'); }

  function drop(field) {
    Sound.unlock();
    animate = true;
    const value = !counting() && field === 2;           // Revenue is the number, not a group
    // A chart type picked before any field (the gray placeholder, `ws.pendType`) is the one you get.
    if (!ws.chart) { ws.chart = { group: value ? 0 : field, type: ws.pendType || 'bar', color: 'pink', excluded: [], style: {} }; ws.pendType = null; }
    else if (!value) ws.chart.group = field;
    Sound.pop();
    Game.stat('fieldsDropped');
    render();
  }

  function wireChips() {
    const stage = OS.stage;
    const canvas = rootEl.querySelector('[data-canvas]');
    rootEl.querySelectorAll('.chip').forEach(chip => {
      chip.addEventListener('pointerdown', e => {
        e.preventDefault();
        chip.setPointerCapture(e.pointerId);
        dragging = true;
        const sx = e.clientX, sy = e.clientY;
        let moved = false;
        const ghost = chip.cloneNode(true);
        ghost.classList.add('ghost');
        // Several charts: a field lands on the picked one (its fields are the ones listed).
        const target = () => canvas.querySelector('.ins-vis.sel') || canvas;
        const over = ev => {
          const r = target().getBoundingClientRect();
          return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
        };
        const move = ev => {
          if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 5) { moved = true; stage.appendChild(ghost); }
          if (moved) {
            const r = stage.getBoundingClientRect();
            ghost.style.left = (ev.clientX - r.left) / OS.scale - 40 + 'px';
            ghost.style.top = (ev.clientY - r.top) / OS.scale - 14 + 'px';
            target().classList.toggle('hot', over(ev));
          }
        };
        const finish = () => {
          chip.removeEventListener('pointermove', move);
          chip.removeEventListener('pointerup', up);
          chip.removeEventListener('pointercancel', finish);
          ghost.remove();
          canvas.classList.remove('hot'); target().classList.remove('hot');
          dragging = false;
        };
        const up = ev => {
          finish();
          if (!moved || over(ev)) drop(+chip.dataset.field);
          else if (pendingRender) render();
        };
        chip.addEventListener('pointermove', move);
        chip.addEventListener('pointerup', up);
        chip.addEventListener('pointercancel', finish);
      });
    });
  }

  function currentTicket() {
    if (!ws.conn) return null;
    let t = Work.get(ws.conn.ticketId);
    while (t && t.state === 'done' && t.followUp) { const f = Work.get(t.followUp); if (!f || f.state === 'pending') break; t = f; }
    // One file, several askers (Day 12): once the file's own task is done, show the next open ask on that file.
    if ((!t || t.state !== 'open') && ws.conn.defId) { const o = Work.tickets.find(x => x.state === 'open' && x.correct === ws.conn.defId && x.spec && !x.spec.cleanOnly); if (o) t = o; }
    return t;
  }

  function render() {
    if (!rootEl || !rootEl.isConnected) return;
    if (dragging) { pendingRender = true; return; }
    pendingRender = false;
    const root = rootEl;
    const canvas = root.querySelector('[data-canvas]');
    const ch = ws.chart;
    const t = currentTicket();
    OS.setTitle('insight');
    drawSrc();
    root.querySelector('[data-chips]').innerHTML = ws.conn ? fields().map((name, i) => `<div class="chip" data-field="${i}">${name}</div>`).join('')
      + '<div class="ins-tip">Drag a field onto the canvas</div>' : '';
    if (ws.conn) wireChips();
    // filters
    const fl = root.querySelector('[data-filters]');
    fl.innerHTML = ws.conn && ch && !counting() ? '<div class="ins-head">Filters</div>' + Object.keys(FILTERABLE).map(f =>
      `<div class="flt"><b>${f}</b>${FILTERABLE[f].values.map(v => `<label><input type="checkbox" data-flt="${f}:${v}" ${ch.excluded.includes(`${f}:${v}`) ? '' : 'checked'}> ${v}</label>`).join('')}</div>`).join('') : '';
    fl.querySelectorAll('[data-flt]').forEach(cb => cb.addEventListener('change', () => {
      const k = cb.dataset.flt;
      ch.excluded = cb.checked ? ch.excluded.filter(x => x !== k) : ch.excluded.concat([k]);
      Game.stat('filterClicks');
      Sound.click(); animate = false;
      render();
    }));
    // A task that wants filters: the first time they appear for this chart, scroll them into view (hand test, Nov 8:
    // Status ▸ Closed sat below the fold of the Fields column; you had to know to scroll).
    if (ch && fl.innerHTML && !ch.fltShown && t && t.spec && (t.spec.filters || []).length) {
      ch.fltShown = true;
      const sc = fl.closest('.ins-fields');
      if (sc) sc.scrollTop = sc.scrollHeight;
    }
    root.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', ch ? b.dataset.type === ch.type : b.dataset.type === ws.pendType));
    root.querySelectorAll('.swatch').forEach(b => b.classList.toggle('sel', !!ch && b.dataset.color === ch.color));
    root.querySelectorAll('[data-sty]').forEach(b => b.classList.toggle('active', !!ch && !!ch.style[b.dataset.sty]));
    root.querySelector('[data-pop]').dataset.level = ch ? (ch.style.pop || 0) : 0;

    stash();
    const ss = slots(), multi = ss.length > 1;
    canvas.classList.toggle('multi', multi);
    canvas.classList.remove('n2', 'n3', 'n4');
    if (multi) canvas.classList.add('n' + ss.length);
    if (!multi && !ws.conn) {
      // Two ways in (Josh, Nov 8): build from a spreadsheet, or reopen a dashboard you saved.
      canvas.innerHTML = `<div class="big-start"><button class="bevel-btn big-connect" data-bigconnect>\u{1F50C} Connect to data</button>
        <button class="bevel-btn big-connect" data-bigopen>${Files.ICON.dash} Open existing sprintboard</button></div><div class="drop-sub">(also in the File menu)</div>`;
      canvas.querySelector('[data-bigconnect]').addEventListener('click', connect);
      canvas.querySelector('[data-bigopen]').addEventListener('click', openPicked);
    } else if (!multi) {
      canvas.innerHTML = paneHtml(true, 0);
      canvas.classList.toggle('popfont', !!ch && (ch.style.pop || 0) >= 2);
    } else {
      // Each chart in its own spot; the picked one has the blue outline and the ⋯. Ids inside each chart's drawing get
      // the spot's number, so two charts' color gradients don't mix.
      canvas.classList.remove('popfont');
      canvas.innerHTML = ss.map((s, i) => {
        const inner = i === ws.sel ? paneHtml(true, i) : withSlot(s, () => paneHtml(false, i));
        const pop = s.chart && (s.chart.style.pop || 0) >= 2;
        return `<div class="ins-vis${i === ws.sel ? ' sel' : ''}${pop ? ' popfont' : ''}" data-vis="${i}">${inner
          .replace(/id="(grad|rgrad|hatch|pop-shadow)"/g, `id="$1-v${i}"`).replace(/url\(#(grad|rgrad|hatch|pop-shadow)\)/g, `url(#$1-v${i})`)}</div>`;
      }).join('');
      canvas.querySelectorAll('[data-vconnect]').forEach(b => b.addEventListener('click', () => { pickSlot(+b.dataset.vconnect); connect(); }));
      canvas.querySelectorAll('[data-vsame]').forEach(b => b.addEventListener('click', () => {
        const from = ws.slots.find(s => s.conn);
        pickSlot(+b.dataset.vsame);
        if (!from) return;
        ws.conn = Object.assign({}, from.conn, { data: Files.cloneCells(from.conn.data) });
        Sound.pop(); animate = true; render();
      }));
    }
    // the checklist against the task
    const parts = t && ch ? Work.partsFor(t, withCount(ch), usedClean()) : null;
    const LABEL = { field: 'Field', type: 'Type', color: 'Color', clean: 'Clean', filters: 'Filters', style: 'Style', highlight: 'Highlight', page: 'Page', vibe: '?' };
    root.querySelector('[data-chipsbar]').innerHTML = parts ? Object.keys(parts).map(k => `<span class="cchip ${parts[k] ? 'ok' : ''}">${LABEL[k]}</span>`).join('') : '';
    const m = root.querySelector('[data-msg]');
    const all = parts && Object.values(parts).every(Boolean);
    if (!ws.conn && multi) m.textContent = 'New chart: Connect to data (or the same data), then drag a field onto it.';
    else if (!ws.conn) m.textContent = 'Connect to the task\'s spreadsheet (red cells? clean and save it in Grid first).';
    else if (parts && parts.page === false && Object.keys(parts).every(k => k === 'page' || parts[k])) m.textContent = 'Now click + (after Pie) to add the other chart next to it.';
    else if (!ch) m.textContent = 'Drag a field onto the canvas.';
    else if (t && t.spec.vibe) m.textContent = 'No requirements. Good luck.';
    else if (all) m.textContent = 'Matches the task note! Save, then attach it to a reply.';
    else if (parts && !parts.clean) m.textContent = 'Red = dirty data. Clean + Save in Grid, then Refresh.';
    else if (parts && parts.highlight === false && Object.keys(parts).every(k => k === 'highlight' || parts[k])) m.textContent = 'Now click the biggest one to highlight it.';
    else m.textContent = 'Match the task note on your monitor.';
    Game.emit('insightChart');                    // the task's sticky note crosses off the lines this chart matches (js/notes.js)
  }

  return {
    dump: () => ws, load: d => Object.assign(ws, d),
    id: 'insight', title: 'Power BS', gate: 'insight',
    windowTitle: () => 'Power BS - ' + (ws.dashName || (ws.conn ? ws.conn.name : 'New report')),
    iconSvg: ICON, width: 860, height: 620, x: 210, y: 24,
    build, onArg, onFocus() { drawSrc(); },
    // What's being built right now, for the sticky notes' cross-offs: the task it's for and the chart on the canvas.
    current: () => ({ ticket: currentTicket(), chart: withCount(ws.chart), clean: usedClean() }),
    // The open sprintboard, for the title-bar drag and Ctrl+C (js/clip.js, Clip.fileHandle). Never saved, or changed
    // since: "Save first?" saves a new .bs (Save always makes a new file here).
    openFile: {
      peek: () => (ws.conn && ws.chart ? savedDash() || { kind: 'dash', name: 'New sprintboard.bs' } : null),
      id: () => ws.dashId,
      unsaved: () => !savedDash() || ws.dashSig !== pageSig(),
      save: async () => { const before = ws.dashId; await save(); return ws.dashId && ws.dashId !== before ? ws.dashId : null; }
    },
    // Day 2's call (js/onboard.js): how many charts are on the page, the + button, the new chart's Connect button.
    chartCount: () => filled(),
    connDef: () => ws.conn && ws.conn.defId,
    slotCount: () => slots().length,
    addBtn: () => rootEl && rootEl.isConnected && rootEl.querySelector('[data-add]'),
    // For the snip tool: what's on the canvas right now.
    snapshot() {
      if (!ws.conn || !ws.chart || !rootEl || !rootEl.isConnected) return null;
      // Every chart on the page (one or several), each with its own gradient/pattern ids so it keeps its colors next
      // to the live chart.
      const sfx = 's' + Date.now().toString(36);
      const markup = [...rootEl.querySelectorAll('.ins-canvas svg')].map(svg => svg.outerHTML.replace(/id="(grad|rgrad|hatch|pop-shadow)(-v\d+)?"/g, `id="$1$2-${sfx}"`)
        .replace(/url\(#(grad|rgrad|hatch|pop-shadow)(-v\d+)?\)/g, `url(#$1$2-${sfx})`)).join('');
      return { ticketId: ws.conn.ticketId, defId: ws.conn.defId, chart: withCount(JSON.parse(JSON.stringify(ws.chart))), clean: usedClean(),
        html: `<div class="snip-chart ${(ws.chart.style.pop || 0) >= 2 ? 'popfont' : ''}">${markup}</div>` };
    },
    canvasEl: () => rootEl && rootEl.isConnected && rootEl.querySelector('[data-canvas]'),
    // The mark for the biggest group (the Boss's walk-through lights it: Onboard.highlight).
    bestMark() {
      const cv = rootEl && rootEl.isConnected && rootEl.querySelector('[data-canvas]');
      if (!cv || !ws.conn || !ws.chart) return null;
      const gs = groups(ws.chart.group), top = Math.max(0, ...gs.map(g => g.value));
      const best = gs.find(g => g.value === top);
      const i = best ? hiKeys.indexOf(best.key) : -1;
      return i < 0 ? null : cv.querySelector(`[data-hk="${i}"]`);
    }
  };
})();
