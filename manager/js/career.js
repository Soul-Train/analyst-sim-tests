// Career: one segmented bar per tier. Each tick is a minor promotion (new title, a raise of a few cents);
// the end of the bar is the big promotion. Checked once at the end of each day (Payday report).
// Career points for a day = Impact earned + half of Velocity and Synergy earned (Game.earned since the last check).
const Career = (() => {
  // `at` = career points needed. Segments get longer as you go: early ticks come fast, the last stretch feels earned.
  const STEPS = [
    { title: 'Junior Analyst I', short: 'I', at: 0 },
    { title: 'Junior Analyst II', short: 'II', at: 100, raise: 0.04 },
    { title: 'Junior Analyst III', short: 'III', at: 250, raise: 0.07 },
    { title: 'Principal Junior Analyst', short: 'Principal', at: 430, raise: 0.01 }
  ];
  const END = { title: 'Analyst I', short: 'ANALYST', at: 650 };
  // TODO(STORYBOARD 3b): the big promotion also needs the showcase + the Promotion Conversation; for now the bar caps at END.

  const STANDING0 = () => ({ band: 'mid', week1: [], tasks: 0, good: 0, fast: 0, prev: 'mid', moved: null, lastGrade: null });
  const state = { points: 0, step: 0, raise: 0, base: { impact: 0, velocity: 0, synergy: 0 }, lean: { people: 0, insight: 0, plumbing: 0 }, standing: STANDING0() };

  // ---------- Standing (Josh, Nov 7): how the office sees you. Hidden; HR's daily rating shows it ----------
  // Each day gets a grade: 'bad' (tasks left undone, no-shows, spam, getting muted), 'great' (everything done, first
  // try, fast, nothing bad) or 'ok'. Week 1 is the first impression: the band is the majority of your days so far.
  // From Week 2 a great day moves you up one band and a bad day down one, so one really good day climbs you out.
  const BANDS = ['low', 'mid', 'high'];
  const RATING = { low: 'Needs Improvement', mid: 'Meets Expectations', high: 'Exceeds Expectations' };
  function grade() {
    const s = state.standing, td = Game.today();
    const left = Work.tickets.filter(t => t.state === 'open' && !t.noCredit && !t.offBooks).length;
    const neg = 2 * (td.lateMeetings || 0) + 2 * (td.missedCalls || 0) + Math.floor((td.chatSpam || 0) / 3)
      + Math.floor((td.ignoredPings || 0) / 3) + Math.floor((td.overdue || 0) / 2) + 3 * (td.mutedYou || 0);   // pings and overdue nag repeatedly
    const all = s.tasks + left;
    if (neg >= 5 || (all >= 2 && s.tasks / all < 0.5)) return 'bad';
    if (s.tasks >= 2 && !left && s.good / s.tasks >= 0.75 && s.fast / s.tasks >= 0.5 && neg <= 1) return 'great';
    return 'ok';
  }
  function judgeDay() {
    const s = state.standing, g = grade();
    s.prev = s.band; s.lastGrade = g;
    if (Game.day <= 5) {
      s.week1.push(g);
      const n = s.week1.length, bad = s.week1.filter(x => x === 'bad').length, great = s.week1.filter(x => x === 'great').length;
      s.band = bad * 2 > n ? 'low' : great * 2 > n ? 'high' : 'mid';
    } else {
      const i = BANDS.indexOf(s.band) + (g === 'great' ? 1 : g === 'bad' ? -1 : 0);
      s.band = BANDS[Math.max(0, Math.min(2, i))];
    }
    s.moved = s.band === s.prev ? null : BANDS.indexOf(s.band) > BANDS.indexOf(s.prev) ? 'up' : 'down';
    s.tasks = s.good = s.fast = 0;
  }
  const standing = () => state.standing.band;

  // ---------- Leanings (CAREERS.md 2): three hidden scores from what you actually do ----------
  // Most weight on delivering well (accepted on the first try) and fast. Shown only on Friday's report, as
  // "Strengths observed" with HR's names. Later: they decide which job fits you (the Week 2 application).
  const LEAN = [['people', 'Stakeholder Alignment'], ['insight', 'Insight Storytelling'], ['plumbing', 'Data Plumbing Excellence']];
  function lean(k, n) { if (n > 0) state.lean[k] = (state.lean[k] || 0) + n; }
  // A delivered task: q = how well (0-1). Which leaning it feeds depends on the kind of work.
  function task(t, q) {
    const mins = OS.minutes - (t.arrived || OS.minutes);
    const s = state.standing;
    s.tasks++; if (q === 1) s.good++; if (mins <= 40) s.fast++;
    const n =(Math.round(6 * q) + (q === 1 ? 4 : 0) + (mins <= 40 ? 3 : mins <= 80 ? 1 : 0)) * (t.trial ? 2 : 1);
    if (t.spec.cleanOnly || (t.correct === 'wh' && t.spec.table)) lean('plumbing', n);
    else if (t.correct === 'wh') { lean('plumbing', Math.ceil(n / 2)); lean('insight', Math.ceil(n / 2)); }
    else lean('insight', n);
  }
  // Small things that add up (Game.stat keys).
  const STAT_LEAN = {
    callouts: ['people', 2], volunteered: ['people', 3], meetings: ['people', 1], quick_yes: ['people', 1], quick_onit: ['people', 1],
    snips: ['insight', 1], dashSaves: ['insight', 1], pops: ['insight', 1], filterClicks: ['insight', 0.25],
    whDirect: ['plumbing', 3], columnsCleaned: ['plumbing', 1], saves: ['plumbing', 0.25]
  };
  Game.on('stat', key => { const s = STAT_LEAN[key]; if (s) lean(s[0], s[1]); });

  // The bars on the report: each is the share of your strongest, so the top one is always full.
  function strengths(box) {
    const v = LEAN.map(([k]) => state.lean[k] || 0), top = Math.max(1, ...v);
    box.innerHTML = `<div class="cr-head">Strengths observed <span>(per HR)</span></div>` + LEAN.map(([k, name], i) => `
      <div class="st-row"><span class="st-name">${name}</span><div class="st-track"><div class="st-fill" data-w="${(100 * v[i] / top).toFixed(1)}"></div></div></div>`).join('');
    setTimeout(() => box.querySelectorAll('.st-fill').forEach(f => { f.style.width = f.dataset.w + '%'; }), 50);
  }

  function dayPoints() {
    const e = Game.earned, b = state.base;
    return Math.max(0, Math.round((e.impact - b.impact) + 0.5 * ((e.velocity - b.velocity) + (e.synergy - b.synergy))));
  }

  // The end-of-day check: commits the day's points, returns what happened (for the report and the pay stub).
  let last = null;
  function check() {
    lean('people', Math.round(0.15 * Math.max(0, Game.earned.synergy - state.base.synergy)));   // people liked working with you
    judgeDay();
    const before = state.points, gained = dayPoints();
    const after = Math.min(END.at, before + gained);
    const from = state.step;
    while (state.step + 1 < STEPS.length && after >= STEPS[state.step + 1].at) state.step++;
    const promos = STEPS.slice(from + 1, state.step + 1);
    promos.forEach(p => { state.raise += p.raise || 0; });
    state.points = after;
    state.base = { ...Game.earned };
    if (promos.length && !state.path) Game.title = STEPS[state.step].title;   // after the Week 2 offer the role's title sticks
    return (last = { before, after, gained, promos, raiseNow: promos.reduce((s, p) => s + (p.raise || 0), 0) });
  }

  const pct = p => (100 * p / END.at).toFixed(2) + '%';
  const cents = v => '+$' + v.toFixed(2) + '/hr';

  // Draws the bar into `box` and fills it from yesterday's points to today's. Each tick crossed stamps a title.
  function show(box, r = last) {
    const ticks = STEPS.slice(1).concat(END);
    box.innerHTML = `
      <div class="cr-head">Performance Check-In <span>Career points today: +${r.gained}</span></div>
      <div class="cr-row">
        <div class="id-badge cr-badge" data-badge><div class="idb-clip"></div><div class="idb-photo">\u{1F642}</div>
          <div class="idb-text"><div class="idb-name">You</div><div class="idb-title" data-title>${STEPS[state.step - r.promos.length].title}</div></div></div>
        <div class="cr-barwrap">
          <div class="cr-labels">${[STEPS[0]].concat(ticks).map(s => `<span class="cr-lab${r.before >= s.at ? ' got' : ''}" data-at="${s.at}" style="left:${pct(s.at)}">${s.short}</span>`).join('')}</div>
          <div class="cr-track"><div class="cr-fill" style="width:${pct(r.before)}"></div>
            ${ticks.map(s => `<i class="cr-tick" style="left:${pct(s.at)}"></i>`).join('')}</div>
          <div class="cr-msg" data-msg></div>
        </div>
      </div>`;
    const fill = box.querySelector('.cr-fill'), msg = box.querySelector('[data-msg]');
    const badge = box.querySelector('[data-badge]'), title = box.querySelector('[data-title]');
    return new Promise(done => {
      const t0 = performance.now(), dur = 600 + 1800 * Math.min(1, (r.after - r.before) / 150);
      let i = 0;
      const frame = now => {
        const k = Math.min(1, (now - t0) / dur), p = r.before + (r.after - r.before) * (1 - Math.pow(1 - k, 2));
        fill.style.width = pct(p);
        while (i < r.promos.length && p >= r.promos[i].at) promote(r.promos[i++]);
        if (k < 1) return setTimeout(() => frame(performance.now()), 30);   // not rAF: keeps going in a hidden tab
        box.querySelectorAll('.cr-lab').forEach(l => l.classList.toggle('got', r.after >= +l.dataset.at));
        if (!r.promos.length) {
          const nx = STEPS[state.step + 1] || END, pv = STEPS[state.step];
          const f = Math.floor(100 * (r.after - pv.at) / (nx.at - pv.at));
          msg.innerHTML = `Progress toward <b>${nx.title}</b>: ${f}%`;
        }
        setTimeout(done, r.promos.length ? 900 : 300);
      };
      frame(t0);
    });
    function promote(s) {
      Sound.chime();
      title.textContent = s.title;
      badge.classList.remove('promo'); void badge.offsetWidth; badge.classList.add('promo');
      if (!state.path) HUD.setTitle(s.title, true);
      msg.innerHTML = `<span class="cr-sys">\u{1F4BE} HR record updated <span class="cr-field">Title: <b>${s.title}</b></span></span> <span class="cr-raise">Raise: ${cents(s.raise || 0)}*</span>`;
    }
  }

  const dump = () => JSON.parse(JSON.stringify(state));
  const load = d => { Object.assign(state, d); state.lean = Object.assign({ people: 0, insight: 0, plumbing: 0 }, d.lean); state.standing = Object.assign(STANDING0(), d.standing); };
  return { STEPS, END, LEAN, RATING, state, dayPoints, check, show, task, lean, strengths, standing, dump, load, get last() { return last; } };
})();
