// People, files (spreadsheets, pictures, lists), and the day's tickets.
// Body format everywhere: array of lines; each line is an array of
//   number = squiggle "word" that wide (gibberish), string = readable keyword.
// Cell format: plain string = clean. { v, fix } = dirty cell showing v, becomes fix when clicked.
const Tickets = (() => {
  // k = a problem that needs more than a click (Grid's fix wheel, Day 2+): 'merge' | 'map' | 'outlier' | 'period'.
  // Blank cells in an `advanced` file are 'missing' (double-click and type).
  const D = (v, fix, k) => (k ? { v, fix, k } : { v, fix });

  // prefers: 'email' | 'quack' | 'both' | 'portal' (IT only talks through the Helpdesk)
  const PEOPLE = {
    boss:   { id: 'boss',   name: 'Boss',   title: 'Your Boss',          color: '#B03A2E', skin: '#F1C27D', hair: '#3B2A1A', prefers: 'email', voice: 'boss', tie: true },
    pat:    { id: 'pat',    name: 'Pat',    title: 'Sales',              color: '#2E86DE', skin: '#8D5524', hair: '#111',    prefers: 'quack', voice: 'pat' },
    dana:   { id: 'dana',   name: 'Dana',   title: 'Director, Marketing', color: '#8E44AD', skin: '#FFDBAC', hair: '#C0392B', prefers: 'both',  voice: 'dana' },
    lee:    { id: 'lee',    name: 'Lee',    title: 'Analyst',            color: '#16A085', skin: '#C68642', hair: '#2C3E50', prefers: 'email', voice: 'lee' },
    morgan: { id: 'morgan', name: 'Morgan', title: 'Manager',            color: '#D35400', skin: '#E0AC69', hair: '#4A2C17', prefers: 'email', voice: 'hr' },
    victor: { id: 'victor', name: 'Victor', title: 'VP',                 color: '#1C2833', skin: '#F5CBA7', hair: '#BBB',    prefers: 'email', voice: 'boss', tie: true },
    sam:    { id: 'sam',    name: 'Sam',    title: 'Sales Lead',         color: '#27AE60', skin: '#A0522D', hair: '#000',    prefers: 'quack', voice: 'pat' },
    dale:   { id: 'dale',   name: 'Dale',   title: 'IT Support',         color: '#566573', skin: '#D1A27A', hair: '#222',    prefers: 'portal', voice: 'dale' },
    hr:     { id: 'hr',     name: 'HR',     title: 'People Team',        color: '#E67E22', skin: '#E0AC69', hair: '#7F4F24', prefers: 'email', voice: 'hr' },
    it:     { id: 'it',     name: 'IT',     title: 'Do Not Reply',       color: '#566573', skin: '#D1A27A', hair: '#222',    prefers: 'portal', voice: 'dale' },
    kevin:  { id: 'kevin',  name: 'Kevin',  title: 'MegaSynergy Holdings', color: '#7F8C8D', skin: '#F1C27D', hair: '#A0522D', prefers: 'quack', voice: 'lee' },   // Josh, Nov 9: now the MegaSynergy exec (Day 5's review, WEEK1-PLAN.md; not in the game until that's built). The old Kevin who only said "hi" is gone (the Boss does it: bossHi in js/day.js); the entry stays so old saves with his chat still load.
    fac:    { id: 'fac',   name: 'Facilities', title: 'Facilities',     color: '#7D6608', skin: '#C68642', hair: '#555',    prefers: 'email', voice: 'lee' }
  };
  Object.assign(Game.people, PEOPLE);

  // Spreadsheet columns. Insight also offers a derived "Year" field (index 5, from Date).
  const COLUMNS = [
    { name: 'Client',  width: 150, num: false },
    { name: 'Region',  width: 120, num: false },
    { name: 'Revenue', width: 130, num: true  },
    { name: 'Date',    width: 190, num: false },
    { name: 'Status',  width: 120, num: false }
  ];
  const FIELDS = COLUMNS.map(c => c.name).concat(['Year']);

  // The Boss's "we are essential 💪" numbers for Friday's Q3 review: Q3 2019, July to September (Nov 11 review: they
  // were March, Q1). The game's "now" is the week after Q3 closed; no date in a Week 1 sheet is later than that.
  const ROWS_1 = [
    ['Acme Co',       'North',        '12400',          '2019-07-08',      'Open'],
    ['Birch Ltd',     D('N/A', 'South'), '8350',        D('7/8/19', '2019-07-08'), 'Closed'],
    [D('', 'Cobalt Inc'), 'East',     D('n/a', '0'),    '2019-07-22',      D('N/A', 'Open')],
    ['Delta LLC',     D('n/a', 'West'), '15020',        D('July 29th, 2019', '2019-07-29'), 'Open'],
    ['Ember Co',      'North',        D('', '9900'),    '2019-08-05',      'Closed'],
    [D('N/A', 'Fjord Ltd'), D('', 'South'), '4075',     D('12.8.19', '2019-08-12'), D('n/a', 'Closed')],
    ['Gamma Inc',     'East',         D('1,2OO', '1200'), '2019-08-19',    'Open'],
    ['Helix LLC',     D('n/a', 'West'), '22810',        D('Aug 26 \'19', '2019-08-26'), D('', 'Open')],
    [D('', 'Iris Co'), 'North',       D('N/A', '0'),    '2019-09-03',      'Closed'],
    ['Juno Ltd',      'South',        '6640',           D('  ', '2019-09-09'), D('N/A', 'Closed')],
    ['Kilo Corp',     D('N/a', 'East'), D('', '3100'),  D('last tuesday', '2019-09-17'), 'Open'],
    ['Lumen Inc',     'West',         '19990',          '2019-09-23',      D('n/a', 'Open')]
  ];

  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // TODO(ROADMAP): seed the embezzlement plot with a "Totally Legit Consulting LLC" client in one file.
  const NAMES = ['Acme Co', 'Birch Ltd', 'Cobalt Inc', 'Delta LLC', 'Ember Co', 'Fjord Ltd', 'Gamma Inc', 'Helix LLC',
    'Iris Co', 'Juno Ltd', 'Kilo Corp', 'Lumen Inc', 'Mono Co', 'Nova Ltd', 'Orbit Inc', 'Pike LLC'];
  const REGIONS = ['North', 'South', 'East', 'West'];
  // years: list of years to spread dates over (default 2019 only)
  // Past the 16 names, sheets keep going (Josh, Nov 11: different-sized sheets): "Acme Group", "Birch Partners"...
  const SUFFIX = ['Group', 'Partners', 'Labs', 'Works', 'Holdings', 'Systems'];
  const MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const nameAt = i => (i < NAMES.length ? NAMES[i] : `${NAMES[i % NAMES.length].split(' ')[0]} ${SUFFIX[(Math.floor(i / NAMES.length) - 1) % SUFFIX.length]}`);
  // month0: the first month (3 = March, as before; 7 = July, Q3: the quarter Friday's review is about; 4 = April, Q2).
  function generate(seed, n, rate, years = [2019], month0 = 3) {
    const r = rng(seed);
    const pick = a => a[Math.floor(r() * a.length)];
    const rows = [];
    for (let i = 0; i < n; i++) {
      // the 4th on, one row a day; past the 28th it rolls into the next month (wraps after December)
      const mi = Math.floor((i + 3) / 28), mon = ((month0 - 1 + mi) % 12) + 1;
      const day = ((i + 3) % 28) + 1, dd = String(day).padStart(2, '0'), mm = String(mon).padStart(2, '0');
      const yr = years[i % years.length];
      const rev = String(1000 + Math.floor(r() * 20000));
      const clean = [nameAt(i), pick(REGIONS), rev, `${yr}-${mm}-${dd}`, r() < 0.5 ? 'Open' : 'Closed'];
      const junk = [
        () => '',
        () => pick(['N/A', 'n/a', 'N/a', '']),
        () => (rev.includes('0') ? rev.replace('0', 'O') : pick(['N/A', 'n/a', ''])),
        () => pick([`${mon}/${day}/${String(yr).slice(2)}`, `${MONTHS[mon]} ${day}th, ${yr}`, 'last tuesday', '  ']),
        () => pick(['N/A', 'n/a', ''])
      ];
      rows.push(clean.map((val, c) => (r() < rate ? D(junk[c](), val) : val)));
    }
    for (let c = 0; c < 5; c++) {
      let have = rows.filter(row => typeof row[c] === 'object').length;
      for (let i = 2 + c; have < 3 && i < n; i += 4) {
        if (typeof rows[i][c] !== 'object') { rows[i][c] = D(['', 'N/A', 'n/a', 'last tuesday', 'N/A'][c], rows[i][c]); have++; }
      }
    }
    return rows;
  }

  // Ready-to-chart data: the same sheet with every problem already fixed. Josh, Nov 11: only ONE sheet in the game
  // comes like this, Dana's Day 1 campaign chart (f3, `clean: true`); every other sheet has fixes (Files.fixPlan).
  const ready = rows => rows.map(row => (Array.isArray(row) ? row.map(c => (typeof c === 'object' ? c.fix : c)) : row));

  // Colored fix-wheel problems on an ordinary sales sheet (Josh, Nov 8: every cleaning sheet from Day 2 on, HANDOFF 0b).
  // n = how many (2 in Week 1, 3 in Week 2, 4 from Week 3), each a different kind: an outlier year, a team name in
  // Region (Category), a "Client - Region" cell to Split, a near-duplicate row to Merge. Returns a new rows array.
  const TEAMS = { North: ['Boston office', 'NE Sales'], South: ['Dallas office', 'Texas team'], East: ['NYC office', 'East Coast'], West: ['LA office', 'Cali team'] };
  // Nov 11 (Josh: "once we have a tool, it should be used"): `pool` = the kinds taught so far (Files.fixPlan), which
  // adds three more: 'missing' (a blank Region to type in, worked out from the client's other row), 'dup' (a copy of a row to delete), 'test' (a junk row).
  function colorize(src, seed, n, pool = ['outlier', 'map', 'split', 'merge']) {
    const r = rng(seed);
    const rows = src.map(row => (Array.isArray(row) ? row.slice() : row));
    const plain = (i, c) => Array.isArray(rows[i]) && typeof rows[i][c] === 'string';
    const used = new Set();
    const pickRow = ok => {
      // Never the "Totally Legit Consulting" row: it's the one perfectly clean row on purpose (Victor's vendor pie).
      const cand = rows.map((row, i) => i).filter(i => i > 0 && !used.has(i) && Array.isArray(rows[i]) && !/Totally Legit/.test(rows[i][0]) && ok(i));
      if (!cand.length) return -1;
      const i = cand[Math.floor(r() * cand.length)];
      used.add(i);
      return i;
    };
    const kinds = pool.slice().sort(() => r() - 0.5).slice(0, Math.max(0, Math.min(pool.length, n)));
    let dup = null;
    const inserts = [];
    const fixed = i => rows[i].map(c => (typeof c === 'object' ? c.fix : c));
    kinds.forEach(k => {
      if (k === 'missing') {
        // Josh, Nov 12: never made up. The client has a second deal on another row with its Region filled in, so the
        // blank Region can be worked out from it (Files.sourceOf, Grid's typeInto).
        const i = pickRow(i => plain(i, 0) && plain(i, 1)), j = pickRow(j => plain(j, 0) && plain(j, 1));
        if (i >= 0 && j >= 0) { rows[j][0] = rows[i][0]; rows[j][1] = rows[i][1]; rows[i][1] = D('', rows[i][1], 'missing'); }
      } else if (k === 'dup') {
        const i = pickRow(() => true);
        if (i >= 0) inserts.push({ at: i + 1, row: { flag: 'dup', cells: fixed(i) } });
      } else if (k === 'test') {
        inserts.push({ at: 1 + Math.floor(r() * (rows.length - 1)), row: { flag: 'test', cells: ['test row (delete me)', 'test', '0', 'test', 'test'] } });
      } else if (k === 'outlier') {
        const i = pickRow(i => plain(i, 3) && /^20\d\d-/.test(rows[i][3]));
        if (i >= 0) rows[i][3] = D('19' + rows[i][3].slice(2), rows[i][3], 'outlier');
      } else if (k === 'map') {
        const i = pickRow(i => plain(i, 1) && TEAMS[rows[i][1]]);
        if (i >= 0) { const t = TEAMS[rows[i][1]]; rows[i][1] = D(t[Math.floor(r() * t.length)], rows[i][1], 'map'); }
      } else if (k === 'split') {
        const i = pickRow(i => plain(i, 0) && plain(i, 1) && TEAMS[rows[i][1]]);
        if (i >= 0) { const nm = rows[i][0], rg = rows[i][1]; rows[i][0] = D(`${nm} - ${rg}`, nm, 'split'); rows[i][1] = D('', rg, 'splitto'); }
      } else if (k === 'merge') {
        // The real row is missing its Status; a near-duplicate ("ACME CO") has it but no Date. Merge = one complete row.
        const i = pickRow(i => plain(i, 0) && plain(i, 4));
        if (i >= 0) {
          const val = c => (typeof rows[i][c] === 'object' ? rows[i][c].fix : rows[i][c]);
          const nm = rows[i][0], st = rows[i][4];
          dup = { at: Math.min(rows.length, i + 2 + Math.floor(r() * 3)), row: [D(r() < 0.5 ? nm.toUpperCase() : nm + '.', nm, 'merge'), val(1), val(2), '', st] };
          rows[i][4] = D('', st, 'mergegap');
        }
      }
    });
    if (dup) inserts.push(dup);
    inserts.sort((a, b) => b.at - a.at).forEach(x => rows.splice(Math.min(x.at, rows.length), 0, x.row));   // bottom first, so positions hold
    return rows;
  }
  // Longer sheets later in the game (Josh, Nov 11: different sizes): adds rows, seeded, up to `target`.
  // The added rows carry on from the sheet's own last month (Nov 11: a Q3 sheet stays Q3).
  function grow(rows, seed, target) {
    if (rows.length >= target) return rows;
    const last = rows.map(row => (Array.isArray(row) ? row[3] : null)).map(c => (c && typeof c === 'object' ? c.fix : c)).filter(v => /^\d{4}-\d\d-/.test(v || '')).pop();
    const m0 = last ? +last.slice(5, 7) : 3;
    return rows.concat(generate(seed, target, 0.25, [last ? +last.slice(0, 4) : 2019], m0).slice(rows.length));
  }

  // "One filter real quick": 40 filter changes. The first removes East, the last adds it back.
  function filterList() {
    const r = rng(99);
    const vals = [['Region', 'North'], ['Region', 'South'], ['Region', 'East'], ['Region', 'West'], ['Status', 'Open'], ['Status', 'Closed']];
    const ops = [{ f: 'Region', v: 'East', op: 'remove' }];
    for (let i = 0; i < 33; i++) { const [f, v] = vals[Math.floor(r() * vals.length)]; ops.push({ f, v, op: r() < 0.5 ? 'remove' : 'add' }); }
    ops.push({ f: 'Region', v: 'North', op: 'add' }, { f: 'Region', v: 'South', op: 'add' }, { f: 'Status', v: 'Open', op: 'add' },
      { f: 'Region', v: 'West', op: 'remove' }, { f: 'Status', v: 'Closed', op: 'remove' }, { f: 'Region', v: 'East', op: 'add' });
    return ops.map((o, i) => ({ ...o, note: [20 + Math.floor(r() * 60), 20 + Math.floor(r() * 50)], n: i + 1 }));
  }
  const FILTER_OPS = filterList();
  const FILTER_NET = (() => {
    const out = new Set();
    FILTER_OPS.forEach(o => { const k = `${o.f}:${o.v}`; o.op === 'remove' ? out.add(k) : out.delete(k); });
    return [...out].sort();
  })();

  // A picture of a spreadsheet (people email these instead of files).
  const snipTable = (title, rows, total) => `<div class="snipsheet"><div class="ss-cap">${title}</div><table>
    <tr><th></th><th>A</th><th>B</th></tr>${rows.map((r, i) => `<tr><th>${i + 1}</th><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}
    <tr class="tot"><th></th><td>TOTAL</td><td>${total}</td></tr></table></div>`;

  // A screenshot of your dashboard, pasted into a deck, with "filters" drawn on in red marker. They don't click.
  const filterShot = () => `<div class="fshot"><div class="fs-cap">Q3 Board Deck - slide 14</div>
    <div class="fs-chart"><div class="fs-title">Revenue by Region</div>
      <div class="fs-bars">${[[62, 'North'], [48, 'South'], [80, 'East'], [55, 'West']].map(([v, l]) => `<div><i style="height:${v}%"></i><span>${l}</span></div>`).join('')}</div></div>
    <div class="fs-marker fs-f1">&#9744; North<br>&#9744; South<br>&#9744; East &nbsp;&#9745; West</div>
    <div class="fs-marker fs-f2">FILTER &rarr;</div>
    <div class="fs-marker fs-f3">click here??</div></div>`;

  // Dana's slide with your chart on it: squished to fit next to a giant lightbulb.
  const slideShot = () => `<div class="slshot"><div class="fs-cap">Synergy_2.0_deck_v4.ppt - slide 7</div>
    <div class="sl-slide"><div class="sl-title">SYNERGY 2.0 ✨</div><div class="sl-bulb">\u{1F4A1}</div>
      <div class="sl-pie"></div><div class="sl-cap">(your chart)</div></div></div>`;

  // The Boss's "improved" summary slide: your one straight line, plus every line he could think of.
  const spaghettiShot = (cap = 'staff_update_FINAL (2).slides - slide 3 (edited by Boss)') => {
    const r = rng(303), A = [110, 235], B = [450, 120];
    let paths = '';
    for (let i = 0; i < 26; i++) {
      const p = () => `${Math.round(30 + r() * 500)} ${Math.round(60 + r() * 230)}`;
      paths += `<path d="M${A[0]} ${A[1]} C${p()} ${p()} ${i % 3 ? B[0] + ' ' + B[1] : p()}" stroke="${['#000', '#C0392B', '#1F5FBF', '#2E8B38', '#E67E22', '#8E44AD'][i % 6]}" stroke-width="${2 + (i % 3)}" fill="none"${i % 4 === 0 ? ' marker-end="url(#sp-arr)"' : ''}/>`;
    }
    return `<div class="slshot"><div class="fs-cap">${cap}</div>
      <svg viewBox="0 0 560 315" style="width:100%;background:#fff"><defs><marker id="sp-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#000"/></marker></defs>
      <rect width="560" height="46" fill="#1F4E99"/><text x="16" y="31" font-size="22" font-weight="bold" fill="#fff">Summary</text>
      ${paths}<line x1="110" y1="235" x2="450" y2="120" stroke="#000" stroke-width="5"/>
      <circle cx="110" cy="235" r="13" fill="#1F4E99" stroke="#000" stroke-width="2"/><circle cx="450" cy="120" r="13" fill="#1F4E99" stroke="#000" stroke-width="2"/>
      <text x="300" y="300" font-size="15" fill="#C0392B" font-weight="bold">MUCH CLEARER ✅</text></svg></div>`;
  };

  // Day 3's deck (Josh, Nov 8): the Boss already made slides 1 and 2; only the connect-the-dots slide is left.
  // His two pictures (a slide's `locked` pic: shown, can't be moved or replaced).
  const bossSheetPic = () => `<svg viewBox="0 0 640 320" xmlns="http://www.w3.org/2000/svg"><rect width="640" height="320" fill="#fff"/>
    ${['Name', 'Dept', 'Start Date', 'Badge #'].map((c, i) => `<rect x="${20 + i * 150}" y="16" width="150" height="34" fill="#E6E6E6" stroke="#999"/><text x="${30 + i * 150}" y="39" font-size="17" font-weight="bold" font-family="Arial">${c}</text>`).join('')}
    ${[['Ana Ruiz', 'Sales', '2018-02-05', '1042'], ['Ben Cho', 'Finance', '2019-07-15', '1043'], ['Cara Diaz', 'Marketing', '2019-02-04', '1044'], ['Dev Patel', 'IT', '2017-11-20', '1045'], ['Eli Moss', 'Sales', '2018-05-07', '1046'], ['Fay Lin', 'HR', '2019-08-05', '1047'], ['Gus Webb', 'Finance', '2016-03-14', '1048']]
      .map((r, j) => r.map((c, i) => `<rect x="${20 + i * 150}" y="${50 + j * 36}" width="150" height="36" fill="#fff" stroke="#bbb"/><text x="${30 + i * 150}" y="${74 + j * 36}" font-size="16" font-family="Arial">${c}</text>`).join('')).join('')}</svg>`;
  const bossChartPic = () => `<svg viewBox="0 0 440 330" xmlns="http://www.w3.org/2000/svg"><rect width="440" height="330" fill="#fff"/>
    <text x="220" y="34" font-size="22" font-weight="bold" text-anchor="middle" font-family="Arial">Headcount by Dept</text>
    ${[['Sales', 3], ['Finance', 2], ['Marketing', 2], ['IT', 2], ['HR', 1]].map(([l, v], i) => `<rect x="${40 + i * 78}" y="${290 - v * 70}" width="56" height="${v * 70}" fill="#1F5FBF"/><text x="${68 + i * 78}" y="312" font-size="14" text-anchor="middle" font-family="Arial">${l}</text>`).join('')}
    <line x1="30" y1="290" x2="420" y2="290" stroke="#333" stroke-width="2"/></svg>`;
  // Day 3, the printer (Josh, Nov 8; the Friday acquisition is hinted all week): a page nobody was meant to see.
  // Readable labels only; the rest is squiggles.
  const integrationShot = () => `<div class="slshot"><div class="fs-cap">Integration_Plan_DRAFT.png (printer, floor 3)</div>
    <svg viewBox="0 0 400 300" style="width:100%;background:#fdfdf8"><rect x="1" y="1" width="398" height="298" fill="none" stroke="#bbb"/>
      <text x="20" y="34" font-size="20" font-weight="bold" fill="#222" font-family="Arial">Integration Plan (DRAFT)</text>
      <text x="20" y="54" font-size="11" fill="#C0392B" font-weight="bold" font-family="Arial">CONFIDENTIAL - DO NOT PRINT</text>
      ${[['Phase 1:', 'Friday'], ['Phase 2:', 'synergies'], ['Phase 3:', '???'], ['Headcount:', 'TBD'], ['Logo:', 'stays (for now)']].map(([a, b], i) => `<text x="20" y="${90 + i * 36}" font-size="13" font-weight="bold" font-family="Arial">${a}</text><text x="104" y="${90 + i * 36}" font-size="13" font-family="Arial">${b}</text>
        <rect x="210" y="${80 + i * 36}" width="${60 + (i * 37) % 90}" height="7" rx="3" fill="#bbb"/><rect x="210" y="${92 + i * 36}" width="${40 + (i * 53) % 110}" height="7" rx="3" fill="#ccc"/>`).join('')}
      <text x="380" y="288" font-size="9" fill="#999" text-anchor="end" font-family="Arial">page 1 of 38</text></svg></div>`;

  // kind: 'xlsx' (default), 'list' (a text list), 'png' (a picture). Pictures carry html to display.
  // ---- Clean-only files: different columns, different kinds of mess ----
  const STAFF_COLS = [
    { name: 'Name', width: 140 }, { name: 'Dept', width: 110 }, { name: 'Start Date', width: 150 },
    { name: 'Email', width: 210 }, { name: 'Badge #', width: 90, num: true }
  ];
  const STAFF = [
    ['Ana Ruiz',      'Sales',     '2018-02-05',             'ana.ruiz@synergex.co',    '1042'],
    ['Ben Cho',       D('n/a', 'Finance'), '2019-07-15',     D('ben.cho.synergex.co', 'ben.cho@synergex.co'), '1043'],
    ['Cara Diaz',     'Marketing', D('Feb 4th', '2019-02-04'), 'cara.diaz@synergex.co',  D('', '1044')],
    { flag: 'dup', cells: ['Cara Diaz', 'Marketing', '2019-02-04', 'cara.diaz@synergex.co', '1044'] },
    ['Dev Patel',     'IT',        '2017-11-20',             D('N/A', 'dev.patel@synergex.co'), '1045'],
    [D('', 'Eli Moss'), 'Sales',   '2018-05-07',             'eli.moss@synergex.co',    '1046'],
    ['Fay Lin',       D('N/A', 'HR'), D('last monday', '2019-08-05'), 'fay.lin@synergex.co', '1047'],
    ['Gus Webb',      'Finance',   '2016-03-14',             D('gus.webb@@synergex.co', 'gus.webb@synergex.co'), D('1O48', '1048')],
    { flag: 'dup', cells: ['Gus Webb', 'Finance', '2016-03-14', 'gus.webb@synergex.co', '1048'] },
    ['Hal Ito',       'Marketing', D('3/11/19', '2019-03-11'), 'hal.ito@synergex.co',   '1049'],
    ['Ivy Shah',      D('', 'IT'), '2018-10-29',             'ivy.shah@synergex.co',    D('n/a', '1050')]
  ];
  // The very first sheet of the game: nothing but red cells to click (no duplicate rows, no header typos).
  const STAFF_FIRST = STAFF.filter(r => Array.isArray(r));
  // Day 1's staff list (Josh, Nov 11: the Day 2 Grid lesson moved into the Boss's welcome call, so the demo shows real
  // cleaning): the red cells, plus the two things he teaches on the call: one blank to type in (Eli's name, which
  // his email gives away) and two colored cells for the fix wheel ("Fay Lin - HR": split; "Ruiz, Ana": merge). The
  // other blanks become plain mistakes, as in v8 below. The team names and the outlier stay new for Day 2's v8.
  const STAFF_DAY1 = (() => {
    const rows = STAFF_FIRST.map(r => r.slice());      // 0 Ana, 1 Ben, 2 Cara, 3 Dev, 4 Eli, 5 Fay, 6 Gus, 7 Hal, 8 Ivy
    rows[2] = ['Cara Diaz', 'Marketing', D('Feb 4th', '2019-02-04'), 'cara.diaz@synergex.co', D('1O44', '1044')];
    rows[5] = [D('Fay Lin - HR', 'Fay Lin', 'split'), D('', 'HR', 'splitto'), D('last monday', '2019-08-05'), 'fay.lin@synergex.co', '1047'];
    rows[8] = ['Ivy Shah', D('N/A', 'IT'), '2018-10-29', 'ivy.shah@synergex.co', D('n/a', '1050')];
    // And one pair of rows to merge (Josh, Nov 11: one blue cell): Ana is on the list twice, written two ways, each
    // row missing what the other has, exactly as in v8 below.
    rows[0] = ['Ana Ruiz', 'Sales', '2018-02-05', 'ana.ruiz@synergex.co', D('', '1042', 'mergegap')];
    rows.splice(1, 0, [D('Ruiz, Ana', 'Ana Ruiz', 'merge'), 'Sales', '2018-02-05', '', '1042']);
    return rows;
  })();
  // Week 1 (Josh, Nov 9; WEEK1-PLAN.md: "HR has the list"): the Day 1 and Day 2 staff lists carry one more column,
  // "After Friday", and it says TBD for everyone. Nothing to fix in it; it's there to be noticed.
  const STAFF_COLS_W1 = STAFF_COLS.concat([{ name: 'After Friday', width: 120 }]);
  const afterFriday = rows => rows.map(r => (Array.isArray(r) ? r.concat(['TBD']) : Object.assign({}, r, { cells: r.cells.concat(['TBD']) })));
  // Day 2's v8_ACTUAL (Josh, Nov 6): the same list plus the analyst problems, one of each fix-wheel kind.
  //   merge   = the same person on two rows, written differently, each row missing what the other has (Ana's badge)
  //   map     = a team name where the Dept should be          split = two things in one cell ("Fay Lin - HR")
  //   outlier = a value nothing like the rest (1919)          missing = blanks (double-click and type)
  const STAFF_V8 = (() => {
    const rows = STAFF.map(r => (Array.isArray(r) ? r.slice() : r));
    rows[0] = ['Ana Ruiz', 'Sales', '2018-02-05', 'ana.ruiz@synergex.co', D('', '1042', 'mergegap')];
    // Only one blank stays a missing value (Eli's name, which his email gives away); the others become plain mistakes.
    rows[2] = ['Cara Diaz', 'Marketing', D('Feb 4th', '2019-02-04'), 'cara.diaz@synergex.co', D('1O44', '1044')];
    rows[6] = [D('Fay Lin - HR', 'Fay Lin', 'split'), D('', 'HR', 'splitto'), D('last monday', '2019-08-05'), 'fay.lin@synergex.co', '1047'];
    rows[4] =['Dev Patel', D('Help Desk', 'IT', 'map'), '2017-11-20', D('N/A', 'dev.patel@synergex.co'), '1045'];
    rows[9] = ['Hal Ito', D('MKTG-Social', 'Marketing', 'map'), D('3/11/19', '2019-03-11'), 'hal.ito@synergex.co', '1049'];
    rows[10] = ['Ivy Shah', D('N/A', 'IT'), D('1918-10-29', '2018-10-29', 'outlier'), 'ivy.shah@synergex.co', D('n/a', '1050')];
    rows.splice(1, 0, [D('Ruiz, Ana', 'Ana Ruiz', 'merge'), 'Sales', '2018-02-05', '', '1042']);
    return rows;
  })();
  // Week 2's org chart after the reorg (Nov 11: every fix kind, and not a copy of Day 2's v8): new team names where
  // the Dept should be, a split, a merge (Ivy twice), an odd year, Eli's blank name to type, the two copy rows.
  // STAFF rows: 0 Ana, 1 Ben, 2 Cara, 3 dup, 4 Dev, 5 Eli, 6 Fay, 7 Gus, 8 dup, 9 Hal, 10 Ivy
  const STAFF_ORG = (() => {
    const rows = STAFF.map(r => (Array.isArray(r) ? r.slice() : r));
    rows[1] = ['Ben Cho', D('Revenue Ops', 'Finance', 'map'), '2019-07-15', D('ben.cho.synergex.co', 'ben.cho@synergex.co'), '1043'];
    rows[4] = ['Dev Patel', D('Platform Squad', 'IT', 'map'), '2017-11-20', D('N/A', 'dev.patel@synergex.co'), '1045'];
    rows[6] = ['Fay Lin', D('N/A', 'HR'), D('1919-08-05', '2019-08-05', 'outlier'), 'fay.lin@synergex.co', '1047'];
    rows[9] = [D('Hal Ito - Marketing', 'Hal Ito', 'split'), D('', 'Marketing', 'splitto'), D('3/11/19', '2019-03-11'), 'hal.ito@synergex.co', '1049'];
    rows[10] = ['Ivy Shah', 'IT', '2018-10-29', 'ivy.shah@synergex.co', D('', '1050', 'mergegap')];
    rows.push([D('Shah, Ivy', 'Ivy Shah', 'merge'), 'IT', '2018-10-29', '', '1050']);
    return rows;
  })();
  const INV_COLS = [
    { name: 'Item', width: 170 }, { name: 'Qty', width: 80, num: true }, { name: 'Unit Price', width: 110, num: true },
    { name: 'Supplier', width: 160 }, { name: 'Updated', width: 140 }
  ];
  // Josh, Nov 9 (WEEK1-PLAN.md): the inventory is the supplies for Friday's review room, and Gary has signed out
  // 400 reams of paper (he prints everything; Day 2's printer jam is his).
  // Nov 11 review: dated the two weeks before the review (they were January 2024); 40 pizzas and 40 name tags for the
  // 38 people in the review (it said 1,000 pizzas). Its junk column is Gary's, marking what Gary is taking (INV_GARY below).
  const INV = [
    ['Stapler (red)',     '14',          '8.50',            'OfficeCo',       '2019-09-16'],
    ['Toner, black',      D('1O', '10'), '62.00',           D('officeco ', 'OfficeCo'), '2019-09-17'],
    ['Paper, reams (Gary)', '400',       D('$5.2O', '5.20'), 'PaperPlus',     D('Sep 18', '2019-09-18')],
    { flag: 'test', cells: ['test row (delete me)', '0', '0.00', 'test', '1900-01-00'] },
    // Josh, Nov 11: every colored kind on Day 1. A store name where the supplier should be (Category), a 1919 date (Outlier).
    ['Projector bulb',    D('', '6'),    '24.99',           D('BreezeCo Outlet #4', 'BreezeCo', 'map'), D('1919-09-19', '2019-09-19', 'outlier')],
    ['Whiteboard marker', '120',         '1.25',            D('PAPERPLUS', 'PaperPlus'), '2019-09-20'],
    ['Ergonomic chair',   '2',           D('N/A', '289.00'), 'SitWell',        D('last tuesday', '2019-09-24')],
    { flag: 'dup', cells: ['Whiteboard marker', '120', '1.25', 'PaperPlus', '2019-09-20'] },
    ['Coffee filters',    D('n/a', '50'), '4.75',           'BrewHaus',       '2019-09-25'],
    // One colored cell to practice the wheel on, alone, right after the Boss's call (Josh, Nov 11).
    [D('Name tags (Friday) - OfficeCo', 'Name tags (Friday)', 'split'), '40', '0.80', D('', 'OfficeCo', 'splitto'), '2019-09-26'],
    ['Pizza (review)',    D('4O', '40'), '12.00',          'Pizza Place',    D('Friday', '2019-09-27')]
  ];
  // The inventory's junk column, one cell per row above (flagged rows included).
  const INV_GARY = { head: 'Gary??', cells: ['mine', 'taking 2', 'MINE', '', 'selling', 'mine', 'mine??', '', '', '', 'mine 🍕'] };
  // Gary's Day 1 favor: the supplies count (Josh, Dec 27: the sheet you clean for Gary is the one the Boss sends back;
  // it was Gary's for-sale list). 400 reams were ordered, 0 are left, signed out to Gary, who asks you to ignore it if
  // the Boss asks. A merge (toner), a split (sticky notes), an outlier, a blank to type (the chair) and a copy row.
  const LEFT_COLS = [
    { name: 'Item', width: 200 }, { name: 'Ordered', width: 100, num: true }, { name: 'Left', width: 100, num: true },
    { name: 'Signed out to', width: 140 }, { name: 'Counted', width: 130 }
  ];
  const LEFT_MESSY = [
    ['Toner, black',           '10',              '8',               D('', 'Dale', 'mergegap'), '2019-09-30'],
    ['Name tags (Friday)',     '40',              '40',              'HR',            D('Sep 30', '2019-09-30')],
    [D('TONER black', 'Toner, black', 'merge'), '10', '8',           'Dale',          '2019-09-30'],
    ['Coffee filters',         '50',              D('n/a', '31'),    'Lee',           D('1919-09-30', '2019-09-30', 'outlier')],
    ['Paper, reams',           D('4OO', '400'),   '0',               'Gary',          '2019-09-30'],
    ['Paper clips',            D('5OO', '500'),   '212',             'Pat',           D('today', '2019-09-30')],
    { flag: 'dup', cells: ['Paper clips', '500', '212', 'Pat', '2019-09-30'] },
    ['Ergonomic chair (Dana)', '2',               '1',               D('', 'Dana'),   '2019-09-30'],
    [D('Sticky notes - Morgan', 'Sticky notes', 'split'), '60', '22', D('', 'Morgan', 'splitto'), '2019-09-30'],
    ['Batteries (AA)',         '48',              D('l7', '17'),     'Sam',           D('Monday', '2019-09-30')]
  ];
  // The Boss's copy = the same sheet, cleaned. Nothing to fix, on purpose (an exception to "every sheet has fixes"):
  // it's the cleaned sheet the Boss got from Gary (Josh, Dec 27), and the choice is the only thing in it.
  const LEFT = LEFT_MESSY.filter(r => Array.isArray(r) && !r.some(c => c.k === 'merge')).map(r => r.map(c => (typeof c === 'object' ? c.fix : c)));

  // Day 4 (Josh, Nov 9): Dana's expenses, to clean before the board sees them. Three rows are marked TEST and are plainly
  // real money (a spa day, a "team offsite", 40 tacos). They are flag 'opt': they look like TEST rows and delete like
  // them, but the sheet is clean with or without them (Files.dirtyTotal skips 'opt'). Delete them = Dana owes you.
  const EXP_COLS = [
    { name: 'Item', width: 220 }, { name: 'Category', width: 120 }, { name: 'Amount', width: 100, num: true },
    { name: 'Date', width: 130 }, { name: 'Approved by', width: 120 }
  ];
  const EXPENSES = [
    ['Booth rental',          'Events',    '1800.00',             '2019-09-03',              D('', 'Dana', 'mergegap')],
    ['Banner printing',       D('n/a', 'Events'), '240.00',       '2019-09-04',              'Dana'],
    [D('booth rental (Sept)', 'Booth rental', 'merge'), 'Events', '1800.00', '',             'Dana'],
    ['Stock photos',          'Creative',  D('3OO.00', '300.00'), '2019-09-05',              D('N/A', 'Dana')],
    { flag: 'opt', cells: ['TEST spa day (2 people)', 'TEST', '640.00', '2019-09-06', 'Dana'] },
    [D('Email tool (monthly) - Software', 'Email tool (monthly)', 'split'), D('', 'Software', 'splitto'), '99.00', D('Sept 9th', '2019-09-09'), 'Dana'],
    ['Client lunch',          'Meals',     '86.40',               '2019-09-10',              'Boss'],
    { flag: 'dup', cells: ['Client lunch', 'Meals', '86.40', '2019-09-10', 'Boss'] },
    ['Swag (pens)',           D('Booth swag', 'Events', 'map'), '412.00', '2019-09-12',      'Dana'],
    { flag: 'opt', cells: ['TEST "team offsite" (beach)', 'TEST', '2150.00', '2019-09-13', 'Dana'] },
    ['Survey tool',           'Software',  D('n/a', '45.00'),     '2019-09-16',              'Dana'],
    ['Video shoot',           'Creative',  '1250.00',             D('1919-09-17', '2019-09-17', 'outlier'), 'Victor'],
    { flag: 'opt', cells: ['TEST 40 tacos', 'TEST', '128.00', '2019-09-19', 'Dana'] },
    ['Flyers',                'Events',    '75.00',               D('last tuesday', '2019-09-24'), D('n/a', 'Dana')]
  ];
  // Dana's junk column (Nov 11 review): her own notes, one per row above. "team building!" on all three TEST rows, and
  // "Victor said ok" on the video shoot he approved: delete it with the rest, but you've read it.
  const EXP_DANA = { head: 'notes (Dana ONLY)', cells: ['', '', '', '', 'team building!', '', '', '', '', 'team building!!', '', 'Victor said ok', 'team building', ''] };
  // Day 5 (Josh, Nov 9): Pat's favor. Not work: the jobs Pat applied to this week. Heard back: No, every time.
  const JOB_COLS = [
    { name: 'Company', width: 190 }, { name: 'Role', width: 170 }, { name: 'Applied', width: 130 },
    { name: 'Heard back?', width: 110 }, { name: 'Notes', width: 190 }
  ];
  // Nov 11: every fix kind once (merge, split, team name, odd year, a blank to type).
  const JOBS = [
    // Nov 11 review: applied this week, Monday to Thursday of the review week (they were January 2024).
    ['OfficeCo',             'Sales',              '2019-09-30',              'No',            'cover letter said "Dear PaperPlus"'],
    ['PaperPlus',            D('n/a', 'Sales'),    '2019-09-30',              D('', 'No', 'mergegap'), 'see above'],
    [D('Paper Plus', 'PaperPlus', 'merge'), 'Sales', '2019-09-30',            'No',            ''],
    ['BrewHaus',             'Barista',            D('Monday', '2019-09-30'), D('N/A', 'No'),  'free coffee??'],
    ['MegaSynergy Holdings', D('Sales team', 'Sales', 'map'), D('1919-10-01', '2019-10-01', 'outlier'), 'No', 'who are they'],
    [D('Pizza Place - Driver', 'Pizza Place', 'split'), D('', 'Driver', 'splitto'), D('10/2', '2019-10-02'), 'No', 'no car'],
    [D('', 'SitWell'),       'Chair tester',       '2019-10-02',              D('n/a', 'No'),  'dream job'],
    ['Synergex (again)',     'Sales (my own job)', '2019-10-03',              'No',            'just in case'],
    ['TonerTown',            D('N/A', 'Sales'),    D('yesterday', '2019-10-03'), 'No',         '']
  ];

  // ---------- Week 3 sheets ----------
  // Dana's vendor payments (advanced: the fix wheel). Every vendor is a little messy, except one: perfectly clean,
  // perfectly round, approved by Victor. (The first seed of the embezzlement plot; ROADMAP.)
  const VEND_COLS = [
    { name: 'Vendor', width: 210 }, { name: 'Category', width: 110 }, { name: 'Amount', width: 100, num: true },
    { name: 'Paid', width: 130 }, { name: 'Approved by', width: 110 }
  ];
  const VENDORS_Q3 = [
    ['OfficeCo',      'Supplies',   '1240.00', '2019-07-02', D('', 'Dana', 'mergegap')],
    [D('Office Co.', 'OfficeCo', 'merge'), 'Supplies', '1240.00', '', 'Dana'],
    ['BrewHaus',      D('Snacks', 'Catering', 'map'), '310.50', '2019-07-03', 'Dana'],
    [D('PaperPlus - Supplies', 'PaperPlus', 'split'), D('', 'Supplies', 'splitto'), '88.20', D('July 5th', '2019-07-05'), 'Lee'],
    ['SitWell',       'Facilities', D('2,89O.00', '2890.00'), '2019-07-08', 'Boss'],
    ['Totally Legit Consulting LLC', 'Consulting', '48000.00', '2019-07-09', 'Victor'],
    ['BreezeCo',      D('Fans', 'Facilities', 'map'), '149.95', '2019-07-10', D('N/A', 'Dana')],
    ['TonerTown',     'Supplies',   '412.00', D('1919-07-11', '2019-07-11', 'outlier'), 'Lee'],
    { flag: 'test', cells: ['TEST VENDOR (delete me)', '', '0.00', '', 'test'] },
    ['Pizza Place',   'Catering',   '240.00', '2019-07-12', D('n/a', 'Pat')],
    ['CleanCo',       'Facilities', '520.00', '2019-07-15', 'Boss'],
    { flag: 'dup', cells: ['CleanCo', 'Facilities', '520.00', '2019-07-15', 'Boss'] }
  ];
  const VENDOR_NAMES = ['OfficeCo', 'BrewHaus', 'PaperPlus', 'SitWell', 'BreezeCo', 'TonerTown', 'Pizza Place', 'CleanCo', 'LiftCo', 'Badge Bros'];
  // The Boss's old request log (Special Projects = archiving). What Victor asked for, and what the Boss sent you instead.
  const ARCH_COLS = [
    { name: 'Date', width: 110 }, { name: 'From', width: 80 }, { name: 'Asked for', width: 230 },
    { name: 'Sent to you as', width: 190 }, { name: 'Status', width: 80 }
  ];
  // Nov 11: plus an odd year, a nickname where "Victor" should be, a split, a merge (Mar 11 twice).
  const ARCHIVE = [
    [D('1919-03-04', '2019-03-04', 'outlier'), D('The VP', 'Victor', 'map'), '3D pie, 40 slices, by noon', 'bar chart, blue', 'Done'],
    [D('3/5/19', '2019-03-05'), 'Victor', 'make the numbers go UP', 'just make it a table', 'Done'],
    ['2019-03-06', D('victor ', 'Victor'), 'every filter, all of them', 'one filter real quick', D('N/A', 'Done')],
    { flag: 'dup', cells: ['2019-03-06', 'Victor', 'every filter, all of them', 'one filter real quick', 'Done'] },
    [D('2019-03-07 - Victor', '2019-03-07', 'split'), D('', 'Victor', 'splitto'), 'fire whoever made this', 'great work team!', 'Done'],
    [D('last friday', '2019-03-08'), 'Victor', 'need it by 5 (no file)', '(took the blame)', 'Done'],
    ['2019-03-11', 'Victor', 'screenshots only, NO files', 'just a screenshot', D('', 'Done', 'mergegap')],
    [D('3/11/19', '2019-03-11', 'merge'), 'Victor', 'screenshots only, NO files', '', 'Done'],
    ['2019-03-12', D('VICTOR', 'Victor'), 'replace the new analyst', 'they need more time', 'Blocked'],
    ['2019-03-13', 'Victor', 'pay Totally Legit Consulting', '(did not forward)', D('', 'Pending')],
    { flag: 'test', cells: ['test row (delete me)', 'test', 'test', 'test', 'test'] }
  ];
  // The giant sheet favor (ROADMAP, Josh Nov 6): Pat's "everything" tracker, 40 columns wide (A..AN). The mess hides
  // far to the right, so you scroll all the way across. Counts toward nothing (`noCredit`).
  const WIDE_COLS = [{ name: 'Client', width: 110 }, { name: 'Region', width: 70 }]
    .concat(Array.from({ length: 36 }, (_, i) => ({ name: 'Wk ' + (i + 1), width: 58 })))
    .concat([{ name: 'Owner', width: 70 }, { name: 'Notes', width: 150 }]);
  const WIDE = (() => {
    const r = rng(777), rows = [];
    for (let i = 0; i < 10; i++) {
      const row = [NAMES[i], REGIONS[i % 4]];
      for (let w = 0; w < 36; w++) row.push(String(100 + Math.floor(r() * 900)));
      row.push('Pat', i === 3 ? 'pls dont touch' : 'ok');
      rows.push(row);
    }
    // [row, col, junk]: one near the start (so you know what you're looking for), the rest past column Z.
    [[1, 4, 'N/A'], [6, 27, ''], [2, 31, 'n/a'], [8, 33, 'O'], [4, 35, ''], [0, 37, 'N/a'], [5, 38, '??'], [9, 39, '']]
      .forEach(([ri, c, junk]) => {
        const v = rows[ri][c];
        rows[ri][c] = D(junk === 'O' ? v.slice(0, -1) + 'O' : junk, v);    // the letter O in a number; the rest are blanks and N/As
      });
    // Nov 11: a split right at the start and a merge (Fjord twice), on top of the far-right mess.
    rows[2][0] = D('Cobalt Inc - East', 'Cobalt Inc', 'split'); rows[2][1] = D('', 'East', 'splitto');
    const fj = rows[5].slice(); rows[5][38] = D('', 'Pat', 'mergegap'); fj[0] = D('FJORD LTD', 'Fjord Ltd', 'merge'); fj[38] = 'Pat'; fj[39] = '';
    rows.splice(6, 0, fj);
    rows.splice(8, 0, { flag: 'test', cells: ['test row (delete me)', 'test'].concat(Array(38).fill('test')) });
    return rows;
  })();
  // Gary's offboarding checklist (Day 15). He had a lot of access for "Data Operations".
  const OFF_COLS = [
    { name: 'System', width: 220 }, { name: 'Access', width: 120 }, { name: 'Last used', width: 140 }, { name: 'Returned', width: 100 }
  ];
  // Nov 11: plus a merge (the laptop twice), a split, a nickname for "admin", an odd year.
  const OFFBOARD = [
    ['Laptop', 'user', '2019-07-19', D('', 'No', 'mergegap')],
    [D('Badge - user', 'Badge', 'split'), D('', 'user', 'splitto'), D('this morning', '2019-07-19'), 'Yes'],
    [D('laptop (Gary)', 'Laptop', 'merge'), 'user', '', 'No'],
    ['PreQueL (PRD-PQL-04)', D('god mode', 'admin', 'map'), '2019-07-19', D('', 'No')],
    ['Grid (all files)', D('Owner??', 'owner'), '2019-07-19', 'No'],
    { flag: 'dup', cells: ['Grid (all files)', 'owner', '2019-07-19', 'No'] },
    ['LearnZone', 'skipped all', D('0:04', '2019-07-01'), 'Yes'],
    ['Printer (floor 3)', 'unlimited', D('1919-07-18', '2019-07-18', 'outlier'), D('N/A', 'Yes')],
    ['USB drive', D('', 'unknown'), D('?', '2019-07-19'), D('n/a', 'No')],
    { flag: 'test', cells: ['test row (delete me)', 'test', 'test', 'test'] }
  ];
  // Morgan's Lead showcase: your client chart, Morgan's name on it.
  const leadShot = () => `<div class="slshot"><div class="fs-cap">Lead_Showcase_MORGAN.slides - slide 2</div>
    <svg viewBox="0 0 400 300" style="width:100%;background:linear-gradient(135deg,#FFF6D8,#FFD9A8)">
      <text x="16" y="38" font-size="24" font-weight="bold" fill="#D35400" font-family="Comic Sans MS, cursive">MY Client Sprintboard \u{1F49B}</text>
      ${[70, 120, 95, 150, 60, 110].map((v, i) => `<rect x="${50 + i * 52}" y="${250 - v}" width="36" height="${v}" fill="#2E8B38"/>`).join('')}
      <line x1="40" y1="250" x2="370" y2="250" stroke="#333"/>
      <text x="200" y="278" font-size="13" text-anchor="middle" fill="#333">built by: Morgan (Team Lead)</text>
      <text x="370" y="294" font-size="9" text-anchor="end" fill="#999">(your chart)</text></svg></div>`;
  // Victor's board slide: your vendor pie, with the biggest slice cut out. "Cropped for clarity."
  const cropShot = () => {
    const P = (a0, a1, r = 90, cx = 200, cy = 160) => {
      const x = a => cx + r * Math.cos(a), y = a => cy + r * Math.sin(a);
      return `M${cx} ${cy}L${x(a0).toFixed(1)} ${y(a0).toFixed(1)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x(a1).toFixed(1)} ${y(a1).toFixed(1)}Z`;
    };
    const T = Math.PI * 2, cut = 0.62 * T, s0 = -Math.PI / 2;
    const rest = [0.1, 0.08, 0.07, 0.06, 0.04, 0.03].map(x => x * T);
    let a = s0 + cut, slices = '';
    rest.forEach((w, i) => { slices += `<path d="${P(a, a + w)}" fill="${['#1F5FBF', '#E67E22', '#8E44AD', '#2E8B38', '#C0392B', '#16A085'][i]}" stroke="#fff"/>`; a += w; });
    return `<div class="slshot"><div class="fs-cap">board_deck_v9.slides - slide 3 (edited by Victor)</div>
      <svg viewBox="0 0 400 300" style="width:100%;background:#fff"><rect width="400" height="40" fill="#1C2833"/>
      <text x="14" y="27" font-size="19" font-weight="bold" fill="#fff">Vendor Spend (Q3)</text>${slices}
      <path d="${P(s0, s0 + cut)}" fill="none" stroke="#C0392B" stroke-width="2" stroke-dasharray="6 5"/>
      <text x="232" y="205" font-size="26">✂️</text>
      <text x="200" y="285" font-size="14" text-anchor="middle" fill="#C0392B" font-weight="bold">cropped for clarity ✅</text></svg></div>`;
  };

  // Dale's inventory sheets (SharePit > IT_Inventory): real-looking rows, with every kind of fix in each. `n` real rows.
  const IT_COLS = [
    { name: 'Item', width: 200, num: false }, { name: 'Who', width: 120, num: false }, { name: 'Checked', width: 130, num: false },
    { name: 'Place', width: 120, num: false }, { name: 'Works', width: 90, num: false }
  ];
  function itSheet(seed, n, item, year) {
    const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
    const who = ['Ana Ruiz', 'Ben Cho', 'Dev Patel', 'Fay Lin', 'Hal Ito', 'Ivy Shah'], place = ['Floor 1', 'Floor 2', 'Floor 3', 'Storage'];
    const rows = [];
    for (let i = 0; i < n; i++) rows.push([`${item} ${String(i + 1).padStart(2, '0')}`, pick(who), `${year}-0${1 + Math.floor(r() * 9)}-${10 + Math.floor(r() * 18)}`, pick(place), r() < 0.7 ? 'Yes' : 'No']);
    // red click fixes
    [[1, 4, 'N/A'], [3, 1, 'n/a'], [5, 3, '???'], [7, 2, 'last tuesday'], [9, 4, 'maybe'], [10, 1, 'N/A']].forEach(([i, c, bad]) => { if (rows[i]) rows[i][c] = D(bad, rows[i][c]); });
    // one of each colored kind
    const s = rows[2]; s[0] = D(`${s[0]} - ${s[1]}`, s[0], 'split'); s[1] = D('', s[1], 'splitto');
    rows[4][3] = D({ 'Floor 1': 'Lobby', 'Floor 2': 'Sales side', 'Floor 3': 'Near the printer', Storage: "Dale's closet" }[rows[4][3]], rows[4][3], 'map');
    rows[6][2] = D('19' + rows[6][2].slice(2), rows[6][2], 'outlier');
    const m = rows[8], works = m[4], twin = [D(m[0].toUpperCase(), m[0], 'merge'), m[1], '', m[3], works];
    m[4] = D('', works, 'mergegap');
    rows.splice(10, 0, twin);
    rows.splice(7, 0, { flag: 'test', cells: ['test row (delete me)', 'test', '0', 'test', 'test'] });
    rows.splice(1, 0, { flag: 'dup', cells: rows[0].slice() });
    return rows;
  }
  const itFile = (name, seed, n, item, modified, junkCol) => ({ name, cols: IT_COLS, rows: itSheet(seed, n, item, +modified.slice(0, 4)), modified, advanced: true, junkCol,
    hint: 'Red cells, colored cells, junk rows.' });

  const FILES = {
    c1:  { name: 'staff_list_FINAL.grid', ticket: 'c1', cols: STAFF_COLS_W1, rows: afterFriday(STAFF_DAY1), modified: '2019-09-27', advanced: true,
           hint: 'Click red cells to fix them. Blank? Click it and type. Colored cell? Click it and pick the fix.' },
    c2:  { name: 'inventory_v2_NEW.grid', ticket: 'c2', cols: INV_COLS, rows: INV, modified: '2019-09-27', typos: { 1: 'Qyt', 3: 'Suppleir' }, wheel: true, junkCol: INV_GARY,   // the game's first junk column (Josh, Nov 11): Gary's
           testOwner: 'lee', hint: 'Fix red cells, misspelled headers, junk rows and the junk column (click its ✕). Colored cell? Click it and pick the fix.' },
    c2b: { name: 'supplies_LEFT.grid', ticket: 'c2b', cols: LEFT_COLS, rows: LEFT, modified: 'today (Gary)', noColor: true, hint: 'Already clean.',
           moral: { row: 'Paper, reams', col: 2, who: 3, with: 'Pat', lie: '400' } },
    // Day 2: FINAL wasn't final. Yesterday's staff list is back, just as messy.
    c3:  { name: 'staff_list_FINAL_v8_ACTUAL.grid', ticket: 'c3', cols: STAFF_COLS_W1, rows: afterFriday(STAFF_V8), modified: 'today', advanced: true,
           hint: 'New kinds of mess: click a colored cell and pick the fix on the wheel. Blank? Click it and type.' },
    f1:  { name: 'FINAL_v7_USE_THIS_ONE.grid', ticket: 't1', rows: ROWS_1, modified: '2019-09-27' },
    // Pat's chart for Friday's Q3 review (Nov 11 review: they were Q1 files). v3 is an older, shorter cut (9 rows), v5
    // is the one Pat says to use, and "FINAL" is the trap: last quarter's file (April dates, modified in June): the
    // labels give it away. Lee's v5_FIXED replaces v5 (the `problem`).
    f2a: { name: 'Q3_regions_v3.grid',         ticket: 't2', rows: generate(3, 9, 0.3, [2019], 7),   modified: '2019-08-30' },
    f2b: { name: 'Q3_regions_v5.grid',         ticket: 't2', rows: generate(7, 12, 0.3, [2019], 7),  modified: '2019-09-27' },
    f2c: { name: 'Q3_regions_FINAL.grid',      ticket: 't2', rows: generate(11, 12, 0.3, [2019], 4), modified: '2019-06-28' },
    f2d: { name: 'Q3_regions_v5_FIXED.grid',   ticket: 't2', rows: generate(13, 12, 0.28, [2019], 7), modified: 'today' },
    // The game's only sheet with nothing to fix (Josh, Nov 11: once, on Day 1, a chart ask may come ready to chart).
    // Dana's "for my Friday slide": Q3 too.
    f3:  { name: 'campaign_FINAL_FINAL.grid',  ticket: 't3', rows: ready(generate(21, 14, 0.33, [2019], 7)), modified: '2019-09-26', clean: true },
    // Days 2-5, reviewed Nov 11 (Josh): every Week 1 sheet is for Friday's Q3 review, so Q3 2019 data (`[2019], 7`),
    // modified in the last days of September or "today". Lee's request 3 of 14 is Q3 year over year, 2015-2019 (it ran
    // to 2024). Morgan's rollup is her Friday slide, Sam's pipeline and Victor's client overview are this quarter's.
    f4:  { name: 'revenue_by_year.grid',       ticket: 't4', rows: generate(31, 12, 0.25, [2015, 2016, 2017, 2018, 2019], 7), modified: '2019-09-30' },
    f5:  { name: 'regional_rollup.grid',       ticket: 't5', rows: (generate(41, 16, 0.25, [2019], 7)), modified: '2019-09-30' },
    // Day 6: the 40-change list (moved from Day 3, Josh, Nov 8: a tool's first use is never a joke).
    f5x: { name: 'regional_rollup_v2.grid',    ticket: 't5x', rows: (generate(43, 16, 0.25)), modified: '2019-04-12' },
    l5:  { name: 'filter_changes_FINAL.txt',   ticket: 't5x', kind: 'list', modified: 'today' },
    intp: { name: 'Integration_Plan_DRAFT.png', kind: 'png', html: integrationShot() },
    f6:  { name: 'pipeline_export.grid',       ticket: 't6', rows: (generate(51, 12, 0.25, [2019], 7)), modified: '2019-10-01' },
    f7:  { name: 'client_overview.grid',       ticket: 't7', rows: (generate(61, 10, 0.3, [2019], 7)), modified: '2019-09-27' },
    s8a: { name: 'report_A_screenshot.png',    ticket: 't8', kind: 'png',
           html: snipTable('Report A', [['North', '12,040'], ['South', '9,870'], ['East', '14,100'], ['West', '12,200']], '$48,210') },
    s8b: { name: 'report_B_screenshot (2).png', ticket: 't8', kind: 'png',
           html: snipTable('Report B', [['North', '12,040'], ['South', '9,873'], ['East', '14,100'], ['West', '12,200']], '$48,213') },
    f8:  { name: 'Q3_numbers_REAL.grid',       ticket: 't8', rows: generate(71, 12, 0.3, [2019], 7), modified: 'today' },
    sflt: { name: 'slide14_FILTERS_BROKEN.png', kind: 'png', html: filterShot() },
    // Thursday: Lee's chart (the request changes the moment you save it), Dana's expense sheet.
    f9:  { name: 'regional_trend_THU.grid',    ticket: 't9', rows: generate(81, 14, 0.25, [2019], 7), modified: 'today' },
    c4:  { name: 'expenses_Q3_FINAL.grid',     ticket: 'c4', cols: EXP_COLS, rows: EXPENSES, modified: '2019-09-30', testOwner: 'dana', advanced: true, junkCol: EXP_DANA,
           hint: 'Red cells, colored cells (click for the fix wheel), a DUP row, a junk column. The rows marked TEST: your call.' },
    // Day 4: the Boss's "which region is our best?" (ready to chart: the work is the highlight). Day 5: the final numbers.
    h4:  { name: 'regions_Q3_for_review.grid', ticket: 'h4', rows: (generate(87, 12, 0.25, [2019], 7)), modified: 'today' },
    // Grid tabs' first use (Josh, Nov 17: "Day 5 final numbers, build the tabs"; look-only at first). The file opens on
    // last quarter's Q2 tab (read-only); the numbers to clean are on the Q3 tab, which glows until you first click a tab.
    fn5: { name: 'Q3_final_numbers_FINAL.grid', ticket: 'fn5', rows: generate(95, 12, 0.3, [2019], 7), modified: 'today',
      tabs: [{ name: 'Q2', rows: ready(generate(96, 12, 0, [2019], 4)) }, { name: 'Q3', main: true },
        { name: 'Notes', cols: ['Notes'], rows: [['Q2 = Apr-Jun (last quarter)'], ['Q3 = Jul-Sep: use this tab'], ['updated Sep 30']] }],
      openTab: 0 },
    // Day 5: Pat's favor. Not work at all (JOBS, above).
    p5:  { name: 'jobs_i_applied_to.grid', ticket: 'p5', cols: JOB_COLS, rows: JOBS, modified: 'today (Pat)', advanced: true,
           hint: "Pat's file. Clean it, save it, send it back to Pat." },
    // Week 2 Monday: the total is off by $3. One bad cell in the whole sheet (someone typed the letter O).
    c5:  { name: 'Q3_totals_board_FINAL.grid', ticket: 'c5', modified: 'last week',
           rows: (() => { const r = generate(101, 16, 0).map(row => row.map(c => (typeof c === 'object' ? c.fix : c))); r[11][2] = D('1,2O3', '1203'); return r; })(),
           hint: 'Somewhere in here is one wrong cell. Find it.', noColor: true },
    // Sam: a pie chart by client. All 16 of them.
    f11: { name: 'client_split_ALL.grid',      ticket: 't11', rows: (generate(111, 16, 0.2)), modified: '2019-04-15' },
    // Week 2. Tue: a shared file Pat is also editing. Pat's all-hands chart.
    c6:  { name: 'vendor_list_SHARED.grid',    ticket: 'c6', rows: generate(121, 14, 0.3), modified: 'just now (Pat)', coedit: 'pat', testOwner: 'pat', noColor: true,
           hint: '\u{1F464} Shared file: someone else has it open.' },
    f12: { name: 'allhands_numbers.grid',      ticket: 't12', rows: (generate(131, 12, 0.25)), modified: '2019-04-16' },
    l2:  { name: 'request_09_of_14.grid', ticket: 'l2', rows: generate(211, 8, 0.3, [2019], 7), modified: 'today (Lee)',
           hint: "Lee's request 9 of 14. Clean it, save it, send it back to Lee." },
    // Day 1: Gary's personal favor, the supplies count. The Boss sends this same sheet back, cleaned (c2b, above).
    g1:  { name: 'supplies_LEFT.grid', ticket: 'g1', cols: LEFT_COLS, rows: LEFT_MESSY, modified: 'today (Gary)', advanced: true,
           hint: "Gary's file. Clean it, save it, send it back to Gary." },
    // Week 2, fuller days (Josh, Nov 6). Mon: Pat's weekly numbers. Tue: Dana's slide.
    f18: { name: 'weekly_numbers_WK2.grid',    ticket: 't18', rows: generate(171, 12, 0.25), modified: 'last Monday' },
    f19: { name: 'campaign_status_Q2.grid',    ticket: 't19', rows: (generate(181, 12, 0.25)), modified: '2019-04-16' },
    sl19: { name: 'slide7_with_your_chart.png', kind: 'png', html: slideShot() },
    // Day 3: the Boss's deck (Slidewinder). He made slides 1 and 2 (locked); you finish slide 3 (Josh, Nov 8).
    dk3: { name: 'staff_update_DRAFT.slides', ticket: 'c3c', kind: 'deck', modified: 'today',
           slides: [
             { title: 'Our Staff (cleaned)', want: 'data', locked: true, pic: { fileId: null, html: bossSheetPic(), snip: { source: 'grid' }, x: 70, y: 70, w: 420, h: 210 } },
             { title: 'Headcount by Dept', want: 'chart', locked: true, pic: { fileId: null, html: bossChartPic(), snip: { source: 'chart' }, x: 130, y: 70, w: 300, h: 225 } },
             { title: 'Summary', want: 'dots', hint: 'Connect the dots', line: false }] },
    // Day 7: the full deck (moved from Day 3, Josh, Nov 8): snip the sheet, snip the chart, connect the dots.
    // Built on Pat's weekly numbers from Day 6 (attached again to the Boss's email, so you always have it).
    dk7: { name: 'weekly_numbers_TEMPLATE.slides', ticket: 't30', kind: 'deck', modified: '2019-01-04',
           snipFrom: { sheet: 'weekly_numbers_WK2.grid', chart: 'Revenue by Region', defId: 'f18' },
           slides: [
             { title: 'Weekly Numbers (cleaned)', want: 'data', hint: 'A snip of the cleaned weekly_numbers_WK2.grid', pic: null },
             { title: 'Revenue by Region', want: 'chart', hint: 'A snip of your Power BS chart', pic: null },
             { title: 'Summary', want: 'dots', hint: 'Connect the dots', line: false }] },
    sp3: { name: 'staff_update_FINAL_boss_edit.png', kind: 'png', html: spaghettiShot() },     // (older saves)
    sp7: { name: 'weekly_numbers_FINAL_boss_edit.png', kind: 'png', html: spaghettiShot('weekly_numbers_FINAL (2).slides - slide 3 (edited by Boss)') },
    // Wed: the monthly file, after "the new system" renamed every column. Fri: the org chart after the reorg.
    c7:  { name: 'monthly_extract_NEWSYSTEM.grid', ticket: 'c7', rows: generate(191, 12, 0.15), modified: 'today (auto)',
           typos: { 0: 'CLNT_NM_v2', 1: 'rgn', 2: 'REV (USD?)', 3: 'dt_FINAL', 4: 'Status_status' },
           hint: 'The new system renamed every column. Click a header to fix it.' },
    c8:  { name: 'org_chart_POST_REORG.grid',  ticket: 'c8', cols: STAFF_COLS, rows: STAFF_ORG, modified: 'today 11:00', advanced: true, junkCol: true,
           hint: 'Red cells, colored cells (click for the fix wheel), blanks to type, DUP rows (click the row number, then Delete).' },
    // Wed: ten years of everything. Insight chokes on it.
    f13: { name: 'ALL_DATA_2015-2024_v3.grid', ticket: 't13', huge: true, modified: '2024-12-31',
           rows: generate(141, 16, 0.2, [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024]) },
    // Thu: the client who never ends. Fri: the boss's last request before the reorg.
    f14: { name: 'client_ask_v1.grid',         ticket: 't14a', rows: (generate(151, 14, 0.25)), modified: '2019-04-18' },
    f15: { name: 'regional_q2_boss.grid',      ticket: 't15', rows: generate(161, 12, 0.25), modified: '2019-04-19' },
    // The Warehouse tables (js/apps/warehouse.js). Query results carry these defIds; the backup table is the wrong one.
    wh:    { name: 'SalesDW.dbo.sales', modified: 'live' },
    whold: { name: 'SalesDW.dbo.sales_backup_2019_DONOTUSE', modified: '2019-01-31' },

    // ---------- Week 3: The Squeeze (Days 11-15) ----------
    // Mon: Pat's recurring weekly numbers (week 2 of forever), Dana's vendor payments (fix wheel; one vendor is suspiciously clean), Sam's pie.
    f20: { name: 'weekly_numbers_WK3.grid',    ticket: 't20', rows: generate(271, 12, 0.25), modified: 'last Monday' },
    c9:  { name: 'vendor_payments_Q3.grid',    ticket: 'c9', cols: VEND_COLS, rows: VENDORS_Q3, modified: '2019-07-15', advanced: true, testOwner: 'dana',
           hint: 'Red cells, colored cells (hold for the fix wheel), junk rows.' },
    f21: { name: 'client_mix_for_my_call.grid', ticket: 't21', rows: (generate(281, 10, 0.25)), modified: '2019-07-14' },
    // Tue: three bosses, one file. Dana sends it; Victor and the Boss want their own versions of the same data.
    f22: { name: 'Q3_mix.grid',                ticket: 't22a', rows: (generate(291, 12, 0.25)), modified: '2019-07-16' },
    p1:  { name: 'pat_tracker_EVERYTHING_v14.grid', ticket: 'p1', cols: WIDE_COLS, rows: WIDE, modified: '2019-07-15 (Pat)', advanced: true,
           hint: 'Red cells, colored cells, blanks to type, junk rows. Scroll all the way across.' },
    l1:  { name: 'lee_review_numbers.grid',    ticket: 'l1', rows: generate(301, 10, 0.3), modified: 'yesterday (Lee)',
           hint: "Lee's file for Lee's review. Clean it, save it, send it back to Lee." },
    // Wed: Morgan's Lead showcase (your chart, Morgan's name), Dana's chart for Victor's staff meeting.
    f23: { name: 'client_dashboard_SHOWCASE.grid', ticket: 't23', rows: (generate(311, 12, 0.25)), modified: '2019-07-17' },
    f25: { name: 'status_for_staff_mtg.grid',  ticket: 't25', rows: generate(321, 12, 0.25), modified: '2019-07-17' },
    shw: { name: 'Lead_Showcase_MORGAN_slide2.png', kind: 'png', html: leadShot() },
    // Thu: the Boss's old requests (what Victor really asked for), Victor's vendor pie, Lee's plain line.
    c11: { name: 'requests_ARCHIVE_DO_NOT_SHARE.grid', ticket: 'c11', cols: ARCH_COLS, rows: ARCHIVE, modified: '2019-03-13', advanced: true,
           hint: 'Red cells, colored cells, blanks to type, junk rows. (Read the cells.)' },
    f26: { name: 'vendor_spend_Q3_VP.grid',    ticket: 't26', modified: '2019-07-18', rows: (() => {
             const r = (generate(331, 10, 0.25));
             r.forEach((row, i) => { if (typeof row[0] === 'object') row[0].fix = VENDOR_NAMES[i]; else row[0] = VENDOR_NAMES[i]; });
             r.splice(4, 0, ['Totally Legit Consulting LLC', 'Offshore', '480000', '2019-07-09', 'Open']);      // perfectly clean, perfectly round
             return r; })() },
    crop: { name: 'board_deck_v9_slide3_CROPPED.png', kind: 'png', html: cropShot() },
    f24: { name: 'yearly_plain_LEE.grid',      ticket: 't24', rows: (generate(341, 12, 0.25, [2019, 2020, 2021, 2022, 2023, 2024])), modified: '2019-07-18' },
    // Fri: Gary's offboarding checklist (he had access to everything), Dana's board numbers (no blame this time?), Sam's slices.
    c12: { name: 'offboarding_GARY.grid',      ticket: 'c12', cols: OFF_COLS, rows: OFFBOARD, modified: 'today', advanced: true, junkCol: true,
           hint: 'Red cells, colored cells, blanks to type, junk rows.' },
    f27: { name: 'Q3_board_numbers_v2_REAL.grid', ticket: 't27', rows: generate(351, 12, 0.25), modified: 'today' },
    f28: { name: 'pipeline_status_SAM.grid',   ticket: 't28', rows: (generate(361, 10, 0.25)), modified: '2019-07-19' },
    f29: { name: 'allhands_dashboard_Q3.grid', ticket: 't29', rows: generate(371, 12, 0.25), modified: '2019-07-11' },
    // SharePit's folders (js/apps/sharepit.js): no ticket, nobody asked. `cols` keeps them out of Files.fixPlan, so they
    // don't use up the day's turn of fix kinds; colorize gives them their own.
    spSales: { name: 'Q3_deals.grid', cols: COLUMNS, rows: colorize(generate(401, 14, 0.2, [2019], 7), 402, 5, ['split', 'dup', 'map', 'missing', 'outlier']),
           modified: '2019-09-27', advanced: true, junkCol: true, hint: 'Red cells, colored cells, a blank to type, junk rows.' },
    spFinal: { name: 'report_FINAL_v2.grid', cols: COLUMNS, rows: colorize(generate(411, 11, 0.2, [2019], 7), 412, 4, ['merge', 'map', 'test', 'split']),
           modified: '2019-09-30', advanced: true, typos: { 1: 'Regoin' }, hint: 'Red cells, colored cells, junk rows.' },
    spD1: itFile('laptops.grid', 501, 12, 'Laptop', '2018-01-08', true),
    spD2: itFile('monitors.grid', 511, 11, 'Monitor', '2018-01-08', false),
    spD3: itFile('who_has_what.grid', 521, 14, 'Badge', '2019-08-12', true),
    spD4: itFile('chargers.grid', 531, 13, 'Charger', '2017-11-20', false),
    spD5: itFile('phones.grid', 541, 16, 'Phone', '2018-06-04', true),
    spD6: itFile('printers.grid', 551, 12, 'Printer', '2019-03-11', false),
    spOld: { name: 'clients_2016.grid', cols: COLUMNS, rows: colorize(generate(421, 18, 0.3, [2016], 1), 422, 6, ['split', 'dup', 'map', 'missing', 'outlier', 'test']),
           modified: '2016-03-04', advanced: true, junkCol: true, typos: { 0: 'Cleint', 4: 'Stauts' }, hint: 'Red cells, colored cells, a blank to type, junk rows.' }
  };

  // The day's tickets. Spec keys are optional: group (field index), type, color, filters (excluded
  // "Field:Value" list), style ({clean} or {logo, threeD, gradient, pop}), vibe, screenshot.
  // problem: something the player can catch with "Request the right file" / "Flag a problem".
  const LIST = [
    // The first two jobs are pure cleaning in Grid. No Insight. Send the cleaned, SAVED file back.
    // The second job is the Boss's reply to the first (Josh, Nov 8): send the staff list back and a few minutes later
    // "oh, forgot this one too". It threads under his first email.
    { id: 'c1', card: 'Staff data hygiene initiative', owner: 'boss', subj: 'clean this up pls', spec: { cleanOnly: true }, sticky: true,
      files: ['c1'], correct: 'c1', followUp: 'c2', followDelay: 5,
      // Emails say what they want, short (Josh, Nov 10: "less text in them and make it more to the point"); how to
      // click is the how-to picture's and the sticky note's job.
      body: [['staff list', 'for Friday', '\u{1F4C5}'], [80, 'clean it', 70, 'send it back', 50]] },
    { id: 'c2', card: 'Inventory reconciliation workstream', owner: 'boss', subj: 'RE: clean this up pls', replyTo: 'c1', spec: { cleanOnly: true }, sticky: true,
      files: ['c2'], correct: 'c2',
      // His one reply to the staff list you sent: the thanks, then the new ask (Josh, Nov 10).
      body: [['Sorry!', 40], ['forgot inventory', 'see file below', '\u{1F447}'], [90, 'clean it', 'send back', 40]] },   // Josh's words, Nov 11 (the 😅 is now the word)

    // Day 1 (Josh, Nov 6): not for the company, just for Gary. He'll take the credit. He promises a REALLY good tip.
    { id: 'g1', gary: true, card: 'Favor for Gary (off the books)', offBooks: true, owner: 'gary', via: 'quack', subj: '?', spec: { cleanOnly: true }, sticky: true,
      files: ['g1'], correct: 'g1',
      // The last line sets up the Boss's paper question (c2b, below; Josh, Dec 27: Gary has to mention it when he asks).
      body: [['hey', 'new person', '\u{1F44B}'], ['clean my file', 'for me', '\u{1F64F}'], ['if Boss asks', 'about the reams', 'ignore']] },   // Josh's words, Dec 27: the first version ("400 reams still here") was "way too obvious"

    // Day 1 (Josh, Dec 27): "how many reams left?", the game's first moral choice (js/moral.js). It comes once the Boss
    // has Gary's cleaned sheet: 10 minutes after you do the favor, or 3:55 if Gary does it himself (garyToBoss, js/day.js). moralReply = the Boss's answer to what you sent; Gary's and Pat's are in js/day.js.
    { id: 'c2b', card: 'Paper stock visibility', owner: 'boss', subj: 'how many reams left?', spec: { cleanOnly: true }, sticky: true,
      files: ['c2b'], correct: 'c2b', accepts: ['g1'],       // your own cleaned copy of Gary's file is the same sheet: it counts as Leave alone
      body: [['got this', 'from Gary'], ['how many', 'reams left?', '\u{1F4C4}'], ['check it', 'send back']],
      moralReply: {
        leave: [['0??', '\u{1F633}'], ['where is', 'Gary', '\u{1F624}']],
        lie: [['400', '\u{1F44D}'], ['plenty of', 'paper']],
        erase: [['thx', '\u{1F44D}']],
        swap: [['PAT took', '400 reams??', '\u{1F624}']]
      } },

    // Day 2 morning: the sheet you cleaned yesterday wasn't the final one.
    { id: 'c3', card: 'Staff data hygiene initiative (Phase 2)', later: true, day: 2, owner: 'boss', subj: 'RE: clean this up pls', replyTo: 'c1', spec: { cleanOnly: true }, sticky: true,
      files: ['c3'], correct: 'c3', followUp: 'c3b', followDelay: 15,
      body: [['FINAL', "wasn't final", 50], [70, 'clean', 'v8_ACTUAL', 60]] },
    // ...then the same list in Power BS (count mode: Headcount by Dept). One chart (Josh, Nov 15: the + is taught on
    // the Boss's 9:00 call with yesterday's data instead). A ticket can still ask for several charts: spec.page.
    { id: 'c3b', card: 'Headcount visibility enablement', later: true, day: 2, owner: 'boss', subj: 'RE: RE: clean this up pls', replyTo: 'c3',
      spec: { group: 1, fieldName: 'Dept' }, sticky: true, files: [], correct: 'c3',
      body: [['actually', 40], ['can you', 'put it in', '@insight?', 50], [60, 'by Dept', 40], ['thx', 30]] },
    // ...then, the next morning (Day 3; Josh, Nov 8: the first deck is simple): "can you finish the last slide for me?"
    // He made slides 1 and 2; slide 3 is connect the dots. First get Slidewinder from IT. A plain thanks (a tool's first
    // use is never a joke). Released by QUEUE3 in day.js. The full deck (and "MORE LINES") is Day 7's t30.
    // Day 3 (Josh, Nov 9): SharePit's first use. A link, not a file: the Boss types his numbers for Friday's review
    // live and you fix his red cells as he goes (js/apps/sharepit.js). Done when his last row is in and nothing is red.
    { id: 'sp3', card: 'Live review numbers alignment', later: true, day: 3, owner: 'boss', subj: 'Q3 review numbers (live)',
      spec: { sharepit: true }, sticky: true, files: [], correct: null,
      // Josh's words (Nov 10). The sheet opens half done and he is still typing the rest (js/apps/sharepit.js).
      body: [['working on this', 'right now', 40], [60, 'click the link', '\u{1F447}'], ['fix any mistakes', '\u{1F64F}']] },
    // (c3c moved from Day 3 to Day 4, Josh, Nov 9: one new tool a day; Day 3 has the filter and SharePit.)
    { id: 'c3c', card: 'Executive headcount narrative (deck)', later: true, day: 4, owner: 'boss', subj: 'RE: RE: RE: clean this up pls', replyTo: 'c3b',
      spec: { deck: true, dotsOnly: true }, sticky: true, files: ['dk3'], correct: 'dk3',
      // The steps, in order (Josh, Nov 10): call IT for Slidewinder, finish the slide, send it back.
      body: [['call IT', 'get Slidewinder', '\u{1F4DE}'], ['finish', 'my last slide', 'for tomorrow', 40], [60, 'send back', '\u{1F64F}']] },

    { id: 't1', card: 'Regional revenue visibility', owner: 'boss', subj: 'Report formatting',
      spec: { group: 1, type: 'bar', color: 'blue' }, sticky: true,
      // The first chart: the sticky note spells it out (Josh, Nov 6).
      steps: ['clean the file in @grid + Save', 'open @insight + connect to the file', 'drag Region onto the chart', 'bar chart, blue', 'Save it + reply with it'],
      files: ['f1'], correct: 'f1', followUp: 't1b', followDelay: 35,
      // "use Insight" comes first (Josh, Nov 9; it was the last line, "make it in Insight").
      body: [['use', '@insight', '\u{1F447}'], [100, 40, 'bar chart', 'by region', 'blue', 55], [90, 'we are essential', '\u{1F4AA}']] },
    // ...and then: "just make it a table". Needs Insight's Export to table; the raw file won't do.
    { id: 't1b', card: 'Tabular enablement of regional revenue', later: true, day: 2, owner: 'boss', subj: 'RE: Report formatting', replyTo: 't1', spec: { group: 1, table: true }, sticky: true,
      files: [], correct: 'f1',
      body: [['\u{1F610}', 40], ['just export it', 'from', '@insight', 60], ['chart ⋯', '▸ as a table', 50, 'thx', 30]] },

    { id: 't2', card: 'Q3 regional performance deep-dive', owner: 'pat', subj: 'RE: RE: FW: RE: RE: are we presenting Friday??',
      spec: { group: 1, type: 'line', color: 'green' }, sticky: false,
      // Josh, Nov 12: no "Ask for the right file" here any more (the right file, v5, is attached to the email; asking
      // for it made no sense). The trap is only picking the wrong one of the three. f2d (Lee's FIXED) stays defined for
      // older saves.
      files: ['f2a', 'f2b', 'f2c'], correct: 'f2b',
      // Josh, Nov 11: the ask was buried six messages down and every file sat under Pat's top line. Now Pat's newest
      // message IS the ask (newest is on top), and the files sit under Lee's message, the one that attached them.
      thread: [
        { from: 'pat',  body: [['can you make', 'line chart', 'by region', 'green', '\u{1F4C8}'], ['use v5', 'not v3', 40], ["Lee's files", '\u{1F447}', 'quack me', 40]] },
        { from: 'lee',  body: [[90, 60, 110], [80, '+1', 50]] },
        { from: 'boss', body: [[60, 'looping in', 100], ['everyone', 'presents', 'Friday', 40]] },
        { from: 'dana', body: [[100, 50, 90, 80], [60, 110, 'thanks all', 40]] },
        { from: 'hr',   body: [[70, 'pizza', 100, 'Friday', 60]] },
        { from: 'pat',  body: [[60, 'are we', 'presenting', 'Friday??', 40]] },
        { from: 'lee',  body: [[110, 90, 60], ['attached', 60, 'v3', 80, 'v5', 40], [100, 'FINAL', 70]], atts: ['f2a', 'f2b', 'f2c'] },
        { from: 'dana', body: [[50, '?', 120]] },
        { from: 'boss', body: [[100, 'Q3 numbers', 60, 80], [70, 120, 'team', 90]] }
      ] },

    { id: 't3', card: 'Campaign status visibility', owner: 'dana', subj: 'Campaign status chart',
      spec: { group: 4, type: 'bar', color: 'orange' }, sticky: true,
      newSpec: { group: 0, type: 'pie', color: 'purple' },
      files: ['f3'], correct: 'f3',
      // Josh, Nov 12: she says the file is already clean, so the work is the chart (f3, the one clean sheet).
      body: [['status chart', 'bar', 'orange', 50], ['file is clean', '✨', 'just build it in', '@insight'], [70, 'for Friday', 40]] },

    // The simple baseline: three clicks. Analysts like it plain.
    { id: 't4', card: 'Year-over-year revenue snapshot', later: true, day: 2, owner: 'lee', subj: 'quick one', spec: { group: 5, type: 'bar', color: 'blue', style: { clean: true } }, sticky: true,
      files: ['f4'], correct: 'f4',
      // Josh, Nov 9 (WEEK1-PLAN.md): Lee is drowning in leadership's 14 data requests for Friday's review.
      body: [['request', '3 of 14', '\u{1F629}'], ['bar chart', 'blue', 'by year'], [60, 'thx', 40]] },
    // Day 2's favor (Week 1: one coworker a day asks for help that isn't your job; it replaces Gary's daily favor):
    // Lee asks you to take one request off the list. No points; Lee remembers (stat w1Helped_lee, js/day.js).
    { id: 'l2', card: 'Favor for Lee (off the books)', offBooks: true, noCredit: true, later: true, day: 2, owner: 'lee', via: 'quack', subj: '?', spec: { cleanOnly: true }, sticky: true,
      files: ['l2'], correct: 'l2',
      body: [['can you take', 'one', 'off my list?', '\u{1F64F}'], ['request', '9 of 14', 40], ['just', 'clean it', 40]] },

    // Day 3: the first filter (Josh, Nov 8: a tool's first use is never a joke). One filter, named in the email; the
    // how-to picture of Insight's Filters comes with it (HowTo 'filters'). Payoff: a plain thanks.
    { id: 't5', card: 'Regional filter optimization', later: true, day: 3, owner: 'morgan', subj: 'one filter real quick',
      spec: { group: 1, type: 'bar', color: 'green', filters: ['Status:Closed'] }, sticky: true,
      files: ['f5'], correct: 'f5',
      body: [['real quick', '\u{1F642}'], [70, 'bar chart', 'by region', 'green', 40], ['filter out', 'Closed', 40]] },
    // Day 6 (moved from Day 3): "one filter real quick" -> 40 filter changes -> "can we go back to the original?"
    // (No logo here: the logo's plain first use is Pat's Day 7 t12; Day 9's t14c is the joke.)
    { id: 't5x', card: 'Regional filter optimization (v2)', later: true, day: 6, owner: 'morgan', subj: 'one more filter real quick',
      spec: { group: 1, type: 'bar', color: 'green', filters: FILTER_NET, filterList: true }, sticky: true,
      files: ['f5x', 'l5'], correct: 'f5x', followUp: 't5y',
      body: [['one filter', 'real quick', 60], [80, 'see list', '#attach'], ['apply all 40', 'in order', '\u{1F642}'], [40, 'easy!', 60]] },
    { id: 't5y', card: 'Regional filter de-optimization', later: true, day: 6, owner: 'morgan', subj: 'RE: one more filter real quick', replyTo: 't5x',
      spec: { group: 1, type: 'bar', color: 'green', filters: [] }, sticky: true,
      files: [], correct: 'f5x',
      body: [['actually', 60], ['can we go back to', 'the original?', 50], ['no filters', 40], [90, 'sorry!!', 40]] },

    // "I'll know it when I see it": faces only. They approve the first version.
    { id: 't6', card: 'Pipeline sprintboard (vision TBD)', later: true, day: 3, owner: 'sam', via: 'quack', subj: '?', spec: { vibe: true }, sticky: true,
      files: ['f6'], correct: 'f6',
      // Josh, Nov 12: a bare "sprintboard ?" had no context. He asks for a chart of this file, then the punchline.
      body: [['can you', 'put this', 'into a sprintboard?', '\u{1F4CA}'], [60, "I'll know what I need", 'when I see it', 40]] },

    // VP: make it pop. Wants a screenshot, not a file.
    { id: 't7', card: 'Board deck visual impact', later: true, day: 5, owner: 'victor', subj: 'Board deck - need visual', spec: { group: 0, style: { pop: 3 }, screenshot: true }, sticky: true,
      files: ['f7'], correct: 'f7',
      body: [[100, 'board deck', 60], ['make it pop', 80, 'really pop', 50], [70, 'just a screenshot', 60, 'no files', 40]] },

    // People send pictures of spreadsheets. You can't chart a picture.
    { id: 't8', card: 'Q3 numbers alignment', later: true, day: 2, owner: 'boss', subj: "why don't these match??", spec: { group: 4, type: 'bar', color: 'red' }, sticky: true,
      noteHint: 'pics don\'t match:<br>reply, ask him<br>for the real file',   // the sticky says the real first step (Josh, Nov 8 audit; Nov 12: a plain reply asks)
      files: ['s8a', 's8b'], correct: 'f8',
      problem: { kind: 'snip', fix: 'f8', by: 'boss' },
      body: [["why don't", 'these match??', 60], [80, '$48,210', 'vs', '$48,213', 40], [90, 'chart', 'by status', 'red', 70]] },

    // Thursday. Lee: a line chart by region. The moment you save it: "actually, by status?" (Lee is also out of office.)
    { id: 't9', card: 'Regional trend narrative', later: true, day: 4, owner: 'lee', subj: 'line chart pls',
      spec: { group: 1, type: 'line', color: 'green' }, sticky: true,
      newSpec: { group: 4, type: 'line', color: 'green' },
      files: ['f9'], correct: 'f9',
      body: [['request', '11 of 14', '\u{1F629}'], ['line chart', 'green', 'by region'], [60, 'no rush', 40], [80, '\u{1F64F}', 30]] },
    // Dana: clean the expenses before anyone important sees them. Day 4's favor is inside it (Josh, Nov 9): the rows
    // marked TEST are real money. Delete them and Dana owes you; leave them and the board sees the spa (js/day.js).
    { id: 'c4', card: 'Expense integrity remediation', later: true, day: 4, owner: 'dana', subj: 'expenses - clean before the board sees',
      spec: { cleanOnly: true }, sticky: true, files: ['c4'], correct: 'c4', noteHint: 'TEST rows: your call',
      body: [['expenses', 60, 'are a mess', 40], [80, 'clean', 'save', 'send back', 40], ['before', 'the board', 'sees \u{1F440}'],
        ['the', 'TEST', 'rows...', '\u{1F910}'], ['could they', 'disappear?', '\u{1F64F}']] },
    // Day 4 morning (Josh, Nov 9): the highlight's first use, a plain task. Click the biggest bar in Power BS and it
    // lights up; save and send. His how-to picture comes with it (HowTo 'highlight'). No highlight or the wrong one:
    // the Boss calls and walks you through it (Onboard.highlight).
    { id: 'h4', card: 'Regional excellence spotlight', later: true, day: 4, owner: 'boss', subj: 'which region is our best? \u{1F3C6}',
      spec: { group: 1, type: 'bar', color: 'blue', highlight: 'max' }, sticky: true, files: ['h4'], correct: 'h4',
      body: [['Best region?', '\u{1F3C6}'], [70, 'bar chart', 'by region', 'blue', 40],
        ['click', 'the biggest bar', '\u{1F446}'], ['it lights up', 'save', 'send', '✨']] },
    // Day 5, 1:00 (Josh, Nov 9): one task that uses the whole week: clean it, chart it, highlight the answer. No new tool.
    { id: 'fn5', card: 'Final numbers readiness', later: true, day: 5, owner: 'boss', subj: 'final numbers \u{1F64F}',
      spec: { group: 1, type: 'bar', color: 'blue', highlight: 'max' }, sticky: true, files: ['fn5'], correct: 'fn5',
      body: [['final numbers', 'for the review', '\u{1F4CA}'], ['numbers are on', 'the Q3 tab', '\u{1F447}'], ['clean it', 'chart it', 40], [70, 'bar chart', 'by region', 'blue', 40],
        ['highlight', 'our best region', '\u{1F3C6}'], ['before', '3:30', '\u{1F64F}']] },
    // Day 5's favor: Pat is job hunting (the review means layoffs, Pat is sure). No points; Pat remembers (w1Helped_pat).
    { id: 'p5', card: 'Favor for Pat (off the books)', offBooks: true, noCredit: true, later: true, day: 5, owner: 'pat', via: 'quack', subj: '?', spec: { cleanOnly: true }, sticky: true,
      files: ['p5'], correct: 'p5',
      body: [['can u clean', 'my, uh,', 'personal file', '\u{1F440}'], ['tell', 'no one', '\u{1F64F}']] },

    // Week 2 Monday. The Boss: the board total is off by $3. Find it.
    { id: 'c5', card: 'Variance root-cause investigation', later: true, day: 6, owner: 'boss', subj: 'total is off by $3 ???',
      spec: { cleanOnly: true }, sticky: true, files: ['c5'], correct: 'c5', noteHint: 'find the 1 wrong cell',
      body: [['off by $3', '\u{1F621}', 40], [80, 'find it', 'fix it', 'TODAY', 50]] },
    // Sam: pie chart, by client. There are 16 clients.
    { id: 't11', card: 'Client portfolio circular visualization', later: true, day: 6, owner: 'sam', via: 'quack', subj: '?',
      spec: { group: 0, type: 'pie', color: 'purple' }, sticky: true, files: ['f11'], correct: 'f11',
      body: [['pie chart', 'by client', 50], ['purple', '\u{1F49C}'], [60, 'all of them', 40]] },

    // Monday. Pat: "same as last week". You didn't do it last week. Now it repeats forever.
    { id: 't18', card: 'Weekly numbers cadence (recurring)', later: true, day: 6, owner: 'pat', subj: 'weekly numbers',
      spec: { group: 1, type: 'bar', color: 'green' }, sticky: true, files: ['f18'], correct: 'f18',
      body: [['same as', 'last week', 40], [70, 'bar chart', 'by region', 'green', 40], ['every Monday', 'from now on', '\u{1F501}']] },

    // Week 2 Tuesday. Dana: clean the shared vendor list. (Pat is in it. Pat keeps typing.)
    { id: 'c6', card: 'Vendor master data stewardship', later: true, day: 7, owner: 'dana', subj: 'shared vendor list - clean pls',
      spec: { cleanOnly: true }, sticky: true, files: ['c6'], correct: 'c6',
      body: [['shared file', 50], [70, 'clean it', 'send back', 40], ['\u{1F64F}', 40]] },
    // Pat (Quack): a chart for the all-hands, with the company logo. The logo's plain first use (Josh, Nov 8: a tool's
    // first use is never a joke; Day 9's client "logo + 3D" is the gag). The how-to picture of Insight's 🏷 Logo comes with it.
    { id: 't12', card: 'All-hands narrative visual', later: true, day: 7, owner: 'pat', via: 'quack', subj: '?',
      spec: { group: 1, type: 'bar', color: 'orange', style: { logo: true } }, sticky: true, files: ['f12'], correct: 'f12',
      body: [['bar chart', 'orange', 'by region', 50], ['add our', 'logo', '\u{1F3F7}', 40], ['for the', 'all-hands', '\u{1F64F}']] },
    // Tuesday. Dana: a chart for her slides, as a screenshot. It comes back squished.
    { id: 't19', card: 'Slide-ready status visual', later: true, day: 7, owner: 'dana', subj: 'chart for my slides',
      spec: { group: 4, type: 'pie', color: 'orange', screenshot: true }, sticky: true, files: ['f19'], correct: 'f19',
      body: [['pie chart', 'by status', 'orange', 40], [70, 'just a screenshot', '\u{1F4F8}']] },
    // Tuesday. The Boss: the full deck (moved from Day 3, Josh, Nov 8). Snip the cleaned sheet onto slide 1, snip the
    // chart onto slide 2, connect the dots. Pat's weekly numbers file (Day 6's t18) comes attached again. Payoff: "MORE LINES".
    { id: 't30', card: 'Leadership weekly narrative (deck)', later: true, day: 7, owner: 'boss', subj: 'weekly numbers deck for leadership',
      spec: { deck: true }, sticky: true, files: ['dk7', 'f18'], correct: 'dk7',
      body: [['deck', 'for leadership', '\u{1F39E}️', 40], ['slide 1:', '✂ Snip', 'the clean', 'weekly_numbers_WK2.grid'], ['slide 2:', '✂ Snip', 'your chart', 'bar', 'by region', 'green'],
        ['slide 3:', 'connect the dots', 40], [60, 'Save', 'reply with it', '#attach']] },
    // Wednesday. The Boss: the monthly file, now with the new system's column names.
    { id: 'c7', card: 'Schema harmonization initiative', later: true, day: 8, owner: 'boss', subj: 'monthly file (new system)',
      spec: { cleanOnly: true }, sticky: true, files: ['c7'], correct: 'c7', noteHint: 'fix the column names',
      body: [['new system', 'renamed the columns', '\u{1F643}'], [70, 'fix the headers', 'send back', 40]] },
    // Wednesday. Morgan: ten years of data. Insight freezes. Then the deadline moves up.
    { id: 't13', card: 'Decade-scale trend enablement', later: true, day: 8, owner: 'morgan', subj: 'trend by year (all of it)',
      spec: { group: 5, type: 'line', color: 'blue' }, sticky: true, files: ['f13'], correct: 'f13',
      body: [['line chart', 'by year', 'blue', 50], [70, 'all the data', '2015-2024', 40], ['by Friday', '\u{1F642}']] },
    // Thursday. The client who never ends: a simple chart, then "just the open ones", then "make it look real", then cancelled.
    { id: 't14a', card: 'Client deliverable (phase 1)', later: true, day: 9, owner: 'morgan', subj: 'tiny client ask',
      spec: { group: 0, type: 'bar', color: 'green' }, sticky: true, files: ['f14'], correct: 'f14', followUp: 't14b', followDelay: 6,
      body: [['tiny ask', 50], ['bar chart', 'by client', 'green', 40], [70, '5 minutes', 'tops', 40]] },
    { id: 't14b', card: 'Client deliverable (phase 2)', later: true, day: 9, owner: 'morgan', subj: 'RE: tiny client ask', replyTo: 't14a',
      spec: { group: 0, type: 'bar', color: 'green', filters: ['Status:Closed'] }, sticky: true, files: [], correct: 'f14', followUp: 't14c', followDelay: 6,
      body: [['client says', 'just the', 'Open ones', 40], [70, 'filter out', 'Closed', 40], ['tiny change', '\u{1F642}']] },
    { id: 't14c', card: 'Client deliverable (phase 3: enterprise)', later: true, day: 9, owner: 'morgan', subj: 'RE: RE: tiny client ask', replyTo: 't14b',
      spec: { group: 0, type: 'bar', color: 'green', filters: ['Status:Closed'], style: { logo: true, threeD: true } }, sticky: true, files: [], correct: 'f14',
      body: [['client wants it', 'to look like', 'a real sprintboard', 40], [70, 'logo', '+ 3D', 40], ['last change', 'promise', '\u{1F91E}']] },
    // Friday. The Boss's request. After the reorg, the new manager flips it.
    { id: 't15', card: 'Regional performance snapshot (legacy leadership)', later: true, day: 10, owner: 'boss', subj: 'Q2 regions chart',
      spec: { group: 1, type: 'bar', color: 'blue' }, sticky: true, files: ['f15'], correct: 'f15',
      newSpec: { group: 4, type: 'line', color: 'orange' },
      body: [['bar chart', 'by region', 'blue', 40], [70, 'for my', 'Friday review', 40], [60, 'thx', 40]] },

    // Friday, after the reorg. HR: clean the new org chart. (You're not on it.)
    { id: 'c8', card: 'Organizational clarity refresh', later: true, day: 10, owner: 'hr', subj: 'org chart - quick clean',
      spec: { cleanOnly: true }, sticky: true, files: ['c8'], correct: 'c8',
      body: [['new org chart', '\u{1F389}', 40], [70, 'clean it', 'send back', 'before 3:00', 50]] },

    // Week 2 Wednesday. Lee: totals by region, as a table, straight from the Warehouse (GROUP BY does it; so does Insight's export).
    { id: 't16', card: 'Enterprise data warehouse enablement', later: true, day: 8, owner: 'lee', subj: 'totals from PreQueL',
      spec: { group: 1, table: true }, sticky: true, files: [], correct: 'wh', trial: true,   // the Data Engineer trial task (CAREERS.md 3)
      body: [['totals', 'by region', 'as a table', 40], ['from', 'PreQueL', 50], ['server:', 'PRD-PQL-04\\ANALYTICS', 40]] },
    // Week 2 Friday. Dana (your new manager): a pie from the Warehouse. If you connect Insight directly, she asks for the .grid anyway.
    { id: 't17', card: 'Live regional mix visualization', later: true, day: 10, owner: 'dana', subj: 'warehouse pie pls',
      spec: { group: 1, type: 'pie', color: 'purple' }, sticky: true, files: [], correct: 'wh',
      body: [['pie chart', 'by region', 'purple', 40], ['from', 'PreQueL', 50], [70, 'live data', 'pls', '✨']] },

    // ---------- Week 3: The Squeeze ----------
    // Day 11 (Mon). Pat's weekly numbers: the recurring task IT created last Monday. Week 2 of forever.
    { id: 't20', card: 'Weekly numbers cadence (recurring, week 2 of ∞)', later: true, day: 11, owner: 'pat', subj: 'weekly numbers (recurring)',
      spec: { group: 1, type: 'bar', color: 'green' }, sticky: true, files: ['f20'], correct: 'f20',
      body: [['same as', 'last week', 40], [70, 'bar chart', 'by region', 'green', 40], ['week 2', 'of ♾️', '\u{1F501}']] },
    // Dana (your manager now): the vendor payments, before Victor's review. One vendor is perfectly clean.
    { id: 'c9', card: 'Vendor spend governance review', later: true, day: 11, owner: 'dana', subj: 'vendor payments - clean before Victor sees',
      spec: { cleanOnly: true }, sticky: true, files: ['c9'], correct: 'c9',
      body: [['vendor payments', 'Q3', 40], [70, 'clean', 'save', 'send back', 40], ['Victor', 'reviews it', 'Thursday', '\u{1F62C}']] },
    // Sam (Quack): a pie for a client call.
    { id: 't21', card: 'Client mix circular narrative', later: true, day: 11, owner: 'sam', via: 'quack', subj: '?',
      spec: { group: 0, type: 'pie', color: 'purple' }, sticky: true, files: ['f21'], correct: 'f21',
      body: [['pie', 'by client', 'purple', '\u{1F49C}'], [60, 'for my', 'client call', 40]] },

    // Day 12 (Tue). Three bosses, one file, three different asks. All three open at once.
    { id: 't22a', card: 'Q3 mix visibility (Dana)', later: true, day: 12, owner: 'dana', subj: 'Q3 mix chart',
      spec: { group: 4, type: 'line', color: 'orange' }, sticky: true, files: ['f22'], correct: 'f22',
      body: [['Q3 mix', 40], ['line chart', 'by status', 'orange', 40], [70, 'for my', 'Victor review', 40]] },
    { id: 't22b', card: 'Q3 mix visibility (VP edition)', later: true, day: 12, owner: 'victor', subj: 'Q3 mix - MY version',
      spec: { group: 1, type: 'bar', style: { pop: 1 }, screenshot: true }, sticky: true, files: [], correct: 'f22',
      body: [['saw', "Dana's", 'Q3 mix file', 40], ['bar', 'by region', 'make it pop', 40], [70, 'just a screenshot', 'no files', 40], ["don't tell", 'Dana', '\u{1F92B}']] },
    { id: 't22c', card: 'Q3 mix visibility (Special Projects)', later: true, day: 12, owner: 'boss', subj: 'Q3 mix (Special Projects needs it too)',
      spec: { group: 1, table: true }, sticky: true, files: [], correct: 'f22',
      body: [['Special Projects', 'needs', 'the Q3 mix', 'too', 40], [70, 'just a table', 'by region', 40], ['same file', 'as Dana', '\u{1F643}']] },
    // The giant sheet favor (Day 11, Pat): 40 columns, counts toward nothing (no Impact, no meters, no payoff).
    { id: 'p1', card: 'Favor for Pat (off the books)', offBooks: true, noCredit: true, later: true, day: 11, owner: 'pat', via: 'quack', subj: '?',
      spec: { cleanOnly: true }, sticky: true, files: ['p1'], correct: 'p1',
      body: [['hey', 'can u', 'fix this', 'for me?', '\u{1F64F}'], [50, "it's", 'kinda big', 40], ['scroll', '➡️ ➡️ ➡️', 40]] },
    // Lee's favor (off the books): Lee's numbers for Lee's own review tomorrow. Helping Lee matters later.
    { id: 'l1', card: 'Favor for Lee (off the books)', offBooks: true, later: true, day: 12, owner: 'lee', via: 'quack', subj: '?', spec: { cleanOnly: true }, sticky: true,
      files: ['l1'], correct: 'l1',
      body: [['can u', 'look at', 'my file?', '\u{1F97A}'], [60, 'my review', 'is tomorrow', '\u{1F62C}'], ['just', 'clean it', 40]] },

    // Day 13 (Wed). Morgan's Lead showcase needs one more slide: your client chart, as a screenshot.
    { id: 't23', card: 'Lead showcase visual (Morgan)', later: true, day: 13, owner: 'morgan', subj: 'one slide for my showcase \u{1F49B}',
      spec: { group: 0, type: 'bar', color: 'green', screenshot: true }, sticky: true, files: ['f23'], correct: 'f23',
      body: [['tiny thing', '\u{1F49B}', 40], ['bar chart', 'by client', 'green', 40], [70, 'just a screenshot', 'for my', 'showcase', 40], ['by 11', 'pls', '\u{1F64F}']] },
    { id: 't25', card: 'Status visual for VP staff meeting', later: true, day: 13, owner: 'dana', subj: 'status chart for Victor',
      spec: { group: 4, type: 'bar', color: 'red' }, sticky: true, files: ['f25'], correct: 'f25',
      body: [['bar chart', 'by status', 'red', 40], [70, 'for', "Victor's", 'staff meeting', 40], ['he likes red', '\u{1F937}']] },

    // Day 14 (Thu). The Boss's old request log. Cleaning it is how you find out.
    { id: 'c11', card: 'Special Projects: archive hygiene', later: true, day: 14, owner: 'boss', subj: 'clean my old requests file?',
      spec: { cleanOnly: true }, sticky: true, files: ['c11'], correct: 'c11',
      body: [['Special Projects', '=', 'archiving', '\u{1F643}'], [70, 'clean it', 'save it', 'send back', 40], [60, "don't", 'read it', 'lol', 40]] },
    // Victor: vendor spend by client, just a screenshot. One slice is most of the pie.
    { id: 't26', card: 'Vendor spend executive visual', later: true, day: 14, owner: 'victor', subj: 'vendor spend - screenshot',
      spec: { group: 0, type: 'pie', color: 'blue', screenshot: true }, sticky: true, files: ['f26'], correct: 'f26',
      body: [['vendor spend', 'pie', 'by client', 'blue', 40], [70, 'for the board', 40], ['just a screenshot', 'NO files', '\u{1F4F8}']] },
    { id: 't24', card: 'Year-over-year baseline (plain)', later: true, day: 14, owner: 'lee', subj: 'line by year pls',
      spec: { group: 5, type: 'line', color: 'blue', style: { clean: true } }, sticky: true, files: ['f24'], correct: 'f24',
      body: [['line chart', 'blue', 'by year'], [60, 'plain', 'pls', 40], ['\u{1F64F}', 30]] },

    // Day 15 (Fri). Gary's last day: HR's offboarding list. Dana's board numbers (a second chance at Day 5's "need by 5"). Sam's slices.
    { id: 'c12', card: 'Offboarding data hygiene (Gary)', later: true, day: 15, owner: 'hr', subj: "Gary's offboarding list - clean pls",
      spec: { cleanOnly: true }, sticky: true, files: ['c12'], correct: 'c12',
      body: [["Gary's", 'last day', '\u{1F44B}', 40], [70, 'clean the', 'offboarding list', 40], ['send back', 'by 3:00', 50]] },
    { id: 't27', card: 'Q3 board numbers (for real this time)', later: true, day: 15, owner: 'dana', subj: 'Q3 board numbers - by 4:40',
      spec: { group: 1, type: 'bar', color: 'blue' }, sticky: true, files: ['f27'], correct: 'f27',
      body: [['Q3 board numbers', 40], ['bar chart', 'by region', 'blue', 40], [70, 'by 4:40', 'not 5', '\u{1F642}'], ['file attached', 'this time', 40]] },
    { id: 't28', card: 'Pipeline status (large slices)', later: true, day: 15, owner: 'sam', via: 'quack', subj: '?',
      spec: { group: 4, type: 'pie', color: 'purple' }, sticky: true, files: ['f28'], correct: 'f28',
      body: [['pie', 'by status', 'purple', 40], [60, 'only 2 slices', 'this time', '\u{1F60C}']] },
    // Week 2 Thursday: the Senior Analyst trial task (CAREERS.md 3). Counts double toward your Insight strength.
    { id: 't29', card: 'All-hands insight storytelling showcase (trial)', later: true, day: 9, owner: 'dana', subj: 'sprintboard for the all-hands', trial: true,
      spec: { group: 0, type: 'bar', color: 'purple' }, sticky: true, files: ['f29'], correct: 'f29',
      body: [['sprintboard', 'for the', 'all-hands', '\u{1F3A4}', 40], [70, 'bar chart', 'by client', 'purple', 40], ['Victor', 'will see it', '\u{1F440}']] }
  ];

  // ---------- Micro tasks (Josh, Nov 6): a big random pool of small basic jobs ----------
  // They fill the gaps between the day's main tasks so there's almost always something to do (Day.micro picks
  // them). Only tools you've already used: clean a sheet, a quick chart, an exported table. Seeded, so the pool
  // is the same every run and a save restores it by id (m01..m90).
  const MICRO = (() => {
    const r = rng(2024);
    const pick = a => a[Math.floor(r() * a.length)];
    const WHO = ['pat', 'dana', 'lee', 'morgan', 'sam', 'boss', 'pat', 'lee', 'dana'];
    const SUBJ = ['quick favor', 'tiny thing', 'small ask', 'when you get a sec', 'pls', 'for my 1:1', 'before lunch pls',
      'one more', 'urgent-ish', '(no subject)', 'for the deck', 'can you help?', 'sorry to bug', 'last one today', 'need this asap',
      'easy one', 'FW: FW: data', 'per our chat', 'as discussed', 'random q'];
    const FLAVOR = [['no rush', '(rush)'], ['for my 1:1', 40], ['before lunch', '\u{1F64F}'], ['tiny thing', 50], ['VP asked', '\u{1F62C}'],
      ['same as always', 40], ['ignore', 'the last one', 40], ['sorry to bug', 50], ['my laptop', 'died', '\u{1F480}'], ['last one', 'today', 'promise'],
      ['5 min', 'tops', 40], ['you\'re the best', '\u{1F49B}'], ['thx in advance', 40], ['can\'t open it', 'on my phone', 40], [70, '\u{1F440}', 40]];
    const ADJ = ['Ad-hoc', 'Tactical', 'Lightweight', 'Micro', 'Agile', 'Quick-win', 'Low-lift', 'Incremental', 'Just-in-time', 'Bite-sized'];
    const NOUN = ['data refresh', 'insight request', 'visibility ask', 'enablement', 'alignment artifact', 'hygiene sprint',
      'stakeholder deliverable', 'value add', 'reporting touchpoint', 'synergy item'];
    const STEM = ['q3_pipeline', 'regional_check', 'client_list', 'status_rollup', 'weekly_pull', 'misc_data', 'export',
      'numbers', 'data_dump', 'report_copy', 'sales_snapshot', 'leads', 'accounts', 'rollup', 'tracker'];
    const TAIL = ['_v2', '_FINAL', '_new', '_USE_THIS', ' (1)', '_old_DONT', '_fixed', '', '_v3_real', '_COPY', '_for_review', '_tmp'];
    const FIELD = { 0: 'by client', 1: 'by region', 4: 'by status', 5: 'by year' };
    const COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
    const out = [];
    // Every micro file name is unique (Josh, Nov 8: Dana asked for a file he "never got": the pool held two or three of
    // most names, so the one you sent could be another task's same-named file). A taken name tries the stem with the
    // other tails, then a number. No extra random draws, so the rest of the seeded pool stays the same.
    const taken = new Set(Object.values(FILES).map(f => f.name));
    const uniq = (stem, tail) => {
      const tries = [tail, ...TAIL.filter(x => x !== tail)].map(x => stem + x + '.grid');
      let nm = tries.find(x => !taken.has(x));
      for (let k = 2; !nm; k++) if (!taken.has(`${stem}${tail}_${k}.grid`)) nm = `${stem}${tail}_${k}.grid`;
      taken.add(nm);
      return nm;
    };
    for (let i = 1; i <= 90; i++) {
      const id = 'm' + String(i).padStart(2, '0'), fid = 'mf' + String(i).padStart(2, '0');
      const owner = pick(WHO), via = (owner === 'pat' || owner === 'sam') ? 'quack' : undefined;
      const roll = r(), flavor = pick(FLAVOR), seed = 500 + i * 13;
      const t = { id, micro: true, card: pick(ADJ) + ' ' + pick(NOUN), owner, via, subj: via ? '?' : pick(SUBJ), sticky: true, files: [fid], correct: fid };
      if (roll < 0.4) {
        // A small sheet to clean. Some have a junk row or a header typo (only once you've seen those).
        const rows = generate(seed, 6 + Math.floor(r() * 4), 0.3, [2019], 7);   // Q3, like the week's work (Nov 11)
        const extra = r();
        if (extra < 0.25) rows.splice(2, 0, { flag: 'dup', cells: rows[1].map(c => (typeof c === 'object' ? c.fix : c)) });
        else if (extra < 0.45) rows.push({ flag: 'test', cells: ['test row (delete me)', 'test', '0', 'test', 'test'] });
        FILES[fid] = { name: uniq(pick(STEM), pick(TAIL)), ticket: id, rows, modified: 'today',
          typos: extra > 0.85 ? { 1: 'Regoin' } : undefined, hint: 'Clean it, save it, send it back.' };
        t.spec = { cleanOnly: true };
        t.body = [[60, 'clean this', 'pls', 40], ['save', 'send back', 40], flavor];
      } else {
        const group = pick([0, 1, 1, 4, 4, 5]);
        // Nov 11: no year after 2019 (the game's "now" is just after Q3 2019 closed); Q3 months.
        const years = group === 5 ? [2015, 2016, 2017, 2018, 2019] : [2019];
        FILES[fid] = { name: uniq(pick(STEM), pick(TAIL)), ticket: id, rows: generate(seed, 10 + Math.floor(r() * 5), 0.2, years, 7), modified: 'today' };
        if (roll < 0.85) {
          const type = pick(['bar', 'bar', 'line', 'pie']), color = pick(COLORS);
          t.spec = { group, type, color };
          t.body = [[type + ' chart', FIELD[group], color, 40], flavor];
        } else {
          t.spec = { group, table: true };
          // Says the whole chain (Josh, Nov 13: "totals by status, as a table" alone was unreadable): chart it in Power BS,
          // then the chart's ⋯ ▸ table.
          t.body = [['totals', FIELD[group], 40], ['@insight', 'chart', '➡️', '⋯ ▸ table', 40], flavor];
        }
      }
      // Each micro email names its own file in the subject (Josh, Nov 8: Dana asked for a file he couldn't find), so
      // it's a row of its own in the Inbox (never folded into an older "pls" or "quick favor") and easy to find again.
      if (!via) t.subj = `${t.subj} - ${FILES[fid].name}`;
      out.push(t);
    }
    return out;
  })();
  LIST.push(...MICRO);

  // Gary's favors (Josh, Nov 6): from Day 2, about one a day, always in Quack, always "real quick", always a little
  // suspicious. Doing one earns his next tip (js/tips.js). Off the books and no credit: it's Gary's work, not yours.
  // The files get shadier as the weeks go on (the hacker plot, CHARACTERS.md).
  const GARY = (() => {
    const r = rng(777);
    const ASKS = [
      [['hey', 'could you handle this', 'for me', 'real quick?', '\u{1F64F}']],
      [['u busy?', 40], ['need a hand', 'with this one', '\u{1F440}']],
      [['quick one', 40], ['my manager', 'is asking', '\u{1F605}'], ['clean it', 'send it back?', '\u{1F64F}']],
      [["don't ask", 'where', 'I got this', '\u{1F92B}'], ['just clean it', 'pls', 40]],
      [['can u', 'tidy this up?', 40], ["it's for", 'a thing', '\u{1F636}']],
      [['I would', 'but my Grid', 'is "broken"', '\u{1F607}'], ['real quick?', 40]],
      [['5 min', 'tops', 40], ['same deal', 'as last time', '\u{1F91D}']],
      [['between us', '\u{1F910}'], ['clean', 'send back', 'delete', 'your copy', 40]]
    ];
    const NAMES = ['gary_report_MINE.grid', 'totally_my_work_v2.grid', 'misc_gary_stuff.grid', 'dont_open_(gary).grid', 'vendor_dump_ignore.grid',
      'team_birthdays_and_SSNs.grid', 'payroll_EXPORT_copy.grid', 'login_audit_OLD.grid', 'server_list_backup.grid', 'badge_access_ALL.grid',
      'exec_expenses_PRIVATE.grid', 'passwords_DO_NOT_SHARE.grid', 'prequel_tables_FULL.grid', 'gary_exit_plan.grid'];
    return NAMES.map((name, i) => {
      const id = 'gf' + String(i + 1).padStart(2, '0'), fid = 'gff' + String(i + 1).padStart(2, '0');
      FILES[fid] = { name, ticket: id, rows: generate(900 + i * 17, 6 + Math.floor(r() * 3), 0.3, [2019], 7), modified: 'today (Gary)', hint: "Gary's file. Clean it, save it, send it back to Gary." };
      return { id, gary: true, card: 'Favor for Gary (off the books)', offBooks: true, noCredit: true, later: true, day: 2, owner: 'gary', via: 'quack', subj: '?',
        spec: { cleanOnly: true }, sticky: true, files: [fid], correct: fid, body: ASKS[i % ASKS.length] };
    });
  })();
  LIST.push(...GARY);

  // The field a task asks for: its own name (count-mode sheets: "Dept"), else the sales column.
  const fieldName = s => s.fieldName || FIELDS[s.group];
  // The company that buys Synergex at Friday's review (Josh, Nov 9: MegaSynergy Holdings; its exec is Kevin). One label.
  const ACQUIRER = 'MegaSynergy Holdings';
  // Week 1's coworker favors by day. On these days Gary's daily favor stays home (js/tips.js).
  // Day 3: Sam's "explain the questions" (no ticket: Day.samHelp). Day 4: the TEST rows inside Dana's expense sheet.
  const W1_FAVORS = { 2: 'l2', 3: 'sam', 4: 'c4', 5: 'p5' };
  return { PEOPLE, COLUMNS, FIELDS, FILES, LIST, FILTER_OPS, FILTER_NET, MICRO, GARY, ACQUIRER, W1_FAVORS, fieldName, colorize, grow };
})();
