// SharePit (Josh, Nov 9): live shared files. Someone sends a LINK instead of a file; it opens here, in a
// browser-like window, and you see them working in the sheet (their cursor, with their name on it).
// First use, Day 3 (ticket sp3; a tool's first use is never a joke): the Boss types his numbers for Friday's review,
// slowly, and you click his red cells to fix them as he goes (the same red cells Grid taught on Day 1). Nothing to
// save or attach: it saves itself, and the task is done when his last row is in and nothing is red.
// You get to a live sheet from the link in the email (js/apps/inbox.js draws it for a `spec.sharepit` task).
// Folders (Josh, Dec 22): the desktop icon appears once you've opened that first link (Day.tools) and opens the home
// page, the company's shared drive. Each folder looks like its owner (mockups/sharepit-folder-looks.html, A). A sheet
// in a folder opens in Grid and saves back here (Files.shared).
// TODO(ROADMAP): Week 3, Victor wipes the shared drive ("was cleaning up").
const SharePitApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="2" width="28" height="28" rx="5" fill="#0E8C8C" stroke="#000" stroke-width="2"/>
    <ellipse cx="16" cy="22" rx="10" ry="4.5" fill="#052E2E" stroke="#000" stroke-width="1.5"/>
    <path d="M11 6h8l3 3v10H11z" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M13 11h6M13 14h6" stroke="#0E8C8C" stroke-width="1.5"/>
    <path d="M6.2 21.5a10 4.5 0 0 0 19.6 0" fill="none" stroke="#052E2E" stroke-width="3"/></svg>`;

  // A cell is its text, or [what he types, what it should be] for one of his mistakes.
  const SHEETS = {
    sp3: {
      name: 'Q3_review_numbers', who: 'boss',
      cols: [{ name: 'Region', width: 110 }, { name: 'Month', width: 90 }, { name: 'Q3 Revenue', width: 120, num: true }, { name: 'Deals', width: 80, num: true }],
      rows: [
        ['North', 'Jul', '16,200', '11'],
        ['North', 'Aug', ['15,9O0', '15,900'], '10'],
        ['North', 'Sep', '16,100', '10'],
        [['Sotuh', 'South'], 'Jul', '13,400', '9'],
        ['South', 'Aug', '12,950', ['', '9']],
        ['South', ['Setp', 'Sep'], '12,750', '9'],
        ['East', 'Jul', '17,800', '12'],
        [['Eest', 'East'], 'Aug', '17,450', '12'],
        ['East', 'Sep', ['n/a', '17,500'], '12'],
        ['West', 'Jul', '15,100', '10'],
        ['West', 'Aug', ['14,9OO', '14,900'], ['1O', '10']],
        ['West', 'Sep', '14,900', '10']
      ]
    }
  };

  // Progress lives in memory (a reload mid-task starts his typing over; a finished task shows the finished sheet).
  const st = {};
  function state(id) {
    if (st[id]) return st[id];
    const def = SHEETS[id], t = Work.get(id), done = !!(t && t.state === 'done');
    const cells = [];
    // Day 3's sheet opens half done (Josh, Nov 10: "working on this right now"): the first half of his rows are
    // already in, mistakes and all (red, waiting for you), and he is typing the rest.
    const start = done ? 0 : id === 'sp3' ? Math.floor(def.rows.length / 2) * def.cols.length : 0;
    def.rows.forEach(row => row.forEach(c => {
      const bad = Array.isArray(c), pre = !done && cells.length < start;
      cells.push({ want: bad ? c[0] : c, fix: bad ? c[1] : c, bad, shown: done ? (bad ? c[1] : c) : pre ? (bad ? c[0] : c) : '', typed: done || pre, dirty: pre && bad });
    }));
    return (st[id] = { id, def, cells, pos: done ? cells.length : start, ch: 0, wait: 12, opened: false, closed: done, fixes: 0 });
  }
  const badCount = s => s.cells.filter(c => c.dirty).length;
  const finished = s => s.pos >= s.cells.length;
  // For the sticky note and the Sprintly card (Notes.matched, BoardApp.steps).
  function status(id) {
    const s = st[id];
    if (!s) { const t = Work.get(id); return { opened: !!(t && t.state === 'done'), clean: false, done: !!(t && t.state === 'done') }; }
    return { opened: s.opened, clean: s.pos > 0 && badCount(s) === 0, done: s.closed };
  }
  const tell = id => { const t = Work.get(id); if (t) Game.emit('ticket', t); };   // the note and the card redraw

  // ---------- the folders ----------
  const S = 'stroke="#000" stroke-width="2" stroke-linejoin="round"';
  const base = c => `<path d="M0 6h26l7 8h43v46H0z" fill="${c}" ${S}/>`;
  const sheetOfPaper = (x, y, r) => `<path d="M${x} ${y}h22v28h-22z" fill="#fff" ${S} transform="rotate(${r} ${x + 11} ${y + 14})"/>`;
  const art = inner => `<svg viewBox="-6 -24 88 88" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const slip = (y, t) => `<rect x="8" y="${y}" width="60" height="9" fill="#fff" stroke="#000"/><text x="38" y="${y + 7.5}" text-anchor="middle" style="font:bold 8px Tahoma,sans-serif">${t}</text>`;
  const LOOK = {
    paper: art(sheetOfPaper(8, -16, -12) + sheetOfPaper(28, -20, 4) + sheetOfPaper(48, -15, 14) + base('#F2C230')),
    star: art(base('#FFD94A') + '<path d="M38 20l4.5 9.5 10.5 1.2-7.8 7.2 2.1 10.3-9.3-5.2-9.3 5.2 2.1-10.3-7.8-7.2 10.5-1.2z" fill="#fff" stroke="#000" stroke-width="1.5"/>'),
    web: art(base('#A99C78') + '<path d="M0 6L24 30M0 22q12 0 16-16M0 34q22-2 30-28" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M58 14v18" stroke="#000"/><circle cx="58" cy="36" r="4.5"/><path d="M52 32l-5-3M52 37h-6M64 32l5-3M64 37h6" stroke="#000" stroke-width="1.5"/>'),
    slips: art(base('#F2C230') + slip(20, 'NEW') + slip(32, 'NEWER') + slip(44, 'NEW (2)')),
    chain: art(base('#8FA0AE') + '<path d="M-4 24L80 52M-4 52L80 24" stroke="#444" stroke-width="7"/><path d="M-4 24L80 52M-4 52L80 24" stroke="#BBB" stroke-width="3" stroke-dasharray="6 4"/><path d="M31 34v-7a7 7 0 0 1 14 0v7" fill="none" stroke="#000" stroke-width="3"/><rect x="27" y="33" width="22" height="18" rx="2" fill="#F2C230" ' + S + '/><path d="M38 39v6" stroke="#000" stroke-width="3"/>'),
    gray: art(base('#8FA0AE')),                                // Dale's, chains off
    plain: art(base('#F2C230'))
  };
  // ---------- Dale's folder (Josh, Dec 22-24) ----------
  // Chained until you finish the forgotten inventory course and press its button (js/apps/training.js, unlockDale).
  // Two sheets wait there. Every day you clean at least one, Dale adds another for the next day. The first time he's
  // suspicious, then sees you helped; after TRUST cleaned sheets you can call him directly (js/password.js).
  // Game.stats: daleDay (the day you got in), daleClean_<def> (the day you cleaned it), daleTrust.
  const DALE = ['spD1', 'spD2', 'spD3', 'spD4', 'spD5', 'spD6'], TRUST = 4;
  const cleanedOn = def => Game.stats['daleClean_' + def] || 0;
  const daleOpen = () => !!Game.stats.daleDay;
  function daleFiles() {
    const days = new Set(DALE.map(cleanedOn).filter(d => d && d < Game.day));
    return DALE.slice(0, 2 + days.size);
  }
  const isNew = def => DALE.indexOf(def) > 1 && !Files.list.some(f => f.folder === 'SharePit' && f.defId === def);
  const daleNew = () => (daleOpen() ? daleFiles().filter(isNew).length : 0);
  function badge() { OS.badge('sharepit', daleNew()); }
  function unlockDale() {
    if (!daleOpen()) { Game.stats.daleDay = Game.day; Sound.chime(); }
    OS.showIcon('sharepit');
    OS.open('sharepit', 'IT_Inventory');
  }
  const daleSays = (mins, body) => OS.after(mins, () => { if (!Game.over) Comms.quack('dale', body); });
  Game.on('files', () => {
    if (!daleOpen()) return;
    badge();
    DALE.forEach(def => {
      if (cleanedOn(def)) return;
      const f = Files.list.find(x => x.folder === 'SharePit' && x.defId === def);
      if (!f || f.unsaved || f.savedDamage || Files.problems(f.saved, f.savedHeaders)) return;
      Game.stats['daleClean_' + def] = Game.day;
      const n = DALE.filter(cleanedOn).length;
      if (n === 1) {
        daleSays(6, [['why are you', 'in my drive?', '\u{1F928}']]);
        daleSays(14, [['wait'], ['you', 'cleaned it?', 40], ['huh', '\u{1F610}']]);
      } else if (n === TRUST) {
        Game.stats.daleTrust = 1;
        daleSays(6, [["you're ok", '\u{1F44D}'], ['call me', 'directly', 40], ['no hold music', '\u{1F92B}']]);
      } else daleSays(6, [['ty', '\u{1F64F}']]);
    });
  });

  // A path is '' (home) or 'Folder' or 'Folder/Sub'. dirs: [path, look, locked message]. files: { live: SHEETS id } or { def: Tickets.FILES id }, by.
  const TREE = {
    get ''() { return { dirs: [['Finance', 'paper'], ['Sales', 'star'], ['Team_OLD', 'web'], daleOpen() ? ['IT_Inventory', 'gray'] : ['IT_Inventory', 'chain', 'Locked. Owner: Dale (IT)'], ['Reports_NEW', 'slips']] }; },
    get IT_Inventory() { return { files: daleOpen() ? daleFiles().map(def => ({ def, by: 'dale' })) : [] }; },
    Finance: { files: [{ live: 'sp3', by: 'boss' }] },
    Sales: { files: [{ def: 'spSales', by: 'pat' }] },
    Team_OLD: { files: [{ def: 'spOld', by: 'pat' }] },
    Reports_NEW: { dirs: [['Reports_NEW/FINAL', 'plain']] },
    'Reports_NEW/FINAL': { files: [{ def: 'spFinal', by: 'pat' }] }
  };

  let rootEl = null, cur = null, timer = null;
  // Where you are: a folder path, or '#' + a live sheet's id. ◀ ▶ walk through where you've been.
  let at = '', back = [], fwd = [];
  const colLetter = c => String.fromCharCode(65 + c);
  function build(root, arg) {
    rootEl = root; back = []; fwd = [];
    Game.on('files', () => { if (rootEl === root && at[0] !== '#') draw(); }, root);     // you saved one of its sheets
    at = arg && SHEETS[arg] ? '#' + arg : arg && arg in TREE ? arg : '';
    draw();
  }
  function go(to) { if (to === at) return; back.push(at); fwd = []; at = to; draw(); }
  function draw() { if (at[0] === '#') show(at.slice(1)); else folder(); }
  const bar = (addr, extra = '') => `<div class="sp-bar"><button class="bevel-btn sp-nav" data-nav="back" title="Back" ${back.length ? '' : 'disabled'}>◀</button><button class="bevel-btn sp-nav" data-nav="fwd" title="Forward" ${fwd.length ? '' : 'disabled'}>▶</button><button class="bevel-btn sp-nav" data-nav="home">Home</button>
        <div class="sp-addr bevel-in">sharepit://synergex/${addr}</div>${extra}</div>`;
  function wireBar() {
    rootEl.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', () => {
      Sound.unlock(); Sound.click();
      if (b.dataset.nav === 'home') return go('');
      const [from, to] = b.dataset.nav === 'back' ? [back, fwd] : [fwd, back];
      if (!from.length) return;
      to.push(at); at = from.pop(); draw();
    }));
  }
  function folder() {
    cur = null;
    const here = TREE[at], dirs = here.dirs || [], files = here.files || [];
    const items = n => `${n} item${n === 1 ? '' : 's'}`;
    const size = p => ((TREE[p] || {}).dirs || []).length + ((TREE[p] || {}).files || []).length;
    const row = (f, i) => {
      const mine = f.def && Files.list.find(x => x.folder === 'SharePit' && x.defId === f.def), saved = mine && mine.modified === 'today';
      const s = f.live && st[f.live], live = !!(s && s.opened && !s.closed);
      return `<tr data-file="${i}"><td class="fn">${Files.ICON.xlsx}<span>${f.live ? SHEETS[f.live].name : Tickets.FILES[f.def].name}${mine && mine.unsaved ? ' <em>unsaved</em>' : ''}</span>${live ? '<span class="sp-live">● LIVE</span>' : ''}${f.by === 'dale' && isNew(f.def) ? '<span class="sf-new">NEW</span>' : ''}</td>
        <td class="nowrap">${f.live ? '2019-10-02' : saved ? Files.when(mine) : Tickets.FILES[f.def].modified}</td><td>${saved ? 'You' : Comms.person(f.by).name}</td></tr>`;
    };
    rootEl.innerHTML = `<div class="shp">${bar(at)}
      ${dirs.length ? `<div class="sf-grid bevel-in">${dirs.map(([p, look, locked], i) => `<div class="sf-folder" data-dir="${i}">${LOOK[look]}<b>${p.split('/').pop()}</b>${p === 'IT_Inventory' && daleNew() ? '<span class="sf-new">NEW</span>' : ''}<small>${locked ? 'locked' : items(size(p))}</small></div>`).join('')}</div>`
        : `<div class="sp-scroll bevel-in"><table class="flist"><tr><th>Name</th><th>Date modified</th><th>Modified by</th></tr>${files.map(row).join('')}</table></div>`}
      <div class="sp-foot"><span class="sp-msg">${items(dirs.length + files.length)}</span></div></div>`;
    wireBar();
    rootEl.querySelectorAll('[data-dir]').forEach(el => el.addEventListener('click', () => {
      const [p, , locked] = dirs[+el.dataset.dir];
      Sound.unlock();
      if (locked) { Sound.error(); rootEl.querySelector('.sp-msg').textContent = '\u{1F512} ' + locked; return; }
      Sound.click(); go(p);
    }));
    rootEl.querySelectorAll('[data-file]').forEach(el => el.addEventListener('click', () => {
      const f = files[+el.dataset.file];
      Sound.unlock(); Sound.click();
      if (f.live) go('#' + f.live); else Files.openFile(Files.shared(f.def));
    }));
  }
  function show(id) {
    cur = id;
    const s = state(id), def = s.def, p = Comms.person(def.who), n = def.cols.length;
    if (!s.opened) { s.opened = true; Game.stat('sharepitOpened'); OS.showIcon('sharepit'); if (Game.stats.sharepitOpened === 1) OS.toast('<div><b>SharePit</b><br>Now on your desktop.</div>', { timeout: 6000 }); tell(id); }
    if (!timer) timer = setInterval(tick, 110);        // he starts when you first open the link, and never waits for you
    rootEl.innerHTML = `<div class="shp">
      ${bar(def.name, `<span class="sp-live">● LIVE</span>
        <span class="sp-who"><i class="sp-dot sp-them" title="${p.name}"></i><i class="sp-dot sp-you" title="You"></i></span>`)}
      <div class="sp-scroll bevel-in"><table class="sheet sp-sheet">
        <colgroup><col style="width:40px">${def.cols.map(c => `<col style="width:${c.width}px">`).join('')}</colgroup>
        <tr><th class="rowh corner"></th>${def.cols.map((_, c) => `<th class="colh">${colLetter(c)}</th>`).join('')}</tr>
        <tr><th class="rowh">1</th>${def.cols.map(c => `<td class="fieldname">${c.name}</td>`).join('')}</tr>
        ${def.rows.map((_, r) => `<tr><th class="rowh">${r + 2}</th>${def.cols.map((c, i) => `<td class="${c.num ? 'num' : ''}" data-i="${r * n + i}"></td>`).join('')}</tr>`).join('')}
      </table></div>
      <div class="sp-foot"><span class="sp-msg"></span><span class="sp-left"></span></div></div>`;
    wireBar();
    rootEl.querySelector('.sp-sheet').addEventListener('click', e => {
      const td = e.target.closest('td[data-i]'); if (!td) return;
      const c = s.cells[+td.dataset.i];
      if (!c || !c.dirty) return;
      Sound.unlock();
      c.dirty = false; c.shown = c.fix;
      Sound.cleanFix('F', s.fixes++);
      Game.stat('cellsCleaned'); Game.stat('liveFixes');
      paint(s, +td.dataset.i);
      td.classList.remove('flash'); void td.offsetWidth; td.classList.add('flash');
      foot(s);
      if (badCount(s) === 0) tell(s.id);
      check(s);
    });
    if (s.closed) rootEl.querySelector('.sp-sheet').classList.add('allclean');
    s.cells.forEach((_, i) => paint(s, i));
    foot(s);
  }
  const showing = s => !!(rootEl && rootEl.isConnected && cur === s.id);
  function paint(s, i) {
    const td = showing(s) && rootEl.querySelector(`td[data-i="${i}"]`); if (!td) return;
    const c = s.cells[i], here = i === s.pos && !finished(s);
    td.textContent = c.shown;
    td.classList.toggle('dirty', c.dirty);
    td.classList.toggle('sp-cur', here);
    if (here) { td.insertAdjacentHTML('beforeend', '<span class="caret"></span>'); td.dataset.who = Comms.person(s.def.who).name; }
  }
  function foot(s) {
    if (!showing(s)) return;
    const n = badCount(s), who = Comms.person(s.def.who).name, cols = s.def.cols.length;
    const where = finished(s) ? '' : colLetter(s.pos % cols) + (Math.floor(s.pos / cols) + 2);
    rootEl.querySelector('.sp-msg').textContent = s.closed ? '✔ All changes saved. Nothing to send: it saves itself.'
      : finished(s) ? `${who} is done typing. Fix the red cells.` : `${who} is typing in ${where}…`;
    const left = rootEl.querySelector('.sp-left');
    left.textContent = s.closed ? 'saved' : n ? `${n} to fix` : 'nothing to fix';
    left.classList.toggle('bad', n > 0 && !s.closed);
    rootEl.querySelector('.sp-live').classList.toggle('off', s.closed);
    rootEl.querySelector('.sp-them').classList.toggle('gone', s.closed);
  }
  // He types one character at a time, then moves on. He keeps going whether or not you're watching (Josh, Nov 9: "you
  // should always be able to juggle tasks"): minimize or close SharePit, do something else, come back to his red cells.
  function tick() {
    if (Game.over) return;
    const live = Object.values(st).filter(s => s.opened && !s.closed && !finished(s));
    if (!live.length) { clearInterval(timer); timer = null; return; }
    live.forEach(type);
  }
  function type(s) {
    if (s.wait > 0) { s.wait--; return; }
    const c = s.cells[s.pos];
    if (s.ch < c.want.length) {
      c.shown = c.want.slice(0, ++s.ch);
      paint(s, s.pos);
      s.wait = c.bad && s.ch === c.want.length ? 2 : 0;
      return;
    }
    // The cell is in: his mistake turns red now. On to the next one.
    c.typed = true;
    if (c.bad) { c.dirty = true; if (badCount(s) === 1) tell(s.id); }
    const was = s.pos;
    s.pos++; s.ch = 0; s.wait = (s.pos % s.def.cols.length === 0 ? 9 : 4) + (c.bad && c.want === '' ? 5 : 0);
    paint(s, was); if (!finished(s)) paint(s, s.pos);
    foot(s);
    check(s);
    // Done typing with red cells left and you're somewhere else: he says so, once.
    if (finished(s) && badCount(s) && !(showing(s) && OS.isVisible('sharepit'))) {
      const t = Work.get(s.id);
      if (t && t.state === 'open') Comms.quack(t.owner, [['done typing', '\u{1F44D}'], [`${badCount(s)} red cells`, 'left', 40], ['same link', '\u{1F64F}']]);
    }
  }
  // His last row is in and nothing is red: saved, done. No file, no reply needed.
  function check(s) {
    if (s.closed || !finished(s) || badCount(s)) return;
    s.closed = true;
    foot(s);
    setTimeout(() => Sound.cleanDone('F'), 260);
    if (showing(s)) rootEl.querySelector('.sp-sheet').classList.add('allclean');
    const t = Work.get(s.id);
    if (!t || t.state !== 'open') return;
    Work.forceDone(s.id);
    Game.stat('liveSheets');
    Game.adjust('impact', 8, 'fixed it live');
    OS.after(2, () => { if (!Game.over) Comms.email({ from: t.owner, subj: 'RE: ' + t.subj, body: [['perfect', '\u{1F64F}'], [60, 'it saved', 'itself', 40], ['see you', 'Friday', 40]], closing: true }); });
  }

  // The link in the email (Inbox draws this for a task with spec.sharepit). It glows until you've opened it once.
  function linkHtml(t) {
    const def = SHEETS[t.id]; if (!def) return '';
    const fresh = t.state === 'open' && !status(t.id).opened;
    return `<div class="attach-box sp-linkbox"><div class="attach-head">${ICON} <b>Shared with you</b><span>click to open</span></div>
      <div class="attach-row"><div class="attach bevel-out sp-link${fresh ? ' sp-glow' : ''}" data-sharepit="${t.id}" title="Click to open in SharePit">
        ${ICON}<span><b class="sp-url">${def.name}</b><small>SharePit link • live • nothing to download</small></span></div></div></div>`;
  }
  function wire(el, redraw) {
    el.querySelectorAll('[data-sharepit]').forEach(a => a.addEventListener('click', () => {
      Sound.unlock(); Sound.click();
      OS.open('sharepit', a.dataset.sharepit);
      if (redraw) redraw();
    }));
  }

  return { id: 'sharepit', title: 'SharePit', iconSvg: ICON, width: 560, height: 540, x: 330, y: 80, noIcon: true, iconAt: { x: 1190, y: 510 },   // above Elevator FM: open windows covered it in a second left column (Dec 22 test)
    build, onArg: id => { if (SHEETS[id] && rootEl && rootEl.isConnected) go('#' + id); else if (id in TREE && rootEl && rootEl.isConnected) { if (id === at) draw(); else go(id); } },
    unlockDale, badge, status, linkHtml, wire, SHEETS };
})();
