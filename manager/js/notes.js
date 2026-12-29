// Sticky notes stuck on the physical monitor, on top of the game screen (not inside the OS).
// They are your task list: one per ticket, plus the Day 1 TO DO and (if you dared) your password.
// Drag them anywhere. Done tasks get a check and peel off.
const Notes = (() => {
  const layer = document.getElementById('notes');
  const notes = {};
  let taskSlot = 0;

  function make(id, { x, y, rot = -2, cls = '' }) {
    const n = document.createElement('div');
    n.className = 'mnote ' + cls;
    n.style.left = x + 'px';
    n.style.top = y + 'px';
    n.style.setProperty('--rot', rot + 'deg');
    n.innerHTML = '<i class="tape"></i><div class="mn-body"></div>';
    layer.appendChild(n);
    n.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      const sx = e.clientX, sy = e.clientY, ox = n.offsetLeft, oy = n.offsetTop;
      n.setPointerCapture(e.pointerId);
      n.classList.add('lift');
      const move = ev => {
        n.style.left = Math.max(-40, Math.min(1400 - 60, ox + (ev.clientX - sx) / OS.scale)) + 'px';
        n.style.top = Math.max(-20, Math.min(830 - 40, oy + (ev.clientY - sy) / OS.scale)) + 'px';
      };
      const up = () => { n.classList.remove('lift'); n.removeEventListener('pointermove', move); n.removeEventListener('pointerup', up); };
      n.addEventListener('pointermove', move);
      n.addEventListener('pointerup', up);
    });
    n.addEventListener('dblclick', () => goTo(id));
    notes[id] = n;
    return n;
  }
  // Double-click a note: open what it came from (Josh, Nov 8). A task = its email (or its Quack chat), the training
  // note = LearnZone, a passcode note = the Calendar.
  function goTo(id) {
    if (Game.over) return;
    const t = Work.get(id);
    if (t) {
      const e = Comms.emails.find(x => x.ticketId === t.id);
      if (e || t.via !== 'quack') InboxApp.showTicket(t.id); else QuackApp.open(t.owner);
      Sound.click(); return;
    }
    if (id === 'training') { OS.open('training'); Sound.click(); return; }
    if (id.startsWith('pc_')) { OS.open('calendar'); Sound.click(); }
  }
  const body = (id, html) => { notes[id].querySelector('.mn-body').innerHTML = html; };

  // ---------- task notes ----------
  function task(t) {
    const p = Game.people[t.owner];
    const known = t.sticky || t.oldSpec;
    // Handwritten, like a real Post-it: words only (color words in that color of ink), old asks scribbled out.
    const spec = t.spec.vibe ? '<div class="hw big">???</div><div class="hw small">"I\'ll know it when I see it"</div>'
      : t.steps && !t.oldSpec ? `<div class="hw">${writeSteps(t)}</div>`
      : known ? (t.oldSpec ? `<div class="hw old">${writeSpec(t.oldSpec)}</div>` : '') + `<div class="hw">${writeSpec(t.spec, true, t)}</div>`
      : `<div class="hw see">${t.via === 'quack' ? 'see Quack' : 'read the email!'}</div>`;
    // Every note names its file (Josh, Nov 8 audit), and a task whose real job isn't obvious gets one line that says it
    // (`noteHint` on the ticket: "find the 1 wrong cell", "reply ▸ Ask for the right file"...).
    const def = t.correct && !t.problem && Tickets.FILES[t.correct];   // not a file they still owe you (t8)
    const file = def ? `<div class="hw-file">${Comms.esc(def.name)}</div>` : '';
    const hint = t.noteHint && !t.oldSpec ? `<div class="hw hint">${t.noteHint}</div>` : '';
    const subj = t.subj === '?' ? 'on Quack' : t.subj.replace(/^((RE|FW): )+/g, '').replace(/ - [^ ]+\.grid$/, '');
    const html = `<div class="mn-who"><b>${p.name}</b> <span>${p.title}</span></div>
      <div class="mn-subj">${Comms.esc(subj.slice(0, 26))}</div>${file}${hint}${spec}`;
    const fresh = !notes[t.id];
    if (fresh) {
      // (the TO DO checklist now lives on each Sprintly card)
      const slot = taskSlot++;
      make(t.id, { x: 1236 - (slot % 2) * 14, y: 310 + (slot % 3) * 120 + Math.floor(slot / 3) * 22, rot: [-3, 2, -1, 3][slot % 4], cls: 'task' });
    }
    body(t.id, html);
    cross(t);
    if (fresh && !flyIn(notes[t.id], t)) notes[t.id].classList.add('arrive');
  }
  // ---------- a new note's words fly over from the request (Josh, Nov 11) ----------
  // "It's not clear where the sticky note came from": when the email (or Quack chat) you just read is still on screen,
  // the file name and every yellow word that matches a line of the note lift off it together, stay readable all the
  // way across, and land as handwriting, in about a second. The note slides in at the same time. Lines with no
  // matching word fade in with the rest. Nothing on screen to fly from (the window was closed): false, and the note
  // slides in already written, as before.
  const STOP = new Set(['it', 'the', 'a', 'to', 'up', 'by', 'for', 'my', 'in', 'of', 'pls', 'our', 'is']);
  const wordsOf = s => String(s).toLowerCase().replace(/[^a-z0-9$]+/g, ' ').split(' ').filter(w => w && !STOP.has(w));
  function flyIn(n, t) {
    const app = t.via === 'quack' && !Comms.emails.some(e => e.ticketId === t.id) ? 'quack' : 'inbox';
    const win = document.querySelector(`.win[data-app="${app}"]`);
    if (!win || !win.isConnected || !OS.isVisible(app)) return false;
    const srcs = [...win.querySelectorAll('.read-body .kw, .attach[data-def] b, [data-msgs] .kwc, [data-msgs] .attach b')]
      .map(el => ({ el, r: el.getBoundingClientRect(), w: wordsOf(el.textContent) })).filter(s => s.r.width > 0 && s.w.length);
    const lines = [...n.querySelectorAll('.hw-file, .hw-ln .hw-tx, .hw.hint')];
    if (!srcs.length || !lines.length) return false;
    const lr = layer.getBoundingClientRect(), sc = OS.scale || 1;
    const flights = [];
    lines.forEach(ln => {
      const want = wordsOf(ln.textContent);
      let best = null, score = 0;
      srcs.forEach(s => { if (s.used) return; const k = s.w.filter(w => want.includes(w)).length; if (k > score) { best = s; score = k; } });
      if (!best) return;
      best.used = true;
      const cs = getComputedStyle(best.el), b = ln.getBoundingClientRect();     // the note isn't moving yet: its real place
      const f = document.createElement('div');
      f.className = 'note-fly';
      f.innerHTML = best.el.innerHTML;
      Object.assign(f.style, { left: (best.r.left - lr.left) / sc + 'px', top: (best.r.top - lr.top) / sc + 'px', font: cs.font, color: cs.color,
        background: cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#fff' : cs.backgroundColor, padding: cs.padding, border: cs.border });
      flights.push({ f, dx: (b.left - best.r.left) / sc, dy: (b.top - best.r.top) / sc });
    });
    if (!flights.length) return false;
    lines.forEach(ln => { ln.style.visibility = 'hidden'; });
    flights.forEach(x => layer.appendChild(x.f));
    n.classList.add('arrive-fast');
    setTimeout(() => flights.forEach(x => { x.f.style.transform = `translate(${x.dx}px, ${x.dy}px) scale(.85)`; }), 160);   // a beat: they lift, then go
    setTimeout(() => {
      flights.forEach(x => x.f.remove());
      // (the note may have been rewritten meanwhile: these are then old lines, and the new ones are already showing)
      lines.forEach(ln => { ln.style.visibility = ''; ln.classList.add('ink-in'); });
    }, 160 + 720);
    return true;
  }
  // A first-time task can spell out the steps (Josh, Nov 6: t1, the first chart). "@grid", "@insight" = the app's real
  // logo; the color word is written in that color of ink. Each step crosses itself off too (stepKey).
  const stepKey = x => (/reply/.test(x) ? 'sent' : /clean/.test(x) ? 'cleansave' : /connect/.test(x) ? 'connect' : /^drag/.test(x) ? 'field' : /chart/.test(x) ? 'typecolor' : '');
  function writeSteps(t) {
    const c = t.spec.color;
    // .hw-tx: the words themselves, so the cross-out pen stroke runs through every line of a wrapped step (css/notes.css).
    return '<ol class="hw-steps">' + t.steps.map(x => `<li class="hw-ln" data-k="${stepKey(x)}"><span class="hw-tx">${Comms.esc(x)
      .replace(/@(\w+)/g, (m, id) => UI.appIcon(id) || m)
      .replace(c ? new RegExp(`\\b${c}\\b`) : /$^/, w => `<span class="ink" style="color:${UI.COLORS[c]}">${w}</span>`)}</span></li>`).join('') + '</ol>';
  }
  // keyed: each line is a span with what it asks for (data-k), so it can be crossed off when the work matches (cross()).
  function writeSpec(s, keyed, t) {
    const lines = [];
    if (t && t.correct === 'wh') lines.push(['', 'from ' + (UI.appIcon('warehouse') || 'PreQueL')]);
    if (s.sharepit) lines.push(['link', 'click the link<br>in his email'], ['fix', 'click his red cells<br>as he types'], ['sent', "stay till he's done"]);
    else if (s.cleanOnly) lines.push(['clean', 'clean it up'], ['save', 'save it'], ['sent', 'send it back']);
    // A table (Josh, Nov 13: Dana's "totals by status as a table" was unreadable; the note said "your region chart",
    // written for the Boss's). The chain, in order: the clean file, the chart of the right field, the export.
    else if (s.table) {
      const def = t && t.correct && Tickets.FILES[t.correct];
      if (def && (!def.kind || def.kind === 'xlsx') && !def.clean && !(t.replyTo && Work.get(t.replyTo) && Work.get(t.replyTo).state === 'done')) lines.push(['cleansave', 'clean it in Grid<br>+ Save']);
      lines.push(['chart', `${UI.appIcon('insight') || 'Power BS'} chart<br>by ${Tickets.fieldName(s).toLowerCase()}`], ['export', 'chart\'s ⋯ ▸ Export<br>data as a table']);
    }
    else if (s.deck && s.dotsOnly) lines.push(['install', 'get Slidewinder<br>(call IT)'], ['slide3', 'slide 3:<br>connect the dots'], ['sent', 'save + send']);
    else if (s.deck) lines.push(['slide1', 'snip the sheet'], ['slide2', 'snip the chart'], ['slide3', 'connect the dots']);
    else {
      // Every sheet has fixes now, so every chart note says so first (Josh, Nov 12: Morgan's filter note had every line
      // crossed off while red cells sat further down her sheet, and the chart kept coming back "messy").
      const def = t && t.correct && Tickets.FILES[t.correct];
      if (def && def.tabs) lines.push(['tab', `the ${def.tabs.find(x => x.main).name} tab<br>(bottom of Grid)`]);   // Day 5: tabs' first use (Nov 17)
      if (def && (!def.kind || def.kind === 'xlsx') && !def.clean) lines.push(['cleansave', 'clean it in Grid<br>+ Save']);
      if (s.type) lines.push(['type', `${s.type} chart`]);
      if (s.group != null) lines.push(['field', `by ${Tickets.fieldName(s).toLowerCase()}`]);
      if (s.color) lines.push(['color', `<span class="ink" style="color:${UI.COLORS[s.color]}">${s.color}</span>`]);
      const st = s.style || {};
      if (st.clean) lines.push(['plain', 'keep it plain']);
      if (st.logo) lines.push(['logo', '+ our logo']);
      if (st.threeD) lines.push(['threeD', '3D (ugh)']);
      if (st.gradient) lines.push(['gradient', 'gradient??']);
      if (st.pop) lines.push(['pop', 'MAKE IT POP' + '!'.repeat(st.pop)]);
      // Day 3's first filter says which one; Day 6's list says how (Josh, Nov 8).
      if (s.filters && s.filters.length) lines.push(['filters', s.filterList ? 'filters: apply all 40,<br>in order (see list)' : 'filter out ' + s.filters.map(k => k.split(':')[1]).join(', ')]);
      if (s.filters && !s.filters.length) lines.push(['filters', 'remove ALL filters']);   // "go back to the original"
      if (s.highlight) lines.push(['highlight', 'click the biggest bar ✨']);   // Day 4 (Josh, Nov 9)
      if (s.page) lines.push(['page', 'next to your region<br>chart: + after Pie']);   // Day 2: two charts on one page (Nov 15)
      if (s.screenshot) lines.push(['shot', 'a picture: use ' + (UI.appIcon('snip') || '✂ Snip')]);
    }
    return lines.map(([k, h]) => (keyed ? `<span class="hw-ln" data-k="${k}"><span class="hw-tx">${h}</span></span>` : h)).join('<br>');
  }

  // ---------- crossing off a task note's lines (Josh, Nov 8) ----------
  // Each handwritten line gets a pen stroke once your work matches it, and loses it if the work stops matching
  // (you change the chart back). Uses the same checks as the Sprintly card checklist (BoardApp.steps) and Insight's
  // match chips (Work.partsFor), so the note, the card and Insight always agree.
  function matched(t) {
    const ok = {}, s = t.spec, done = t.state === 'done';
    const bs = (BoardApp.steps(t) || []).map(x => x[1]);
    if (s.sharepit) { ok.link = bs[0]; ok.fix = bs[1]; ok.sent = bs[2]; return ok; }
    if (s.cleanOnly) { ok.clean = bs[1]; ok.save = bs[2]; ok.sent = bs[3]; return ok; }
    if (s.deck && s.dotsOnly) { ok.install = bs[0]; ok.slide3 = bs[1]; ok.sent = bs[2]; return ok; }
    if (s.deck) { ok.slide1 = bs[1]; ok.slide2 = bs[2]; ok.slide3 = bs[3]; return ok; }
    if (s.table) {
      const owned = Files.list.filter(f => f.kind === 'xlsx' && !f.export && (f.ticketId === t.id || (t.correct && f.defId === t.correct)));
      ok.cleansave = done || owned.some(f => !f.unsaved && Files.problems(f.saved, f.savedHeaders) === 0);
      ok.chart = bs[0]; ok.export = bs[1]; return ok;
    }
    // The chart: what's on Insight's canvas now (if it's this task's), else the last dashboard you saved for it.
    const live = InsightApp.current();
    let chart = live.ticket === t && live.chart ? live.chart : null;
    if (!chart) {
      const d = Files.list.filter(f => f.kind === 'dash' && (f.ticketId === t.id || (t.correct && f.defId === t.correct)) && f.chart).pop();
      chart = d ? d.chart : null;
    }
    const owned = Files.list.filter(f => f.kind === 'xlsx' && !f.export && (f.ticketId === t.id || (t.correct && f.defId === t.correct)));
    ok.cleansave = done || owned.some(f => !f.unsaved && Files.problems(f.saved, f.savedHeaders) === 0);
    ok.connect = done || !!t.connected;
    ok.tab = done || owned.some(f => f.tabs && f.tabs[f.tab != null ? f.tab : 0].main);
    ok.sent = done;
    ok.shot = done || Files.list.some(f => f.kind === 'png' && f.ticketId === t.id);
    if (chart) {
      const st = chart.style || {}, want = s.style || {};
      const p = Work.partsFor(t, chart, true) || {};
      ok.type = s.type ? chart.type === s.type : false;
      ok.field = s.group != null ? chart.group === s.group : false;
      ok.color = s.color ? chart.color === s.color : false;
      ok.typecolor = ok.type && ok.color;
      ok.plain = !st.logo && !st.threeD && !st.gradient && !(st.pop > 0);
      ok.logo = !!st.logo; ok.threeD = !!st.threeD; ok.gradient = !!st.gradient;
      ok.pop = (st.pop || 0) >= (want.pop || 1);
      ok.filters = !!p.filters;
      ok.highlight = !!p.highlight;
      ok.page = done || !!p.page;
    }
    if (done) ['type', 'field', 'color', 'typecolor', 'plain', 'logo', 'threeD', 'gradient', 'pop', 'filters', 'highlight'].forEach(k => { ok[k] = true; });
    return ok;
  }
  function cross(t) {
    const n = notes[t.id];
    if (!n || !t.spec) return;
    const lines = n.querySelectorAll('.hw-ln[data-k]');
    if (!lines.length) return;
    let ok = {};
    try { ok = matched(t); } catch (e) { return; }      // an app not ready yet (boot): try again on the next change
    lines.forEach(l => l.classList.toggle('done', !!ok[l.dataset.k]));
  }
  let crossT = null;
  const crossAll = () => { clearTimeout(crossT); crossT = setTimeout(() => Object.keys(notes).forEach(id => { const t = Work.get(id); if (t) cross(t); }), 0); };
  ['files', 'cellCleaned', 'insightConnect', 'insightChart', 'ticket'].forEach(e => Game.on(e, crossAll));

  // Turned down (Work.decline): no check mark, it just peels off.
  function drop(t) {
    const n = notes[t.id];
    if (!n) return;
    n.classList.add('peel');
    setTimeout(() => { n.remove(); delete notes[t.id]; }, 1200);
  }
  function done(t) {
    const n = notes[t.id];
    if (!n) return;
    n.classList.add('done');
    setTimeout(() => n.classList.add('peel'), 1400);
    setTimeout(() => { n.remove(); delete notes[t.id]; }, 2600);
  }

  // ---------- Day 1 TO DO (teaches the file chain, ticks itself off) ----------
  const LISTS = {
    clean: { title: 'to do (cleaning)', x: 160, y: 486, steps: [
      ['downloads', '', 'download the attachment'],
      ['cellsCleaned', '', 'fix the red stuff + DUP rows'],
      ['saves', '', 'SAVE it!!'],
      ['cleanDelivered', '', 'reply + attach the file']
    ] },
    chart: { title: 'to do (charts)', x: 380, y: 520, steps: [
      ['connects', '', 'Power BS: connect to the file'],
      ['fieldsDropped', '', 'make what the note says'],
      ['dashSaves', '', 'save the sprintboard'],
      ['chartsDelivered', '', 'reply + attach it']
    ] }
  };
  const made = {};
  function todo(kind) {
    if (made[kind]) return;
    made[kind] = true;
    const L = LISTS[kind], id = 'todo-' + kind;
    make(id, { x: L.x, y: L.y, rot: kind === 'clean' ? -3 : 2, cls: 'todo arrive' });
    body(id, `<div class="todo-title">${L.title}</div>` +
      L.steps.map(([k, ico, label]) => `<div class="todo-row${Game.stats[k] ? ' done' : ''}" data-k="${k}">- ${UI.appWords(label)}</div>`).join(''));
    Game.on('stat', key => {
      const n = notes[id];
      const row = n && n.querySelector(`.todo-row[data-k="${key}"]`);
      if (row && !row.classList.contains('done')) {
        row.classList.add('done');
        if (L.steps.every(([k]) => Game.stats[k])) { n.classList.add('done'); setTimeout(() => n.classList.add('peel'), 2500); }
      }
    });
  }

  // ---------- mandatory training (Josh, Nov 6) ----------
  // Reading HR's (or IT's) ACTION REQUIRED email sticks a note on the monitor: the course and when it's due.
  // It peels off when every required course is finished.
  function training() {
    const due = TrainingApp.due();
    if (!due.length) return;
    const id = 'training';
    if (!notes[id]) { make(id, { x: 1220, y: 186, rot: 3, cls: 'task arrive' }); }
    body(id, `<div class="mn-who"><b>HR</b> <span>mandatory</span></div>
      <div class="hw">${due.map(c => Comms.esc(c.name)).join('<br>')}<br>in ${UI.appIcon('training') || 'LearnZone'}<br><span class="ink" style="color:#C0281F">due 4:00!!</span></div>`);
  }
  Game.on('training', () => {
    if (notes.training && !TrainingApp.due().length) {
      const n = notes.training;
      n.classList.add('done');
      setTimeout(() => n.classList.add('peel'), 1400);
      setTimeout(() => { n.remove(); delete notes.training; }, 2600);
    } else if (notes.training) training();
  });

  // ---------- a meeting's passcode (Josh, Nov 7) ----------
  // Answering (or deleting) an invite takes it out of the Inbox, so its passcode goes on a sticky note: the meeting,
  // the time, the passcode. It peels off once the meeting is over.
  function passcode(m) {
    const id = 'pc_' + m.id;
    if (notes[id]) return;
    const n = Object.keys(notes).filter(k => k.startsWith('pc_')).length;
    // y 690 (Josh, Nov 12: at 758 the bottom half, with the code, hung off the monitor): the whole note is on the bezel
    // and the bottom edge of the screen.
    make(id, { x: 610 + n * 150, y: 690, rot: n % 2 ? 3 : -3, cls: 'pc arrive' });
    body(id, `<div class="mn-who"><b>${Comms.esc(m.title)}</b> <span>${OS.fmt(m.start)}</span></div>
      <div class="hw">passcode<br><span class="pc-code">${Clip.codeHtml(m.passcode)}</span></div>`);
    notes[id].dataset.meeting = m.id;
  }
  Game.on('meetingState', () => {
    Object.keys(notes).filter(k => k.startsWith('pc_')).forEach(k => {
      const d = Meeting.defs[notes[k].dataset.meeting];
      if (d && d.state !== 'done') return;
      const n = notes[k];
      delete notes[k];
      n.classList.add('peel');
      setTimeout(() => n.remove(), 1200);
    });
  });

  // ---------- the password sticky (security risk) ----------
  function password(text) {
    make('pw', { x: 470, y: 762, rot: 4, cls: 'pw arrive' });
    body('pw', '<div class="pws-label">pw:</div><div class="pws-text"></div>');
    notes.pw.querySelector('.pws-text').textContent = text;
  }
  function updatePassword(text) {
    const t = notes.pw && notes.pw.querySelector('.pws-text');
    if (t) t.textContent = text;
  }

  function dump() {
    return { tasks: Object.keys(notes).filter(id => Work.get(id)).map(id => ({ id, x: notes[id].offsetLeft, y: notes[id].offsetTop })), pw: notes.pw ? notes.pw.querySelector('.pws-text').textContent : null };
  }
  function load(d) {
    d.tasks.forEach(({ id, x, y }) => { const t = Work.get(id); if (t && t.state === 'open') { task(t); notes[id].classList.remove('arrive'); notes[id].style.left = x + 'px'; notes[id].style.top = y + 'px'; } });
    if (d.pw) password(d.pw);
  }
  return { dump, load, task, done, drop, todo, training, passcode, password, updatePassword, has: id => !!notes[id] };
})();
