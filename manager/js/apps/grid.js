// Grid: the spreadsheet cleaning app. Works on a downloaded file; nothing counts until you Save.
const GridApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="3" width="28" height="26" fill="#fff" stroke="#000" stroke-width="2"/>
    <rect x="2" y="3" width="28" height="6" fill="#3CB043" stroke="#000" stroke-width="2"/>
    <path d="M2 16h28M2 22h28M12 9v20M21 9v20" stroke="#000" stroke-width="1.5"/>
    <rect x="13" y="17" width="7" height="5" fill="#D9342B"/></svg>`;

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/ /g, '&nbsp;');
  // Column letters like a real spreadsheet: A..Z, then AA, AB... (the giant sheet favor goes past Z).
  const colLetter = c => (c >= 26 ? colLetter(Math.floor(c / 26) - 1) : '') + String.fromCharCode(65 + c % 26);
  let streak = 0, lastClean = 0;
  let fileId = null;

  // ---------- problems that need more than a click (Josh, Nov 6; from Day 2's staff list) ----------
  // The wheel's four fixes, by analyst skill: Merge (data integrity), Category (domain knowledge), Split (data
  // structure), Outlier (critical thinking). Each problem cell has its fix's color and icon; hold, drag to the match.
  // Missing values are separate: double-click and type. Every fix shows where the data comes from, in the sheet.
  const KIND = {
    merge:    { icon: '\u{1F517}', label: 'Merge',    color: '#1F78D1', tip: 'The same person twice, written differently. Each row has something the other is missing.' },
    mergegap: { icon: '\u{1F517}', label: 'Merge',    color: '#1F78D1', tip: 'This gap is filled in on the other row for the same person. Merge them.' },
    map:      { icon: '\u{1F5C2}️', label: 'Category', color: '#E67E22', tip: "That's a team name, not a department." },
    split:    { icon: '✂️', label: 'Split',    color: '#13A89E', tip: 'Two things in one cell: a name and a department.' },
    splitto:  { icon: '✂️', label: 'Split',    color: '#13A89E', tip: 'The department is stuck in the Name cell next to it. Split it.' },
    outlier:  { icon: '\u{1F4C8}', label: 'Outlier',  color: '#8E44AD', tip: 'Nothing like the rest of the column.' },
    missing:  { icon: '✏️', label: 'Type it', color: '#888', tip: 'Missing value: double-click and type it in.' }
  };
  const WHEEL = ['merge', 'map', 'split', 'outlier'];         // top, right, bottom, left
  const wheelKind = k => (k === 'mergegap' ? 'merge' : k === 'splitto' ? 'split' : k);
  let wheelUsed = false, editing = false, missingHint = null;
  let sel = null;              // what's highlighted: { kind: 'rows', rows } | { kind: 'cols', cols } | { kind: 'cells', r0, c0, r1, c1 }
  function openWheel(td, cx, cy) {
    const sr = OS.stage.getBoundingClientRect();
    const x = (cx - sr.left) / OS.scale, y = (cy - sr.top) / OS.scale;
    const R = 92, r0 = 26, D = Math.PI / 180;
    const pt = (a, rr) => `${(rr * Math.cos(a)).toFixed(1)} ${(rr * Math.sin(a)).toFixed(1)}`;
    const wedge = (k, i) => {
      const a0 = (-135 + i * 90) * D, a1 = (-45 + i * 90) * D, mid = (a0 + a1) / 2;
      const lx = 60 * Math.cos(mid), ly = 60 * Math.sin(mid);
      return `<g data-w="${k}"><path d="M${pt(a0, R)} A${R} ${R} 0 0 1 ${pt(a1, R)} L${pt(a1, r0)} A${r0} ${r0} 0 0 0 ${pt(a0, r0)}Z" fill="${KIND[k].color}" stroke="#fff" stroke-width="2"/>
        <text x="${lx}" y="${ly - 5}" text-anchor="middle" font-size="18">${KIND[k].icon}</text><text class="wl" x="${lx}" y="${ly + 12}" text-anchor="middle">${KIND[k].label}</text></g>`;
    };
    const el = document.createElement('div');
    el.className = 'fix-wheel';
    el.style.left = (x - 120) + 'px'; el.style.top = (y - 120) + 'px';
    el.innerHTML = `<svg width="240" height="240" viewBox="-120 -120 240 240"><circle r="${R + 6}" fill="rgba(0,0,0,0.25)"/>${WHEEL.map(wedge).join('')}
      <circle r="${r0 - 3}" fill="#fff" stroke="#000" stroke-width="2"/><text class="wc" y="4" text-anchor="middle">${Comms.esc(String(td.textContent).slice(0, 9))}</text></svg>`;
    OS.stage.appendChild(el);
    Sound.click();
    Game.stat('fixWheels');
    const pick = (px, py) => {
      const dx = (px - cx) / OS.scale, dy = (py - cy) / OS.scale;
      if (Math.hypot(dx, dy) < r0) return null;
      const a = (Math.atan2(dy, dx) / D + 360 + 135) % 360;       // 0 = start of the top wedge
      return WHEEL[Math.floor(a / 90)];
    };
    return {
      point(px, py) { const k = pick(px, py); el.querySelectorAll('[data-w]').forEach(g => g.classList.toggle('hot', g.dataset.w === k)); },
      close(px, py) { const k = pick(px, py); el.remove(); return k; }
    };
  }

  Settings.define('grid', 'Grid', [
    { key: 'gridlines', label: 'Show gridlines', type: 'check', value: true },
    { key: 'highlight', label: 'Highlight problem cells in red', type: 'check', value: true, note: 'Turning this off does not fix them.' },
    { key: 'autosave', label: 'AutoSave', type: 'check', value: false, locked: 'Requires a cloud license' },
    { key: 'dates', label: 'Convert anything that looks like a date into a date', type: 'check', value: true, locked: 'Cannot be disabled' },
    { key: 'formulas', label: 'Show formulas', type: 'check', value: false, locked: 'Analysts may not view formulas' },
    { key: 'zoom', label: 'Zoom', type: 'select', options: ['100%', '100%', '100%'], value: '100%' }
  ]);
  Game.on('settings', s => { if (s.app === 'grid' && rootEl && rootEl.isConnected) render(); });

  // Shared files (def `coedit: '<person>'`): a coworker is in the same file and un-fixes your cells now and
  // then, until you message them (Day.contacted stops it: Game.stats.coeditStopped).
  let coeditHi = false;
  setInterval(() => {
    const f = file();
    if (!f || !f.coedit || Game.paused || Game.over || Game.stats.coeditStopped || !OS.isVisible('grid') || !rootEl || !rootEl.isConnected) return;
    if (!coeditHi) { coeditHi = true; Comms.quack(f.coedit, [['oh hey', "I'm in", 'that file too', '\u{1F44B}']]); return; }
    if (Math.random() < 0.4) return;
    const fixed = [];
    f.sheet.forEach(row => row.forEach(c => { if (!c.dirty && c.fix !== undefined) fixed.push(c); }));
    if (!fixed.length) return;
    const c = fixed[Math.floor(Math.random() * fixed.length)];
    c.dirty = true;
    c.text = ['N/A', '', 'n/a', '??'][Math.floor(Math.random() * 4)];
    f.unsaved = true;
    Game.stat('coeditUndone');
    Sound.error();
    render();
    const msg = rootEl.querySelector('[data-msg]');
    if (msg) msg.textContent = `\u{1F464} ${Comms.person(f.coedit).name} is editing this file... (they just changed a cell)`;
  }, 6000);
  let rootEl = null;

  const file = () => fileId && Files.byId(fileId);
  // "Send back" (Josh, Dec 27): saves, then opens the reply with the file attached. Only on a sheet someone asked you to
  // clean and send back, and only from Day 3 (Josh, Dec 27), so players learn the long way first.
  const sendTask = f => {
    if (Game.day < 3 || !f) return null;
    const t = Work.get(f.ticketId);
    return t && t.state === 'open' && t.spec.cleanOnly ? t : null;
  };

  async function confirmSave() {
    const f = file();
    if (!f || !f.unsaved) return true;
    const v = await OS.dialog({
      title: 'Grid', html: `<div class="dlg-msg">⚠️ Save changes to <b>${f.name}</b>?</div>`,
      buttons: [{ label: 'Save', value: 'yes', cls: 'primary' }, { label: "Don't Save", value: 'no' }, { label: 'Cancel', value: null }]
    });
    if (v === 'yes') { Files.save(f); return true; }
    if (v === 'no') { Files.revert(f); f.damage = f.savedDamage || 0; f.unsaved = false; Game.stat('unsavedLost'); return true; }
    return false;
  }

  function build(root, arg) {
    rootEl = root;
    if (arg) fileId = arg;
    root.tabIndex = -1;
    root.addEventListener('keydown', e => {          // once per window, always saves the current file
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) {
        e.preventDefault();
        (k === 'y' || e.shiftKey) ? redo() : undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const b = root.querySelector('[data-save]');
        if (b) b.click();
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && root._del) { e.preventDefault(); root._del(); }   // delete the selected rows
    });
    Game.on('files', () => { if (!file() && rootEl === root) render(); }, root);
    Game.on('ticket', () => { const b = root.querySelector('[data-sendback]'); if (b && !sendTask(file())) b.remove(); }, root);   // sent: the button goes
    render();
  }

  async function onArg(id) {
    if (id === fileId) return;
    if (!(await confirmSave())) return;
    fileId = id; sel = null;
    render();
  }

  // File menu (always there): Open..., then every spreadsheet you have, by folder, to open straight away.
  function menuBar() {
    const sheets = Files.list.filter(x => x.kind === 'xlsx');
    return `<div class="ins-menubar"><div class="menu" data-menu>
        <button class="menu-title">File ▾</button>
        <div class="menu-list bevel-out">
          <button data-mopen>\u{1F4C2} Open...</button>
          ${sheets.length ? '<hr>' + sheets.map(x => `<button data-mfile="${x.id}">${Files.ICON.xlsx.replace('<svg', '<svg class="mi"')} ${Comms.esc(x.name)}</button>`).join('') : '<button disabled class="menu-none">(no spreadsheets yet: download one from an email)</button>'}
        </div></div><span class="menu-help" title="Help is not available">Help</span></div>`;
  }
  function wireMenu(root) {
    const menu = root.querySelector('[data-menu]');
    menu.querySelector('.menu-title').addEventListener('click', e => { e.stopPropagation(); Sound.click(); menu.classList.toggle('open'); });
    root.onclick = e => { if (!e.target.closest('[data-menu]')) menu.classList.remove('open'); };
    menu.querySelector('[data-mopen]').addEventListener('click', async () => {
      menu.classList.remove('open'); Sound.click();
      const nf = await Files.pick({ title: 'Open', kinds: ['xlsx'] });
      if (nf) onArg(nf.id);
    });
    menu.querySelectorAll('[data-mfile]').forEach(b => b.addEventListener('click', () => { menu.classList.remove('open'); Sound.click(); onArg(b.dataset.mfile); }));
  }

  // While a fix is animating, the table isn't redrawn (Josh, Nov 12: clicking another cell mid-Split redrew the table,
  // the split finished on the old, unseen copy, and the sheet never said Spotless until it was reopened). The redraw
  // waits until the animations are done. A cell already being fixed can't be fixed twice.
  let busyUntil = 0, busyTimer = null;
  const fixing = new WeakSet();
  const busyFor = ms => { busyUntil = Math.max(busyUntil, performance.now() + ms); };
  function render() {
    const wait = busyUntil - performance.now();
    if (wait > 0) { clearTimeout(busyTimer); busyTimer = setTimeout(render, wait + 30); return; }
    const root = rootEl;
    if (!root) return;
    const f = file();
    OS.setTitle('grid');
    if (!f) {
      root.innerHTML = menuBar() + `<div class="empty-app"><div>No file open.<br><br><small>Use File ▸ Open, or download an attachment from an email and open it.</small></div></div>`;
      wireMenu(root);
      return;
    }
    if (f.export) {                     // an exported summary table: different format, read-only
      const ex = f.export;
      root.innerHTML = menuBar() + `<div class="grid-app">
        <div class="grid-toolbar bevel-out"><span class="ex-note">\u{1F4C4} Exported from Power BS (${Comms.esc(ex.srcName)})</span></div>
        <div class="grid-scroll bevel-in"><table class="sheet export">
          <tr><th class="rowh corner"></th><th class="colh">A</th><th class="colh">B</th></tr>
          <tr><th class="rowh">1</th>${ex.cols.map(c => `<td class="fieldname">${c}</td>`).join('')}</tr>
          ${ex.rows.map((r, i) => `<tr><th class="rowh">${i + 2}</th><td>${esc(r[0])}</td><td class="num">${esc(r[1])}</td></tr>`).join('')}
        </table></div>
        <div class="grid-status bevel-out"><span>${ex.rows.length} rows</span><span class="sp"></span><span>Read-only export</span></div></div>`;
      wireMenu(root);
      return;
    }
    // Sheet tabs (Josh, Nov 17; Day 5's final numbers): along the bottom, like a real spreadsheet. Only the `main` tab
    // is the sheet you clean and save; the others are read-only. Until you've clicked a tab once, the main tab glows.
    const mainTab = f.tabs ? Math.max(0, f.tabs.findIndex(t => t.main)) : 0;
    const curTab = f.tabs ? (f.tab != null ? f.tab : mainTab) : 0;
    // A tab with work left in it always stands out (Josh, Nov 18: "any tabs that have work in them should glow or have
    // a color"): yellow with a red count of problems left, and it glows while you're on another tab.
    const workLeft = () => (f.sheet ? Files.problems(f.sheet, f.headers) + (f.damage || 0) : 0);
    const tabBar = () => (!f.tabs ? '' : `<div class="grid-tabs">${f.tabs.map((t, i) => {
      const n = i === mainTab ? workLeft() : 0;
      return `<button class="g-tab${i === curTab ? ' on' : ''}${n ? ' work' : ''}${n && i !== curTab ? ' teach' : ''}" data-tab="${i}"${n ? ` title="${n} problems left on this tab"` : ''}>${esc(t.name)}${n ? `<span class="g-left">${n}</span>` : ''}</button>`;
    }).join('')}</div>`);
    const wireTabs = r => r.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.tab;
      if (i === curTab) return;
      Sound.click();
      f.tab = i;
      Game.stat('tabSwitches');
      render();
    }));
    if (f.tabs && curTab !== mainTab) {
      const t = f.tabs[curTab], cols = t.cols || f.cols.map(c => c.name);
      const main = f.tabs[mainTab].name;
      root.innerHTML = menuBar() + `<div class="grid-app">
        <div class="grid-toolbar bevel-out"><span class="ex-note">\u{1F512} Tab "${esc(t.name)}": read-only</span></div>
        <div class="grid-scroll bevel-in"><table class="sheet export">
          <tr><th class="rowh corner"></th>${cols.map((c, i) => `<th class="colh">${colLetter(i)}</th>`).join('')}</tr>
          <tr><th class="rowh">1</th>${cols.map(c => `<td class="fieldname">${esc(c)}</td>`).join('')}</tr>
          ${t.rows.map((r, i) => `<tr><th class="rowh">${i + 2}</th>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}
        </table></div>
        ${tabBar()}
        <div class="grid-status bevel-out"><span>${t.rows.length} rows</span><span class="sp"></span><span>${Game.stats.tabSwitches ? 'Read-only tab.' : `Read-only tab. Click the <b>${esc(main)}</b> tab at the bottom.`}</span></div></div>`;
      wireMenu(root);
      wireTabs(root);
      return;
    }
    const COLUMNS = f.cols;
    const sheet = f.sheet;
    const colDone = COLUMNS.map((col, c) => !col.junk && Files.dirtyCount(sheet, c) === 0 && !f.headers[c].dirty);
    const total0 = f.initialProblems || 1;

    root.innerHTML = menuBar() + `
      <div class="grid-app">
        <div class="grid-toolbar bevel-out">
          <button class="bevel-btn save-btn" data-save title="Save (Ctrl+S)">\u{1F4BE} Save</button>
          ${sendTask(f) ? '<button class="bevel-btn send-back" data-sendback title="Save it and attach it to your reply">↩ Send back</button>' : ''}
          <button class="bevel-btn" data-open title="Open another file">\u{1F4C2} Open</button>
          <button class="bevel-btn undo-btn" data-undo title="Undo (Ctrl+Z)">↶ Undo</button>
          <button class="bevel-btn undo-btn" data-redo title="Redo (Ctrl+Y)">↷ Redo</button>
          <div class="namebox bevel-in" data-name>A1</div>
          <span class="fx">fx</span>
          <div class="formula bevel-in" data-formula></div>
          ${Settings.gear('grid')}
        </div>
        <!-- (the color legend bar was removed, Josh Nov 6: the Boss's Day 2 call teaches the wheel live) -->
        <div class="grid-scroll bevel-in"><table class="sheet${Settings.get('grid', 'gridlines') ? '' : ' nolines'}${Settings.get('grid', 'highlight') ? '' : ' nohighlight'}" data-table></table></div>
        ${tabBar()}
        <div class="grid-status bevel-out">
          <span>Problems left: <b class="red" data-dirty></b></span>
          <div class="grid-progress bevel-in" title="How clean is it?"><i data-prog></i></div>
          <span class="saved-state" data-saved></span>
          <span class="sp"></span>
          <span data-msg>${f.hint || (f.initialProblems === 0 ? 'Already clean: ready to chart in Power BS.' : 'Click red cells to fix them.')}</span>
        </div>
      </div>`;
    Settings.wire(root);
    wireMenu(root);
    wireTabs(root);

    const table = root.querySelector('[data-table]');
    const dirtyEl = root.querySelector('[data-dirty]');
    const progEl = root.querySelector('[data-prog]');
    const msgEl = root.querySelector('[data-msg]');
    const savedEl = root.querySelector('[data-saved]');
    const nameEl = root.querySelector('[data-name]');
    const formulaEl = root.querySelector('[data-formula]');

    // A merge gap whose other half was deleted: nothing left to merge from, so it's just a missing value now.
    // (Nov 12: a typed blank only if the sheet holds the answer, Files.sourceOf; else it's a plain red click fix.)
    sheet.forEach((row, r) => row.forEach((x, c) => {
      if (x.dirty && x.kind === 'mergegap' && !sheet.some(rw => rw.some(y => y.dirty && y.kind === 'merge' && y.fix === row[0].text))) {
        if (Files.sourceOf(sheet, r, c)) x.kind = 'missing'; else delete x.kind;
      }
    }));
    let html = '<colgroup><col style="width:46px">' + COLUMNS.map(c => `<col style="width:${c.width}px">`).join('') + '</colgroup>';
    html += '<tr><th class="rowh corner"></th>' +
      // A junk column's letter is a ✕, like a junk row's number; the first time ever, it pulses and says what to do.
      COLUMNS.map((col, c) => col.junk
        ? `<th class="colh flagged-col${Game.stats.colsDeleted ? '' : ' teach'}" data-col="${c}"><span class="row-flag" title="Junk column: click to delete">✕</span>${Game.stats.colsDeleted ? '' : '<span class="col-tip">click to delete</span>'}</th>`
        : `<th class="colh${colDone[c] ? ' done' : ''}" data-col="${c}">${colLetter(c)}</th>`).join('') + '</tr>';
    html += '<tr><th class="rowh">1</th>' + f.headers.map((h, c) =>
      `<td class="fieldname${h.dirty ? ' dirty-head' : ''}${h.junk ? ' junk-col' : ''}" data-h="${c}">${esc(h.text)}</td>`).join('') + '</tr>';
    sheet.forEach((row, r) => {
      const flag = row[0].flag;
      // The first time you ever see junk rows, their row numbers pulse and say what to do.
      const teach = flag && !Game.stats.rowsDeleted;
      // 'opt' (Dana's TEST rows, Day 4): looks and deletes like a TEST row, but leaving it is fine too.
      html += `<tr class="${flag ? 'flag-' + (flag === 'opt' ? 'test' : flag) : ''}" data-row="${r}"><th class="rowh${flag ? ' flagged' : ''}${teach ? ' teach' : ''}" data-rh="${r}">
        ${flag ? `<span class="row-flag" title="${flag === 'dup' ? 'Duplicate row' : flag === 'opt' ? 'Marked TEST' : 'Test row'}: click to delete">✕</span>${teach ? '<span class="row-tip">click to delete</span>' : ''}` : r + 2}</th>`;
      row.forEach((cell, c) => {
        if (cell.moral) {                                      // the moral cell (js/moral.js): its number shakes inside a rough border
          html += `<td class="num moral${cell.choice ? ' decided' : ''}" data-r="${r}" data-c="${c}"><span class="mc"><span class="mv">${esc(cell.text)}</span></span></td>`;
          return;
        }
        const k = cell.dirty && cell.kind;
        const cls = [COLUMNS[c].num ? 'num' : '', cell.dirty ? 'dirty' : '', k ? 'k-' + k : '', colDone[c] ? 'colclean' : '', COLUMNS[c].junk ? 'junk-col' : ''].join(' ').trim();
        html += `<td class="${cls}" data-r="${r}" data-c="${c}"${k ? ` data-k="${k}"` : ''}>${esc(cell.text)}</td>`;
      });
      html += '</tr>';
    });
    table.innerHTML = html;

    function left() { return Files.problems(sheet, f.headers) + (f.damage || 0); }   // damage = real rows you deleted

    // ---------- selection, like a real spreadsheet: a row number, a column letter, or a dragged range ----------
    const colName = c => colLetter(c);
    // What's selected, as rectangles of cells (Josh, Nov 11). One cell keeps its own dark box; a row, a column or a
    // dragged area gets ONE border around the whole thing and a gray tint, drawn as a box laid over the sheet (so the
    // cells keep their own colors and rings). `sel.more` = the rectangles Ctrl has added to the selection.
    const scrollEl = table.parentElement;
    scrollEl.style.position = 'relative';
    let dragSel = false;                                   // mid-drag: a lighter tint, no border yet
    const normRect = a => ({ r0: Math.min(a.r0, a.r1), r1: Math.max(a.r0, a.r1), c0: Math.min(a.c0, a.c1), c1: Math.max(a.c0, a.c1) });
    const runs = list => { const s = [...new Set(list)].sort((a, b) => a - b), out = []; s.forEach(v => { const l = out[out.length - 1]; if (l && v === l[1] + 1) l[1] = v; else out.push([v, v]); }); return out; };
    function selRects() {
      if (!sel) return [];
      const nR = sheet.length, nC = f.cols.length;
      const out = sel.kind === 'rows' ? runs(sel.rows).map(([a, b]) => ({ r0: a, r1: b, c0: 0, c1: nC - 1 }))
        : sel.kind === 'cols' ? runs(sel.cols).map(([a, b]) => ({ r0: 0, r1: nR - 1, c0: a, c1: b }))
        : [normRect(sel)];
      return out.concat((sel.more || []).map(normRect));
    }
    function paintSel() {
      table.querySelectorAll('.sel, .row-sel').forEach(x => x.classList.remove('sel', 'row-sel'));
      scrollEl.querySelectorAll('.sel-box').forEach(x => x.remove());
      if (!sel) return;
      if (sel.kind === 'rows') {
        sel.rows.forEach(r => { const tr = table.querySelector(`tr[data-row="${r}"]`); if (tr) tr.classList.add('row-sel'); });   // its row number goes dark
        const rs = sel.rows.slice().sort((a, b) => a - b);
        nameEl.textContent = rs.length === 1 ? `${rs[0] + 2}:${rs[0] + 2}` : `${rs.length} rows`;
      } else if (sel.kind === 'cols') {
        sel.cols.forEach(c => table.querySelectorAll(`th.colh[data-col="${c}"]`).forEach(x => x.classList.add('sel')));           // its letter goes dark
        nameEl.textContent = sel.cols.length === 1 ? `${colName(sel.cols[0])}:${colName(sel.cols[0])}` : `${sel.cols.length} columns`;
      } else {
        const a = normRect(sel);
        nameEl.textContent = a.r0 === a.r1 && a.c0 === a.c1 ? `${colName(a.c0)}${a.r0 + 2}` : `${colName(a.c0)}${a.r0 + 2}:${colName(a.c1)}${a.r1 + 2}`;
      }
      const tdAt = (r, c) => table.querySelector(`td[data-r="${r}"][data-c="${c}"]`);
      const wr = scrollEl.getBoundingClientRect(), sc = OS.scale || 1;
      selRects().forEach(a => {
        const A = tdAt(a.r0, a.c0), B = tdAt(a.r1, a.c1);
        if (!A || !B) return;
        if (A === B) { A.classList.add('sel'); return; }
        const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect();
        const box = document.createElement('div');
        box.className = 'sel-box' + (dragSel ? ' live' : '');
        // clientLeft/Top: the scroll area's own border. The box is placed from inside that border, but measured from
        // outside it, so without this it sat a couple of pixels down and right (Josh, Nov 11 screenshot).
        Object.assign(box.style, { left: (ra.left - wr.left) / sc - scrollEl.clientLeft + scrollEl.scrollLeft + 'px', top: (ra.top - wr.top) / sc - scrollEl.clientTop + scrollEl.scrollTop + 'px',
          width: (rb.right - ra.left) / sc + 'px', height: (rb.bottom - ra.top) / sc + 'px' });
        scrollEl.appendChild(box);
      });
    }
    // Ctrl keeps what's already selected and adds to it, whatever it was (cells, rows, columns).
    const keepIf = ctrl => (ctrl ? selRects() : []);
    function selectRows(r, extend, toggle) {
      if (toggle && sel && sel.kind === 'rows') sel.rows = sel.rows.includes(r) ? sel.rows.filter(x => x !== r) : sel.rows.concat([r]);
      else if (extend && sel && sel.kind === 'rows' && sel.rows.length) { const a = sel.rows[0], lo = Math.min(a, r), hi = Math.max(a, r); sel.rows = [a].concat(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(x => x !== a)); }
      else sel = { kind: 'rows', rows: [r], more: keepIf(toggle) };
      Sound.click(); paintSel();
      const row = sheet[r];
      if (row && row[0].flag === 'opt') msgEl.textContent = 'A row marked TEST. Delete it, or leave it: your call.';
      else if (row && row[0].flag) msgEl.textContent = `${row[0].flag === 'dup' ? 'Duplicate' : 'Test'} row selected: press Delete (or just click the row).`;
    }
    function selectCols(c, extend, toggle) {
      if (toggle && sel && sel.kind === 'cols') sel.cols = sel.cols.includes(c) ? sel.cols.filter(x => x !== c) : sel.cols.concat([c]);
      else if (extend && sel && sel.kind === 'cols') { const a = sel.cols[0], lo = Math.min(a, c), hi = Math.max(a, c); sel.cols = [a].concat(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(x => x !== a)); }
      else sel = { kind: 'cols', cols: [c], more: keepIf(toggle) };
      Sound.click(); paintSel();
    }
    // Delete rows: junk rows (DUP, TEST, the near-duplicate, the not-yet-started) are the fix; a real row is damage.
    // (Deleting the moral cell's row by hand is the same as its Erase: a choice, not damage.)
    const junkRow = row => !!row[0].flag || row.some(c => c.moral || (c.dirty && c.kind === 'merge'));   // deleting the near-duplicate loses what it had (the gap stays)
    function deleteRows(rows) {
      rows = [...new Set(rows)].filter(r => sheet[r]).sort((a, b) => b - a);
      if (!rows.length) { Sound.error(); return; }
      pushHist(f);
      const real = rows.filter(r => !junkRow(sheet[r]));
      const names = real.map(r => sheet[r][0].text).filter(Boolean);
      rows.forEach(r => { const tr = table.querySelector(`tr[data-row="${r}"]`); if (tr) tr.classList.add('deleting'); });
      Game.stat('rowsDeleted', rows.length);
      // A real row's own mistakes don't vanish with it: the damage is the row plus everything wrong in it.
      if (real.length) { f.damage = (f.damage || 0) + real.reduce((n, r) => n + 1 + sheet[r].filter(c => c.dirty).length, 0); Game.stat('realRowsDeleted', real.length); }
      setTimeout(() => {
        rows.forEach(r => sheet.splice(r, 1));
        sel = null;
        fixedOne();
        render();
        const nm = rootEl && rootEl.querySelector('[data-msg]');
        if (nm && real.length) { Sound.error(); nm.textContent = `⚠️ ${names.length ? names.join(', ') : 'That'} was real data. The sheet counts it as a problem: Undo (Ctrl+Z) to put it back.`; }
        else if (nm && left() > 0) nm.textContent = `\u{1F5D1}️ Deleted ${rows.length} junk row${rows.length > 1 ? 's' : ''}.`;
      }, 320);
    }
    // Columns delete like rows (Josh, Nov 11: "If we can delete rows, we should be able to delete columns"). A junk
    // column goes free; a real one counts as damage (it plus everything wrong in it), and Ctrl+Z puts it back.
    function deleteCols(cols) {
      cols = [...new Set(cols)].filter(c => f.cols[c]).sort((a, b) => b - a);
      if (!cols.length || cols.length >= f.cols.length) { Sound.error(); return; }
      pushHist(f);
      const real = cols.filter(c => !f.cols[c].junk);
      const names = real.map(c => f.headers[c].text);
      cols.forEach(c => table.querySelectorAll(`[data-c="${c}"], [data-h="${c}"], th.colh[data-col="${c}"]`).forEach(x => x.classList.add('deleting-col')));
      Game.stat('colsDeleted', cols.length);
      if (real.length) { f.damage = (f.damage || 0) + real.reduce((n, c) => n + 1 + Files.dirtyCount(sheet, c) + (f.headers[c].dirty ? 1 : 0), 0); Game.stat('realColsDeleted', real.length); }
      setTimeout(() => {
        cols.forEach(c => {
          f.cols.splice(c, 1); f.headers.splice(c, 1);
          sheet.forEach(row => { const flag = row[0].flag; row.splice(c, 1); if (flag && row[0]) row[0].flag = flag; });   // a junk row keeps its mark
        });
        f.unsaved = true;
        sel = null;
        fixedOne();
        render();
        const nm = rootEl && rootEl.querySelector('[data-msg]');
        if (nm && real.length) { Sound.error(); nm.textContent = `⚠️ ${names.join(', ')} was real data. The sheet counts it as a problem: Undo (Ctrl+Z) to put it back.`; }
        else if (nm && left() > 0) nm.textContent = `\u{1F5D1}️ Deleted the junk column.`;
      }, 320);
    }
    root._del = () => {
      if (sel && sel.kind === 'rows') deleteRows(sel.rows);
      else if (sel && sel.kind === 'cols') deleteCols(sel.cols);
      else { Sound.error(); msgEl.textContent = 'To delete, select whole rows or columns first: click a row number or a column letter.'; }
    };
    root._delCols = deleteCols;
    root._selRow = r => { if (!(sel && sel.kind === 'rows' && sel.rows.includes(r))) selectRows(r); return sel.rows.slice(); };
    root._delRows = deleteRows;
    paintSel();
    function refreshStatus() {
      const n = left();
      dirtyEl.textContent = n;
      const wt = f.tabs && root.querySelector(`.g-tab[data-tab="${mainTab}"]`);   // the tab's own count follows your fixes
      if (wt) { wt.classList.toggle('work', n > 0); const b = wt.querySelector('.g-left'); if (b) { b.textContent = n; b.hidden = !n; } }
      progEl.style.width = Math.round((1 - n / total0) * 100) + '%';
      savedEl.textContent = f.unsaved ? '● Unsaved changes' : '✔ Saved';
      savedEl.classList.toggle('unsaved', f.unsaved);
      const sb = root.querySelector('[data-sendback]');      // clean: Send back glows instead of Save (it saves too)
      if (sb) sb.classList.toggle('needed', n === 0);
      root.querySelector('[data-save]').classList.toggle('needed', f.unsaved && !(sb && n === 0));
      OS.setTitle('grid');
    }
    refreshStatus();

    function doSave() {
      Files.save(f);
      Sound.pop();
      msgEl.textContent = 'Saved.';
      refreshStatus();
    }
    root.querySelector('[data-save]').addEventListener('click', () => { Sound.unlock(); doSave(); });
    const sendBtn = root.querySelector('[data-sendback]');
    if (sendBtn) sendBtn.addEventListener('click', () => {
      Sound.unlock();
      const t = sendTask(f);
      if (!t) { sendBtn.remove(); return; }
      if (f.unsaved) doSave(); else Sound.click();
      if (t.via === 'quack') QuackApp.replyWith(t.owner, f.id); else InboxApp.replyWith(t.id, f.id);
    });
    root._save = doSave;                             // "Save first?" when the open file is dragged or copied into a reply (js/clip.js)
    root.querySelector('[data-undo]').addEventListener('click', () => { Sound.unlock(); undo(); });
    root.querySelector('[data-redo]').addEventListener('click', () => { Sound.unlock(); redo(); });
    root.querySelector('[data-open]').addEventListener('click', async () => {
      Sound.click();
      const nf = await Files.pick({ title: 'Open', kinds: ['xlsx'] });
      if (nf) onArg(nf.id);
    });

    // Each fix plays the next note of this file's own pattern (Josh, Nov 8: the old one climbed three octaves and got
    // shrill). The file keeps its pattern: open it again, same sound (Files.cleanSound).
    function fixedOne() {
      const now = performance.now();
      streak = now - lastClean < 1500 ? streak + 1 : 0;
      lastClean = now;
      const pat = Files.cleanSound(f);
      const i = f.fixes || 0;                          // the first fix plays the first note (and its thump)
      f.fixes = i + 1;
      Sound.cleanFix(pat, i);
      f.unsaved = true;
      Game.emit('cellCleaned', f);
      if (left() === 0) {
        setTimeout(() => Sound.cleanDone(pat), 260);
        msgEl.textContent = sendTask(f) ? 'Spotless! Send it back.' : 'Spotless! Now Save it.';
        table.classList.add('allclean');
        Game.stat('sheetsCleaned');
      }
      refreshStatus();
    }

    table.addEventListener('click', e => {
      Sound.unlock();
      root.focus();
      // a row number selects the row (Shift = a range, Ctrl = add); a column letter selects the column
      // A junk row (DUP / TEST) goes with one left-click, on its row number or any of its cells (Josh, Nov 6).
      // Delete and right-click ▸ Delete row still work; Shift/Ctrl+click still builds a selection.
      const jr = e.target.closest('tr[data-row]');
      if (jr && !e.shiftKey && !e.ctrlKey && !e.metaKey && !wheelUsed && sheet[+jr.dataset.row] && sheet[+jr.dataset.row][0].flag) { Sound.click(); deleteRows([+jr.dataset.row]); return; }
      // A junk column goes the same way: one click on its ✕ letter, its header or any of its cells.
      const jcEl = e.target.closest('[data-c], [data-h], th.colh[data-col]');
      const jc = jcEl ? +(jcEl.dataset.c ?? jcEl.dataset.h ?? jcEl.dataset.col) : -1;
      if (jc >= 0 && f.cols[jc] && f.cols[jc].junk && !e.shiftKey && !e.ctrlKey && !e.metaKey && !wheelUsed) { Sound.click(); deleteCols([jc]); return; }
      const rh = e.target.closest('[data-rh]');
      if (rh) { selectRows(+rh.dataset.rh, e.shiftKey, e.ctrlKey || e.metaKey); return; }
      const chd = e.target.closest('th.colh[data-col]');
      if (chd) { selectCols(+chd.dataset.col, e.shiftKey, e.ctrlKey || e.metaKey); return; }
      // fix a misspelled header
      const hd = e.target.closest('[data-h]');
      if (hd) {
        const h = f.headers[+hd.dataset.h];
        if (!h.dirty) { Sound.click(); return; }
        pushHist(f);
        h.dirty = false; h.text = h.fix;
        hd.classList.remove('dirty-head');
        hd.textContent = h.text;
        restartAnim(hd, 'flash');
        Game.stat('headersFixed');
        fixedOne();
        checkColumn(+hd.dataset.h);
        return;
      }
      const td = e.target.closest('td[data-r]');
      if (!td) return;
      const r = +td.dataset.r, c = +td.dataset.c;
      nameEl.textContent = colLetter(c) + (r + 2);
      const cell = sheet[r][c];
      if (wheelUsed) { wheelUsed = false; return; }          // this click is the end of a wheel drag
      if (!cell.dirty) { formulaEl.textContent = cell.text; Sound.click(); return; }
      // Not a click fix (Josh, Nov 11: one click is enough): a blank starts typing, a colored cell's wheel is opened
      // by the press itself (the pointerdown handler below); hold-and-drag and double-click still work.
      if (cell.kind) {
        if (editing) return;
        formulaEl.textContent = cell.text;
        if (cell.kind === 'missing') { typeInto(td); return; }
        msgEl.textContent = `${KIND[cell.kind].icon} ${KIND[cell.kind].tip} Pick the fix on the wheel.`;
        return;
      }
      pushHist(f);
      cell.dirty = false;
      cell.text = cell.fix;
      Game.stat('cellsCleaned');
      td.classList.remove('dirty');
      td.textContent = cell.text;
      formulaEl.textContent = cell.text;
      restartAnim(td, 'flash');
      fixedOne();
      checkColumn(c);
    });

    // ---------- the fix wheel (Day 2+): hold on a cell, pick the fix, let go ----------
    // Every fix shows, in the sheet, where the right data comes from (Josh, Nov 6), and the status bar keeps
    // the explanation (no quick pop-outs):
    //   Merge    = the two rows for one person are tinted, the cells that differ stand out; each value one row is
    //              missing slides over from the other, then the extra row slides into the complete one
    //   Category = a departments card opens beside the sheet; "Help Desk" lights up under IT; "IT" slides into the cell
    //   Split    = the extra part of the cell (" - HR") lights up and slides into the next column
    //   Outlier  = the column lights up; the cells around it show the right digits ("20"), which slide in over "19"
    const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
    const cellTd = (r, c) => table.querySelector(`td[data-r="${r}"][data-c="${c}"]`);
    const stageXY = el => { const sr = OS.stage.getBoundingClientRect(), b = el.getBoundingClientRect(); return [(b.left - sr.left) / OS.scale, (b.top - sr.top) / OS.scale]; };
    // A value lifts out of one place and slides to another (yellow), landing green as `landText`.
    // Like a spreadsheet copy (Josh, Nov 6): the source gets the dashed "copied" border, a lifted copy of the cell
    // (same size and font, solid so you can read it) slides to the target, and the target fills in green.
    // Lands at delay + 650 ms.
    function slide(fromEl, toEl, text, landText, delay = 450) {
      if (!fromEl || !fromEl.isConnected || !toEl || !toEl.isConnected) return;
      const srcCell = fromEl.closest('td, .dc-row') || fromEl;
      srcCell.classList.add('copy-ants');
      const g = document.createElement('div');
      g.className = 'slide-val';
      g.textContent = text;
      // It looks like where it came from (Josh, Nov 6): the source's own background, text color and weight (a
      // highlighted part keeps its highlight and outline), at the cell's text size. No blue box.
      const sf = getComputedStyle(fromEl), sc = getComputedStyle(srcCell);
      const clear = c => !c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
      g.style.background = !clear(sf.backgroundColor) ? sf.backgroundColor : !clear(sc.backgroundColor) ? sc.backgroundColor : '#fff';
      g.style.color = sf.color;
      g.style.fontWeight = sf.fontWeight;
      g.style.fontSize = sc.fontSize;
      g.style.fontFamily = sc.fontFamily;
      if (fromEl.tagName === 'MARK') g.style.boxShadow = sf.boxShadow;
      // Lined up with where it lands (Josh, Nov 6: a number sat low and to the right): into a whole cell, the cell's
      // own padding and alignment (so the landed text doesn't jump); onto a small piece ("20" over "19"), centered.
      // Vertically it's always centered (line-height = the box's height, below).
      if (toEl.tagName === 'TD') { const tc = getComputedStyle(toEl); g.style.padding = `0 ${tc.paddingRight} 0 ${tc.paddingLeft}`; g.style.textAlign = tc.textAlign; }
      else { g.style.padding = '0 1px'; g.style.textAlign = 'center'; }
      // start on the moving part itself (" - HR", "eli.moss", "20"), level with its cell, so the rest stays readable
      let [x0] = stageXY(fromEl), [x1, y1] = stageXY(toEl);
      const [, y0] = stageXY(srcCell.tagName === 'TD' ? srcCell : fromEl);
      const tb = toEl.getBoundingClientRect();
      g.style.left = x0 + 'px'; g.style.top = y0 + 'px';
      g.style.width = tb.width / OS.scale + 'px'; g.style.height = tb.height / OS.scale + 'px';
      g.style.lineHeight = tb.height / OS.scale + 'px';
      OS.stage.appendChild(g);
      // Wider than the spot it lands on (bold "20" over a plain "19")? Grow to fit, staying centered on that spot.
      const need = Math.max(g.scrollWidth, ...[landText || text].map(s => { g.textContent = s; const n = g.scrollWidth; g.textContent = text; return n; }));
      const extra = need - tb.width / OS.scale;
      if (extra > 0.5) { g.style.width = need + 'px'; x0 -= extra / 2; x1 -= extra / 2; g.style.left = x0 + 'px'; }
      setTimeout(() => { g.style.left = x1 + 'px'; g.style.top = y1 + 'px'; }, delay);
      setTimeout(() => { g.textContent = landText || text; }, delay + 650);
      setTimeout(() => { g.remove(); srcCell.classList.remove('copy-ants'); }, delay + 800);
    }
    // Category's move: a faint copy of the card's orange row (same color, same text) drifts over the cell and fades.
    function drift(rowEl, toEl) {
      if (!rowEl || !rowEl.isConnected || !toEl || !toEl.isConnected) return;
      const g = rowEl.cloneNode(true);
      g.classList.add('cat-drift');
      const [x0, y0] = stageXY(rowEl), [x1, y1] = stageXY(toEl), rb = rowEl.getBoundingClientRect(), tb = toEl.getBoundingClientRect();
      Object.assign(g.style, { left: x0 + 'px', top: y0 + 'px', width: rb.width / OS.scale + 'px', height: rb.height / OS.scale + 'px' });
      OS.stage.appendChild(g);
      requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(g.style, {
        left: x1 + 'px', top: y1 + 'px', width: tb.width / OS.scale + 'px', height: tb.height / OS.scale + 'px',
        lineHeight: (tb.height / OS.scale - 2) + 'px', paddingTop: '0', paddingBottom: '0', opacity: '0.25' })));
      setTimeout(() => g.remove(), 560);
    }
    const markPart = (td, text, i0, i1, cls = 'src-mark') => { td.innerHTML = `${esc(text.slice(0, i0))}<mark class="${cls}">${esc(text.slice(i0, i1))}</mark>${esc(text.slice(i1))}`; return td.querySelector('mark'); };
    const cleanTd = (td, text) => { if (!td) return; td.className = td.className.replace(/\b(dirty|k-\w+|merge-diff)\b/g, '').trim(); td.removeAttribute('data-k'); td.removeAttribute('title'); td.textContent = text; restartAnim(td, 'flash'); };
    // The departments card (Category): the real departments, with the team names that belong to each.
    let card = null;
    const closeCard = () => { if (card) { card.remove(); card = null; } };
    document.addEventListener('pointerdown', e => { if (card && !e.target.closest('.dept-card')) closeCard(); }, true);
    function deptCard(c, old, dept, nearTd) {
      closeCard();
      const depts = new Map();
      sheet.forEach(row => { const x = row[c]; const d = x.kind === 'map' ? x.fix : !x.dirty ? x.text : null; if (d && !depts.has(d)) depts.set(d, []); });
      sheet.forEach(row => { const x = row[c]; if (x.dirty && x.kind === 'map') depts.get(x.fix).push(x.text); });   // the team names under each
      card = document.createElement('div');
      card.className = 'dept-card bevel-out';
      // No highlight yet: the card appears first, the match lights up a beat later (see applyKind).
      const head = f.cols[c].name === 'Dept' ? 'Departments' : f.cols[c].name.replace(/y$/, 'ie') + 's';    // "Categories" on the vendor sheet
      card.innerHTML = `<div class="dc-head">\u{1F5C2}️ ${esc(head)}</div>${[...depts].map(([d, teams]) => `<div class="dc-row" data-d="${esc(d)}"><b>${esc(d)}</b>${teams.length ? `<span>${teams.map(t => `<i data-t="${esc(t)}">${esc(t)}</i>`).join('')}</span>` : ''}</div>`).join('')}`;
      // Right next to the cell, then it fades away by itself (Josh, Nov 6).
      const [cx, cy] = stageXY(nearTd), cw = nearTd.getBoundingClientRect().width / OS.scale;
      card.style.left = Math.min(OS.W - 200, cx + cw + 6) + 'px'; card.style.top = Math.max(10, cy - 30) + 'px';
      OS.stage.appendChild(card);
      const me = card;
      setTimeout(() => me.classList.add('fade'), 1900);
      setTimeout(() => { me.remove(); if (card === me) card = null; }, 2500);
      const row = [...card.querySelectorAll('.dc-row')].find(x => x.dataset.d.replace(/ /g, ' ') === dept);
      return { row, team: row && [...row.querySelectorAll('i')].find(i => i.dataset.t.replace(/ /g, ' ') === old) };
    }
    // After the row's animation: take it out, redraw, keep the explanation on screen.
    function removeRow(r) {
      const m = msgEl.textContent;
      sheet.splice(r, 1);
      fixedOne();
      render();
      const nm = rootEl && rootEl.querySelector('[data-msg]');
      if (nm && Files.problems(sheet, f.headers) > 0) nm.textContent = m;
    }
    function applyKind(r, c, kind) {
      const cell = sheet[r] && sheet[r][c];
      if (!cell || !cell.dirty || fixing.has(cell)) return;
      pushHist(f);
      Game.stat('fix_' + kind);
      fixing.add(cell);
      const td = cellTd(r, c);
      if (kind === 'merge') {
        // The near-duplicate (has the odd name) and the real row (has the gap): either can be the one you held.
        const dupI = sheet[r].some(x => x.dirty && x.kind === 'merge') ? r : sheet.findIndex(row => row.some(x => x.dirty && x.kind === 'merge' && x.fix === sheet[r][0].text));
        const mc = dupI >= 0 && sheet[dupI].find(x => x.dirty && x.kind === 'merge');
        const realI = mc ? sheet.findIndex((row, i) => i !== dupI && !row[0].flag && row[0].text === mc.fix) : -1;
        if (dupI < 0 || realI < 0) return;
        const dup = sheet[dupI], real = sheet[realI];
        const gaps = real.map((x, cc) => (x.dirty && x.kind === 'mergegap' ? cc : -1)).filter(cc => cc >= 0);
        const dtr = table.querySelector(`tr[data-row="${dupI}"]`), rtr = table.querySelector(`tr[data-row="${realI}"]`);
        [dtr, rtr].forEach(x => x && x.classList.add('merge-go'));
        dup.concat(real).forEach(x => fixing.add(x));
        busyFor(2000);
        gaps.forEach(cc => slide(cellTd(dupI, cc), cellTd(realI, cc), dup[cc].text || real[cc].fix));          // what one row has, the other gets
        msgEl.textContent = `\u{1F517} "${mc.text}" and "${mc.fix}" are the same ${f.cols[0].name === 'Name' ? 'person' : f.cols[0].name.toLowerCase()}. ${gaps.length ? `The ${gaps.map(cc => f.cols[cc].name).join(' and ')} was only on one row: ` : ''}merged into one complete row.`;
        setTimeout(() => {
          gaps.forEach(cc => { const x = real[cc]; x.dirty = false; x.text = x.fix; delete x.kind; cleanTd(cellTd(realI, cc), x.text); });
          if (dtr && rtr) { dtr.style.setProperty('--dy', (rtr.getBoundingClientRect().top - dtr.getBoundingClientRect().top) / OS.scale + 'px'); dtr.classList.add('merging'); }
        }, 1250);
        setTimeout(() => removeRow(dupI), 2050);
        return;
      }
      if (kind === 'split') {
        const sc = sheet[r].findIndex(x => x.dirty && x.kind === 'split'), dc = sheet[r].findIndex(x => x.dirty && x.kind === 'splitto');
        if (sc < 0 || dc < 0) return;
        const s = sheet[r][sc], d = sheet[r][dc], sTd = cellTd(r, sc), dTd = cellTd(r, dc);
        fixing.add(s); fixing.add(d);
        busyFor(1350);
        const keep = s.fix.length, whole = s.text;
        const m = markPart(sTd, whole, keep, whole.length, 'split-mark');                                       // " - HR" lights up...
        slide(m, dTd, whole.slice(keep).replace(/^[\s\-–,/]+/, ''), d.fix);                                     // ...and moves next door
        const what = col => (col.name === 'Dept' ? 'department' : col.name.toLowerCase());
        msgEl.textContent = `✂️ "${whole}" held two things: a ${f.cols[sc].name === 'Name' ? 'name' : what(f.cols[sc])} and a ${what(f.cols[dc])}. Split: ${d.fix} moved to ${f.cols[dc].name}.`;
        setTimeout(() => {
          s.dirty = false; s.text = s.fix; delete s.kind; d.dirty = false; d.text = d.fix; delete d.kind;
          Game.stat('cellsCleaned', 2);
          cleanTd(sTd, s.text); cleanTd(dTd, d.text);
          formulaEl.textContent = s.text;
          fixedOne(); checkColumn(sc); checkColumn(dc);
        }, 1300);
        return;
      }
      const old = cell.text;
      let landAt;
      if (kind === 'map') {
        // Three quick beats: the Departments card appears; the match lights up in orange ("Help Desk" under IT); then
        // that same orange row drifts, faint, over to the cell, and the cell fills in (Josh, Nov 6: faster, no flying box).
        const { row, team } = deptCard(c, old, cell.fix, td);
        setTimeout(() => { if (row) row.classList.add('hit'); if (team) team.classList.add('hit'); Sound.click(); }, 450);
        setTimeout(() => { if (row) drift(row, td); }, 850);
        landAt = 850 + 500;
        msgEl.textContent = f.cols[c].name === 'Dept' ? `\u{1F5C2}️ "${old}" isn't a department: it's a team in ${cell.fix} (see the Departments list). Categorized.`
          : `\u{1F5C2}️ "${old}" isn't a ${f.cols[c].name.toLowerCase()}: it belongs under ${cell.fix} (see the list). Categorized.`;
      } else {                                                // outlier: the pattern in the column sets it straight
        let i0 = 0, i1 = old.length;
        while (i0 < old.length && old[i0] === cell.fix[i0]) i0++;
        while (i1 > i0 && old[i1 - 1] === cell.fix[i1 - 1]) i1--;
        const part = cell.fix.slice(i0, i1);
        // Beat 1: the pattern lights up in every other cell of the column, one by one ("20" in each date).
        const rows = sheet.map((row, rr) => (rr !== r && !row[0].flag && !row[c].dirty && row[c].text.slice(i0, i1) === part ? rr : -1)).filter(rr => rr >= 0);
        rows.forEach((rr, k) => setTimeout(() => { const x = cellTd(rr, c); if (x) markPart(x, sheet[rr][c].text, i0, i1, 'pattern-mark'); }, k * 90));
        const T = rows.length * 90;
        // Beat 2: the odd one out ("19") is struck through. Beat 3: the pattern's "20" flies in from the nearest row.
        setTimeout(() => markPart(td, old, i0, i1, 'wrong-mark'), T + 250);
        const nearest = rows.slice().sort((a, b) => Math.abs(a - r) - Math.abs(b - r))[0];
        setTimeout(() => { const x = nearest != null && cellTd(nearest, c); if (x) slide(x.querySelector('mark'), td.querySelector('mark') || td, part, part, 300); }, T + 750);
        landAt = T + 750 + 300 + 650;
        // Only real values (a TEST junk row's "test" made it say "2019 to test"; hand test, Nov 8).
        const others = sheet.filter(row => !row[0].flag).map(row => row[c]).filter(x => !x.dirty && /^\d{4}/.test(String(x.text))).map(x => x.text).sort();
        msgEl.textContent = `\u{1F4C8} ${old} was nothing like the rest of the column (${others.length ? `${others[0].slice(0, 4)} to ${others[others.length - 1].slice(0, 4)}` : ''}). Every other date starts with "${part}": a typo. Now ${cell.fix}.`;
        setTimeout(() => rows.forEach(rr => { const x = cellTd(rr, c); if (x) x.textContent = sheet[rr][c].text; }), landAt + 500);
      }
      busyFor(kind === 'map' ? landAt + 50 : landAt + 550);
      setTimeout(() => {
        cell.dirty = false; cell.text = cell.fix; delete cell.kind;
        Game.stat('cellsCleaned');
        cleanTd(td, cell.text);
        formulaEl.textContent = cell.text;
        fixedOne();
        checkColumn(c);
      }, landAt);
    }
    // The two rows for one person (a near-duplicate): tinted as a pair, the cells that differ stand out.
    sheet.forEach((row, i) => {
      const mc = row.find(x => x.dirty && x.kind === 'merge');
      if (!mc) return;
      const j = sheet.findIndex((rw, k) => k !== i && !rw[0].flag && rw[0].text === mc.fix);
      if (j < 0) return;
      // Only the near-duplicate row is highlighted (one place to hold); its cells that differ from the real row stand out.
      const tr = table.querySelector(`tr[data-row="${i}"]`); if (tr) tr.classList.add('merge-pair');
      row.forEach((x, cc) => { if (x.text !== sheet[j][cc].text) { const t = cellTd(i, cc); if (t) t.classList.add('merge-diff'); } });
    });
    // Press on a cell: hold still = the fix wheel (advanced sheets, any cell: you decide what's wrong);
    // (Dragging across cells to select them was removed: it fought the hold. Rows and columns select by their headers.)
    table.addEventListener('pointerdown', e => {
      const td = e.target.closest('td[data-r]');
      if (!td || e.button !== 0 || editing) return;
      if (f.cols[+td.dataset.c] && f.cols[+td.dataset.c].junk && !e.shiftKey && !e.ctrlKey && !e.metaKey) return;   // the click deletes the junk column
      const r = +td.dataset.r;
      if (sheet[r][+td.dataset.c].moral) {                     // its own wheel: Leave alone / Exaggerate / Erase / Swap
        e.preventDefault();
        if (Moral.busy || busyUntil > performance.now()) return;
        const cell = sheet[r][+td.dataset.c], who = sheet[r].find(x => x.moralWho);
        Moral.open(e.clientX, e.clientY, cell.text, who ? (who.text === who.orig ? who.swap : who.orig) : '', pick => {
          pushHist(f);
          f.unsaved = true;
          busyFor(Moral.act(pick, sheet, table, render));
          refreshStatus();
        });
        return;
      }
      // A near-duplicate row: holding any of its cells is holding the row (Josh, Nov 8: only column A worked).
      const mtd = !td.dataset.k && td.closest('tr.merge-pair') && td.closest('tr').querySelector('td[data-k="merge"]');
      const c = mtd ? +mtd.dataset.c : +td.dataset.c, kind = (mtd || td).dataset.k || null;
      e.preventDefault();                                    // no text selection / native drag
      const sx = e.clientX, sy = e.clientY;
      let wheel = null;
      const open = () => { if (!wheel && td.isConnected) wheel = openWheel(td, sx, sy); };
      const timer = f.advanced ? setTimeout(open, 300) : null;
      // Drag across cells = select them (Josh, Nov 11; the wheel no longer needs the drag: a click opens it). The
      // drag starts once the pointer reaches another cell before the hold has opened the wheel; holding still on a
      // cell still opens the wheel, and dragging on an open wheel still picks a slice. Ctrl adds to what's selected.
      const ctrl = e.ctrlKey || e.metaKey, ownC = +td.dataset.c, kept = keepIf(ctrl);
      let dragging = false;
      const move = ev => {
        if (wheel) { wheel.point(ev.clientX, ev.clientY); return; }
        const over = document.elementFromPoint(ev.clientX, ev.clientY), cell = over && over.closest && over.closest('td[data-r]');
        if (!cell || !table.contains(cell)) return;
        if (!dragging && cell === td) return;
        if (!dragging) { dragging = true; clearTimeout(timer); dragSel = true; }
        sel = { kind: 'cells', r0: r, c0: ownC, r1: +cell.dataset.r, c1: +cell.dataset.c, more: kept };
        paintSel();
      };
      // What the wheel's answer does (a hold-and-drag release, or a click on a wheel that a click opened).
      const finish = pick => {
        if (!pick) { Sound.click(); return; }
        const cell = sheet[r][c];
        // An outlier is judged against the rest of its column, so it goes last (Josh, Nov 12): while any other cell in
        // that column is still red or blank, it refuses and those cells flash.
        if (kind === 'outlier' && pick === 'outlier') {
          const need = sheet.map((row, rr) => (rr !== r && !row[0].flag && row[c] && row[c].dirty && !fixing.has(row[c]) ? rr : -1)).filter(rr => rr >= 0);
          if (need.length) {
            Sound.error();
            restartAnim(td, 'nudge');
            need.forEach((rr, i) => { const x = cellTd(rr, c); if (!x) return; if (i === 0) x.scrollIntoView({ block: 'nearest' }); restartAnim(x, 'need-first'); });
            msgEl.textContent = `\u{1F4C8} Fix the rest of ${f.cols[c].name} first (${need.length} flashing): an outlier only shows once the others are right.`;
            return;
          }
        }
        if (kind && pick === wheelKind(kind)) { Sound.pop(); applyKind(r, c, pick); }
        else {
          Game.stat('wrongFix');
          Sound.error();
          restartAnim(td, 'nudge');
          msgEl.textContent = !cell.dirty ? `Nothing to ${KIND[pick].label.toLowerCase()} here: that cell is fine.`
            : !kind ? "That's a simple one: just click it."
            : kind === 'missing' ? "It's blank: click it and type it in."
            : `That's not ${KIND[pick].label}. ${KIND[kind].tip}`;
        }
      };
      // One plain click on a colored cell opens the wheel too, and it stays open (Josh, Nov 11: "the user shouldn't
      // have to click and drag"): move to a slice and click it. A click on the middle or outside the wheel closes it.
      const clickWheel = () => {
        const w = openWheel(td, sx, sy);
        const hover = ev => w.point(ev.clientX, ev.clientY);
        const choose = ev => {
          ev.preventDefault(); ev.stopPropagation();
          document.removeEventListener('pointermove', hover, true);
          document.removeEventListener('pointerdown', choose, true);
          wheelUsed = true;                                    // swallow the click this press makes
          document.addEventListener('pointerup', () => setTimeout(() => { wheelUsed = false; }, 60), { capture: true, once: true });
          const far = Math.hypot(ev.clientX - sx, ev.clientY - sy) / OS.scale > 104;
          const pick = w.close(ev.clientX, ev.clientY);
          if (far) { Sound.click(); return; }
          finish(pick);
        };
        document.addEventListener('pointermove', hover, true);
        document.addEventListener('pointerdown', choose, true);
      };
      const up = ev => {
        clearTimeout(timer);
        document.removeEventListener('pointermove', move, true);
        document.removeEventListener('pointerup', up, true);
        if (dragging) {                                        // the end of a drag-select: the area gets its border
          dragSel = false; paintSel();
          wheelUsed = true; setTimeout(() => { wheelUsed = false; }, 60);   // the release must not fix or open anything
          return;
        }
        if (!wheel) {                                          // a plain click: select it (the click handler fixes red)
          sel = { kind: 'cells', r0: r, c0: ownC, r1: r, c1: ownC, more: kept }; paintSel();
          if (ctrl) { wheelUsed = true; setTimeout(() => { wheelUsed = false; }, 60); return; }   // Ctrl+click only selects
          const own = sheet[r][ownC];                          // a red cell in a merge row is still a one-click fix
          if (f.advanced && kind && kind !== 'missing' && !(own.dirty && !own.kind)) clickWheel();
          return;
        }
        wheelUsed = true;
        setTimeout(() => { wheelUsed = false; }, 60);          // swallow only the click this release makes
        finish(wheel.close(ev.clientX, ev.clientY));
      };
      document.addEventListener('pointermove', move, true);
      document.addEventListener('pointerup', up, true);
    });
    // Missing values: click (or double-click), mash some keys, the right value appears (like the reply box).
    table.addEventListener('dblclick', e => { const td = e.target.closest('td[data-k="missing"]'); if (td) typeInto(td); });
    function typeInto(td) {
      if (!td || editing) return;
      clearTimeout(missingHint);
      const r = +td.dataset.r, c = +td.dataset.c, cell = sheet[r][c];
      editing = true;
      td.classList.add('typing');
      // An italic "type" sits in the cell until the first key (Josh, Dec 20).
      td.innerHTML = '<span class="cell-mash"></span><i class="caret"></i><em class="cell-ph">type</em>';
      const span = td.querySelector('.cell-mash');
      msgEl.textContent = '✏️ Type it in...';
      let n = 0;
      const stop = () => { editing = false; document.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', away, true); };
      const away = ev => { if (!td.contains(ev.target)) { stop(); render(); } };
      const key = ev => {
        if (ev.ctrlKey || ev.metaKey || ev.altKey || ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape'].includes(ev.key)) return;
        ev.preventDefault(); ev.stopPropagation();
        Sound.clack(); Game.stat('keys');
        const ph = td.querySelector('.cell-ph'); if (ph) ph.remove();
        span.textContent += '~≈∼'[n % 3];
        if (++n < 9) return;                                   // 9 keys (Josh, Nov 11: 5 was over too fast)
        stop();
        pushHist(f);
        cell.dirty = false; cell.text = cell.fix; delete cell.kind;
        Game.stat('cellsTyped'); Game.stat('cellsCleaned');
        td.classList.remove('typing', 'dirty', 'k-missing'); td.removeAttribute('data-k'); td.removeAttribute('title');
        formulaEl.textContent = cell.text;
        const land = () => { td.textContent = cell.text; restartAnim(td, 'flash'); fixedOne(); checkColumn(c); };
        // Where the value comes from: another cell in the same row that contains it (Eli's email has his name).
        // Its matching part lights up, lifts out, and slides into the blank, turning into the value as it lands.
        // (Josh, Nov 12) ...or the same name on another row (Files.sourceOf): "Acme Co" is North on row 9, so it's North here.
        const at = Files.sourceOf(sheet, r, c);
        const src = at && table.querySelector(`td[data-r="${at.r}"][data-c="${at.c}"]`);
        if (!src) { land(); return; }
        const fromRow = at.r !== r;
        const text = src.textContent, i = text.toLowerCase().indexOf(cell.fix.toLowerCase().replace(/\s+/g, '.'));
        const part = i >= 0 ? text.slice(i, i + cell.fix.length) : cell.fix;
        if (i >= 0) src.innerHTML = `${Comms.esc(text.slice(0, i))}<mark class="src-mark">${Comms.esc(part)}</mark>${Comms.esc(text.slice(i + part.length))}`;
        else src.classList.add('src-cell');
        td.textContent = '';
        slide(src.querySelector('mark') || src, td, part, cell.fix);           // the same copy look as every other fix
        msgEl.textContent = fromRow ? `✏️ ${sheet[r][0].text} is on row ${at.r + 2} too, with ${f.cols[c].name}: ${cell.fix}.`
          : `✏️ It was in the ${f.cols[at.c].name} (${text}): ${cell.fix}.`;
        setTimeout(() => { src.textContent = text; src.classList.remove('src-cell'); land(); }, 1300);
      };
      document.addEventListener('keydown', key, true);
      document.addEventListener('pointerdown', away, true);
      Sound.click();
    }

    // Hidden (a secret Gary tip): double-click a column letter to fix every red cell in that column.
    table.addEventListener('dblclick', e => {
      const th = e.target.closest('th.colh[data-col]');
      if (!th) return;
      const cells = [...table.querySelectorAll(`td.dirty:not([data-k])[data-c="${th.dataset.col}"]`)];
      if (!cells.length) return;
      Game.stat('colFixAll');
      cells.forEach((td, i) => setTimeout(() => { if (td.isConnected) td.click(); }, i * 60));
    });

    function checkColumn(c) {
      if (colDone[c] || Files.dirtyCount(sheet, c) || f.headers[c].dirty) return;
      colDone[c] = true;
      Game.stat('columnsCleaned');
      setTimeout(() => {
        if (left() > 0) Sound.chime();
        table.querySelector(`th.colh[data-col="${c}"]`).classList.add('done');
        table.querySelectorAll(`td[data-c="${c}"]`).forEach((td, i) => {
          td.classList.add('colclean');
          setTimeout(() => { td.classList.add('wave'); td.addEventListener('animationend', () => td.classList.remove('wave'), { once: true }); }, i * 35);
        });
        if (left() > 0) msgEl.textContent = `Column ${colLetter(c)} is clean!`;
      }, 140);
    }

    function restartAnim(el, cls) {
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
      el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
    }
  }
  let testRowNagged = false;

  // ---------- undo / redo (per file) ----------
  const hist = {};
  const H = f => (hist[f.id] = hist[f.id] || { u: [], r: [] });
  const snap = f => JSON.stringify({ s: f.sheet, h: f.headers, c: f.cols, d: f.damage || 0 });
  function pushHist(f) {
    const h = H(f);
    h.u.push(snap(f));
    if (h.u.length > 80) h.u.shift();
    h.r = [];
  }
  function restore(f, json) {
    const o = JSON.parse(json);
    f.sheet = o.s; f.headers = o.h; if (o.c) f.cols = o.c; f.damage = o.d || 0;
    f.unsaved = true;
    sel = null;
  }
  function undo() {
    const f = file();
    if (!f || !f.sheet || !H(f).u.length) { Sound.error(); return; }
    H(f).r.push(snap(f));
    restore(f, H(f).u.pop());
    Game.stat('undos');
    Sound.ping(0);
    render();
  }
  function redo() {
    const f = file();
    if (!f || !f.sheet || !H(f).r.length) { Sound.error(); return; }
    H(f).u.push(snap(f));
    restore(f, H(f).r.pop());
    Sound.ping(2);
    render();
  }

  // Right-click a cell: Undo / Redo, fix every N/A in that column at once, Print, Ask Stapley.
  const isNA = c => c.dirty && /^n\/?a$/i.test(String(c.text).trim());
  function fixNA(c) {
    const f = file();
    if (!f || !f.sheet) return;
    const cells = f.sheet.map(row => row[c]).filter(isNA);
    if (!cells.length) { Sound.error(); return; }
    pushHist(f);
    cells.forEach(cell => { cell.dirty = false; cell.text = cell.fix; });
    f.unsaved = true;
    Game.stat('fixAllNA'); Game.stat('cellsCleaned', cells.length);
    Sound.chime();
    render();
    const m = rootEl && rootEl.querySelector('[data-msg]');
    if (m) m.textContent = `Fixed ${cells.length} N/A cell${cells.length > 1 ? 's' : ''} in column ${colLetter(c)}.`;
    Game.emit('cellCleaned', f);
  }
  Clip.provide(t => {
    if (!t.closest('.win[data-app="grid"]')) return null;
    const f = file();
    const h = f && f.sheet ? H(f) : { u: [], r: [] };
    const td = t.closest('td[data-c], th.colh[data-col]');
    const c = td ? +(td.dataset.c ?? td.dataset.col) : null;
    const na = c != null && f && f.sheet ? f.sheet.filter(row => isNA(row[c])).length : 0;
    // On a row number (or anywhere in a selected row): Delete row(s).
    const rh = t.closest('[data-rh]'), tdr = t.closest('td[data-r]');
    const rowAt = rh ? +rh.dataset.rh : tdr && sel && sel.kind === 'rows' && sel.rows.includes(+tdr.dataset.r) ? +tdr.dataset.r : null;
    // On a column letter: Delete column(s).
    const chAt = t.closest('th.colh[data-col]');
    if (chAt && rootEl && rootEl._delCols) {
      const cc = sel && sel.kind === 'cols' && sel.cols.includes(+chAt.dataset.col) ? sel.cols.slice() : [+chAt.dataset.col];
      return [{ label: `\u{1F5D1}️ Delete column${cc.length > 1 ? 's' : ''} (Del)`, fn: () => rootEl._delCols(cc) }, '-',
        { label: 'Undo (Ctrl+Z)', disabled: !h.u.length, fn: undo }, { label: 'Redo (Ctrl+Y)', disabled: !h.r.length, fn: redo }, '-', Clip.stapley()];
    }
    if (rowAt != null && rootEl && rootEl._selRow) {
      const rows = rootEl._selRow(rowAt);
      return [{ label: `\u{1F5D1}️ Delete row${rows.length > 1 ? 's' : ''} (Del)`, fn: () => rootEl._delRows(rows) }, '-',
        { label: 'Undo (Ctrl+Z)', disabled: !h.u.length, fn: undo }, { label: 'Redo (Ctrl+Y)', disabled: !h.r.length, fn: redo }, '-', Clip.stapley()];
    }
    return [{ label: 'Undo (Ctrl+Z)', disabled: !h.u.length, fn: undo }, { label: 'Redo (Ctrl+Y)', disabled: !h.r.length, fn: redo }, '-',
      { label: 'Copy', disabled: true }, { label: 'Paste', disabled: true }, '-',
      { label: c != null ? `Fix all N/A in column ${colLetter(c)}${na ? ` (${na})` : ''}` : 'Fix all N/A in column', disabled: !na, fn: () => fixNA(c) },
      { label: '\u{1F5A8}️ Print', disabled: !f, fn: () => Clip.print(f.name) }, '-', Clip.stapley()];
  });

  return {
    id: 'grid', title: 'Grid',
    windowTitle: () => { const f = file(); return 'Grid - ' + (f ? f.name + (f.unsaved ? ' *' : '') : '(no file)'); },
    iconSvg: ICON, width: 780, height: 560, x: 240, y: 50,
    build, onArg, beforeClose: confirmSave,
    current: () => file(),                           // the sheet on screen (Snip asks)
    // The open file, for the title-bar drag and Ctrl+C (js/clip.js, Clip.fileHandle).
    openFile: {
      peek: () => file(),
      id: () => fileId,
      unsaved: () => !!(file() && file().unsaved),
      save: () => { const f = file(); if (!f) return null; if (rootEl && rootEl._save) rootEl._save(); else Files.save(f); return f.id; }
    },
    onClose() { fileId = null; }
  };
})();
