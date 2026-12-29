// App access through IT. Quack and Insight start locked. Request through the Helpdesk portal;
// Dale (IT) answers when he feels like it. Granted apps need their own password on first launch.
// state: locked -> requested -> waiting (Dale asked you something) -> pending -> granted -> ready
const Access = (() => {
  const LOCKED = { quack: 'Quack', insight: 'Power BS' };
  const state = { quack: 'locked', insight: 'locked' };
  const tickets = [];
  let inc = 470;

  const has = app => !Game.features.itAccess || !LOCKED[app] || state[app] === 'ready';
  const ticketFor = app => tickets.find(t => t.app === app && t.status !== 'Resolved');

  function setStatus(t, s) { t.status = s; Game.emit('helpdesk', t); }

  function request(app) {
    if (!LOCKED[app] || state[app] !== 'locked') return ticketFor(app);
    const t = { id: 'INC00' + (++inc), app, status: 'New', opened: OS.fmt(OS.minutes), notes: [] };
    tickets.unshift(t);
    state[app] = 'requested';
    Game.stat('itTickets');
    Game.emit('helpdesk', t);
    const again = tickets.length > 1;
    OS.after(3, () => {
      Comms.email({ from: 'it', subj: `[${t.id}] Ticket received`, body: [['do not reply', 60], [90, 'ticket received', 70], [50, t.id, 80]] });
      setStatus(t, 'Pending');
    });
    OS.after(again ? 9 : 14, () => {
      if (state[app] !== 'requested') return;
      state[app] = 'waiting';
      Comms.email({ from: 'dale', subj: `RE: [${t.id}] ${LOCKED[app]} access`,
        body: again ? [['again?', 50], [70, 'which app', 40, '?'], [90, 'ugh', 30]] : [['which app?', 40], [90, 'ugh', 60], [70, 'ticket says', LOCKED[app], '?', 40], [60, 'reply', 'to this', 80]] });
      Sound.speak('dale', { syllables: 2, mood: -1, vol: 0.08 });
      setStatus(t, 'Waiting on you');
    });
    return t;
  }

  // You answered Dale (any reply to him). He'll get to it.
  function replied() {
    const t = tickets.find(x => x.status === 'Waiting on you');
    if (!t) {
      // Emailing IT directly, outside the portal.
      OS.after(4, () => Comms.email({ from: 'dale', subj: 'RE: (no subject)', body: [['use the portal', 60], [80, '#!', 'ugh', 40]] }));
      Game.adjust('synergy', -1, 'use the portal');
      return;
    }
    state[t.app] = 'pending';
    setStatus(t, 'Pending');
    OS.after(12, () => grant(t));
  }

  function grant(t) {
    if (state[t.app] === 'granted' || state[t.app] === 'ready') return;
    state[t.app] = 'granted';
    setStatus(t, 'Resolved');
    Comms.email({ from: 'dale', subj: `RE: [${t.id}] ${LOCKED[t.app]} access`,
      body: [['account created', 60], ['set password', 40, 'on first login', 70], [80, "don't", 'call me', 50]] });
    OS.toast(`\u{1F513}<div><b>Access granted</b><br>${LOCKED[t.app]}</div>`, { buttons: [{ label: 'Open', fn: () => OS.open(t.app) }] });
    Game.emit('access', t.app);
  }

  // Calling the helpdesk while waiting: lose a chunk of the day on hold, but Dale grants it on the spot.
  async function call() {
    if (Security.infected()) return Security.callIT();       // a virus comes first: the 👾 line
    const t = tickets.find(x => x.status !== 'Resolved' && x.status !== 'New');   // remember it before the hold
    // A deck you can't open yet: Dale can install Slidewinder.
    const deck = !SlidesApp.installed && Files.list.find(f => f.kind === 'deck');
    const ok = await Password.hold({ want: t ? t.app : deck ? 'slides' : null });     // pick the app's emoji when Dale picks up
    if (t && ok) { await Security.remoteFix('access'); grant(t); }   // not instant (Josh, Nov 12)
    else if (deck && ok) SlidesApp.install(deck.id);
    else if (ok === false) OS.toast('\u{1F4DE}<div><b>Dale hung up.</b><br>\u{1F39F}️ \u{1F449} portal</div>', { timeout: 4000 });
  }

  // Called by OS.open for gated apps. Returns true if the app may open now.
  async function gate(app) {
    if (has(app)) return true;
    if (state[app] === 'granted') {
      await Password.createApp(app);
      state[app] = 'ready';
      Game.emit('access', app);
      return true;
    }
    Sound.error();
    const t = ticketFor(app);
    const v = await OS.dialog({
      title: LOCKED[app], width: 400,
      html: `<div class="dlg-msg">\u{1F6AB} <b>Access denied.</b><br>You do not have ${/^[AEIOU]/.test(LOCKED[app]) ? 'an' : 'a'} ${LOCKED[app]} account.<br>
        ${t ? `Your request <b>${t.id}</b> is <b>${t.status}</b>.` : 'Request access from IT.'}</div>`,
      buttons: t ? [{ label: 'Open Helpdesk', value: 'hd', cls: 'primary' }, { label: 'OK', value: null }]
        : [{ label: 'Request access', value: 'req', cls: 'primary' }, { label: 'Cancel', value: null }]
    });
    if (v === 'req') OS.open('helpdesk', app);
    if (v === 'hd') OS.open('helpdesk');
    return false;
  }

  return { dump: () => ({ state, tickets, inc }), load: d => { Object.assign(state, d.state); tickets.length = 0; d.tickets.forEach(t => tickets.push(t)); inc = d.inc; },
    LOCKED, state, tickets, has, request, replied, grant, call, gate };
})();
