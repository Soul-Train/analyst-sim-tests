// The Manager job: ONE sample project to try (Josh, Dec 25: "build out a sample single project to try").
// Loaded only by tests/manager-project.html (testBoot 'manager' in js/main.js), so Days 0-15 never see any of this.
// It plays in the real Inbox, Dogpile, Quack and Grid; this file swaps in the Manager's version of a few functions
// (Work.deliver / quick / chatter, BoardApp.build, GridApp.build) and adds the team column where the meters were.
// Rules and Josh's words: ROADMAP.md > The three jobs > The Manager game loop.
const Manager = (() => {
  const LOOK = 'mockups/computers/';     // copies of the looks on branch claude/os-upgrades-64c8ba; use css/ and js/ once it's merged
  const $ = (sel, root = document) => root.querySelector(sel);

  // ---------- the people ----------
  Game.people.newhire = { id: 'newhire', name: 'New hire', title: 'Analyst', color: '#C2185B', skin: '#F1C27D', hair: '#6B4423', prefers: 'quack', voice: 'pat' };
  // Work takes real time (Josh, Dec 25: when it was seconds, "I'm still juggling just as many actual physical tasks as
  // opposed to managing people"). Seconds for a file: Lee 42-54, New hire 66-78; giving one back: 14 for one cell, 30 for five.
  const team = {
    lee: { id: 'lee', lvl: 3, xp: 20, need: 90, speed: 36, gained: 0 },
    newhire: { id: 'newhire', lvl: 1, xp: 0, need: 40, speed: 60, gained: 0 }
  };
  const fileSecs = (p, j) => p.speed + 6 * j.diff, fixSecs = n => 10 + 4 * n;
  const over = {                          // people waiting on you: 0 to 100, slow enough to match
    dana: { id: 'dana', v: 6, secs: 1000, calm: 18 },
    boss: { id: 'boss', v: 0, secs: 1600, calm: 14 }
  };
  const nameOf = id => Game.people[id].name;

  // ---------- the project: three sheets ----------
  // Every sheet uses the fixes the player knows (split, merge, category, odd year, blanks, a test row).
  const D = (v, fix, k) => (k ? { v, fix, k } : { v, fix });
  const T = cells => ({ flag: 'test', cells });
  const CLIENTS = [
    ['Acme Co', 'North', 'amy@acme.co', '2014-03-02'],
    ['Bolt LLC', D('Wset', 'West'), 'bo@bolt.co', '2016-07-19'],
    [D('Cobalt Inc - East', 'Cobalt Inc', 'split'), D('', 'East', 'splitto'), 'cy@cobalt.co', '2015-11-30'],
    ['Delta Foods', 'South', D('idk', 'di@deltafoods.co'), '2018-01-15'],
    [D('ACME CO.', 'Acme Co', 'merge'), 'North', '', '2014-03-02'],
    ['Evergreen', 'North', 'eve@evergreen.co', D('2109-05-06', '2019-05-06', 'outlier')],
    ['Fjord Ltd', 'East', 'finn@fjord.co', '2017-09-22'],
    T(['TEST TEST', 'x', 'test@test', '1']),
    ['Harbor Co', D('the sea', 'East', 'map'), 'hana@harbor.co', '2013-06-11'],
    ['Igloo Inc', 'North', 'ike@igloo.co', '2019-02-14'],
    ['Kite Co', 'West', 'kim@kite.co', '2016-12-05']
  ];
  const COSTS = [
    ['Online ads', 'Ads', '4200', '2019-07-08'],
    ['Radio spot', 'Ads', D('a lot', '1850'), '2019-07-15'],
    [D('Flyers - Print', 'Flyers', 'split'), D('', 'Print', 'splitto'), '310', '2019-07-22'],
    ['Billboard', D('big sign', 'Ads', 'map'), '2600', '2019-08-01'],
    ['Photographer', 'Creative', '900', D('a Tuesday', '2019-08-06')],
    ['Posters', 'Print', '275', '2019-08-12'],
    T(['test', 'test', '0', 'test']),
    ['Booth', 'Events', D('99999999', '1200', 'outlier'), '2019-08-20'],
    ['Free pens', 'Events', '480', '2019-08-28'],
    ['Video', D('Craetive', 'Creative'), '3100', '2019-09-04'],
    [D('free pens!!', 'Free pens', 'merge'), 'Events', '480', ''],
    ['Email blast', 'Ads', '150', '2019-09-16'],
    ['Banner', 'Print', '220', '2019-09-23']
  ];
  const sales = q => {                    // q = the quarter's first month: 4 (Q2, the wrong file) or 7 (Q3)
    const d = (m, day) => `2019-0${q + m}-${String(day).padStart(2, '0')}`, bump = q === 7 ? 1 : 0;
    const n = x => String(x + bump * 170);
    return [
      ['Acme Co', 'North', n(5200), d(0, 3), 'Paid'],
      ['Bolt LLC', 'West', D('two', n(2100)), d(0, 9), 'Paid'],
      [D('Cobalt Inc - East', 'Cobalt Inc', 'split'), D('', 'East', 'splitto'), n(3400), d(0, 16), 'Open'],
      ['Delta Foods', 'South', n(1900), d(0, 24), D('payed??', 'Paid')],
      ['Evergreen', D('Nroth', 'North'), n(4400), d(1, 2), 'Paid'],
      ['Fjord Ltd', 'East', n(2800), D(`2190-0${q + 1}-07`, d(1, 7), 'outlier'), 'Open'],
      T(['TEST', 'x', '1', 'x', 'x']),
      ['Harbor Co', 'East', n(3650), d(1, 15), 'Paid'],
      [D('ACME CO.', 'Acme Co', 'merge'), 'North', n(5200), '', 'Paid'],
      ['Igloo Inc', D('up there', 'North', 'map'), n(1250), d(1, 21), 'Paid'],
      ['Kite Co', 'West', D('-$$$', n(4700)), d(1, 29), 'Paid'],
      ['Lumen Ltd', 'South', n(3900), d(2, 5), 'Open'],
      ['Mango Inc', 'West', n(2250), D('', d(2, 11)), 'Paid'],
      ['Nimbus Co', 'North', n(6100), d(2, 19), 'Paid']
    ];
  };
  const cols = (...a) => a.map(([name, width, num]) => ({ name, width, num: !!num }));
  const C_COLS = cols(['Client', 170], ['Region', 110], ['Contact', 200], ['Since', 140]);
  const X_COLS = cols(['Item', 170], ['Category', 120], ['Amount', 120, 1], ['Date', 150]);
  const S_COLS = cols(['Client', 160], ['Region', 110], ['Revenue', 110, 1], ['Date', 140], ['Status', 100]);
  Object.assign(Tickets.FILES, {
    mg_a: { name: 'clients_Q3.grid', cols: C_COLS, rows: CLIENTS, modified: '2019-09-30', advanced: true },
    mg_b: { name: 'campaign_costs_Q3.grid', cols: X_COLS, rows: COSTS, modified: '2019-09-30', advanced: true },
    mg_c: { name: 'campaign_sales_Q2.grid', cols: S_COLS, rows: sales(4), modified: '2019-06-28', advanced: true },
    mg_c3: { name: 'campaign_sales_Q3.grid', cols: S_COLS, rows: sales(7), modified: '2019-09-30', advanced: true }
  });
  // state: new > working > review > done; blocked = someone found the wrong file
  const jobs = [
    { id: 'a', def: 'mg_a', diff: 1, state: 'new' },
    { id: 'b', def: 'mg_b', diff: 2, state: 'new' },
    { id: 'c', def: 'mg_c', diff: 3, state: 'new', wrong: true }
  ];
  const project = { state: 'mail', secs: 0 };   // mail > closed > open > sent > over
  const jobOf = fileId => { const f = Files.byId(fileId); return jobs.find(j => j.file && (j.file.id === fileId || (f && f.defId === j.file.defId))); };   // a copy counts too
  const untouched = j => j.state === 'new';     // nobody on the team has worked on it yet
  const allDone = () => project.state === 'open' && jobs.every(j => j.state === 'done');

  // ---------- how good their work is ----------
  const needsExplaining = (p, j) => !p.briefed && j.diff >= 2 * p.lvl - 1;   // briefed = someone answered it all in a standup
  // otherwise,           // level 1: always; level 2: only the hardest; level 3: never
  const slips = (p, j, explained) => Math.max(0, j.diff - (p.lvl - 1) + (needsExplaining(p, j) && !explained ? 2 : 0));
  const xpFor = (p, j) => { const gap = j.diff - p.lvl; return gap <= -2 ? 5 : gap === -1 ? 12 : gap === 0 ? 30 : gap === 1 ? 35 : 15; };

  // They fix the sheet, except for `leave` cells spread through it.
  function doWork(f, leave) {
    f.sheet = f.sheet.filter(row => !row[0].flag && !row.some(c => c.dirty && c.kind === 'merge'));
    const spots = [];
    f.sheet.forEach(row => row.forEach(c => { if (c.dirty && !['mergegap', 'split', 'splitto'].includes(c.kind)) spots.push(c); }));
    const keep = new Set();
    for (let i = 0; i < leave && i < spots.length; i++) keep.add(spots[Math.floor((i + 0.5) * spots.length / Math.min(leave, spots.length))]);
    f.sheet.forEach(row => row.forEach(c => { if (c.dirty && !keep.has(c)) fix(c); }));
    settle(f);
  }
  const fix = c => { c.text = c.fix; c.dirty = false; delete c.kind; };
  function settle(f) { Files.save(f); f.initialProblems = Files.problems(f.sheet, f.headers); }

  // ---------- giving work out ----------
  // Nothing here ever hides Quack or puts a window in front of it by itself (Josh, Dec 25: "quite annoying"): when a
  // window closes, whatever was right behind it becomes the active one.
  function refocus() {
    const top = [...document.querySelectorAll('#desktop > .win:not(.minimized)')].sort((a, b) => b.style.zIndex - a.style.zIndex)[0];
    if (top) OS.focus(top.dataset.app); else OS.open('board');
  }
  const closeGridOn = f => { const g = OS.isOpen('grid') && GridApp.current(); if (g && f && g.id === f.id) { OS.close('grid'); refocus(); } };
  const problems = j => (j.file ? Files.problems(j.file.sheet, j.file.headers) : 0);

  // ---------- the small message box (Josh, Dec 25: like the one when you share a Google Sheet): Send, and it's gone ----------
  let share = null;                                    // { pid, draft, el }
  function closeShare() {
    if (!share) return;
    const p = team[share.pid];
    share.el.remove(); share = null;
    if (p && ['?', 'idea'].includes(p.bubble)) bubble(p, p.stuck ? '?' : null);
  }
  function shareBox(pid, files) {
    closeShare();
    const draft = { attachments: files.map(f => f.id) }, el = document.createElement('div');
    const who = team[pid], asking = who && who.stuck && who.job && who.ask;      // answering them: their question sits on top
    // Clearly a pop-out Quack window (Josh, Dec 25): Quack's title bar and purple. Quack is named once, and the "?" and
    // light bulb stay on the person in the right column ("not in the actual app images").
    el.id = 'mg-share'; el.className = 'win';
    el.innerHTML = `<div class="titlebar"><span class="t-icon">${OS.app('quack').iconSvg}</span><span class="t-text">Quack</span><button class="b-close mg-sh-x" title="Close"></button></div>
      <div class="mg-sh-top">${face(pid, 46)}<b>${nameOf(pid)}</b></div>${asking ? `<div class="mg-sh-ask"><span class="att-chip">${Files.ICON[who.job.file.kind]}${who.job.file.name}</span>${Comms.bodyHtml(who.ask)}</div>` : ''}<div class="mg-sh-c"></div>`;
    OS.stage.appendChild(el);
    if (asking) Comms.readConvo(pid);
    $('.titlebar', el).addEventListener('pointerdown', e => {          // drag it like any window
      if (e.target.closest('button')) return;
      const x = e.clientX, y = e.clientY, l = el.offsetLeft, t = el.offsetTop;
      const move = m => { el.style.left = Math.max(0, Math.min(OS.W - 100, l + (m.clientX - x) / OS.scale)) + 'px'; el.style.top = Math.max(26, Math.min(OS.H - 60, t + (m.clientY - y) / OS.scale)) + 'px'; };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    });
    share = { pid, draft, el };
    const need = () => needKeys(pid, draft, 12), c = $('.mg-sh-c', el);
    c.classList.toggle('mg-long', need() > 12);
    const box = composeMount(c, { compact: true, enterSends: true, draft, keys: { valueOf: need }, onSend: sendParts(draft, ({ attachments, words }) => {
      closeShare();
      if (asking) Comms.readConvo(pid);                // their question may have landed after the pop-up opened
      Comms.youSaid(pid, attachments, null, null, words);
      if (attachments.length) Work.deliver({ to: pid, channel: 'quack', attachments }); else Work.chatter(pid);
    }) });
    guardEnter(box, need, draft, 12);
    partsBox(box, () => pid, draft);
    if (files.length) { const row = document.createElement('div'), att = $('.att-row', box); row.className = 'mg-sh-att'; row.innerHTML = UI.CLIP; att.before(row); row.appendChild(att); }
    $('.mg-sh-x', el).addEventListener('click', () => { Sound.click(); closeShare(); });
    Sound.pop();
  }
  function drawShare() {                               // the "?" on them (right column) turns into a light bulb as you explain
    if (!share) return;
    const p = team[share.pid], c = $('.mg-sh-c', share.el);
    if (!p || !c.classList.contains('mg-long')) return;
    const got = parseFloat($('.meter i', c).style.width) >= 100, want = got ? 'idea' : '?';
    if (share.want === want) return;
    share.want = want;
    if (got) Sound.sparkle();
    bubble(p, want);
  }
  function handOff(pid, files) {                       // their Quack chat, with the file(s) already attached
    QuackApp.open(pid);
    const c = $('.win[data-app="quack"] .compose');
    if (!c) return;
    c.querySelectorAll('.att-chip b').forEach(() => { const x = $('.att-chip b', c); if (x) x.click(); });
    files.forEach(f => c._attach(f.id));
    $('.mash', c).focus();
  }
  function dropOnPerson(pid, fileId) {
    const p = team[pid];
    if (fileId === 'project') { bubble(p, '?'); Sound.muteBoop(); say(pid, [['all of it??', '\u{1F633}']]); return; }
    const j = jobOf(fileId);
    if (!j) { shake(pid); return; }
    if (p.job || meet) { shake(pid); return; }
    if (['working', 'blocked', 'done'].includes(j.state)) { shake(pid); return; }
    shareBox(pid, [j.file]);
  }
  function dropOnDana(fileId) {
    if (fileId === 'project') {
      if (!allDone()) { shake('dana'); return; }
      shareBox('dana', jobs.map(j => j.file));
      return;
    }
    const j = jobOf(fileId);
    if (!j) { shake('dana'); return; }
    askBox(j);
  }
  // Click a card, left or right (Josh, Dec 25): Open first, then who to give it to and what they'd learn.
  function assignItems(j) {
    const xp = p => (j.state === 'review' ? 8 * problems(j) : xpFor(p, j));
    return Object.values(team).map(p => ({ disabled: !!p.job || !!meet, fn: () => dropOnPerson(p.id, j.file.id),
      label: `<span class="mg-menu mg-as">${face(p.id)}Assign to ${nameOf(p.id)}${xp(p) ? `<i>+${xp(p)} XP</i>` : ''}</span>` }));
  }
  function cardItems(j) {
    if (j.state === 'working') return [{ label: `<span class="mg-menu">${face(j.by)}Message ${nameOf(j.by)}</span>`, fn: () => talkTo(team[j.by]) }];
    return [{ label: `<span class="mg-menu">${Files.ICON.xlsx}Open</span>`, fn: () => openJob(j) },
      ...(['new', 'review'].includes(j.state) ? ['-', ...assignItems(j)] : []),
      ...(j.state !== 'done' && !(j.state === 'blocked' && j.asked) ? ['-', { label: `<span class="mg-menu">${face('dana')}Ask Dana</span>`, fn: () => askBox(j) }] : [])];
  }
  function menuUnder(el, items) {
    const r = el.getBoundingClientRect(), s = OS.stage.getBoundingClientRect();
    Clip.show((r.left - s.left) / OS.scale + 14, Math.min((r.bottom - s.top) / OS.scale - 6, OS.H - 190), items);
  }
  Clip.provide(t => {
    const el = t.closest('.mg-card'), j = el && jobs.find(x => x.id === el.dataset.id);
    if (j && j.file) return cardItems(j);
    return t.closest('.mg-proj') && allDone() ? [{ label: `<span class="mg-menu">${face('dana')}Send to Dana</span>`, fn: () => dropOnDana('project') }] : null;
  });
  // Someone stuck needs an answer (the small box); otherwise their chat.
  function talkTo(p) { if (p.stuck) shareBox(p.id, []); else QuackApp.open(p.id); }
  function assign(p, j, explained) {
    Files.save(j.file);
    closeGridOn(j.file);
    Object.assign(j, { state: 'working', by: p.id, t: 0, dur: fileSecs(p, j), leave: slips(p, j, explained), rework: null, seen: false,
      stops: !needsExplaining(p, j) ? [] : explained ? [0.35, 0.7] : [0.25, 0.5, 0.75] });   // where they get stuck again
    p.job = j; bubble(p, null);
    say(p.id, needsExplaining(p, j) ? (explained ? [['ohhh', '\u{1F4A1}'], ['on it']] : [['uh', 'ok??', '\u{1F605}']]) : [['on it', '\u{1F44D}']]);
    draw();
  }
  function finish(p, j) {
    p.job = null;
    if (j.rework) {                                    // you gave it back: they fix the colored cells, and learn
      const right = j.rework.filter(c => c.dirty);
      right.forEach(fix); settle(j.file);
      if (right.length) gain(p, 8 * right.length);
      j.rework = null; j.file.workBy = p.id;
      say(p.id, right.length ? [['ohh I see', '\u{1F4A1}'], ['fixed!']] : [['that was', 'fine??', '\u{1F914}']], { files: [j.file.id] });
    } else {
      doWork(j.file, j.leave);
      j.file.workBy = p.id;
      say(p.id, p.lvl > 2 ? [['here you go', '\u{1F642}']] : [['finished!!', '\u{1F389}']], { files: [j.file.id] });
    }
    j.state = 'review'; j.seen = false; j.mine = false; j.left = problems(j);
    bubble(p, 'file');
    Sound.ding();
    draw();
  }
  function foundWrongFile(p, j) {                      // only someone experienced notices, a few seconds in
    p.job = null; j.state = 'blocked'; askJob = j;
    bubble(p, '!');
    Sound.alert();
    say(p.id, [['\u{1F6D1}', 'this is Q2'], ['the project is Q3', '\u{1F440}'], ['ask Dana?']]);
    draw();
  }

  // ---------- stuck: the bar stops and the "?" comes back until you ping them (one answer) or hold a standup (all of them) ----------
  let stucks = 0;
  function getStuck(p, j) {
    j.stops.shift(); p.stuck = true;
    p.askPart = 1 + stucks % 2; stucks++;              // which part they didn't get: direction, then details
    // They say what they're stuck on, about which file (Josh, Dec 25: the pop-up had "no context" and "no meaning behind
    // what I'm telling him to do"). The question is answered by the part you then type: Next Steps, or Details.
    p.ask = p.askPart === 1 ? [['what do I do next?', '\u{1F615}']] : [['which numbers do I use?', '\u{1F615}']];
    say(p.id, p.ask, { attachments: [j.file.id] });
    bubble(p, '?'); draw();
  }
  function unstick(p) { p.stuck = false; p.ask = null; bubble(p, null); draw(); }
  function pinged(p) {
    unstick(p);
    say(p.id, [['ohhh', '\u{1F4A1}']]);
  }

  // ---------- the standup (Josh, Dec 25): the meeting you hated, but now you're the one who needs it ----------
  // Why not just ping? A ping answers one "?" for one person. Here the answer is already in the room: whoever knows
  // raises a hand and clears ALL of someone's "?"s, and problems nobody told you about come out.
  // What it costs: everyone's work stops, and anyone with nothing to do gets bored, then works at half speed for a while.
  const YOU = { name: 'You', color: '#5A8F5A', skin: '#F1C79B', hair: '#3B2A1A' };
  const BORED_SECS = 14, TIRED_SECS = 12;
  let meet = null, meetRoot = null, meetsHeld = 0;
  const questions = p => jobs.filter(j => ['new', 'working', 'blocked'].includes(j.state) && needsExplaining(p, j)).length;
  const knows = p => p.lvl >= 3;
  function startMeet() {
    if (meet || project.state !== 'open') { if (meet) OS.open('meeting'); return; }
    closeShare();
    meet = { t: 0, talk: null, who: {} };
    Object.keys(team).forEach(id => { meet.who[id] = { asked: false, bored: 0, show: '…', hand: false }; });
    Sound.chime();
    OS.open('meeting');
    drawMeet(); draw();
  }
  function endMeet() {
    if (!meet) return;
    Object.values(team).forEach(p => { p.tired = meet.who[p.id].bored >= 100 ? TIRED_SECS : 0; });
    meet = null; meetsHeld++;
    Sound.pop();
    OS.close('meeting'); refocus();
    draw();
  }
  function talk(id, secs, body, then) {
    const m = meet, tile = $(`.tile[data-who="${id}"]`, meetRoot);
    m.talk = id;
    if (m.who[id]) m.who[id].bored = 0;
    const b = $('.bub', tile), head = $('.tile-head', tile), who = id === 'you' ? YOU : Game.people[id];
    tile.classList.add('talking'); head.innerHTML = UI.head(who, { size: 110, talking: true });
    b.innerHTML = Comms.bodyHtml(body, { chat: true }); b.classList.add('show');
    if (id !== 'you') Sound.speak(who.voice || id, { syllables: Math.round(secs * 5) });
    drawMeet();
    setTimeout(() => {
      if (meet !== m) return;
      m.talk = null;
      tile.classList.remove('talking'); b.classList.remove('show'); head.innerHTML = UI.head(who, { size: 110 });
      then(); if (meet === m) drawMeet();
    }, secs * 1000);
  }
  function ask(id) {
    if (!meet || meet.talk) return;
    Sound.unlock(); Sound.click();
    const p = team[id], m = meet.who[id];
    if (m.hand) {                                      // they know the answer
      m.hand = false;
      talk(id, 1.8, [[60, '\u{1F4A1}', 50]], () => {
        Object.values(team).forEach(q => {
          const o = meet.who[q.id];
          if (!o.show.includes('?')) return;
          q.briefed = true;
          if (q.job) q.job.stops = [];
          if (q.stuck) unstick(q);
          o.show = '\u{1F4A1}'; o.bored = 0;
          gain(q, 10);
        });
        Sound.sparkle(); draw();
      });
      return;
    }
    talk('you', 0.6, [['?']], () => {
      const again = m.asked, c = jobs[2];
      talk(id, again ? 1.2 : 1.5, [[50, 70, 40]], () => {
        m.asked = true;
        if (again) return;
        if (knows(p) && c.wrong && !c.asked && c.state !== 'blocked') {      // nobody had told you
          const by = c.by && team[c.by];
          if (by && by.job === c) { by.job = null; by.stuck = false; bubble(by, null); }
          closeGridOn(c.file);
          c.state = 'blocked'; c.by = id; askJob = c;
          m.show = '!'; Sound.alert(); draw();
        } else if (questions(p)) {
          m.show = '?'.repeat(questions(p)); Sound.muteBoop();
          const helper = Object.values(team).find(q => q !== p && knows(q));
          if (helper) setTimeout(() => { if (meet && meet.who[id] === m) { meet.who[helper.id].hand = true; Sound.pop(); drawMeet(); } }, 500);
        } else { m.show = '\u{1F44D}'; Sound.pop(); }
      });
    });
  }
  function drawMeet() {
    if (!meet || !meetRoot || !meetRoot.isConnected) return;
    Object.keys(meet.who).forEach(id => {
      const m = meet.who[id], tile = $(`.tile[data-who="${id}"]`, meetRoot), zz = m.bored >= 100;
      tile.classList.toggle('hand', m.hand);
      tile.classList.toggle('ask', !m.asked && !meet.talk);
      tile.style.setProperty('--droop', Math.min(1, m.bored / 100));
      tile.classList.toggle('asleep', zz);
      const show = meet.talk === id ? '' : m.hand ? '✋' : zz ? '\u{1F4A4}' : m.show;
      put($('.mg-need', tile), [...show].map(ch => `<b class="${ch === '?' ? 'q' : ch === '!' ? 'x' : ''}">${ch}</b>`).join('') + (show === '!' ? `<span>${Files.ICON.xlsx}${Comms.esc(jobs[2].file.name)}</span>` : ''));
    });
    $('.mg-clock', meetRoot).textContent = '⏱ 0:' + String(Math.floor(meet.t)).padStart(2, '0');
    $('.leave-btn', meetRoot).classList.toggle('mg-go', meetDone());
  }
  const meetDone = () => !!meet && !meet.talk && Object.values(meet.who).every(m => m.asked && !m.hand && !m.show.includes('?'));
  function meetTick() {
    meet.t += STEP;
    Object.entries(meet.who).forEach(([id, m]) => {
      if (meet.talk === id || m.hand || m.show.includes('?')) return;        // busy, or waiting for an answer
      m.bored = Math.min(100, m.bored + 100 / BORED_SECS * STEP);
    });
    drawMeet();
  }
  Object.assign(Meeting.app, {
    maximized: false, x: 110, y: 30, width: 900, height: 470, windowTitle: () => 'Standup',
    onMinimize() {}, onFocus() {}, onClose() {},
    beforeClose() { if (!meet) return true; endMeet(); return false; },
    build(root) {
      meetRoot = root;
      const tile = (id, p) => `<div class="tile${id === 'you' ? ' you' : ''}" data-who="${id}"><div class="mg-need"></div><div class="tile-head">${UI.head(p, { size: 110 })}</div><div class="tile-name">${p.name}</div><div class="bub"></div></div>`;
      root.innerHTML = `<div class="meet-app no-deck mg-meet"><div class="meet-top"><span class="sp"></span><b class="mg-clock"></b></div>
        <div class="meet-main"><div class="meet-tiles">${Object.keys(team).map(id => tile(id, Game.people[id])).join('')}${tile('you', YOU)}</div></div>
        <div class="meet-bar"><span class="sp"></span><button class="leave-btn">End</button></div></div>`;
      Object.keys(team).forEach(id => $(`.tile[data-who="${id}"]`, root).addEventListener('click', () => ask(id)));
      $('.leave-btn', root).addEventListener('click', () => { Sound.unlock(); endMeet(); });
      drawMeet();
    }
  });

  // ---------- the wrong file ----------
  let askJob = null;
  // You always write and send it yourself (Josh, Dec 25: "So much is done without me even seeing it"): the small message
  // box with the file attached. Sending it (there or in Dana's chat) lands in askDana.
  const askBox = j => shareBox('dana', [j.file]);
  function askDana() {
    const j = askJob;
    askJob = null;
    if (!j) return;
    Object.values(team).forEach(p => { if (p.bubble === '!') bubble(p, null); });
    Sound.whoosh();
    if (!j.wrong) {
      say('dana', [['yes??', '\u{1F644}']]); bump('dana', 6);
      return;
    }
    const by = j.by && team[j.by];
    if (by && by.job === j) { by.job = null; by.stuck = false; bubble(by, null); }
    j.asked = true; j.state = 'blocked'; project.waiting = true;
    closeGridOn(j.file);
    setTimeout(() => say('dana', [['one sec', 40]]), 1500);
    setTimeout(() => { say('dana', [['why is this', 'taking so long??', '\u{1F624}']]); bump('dana', 8); }, 8000);
    setTimeout(() => say('boss', [['Q3 campaign?', '\u{1F440}']], { needsReply: true }), 11000);
    setTimeout(sendRightFile, 15000, [['here', '\u{1F644}']]);
    draw();
  }
  function sendRightFile(body) { project.waiting = false; project.fileSent = true; say('dana', body, { files: ['mg_c3'] }); draw(); }
  Game.on('files', () => {
    const c = jobs[2];
    const f = c.wrong && Files.list.find(x => x.defId === 'mg_c3');
    if (f) {                                           // you downloaded the right one: the card starts over with it
      closeGridOn(c.file);
      if (c.by && team[c.by].job === c) { team[c.by].job = null; bubble(team[c.by], null); }
      Object.assign(c, { file: f, wrong: false, state: 'new', fresh: true, by: null, paid: false, seen: false });
      Sound.chime();
      draw();
    }
  });

  // ---------- checking their work, in Grid ----------
  // It's an ordinary Grid sheet with the problem cells colored. Fix them yourself (your time, and they learn nothing) or
  // give it to someone (they learn, and next time there are fewer).
  function giveFix(p, j) {
    const cells = j.file.sheet.flat().filter(c => c.dirty);
    Files.save(j.file);
    closeGridOn(j.file);
    if (j.by && team[j.by] !== p && team[j.by].bubble === 'file') bubble(team[j.by], null);
    Object.assign(j, { state: 'working', by: p.id, t: 0, dur: fixSecs(cells.length), rework: cells, returned: false });
    p.job = j; bubble(p, null);
    Sound.whoosh();
    draw();
    say(p.id, [['on it', '\u{1F44D}']]);
  }
  function approve(j) {
    const p = j.by && team[j.by], now = problems(j), mine = now < j.left;   // mine = you fixed some of it yourself
    Files.save(j.file);
    j.state = 'done'; j.returned = false;
    closeGridOn(j.file);
    Sound.cash();
    if (p) {
      bubble(p, null);
      if (mine) setTimeout(() => gain(p, 0), 350);
      else if (!now && !j.paid) { j.paid = true; setTimeout(() => gain(p, xpFor(p, j)), 350); }
    }
    draw();
  }
  let gridKey = '';                                    // the bar above the sheet
  function syncGrid(force) {
    const win = $('#desktop > .win[data-app="grid"]');
    if (!win) { gridKey = ''; return; }
    const f = GridApp.current(), j = f && jobOf(f.id), st = j ? j.state : '';
    const left = j ? Files.problems(f.sheet, f.headers) + (f.damage || 0) : 0;
    const key = [f && f.id, st, left, j && j.asked].join('|');
    if (key === gridKey && !force && (!j || $('.mg-bar', win))) return;
    gridKey = key;
    let bar = $('.mg-bar', win);
    if (!j || st === 'working' || st === 'done') { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.className = 'mg-bar'; win.insertBefore(bar, $('.content', win)); }
    // "Ask Dana" is on every sheet, right or wrong, so it never gives the answer away (Josh, Dec 25: "It just gives me that
    // answer"; "very obvious that you can send something back to Dana... and ask them about it"). The clue is the labels:
    // the project's name in the bar, the file's name right above it, and the dates.
    const from = j.returned ? null : j.by, work = st === 'new' || st === 'review';
    bar.innerHTML = `<b class="mg-pname">Q3 campaign</b>${from ? `<span class="mg-who">${face(from, 30)}<b>${nameOf(from)}</b></span>` : ''}
      ${work && left ? `<span class="mg-left">${left} to fix</span>` : ''}<span class="sp"></span>
      ${st === 'blocked' && j.asked ? '⏳' : `<button class="bevel-btn mg-askbtn" data-mg="ask">${face('dana', 26)}Ask Dana</button>`}
      ${work && left ? '<button class="bevel-btn" data-mg="give">Assign ▾</button>' : ''}
      ${st === 'review' || (work && !left) ? `<button class="bevel-btn" data-mg="ok" ${left ? '' : 'data-on'}>✔ Done</button>` : ''}`;
    const act = { ok: () => approve(j), ask: () => askBox(j), give: b => menuUnder(b, assignItems(j)) };
    bar.querySelectorAll('[data-mg]').forEach(b => b.addEventListener('click', () => { Sound.unlock(); act[b.dataset.mg](b); }));
  }
  const gridBuild = GridApp.build, gridArg = GridApp.onArg;
  GridApp.build = (root, arg) => {
    gridBuild(root, arg); syncGrid(true);
    // Once you start on the cells yourself, the arrow stops pointing at Assign.
    root.addEventListener('pointerdown', e => { const f = GridApp.current(), j = f && jobOf(f.id); if (j && e.target.closest('td.dirty')) j.mine = true; }, true);
  };
  GridApp.onArg = async id => { await gridArg(id); syncGrid(true); };

  // Dana's screenshots (Josh, Dec 25: "Dana would just screenshot something and then draw the circle on the problem"):
  // the bad cell and its neighbours. Clicking the picture opens the sheet.
  function shot(f, r, c) {
    const near = (n, max) => [n - 1, n, n + 1].filter(x => x >= 0 && x < max);
    return `<div class="mg-shot"><table>${near(r, f.sheet.length).map(y => `<tr><th>${y + 2}</th>${(c ? [c - 1, c] : [0, 1]).map(x => `<td>${Comms.esc(f.sheet[y][x].text || '')}${y === r && x === c
      ? '<svg viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M58 4 C20 -2 1 10 4 22 C7 37 40 39 66 36 C92 33 100 20 93 11 C86 3 60 1 40 6" fill="none" stroke="#E0241B" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>' : ''}</td>`).join('')}</tr>`).join('')}</table></div>`;
  }

  // ---------- sending it all to Dana ----------
  function deliverToDana(files, channel) {
    const mine = files.map(id => jobOf(id)).filter(Boolean);
    if (mine.length === 1 && !mine[0].asked && mine[0].state !== 'done') { askJob = mine[0]; askDana(); return; }
    if (!allDone() || mine.length < jobs.length) { answer('dana', channel, [['where\'s the rest??', '\u{1F644}']]); bump('dana', 5); return; }
    Sound.whoosh();
    over.dana.said = true;                             // no "status??" once you've sent it
    const c = jobs[2];
    if (c.wrong) {                                    // nobody noticed: she does, and it's your fault
      c.asked = true; c.state = 'blocked';
      bump('dana', 25); bump('boss', 15); Sound.wahwah();
      setTimeout(sendRightFile, 2500, [['this is Q2??', '\u{1F621}'], ['I need Q3'], ['why didn\'t you ask', '\u{1F644}']]);
      draw();
      return;
    }
    const bad = jobs.filter(j => Files.problems(j.file.sheet, j.file.headers) > 0);
    if (bad.length) {
      bad.forEach(j => {
        j.state = 'review'; j.returned = true; j.left = problems(j); j.pics = [];
        j.file.sheet.forEach((row, r) => row.forEach((x, i) => { if (x.dirty) j.pics.push(shot(j.file, r, i)); }));
      });
      bump('dana', 18); Sound.wahwah();
      const files = bad.map(j => {
        const p = Files.saveSnip({ html: `<b>${Comms.esc(j.file.name)}</b><div class="mg-shots">${j.pics.join('')}</div>`, snip: {} });
        p.folder = 'Quack'; p.picOf = j.file.id;       // a picture in the chat, not one of your files; clicking it opens the sheet
        return p.id;
      });
      say('dana', [['did anyone', 'check this??', '\u{1F621}']], { files });
      project.returned = (project.returned || 0) + 1;
      draw();
      return;
    }
    project.state = 'sent';
    draw();
    answer('dana', channel, [['finally', '\u{1F644}']]);
    setTimeout(() => { Sound.toot(); draw(); }, 2500);
    setTimeout(ending, 4600);
  }
  function ending() {
    project.state = 'over';
    const row = (id, right) => `<div class="mg-end-row">${UI.head(Game.people[id], { size: 46, mood: over[id] ? (over[id].v < 60 ? 1 : over[id].v < 90 ? 0 : -1) : 1 })}<b>${nameOf(id)}</b><span>${right}</span></div>`;
    const wait = id => `<i class="mg-imp"><i style="width:${over[id].v}%;background:${heat(over[id].v)}"></i></i>`;
    OS.dialog({ title: 'Q3 campaign: sent', width: 430, buttons: [{ label: '▶ Play again', value: 'again', cls: 'primary' }, { label: 'Close', value: null }],
      html: `<div class="mg-end">${Object.values(team).map(p => row(p.id, `Lv ${p.lvl0 || p.lvl}${p.lvl0 ? ` ➜ <b class="mg-up">${p.lvl}</b>` : ''} &nbsp; +${p.gained} XP`)).join('')}<hr>${row('dana', wait('dana'))}${row('boss', wait('boss'))}</div>` })
      .then(v => { if (v === 'again') location.reload(); });
    Sound.chime();
  }

  // ---------- talking ----------
  const say = (who, body, opts) => Comms.quack(who, body, opts);
  function answer(who, channel, body, opts) {
    if (channel === 'email') setTimeout(() => Comms.email({ from: who, subj: 'RE: Q3 campaign project', body }), 1400);
    else say(who, body, opts);
  }
  // Everything you send in Quack or an email reply lands here instead of in the analyst's ticket judging.
  function calm(who) {                                 // an update buys a little time, less each time
    const o = over[who];
    if (project.secs - (o.last || -99) < 12) return false;
    o.last = project.secs; bump(who, -o.calm); o.calm = Math.round(o.calm * 0.6);
    return true;
  }
  Work.deliver = ({ to, channel, attachments = [] }) => {
    if (to === 'dana') { if (attachments.length) deliverToDana(attachments, channel); else chat(to, channel); return; }
    const p = team[to], mine = attachments.map(jobOf).filter(Boolean), j = mine.find(x => ['new', 'review'].includes(x.state)) || mine[0];
    if (!p || !j) { chat(to, channel); return; }
    if (p.job) { say(to, [['one sec', 'still on the last one', '\u{1F605}']]); return; }
    if (j.state === 'blocked') { say(to, [['\u{1F6D1}', 'this is Q2'], ['ask Dana?']]); askJob = j.asked ? null : j; return; }
    if (j.state === 'done') { say(to, [['that one\'s', 'done', '✔']]); return; }
    if (j.state === 'working') { say(to, [[nameOf(j.by), 'has that one']]); return; }
    if (!untouched(j)) { giveFix(p, j); return; }
    const last = Comms.convo(to).msgs.filter(m => m.from === 'you').pop();
    const typed = ((last && last.body) || []).flat().reduce((n, w) => n + (typeof w === 'number' ? w : 0), 0);
    assign(p, j, typed >= 9 * explainKeys(j));         // each key widens the message by at least 9
  };
  // Explaining a job takes real typing (Josh, Dec 25: "right now it's just half a sentence"); harder jobs take more. Someone
  // new needs all three parts, each filled by its own keys (Josh, Dec 25: "direction keys to provide them direction, number
  // keys to give details, and letter keys to give generic instructions"). When they get stuck, it's over one of them.
  const PARTS = [
    { id: 'what', name: 'Overview', caps: ['A', 'B', 'C'], is: k => /^[a-z]$/i.test(k) },
    { id: 'way', name: 'Next Steps', caps: ['←', '↑', '→'], is: k => /^Arrow/.test(k) },
    { id: 'bits', name: 'Details', caps: ['1', '2', '3'], is: k => /^[0-9]$/.test(k) }
  ];                                                   // the keys sit behind where you type; the names are paragraph headers in the message itself, "how a manager would break it down" (Josh, Dec 25)
  const partHead = id => `<b class="mg-hd">${PARTS.find(x => x.id === id).name}</b>`;
  const partKeys = j => 25 + 10 * j.diff, ANSWER_KEYS = 40;           // per part
  const explainKeys = j => PARTS.length * partKeys(j);
  const partsFor = (pid, draft) => {
    const p = team[pid], j = (draft.attachments || []).map(jobOf).find(Boolean);
    return !p ? null : p.stuck ? { list: [PARTS[p.askPart || 0]], each: ANSWER_KEYS, key: pid + '?' + p.askPart }
      : j && untouched(j) && needsExplaining(p, j) ? { list: PARTS, each: partKeys(j), key: pid + j.id } : null;
  };
  const composeMount = Compose.mount;
  const needKeys = (pid, draft, base) => { const n = partsFor(pid, draft); return n ? n.list.length * n.each : base; };
  // The message really gets written, one color per part (Josh, Dec 25: "I want you to actually type out the gobbledygook
  // message like before", "color-coded"). A body line that starts with '#part:way' is drawn in that part's color, so what
  // you sent looks like what you typed. The parts are drawn over the mash box, which still does the typing.
  const plainBody = Comms.bodyHtml, plainSaid = Comms.youSaid;
  const partOf = l => { const m = /^#part:(\w+)$/.exec(l[0]); return m && m[1]; };
  Comms.bodyHtml = (lines, o) => ((lines || []).some(partOf) ? lines.map(l => (partOf(l) ? `<div class="mg-ink p-${partOf(l)}">${partHead(partOf(l))}${plainBody([l.slice(1)], o)}</div>` : plainBody([l], o))).join('') : plainBody(lines, o));
  let sending = null;                                  // the colored message on its way out
  const sendParts = (draft, go) => payload => {
    const ps = draft.parts || {}, lines = PARTS.filter(x => ps[x.id]).map(x => ['#part:' + x.id, ...ps[x.id].words]);
    sending = lines.length ? lines : null; draft.parts = {};
    go(payload); sending = null;
  };
  Comms.youSaid = (id, ...a) => {
    const body = sending; sending = null;
    plainSaid(id, ...a);
    if (body) { const c = Comms.convo(id), m = c.msgs.filter(x => x.from === 'you').pop(); m.body = body; Game.emit('quack', c); }
  };
  function partsBox(el, pidOf, draft) {
    const wrap = $('.mash-wrap', el), box = document.createElement('div');
    box.className = 'mg-parts'; wrap.appendChild(box); let buzzed = 0;
    const got = x => ((draft.parts || {})[x.id] || { n: 0 }).n;
    const paint = () => {
      const n = partsFor(pidOf(), draft);
      el.classList.toggle('mg-parted', !!n);
      if (!n) { draft.parts = {}; put(box, ''); return; }
      if (draft.partKey !== n.key || !draft.count) {                  // a new thing to explain starts empty
        if (draft.partKey !== n.key) { draft.count = 0; draft.words = []; draft.left = 0; }
        draft.partKey = n.key; draft.parts = {};
      }
      const cur = n.list.find(x => got(x) < n.each);
      put(box, '<div class="mg-any">Mash any</div>' + n.list.map(x => `<div class="mg-part mg-ink p-${x.id}${got(x) >= n.each ? ' full' : x === cur ? ' cur' : ''}"><div class="mg-ph">${x.caps.map(c => `<kbd>${c}</kbd>`).join('')}<em>✔</em></div><div class="mg-pt">${partHead(x.id)}${got(x) ? plainBody([draft.parts[x.id].words]) : '<div class="read-line"></div>'}</div></div>`).join(''));
    };
    el.addEventListener('keydown', e => {
      const n = partsFor(pidOf(), draft);
      if (!n || !e.target.closest('.mash') || e.ctrlKey || e.metaKey || e.altKey || /^(Shift|Control|Alt|Meta|CapsLock|Tab|Escape|Enter|F5|F11|F12)$/.test(e.key)) return;
      paint();
      // One section at a time, top to bottom: only its own keys fill it, any other key buzzes (Josh, Dec 29).
      const x = n.list.find(y => got(y) < n.each);
      if (!x || !x.is(e.key)) {
        e.preventDefault(); e.stopPropagation();
        if (x && !e.repeat && performance.now() - buzzed > 150) { buzzed = performance.now(); Sound.error(); }   // fast mashing doesn't pile the buzzes up
        return;
      }
      const t = draft.parts[x.id] = draft.parts[x.id] || { n: 0, left: 0, words: [] };
      t.n++;
      if (t.left-- <= 0) { t.words.push(10); t.left = 2 + Math.floor(Math.random() * 4); } else t.words[t.words.length - 1] += 9;   // as in js/compose.js
      setTimeout(paint, 0);
    }, true);
    el._parts = paint;
    paint();
  }
  // A stray Enter while mashing doesn't send half an explanation; the Send button still does.
  const guardEnter = (el, need, draft, base) => el.addEventListener('keydown', e => { if (e.key === 'Enter' && need() > base && draft.count < need()) { e.preventDefault(); e.stopPropagation(); } }, true);
  Compose.mount = (box, opts) => {
    if (!box.closest('.win[data-app="quack"]')) return composeMount(box, opts);
    const draft = opts.draft, base = opts.keys, need = () => needKeys(QuackApp.current, draft, base);
    // A quick reply with a sheet attached sends the sheet too (it used to be ignored, and they just said thumbs up).
    const mine = !!team[QuackApp.current];             // your reports get a manager's quick replies; Dana and the Boss keep Yes / No / On it / What?
    const onQuick = (id, label) => { if (!mine && (draft.attachments || []).length) $('.send-btn', box).click(); else opts.onQuick(id, label); };
    const el = composeMount(box, { ...opts, ...(mine ? { quick: REPORT_QUICK } : {}), onQuick, onSend: sendParts(draft, opts.onSend), keys: { valueOf: need } });       // read again on every key: they can get stuck while you type
    guardEnter(el, need, draft, base);
    partsBox(el, () => QuackApp.current, draft);
    return el;
  };
  function chat(to, channel) {
    if (over[to]) { answer(to, channel, calm(to) ? [['ok', '\u{1F644}'], ['hurry']] : [['when??', '\u{1F624}']]); return; }
    say(to, team[to] && team[to].job ? [['working on it', '\u{1F642}']] : [['\u{1F44D}']]);
  }
  // What a manager says to their reports (Josh, Dec 25: "more relevant answers that mean different things to your reports").
  // Each gets its own answer, from what that person is really doing. None of them unsticks anyone: that takes explaining.
  const REPORT_QUICK = [
    { id: 'status', label: '\u{1F4CA} Status?' },
    { id: 'help', label: '\u{1F64B} Need help?' },
    { id: 'nice', label: '\u{1F44F} Nice work' },
    { id: 'rush', label: '\u{1F422} No rush' }
  ];
  function quickToReport(p, id) {
    const j = p.job, done = jobs.some(x => x.by === p.id && ['review', 'done'].includes(x.state));
    const file = j ? { attachments: [j.file.id] } : {};
    if (id === 'status') {
      if (p.stuck) say(p.id, [['stuck', '\u{1F615}']], file);
      else if (j) say(p.id, [[Math.min(99, Math.round(j.t / j.dur * 100)) + '% done']], file);
      else say(p.id, [['I\'m free', '\u{1F44B}']]);
    } else if (id === 'help') {
      if (p.stuck) say(p.id, p.ask, file);
      else say(p.id, j ? [['I\'m good', '\u{1F44C}']] : [['nothing to do', '\u{1F937}']]);
    } else if (id === 'nice') say(p.id, done ? [['thank you!!', '\u{1F60A}']] : [['I haven\'t', 'finished anything', '\u{1F605}']]);
    else say(p.id, j ? [['phew', '\u{1F60C}']] : [['no rush on what?', '\u{1F914}']]);
  }
  Work.quick = ({ to, channel, reply }) => { if (team[to]) quickToReport(team[to], reply); else chat(to, channel); };
  Work.chatter = to => { if (team[to] && team[to].stuck) pinged(team[to]); else chat(to, 'quack'); return true; };
  Work.mutedMe = () => false;
  Focus.absorb = () => false;                          // no focus mode: a manager hears every ping
  Save.write = () => false; Save.autosave = () => false;   // a test never touches a real save, or anything else the browser remembers
  Storage.prototype.setItem = () => {}; Storage.prototype.removeItem = () => {};

  // ---------- the team column ----------
  let col = null;
  const heat = v => (v < 45 ? '#3CB043' : v < 75 ? '#F2A900' : '#D9342B');
  function bump(id, n) {
    const o = over[id];
    o.v = Math.max(0, Math.min(100, o.v + n));
    const el = $(`#mg-col [data-p="${id}"]`);
    if (el && n) { el.classList.remove('mg-bad', 'mg-good'); void el.offsetWidth; el.classList.add(n > 0 ? 'mg-bad' : 'mg-good'); }
    if (n < 0) Sound.meterUp(); else if (n > 0) Sound.meterDown();
  }
  function shake(id) { Sound.error(); const el = $(`#mg-col [data-p="${id}"]`); if (el) { el.classList.remove('mg-no'); void el.offsetWidth; el.classList.add('mg-no'); } }
  function bubble(p, b) { p.bubble = b; drawPerson(p); }
  function gain(p, n) {
    const from = $('#desktop').getBoundingClientRect(), face = $(`#mg-col [data-p="${p.id}"] .mg-face`).getBoundingClientRect(), s = OS.stage.getBoundingClientRect(), sc = OS.scale;
    const el = document.createElement('div');
    el.className = 'mg-xpfly' + (n ? '' : ' none'); el.textContent = `+${n} XP`;
    el.style.left = (from.left - s.left + from.width * 0.4) / sc + 'px'; el.style.top = '320px';
    OS.stage.appendChild(el);
    setTimeout(() => { el.style.left = (face.left - s.left) / sc + 26 + 'px'; el.style.top = (face.top - s.top) / sc + 26 + 'px'; el.classList.add('go'); }, 650);
    setTimeout(() => {
      el.remove();
      if (!n) { Sound.muteBoop(); return; }
      p.xp += n; p.gained += n; Sound.meterUp();
      if (p.xp >= p.need) {
        setTimeout(() => {
          p.lvl0 = p.lvl0 || p.lvl; p.lvl++; p.xp -= p.need; p.need = Math.round(p.need * 1.6);
          drawPerson(p); Sound.sparkle(); setTimeout(() => Sound.chime(), 250);
          const row = $(`#mg-col [data-p="${p.id}"]`);
          row.classList.add('mg-level'); setTimeout(() => row.classList.remove('mg-level'), 2600);
        }, 700);
      }
      drawPerson(p);
    }, 1450);
  }
  const BUB = { '?': '?', '!': '!', idea: '\u{1F4A1}', zz: '\u{1F4A4}', file: () => Files.ICON.xlsx };
  function personHtml(id) {
    return `<div class="mg-p dropzone" data-p="${id}"><div class="mg-face"><span class="mg-head">${UI.head(Game.people[id], { size: 52 })}</span><b class="mg-bub"></b></div>
      <div class="mg-info"><div class="mg-name">${nameOf(id)}<b class="mg-lvl"></b></div><i class="mg-work"><i></i></i><i class="mg-xp"><i></i></i></div><div class="mg-lvup">LEVEL UP!</div></div>`;
  }
  function overHtml(id) {
    return `<div class="mg-p mg-over${id === 'dana' ? ' dropzone' : ''}" data-p="${id}"><div class="mg-face"><span class="mg-head"></span><b class="mg-bub">${OS.app('quack').iconSvg}</b></div>
      <div class="mg-info"><div class="mg-name">${nameOf(id)}<span title="Waiting on you">⏳</span></div><i class="mg-imp"><i></i></i></div></div>`;
  }
  function buildColumn() {
    col = document.createElement('div');
    col.id = 'mg-col';
    // Two labeled groups (Josh, Dec 25: "your reports" instead of "your team", and the people over you in the same theme)
    col.innerHTML = `<section class="mg-group"><h3>Your Reports</h3>${Object.keys(team).map(personHtml).join('')}<button class="mg-standup">${Meeting.app.iconSvg}Standup</button></section>
      <section class="mg-group"><h3>Management</h3>${Object.keys(over).map(overHtml).join('')}</section>`;
    OS.stage.appendChild(col);
    Object.keys(team).forEach(id => {
      const el = $(`[data-p="${id}"]`, col);
      el._onDrop = f => dropOnPerson(id, f);
      el.addEventListener('click', () => { if (meet) { ask(id); return; } Sound.unlock(); Sound.click(); const p = team[id]; if (p.bubble === '!') bubble(p, null); talkTo(p); });
    });
    $('.mg-standup', col).addEventListener('click', () => { Sound.unlock(); startMeet(); });
    $('[data-p="dana"]', col)._onDrop = dropOnDana;
    Object.keys(over).forEach(id => $(`[data-p="${id}"]`, col).addEventListener('click', () => { Sound.unlock(); Sound.click(); QuackApp.open(id); }));
  }
  const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
  function drawPerson(p) {
    if (!col) return;
    const el = $(`[data-p="${p.id}"]`, col), j = p.job;
    put($('.mg-lvl', el), 'Lv ' + p.lvl);
    // No status words (Josh, Dec 25: "as iconic as possible"): the bubble and the bar say it.
    el.classList.toggle('busy', !!j && !p.stuck && !meet);
    el.classList.toggle('stuck', !!p.stuck);
    el.classList.toggle('inmeet', !!meet);
    $('.mg-work', el).style.visibility = j ? '' : 'hidden';
    $('.mg-work i', el).style.width = j ? Math.min(100, j.t / j.dur * 100) + '%' : '0';
    $('.mg-xp i', el).style.width = Math.min(100, p.xp / p.need * 100) + '%';
    const b = $('.mg-bub', el), now = p.bubble || (p.tired > 0 ? 'zz' : null), h = now ? (typeof BUB[now] === 'function' ? BUB[now]() : BUB[now]) : '';
    if (b._h !== h) { put(b, h); b.className = 'mg-bub' + (now ? ' on b-' + ({ '?': 'q', '!': 'x' }[now] || now) : ''); }
  }
  function drawOver(o) {
    const el = $(`[data-p="${o.id}"]`, col);
    const mood = project.state === 'sent' || project.state === 'over' ? 1 : o.v < 45 ? 0 : -1;
    if (el._mood !== mood) { el._mood = mood; $('.mg-head', el).innerHTML = UI.head(Game.people[o.id], { size: 44, mood }); }
    Object.assign($('.mg-imp i', el).style, { width: o.v + '%', background: heat(o.v) });
    $('.mg-bub', el).classList.toggle('on', Comms.convo(o.id).unread > 0);      // they wrote to you
  }

  // ---------- Dogpile ----------
  let boardEl = null, boardDirty = false;
  const STARS = n => `<span class="mg-diff" title="How hard it is">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;   // words were tried (Josh, Dec 25: "Go back to the stars")
  const face = (id, size = 26, mood = 0) => UI.head(Game.people[id], { size, mood });
  function cardHtml(j) {
    // Planner-style cards (Josh, Dec 25: picked A of mockups/dogpile-planner.html, "you don't need to put the person in their
    // whole own unique row... top right and smaller"): a tag only when it needs you, a circle that fills up, a small face.
    const bad = j.state === 'review' && (j.seen || j.returned) ? problems(j) : 0;
    const [tag, k] = bad ? [`${bad} to fix`, 'chk'] : { new: [], working: team[j.by] && team[j.by].stuck ? ['Stuck', 'bad'] : [], review: ['Check it', 'chk'],
      blocked: project.fileSent ? ['New file', 'chk'] : j.asked ? ['Waiting', 'wait'] : ['Wrong file', 'bad'], done: [] }[j.state];
    const who = j.state === 'new' ? '' : (j.state === 'blocked' && j.asked) || (j.state === 'review' && j.returned) ? 'dana' : j.by;
    return `<div class="bd-card mg-card s-${j.state}${j.fresh ? ' fresh' : ''}" data-id="${j.id}">
      ${who ? `<div class="mg-st">${circle(j)}${tag ? `<span class="mg-tag t-${k}">${tag}</span>` : ''}<span class="mg-who" title="${nameOf(who)}">${face(who, 22, who === 'dana' ? -1 : 0)}</span></div>` : ''}
      <div class="mg-file">${Files.ICON.xlsx}<b>${Comms.esc(j.file.name)}</b></div>
      <div class="mg-meta">${CAL}<small>${Tickets.FILES[j.file.defId].modified}</small>${STARS(j.diff)}</div></div>`;
  }
  const CAL = '<svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="#707070"><rect x="1" y="1.5" width="11" height="10.5" rx="1.5"/><path d="M1 4.8h11"/></svg>';
  const share01 = j => (j.state === 'review' ? 1 : j.state === 'working' ? j.t / j.dur : 0);
  const circle = j => BoardApp.circle(share01(j), { done: j.state === 'done', on: ['working', 'review'].includes(j.state) });
  // Two levels (Josh, Dec 25): every project, then the files of the one you opened. Click the project's name to go back up.
  let inside = false;
  const jobLook = j => (j.state === 'working' ? (team[j.by].stuck ? 'q' : 'on') : j.state === 'review' ? 'chk' : j.state === 'blocked' ? 'bad' : j.state === 'done' ? 'ok' : 'new');
  function projectHtml() {
    const ready = allDone(), n = jobs.filter(j => j.state === 'done').length, closed = project.state === 'closed';
    const minis = jobs.map(j => { const k = jobLook(j); return `<span class="mg-mini k-${k}">${k === 'on' || k === 'q' ? face(j.by, 24) : Files.ICON.xlsx}<b>${{ q: '?', chk: '\u{1F50D}', bad: '!', ok: '✔' }[k] || ''}</b></span>`; }).join('');
    return `<div class="mg-proj${ready ? ' ready' : ''} s-${project.state}${inside ? '' : ' card'}" data-id="project" title="${inside ? 'All projects' : ''}">${inside ? '<b class="mg-back">‹</b>' : ''}${face('dana', 40, over.dana.v < 45 ? 0 : -1)}
      <div class="mg-pt0"><b>Q3 campaign</b><small>From ${nameOf('dana')}</small><small>${closed ? '3 files' : `${n} / 3 files${n === 3 ? ' ✔' : ''}`}</small></div>
      ${closed ? '' : `<i class="mg-imp"><i style="width:${n / 3 * 100}%;background:#3CB043"></i></i>`}${inside || closed ? '' : `<div class="mg-minis">${minis}</div>`}</div>`;   // jobs done; Dana's patience is only in the column
  }
  function renderBoard() {
    if (!boardEl || !boardEl.isConnected) return;
    if ($('.drag-ghost', OS.stage)) { boardDirty = true; return; }    // never redraw a card out from under your mouse
    boardDirty = false;
    const inCol = { todo: j => j.state === 'new', doing: j => ['working', 'review', 'blocked'].includes(j.state), done: j => j.state === 'done' };
    const at = { closed: 'todo', open: 'doing', sent: 'done', over: 'done' }[project.state];    // where the project itself sits, one level up
    boardEl.innerHTML = `<div class="bd-app mg-board"><div class="mg-top">${inside ? projectHtml() : '<div class="mg-home">All projects</div>'}</div><div class="bd-cols">${[['todo', 'New'], ['doing', 'In progress'], ['done', 'Done']].map(([k, label]) => {
      const cs = inside ? jobs.filter(inCol[k]).map(cardHtml) : at === k ? [projectHtml()] : [];
      return `<div class="bd-col" data-col="${k}"><div class="bd-colh"><span>${label}</span><b>${cs.length}</b></div>${cs.join('')}</div>`;
    }).join('')}</div></div>`;
    boardEl.querySelectorAll('.mg-card').forEach(el => {
      // "Check it" opens the file (Josh, Dec 25); Assign and Ask Dana are in the bar above the open sheet, and on right-click.
      const j = jobs.find(x => x.id === el.dataset.id), menu = () => { Sound.unlock(); if (j.state === 'review') openJob(j); else menuUnder($('.mg-file', el), cardItems(j)); };
      if (['new', 'review'].includes(j.state) || (j.state === 'blocked' && !j.asked)) { Clip.draggable(el, j.file.id); el._onClick = menu; } else el.addEventListener('click', menu);
      if (j.fresh) setTimeout(() => { j.fresh = false; }, 900);
    });
    const pr = $('.mg-proj', boardEl);
    if (pr) {
      const flip = () => { Sound.click(); travel(() => { inside = !inside; renderBoard(); }); };
      const go = () => {
        if (project.state === 'closed') { burst(); return; }
        Sound.unlock();
        if (allDone()) menuUnder(pr, [{ label: `<span class="mg-menu">${face('dana')}Send to Dana</span>`, fn: () => dropOnDana('project') }, '-',      // all finished: click it, then send it
          { label: `<span class="mg-menu">${inside ? 'All projects' : 'See the files'}</span>`, fn: flip }]);
        else flip();
      };
      if (project.state === 'closed' || allDone()) { Clip.draggable(pr, 'project', { peek: () => ({ kind: 'xlsx', name: 'Q3 campaign' }) }); pr._onClick = go; } else pr.addEventListener('click', go);
    }
    paintBoard();
  }
  function openJob(j) {
    if (j.by && team[j.by].bubble === 'file' && j.state === 'review') bubble(team[j.by], null);
    j.seen = true; boardDirty = true;
    Sound.click(); Files.openFile(j.file);
  }
  function paintBoard() {                              // the moving parts only
    if (!boardEl || !boardEl.isConnected) return;
    jobs.forEach(j => { if (j.state === 'working') { const b = $(`.mg-card[data-id="${j.id}"] .bd-pie`, boardEl); if (b) b.setAttribute('stroke-dasharray', BoardApp.pie(share01(j))); } });
  }
  function burst() {                                   // the project breaks into its jobs
    if (project.state !== 'closed') return;
    Sound.unlock();
    Sound.click();                                     // no breaking sound (Josh, Dec 25: "I hate that sound")
    travel(() => {
      jobs.forEach(j => { j.file = Files.download(j.def, 'Documents'); });
      project.state = 'open'; inside = true;
      draw();
    });
  }
  // Between the two levels (Josh, Dec 25: "a cleaner transition"): the project's face and name glide from its card up to
  // the bar (or back down), and its files slide out from under the bar. The columns never move.
  function travel(change) {
    const parts = () => [...boardEl.querySelectorAll('.mg-proj > .head, .mg-pt0')];
    const from = parts().map(e => e.getBoundingClientRect());
    change();
    const b = $('.mg-board', boardEl), way = inside ? 'mg-in' : 'mg-out', ease = 'cubic-bezier(0.3, 0, 0.1, 1)';
    b.classList.add(way); setTimeout(() => b.classList.remove(way), 450);
    showGuide();                                       // no arrow or glow until things have landed
    parts().forEach((e, i) => {
      if (!from[i]) return;
      const r = e.getBoundingClientRect();
      e.animate([{ transform: `translate(${(from[i].left - r.left) / OS.scale}px, ${(from[i].top - r.top) / OS.scale}px)` }, { transform: 'none' }], { duration: 320, easing: ease });
    });
    const appear = (sel, y, wait) => boardEl.querySelectorAll(sel).forEach((e, i) => e.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, delay: wait + i * 50, easing: 'ease-out', fill: 'backwards' }));
    appear('.mg-card', -18, 160);
    appear('.mg-back, .mg-home, .mg-proj > .mg-imp, .mg-minis', 0, 180);
  }
  BoardApp.build = root => { boardEl = root; renderBoard(); };
  function draw() {
    Object.values(team).forEach(drawPerson); Object.values(over).forEach(drawOver);
    renderBoard(); syncGrid();
    $('.mg-standup', col).style.visibility = project.state === 'open' ? '' : 'hidden';
    OS.badge('board', project.state === 'closed' ? 1 : jobs.filter(j => (j.state === 'new' && j.file) || j.state === 'review').length);
  }

  // ---------- small additions to Quack ----------
  const quackBuild = QuackApp.build;
  QuackApp.build = root => {
    quackBuild(root);
    const lee = $('.q-item[data-c="lee"]', root), nh = lee.cloneNode(true), p = Game.people.newhire;
    nh.dataset.c = 'newhire';
    const av = $('.avatar', nh); av.style.background = p.color; av.textContent = 'N';
    [...nh.childNodes].forEach(n => { if (n.nodeType === 3) n.textContent = p.name; });
    $('.q-dot', nh).className = 'q-dot on';
    lee.after(nh);
    // Drop a sheet anywhere in a chat, or on a name in the list.
    Clip.dropzone($('.q-main', root), id => { const f = Files.byId(id); if (f) handOff(QuackApp.current, [f]); });
    [...Object.keys(team).map(id => [id, f => dropOnPerson(id, f)]), ['dana', dropOnDana]].forEach(([id, fn]) => Clip.dropzone($(`.q-item[data-c="${id}"]`, root), fn));
    Game.emit('quackRead');                            // redraw the list, so the new row gets its badge
  };
  const quackOpen = QuackApp.open;
  QuackApp.open = id => {                              // clicking a person always lands on their newest message
    const r = quackOpen(id), box = $('.win[data-app="quack"] [data-msgs]');
    [0, 150, 450].forEach(ms => setTimeout(() => { if (box) box.scrollTop = box.scrollHeight; }, ms));
    return r;
  };
  const quackWin = () => (OS.isVisible('quack') ? $('#desktop > .win[data-app="quack"]') : null);
  const composing = () => { const w = quackWin(); return !!w && OS.isFocused('quack') && !!$('.att-chip[data-id]', w); };
  function inject() {
    const w = quackWin();
    if (!w) return;
    const cur = QuackApp.current, comp = $('[data-compose]', w);
    // Dana's chat: ask for the right file
    let ask = $('.mg-ask', w);
    if (cur === 'dana' && askJob && !askJob.asked && !$('.att-chip[data-id]', comp)) {
      if (!ask) {
        ask = document.createElement('div'); ask.className = 'ask-row mg-ask';
        ask.innerHTML = '<button class="bevel-btn ask-btn">\u{1F4C4} Ask for the right file</button>';
        comp.before(ask);
        $('button', ask).addEventListener('click', () => { Sound.unlock(); ask.remove(); handOff('dana', [askJob.file]); });   // attaches it; you write and Send
      }
    } else if (ask) ask.remove();
    // Handing over work: they get it as you explain (the reply's own meter)
    const p = team[cur], chip = $('.att-chip[data-id]', comp), j = chip && jobOf(chip.dataset.id);
    const cbox = $('.compose', comp);
    if (cbox && cbox._parts) cbox._parts();
    comp.classList.toggle('mg-long', !!(p && (p.stuck || (j && untouched(j) && needsExplaining(p, j)))));
    if (p && (p.stuck || (j && untouched(j) && needsExplaining(p, j)))) {
      const got = parseFloat($('.meter i', comp).style.width) >= 100;
      const want = got ? 'idea' : '?';
      if (p.bubble !== want) { bubble(p, want); if (got) Sound.sparkle(); }
    }
    if (p && p.bubble === 'file' && OS.isFocused('quack') && !jobs.some(x => x.by === cur && x.state === 'review')) bubble(p, null);
  }
  const abandoned = () => Object.values(team).forEach(p => {
    if (p.stuck) { if (p.bubble !== '?' && !(share && share.pid === p.id) && !(OS.isFocused('quack') && QuackApp.current === p.id)) bubble(p, '?'); return; }
    if ((p.bubble === '?' || p.bubble === 'idea') && !(composing() && QuackApp.current === p.id) && !(share && share.pid === p.id)) { if (++p.idle > 12) { p.idle = 0; bubble(p, null); } } else p.idle = 0; });

  // ---------- "what do I click next": the game's own arrow (js/coach.js) ----------
  let guide = { key: '', el: null, since: 0 };
  const seen = {};
  const dock = id => $(`#dock .icon[data-icon="${id}"]`);
  // A step on the board: first bring the board up, then open the project, then the step itself.
  const onBoard = (key, el) => (!OS.isFocused('board') ? ['board', dock('board')] : !inside ? ['into', $('.mg-proj', boardEl)] : [key, el()]);
  const cardOf = j => () => $(`.mg-card[data-id="${j.id}"]`, boardEl);
  function next() {
    if (document.querySelector('#stage > .modal-shade, #stage > .ctx-menu, .mg-board.mg-in, .mg-board.mg-out') || project.state === 'sent' || project.state === 'over') return null;
    if (share) {
      const full = parseFloat($('.meter i', share.el).style.width) >= 100;
      return ($('.mg-long', share.el) || (share.pid === 'dana' && share.draft.attachments.length === 1)) && !full ? ['mash', $('.mash', share.el)] : ['send', $('.send-btn', share.el)];
    }
    if (project.state === 'mail') return OS.isFocused('inbox') ? ['mail', $('.win[data-app="inbox"] .mrow')] : ['inbox', dock('inbox')];
    if (project.state === 'closed') return OS.isFocused('board') ? ['open', $('.mg-proj', boardEl)] : ['board', dock('board')];
    if (meet) {
      if (meet.talk || !OS.isFocused('meeting')) return null;
      const tile = id => $(`.tile[data-who="${id}"]`, meetRoot), ids = Object.keys(meet.who), up = ids.find(id => meet.who[id].hand);
      if (up) return ['m-hand', tile(up)];
      if (meetDone()) return ['m-end', $('.leave-btn', meetRoot)];
      if (ids.some(id => meet.who[id].show.includes('?'))) return null;                          // a hand is about to go up
      const first = ids.filter(id => !meet.who[id].asked).sort((a, b) => questions(team[b]) - questions(team[a]))[0];
      return first ? ['m-ask', tile(first)] : null;
    }
    const w = quackWin(), qf = w && OS.isFocused('quack'), cur = QuackApp.current;
    if (qf && $('.mg-ask', w)) return ['ask', $('.mg-ask button', w)];
    if (composing()) {
      const p = team[cur], send = $('.send-btn', w), j = p && jobOf($('.att-chip[data-id]', w).dataset.id);
      if (p && j && untouched(j) && needsExplaining(p, j) && parseFloat($('.meter i', w).style.width) < 100) return ['mash', $('.mash', w)];
      return ['send' + (p ? '' : 'dana'), send];
    }
    if (OS.isFocused('grid') && $('.mg-bar')) {
      const f = GridApp.current(), j = f && jobOf(f.id), b = id => $(`.mg-bar [data-mg="${id}"]`);
      if (j && j.state === 'blocked' && b('ask')) return ['askbtn', b('ask')];      // only once someone has told you
      if (j && b('ok') && !problems(j)) return ['ok', b('ok')];
      if (j && j.state === 'review' && !j.mine && b('give') && Object.values(team).some(p => !p.job)) return ['assign', b('give')];
      return null;                                     // busy fixing it
    }
    const back = jobs.find(j => j.state === 'review' && j.returned);
    if (back) return qf && cur === 'dana' ? ['pic', $(`.mg-shotcard[data-open="${back.file.id}"]`, w)] : onBoard('checkBack', cardOf(back));
    // First time stuck: ping them. Stuck again: that's what the standup is for.
    const st = Object.values(team).find(p => p.stuck);
    if (st) {
      return stucks > 1 && !meetsHeld ? ['standup', $('.mg-standup', col)] : ['ping', $(`#mg-col [data-p="${st.id}"]`)];
    }
    const lee = Object.values(team).find(p => p.bubble === '!');
    if (lee &&!(qf && cur === lee.id)) return ['bang', $(`#mg-col [data-p="${lee.id}"]`)];
    if (askJob && !askJob.asked && askJob.state === 'blocked') return ['toDana', $('#mg-col [data-p="dana"]')];
    if (project.fileSent && jobs[2].wrong) return qf && cur === 'dana' ? ['dl', [...w.querySelectorAll('.q-dl')].pop()] : ['danaFile', $('#mg-col [data-p="dana"]')];
    const rev = jobs.find(j => j.state === 'review');
    if (rev) return qf && cur === rev.by ? ['file', [...w.querySelectorAll('.q-open')].pop()] : onBoard('check', cardOf(rev));
    const fresh = jobs.find(j => j.state === 'new'), free = Object.values(team).filter(p => !p.job);
    // Click the file, then click who gets it (Josh, Dec 25: "just be to left-click the file"). Dragging still works; it's never taught.
    if (fresh && free.length) return onBoard('give', cardOf(fresh));
    if (allDone()) return OS.isFocused('board') ? ['sendAll', $('.mg-proj', boardEl)] : ['board', dock('board')];
    return null;
  }
  function showGuide() {
    const dragging = !!$('.drag-ghost', OS.stage);
    col.classList.toggle('dragging', dragging);
    const n = dragging ? null : next(), key = n ? n[0] : '';
    if (key !== guide.key) { if (guide.shown) seen[guide.key] = (seen[guide.key] || 0) + 1; guide = { key, since: performance.now(), shown: false, el: guide.el }; }
    // The first two times at once; after that only if you seem stuck.
    const on = !!n && !!n[1] && ((seen[key] || 0) < 2 || performance.now() - guide.since > 8000);
    const el = on ? n[1] : null;
    if (on) guide.shown = true;
    if (guide.el && guide.el !== el) guide.el.classList.remove('ob-pulse');
    guide.el = el;
    if (el) { el.classList.add('ob-pulse'); OS.stage.style.setProperty('--mg-r', getComputedStyle(el).borderRadius); }
    // The first two times you open a file's menu, everyone you could pick is lit (all of them: who gets it is your call).
    OS.stage.classList.toggle('mg-pick', (seen.give || 0) < 3);
  }

  // ---------- time ----------
  const STEP = 0.2;
  function tick() {
    if (Game.paused) return;
    if (project.state === 'open') {
      project.secs += STEP;
      Object.values(over).forEach(o => {
        o.v = Math.min(100, o.v + 100 / o.secs * STEP * (o.id === 'dana' && project.waiting ? 2.5 : 1));   // waiting on HER still counts against you
      });
      const { dana, boss } = over;
      if (dana.v >= 50 && !dana.said) { dana.said = true; say('dana', [['status??', '\u{1F624}']], { needsReply: true }); }
      if (dana.v >= 100 && !dana.told) { dana.told = true; bump('boss', 30); say('boss', [['Dana says', 'you\'re late', '\u{1F624}']], { needsReply: true }); }
      OS.setMinutes(9 * 60 + Math.floor(project.secs / 4));
    }
    if (meet) meetTick();
    else Object.values(team).forEach(p => {
      const j = p.job, slow = p.tired > 0;
      if (slow) p.tired -= STEP;
      if (!j || p.stuck) return;
      j.t += slow ? STEP / 2 : STEP;
      if (!j.rework && j.stops[0] && j.t >= j.dur * j.stops[0]) getStuck(p, j);
      else if (j.wrong && p.lvl >= 3 && j.t > j.dur * 0.2) foundWrongFile(p, j);
      else if (j.t >= j.dur) finish(p, j);
    });
    if (boardDirty) renderBoard();
    Object.values(team).forEach(drawPerson); Object.values(over).forEach(drawOver);
    paintBoard(); syncGrid(); inject(); drawShare(); abandoned(); showGuide();
  }

  // ---------- start ----------
  Game.on('mailRead', e => { if (e.from === 'dana' && project.state === 'mail') { project.state = 'closed'; draw(); } });
  const load = (tag, props) => new Promise(done => { const el = Object.assign(document.createElement(tag), props); el.onload = el.onerror = done; document.head.appendChild(el); });
  (async () => {
    // (Game.day stays 1: a later day only sets off things that belong to other days, like Elevator FM's new stations.)
    Access.state.quack = 'ready'; Access.state.insight = 'ready';
    HUD.setTitle('Manager');
    await Promise.all([LOOK + 'theme-manager.css', LOOK + 'theme-mac.css', LOOK + 'monitors.css', 'css/manager.css'].map(href => load('link', { rel: 'stylesheet', href })));
    await load('script', { src: LOOK + 'dock.js' });
    document.documentElement.classList.add('os-manager', 'mg');
    OS.showIcon('board');
    Object.assign(InboxApp, { x: 40, y: 12, width: 960, height: 580 });
    Object.assign(BoardApp, { x: 6, y: 14, width: 640, height: 520, windowTitle: 'Dogpile - Your team\'s jobs' });
    Object.assign(QuackApp, { x: 548, y: 24, width: 484, height: 570 });   // beside Dogpile: whichever is in front, you can read both
    Object.assign(GridApp, { x: 150, y: 20, width: 860, height: 570 });
    Dock.set(true);
    buildColumn(); draw();
    Object.values(team).forEach(drawPerson); Object.values(over).forEach(drawOver);
    // How to play, on a dimmed screen (Josh, Dec 29). Nothing starts until it's closed.
    await load('script', { src: 'mockups/how-screen.js?v=3' });
    const [reports, bosses] = col.querySelectorAll('.mg-group');
    await HowScreen.show(OS.stage, [
      { box: reports, text: 'A <span style="color:#FFD400">?</span> means someone is stuck.<br>Left-click that person.', side: 'left' },
      { box: bosses, text: 'Dana and the Boss get mad waiting.<br>Left-click a face to send an update.', side: 'left' },
      { box: dock('board'), text: 'Open Dogpile. Left-click a job,<br>then pick who does the work.', side: 'above' }
    ], [300, 330]);
    setInterval(tick, STEP * 1000);
    setTimeout(() => Comms.email({ from: 'dana', subj: 'Q3 campaign project', attachments: [],
      body: [['new project', '\u{1F4C8}'], ['3 files, all on', '@board'], ['need it', 'today', '\u{1F6A8}']] }), 900);
  })();

  return { team, over, jobs, project, get meet() { return meet; } };
})();
