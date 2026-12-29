// Calendar: week view. Meetings drop in from the top like Tetris blocks and land on your focus time.
// Decline is grayed out. Today is Wednesday.
const CalendarApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="5" width="26" height="24" fill="#fff" stroke="#000" stroke-width="2"/>
    <rect x="3" y="5" width="26" height="7" fill="#D9342B" stroke="#000" stroke-width="2"/>
    <path d="M9 2v6M23 2v6" stroke="#000" stroke-width="2"/>
    <rect x="8" y="16" width="6" height="4" fill="#1F5FBF"/><rect x="17" y="21" width="7" height="4" fill="#1F5FBF"/></svg>`;

  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  // Today's column and this week's dates follow the game day (Day 1 = Monday the 9th).
  const today = () => (Math.max(1, Game.day) - 1) % 5;
  const monday = () => 9 + 7 * (Math.ceil(Math.max(1, Game.day) / 5) - 1);
  const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  const START = 7 * 60, END = 19 * 60;          // 7 AM to 7 PM (scroll); the workday is 9 to 5
  const HOURS = (END - START) / 60;
  let calScroll = null;
  let id = 0;
  let rootEl = null;
  const fresh = new Set();     // events that should play the drop animation on next render

  const ev = (day, s, e, title, kind = 'other', extra = {}) => ({ id: 'k' + (++id), day, start: s, end: e, title, kind, ...extra });
  const h = (hh, mm = 0) => hh * 60 + mm;
  // Background clutter: `rel` = days from today (so other days are always full and today is "Focus time").
  const R = (rel, s, e, title, kind) => ({ ...ev(null, s, e, title, kind), rel });
  const events = [
    R(-2, h(9, 30), h(10), 'Standup', 'other'), R(-2, h(11), h(12), 'Sync', 'other'), R(-2, h(14), h(15, 30), 'Brainstorm', 'other'),
    R(-1, h(9, 30), h(10), 'Standup', 'other'), R(-1, h(10), h(11, 30), 'Alignment', 'other'), R(-1, h(13), h(14), 'Pre-sync', 'other'), R(-1, h(15), h(16), 'Sync', 'other'),
    R(0, h(9), h(10, 30), 'Focus time', 'focus'), R(0, h(11), h(12), 'Focus time', 'focus'),
    R(0, h(12), h(13), 'Lunch', 'lunch'), R(0, h(13), h(17), 'Focus time', 'focus'),
    R(1, h(9, 30), h(10), 'Standup', 'other'), R(1, h(10), h(12), 'Offsite planning', 'other'), R(1, h(14), h(15), 'Retro', 'other'),
    R(2, h(12), h(13), 'Pizza', 'lunch')
  ];
  const dayOf = e => (e.rel != null ? (today() + e.rel + 10) % 5 : e.day);

  function add(e) {
    const x = ev(e.day ?? today(), e.start, e.end, e.title, e.kind || 'meeting', e);
    events.push(x);
    if (OS.isOpen('calendar')) fresh.add(x.id);   // only animate drops the player can see
    Game.emit('calendar', x);
    if (!Game.over && !e.quiet) {                 // quiet: already "on the calendar" (Week 1's Friday all-hands, Days 2-4)
      setTimeout(() => Sound.drop(), 50);
      OS.flashTab('calendar');
      OS.toast(`\u{1F4C5}<div><b>New meeting</b><br>${x.title}, ${DAYS[dayOf(x)]} ${OS.fmt(x.start)}</div>`, {
        buttons: [{ label: 'View', fn: () => OS.open('calendar') }], timeout: 5000
      });
    }
    return x;
  }

  function build(root) {
    rootEl = root;
    render();
    Game.on('calendar', render, root);
    Game.on('meetingState', render, root);
  }

  function render() {
    if (!rootEl || !rootEl.isConnected) return;
    const root = rootEl;
    const HOUR = 50, COLW = 128;
    const top = m => (m - START) / 60 * HOUR;
    const prev = root.querySelector('.cal-app');
    if (prev) calScroll = prev.scrollTop;                 // keep your scroll position across redraws
    root.innerHTML = `
      <div class="cal-app">
        <div class="cal-head"><div class="cal-gut"></div>${DAYS.map((d, i) => `<div class="cal-day${i === today() ? ' today' : ''}">${d} ${monday() + i}</div>`).join('')}</div>
        <div class="cal-body">
          <div class="cal-gut">${Array.from({ length: HOURS }, (_, i) => `<div class="cal-hour" style="height:${HOUR}px">${OS.fmt(START + i * 60).replace(':00', '')}</div>`).join('')}</div>
          <div class="cal-grid" style="height:${HOUR * HOURS}px;width:${COLW * 5}px">
            ${Array.from({ length: HOURS }, (_, i) => `<div class="cal-line" style="top:${i * HOUR}px"></div>`).join('')}
            ${DAYS.map((_, i) => `<div class="cal-col${i === today() ? ' today' : ''}" style="left:${i * COLW}px;width:${COLW}px"></div>`).join('')}
            <div class="cal-now" style="top:${top(Math.min(Math.max(OS.minutes, START), END))}px;left:${today() * COLW}px;width:${COLW}px"></div>
            ${events.map(e => {
              const live = e.meetingId && Meeting.isLive(e.meetingId);
              return `<div class="cal-ev ${e.kind}${fresh.has(e.id) ? ' drop' : ''}${live ? ' live' : ''}" data-id="${e.id}"
                style="top:${top(e.start)}px;height:${Math.max(18, top(e.end) - top(e.start) - 2)}px;left:${dayOf(e) * COLW + 2 + (e.kind === 'meeting' ? 6 : 0)}px;width:${COLW - 6 - (e.kind === 'meeting' ? 6 : 0)}px">
                <b>${e.title}</b><span>${OS.fmt(e.start)}</span>${live ? '<i>LIVE</i>' : ''}</div>`;
            }).join('')}
          </div>
        </div>
      </div>`;
    fresh.clear();
    root.querySelector(".cal-app").scrollTop = calScroll == null ? 2 * HOUR - 6 : calScroll;   // start at 9 AM
    root.querySelectorAll('.cal-ev').forEach(el => {
      const e = events.find(x => x.id === el.dataset.id);
      el.addEventListener('click', () => details(e));
      el.addEventListener('dblclick', () => { if (e.meetingId && Meeting.isJoinable(e.meetingId)) Meeting.join(e.meetingId); });
    });
  }

  async function details(e) {
    Sound.click();
    const canJoin = e.meetingId && Meeting.isJoinable(e.meetingId);
    const def = e.meetingId && Meeting.defs[e.meetingId];
    const v = await OS.dialog({
      title: e.title, width: 360,
      html: `<div class="dlg-msg"><b>${e.title}</b><br>${DAYS[dayOf(e)]} ${OS.fmt(e.start)} to ${OS.fmt(e.end)}
        ${def && def.passcode ? `<div class="invite-pc">\u{1F512} Passcode: <b>${Clip.codeHtml(def.passcode)}</b></div>` : ''}</div>`,
      buttons: [
        ...(canJoin ? [{ label: '\u{1F4F9} Join', value: 'join', cls: 'primary' }] : []),
        ...(e.noDecline ? [] : [{ label: 'Decline', value: 'decline', cls: 'disabled' }]),     // the all-hands has no Decline at all
        { label: 'Close', value: null }
      ]
    });
    if (v === 'join') Meeting.join(e.meetingId);
    if (v === 'decline') {
      Sound.error();
      Game.stat('declineAttempts');
      OS.toast('\u{1F6AB}<div><b>Decline is unavailable</b><br>for this meeting.</div>', { timeout: 3000 });
    }
  }

  // keep the red "now" line moving
  OS.onMinute(m => { if (m % 5 === 0) render(); });

  return {
    dump: () => ({ events, id }), load: d => { events.length = 0; d.events.forEach(e => events.push(e)); id = d.id; },
    id: 'calendar', title: 'Calendar', windowTitle: () => `Calendar - Week of the ${ord(monday())}`, iconSvg: ICON,
    width: 740, height: 500, x: 260, y: 90, build, add, get TODAY() { return today(); }, events
  };
})();
