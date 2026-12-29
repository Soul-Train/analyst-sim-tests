// Dogpile (was Sprintly, out of the game Nov 9 to Dec 20): the job board. Every emailed task gets a card (see onBoard);
// click a card to open its email. Cards move themselves (In progress when you start, Done when you deliver). The Boss watches the board.
const BoardApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="4" width="28" height="24" fill="#fff" stroke="#000" stroke-width="2"/>
    <rect x="5" y="8" width="6" height="5" fill="#F2C230" stroke="#000"/><rect x="5" y="15" width="6" height="5" fill="#F2C230" stroke="#000"/>
    <rect x="13" y="8" width="6" height="5" fill="#8AD8FF" stroke="#000"/><rect x="21" y="8" width="6" height="5" fill="#3CB043" stroke="#000"/>
    <rect x="21" y="15" width="6" height="5" fill="#3CB043" stroke="#000"/></svg>`;

  // Dogpile (Josh, Dec 20: back in the game as the job board, "like a Kanban board": new on the left, in progress in
  // the middle, done on the right; he named it). Old saves may still hold a 'blocked' card: it shows as In progress.
  const COLS = [['todo', 'New'], ['doing', 'In progress'], ['done', 'Done']];
  // Which tasks get a card. Emailed tasks do; Quack asks and Gary's favors are the ones nobody put on your board, so
  // they get a sticky note on the monitor instead (Josh, Dec 20: "Anything not on the board becomes a sticky note").
  // `offBoard: true` on a ticket = someone emailed it and forgot to add it.
  const onBoard = t => !!t && !t.offBooks && !t.offBoard && t.via !== 'quack';
  const WIP = 2;
  let rootEl = null;
  let viewedAt = 9 * 60;                 // "Boss viewed your board N min ago"

  const cards = () => Work.tickets.filter(t => t.state !== 'pending' && t.col);
  const owned = t => Files.list.filter(f => f.ticketId === t.id || (t.correct && f.defId === t.correct));

  // ---------- the card checklist (computed from what you've actually done) ----------
  function steps(t) {
    const fs = owned(t).filter(f => f.kind === 'xlsx' && !f.export);
    const done = t.state === 'done';
    if (t.spec.sharepit) {                           // Day 3's live sheet: no file at all
      const sp = SharePitApp.status(t.id);
      return [
        ['click the link in the email', done || sp.opened],
        ['click his red cells as he types', done || sp.clean],
        ["stay until he's done", done]
      ];
    }
    if (t.spec.cleanOnly) return [
      ['download the file', fs.length > 0],
      ['clean it', done || fs.some(f => Files.problems(f.sheet, f.headers) === 0)],
      ['save it', done || fs.some(f => !f.unsaved && Files.problems(f.saved, f.savedHeaders) === 0)],
      ['send it back', done]
    ];
    if (t.spec.deck) {
      const d = Files.list.find(f => f.kind === 'deck' && f.defId === t.correct);
      const sv = (d && d.saved) || [];
      if (t.spec.dotsOnly) return [                  // Day 3: the Boss made slides 1-2; only slide 3 is yours
        ['get Slidewinder (call IT)', SlidesApp.installed || done],
        ['slide 3: connect the dots', done || !!(sv[2] && sv[2].line)],
        ['save + send the deck', done]
      ];
      return [
        ['get Slidewinder (call IT)', SlidesApp.installed || done],
        ['slide 1: snip of the sheet', done || !!(sv[0] && sv[0].pic)],
        ['slide 2: snip of the chart', done || !!(sv[1] && sv[1].pic)],
        ['slide 3: connect the dots', done || !!(sv[2] && sv[2].line)],
        ['save + send the deck', done]
      ];
    }
    if (t.spec.table) {
      const exported = done || Files.list.some(f => f.export && (f.ticketId === 't1' || f.ticketId === t.id || (t.correct && f.defId === t.correct)));
      return [
        [t.replyTo ? 'open your sprintboard (attached)' : 'make the chart in Power BS', exported || !!t.connected],
        ['Power BS: the chart\'s ⋯ ▸ Export data as a table', exported],
        ['attach the table + send', done]
      ];
    }
    return [
      ['download the file', fs.length > 0 || done],
      ['Power BS: connect', !!t.connected || done],
      ['save the sprintboard', done || Files.list.some(f => f.kind === 'dash' && f.ticketId === (t.followOf || t.id))],
      ['send it', done]
    ];
  }

  // ---------- card lifecycle (runs whether or not the window is open) ----------
  Game.on('ticket', t => {
    if (t.offBooks) return;                      // favors (Gary's file): no card, no due time
    // Every task is due, card or not, so off-board ones still get their "status?" pings.
    if (t.state === 'open' && t.due == null) t.due = t.arrived + (t.spec.cleanOnly ? 80 : 120);
    if (!onBoard(t)) return;                     // nobody put it on your board: it's a sticky note (Notes, via Work.seen)
    if (t.col === 'blocked') t.col = 'doing';
    if (t.state === 'open' && !t.col) {
      t.col = 'todo';
      OS.flashTab('board');                        // no sound of its own: the email or Quack it came in already made one (Josh, Nov 8)
      OS.badge('board', cards().filter(c => c.col === 'todo').length);
    }
    if (t.state === 'done' && t.col !== 'done') { t.col = 'done'; t.doneAt = OS.minutes; }
    render();
  });
  const startWork = ticketId => {
    const t = Work.get(ticketId);
    if (t && t.state === 'open' && t.col === 'todo') { t.col = 'doing'; render(); }
  };
  Game.on('files', () => { Files.list.forEach(f => f.ticketId && startWork(f.ticketId)); render(); });
  Game.on('cellCleaned', f => startWork(f.ticketId));
  Game.on('insightConnect', c => {
    let t = Work.get(c.ticketId);
    while (t && t.state === 'done' && t.followUp && Work.get(t.followUp).state !== 'pending') t = Work.get(t.followUp);   // yesterday's chart, for "make it a table"
    if (t) { t.connected = true; startWork(t.id); }
  });

  // Delivered: their "status?" no longer waits for an answer, so no more "?" every 40 minutes (Josh, Nov 12: the Boss
  // kept pinging "?" about a task he already had).
  Game.on('ticket', t => {
    if (!t || t.state !== 'done') return;
    Object.values(Comms.convos).forEach(c => { if (c.pingFor === t.id) { c.needsReply = false; c.pingFor = null; } });
  });
  // Overdue cards get a "status?" from the Boss. He also checks the board now and then.
  OS.onMinute(m => {
    if (m % 37 === 0) { viewedAt = m; render(); }
    Work.tickets.filter(t => t.state === 'open' && t.due != null && !t.offBooks).forEach(t => {
      if (t.state === 'open' && m > t.due && !t.nagged) {
        t.nagged = true;
        // The person who asked chases it (Josh, Nov 6: the Boss pinging about Lee's file was strange).
        // Everyone, the Boss too, names the email's subject (Josh, Nov 12: his board-speak card name, "Tabular
        // enablement of regional revenue", read as a strange new ask now that the board is out of the game).
        const who = Game.people[t.owner] ? t.owner : 'boss';
        // The penalty lands when the ping actually shows (after "is typing"), not before (Josh, Nov 8).
        Comms.quack(who, [['status?', 40], [t.subj, '\u{1F4E7}']], { needsReply: true,
          onShown: () => Game.adjust('synergy', -2, 'overdue: ' + t.subj.replace(/^(RE: |FW: )+/g, '')) });   // which task (Josh, Nov 8)
        Comms.convo(who).pingFor = t.id;
        Game.stat('overdue');
        render();
      } else if (t.state === 'open' && t.nagged && !t.nagged2 && m > t.due + 45) {
        // Still nothing 45 minutes later: the second ping comes with a comic-strip expletive (Josh, Nov 6).
        t.nagged2 = true;
        const who = Game.people[t.owner] ? t.owner : 'boss';
        Comms.quack(who, [['#!', 'status??', '\u{1F624}']], { needsReply: true,
          onShown: () => Game.adjust('synergy', -2, 'still overdue: ' + t.subj.replace(/^(RE: |FW: )+/g, '')) });
        Comms.convo(who).pingFor = t.id;
      }
    });
    OS.badge('board', cards().filter(c => c.col === 'todo').length);
  });

  // ---------- window ----------
  function build(root) { rootEl = root; render(); }

  function render() {
    if (!rootEl || !rootEl.isConnected) return;
    const all = cards();
    const wip = all.filter(t => t.col === 'doing').length;
    const ago = Math.max(1, OS.minutes - viewedAt);
    rootEl.innerHTML = `
      <div class="bd-app">
        <div class="bd-bar">
          <span class="bd-watch">\u{1F441} Boss viewed your board ${ago} min ago</span>
          <span class="sp"></span>
          <span class="bd-wip ${wip > WIP ? 'over' : ''}">WIP limit: ${WIP} (${wip})</span>
        </div>
        <div class="bd-cols">
          ${COLS.map(([k, label]) => {
            const cs = all.filter(t => t.col === k);
            return `<div class="bd-col" data-col="${k}"><div class="bd-colh"><span>${label}</span><b>${cs.length}</b></div>
              ${cs.length ? cs.map(cardHtml).join('') : `<div class="bd-empty">${k === 'todo' ? 'Nothing assigned. Yet.' : ''}</div>`}</div>`;
          }).join('')}
        </div>
      </div>`;
    rootEl.querySelectorAll('.bd-card').forEach(wireCard);
  }

  function cardHtml(t) {
    const p = Game.people[t.owner];
    const st = steps(t);
    const pct = Math.round(st.filter(s => s[1]).length / st.length * 100);
    const late = t.state === 'open' && OS.minutes > t.due, done = t.col === 'done';
    return `<div class="bd-card${late ? ' late' : ''}${done ? ' done' : ''}" data-id="${t.id}" title="Click to open the request">
      ${late ? '<span class="bd-tag t-bad">Overdue</span>' : ''}<span class="bd-face" title="${p.name}">${UI.head(p, { size: 22 })}</span>
      <div class="bd-title">${circle(pct / 100, { done })}<b>${Comms.esc(t.card || t.subj)}</b></div>
      ${done ? '' : `<div class="bd-steps">${st.map(([label, ok]) => `<div class="${ok ? 'ok' : ''}">${circle(0, { done: ok })}<span>${UI.appWords(label)}</span></div>`).join('')}</div>`}
      <div class="bd-due">${done ? 'done ' + OS.fmt(t.doneAt || OS.minutes) : 'due ' + OS.fmt(t.due)}</div>
    </div>`;
  }
  // The card's status (Josh, Dec 25: the planner look, "Yes, everywhere"): a circle that fills up as you work, then a tick.
  const pie = p => (Math.max(0, Math.min(1, p)) * 22).toFixed(1) + ' 22';
  const circle = (p, { done = false, on = p > 0 } = {}) => (done ? '<svg class="bd-circle" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9.5" fill="#4E9A4E"/><path d="M5.5 10.5l3 3 6-6.5" fill="none" stroke="#fff" stroke-width="2"/></svg>'
    : `<svg class="bd-circle" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#fff" stroke="${on ? '#1F78C8' : '#707070'}" stroke-width="1.5"/><circle class="bd-pie" cx="10" cy="10" r="3.5" fill="none" stroke="#1F78C8" stroke-width="7" stroke-dasharray="${pie(p)}" transform="rotate(-90 10 10)"/></svg>`);

  // Click a card to open its request. Drag it to another column (Done only happens when you deliver).
  function wireCard(el) {
    el.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      const id = el.dataset.id, sx = ev.clientX, sy = ev.clientY;
      let ghost = null, target = null;
      try { el.setPointerCapture(ev.pointerId); } catch (e) { /* synthetic */ }
      // Columns are only as tall as their cards, so anywhere below one still counts as that column.
      const colAt = p => {
        const e = document.elementFromPoint(p.clientX, p.clientY), box = e && e.closest('.bd-cols');
        return (box && [...box.children].find(c => { const r = c.getBoundingClientRect(); return p.clientX >= r.left && p.clientX <= r.right; })) || null;
      };
      const move = p => {
        if (!ghost && Math.hypot(p.clientX - sx, p.clientY - sy) > 6) { ghost = el.cloneNode(true); ghost.classList.add('bd-ghost'); OS.stage.appendChild(ghost); }
        if (!ghost) return;
        const r = OS.stage.getBoundingClientRect();
        ghost.style.left = (p.clientX - r.left) / OS.scale - 60 + 'px';
        ghost.style.top = (p.clientY - r.top) / OS.scale - 20 + 'px';
        ghost.style.visibility = 'hidden';
        const c = colAt(p);
        ghost.style.visibility = '';
        if (target && target !== c) target.classList.remove('hot');
        target = c; if (target) target.classList.add('hot');
      };
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        if (!ghost) { open(id); return; }
        ghost.remove();
        if (target) target.classList.remove('hot');
        if (target) moveCard(id, target.dataset.col);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
    });
  }

  function moveCard(id, col) {
    const t = Work.get(id);
    if (!t || t.col === col) return;
    if (col === 'done' && t.state !== 'done') {
      Sound.error();
      OS.toast('<div><b>Not so fast.</b><br>Cards move to Done when you deliver the work.</div>', { timeout: 3500 });
      Game.stat('fakeDone');
      return;
    }
    if (t.state === 'done') { Sound.error(); return; }
    t.col = col;
    Game.stat('cardsMoved');
    Sound.click();
    render();
  }

  function open(id) {
    Sound.click();
    const t = Work.get(id);
    if (!t) return;
    if (t.via === 'quack') QuackApp.open(t.owner);
    else InboxApp.showTicket(t.id);
  }

  // The icon shows from Day 1 (Day.tools, OS.showIcon('board')); the Boss's welcome call introduces it, and from Day 2
  // it opens itself every morning (Day.start).
  return { id: 'board', title: 'Dogpile', windowTitle: 'Dogpile - Your jobs', iconSvg: ICON, noIcon: true,
    width: 760, height: 380, x: 222, y: 300, build, steps, onBoard, circle, pie };
})();
