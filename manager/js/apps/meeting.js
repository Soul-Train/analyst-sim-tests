// Meeting: the video call. Meetings ring with a flashing incoming-call card; you must DOUBLE-CLICK to join
// (some need the passcode from the invite). Everyone speaks muffled trombone. When the boss calls on you,
// his bubble shows an icon: answer with the matching canned response, unmuted, within a few seconds.
// Your mic mutes itself. When the meeting ends you still have to click Leave.
const Meeting = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="8" width="20" height="16" rx="2" fill="#1F5FBF" stroke="#000" stroke-width="2"/>
    <path d="M22 13l8-4v14l-8-4z" fill="#1F5FBF" stroke="#000" stroke-width="2" stroke-linejoin="round"/></svg>`;

  // The cue icon in the boss's bubble tells you which response he wants.
  // Four very different things to say. The boss's bubble shows which one he's fishing for.
  const CANNED = [
    { icon: '\u{1F4A1}', say: 'Great point!' },              // someone just pitched an idea
    { icon: '\u{1F504}', say: 'Let me circle back' },        // a question you can't answer
    { icon: '\u{1F507}', say: 'Sorry, I was on mute' },      // "...hello? are you there?"
    { icon: '\u{1F4CB}', say: "Happy to take that!" }        // a task looking for a volunteer
  ];
  const CALLOUT_SECONDS = 7;

  // The boss's deck. Labels only (no sentences): titles and buzzwords are allowed.
  const svgWrap = (title, inner) => `<svg viewBox="0 0 400 240" class="slide">
    <defs><marker id="ar" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="#222"/></marker></defs>
    <rect width="400" height="240" fill="#fff"/><rect width="400" height="6" fill="#000080"/>
    <text x="20" y="38" font-size="22" font-weight="bold" fill="#000080">${title}</text>${inner}
    <text x="380" y="230" font-size="9" fill="#999" text-anchor="end">CONFIDENTIAL • DRAFT • v14</text></svg>`;
  const SLIDES = [
    svgWrap('Q1 Synergy Roadmap', `
      <circle cx="80" cy="120" r="34" fill="#F2C230" stroke="#222" stroke-width="3"/><circle cx="200" cy="90" r="30" fill="#3CB043" stroke="#222" stroke-width="3"/>
      <circle cx="320" cy="140" r="36" fill="#1F5FBF" stroke="#222" stroke-width="3"/><circle cx="190" cy="190" r="24" fill="#D9342B" stroke="#222" stroke-width="3"/>
      <path d="M110 110 L168 95 M230 100 L286 128 M290 150 L215 185 M168 186 L100 145 M200 120 L195 165" stroke="#222" stroke-width="3" marker-end="url(#ar)"/>
      <text x="64" y="126" font-size="13" font-weight="bold">Q1</text><text x="182" y="96" font-size="11" font-weight="bold">KPIs</text>
      <text x="300" y="146" font-size="12" font-weight="bold">Value</text><text x="178" y="195" font-size="11" font-weight="bold">???</text>`),
    svgWrap('Revenue by Everything', (() => {
      let s = '', a0 = -Math.PI / 2;
      const cols = ['#D9342B', '#F28C1E', '#F2C230', '#3CB043', '#1F5FBF', '#7B3FB5', '#FF2D95'];
      for (let i = 0; i < 30; i++) {
        const a1 = a0 + Math.PI * 2 / 30, p = a => [200 + 80 * Math.cos(a), 140 + 80 * Math.sin(a)];
        const [x0, y0] = p(a0), [x1, y1] = p(a1);
        s += `<path d="M200 140L${x0} ${y0}A80 80 0 0 1 ${x1} ${y1}Z" fill="${cols[i % 7]}" stroke="#fff"/>`;
        a0 = a1;
      }
      return s + '<text x="300" y="80" font-size="11">30 slices</text><text x="300" y="96" font-size="11">(all "Other")</text>';
    })()),
    svgWrap('Leverage Data', `
      <rect x="60" y="70" width="280" height="120" rx="10" fill="#EAF2FF" stroke="#1F5FBF" stroke-width="3"/>
      <text x="200" y="125" font-size="30" font-weight="bold" text-anchor="middle" fill="#1F5FBF">DATA</text>
      <text x="200" y="160" font-size="16" text-anchor="middle" fill="#555">→ leverage →</text>`),
    svgWrap('The Buckets (aligned at a high level)', `
      <line x1="200" y1="55" x2="200" y2="225" stroke="#222" stroke-width="2"/><line x1="40" y1="140" x2="360" y2="140" stroke="#222" stroke-width="2"/>
      <text x="120" y="100" font-size="13" text-anchor="middle">Synergy</text><text x="280" y="100" font-size="13" text-anchor="middle">Alignment</text>
      <text x="120" y="190" font-size="13" text-anchor="middle">Bandwidth</text><text x="280" y="190" font-size="13" text-anchor="middle">Synergy (2)</text>
      <circle cx="292" cy="80" r="8" fill="#D9342B"/><text x="304" y="72" font-size="10">us</text>`),
    svgWrap('Org Chart (current)', `
      <rect x="160" y="55" width="80" height="26" fill="#FFF475" stroke="#222"/><text x="200" y="73" font-size="11" text-anchor="middle">Boss</text>
      ${[40, 130, 220, 310].map((x, i) => `<rect x="${x}" y="130" width="70" height="24" fill="#EEE" stroke="#222"/><text x="${x + 35}" y="146" font-size="10" text-anchor="middle">${['Boss', 'Boss', 'TBD', 'You?'][i]}</text><path d="M200 81 L${x + 35} 130" stroke="#222"/>`).join('')}
      <text x="200" y="200" font-size="11" text-anchor="middle" fill="#888">(subject to change)</text>`),
    svgWrap('Questions?', `<text x="200" y="150" font-size="70" text-anchor="middle">\u{1F64B}</text><text x="200" y="205" font-size="12" text-anchor="middle" fill="#888">(rhetorical)</text>`)
  ];
  // The all-hands deck: stock photos and one word each. Each slide once, like the roadmap.
  const stock = (emoji, word, sub, title = '') => svgWrap(title, `<text x="200" y="130" font-size="96" text-anchor="middle">${emoji}</text>
    <text x="200" y="190" font-size="30" font-weight="bold" text-anchor="middle" fill="#000080" letter-spacing="4">${word}</text>
    <text x="200" y="214" font-size="11" text-anchor="middle" fill="#888">${sub}</text>`);
  const STOCK = [
    // Week 2's all-hands is the new owner's doing (Josh, Nov 8: Day 5 the company was acquired).
    stock('\u{1F91D}', 'SYNERGY 2.0', '(stock photo: two hands, one handshake)', `${Tickets.ACQUIRER} presents`),
    stock('\u{1F9D7}', 'AMBITION', '(not pictured: a harness)'),
    stock('\u{1F9E9}', 'ALIGNMENT', '(one piece missing: you?)'),
    stock('\u{1F305}', 'WELLNESS IS MANDATORY', '(attendance will be taken)'),
    stock('\u{1F6A3}', 'ROW TOGETHER', '(the boat is the company)'),
    stock('\u{1F4B8}', 'BUDGET FREEZE', '(effective immediately)'),
    stock('\u{1F389}', 'Questions?', '(we are out of time)')
  ];
  const ENDED = svgWrap('', `<text x="200" y="120" font-size="64" text-anchor="middle">\u{1F44B}</text>
    <text x="200" y="170" font-size="26" font-weight="bold" text-anchor="middle" fill="#000080">Thanks, everyone!</text>
    <text x="200" y="198" font-size="13" text-anchor="middle" fill="#888">Meeting ended. Click Leave.</text>`);
  // Day 5's all-hands (Josh, Nov 8): the company has been acquired. One slide is YOUR chart from this week, credited to
  // your name, misspelled. Built when the meeting starts, from the dashboards you've saved (a stand-in if none).
  function yourChart(title = 'Our Week 1 Momentum \u{1F4C8}') {
    const dash = Files.list.filter(f => f.kind === 'dash' && f.chart);
    // Friday's final numbers, else Thursday's "our best region" (both highlighted), else Monday's first chart, else your latest.
    const pick = id => dash.filter(x => x.ticketId === id).pop();
    const f = pick('fn5') || pick('h4') || pick('t1') || dash[dash.length - 1];
    const ch = (f && f.chart) || { group: 1, type: 'bar', color: 'blue' };
    const names = f && Array.isArray(f.cols) && f.cols.length ? f.cols.map(c => (c && c.name) || c) : Tickets.FIELDS;
    const field = names[ch.group] || 'Region';
    const LABELS = { Region: ['North', 'South', 'East', 'West'], Status: ['Open', 'Closed'], Year: ['2019', '2020', '2021', '2022', '2023'],
      Client: ['Acme', 'Birch', 'Cobalt', 'Delta', 'Ember'], Dept: ['Sales', 'Finance', 'Mktg', 'IT', 'HR'] };
    const labels = LABELS[field] || ['A', 'B', 'C', 'D'];
    const vals = labels.map((_, i) => 0.45 + ((i * 37 + 11) % 50) / 100);
    const col = (UI.COLORS && UI.COLORS[ch.color]) || '#1F5FBF';
    const x0 = 70, w = 260, base = 190, H = 120, step = w / labels.length;
    let marks = '';
    if (ch.type === 'pie') {
      let a = -Math.PI / 2; const tot = vals.reduce((s, v) => s + v, 0);
      vals.forEach((v, i) => { const b = a + v / tot * Math.PI * 2, p = t => [200 + 62 * Math.cos(t), 128 + 62 * Math.sin(t)];
        const [ax, ay] = p(a), [bx, by] = p(b);
        marks += `<path d="M200 128L${ax.toFixed(1)} ${ay.toFixed(1)}A62 62 0 ${b - a > Math.PI ? 1 : 0} 1 ${bx.toFixed(1)} ${by.toFixed(1)}Z" fill="${col}" opacity="${1 - i * 0.15}" stroke="#fff" stroke-width="2"/>`; a = b; });
    } else if (ch.type === 'line') {
      marks = `<polyline points="${vals.map((v, i) => `${x0 + step * (i + 0.5)},${base - v * H}`).join(' ')}" fill="none" stroke="${col}" stroke-width="4"/>`
        + labels.map((l, i) => `<text x="${x0 + step * (i + 0.5)}" y="${base + 14}" font-size="10" text-anchor="middle">${l}</text>`).join('');
    } else {
      // Your highlight comes along (Day 4's tool): the picked bar keeps its color and gets the gold edge, the rest go gray.
      const top = ch.hi != null ? vals.indexOf(Math.max(...vals)) : -1;
      marks = vals.map((v, i) => `${i === top ? `<rect x="${x0 + step * i + 3}" y="${base - v * H - 3}" width="${step - 6}" height="${v * H + 3}" fill="#FFD34D"/><text x="${x0 + step * (i + 0.5)}" y="${base - v * H - 6}" font-size="14" text-anchor="middle">\u{1F3C6}</text>` : ''}<rect x="${x0 + step * i + 6}" y="${base - v * H}" width="${step - 12}" height="${v * H}" fill="${top >= 0 && i !== top ? '#C9CED6' : col}"/><text x="${x0 + step * (i + 0.5)}" y="${base + 14}" font-size="10" text-anchor="middle">${labels[i]}</text>`).join('');
    }
    const axis = ch.type === 'pie' ? '' : `<line x1="${x0}" y1="${base}" x2="${x0 + w}" y2="${base}" stroke="#333" stroke-width="1.5"/>`;
    return svgWrap(title, `<text x="200" y="58" font-size="12" text-anchor="middle" fill="#333">${(f && f.cols ? 'Headcount' : 'Revenue')} by ${field}</text>${axis}${marks}
      <text x="200" y="222" font-size="13" font-weight="bold" text-anchor="middle" fill="#C0392B">chart by: Yuo \u{1F44F}</text>`);
  }
  // ---------- Day 5: the Q3 Strategic Review (Josh, Nov 9) ----------
  // One slide each, built when the meeting starts from what you did this week (and who you helped), then Kevin from
  // MegaSynergy Holdings takes over the screen with his own deck. Slides are labels only.
  const helped = who => !!Game.stats['w1Helped_' + who];
  const doneT = id => { const t = Work.get(id); return !!t && t.state === 'done'; };
  const miniBars = (vals, col, x0 = 90, base = 190) => vals.map((v, i) => `<rect x="${x0 + i * 58}" y="${base - v}" width="40" height="${v}" fill="${col}"/>`).join('') + `<line x1="${x0 - 10}" y1="${base}" x2="${x0 + vals.length * 58}" y2="${base}" stroke="#333" stroke-width="1.5"/>`;
  // Kevin's slides: their own look (white, magenta), not our blue template.
  const MEGA = '#C2187A';
  const megaWrap = (n, inner) => `<svg viewBox="0 0 400 240" class="slide"><rect width="400" height="240" fill="#fff"/><rect width="400" height="6" fill="${MEGA}"/>${inner}
    <text x="386" y="230" font-size="9" fill="#777" text-anchor="end"><tspan fill="${MEGA}" font-weight="bold">MegaSynergy Holdings</tspan> • Confidential • ${n} / 4</text></svg>`;
  // The MegaSynergy logo: one big chomper, mouth open (Josh's own version, Nov 9: a still picture; magenta with an M,
  // no eyes and no dots), and the little Synergex logo almost inside the mouth.
  function chomperSlide() {
    const cx = 185, cy = 138, r = 68, a = 30 * Math.PI / 180;
    const x = cx + r * Math.cos(a), y1 = cy - r * Math.sin(a), y2 = cy + r * Math.sin(a);
    return megaWrap(3, `<text x="200" y="30" font-size="12" text-anchor="middle" fill="#444">A helpful visualization of the immediate future</text>
      <text x="200" y="46" font-size="12" text-anchor="middle" fill="#444">to quell anxieties</text>
      <path d="M${cx} ${cy}L${x.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 1 0 ${x.toFixed(1)} ${y2.toFixed(1)}Z" fill="${MEGA}" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
      <text x="${cx - 26}" y="${cy - 22}" font-size="34" font-weight="bold" fill="#fff" text-anchor="middle">M</text>
      <g transform="translate(${cx + 44},${cy - 6})"><rect width="12" height="12" rx="2" fill="#0B5FA8"/><text x="6" y="9.5" font-size="9" font-weight="bold" fill="#fff" text-anchor="middle">S</text>
        <text x="15" y="10" font-size="9" font-weight="bold" fill="#0B5FA8">Synergex</text></g>`);
  }
  let REVIEW = [];
  function reviewDeck() {
    const spa = !helped('dana');            // you left Dana's TEST rows in (or never sent the sheet): the board sees the spa
    const EXP = [['Booth rental', '1,800'], ['Video shoot', '1,250'], ['Swag (pens)', '412']].concat(spa ? [['TEST spa day (2 people)', '640'], ['TEST "team offsite" (beach)', '2,150'], ['TEST 40 tacos', '128']] : []);
    return [
      stock('\u{1F4CA}', 'Q3 STRATEGIC REVIEW', '(leadership is watching)'),
      yourChart('We Are Essential \u{1F4AA}'),
      svgWrap('My Regional Rollup (by Morgan)', `${miniBars([70, 95, 55, 80], '#2E8B38')}
        <text x="200" y="212" font-size="11" text-anchor="middle" fill="#888">${doneT('t5') ? 'filters: 1 (Closed is out)' : '(chart pending: see analyst)'}</text>`),
      svgWrap('Leadership Data Requests', `<text x="200" y="130" font-size="60" font-weight="bold" text-anchor="middle" fill="#16A085">3 of 14</text>
        <text x="200" y="165" font-size="14" text-anchor="middle" fill="#555">done ✅</text><text x="200" y="200" font-size="11" text-anchor="middle" fill="#888">(the other 11: in progress since Monday)</text>`),
      svgWrap('Questions from Leadership', `<text x="200" y="125" font-size="64" text-anchor="middle">${helped('sam') ? '\u{1F4A1}' : '\u{1F635}'}</text>
        <text x="200" y="170" font-size="16" font-weight="bold" text-anchor="middle" fill="#27AE60">${helped('sam') ? 'Question 1 of 12: answered' : 'Question 1 of 12: ???'}</text>`),
      svgWrap('Q3 Marketing Expenses', EXP.map(([n, v], i) => { const bad = /^TEST/.test(n); return `<text x="60" y="${72 + i * 24}" font-size="13" fill="${bad ? '#D9342B' : '#222'}" ${bad ? 'font-weight="bold"' : ''}>${n.replace(/"/g, '&quot;')}</text><text x="340" y="${72 + i * 24}" font-size="13" text-anchor="end" fill="${bad ? '#D9342B' : '#222'}">$${v}</text>`; }).join('')),
      svgWrap('VISUAL IMPACT', doneT('t7') ? `${miniBars([60, 100, 75, 120], '#FF2D95', 96, 196)}${[[60, 70], [330, 90], [200, 62], [120, 200], [300, 190]].map(([x, y]) => `<text x="${x}" y="${y}" font-size="20">✨</text>`).join('')}
        <text x="200" y="216" font-size="11" text-anchor="middle" fill="#888">screenshot (1).png</text>` : `<rect x="110" y="70" width="180" height="110" fill="#fff" stroke="#999" stroke-dasharray="5 4"/><text x="200" y="120" font-size="26" text-anchor="middle">❌</text><text x="200" y="150" font-size="12" text-anchor="middle" fill="#888">image001.png not found</text>`),
      megaWrap(1, `<text x="200" y="120" font-size="34" font-weight="bold" text-anchor="middle" fill="${MEGA}">Hello, Synergex \u{1F44B}</text>`),
      megaWrap(2, `<text x="200" y="115" font-size="38" font-weight="bold" text-anchor="middle" fill="${MEGA}">We bought you \u{1F389}</text><text x="200" y="150" font-size="12" text-anchor="middle" fill="#777">(effective immediately)</text>`),
      chomperSlide(),
      megaWrap(4, `<text x="200" y="110" font-size="34" font-weight="bold" text-anchor="middle" fill="${MEGA}">Questions:</text><text x="200" y="160" font-size="44" font-weight="bold" text-anchor="middle" fill="#222">Q1</text>`)
    ];
  }
  // Lines in a script that depend on what you did (`dyn` on a script line; functions don't survive a save, a key does).
  const DYN = {
    morgan: () => (doneT('t5') ? [['MY', 'filter chart', '\u{1F49B}']] : [['my slide', 'is', '...loading', '\u{1F643}']]),
    sam: () => (helped('sam') ? [['great question', '\u{1F60C}'], ['the answer:', 'synergy', '\u{1F4C8}']] : [["I'll know it", 'when I see it', '\u{1F635}']]),
    dana: () => (helped('dana') ? [['expenses:', 'all clean', '✨']] : [['...ignore', 'the spa', '\u{1F62C}']]),
    victor: () => (doneT('t7') ? [['it', 'POPS', '\u{1F680}']] : [['my slide', 'is', 'coming', '\u{1F620}']])
  };
  const deckList = () => (cur && cur.def.deck === 'stock' ? STOCK : cur && cur.def.deck === 'review' ? REVIEW : SLIDES);

  // The "living deck": one slide the meeting exists to improve. Every revision adds something, and it only gets
  // harder to read. v = version number (starts at 14); each step past 14 piles on one more "improvement".
  function iterSlide(v) {
    const L = v - 14;
    const rnd = i => { const x = Math.sin(i * 97.13 + 3.7) * 10000; return x - Math.floor(x); };
    const fs = Math.max(6, 15 - Math.max(0, L - 5) * 2);                  // the text keeps shrinking
    const font = L >= 7 ? 'font-family="Comic Sans MS, cursive"' : '';
    let s = `<svg viewBox="0 0 400 240" class="slide" ${font}><defs><marker id="ar2" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="#222"/></marker>
      <linearGradient id="rb" x1="0" x2="1"><stop offset="0" stop-color="#FFD6E8"/><stop offset="0.5" stop-color="#FFF6B0"/><stop offset="1" stop-color="#C8F0FF"/></linearGradient></defs>
      <rect width="400" height="240" fill="${L >= 3 ? 'url(#rb)' : '#fff'}"/><rect width="400" height="6" fill="#000080"/>`;
    if (L >= 8) s += `<text x="200" y="150" font-size="54" font-weight="bold" fill="#000" opacity="0.07" text-anchor="middle" transform="rotate(-18 200 130)">DRAFT DRAFT</text>`;
    s += `<text x="20" y="36" font-size="${Math.max(9, 22 - L)}" font-weight="bold" fill="#000080">Q3 Strategy${L >= 1 ? ' (REVISED)' : ''}${L >= 6 ? ' (NEW)' : ''}${L >= 9 ? ' (FINAL)' : ''}</text>`;
    const boxes = [['Plan', 40, 100], ['Execute', 160, 100], ['Win', 280, 100]];
    for (let i = 0; i < Math.min(12, Math.max(0, L - 3) * 2); i++) boxes.push(['TBD', 20 + rnd(i) * 320, 60 + rnd(i + 50) * 150]);
    boxes.forEach(([t, x, y], i) => {
      s += `<rect x="${x}" y="${y}" width="80" height="40" rx="6" fill="${['#EAF2FF', '#E9F8EA', '#FFF4D6', '#FFE3E0'][i % 4]}" stroke="#222" stroke-width="2"/>
        <text x="${x + 40}" y="${y + 25}" font-size="${fs}" text-anchor="middle">${t}</text>`;
    });
    s += `<path d="M120 120 L158 120 M240 120 L278 120" stroke="#222" stroke-width="3" marker-end="url(#ar2)"/>`;
    for (let i = 0; i < Math.max(0, L - 6) * 3; i++)                      // arrows from everything to everything
      s += `<path d="M${rnd(i + 9) * 400} ${50 + rnd(i + 19) * 180} L${rnd(i + 29) * 400} ${50 + rnd(i + 39) * 180}" stroke="#222" stroke-width="1.5" marker-end="url(#ar2)"/>`;
    if (L >= 1) s += `<g transform="translate(345 40) rotate(12)"><polygon points="0,-22 6,-8 22,-8 9,2 14,18 0,8 -14,18 -9,2 -22,-8 -6,-8" fill="#D9342B"/><text y="5" font-size="9" fill="#fff" font-weight="bold" text-anchor="middle">NEW!</text></g>`;
    if (L >= 2) s += `<text x="300" y="210" font-size="40">\u{1F4C8}</text><text x="250" y="200" font-size="${fs}" font-weight="bold" fill="#3CB043">Synergy</text>`;
    if (L >= 5) s += `<text x="200" y="175" font-size="34" font-weight="bold" fill="#7B3FB5" stroke="#F2C230" stroke-width="1.5" text-anchor="middle" transform="rotate(-8 200 170)">ALIGNMENT</text>`;
    if (L >= 6) for (let i = 0; i < 6; i++) s += `<text x="20" y="${200 + i * 6}" font-size="5" fill="#666">* see appendix ${i + 1} (appendix not included)</text>`;
    if (L >= 4) s += `<text x="40" y="70" font-size="26">\u{1F680}</text><text x="120" y="80" font-size="22">\u{1F4A1}</text>`;
    if (L >= 10) s += `<text x="200" y="130" font-size="60" text-anchor="middle" opacity="0.6">\u{1F525}</text>`;
    s += `<text x="380" y="230" font-size="9" fill="#999" text-anchor="end">CONFIDENTIAL • DRAFT • v${v}</text></svg>`;
    return s;
  }

  // deck: 'roadmap' = the boss's deck, each slide shown once (it never loops); 'iterate' = the living deck;
  // no deck = no slides at all, just faces.
  let deckPos = 0, deckVer = 14;
  function slideNow() {
    if (!cur || !cur.def.deck) return '';
    if (cur.def.deck === 'iterate') return iterSlide(deckVer);
    const L = deckList();
    return L[Math.min(deckPos, L.length - 1)];
  }
  function nextSlide() {
    if (!cur || !cur.def.deck) return;
    if (cur.def.deck === 'iterate') {
      deckVer++;
      note(`\u{1F4DD} ${Comms.person('boss').name} made some changes (v${deckVer})`);
    } else {
      if (deckPos >= deckList().length - 1) return;      // out of slides: "Questions?" stays up
      deckPos++;
    }
    drawSlide();
  }
  function drawSlide(final = false) {
    if (!rootEl || !rootEl.isConnected || !cur || !cur.def.deck) return;
    const el = rootEl.querySelector('[data-slide]');
    if (!el) return;
    el.innerHTML = final ? ENDED : slideNow();
    el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip');
    const n = rootEl.querySelector('[data-slidenum]');
    if (n) n.textContent = cur.def.deck === 'iterate' ? `(live edits: v${deckVer})` : final || deckPos >= deckList().length - 1 || cur.def.deck === 'review' ? '' : `(slide ${deckPos + 1} of 47)`;
    const pr = rootEl.querySelector('[data-presenter]');
    if (pr) pr.textContent = Comms.person(cur.presenter || cur.def.presenter || 'boss').name;
  }

  // People who join big calls and never speak. Cameras off, names on.
  const CROWD = ['Conf Room 4B', 'iPhone (3)', 'Guest (2)', 'Unknown caller', 'J. Thompson', 'Notetaker Bot', 'Regional Team', 'dial-in user',
    'Brenda K', 'Galaxy S9', 'M. Okafor', 'Guest (2)', 'Phil - OOO', 'Legal', 'Kayla R', 'Conf Room 2A', 'T. Nguyen', 'Bob (driving)',
    'Ops-Shared', 'Recorder', 'R. Silva', 'Guest (7)', 'Marketing Lead', 'Interns!!', 'D. Park', 'call-in (408)', 'Sandra', 'Nobody',
    'Tom (lunch)', 'Facilities', 'S. Ito', 'Guest (9)', 'IT Monitor', 'Lisa M', 'Big Screen', 'Finance-Temp'];
  const YOU = { name: 'You', color: '#5A8F5A', skin: '#F1C79B', hair: '#3B2A1A' };
  const initials = n => n.replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
  const camOn = id => { const c = cur && cur.def.cams; return !c || c.includes(id); };

  const defs = {};        // id -> { id, title, start, len, cast, passcode, state }
  let cur = null;         // the live meeting: { def, joined, muted, callout, timers, ended }
  let rootEl = null;

  function schedule(def) { defs[def.id] = { ...def, state: 'scheduled' }; }
  const isLive = id => !!cur && cur.def.id === id && !cur.ended;
  const isJoinable = id => !!cur && cur.def.id === id && !cur.joined && !cur.ended;

  // ---------- incoming-call card (flashes until you click Join / Answer) ----------
  const card = document.createElement('div');
  card.id = 'incoming';
  OS.stage.appendChild(card);
  card.addEventListener('click', e => {
    if (e.target.closest('[data-x]')) { card.classList.remove('show'); Sound.click(); return; }
    if (e.target.closest('[data-join]')) { Sound.unlock(); if (cur) join(cur.def.id); }
  });
  function showCard(d) {
    // A call says who's calling (Josh, Nov 8: "doesn't say it's from the boss"): "Incoming call from Boss", then the title.
    const caller = Comms.person((d.cast && d.cast[0]) || 'boss');
    card.innerHTML = `<div class="ic-head">${UI.head(caller, { size: 54 })}</div>
      <div class="ic-text"><div class="ic-label">${d.call ? '\u{1F4DE} Incoming call from' : '\u{1F4F9} Meeting started'}</div>${d.call ? `<b>${caller.name}</b><div class="ic-sub">${d.title}</div>` : `<b>${d.title}</b>`}
      ${d.passcode ? '<div class="ic-hint">\u{1F512} needs the passcode from the invite</div>' : ''}</div>
      <button class="ic-join" data-join>${d.call ? '\u{1F4DE} Answer' : '\u{1F4F9} Join Meeting'}</button><button class="ic-x" data-x>✕</button>`;
    card.classList.toggle('call', !!d.call);
    card.classList.add('show');
    if (typeof Focus !== 'undefined') Focus.interrupt();   // a call or meeting breaks your focus (js/focus.js)
    if (d.call) startRing(d);
  }
  // A call rings and keeps ringing (Josh, Nov 8: one ding didn't feel like it rang) until you answer, close the card,
  // or it's missed.
  let ringTimer = null;
  function stopRing() { clearInterval(ringTimer); ringTimer = null; }
  function startRing(d) {
    stopRing();
    Sound.ring();
    ringTimer = setInterval(() => {
      if (!cur || cur.def !== d || cur.joined || cur.ended || !card.classList.contains('show') || Game.over) return stopRing();
      Sound.ring();
    }, 2000);
  }

  // ---------- the tiny pop-out call window (shown while the call is minimized) ----------
  const mini = document.createElement('div');
  mini.id = 'meet-mini';
  mini.title = 'Double-click to return to the call';
  mini.innerHTML = '<div class="mm-head"></div><div class="mm-bar"><span class="mm-title"></span><span class="mm-mic"></span></div><div class="mm-tut"></div>';
  OS.stage.appendChild(mini);
  mini.addEventListener('dblclick', () => { Sound.unlock(); OS.open('meeting'); });
  mini.addEventListener('pointerdown', e => {
    const sx = e.clientX, sy = e.clientY, ox = mini.offsetLeft, oy = mini.offsetTop;
    mini.setPointerCapture(e.pointerId);
    const move = ev => {
      mini.style.left = Math.max(0, Math.min(OS.W - 220, ox + (ev.clientX - sx) / OS.scale)) + 'px';
      mini.style.top = Math.max(0, Math.min(OS.H - 36 - 130, oy + (ev.clientY - sy) / OS.scale)) + 'px';
      mini.style.right = 'auto';
    };
    const up = () => { mini.removeEventListener('pointermove', move); mini.removeEventListener('pointerup', up); };
    mini.addEventListener('pointermove', move);
    mini.addEventListener('pointerup', up);
  });
  function showMini() {
    if (!cur || !cur.joined || cur.ended) return;
    mini.querySelector('.mm-title').textContent = cur.def.title;
    if (!mini.querySelector('.mm-head').innerHTML) mini.querySelector('.mm-head').innerHTML = UI.head(Comms.person('boss'), { size: 64 });
    drawMiniMic();
    mini.classList.add('show');
  }
  function hideMini() { mini.classList.remove('show'); }
  function drawMiniMic() { if (cur) mini.querySelector('.mm-mic').textContent = cur.muted ? '\u{1F507}' : '\u{1F3A4}'; }

  // ---------- lifecycle (driven by the clock) ----------
  OS.onMinute(m => {
    Object.values(defs).forEach(d => {
      if (d.state === 'scheduled' && m >= d.start) start(d);
      // A call rings a little longer before it counts as missed (8 game minutes, about 13 s; Josh, Nov 8).
      if (d.state === 'live' && cur && cur.def === d && !cur.joined && m === d.start + (d.call ? 8 : 5) && !d.scripted) noShow(d);
      // the meeting doesn't end while the boss is waiting on your answer
      // (the tutorial meeting waits until you've answered once)
      if (d.state === 'live' && m >= d.start + d.len && !(cur && cur.def === d && (cur.callout || (d.patient && cur.joined && (cur.tutStep || 0) < 3)))) {
        // Never cut someone off mid-sentence (Josh, Nov 6): stop new lines, let the current one finish, then wrap up.
        // (It runs a little late. Meetings do.)
        if (cur && cur.def === d && cur.joined && !cur.ended && !d.scripted) {
          cur.wrapping = true;
          if (Date.now() < (cur.talkUntil || 0) + 400) return;
        }
        end(d);
      }
    });
  });

  function start(d) {
    if (cur && !cur.ended) end(cur.def);
    if (OS.isOpen('meeting')) OS.close('meeting');
    d.state = 'live';
    deckPos = 0;                                        // every deck starts on its first slide
    if (d.deck === 'review') REVIEW = reviewDeck();
    cur = { def: d, joined: false, muted: true, cam: true, callout: null, timers: [], ended: false };
    Game.emit('meetingState');
    if (!d.call) Sound.alert();                         // a call rings instead (showCard)
    OS.flashTab('calendar');
    showCard(d);
  }

  function noShow(d) {
    if (d.call) {                                       // a missed call just... ends. He'll remember.
      const who = (d.cast && d.cast[0]) || 'boss';
      stopRing();
      Game.stat('missedCalls');
      Game.stats['callback_' + who] = 1;                // calling them back from Quack is welcome (QuackApp huddle)
      Comms.quack(who, [['\u{1F4DE}', '??', 40], ['call me back', 50]], { onShown: () => Game.adjust('synergy', -6, 'missed call') });
      end(d);
      return;
    }
    Game.stat('lateMeetings');
    Comms.quack('boss', [['??', 40], ['meeting', 60, d.title, 40]], { onShown: () => Game.adjust('synergy', -8, 'no-show') });
  }

  // "Got a sec?" = an immediate call full of questions that could have been an email.
  // scripted: a call someone else drives (the Boss's Day 1 welcome call, js/onboard.js): the same window and pop-out,
  // but no random talk or questions, no time limit, no missed-call penalty; Meeting.tut() shows the step, hangup() ends it.
  // muteOnly (Day 1's "got a sec?" call; Josh, Nov 9): every question wants the same answer, "Sorry, I was on mute".
  function call({ title = 'Boss', questions = 4, scripted = false, muteOnly = false } = {}) {
    if (cur && !cur.ended) return;                    // already in something
    const d = { id: 'call' + OS.minutes, title, start: OS.minutes, len: scripted ? 9999 : 15, cast: ['boss'], call: true, questions, scripted, muteOnly, state: 'scheduled' };
    defs[d.id] = d;
    start(d);
  }

  async function join(id) {
    if (!cur || cur.def.id !== id || cur.ended) return;
    if (cur.joined) { OS.open('meeting'); return; }
    const d = cur.def;
    if (d.passcode && !(await askPasscode(d))) return;
    if (!cur || cur.def !== d || cur.ended) return;
    cur.joined = true;
    card.classList.remove('show');
    Game.stat('meetings');
    if (OS.minutes <= d.start + 2) Game.adjust('synergy', 3, 'on time');
    else { Game.adjust('synergy', -2, 'late'); Game.stat('lateJoins'); }
    startLoops();
    Game.emit('meetingState');
    OS.open('meeting');
  }

  // Passcodes live in the invite (email + calendar) and its sticky. Typing works; so does copying it there (click it,
  // or highlight + right-click ▸ Copy) and pasting here (Ctrl+V, or right-click ▸ Paste: js/clip.js).
  function askPasscode(d) {
    return new Promise(resolve => {
      OS.dialog({
        title: d.title, width: 360, buttons: [],
        build(body, done) {
          body.innerHTML = `<div class="pw"><div class="pw-intro">\u{1F512} This meeting requires a <b>passcode</b>.<br><small>It's in the invite. Click it there to copy, then paste it here (Ctrl+V or right-click ▸ Paste).</small></div>
            <label>Passcode <input class="pc-in" autocomplete="off" spellcheck="false"></label><div class="pw-err"></div>
            <div class="pw-btns"><button class="bevel-btn pc-ok">Join</button> <button class="bevel-btn pc-no">Cancel</button></div></div>`;
          const inp = body.querySelector('.pc-in');
          const go = () => {
            if (inp.value.replace(/\D/g, '') === d.passcode.replace(/\D/g, '')) { done(); resolve(true); return; }
            Sound.error(); Game.stat('wrongPasscodes');
            body.querySelector('.pw-err').textContent = 'Incorrect passcode.';
            inp.value = '';
          };
          inp.addEventListener('keydown', e => {
            e.stopPropagation();
            const k = e.key.toLowerCase();
            if ((e.ctrlKey || e.metaKey) && k === 'v' && Clip.getText()) { e.preventDefault(); inp.value = Clip.getText(); Sound.click(); return; }
            if ((e.ctrlKey || e.metaKey) && k === 'c') { const s = inp.value.slice(inp.selectionStart, inp.selectionEnd); if (s) { e.preventDefault(); Clip.copyText(s); } return; }
            if (e.key === 'Enter') go(); else if (!['Control', 'Meta', 'Shift'].includes(e.key)) Sound.clack();
          });
          body.querySelector('.pc-ok').addEventListener('click', go);
          body.querySelector('.pc-no').addEventListener('click', () => { done(); resolve(false); });
          setTimeout(() => inp.focus(), 50);
        }
      });
    });
  }

  function end(d) {
    d.state = 'done';
    card.classList.remove('show');
    stopRing();
    if (!Game.over && !d.call) CalendarApp.add({ day: Math.min(4, CalendarApp.TODAY + 1), start: d.start, end: d.start + d.len, title: 'Follow-up: ' + d.title, kind: 'meeting' });
    if (!Game.over && d.call && !d.scripted && cur && cur.joined) {
      // ...and then he thanks you for listening (Josh, Nov 11).
      OS.after(3, () => Comms.email({ from: 'boss', subj: 'thanks for listening \u{1F64F}', body: [['thanks for', 'the listening ear', '\u{1F64F}'], [70, 'needed that', 40], [50, 'thx', 30]] }));
      Game.stat('callsTaken');
    }
    if (!cur || cur.def !== d) return;
    cur.timers.forEach(clearTimeout);
    if (cur.callout) clearTimeout(cur.callout.timer);
    cur.callout = null;
    if (cur.killGo) cur.killGo();
    if (!cur.joined) { cur = null; Game.emit('meetingState'); return; }
    cur.ended = true;
    // A scripted call keeps its pop-out (his face, talking) until the hang-up tone (Josh, Nov 6: it vanished first,
    // then you heard him say goodbye and hang up).
    if (!d.scripted) hideMini();
    const bye = Sound.speak('boss', { syllables: 4, vol: vol() }) || 0.8;
    setTalking('boss', bye);
    if (d.scripted) tut('\u{1F44B}');
    bubble('boss', d.call ? [['ok', 'thanks!', '\u{1F44B}']] : [["that's", 'all', 'thanks everyone', '\u{1F44B}']], 6000);
    // The hang-up tone plays once he's done talking; a scripted call's window goes away on that same beat (Josh, Nov 6).
    // The "meeting has ended" screen waits until he's done saying goodbye and the tone has played (Josh, Nov 7: it
    // came up while people were still talking).
    const toneAt = Math.max(900, bye * 1000 + 150);
    setTimeout(() => {
      Sound.meetEnd();
      if (d.scripted && cur && cur.def === d && cur.ended) { cur = null; OS.close('meeting'); hideMini(); Game.emit('meetingState'); }
    }, toneAt);
    setTimeout(() => { if (cur && cur.def === d && cur.ended) { cur.endShown = true; drawEnded(); } }, toneAt + 700);
    if (!d.call) drawSlide(true);
    clearTimeout(cur.camTimer);
    OS.flashTab('meeting');
    Game.emit('meetingState');
  }

  function leave() {
    if (!cur || !cur.ended) {
      Sound.error();
      Game.stat('leaveAttempts');
      note('Leaving early is not an option for this meeting.');
      bubble('boss', [['?', 50]]);
      return;
    }
    Sound.thunk();
    cur = null;
    OS.close('meeting');
    Game.emit('meetingState');
  }

  const vol = () => (OS.isVisible('meeting') ? 0.15 : 0.05);
  // Timers wait while the game is paused (Esc menu).
  const later = (fn, ms) => { if (!cur) return; const run = () => { if (Game.paused) { cur && cur.timers.push(setTimeout(run, 400)); return; } if (cur && !cur.ended && !Game.over) fn(); }; cur.timers.push(setTimeout(run, ms)); };
  // One voice at a time (Josh, Nov 8: people talked over each other too much). A one-off line (the unmuted swear,
  // the camera nag, chips and "ahem", reactions) waits until whoever is talking is done; if that takes longer than
  // maxWait it's skipped. fn says the line and returns how long it talks (seconds). The crosstalk gag (missHand) and
  // the welcome waves overlap on purpose and don't use this.
  const busyMs = () => (cur ? (cur.talkUntil || 0) - Date.now() : 0);
  const spoke = dur => { if (cur) cur.talkUntil = Math.max(cur.talkUntil || 0, Date.now() + (dur || 1) * 1000); };
  function whenQuiet(fn, maxWait = 5000) {
    if (!cur) return;
    const t0 = Date.now();
    const go = () => {
      if (!cur || cur.ended || Game.over) return;
      const b = busyMs();
      if (b > 0) { if (Date.now() - t0 + b <= maxWait) later(go, b + 300); return; }
      spoke(fn());
    };
    go();
  }

  // What people say in meetings: squiggles with business emoji (Josh, Nov 6: "lots of business-looking emojis
  // talking about progress"). At an all-hands (a crowd), the Boss and execs go big: profits, buildings, rockets.
  const BIZ = ['\u{1F4C8}', '\u{1F4CA}', '\u{1F4BC}', '\u{1F3AF}', '\u{1F91D}', '\u{1F4A1}', '✅', '\u{1F4C5}', '⏰', '\u{1F4AF}', '\u{1F525}', '➡️', '\u{1F4CB}', '\u{1F504}'];
  const BIG = ['\u{1F4B0}', '\u{1F4B8}', '\u{1F3E2}', '\u{1F3D9}️', '\u{1F680}', '\u{1F4C8}', '\u{1F30D}', '\u{1F3C6}', '\u{1F984}', '\u{1F48E}', '\u{1F6E5}️', '\u{1F4AA}'];
  function bizLine(who, allHands) {
    const pool = allHands && ['boss', 'victor'].includes(who) ? BIG : BIZ;
    const e = () => pool[Math.floor(Math.random() * pool.length)];
    const sq = () => 30 + Math.random() * 60;
    const shapes = [() => [[sq(), e(), sq()]], () => [[e(), e(), sq()]], () => [[sq(), e()], [sq(), e(), e()]], () => [[e(), '➡️', e()]], () => [[sq(), sq()]]];
    const pick = allHands && pool === BIG ? shapes.slice(0, 4) : shapes;
    return pick[Math.floor(Math.random() * pick.length)]();
  }

  // Set lines, timed from when you join: { at: ms, who, body, ms (bubble time), slide (go to slide n), guest (the
  // guest tile pops in), fn }. Only for meetings that have them (def.script); everyone else talks at random.
  function runScript(lines) {
    lines.forEach(s => later(() => {
      if (s.presenter) cur.presenter = s.presenter;        // whose turn it is (the "is presenting" label)
      if (s.slide != null) { deckPos = s.slide; drawSlide(); }
      if (s.guest) showGuest();
      if (s.note) note(s.note);
      if (s.who) {
        const dur = s.who === 'stapley' ? (Sound.pop(), 1) : (Sound.speak(s.who, { syllables: s.syl || 4, mood: s.mood || 0, vol: Math.max(vol(), 0.1) }) || 1);
        spoke(dur); if (s.who !== 'stapley') setTalking(s.who, dur);
        bubble(s.who, s.dyn && DYN[s.dyn] ? DYN[s.dyn]() : s.body, s.ms || 4200);
      }
      if (s.fn) s.fn();
    }, s.at));
  }
  // A guest who isn't a coworker (Day 4: Stapley). Their tile is in the grid from the start, hidden until they pop in.
  function showGuest() {
    if (cur) cur.guestIn = true;
    const t = rootEl && rootEl.isConnected && rootEl.querySelector('.tile.guest');
    if (t) { t.classList.add('in'); t.classList.remove('wave'); void t.offsetWidth; t.classList.add('wave'); }
  }

  function startLoops() {
    if (cur.def.scripted) return;                       // someone else does the talking (Meeting.talk / tut)
    const talkers = cur.def.talkers;
    let turn = 0;
    const talk = () => {
      if (cur.wrapping) return;                          // time's up: whoever is talking finishes, then goodbye
      if (busyMs() > 0) { later(talk, busyMs() + 400); return; }    // someone's one-off line is still going
      if (!cur.callout) {
        const cast = cur.def.cast;
        // Big calls: the same two people talk to each other the whole time. Everyone else is a name on a tile.
        const who = talkers ? talkers[turn++ % talkers.length]
          : Math.random() < 0.55 && cast.includes('boss') ? 'boss' : cast[Math.floor(Math.random() * cast.length)];
        const dur = Sound.speak(who, { syllables: 3 + Math.floor(Math.random() * 6), vol: vol(), question: Math.random() < 0.2 });
        setTalking(who, dur);
        cur.talkUntil = Date.now() + dur * 1000;
        if (Math.random() < 0.75) bubble(who, bizLine(who, !!(cur.def.crowd || cur.def.bigTalk)));
        later(talk, dur * 1000 + 500 + Math.random() * 1200);
      } else later(talk, 800);
    };
    const isCall = cur.def.call;
    // Now and then someone forgets they're unmuted (Josh, Nov 6): a comic-strip expletive mid-meeting, an awkward
    // pause, then "sorry, was I unmuted?". At most once a meeting; never in the gentle first one.
    const unmuted = () => {
      if (cur.wrapping) return;
      const cast = cur.def.cast.filter(w => w !== 'boss' && (!talkers || talkers.includes(w)));
      if (!cast.length) return;
      const who = cast[Math.floor(Math.random() * cast.length)];
      whenQuiet(() => {
        bubble(who, [['#!', '#!']], 2600);
        setTalking(who, 0.8);
        Game.stat('heardSwear');
        // The awkward pause, then the apology (it holds the floor, so nobody talks over the pause).
        later(() => { bubble(who, [['sorry', 'was I', 'unmuted?', '\u{1F62C}']], 3800); spoke(Sound.speak(who, { syllables: 4, vol: vol() })); }, 3000);
        return Math.max(3.2, Sound.speak(who, { syllables: 2, vol: vol() }) || 0);
      }, 8000);
    };
    const begin = () => {
      if (cur.def.host) { note('✋ You\'re the host: click whoever raises a hand.'); later(hostHand, 3000); }
      else if (!cur.def.script) later(talk, cur.def.patient ? 3500 : 600);
      if (cur.def.script) runScript(cur.def.script);       // a meeting with set lines (Day 4's Stapley intro, Day 5's all-hands)
      if (!cur.def.patient && !cur.def.script && Math.random() < 0.35) later(unmuted, 15000 + Math.random() * 25000);
      if (cur.def.deck && !cur.def.script) { const flip = () => { nextSlide(); later(flip, 9000 + Math.random() * 4000); }; later(flip, 9000); }
      if (cur.def.callouts !== false) {
        const callout = () => { if (cur.wrapping) return; startCallout(); later(callout, (isCall ? 6000 : 11000) + Math.random() * (isCall ? 2000 : 6000)); };
        later(callout, isCall ? 2500 : cur.def.patient ? 4500 : 5500);
      }
    };
    if (cur.def.patient) {
      // The first meeting is the meetings tutorial (Josh, Nov 6). Everyone waves hello to the new hire first.
      const boss = (body, ms = 7000) => { bubble('boss', body, ms); Sound.speak('boss', { syllables: 5, mood: 1, vol: Math.max(vol(), 0.12) }); };
      const HI = [['\u{1F44B}', 'welcome!'], ['\u{1F44B}', 'hi!!'], ['\u{1F44B}', 'hey new person!'], ['\u{1F44B}\u{1F44B}', 'hello!']];
      cur.def.cast.forEach((who, i) => later(() => {
        bubble(who, [HI[i % HI.length]], 4200);
        setTalking(who, 0.7);
        Sound.speak(who, { syllables: 2, mood: 1, vol: Math.max(vol(), 0.1) });
      }, 700 + i * 900));
      const t1 = 700 + cur.def.cast.length * 900 + 900;
      // Step 1: unmute. It waits for you.
      later(() => {
        // The Boss says each step himself; no step bar repeating him (Josh, Nov 6).
        boss([['first:', 'unmute', '\u{1F3A4}'], ['bottom left', '\u{1F447}', 40]]);
        let asks = 0;
        const wait = () => {
          if (!cur.muted) {
            // Then a normal meeting (Josh, Nov 6: the interview already taught meetings).
            boss([['\u{1F44D}', 'we can', 'hear you!']], 4000);
            cur.tutStep = 3;
            later(begin, 2600);
            return;
          }
          if (++asks % 20 === 0) boss([['still', 'muted', '\u{1F507}', '?'], ['bottom left', '\u{1F447}', 40]], 5000);
          later(wait, 500);
        };
        later(wait, 500);
      }, t1);
    } else begin();
    // Camera off? Sometimes the boss notices, and he wants it ON.
    if (cur.def.cast.includes('boss') && !talkers) {
      const camCheck = () => { if (!cur.cam && !cur.callout && Math.random() < 0.7) camNag(); later(camCheck, 15000 + Math.random() * 10000); };
      later(camCheck, 12000);
    }
    if (!isCall && !talkers) later(() => {         // a coworker is unmuted and eating chips
      const who = cur.def.cast.find(x => x !== 'boss') || 'lee';
      whenQuiet(() => {
        Sound.crunch();
        bubble(who, [['\u{1F35F}', '*crunch*']]);
        setTalking(who, 1.2);
        later(() => { spoke(Sound.speak('boss', { syllables: 2, mood: -1, vol: vol() })); bubble('boss', [['ahem', 40]]); }, 1400);
        Game.stat('crunches');
        return 2.4;                                      // the crunch and the "ahem" after it
      }, 10000);
    }, 16000 + Math.random() * 6000);
  }

  // ---------- hosting (Day 9: the Boss is out, you run the standup; the People trial, CAREERS.md 3) ----------
  // Someone raises a hand. Click their tile and they talk. The wrong tile: "uh, I had nothing". Too slow: two people
  // talk over each other. Nobody talks unless you pick them (the silence is the joke).
  const HAND_MS = 7000;
  function hostHand() {
    if (!cur || cur.wrapping || cur.ended) return;
    const pool = cur.def.cast.filter(w => !cur.hand || w !== cur.hand.who);
    const who = pool[Math.floor(Math.random() * pool.length)];
    cur.hand = { who };
    bubble(who, [['✋']], HAND_MS);
    Sound.pop();
    const tile = rootEl && rootEl.isConnected && rootEl.querySelector(`.tile[data-who="${who}"]`);
    if (tile) tile.classList.add('hand');
    if (!OS.isFocused('meeting')) OS.flashTab('meeting');
    cur.hand.timer = setTimeout(missHand, HAND_MS);
    cur.timers.push(cur.hand.timer);
  }
  function clearHand() {
    if (!cur || !cur.hand) return;
    clearTimeout(cur.hand.timer);
    const tile = rootEl && rootEl.isConnected && rootEl.querySelector(`.tile[data-who="${cur.hand.who}"]`);
    if (tile) tile.classList.remove('hand');
    cur.hand = null;
  }
  function missHand() {
    if (!cur || !cur.hand || cur.ended || Game.over) return;
    if (Game.paused) { cur.hand.timer = setTimeout(missHand, 500); cur.timers.push(cur.hand.timer); return; }
    const a = cur.hand.who, b = cur.def.cast.find(w => w !== a);
    clearHand();
    Game.stat('hostMissed');
    Game.adjust('synergy', -3, 'crosstalk');
    bubble(a, [['so', 'I was', 'gonna say', 40]], 2600); bubble(b, [['sorry', 'go ahead', 40]], 2600);
    setTalking(a, 1.4); setTalking(b, 1.4);
    Sound.speak(a, { syllables: 4, vol: vol() }); Sound.speak(b, { syllables: 4, vol: vol() });
    later(hostHand, 5000 + Math.random() * 2000);
  }
  function pickTile(who) {
    if (!cur || cur.ended || !cur.joined || !cur.def.host || who === 'you') return;
    Sound.unlock();
    if (cur.muted) { Sound.error(); note('\u{1F507} Unmute to run the meeting.'); return; }
    if (!cur.hand) { Sound.error(); bubble(who, [['?', 40]], 1600); return; }
    if (cur.hand.who === who) {
      clearHand();
      Game.stat('hostPicks');
      Game.adjust('synergy', 2, 'go ahead');
      Career.lean('people', 4);                       // a trial task: it counts double
      bubble('you', [['\u{1F449}', 'go ahead', Comms.person(who).name]], 1800);
      const dur = Sound.speak(who, { syllables: 4 + Math.floor(Math.random() * 4), vol: vol() });
      later(() => { setTalking(who, dur); bubble(who, bizLine(who, false), dur * 1000 + 800); }, 900);
      later(hostHand, dur * 1000 + 3000 + Math.random() * 2500);
    } else {
      Game.stat('hostWrong');
      Game.adjust('synergy', -2, 'wrong person');
      bubble(who, [['uh', 'I had', 'nothing', '\u{1F605}']], 2400);
      Sound.speak(who, { syllables: 3, mood: -1, vol: vol() });
    }
  }

  function camNag() {
    if (!cur || cur.camTimer) return;
    if (busyMs() > 0) return;                       // someone's talking: he'll notice next time
    const dur = Sound.speak('boss', { syllables: 4, mood: -1, question: true, vol: Math.max(vol(), 0.12) });
    spoke(dur);
    setTalking('boss', dur);
    bubble('boss', [['@You', '\u{1F4F7}', '?']], 5000);
    note('\u{1F4F7} The boss would like to see your face.');
    Game.stat('cameraNags');
    cur.camTimer = setTimeout(function check() {
      if (!cur) return;
      if (Game.paused) { cur.camTimer = setTimeout(check, 500); return; }
      cur.camTimer = null;
      if (cur.cam || cur.ended) return;
      Game.adjust('synergy', -4, 'camera off');
      spoke(Sound.speak('boss', { syllables: 3, mood: -1, vol: Math.max(vol(), 0.14) }));
      bubble('boss', [['\u{1F620}', '\u{1F4F7}', 'ON', '!']], 4000);
      if (rootEl && rootEl.isConnected) { const a = rootEl.querySelector('.meet-app'); if (a) { a.dataset.anger = 2; setTimeout(() => { if (a.isConnected && !(cur && cur.callout)) a.dataset.anger = 0; }, 3000); } }
    }, 6000);
  }
  function toggleCam() {
    Sound.unlock();
    if (!cur || cur.ended) return;
    cur.cam = !cur.cam;
    Sound.click();
    if (cur.cam && cur.camTimer) {                  // turned it on when asked
      clearTimeout(cur.camTimer); cur.camTimer = null;
      Game.adjust('synergy', 1, 'there you are');
      later(() => { Sound.toot(); bubble('boss', [['\u{1F44D}', 40]]); }, 700);
    }
    drawCam();
  }
  function drawCam() {
    if (!rootEl || !rootEl.isConnected || !cur) return;
    const b = rootEl.querySelector('[data-cam]');
    if (!b) return;
    b.classList.toggle('off', !cur.cam);
    b.innerHTML = cur.cam ? '\u{1F4F7} Camera on' : '\u{1F6AB} Camera off';
    const sz = cur.def.crowd ? 40 : 74;
    rootEl.querySelector('.tile.you .tile-head').innerHTML = cur.cam ? UI.head(YOU, { size: sz }) : `<div class="cam-off">You</div>`;
  }

  function note(t) {
    // The tutorial meeting shows its steps big and bright, and they stay up.
    const tut = rootEl && rootEl.isConnected && rootEl.querySelector('[data-tut]');
    if (tut) { tut.textContent = t; tut.classList.remove('pop'); void tut.offsetWidth; tut.classList.add('pop'); return; }
    const el = rootEl && rootEl.isConnected && rootEl.querySelector('[data-note]');
    if (el) { el.textContent = t; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  }

  function startCallout() {
    if (!cur || cur.callout || !cur.joined) return;
    const isCall = cur.def.call;
    if (isCall && (cur.asked || 0) >= cur.def.questions) return;
    // Someone's mid-sentence: he waits for them to finish, then says your name.
    if (busyMs() > 0) { if (!cur.calloutWait) { cur.calloutWait = true; later(() => { cur.calloutWait = false; startCallout(); }, busyMs() + 300); } return; }
    cur.asked = (cur.asked || 0) + 1;
    drawMic();
    const want = cur.def.muteOnly ? CANNED[2] : CANNED[Math.floor(Math.random() * CANNED.length)];
    const dur = Sound.speak('boss', { syllables: 5, question: true, vol: Math.max(vol(), 0.12) });
    spoke(dur);
    setTalking('boss', dur);
    // On a 1:1 call the questions are spectacularly unimportant.
    const DUMB = [['quick question', 40], ['did you get', 'my email?'], ['which folder', 'is it in?'], ['can you', 'see my screen?'],
      ['what time', 'is it?'], ['is the printer', 'fixed?'], ['executive-ready', 'KPI?'], ['which', 'bucket?'], ['did you eat', 'the cake?'], ['is this', 'on mute?']];
    const words = isCall ? DUMB[(cur.asked * 3 + OS.minutes) % DUMB.length] : ['@You'];
    const patient = cur.def.patient;
    bubble('boss', [words.concat([want.icon, '?'])], patient ? 60000 : CALLOUT_SECONDS * 1000);
    cur.callout = { want, timer: patient ? setTimeout(gentle, 9000) : setTimeout(missCallout, CALLOUT_SECONDS * 1000) };
    Sound.alert();
    if (!OS.isFocused('meeting')) {
      OS.flashTab('meeting');
      cur.killGo = OS.toast(`\u{1F4F9}<div><b>Boss said your name</b><br>in the meeting! ${want.icon}</div>`, { buttons: [{ label: 'Go!', fn: () => OS.open('meeting') }], onClick: () => OS.open('meeting'), timeout: CALLOUT_SECONDS * 1000, cls: 'urgent' });   // the whole notice opens it (Josh, Nov 11)
    }
    drawCallout();
  }

  function endCallout() {
    if (!cur || !cur.callout) return;
    clearTimeout(cur.callout.timer);
    cur.callout = null;
    if (cur.killGo) { cur.killGo(); cur.killGo = null; }
    mini.classList.remove('angry');
    if (rootEl && rootEl.isConnected) { const a = rootEl.querySelector('.meet-app'); if (a) a.dataset.anger = 0; }
    drawCallout();
    // The tutorial's last step, after your first answer.
    if (cur.def.patient && cur.tutStep === 2) {
      cur.tutStep = 3;
      later(() => whenQuiet(() => {
        bubble('boss', [['\u{1F44D}', "that's it!"], ['you can', 'minimize me', '↘️'], ['click', 'Leave', 'at the end', '\u{1F44B}']], 8000);
        return Sound.speak('boss', { syllables: 6, mood: 1, vol: Math.max(vol(), 0.12) });
      }, 15000), 1800);
    }
    // A call ends once he's run out of questions.
    if (cur.def.call && (cur.asked || 0) >= cur.def.questions) {
      const d = cur.def;
      setTimeout(() => { if (cur && cur.def === d && !cur.ended) end(d); }, 3500);
    }
  }

  // No answer? The boss doesn't move on. He asks again, louder and angrier, until you respond.
  // (The meeting can't end while he's waiting on you.)
  const NAG = [
    [['@You', '?'], 0],
    [['@You', '??', 40], -1],
    [['HELLO?', '@You', '?!'], -1],
    [['@YOU', '!!!', 30], -1],
    [['\u{1F620}', '@YOU', '?!?!'], -1]
  ];
  // The first meeting: no clock, no penalty. He just reminds you, kindly.
  function gentle() {
    if (!cur || !cur.callout || cur.ended || Game.over) return;
    if (Game.paused) { cur.callout.timer = setTimeout(gentle, 500); return; }
    const c = cur.callout;
    bubble('boss', [['take', 'your time', '\u{1F642}'], [c.want.icon, '?']], 8000);
    spoke(Sound.speak('boss', { syllables: 3, mood: 1, vol: Math.max(vol(), 0.12) }));
    note(cur.muted ? `\u{1F449} Unmute first, then click ${c.want.icon}.` : `\u{1F449} Click the ${c.want.icon} button.`);
    c.timer = setTimeout(gentle, 9000);
  }
  function missCallout() {
    if (!cur || !cur.callout || cur.ended || Game.over) return;
    if (Game.paused) { cur.callout.timer = setTimeout(missCallout, 500); return; }
    const c = cur.callout;
    c.level = Math.min(NAG.length - 1, (c.level || 0) + 1);
    if (c.level === 1) Game.stat('missedCallouts');
    Game.adjust('synergy', -3, c.level >= 3 ? 'everyone is staring' : 'still waiting...');
    const [words] = NAG[c.level];
    const dur = Sound.speak('boss', { syllables: 3 + c.level, mood: -1, question: true, vol: Math.min(0.3, 0.14 + c.level * 0.04) });
    spoke(dur);
    setTalking('boss', dur);
    bubble('boss', [words.concat([c.want.icon])], 5000);
    Sound.alert();
    mini.classList.add('angry');
    if (rootEl && rootEl.isConnected) rootEl.querySelector('.meet-app').dataset.anger = c.level;
    if (!OS.isFocused('meeting')) {
      OS.flashTab('meeting');
      if (cur.killGo) cur.killGo();
      cur.killGo = OS.toast(`\u{1F4F9}<div><b>The boss is still waiting</b><br>${c.want.icon} ${'!'.repeat(c.level)}</div>`, { buttons: [{ label: 'Go!', fn: () => OS.open('meeting') }], timeout: 5000, cls: 'urgent' });
    }
    c.timer = setTimeout(missCallout, 4500);
  }

  function respond(c) {
    Sound.unlock();
    if (!cur || cur.ended || !cur.joined) return;
    if (cur.hostMuted) { Sound.error(); bubble('you', [['(muted by host)', 40]]); return; }
    if (cur.muted) {
      Sound.error();
      const who = cur.def.cast.find(x => x !== 'boss') || 'pat';
      bubble(who, [['\u{1F507}', 'mute!']]);
      bubble('you', [['(muted)', 40]]);
      Game.stat('mutedReplies');
      Game.adjust('synergy', -3, "you're on mute");
      return;
    }
    Sound.speak('lee', { syllables: 3, vol: 0.16 });
    bubble('you', [[c.icon, c.say]]);
    setTalking('you', 0.9);
    if (!cur.callout) { Game.stat('cannedUnprompted'); spam(); return; }
    if (cur.callout.want === c) {
      const lvl = cur.callout.level || 0;
      endCallout();
      Game.stat('callouts');
      // Synergy only (Josh, Nov 9: Impact comes from deliverables; a right answer used to give +2 Impact too, so a
      // four-question call was worth almost a perfect delivery).
      Game.adjust('synergy', Math.max(1, 6 - 2 * lvl), lvl ? 'finally' : c.say.toLowerCase());
      later(() => { Sound.toot(); bubble('boss', [['\u{1F44D}', 50]]); }, 900);
      if (c.icon === '\u{1F4CB}') {                    // volunteering has consequences
        Game.stat('volunteered');
        // Volunteering gets you a real small job (Josh, Nov 6: the old "action item" email sounded like a task and was nothing).
        // If there's nothing you know how to do yet, the punchline is that it was already done.
        setTimeout(() => {
          if (Game.over) return;
          if (!Day.volunteer()) Comms.email({ from: 'boss', subj: 'FYI: the thing you volunteered for (no action needed)', closing: true,
            body: [['you said', '"happy to take that!"', '\u{1F44F}'], [60, 'turns out', 'Pat already did it', '\u{1F643}'], ['no action needed', 40]] });
        }, 6000);
      }
    } else {
      endCallout();
      Game.stat('wrongCanned');
      Game.adjust('synergy', -4, 'huh?');
      later(() => whenQuiet(() => { bubble('boss', [['\u{1F928}', 50]]); return Sound.speak('boss', { syllables: 2, mood: -1, vol: vol() }); }, 3000), 900);
    }
  }

  // Spamming the reaction buttons when nobody asked (Josh, Nov 6). A couple is fine. Then the Boss gives you a look,
  // then it depends on the meeting (`onSpam` on the def, else by kind):
  //   'mute'   - most meetings: the host mutes you for the rest of it, and the mic button stops working
  //   'remove' - big meetings (a crowd): the host removes you from the meeting
  //   'hangup' - a 1:1 call: "...are you ok?" and he hangs up
  // The gentle first meeting just gets "😅 easy there". TODO(ROADMAP): 'takeover' (you take over the meeting: initiative).
  function spam() {
    const now = Date.now(), d = cur.def;
    cur.spamT = (cur.spamT || []).filter(t => now - t < 8000).concat(now);
    const n = cur.spamT.length;
    const boss = (body, ms = 3000, mood = -1) => { bubble('boss', body, ms); setTalking('boss', 0.8); Sound.speak('boss', { syllables: 3, mood, vol: vol() }); };
    if (d.patient || d.scripted) { if (n === 4) boss([['\u{1F605}', 'easy there']], 3000, 1); return; }
    if (n === 3) boss([['\u{1F928}']], 2500);
    if (n < 5 || cur.spammed) return;
    cur.spammed = true;
    Game.stat('reactionSpam');
    const how = d.onSpam || (d.call ? 'hangup' : d.crowd ? 'remove' : 'mute');
    if (how === 'mute') {
      boss([['muting you', '\u{1F507}']], 3500);
      later(() => {
        cur.muted = true; cur.hostMuted = true;
        Sound.muteBoop(); drawMic();
        note('\u{1F507} The host muted you for the rest of the meeting.');
        Game.stat('hostMuted');
        Game.adjust('synergy', -6, 'muted by the host');
        Game.adjust('impact', -2, '');
      }, 1200);
    } else if (how === 'remove') {
      boss([['removing you', 'from the meeting', '\u{1F44B}']], 3500);
      later(() => {
        Game.stat('removedFromMeeting');
        Game.adjust('synergy', -8, 'removed from the meeting');
        Game.adjust('impact', -3, '');
        end(d);
        cur = null; OS.close('meeting'); hideMini(); Game.emit('meetingState');
        OS.toast('<div>\u{1F6AA} <b>You were removed from the meeting by the host.</b></div>', { timeout: 5000 });
        OS.after(2, () => { if (!Game.over) Comms.quack('pat', [['lol', '\u{1F602}'], [60, 'you got', 'kicked out', 40]], { to: '#general' }); });
      }, 1800);
    } else {
      boss([['...are you', 'ok?', '\u{1F61F}']], 3500);
      later(() => { Game.stat('hungUpOn'); Game.adjust('synergy', -5, 'he hung up'); end(d); }, 2600);
    }
  }

  // ---------- window ----------
  function build(root) {
    rootEl = root;
    if (!cur || !cur.joined) { root.innerHTML = '<div class="empty-app">No meeting right now.<br><small>Enjoy it while it lasts.</small></div>'; return; }
    const d = cur.def, cast = d.cast;
    const sz = d.crowd ? 40 : 74;
    const crowd = CROWD.slice(0, d.crowd || 0);
    const tile = id => { const p = Comms.person(id);
      return `<div class="tile" data-who="${id}"><div class="tile-head">${camOn(id) ? UI.head(p, { size: sz }) : `<div class="cam-off">${initials(p.name)}</div>`}</div><div class="tile-name">${p.name}</div><div class="bub"></div></div>`; };
    root.innerHTML = `
      <div class="meet-app${d.call ? ' is-call' : ''}${d.deck || d.call ? '' : ' no-deck'}${d.crowd ? ' crowd' : ''}">
        <div class="meet-top"><b>${d.title}</b><span class="rec">● REC</span>${d.crowd ? `<span class="meet-count">\u{1F465} ${cast.length + crowd.length + 1} participants</span>` : ''}<span class="sp"></span><span data-note class="meet-note"></span></div>        <div class="meet-main">
          ${d.deck ? `<div class="meet-screen">
            <div class="screen-label"><span data-presenter>${Comms.person(cur.presenter || d.presenter || 'boss').name}</span> is presenting <span data-slidenum></span></div>
            <div class="slide-wrap" data-slide>${slideNow()}</div>
          </div>` : ''}
          <div class="meet-tiles">
            ${cast.map(tile).join('')}
            ${d.guest === 'stapley' && typeof Stapley !== 'undefined' ? `<div class="tile guest${cur.guestIn ? ' in' : ''}" data-who="stapley"><div class="tile-head sp-tile">${Stapley.SVG}</div><div class="tile-name">Stapley (IT)</div><div class="bub"></div></div>` : ''}
            ${d.guest === 'kevin' ? `<div class="tile guest kevin${cur.guestIn ? ' in' : ''}" data-who="kevin"><div class="tile-head">${UI.head(Comms.person('kevin'), { size: sz })}</div><div class="tile-name">Kevin (MegaSynergy)</div><div class="bub"></div></div>` : ''}
            <div class="tile you" data-who="you"><div class="tile-head"></div><div class="tile-name">You <span data-tmic></span></div><div class="bub"></div><div class="callout-ring"></div></div>
            ${crowd.map(n => `<div class="tile"><div class="tile-head"><div class="cam-off">${initials(n)}</div></div><div class="tile-name">${n}</div></div>`).join('')}
          </div>
        </div>
        <div class="meet-bar">
          <button class="mic-btn" data-mic></button>
          <button class="cam-btn" data-cam></button>
          <span class="bar-sep"></span>
          ${CANNED.map((c, i) => `<button class="canned icon-only" data-say="${i}" title="${c.say}">${c.icon}</button>`).join('')}
          <span class="sp"></span>
          <button class="leave-btn" data-leave>${cur.def.call ? "Hang up" : "Leave"}</button>
        </div>
        <div class="meet-ended"><div><b>${cur.def.call ? "Call ended." : "The meeting has ended."}</b><br><small>${cur.def.call ? "This could have been an email." : "A follow-up has been scheduled."}</small></div><button class="leave-btn big" data-leave2>${cur.def.call ? "Hang up" : "Leave"}</button></div>
      </div>`;
    root.querySelector('[data-mic]').addEventListener('click', () => {
      Sound.unlock();
      if (!cur || cur.ended) return;
      if (cur.hostMuted) { Sound.error(); note('\u{1F507} The host has muted you. You can\'t unmute yourself.'); return; }
      cur.muted = !cur.muted;
      cur.muted ? Sound.muteBoop() : Sound.unmuteBip();
      drawMic();
    });
    root.querySelectorAll('[data-say]').forEach(b => b.addEventListener('click', () => respond(CANNED[+b.dataset.say])));
    root.querySelector('[data-cam]').addEventListener('click', toggleCam);
    if (d.host) root.querySelectorAll('.tile[data-who]').forEach(t => t.addEventListener('click', () => pickTile(t.dataset.who)));
    if (d.host && cur.hand) { const t = root.querySelector(`.tile[data-who="${cur.hand.who}"]`); if (t) t.classList.add('hand'); }
    root.querySelector('[data-leave]').addEventListener('click', leave);
    root.querySelector('[data-leave2]').addEventListener('click', leave);
    drawCam();
    drawMic();
    drawCallout();
    drawEnded();
  }

  function drawEnded() {
    if (!rootEl || !rootEl.isConnected || !cur) return;
    const app = rootEl.querySelector('.meet-app');
    if (app) app.classList.toggle('ended', !!cur.endShown);
  }

  function drawMic() {
    if (!rootEl || !rootEl.isConnected || !cur) return;
    const b = rootEl.querySelector('[data-mic]');
    if (!b) return;
    drawMiniMic();
    b.classList.toggle('muted', cur.muted);
    b.innerHTML = cur.hostMuted ? '\u{1F507} Muted by host' : cur.muted ? '\u{1F507} Unmute' : '\u{1F3A4} Mute';
    rootEl.querySelector('[data-tmic]').textContent = cur.muted ? '\u{1F507}' : '\u{1F3A4}';
  }

  function drawCallout() {
    mini.classList.toggle('called', !!(cur && cur.callout));
    if (!rootEl || !rootEl.isConnected || !cur) return;
    const tile = rootEl.querySelector('.tile.you');
    if (!tile) return;
    tile.classList.toggle('called', !!cur.callout);
    rootEl.querySelector('.meet-app').classList.toggle('callout', !!cur.callout);
  }

  function setTalking(who, seconds) {
    if (mini.classList.contains('show') && who !== 'you') {
      const mh = mini.querySelector('.mm-head');
      mh.innerHTML = UI.head(Comms.person(who), { size: 64, talking: true });
      mini.classList.add('talking');
      clearTimeout(mini._t);
      mini._t = setTimeout(() => { mini.classList.remove('talking'); mh.innerHTML = UI.head(Comms.person(who), { size: 64 }); }, seconds * 1000);
    }
    if (!rootEl || !rootEl.isConnected) return;
    const tile = rootEl.querySelector(`.tile[data-who="${who}"]`);
    if (!tile) return;
    tile.classList.add('talking');
    const sz = cur && cur.def.crowd ? 40 : 74, face = who !== 'you' && camOn(who);
    if (face) tile.querySelector('.tile-head').innerHTML = UI.head(Comms.person(who), { size: sz, talking: true });
    clearTimeout(tile._t);
    tile._t = setTimeout(() => {
      tile.classList.remove('talking');
      if (face && tile.isConnected) tile.querySelector('.tile-head').innerHTML = UI.head(Comms.person(who), { size: sz });
    }, seconds * 1000);
  }

  function bubble(who, body, ms = 2200) {
    if (!rootEl || !rootEl.isConnected) return;
    const b = rootEl.querySelector(`.tile[data-who="${who}"] .bub`);
    if (!b) return;
    b.innerHTML = Comms.bodyHtml(body, { chat: true });
    b.classList.add('show');
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove('show'), ms);
  }

  const app = {
    id: 'meeting', title: 'Meeting', noIcon: true,
    windowTitle: () => '\u{1F4F9} ' + (cur ? cur.def.title : 'Meeting'),
    iconSvg: ICON, width: 1100, height: 640, x: 40, y: 10, maximized: true, build,
    onMinimize: showMini,
    onFocus: hideMini,
    onClose: hideMini,
    beforeClose() {
      if (cur && cur.joined && !cur.ended) { leave(); return false; }
      if (cur && cur.ended) { cur = null; Game.emit('meetingState'); }
      return true;
    }
  };

  function dump() { return { defs, deckPos, deckVer }; }
  function load(d) { deckPos = d.deckPos || 0; deckVer = d.deckVer || 14; Object.keys(d.defs).forEach(k => { defs[k] = d.defs[k]; if (defs[k].state === 'live') defs[k].state = 'done'; }); }   // a meeting in progress resumes as over
  // Someone says something in the live meeting (a bubble on their tile), if they're in it and you're there.
  function say(who, body, ms = 3000) { if (cur && cur.joined && !cur.ended && cur.def.cast.includes(who)) { bubble(who, body, ms); return true; } return false; }
  // ---------- driving a scripted call (the Boss's welcome call) ----------
  // The step line: big in the window, and on the pop-out when the call is minimized.
  // `html` may hold inline app icons (the caller builds it; see Onboard.ico).
  function tut(html) {
    if (!cur) return;
    cur.tutText = html;
    const bar = rootEl && rootEl.isConnected && rootEl.querySelector('[data-tut]');
    if (bar) { bar.innerHTML = html; bar.classList.remove('pop'); void bar.offsetWidth; bar.classList.add('pop'); }
    mini.querySelector('.mm-tut').innerHTML = html;
    mini.classList.toggle('has-tut', !!html);
  }
  function talk(body, ms = 60000) {
    if (!cur || !cur.joined || cur.ended) return;
    const dur = Sound.speak('boss', { syllables: 4 + Math.floor(Math.random() * 3), mood: 1, vol: Math.max(vol(), 0.12) }) || 1;
    spoke(dur);                                         // a script's line: it says it now, but it holds the floor
    setTalking('boss', dur);
    if (body) bubble('boss', body, ms);                 // null: just the voice and the face
  }
  // Hangs up a scripted call only (the Boss's onboarding calls). A script that outlived its call (you hung up
  // early) must never end the real meeting that came after it.
  function hangup() {
    if (!cur || cur.ended || !cur.def.scripted) return;
    tut('');
    end(cur.def);                                         // closes the window with the hang-up tone
  }
  return { dump, load, app, schedule, call, join, isLive, isJoinable, defs, say, tut, talk, hangup, get current() { return cur; } };
})();
