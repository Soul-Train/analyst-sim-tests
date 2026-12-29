// The fake file system: Downloads (attachments you saved) and Documents (dashboards and snips).
// xlsx: { id, name, folder, kind:'xlsx', defId, ticketId, sheet (working cells), saved (on-disk cells), unsaved, modified }
// dash: { id, name, folder, kind:'dash', ticketId, defId, chart, clean }
// list: { id, name, folder, kind:'list', defId, ticketId }        (a text file, e.g. 40 filter changes)
// png:  { id, name, folder, kind:'png', html, snip }              (a picture; snip = what it captured)
const Files = (() => {
  const list = [];
  let n = 0, snips = 0;

  const cloneCells = cells => cells.map(row => row.map(c => ({ ...c })));
  // A row is an array of cells, or { flag: 'dup'|'test', cells } for a row that should be deleted.
  const fromRows = rows => rows.map(row => {
    const cells = (Array.isArray(row) ? row : row.cells).map(cell =>
      typeof cell === 'object' ? (cell.k ? { text: cell.v, fix: cell.fix, dirty: true, kind: cell.k } : { text: cell.v, fix: cell.fix, dirty: true }) : { text: cell, dirty: false });
    if (!Array.isArray(row)) cells[0].flag = row.flag;
    return cells;
  });

  function uniqueName(name, folder) {
    if (!list.some(f => f.folder === folder && f.name === name)) return name;
    const dot = name.lastIndexOf('.');
    const base = name.slice(0, dot), ext = name.slice(dot);
    for (let i = 1; ; i++) {
      const cand = `${base} (${i})${ext}`;
      if (!list.some(f => f.folder === folder && f.name === cand)) return cand;
    }
  }

  // Every ordinary sheet gets the fixes taught so far, varied, from Day 1 on (Josh, Nov 11: "Once we have a tool ...
  // that should be used. We should never go back to simpler sheets"). Chart files too, not only cleaning tasks.
  // Day 1-2: split, merge, a blank to type, a copy row, a test row (the Boss's welcome call and the inventory teach
  // them); from Day 3, after Day 2's v8 staff list, also a team name (Category) and an odd year (Outlier).
  // Plus a misspelled column name ('header', as on Day 1's inventory).
  // Josh, Nov 11: "across files, across every day, you're making all of them multiple times". So the kinds are dealt
  // in turn, not at random: each new sheet of the day takes the next few kinds from the day's list, round and round,
  // and a day's first two ordinary sheets already cover every kind (a day has 2-5 of them; the hand-made sheets add
  // repeats). The same file downloaded again the same day gets the same fixes (`plans`).
  // Not touched: hand-made sheets (`cols`, they carry their own fixes), `noColor` (the one-wrong-cell hunt, the shared
  // file) and `clean` (Day 1's one ready-to-chart file, the only sheet with nothing to fix).
  const hash = s => [...String(s)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);
  const plans = {};
  let dealDay = 0, dealAt = 0;
  // Wheel kinds spread through the list, so every sheet gets at least one or two.
  const ORDER = ['split', 'dup', 'map', 'missing', 'junkcol', 'merge', 'header', 'outlier', 'test'];
  function fixPlan(def, defId) {
    if (def.advanced || def.cols || def.noColor || def.clean || !Array.isArray(def.rows)) return null;
    const key = Game.day + ':' + defId;
    if (plans[key]) return plans[key];
    if (dealDay !== Game.day) { dealDay = Game.day; dealAt = 0; }
    const h = Math.abs(hash(key)), wk = Math.ceil(Game.day / 5) || 1;
    // All 8 kinds from Day 1 (Josh, Nov 11: "I want all of them to be seen at least once on the first day"; Category
    // and Outlier first show up in the Boss's inventory, right after his call).
    const pool = ORDER;
    // How many: 3 on Days 1-2, 4-5 on Days 3-5, 5-6 in Week 2, 6-7 from Week 3.
    const n = Game.day <= 2 ? 3 : wk === 1 ? 5 : wk === 2 ? 5 + (h % 2) : 6 + (h % 2);   // two sheets cover all 9 kinds
    const kinds = [];
    for (let i = 0; i < n; i++) kinds.push(pool[(dealAt + i) % pool.length]);
    dealAt += n;
    // Size: Week 1 as written (8-16 rows); then 16-28, 26-42, 40-60 rows (ROADMAP "Grid grows over the game").
    const size = def.huge || wk <= 1 ? 0 : wk === 2 ? 16 + (h % 13) : wk === 3 ? 26 + (h % 17) : 40 + (h % 21);
    return (plans[key] = { n, kinds, size, seed: h });
  }
  // A junk column (Josh, Nov 11: "If we can delete rows, we should be able to delete columns"): always the LAST
  // column, so the real columns keep their places (Power BS reads them by position). Nonsense header, nonsense cells.
  // It counts as one problem until you delete it (click its ✕ letter or any of its cells; Grid's deleteCols).
  const JUNK_HEADS = ['Column1', 'TEMP - DO NOT USE', 'Unnamed: 6', 'old_col (ignore)', 'asdf', 'Copy of Revenue (OLD)', 'xx_test'];
  const JUNK_CELLS = ['asdf', '#REF!', '', 'x', '???', '0', 'lol', 'test', '#VALUE!', 'see Gary', '1', 'TBD?'];
  // spec (optional, a hand-made sheet's own junk column): { head, cells: one per row }.
  function addJunkCol(f, seed, spec) {
    if (f.cols.some(c => c.junk)) return;
    let s = seed || 1;
    const next = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s; };
    const name = spec ? spec.head : JUNK_HEADS[next() % JUNK_HEADS.length];
    f.cols.push({ name, width: 130, junk: true });
    f.headers.push({ text: name, dirty: false, junk: true });
    f.sheet.forEach((row, i) => row.push({ text: spec ? (spec.cells[i] || '') : row[0] && row[0].flag ? 'test' : JUNK_CELLS[next() % JUNK_CELLS.length], dirty: false }));
  }
  // A misspelled column name: one letter pair swapped or dropped, the way people type.
  const HEADER_TYPOS = { Client: ['Cleint', 'Clinet'], Region: ['Regoin', 'Rgion'], Revenue: ['Revnue', 'Reveune'], Date: ['Dtae', 'Dat'], Status: ['Stauts', 'Staus'] };

  // Each download is a fresh copy. Download twice, get "(1)".
  // A sheet finished the way a player finishes it, all at once: junk and test rows deleted, near-duplicates merged
  // away, every red / colored / blank cell fixed, header typos fixed, junk columns deleted, then saved. Used by the dev
  // tools (F2, F3, F1 day jumps) and by the Boss when he makes his own chart (Day 2's call).
  function cleanUp(f) {
    if (!f || !f.sheet) return f;
    f.sheet = f.sheet.filter(row => !(row[0] && row[0].flag) && !row.some(c => c.dirty && c.kind === 'merge'));
    f.sheet.forEach(row => row.forEach(c => { if (c.dirty) { c.text = c.fix; c.dirty = false; delete c.kind; } }));
    (f.headers || []).forEach(hd => { if (hd.dirty) { hd.text = hd.fix; hd.dirty = false; } });
    while (f.cols && f.cols.length && f.cols[f.cols.length - 1].junk) { f.cols.pop(); f.headers.pop(); f.sheet.forEach(row => row.pop()); }
    f.saved = cloneCells(f.sheet); f.savedHeaders = (f.headers || []).map(h => ({ ...h })); f.savedCols = (f.cols || []).map(c => ({ ...c }));
    f.unsaved = false; f.savedDamage = 0;
    Game.emit('files');
    return f;
  }
  // A sheet that lives in SharePit (js/apps/sharepit.js): one copy, made the first time you open it. Save writes back
  // to it there. Not in My Files or the pickers (`visible`), like 'Live'.
  function shared(defId) {
    return list.find(f => f.folder === 'SharePit' && f.defId === defId) || download(defId, 'SharePit');
  }
  function download(defId, folder = 'Downloads') {
    const def = Tickets.FILES[defId];
    if (!def) {                                   // your own file, sent back to you in a reply: a fresh copy, "(1)" and all
      const src = byId(defId);
      const f = JSON.parse(JSON.stringify(src));
      Object.assign(f, { id: 'u' + (++n), name: uniqueName(src.name, 'Downloads'), folder: 'Downloads', unsaved: false });
      add(f);
      Game.stat('downloads');
      Game.emit('files');
      return f;
    }
    const kind = def.kind || 'xlsx';
    const f = { id: 'u' + (++n), name: uniqueName(def.name, folder), folder, kind, defId,
      ticketId: def.ticket, modified: def.modified || 'today' };
    if (kind === 'xlsx') {
      f.cols = (def.cols || Tickets.COLUMNS).map(c => ({ ...c }));
      const plan = fixPlan(def, defId), n = plan ? plan.n : 0;
      const typos = Object.assign({}, def.typos);
      if (plan && plan.kinds.includes('header')) {
        const ci = plan.seed % f.cols.length, opts = HEADER_TYPOS[f.cols[ci].name];
        if (opts && !typos[ci]) typos[ci] = opts[plan.seed % opts.length];
      }
      f.headers = f.cols.map((c, i) => typos[i] ? { text: typos[i], fix: c.name, dirty: true } : { text: c.name, dirty: false });
      const rowKinds = plan ? plan.kinds.filter(k => k !== 'header') : [];
      f.sheet = fromRows(plan ? Tickets.colorize(plan.size ? Tickets.grow(def.rows, plan.seed, plan.size) : def.rows, hash(defId), rowKinds.length, rowKinds) : def.rows);
      // An `advanced` sheet (Day 2+): its blanks are missing values you type in (double-click), not a click fix.
      // Josh, Nov 12: a blank you type is never made up; the answer is somewhere in the sheet (sourceOf). A blank with
      // nothing to go on stays a plain red click fix.
      if (def.advanced) f.sheet.forEach((row, r) => row.forEach((c, ci) => { if (c.dirty && !c.kind && String(c.text).trim() === '' && sourceOf(f.sheet, r, ci)) c.kind = 'missing'; }));
      if (def.junkCol || (plan && plan.kinds.includes('junkcol'))) addJunkCol(f, Math.abs(hash(defId + ':junk:' + Game.day)), typeof def.junkCol === 'object' ? def.junkCol : null);
      if (def.moral) { Moral.mark(f.sheet, def.moral); f.moral = true; }                    // the one moral cell (js/moral.js)
      f.saved = cloneCells(f.sheet); f.savedHeaders = f.headers.map(h => ({ ...h })); f.savedCols = f.cols.map(c => ({ ...c }));
      f.unsaved = false; f.hint = def.hint; f.testOwner = def.testOwner; f.coedit = def.coedit; f.advanced = !!def.advanced || !!def.wheel || n > 0;   // `wheel`: the fix wheel works, but blanks stay click fixes
      if (n && f.hint) f.hint += ' Colored cells: click one and pick the fix on the wheel.';
      f.initialProblems = problems(f.sheet, f.headers);
      // Sheet tabs (Day 5's final numbers): the `main` tab is f.sheet; the others are read-only, shown as they are.
      if (def.tabs) { f.tabs = JSON.parse(JSON.stringify(def.tabs)); f.tab = def.openTab || 0; }
    }
    if (kind === 'png') { f.html = def.html; f.snip = { source: 'incoming' }; }
    if (kind === 'deck') { f.slides = JSON.parse(JSON.stringify(def.slides)); f.saved = JSON.parse(JSON.stringify(def.slides)); f.unsaved = false; f.theme = 'Corporate Blue'; f.transition = 'None'; }
    add(f);
    if (folder === 'Downloads') Game.stat('downloads');
    Game.emit('files');
    return f;
  }

  function save(f) {
    f.at = stampNow();
    f.saved = cloneCells(f.sheet);
    f.savedDamage = f.damage || 0;                 // real rows deleted (Grid): problems too
    if (f.headers) f.savedHeaders = f.headers.map(h => ({ ...h }));
    if (f.cols) f.savedCols = f.cols.map(c => ({ ...c }));      // a deleted column stays deleted once saved
    f.unsaved = false;
    f.modified = 'today';
    Game.stat('saves');
    Game.emit('files');
  }

  // Nobody in this office names files the same way twice. Each save picks the next house style.
  const base = s => String(s || 'data').replace(/\.\w+$/, '').replace(/\s*\(\d+\)$/, '');
  const DASH_NAMES = [
    b => `${b}_board`,
    () => 'Sprintboard1',
    b => `${b.toUpperCase()} SPRINTBOARD FINAL`,
    b => `Copy of ${b} (2)`,
    b => `board-${b.toLowerCase().replace(/_/g, '-')}-v3-jk`,
    () => 'report_NEW_new',
    b => `${b} - USE THIS ONE`,
    () => 'Untitled report (14)'
  ];
  // slots: every chart on a page with several (Power BS's +, Nov 15), each { srcId, srcName, defId, ticketId, cols,
  // chart, clean }; `sel` = the picked one, which is also the file's top-level chart.
  function saveDash({ ticketId, defId, chart, clean, srcName, srcId, cols = null, slots = null, sel = 0 }) {
    const count = list.filter(f => f.kind === 'dash').length;
    const f = { id: 'u' + (++n), name: uniqueName(DASH_NAMES[count % DASH_NAMES.length](base(srcName)) + '.bs', 'Documents')   /* Power BS files end in .bs (Josh, Nov 9; was .dash; the kind is still 'dash') */, folder: 'Documents',
      kind: 'dash', ticketId, defId, chart: JSON.parse(JSON.stringify(chart)), clean, srcName, srcId, cols, modified: 'today' };
    if (slots && slots.length > 1) { f.slots = JSON.parse(JSON.stringify(slots)); f.sel = sel; }
    add(f);
    Game.stat('dashSaves');
    Game.emit('files');
    return f;
  }

  // Insight's "Export to table": a NEW spreadsheet in a different format (summary rows, not the raw data).
  // It is a spreadsheet, so it goes to its own Exports folder (not next to the dashboards).
  // Warehouse query results saved as a spreadsheet (rows like a def's: plain strings, {v, fix} dirty cells, {flag, cells}).
  // folder 'Live' = Insight's direct connection (not shown in My Files).
  function fromQuery({ name, rows, cols, defId, ticketId, folder = 'Downloads' }) {
    const f = { id: 'u' + (++n), name: uniqueName(name, folder), folder, kind: 'xlsx', defId, ticketId, modified: 'today' };
    f.cols = (cols || Tickets.COLUMNS).map(c => ({ ...c }));
    f.headers = f.cols.map(c => ({ text: c.name, dirty: false }));
    f.sheet = fromRows(rows); f.saved = cloneCells(f.sheet); f.savedHeaders = f.headers.map(h => ({ ...h }));
    f.unsaved = false; f.initialProblems = problems(f.sheet, f.headers);
    add(f);
    Game.stat('queryExports');
    Game.emit('files');
    return f;
  }

  function saveExport({ ticketId, defId, group, clean, cols, rows, srcName }) {
    const f = { id: 'u' + (++n), name: uniqueName(`${base(srcName)}_table_export.grid`, 'Exports'), folder: 'Exports', kind: 'xlsx',
      ticketId, defId, modified: 'today', export: { group, clean, cols, rows, srcName } };
    add(f);
    Game.stat('exports');
    Game.emit('files');
    return f;
  }

  // A screen snip: html to display, plus what it captured (a chart snapshot, a grid, or the desktop).
  function saveSnip({ html, snip }) {
    snips++;
    const f = { id: 'u' + (++n), name: uniqueName(`Snip_${String(snips).padStart(3, '0')}.png`, 'Documents'), folder: 'Documents',
      kind: 'png', html, snip };
    add(f);
    Game.stat('snips');
    Game.emit('files');
    return f;
  }

  const byId = id => list.find(f => f.id === id);
  const inFolder = folder => list.filter(f => f.folder === folder);
  const dirtyCount = (cells, col) => cells.filter(row => row[col].dirty).length;
  // Everything still wrong: dirty cells, rows that should be deleted, and (optionally) misspelled headers.
  // (A row flagged 'opt' is the player's call: Dana's TEST rows on Day 4. It never counts as a problem.)
  const dirtyTotal = cells => cells.reduce((n, row) => n + row.filter(c => c.dirty).length + (row[0] && row[0].flag && row[0].flag !== 'opt' ? 1 : 0), 0);
  // Where a blank's value can be worked out from (Josh, Nov 12: "intuiting what the data should be by something else in
  // the spreadsheet"): another cell in the same row that contains it (Eli's email has his name), or the same name on
  // another row with that value in the same column (Acme Co's other row says North). { r, c } or null.
  const normV = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  function sourceOf(sheet, r, c) {
    const row = sheet[r], fix = row && row[c] && row[c].fix;
    if (!fix || !normV(fix)) return null;
    const same = row.findIndex((x, cc) => cc !== c && !x.dirty && normV(x.text).includes(normV(fix)));
    if (same >= 0) return { r, c: same };
    const name = row[0] && !row[0].dirty && normV(row[0].text);
    if (!name || c === 0) return null;
    const other = sheet.findIndex((x, rr) => rr !== r && x[0] && !x[0].flag && !x[0].dirty && normV(x[0].text) === name && x[c] && !x[c].dirty && normV(x[c].text) === normV(fix));
    return other >= 0 ? { r: other, c } : null;
  }
  // A junk column still there counts once (its header carries `junk`).
  function problems(cells, headers) { return dirtyTotal(cells) + (headers ? headers.filter(h => h.dirty || h.junk).length : 0); }
  // Back to the last save (closing without saving, a forced restart): the cells, the headers and the columns.
  function revert(f) {
    f.sheet = cloneCells(f.saved);
    f.headers = f.savedHeaders.map(h => ({ ...h }));
    if (f.savedCols) f.cols = f.savedCols.map(c => ({ ...c }));
  }

  const page = inner => `<svg viewBox="0 0 32 32"><path d="M6 2h14l6 6v22H6z" fill="#fff" stroke="#000" stroke-width="2"/>${inner}</svg>`;
  const ICON = {
    xlsx: page('<rect x="9" y="12" width="14" height="12" fill="#3CB043" stroke="#000"/><path d="M9 16h14M9 20h14M14 12v12M19 12v12" stroke="#000"/>'),
    // A saved Insight dashboard: Insight's own falling-line logo on a page (not the old yellow bars).
    dash: page('<path d="M9 13 L13 16 L16 14.5 L19 20 L23 24" fill="none" stroke="#D9342B" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M23 24 l-3.5 -0.5 M23 24 l0.5 -3.5" stroke="#D9342B" stroke-width="2" stroke-linecap="round"/><path d="M9 26 H23" stroke="#888" stroke-width="1.2"/>'),
    list: page('<path d="M10 12h12M10 16h12M10 20h12M10 24h8" stroke="#000" stroke-width="1.5"/>'),
    png: page('<rect x="9" y="12" width="14" height="12" fill="#8AD8FF" stroke="#000"/><circle cx="13" cy="16" r="2" fill="#F2C230"/><path d="M9 24l5-5 3 3 3-4 3 6z" fill="#3CB043"/>'),
    // A Slidewinder deck: a slide with a title bar and a little chart.
    deck: page('<rect x="8" y="11" width="16" height="12" fill="#fff" stroke="#000"/><rect x="8" y="11" width="16" height="3" fill="#C0392B"/><path d="M11 21v-3M14 21v-5M17 21v-2M20 21v-4" stroke="#E67E22" stroke-width="2"/>'),
    exe: page('<rect x="9" y="12" width="14" height="10" fill="#C0C0C0" stroke="#000"/><rect x="9" y="12" width="14" height="3" fill="#000080"/><path d="M12 24h8" stroke="#000" stroke-width="2"/>'),
    folder: '<svg viewBox="0 0 32 32"><path d="M2 8h11l3 3h14v17H2z" fill="#F2C230" stroke="#000" stroke-width="2"/></svg>'
  };

  // Open a file in the right app.
  function openFile(f) {
    if (f.kind === 'xlsx') OS.open('grid', f.id);
    else if (f.kind === 'png') OS.open('pictures', f.id);
    else if (f.kind === 'list') OS.open('notes', f.id);
    else if (f.kind === 'dash') OS.open('insight', f.id);
    else if (f.kind === 'exe') Security.run(f);
    else if (f.kind === 'deck') SlidesApp.openDeck(f.id);
  }
  const FOLDERS = ['Downloads', 'Documents', 'Exports'];

  // ---------- one big sortable list (My Files and every Open / Attach / Connect picker) ----------
  function stampNow() { return { d: Game.day, m: OS.minutes }; }
  function add(f) { f.at = stampNow(); list.push(f); }
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const atKey = f => (f.at ? f.at.d * 1440 + f.at.m : 0) * 100000 + (+String(f.id).replace(/\D/g, '') || 0);
  function when(f) {
    if (!f.at) return '';
    return (f.at.d === Game.day ? 'Today' : DAYS[(f.at.d - 1) % 5]) + ' ' + OS.fmt(f.at.m);
  }
  function sizeKB(f) {
    if (f.kind === 'xlsx') return f.export ? 2 : Math.max(4, Math.round(((f.sheet && f.sheet.length) || 10) * 0.9 + 3));
    return { dash: 48, png: 184, list: 3, exe: 666, deck: 9214 }[f.kind] || 1;
  }
  const TYPE = { xlsx: 'Spreadsheet', dash: 'Sprintboard', png: 'Picture', list: 'Text', exe: 'Application', deck: 'Slide deck' };
  const typeOf = f => (f.export ? 'Table export' : TYPE[f.kind] || f.kind);
  const SORTS = {
    name: f => f.name.toLowerCase(), type: f => typeOf(f), at: atKey, size: sizeKB, folder: f => f.folder
  };
  const sortState = { key: 'at', dir: -1 };        // newest first
  // Renders the table into `box`; onPick(file, dbl) when a row is clicked / double-clicked.
  function table(box, files, onPick) {
    const k = SORTS[sortState.key];
    const rows = files.slice().sort((a, b) => { const x = k(a), y = k(b); return (x < y ? -1 : x > y ? 1 : 0) * sortState.dir; });
    const head = (key, label) => `<th data-sort="${key}">${label}${sortState.key === key ? (sortState.dir < 0 ? ' ▼' : ' ▲') : ''}</th>`;
    box.innerHTML = `<table class="flist"><tr>${head('name', 'Name')}${head('type', 'Type')}${head('at', 'Date modified')}${head('size', 'Size')}${head('folder', 'Folder')}</tr>
      ${rows.map(f => `<tr data-id="${f.id}"><td class="fn">${ICON[f.kind]}<span>${f.name}${f.unsaved ? ' <em>unsaved</em>' : ''}${f.modified && f.modified !== 'today' ? `<small>file dated ${f.modified}</small>` : ''}</span></td>
        <td>${typeOf(f)}</td><td class="nowrap">${when(f)}</td><td class="num">${sizeKB(f)} KB</td><td>${f.folder}</td></tr>`).join('')}</table>`;
    box.querySelectorAll('th[data-sort]').forEach(th => th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (sortState.key === key) sortState.dir *= -1; else { sortState.key = key; sortState.dir = key === 'at' || key === 'size' ? -1 : 1; }
      Sound.click();
      table(box, files, onPick);
    }));
    box.querySelectorAll('tr[data-id]').forEach(tr => {
      tr.addEventListener('click', () => { box.querySelectorAll('tr.sel').forEach(x => x.classList.remove('sel')); tr.classList.add('sel'); Sound.click(); onPick(byId(tr.dataset.id), false); });
      tr.addEventListener('dblclick', () => onPick(byId(tr.dataset.id), true));
    });
  }
  const visible = () => list.filter(f => f.folder !== 'Live' && f.folder !== 'SharePit');

  // Pick-a-file dialog. kinds = ['xlsx'] etc. Resolves to a file or null.
  function pick({ title = 'Open', kinds = ['xlsx', 'dash', 'png', 'list', 'deck'], verb = 'Open' } = {}) {
    let chosen = null;
    return OS.dialog({
      title, width: 640,
      buttons: [{ label: verb, value: 'ok', cls: 'primary' }, { label: 'Cancel', value: null }],
      build(body) {
        const files = visible().filter(f => kinds.includes(f.kind));
        if (!files.length) {
          body.innerHTML = `<div class="pick-empty">No files here.<br><small>${kinds.length === 1 && kinds[0] === 'xlsx'
            ? 'Download a spreadsheet from an email first.' : 'Download an attachment, save a sprintboard, or take a snip first.'}</small></div>`;
          return;
        }
        body.innerHTML = '<div class="pick-hint">Newest first. Click a column to sort.</div><div class="pick-list bevel-in"></div>';
        table(body.querySelector('.pick-list'), files, (f, dbl) => {
          chosen = f;
          if (dbl) body.closest('.modal').querySelector('.modal-btns .primary').click();
        });
      }
    }).then(v => (v === 'ok' ? chosen : null));
  }

  // Each sheet's cleaning sound (Josh, Nov 8): F, G, or one of the four picked from tests/clean-patterns-new.html
  // (1 hill, 2 chord walk, 3 office jingle, 4 low-high bounce; they replaced A) and 5 (Josh's sitcom-piano line). Picked the first time you fix
  // something in it, never the same as the sheet before. Kept on the file (and saved), so the same file always sounds
  // the same; an old save's 'A' plays as 1.
  let lastSound = null;
  function cleanSound(f) {
    if (f.sound === 'A') f.sound = '1';
    if (!f.sound) {
      const opts = ['F', 'G', '1', '2', '3', '4', '5', '6', '7'].filter(p => p !== lastSound);   // 6 = walking jazz line, 7 = boogie bassline
      f.sound = opts[Math.floor(Math.random() * opts.length)];
      lastSound = f.sound;
    }
    return f.sound;
  }

  function dump() { return { list, n, snips, lastSound }; }
  function load(d) { list.length = 0; d.list.forEach(f => list.push(f)); n = d.n; snips = d.snips; lastSound = d.lastSound || null; }
  return { FOLDERS, table, visible, when, dump, load, list, download, shared, cleanUp, save, saveDash, saveExport, fromQuery, saveSnip, byId, inFolder, dirtyCount, dirtyTotal, problems, revert, sourceOf, cloneCells, pick, openFile, cleanSound, ICON };
})();
