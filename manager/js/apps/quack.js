// Quack: the off-brand team chat. Every ping quacks. Status flips to Away if you idle 5 seconds.
const QuackApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 6h24v16H13l-6 6v-6H4z" fill="#F2C230" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="13" cy="12" r="2" fill="#000"/><path d="M16 14 q5 -1 7 2 q-3 2 -7 0z" fill="#F28C1E" stroke="#000" stroke-width="1.2"/></svg>`;

  const DMS = ['boss', 'pat', 'dana', 'lee', 'morgan', 'sam', 'hr', 'dale', 'gary', 'victor'];
  const STATUS = { boss: 'busy', pat: 'on', dana: 'on', lee: 'away', morgan: 'busy', sam: 'on', hr: 'on', dale: 'dnd', gary: 'away', victor: 'busy' };

  Settings.define('quack', 'Quack', [
    { key: 'sound', label: 'Notification sound', type: 'select', options: ['Quack', 'Quack (twice)', 'Quack (fortissimo, x3)'], value: 'Quack' },
    { key: 'dnd', label: 'Do not disturb', type: 'check', value: false, locked: 'Not available during business hours' },
    { key: 'status', label: 'Appear as', type: 'select', options: ['Automatic', 'Always Active'], value: 'Automatic', locked: 'Always Active requires manager approval' },
    { key: 'typing', label: 'Show when others are typing', type: 'check', value: true, locked: 'Required for transparency' },
    { key: 'emoji', label: 'Emoji reactions', type: 'select', options: ['\u{1F44D} only'], value: '\u{1F44D} only' },
    { key: 'general', label: 'Mute #general', type: 'check', value: false, note: 'Cake announcements will still notify you.' }
  ]);
  const inFlight = new Set();
  let current = 'pat';
  // The Boss's Day 1 welcome call locks Quack to #general (Josh, Nov 8: no pinging coworkers mid-call): other chats,
  // Call and the right-click menu don't respond until he hangs up (Onboard calls lockTo).
  let lock = null;
  let rootEl = null;
  const drafts = {};
  // The chat on screen holds a task request (Sam's, any Quack ticket): when you leave it (another chat, or Quack
  // closes, minimizes or loses focus), the task goes on a sticky note, like the Inbox does (Josh, Nov 8).
  let viewing = null;
  function lookAway() {
    const cid = viewing; viewing = null;
    if (!cid) return;
    Work.tickets.filter(t => t.state === 'open' && t.via === 'quack' && t.owner === cid).forEach(t => Work.seen(t.id));
  }

  // idle -> Away
  let lastInput = performance.now();
  ['pointerdown', 'keydown', 'pointermove'].forEach(ev => document.addEventListener(ev, () => { lastInput = performance.now(); }, true));
  const away = () => performance.now() - lastInput > 5000;

  function avatar(pid, size = 30) {
    // 'fakeyou' = Pat, wearing your name and picture (Day 4, js/day.js): it looks exactly like you.
    if (pid === 'you' || pid === 'fakeyou') return `<span class="avatar you" style="width:${size}px;height:${size}px">You</span>`;
    const p = Comms.person(pid);
    return `<span class="avatar" style="width:${size}px;height:${size}px;background:${p.color}">${p.name[0]}</span>`;
  }

  function build(root) {
    rootEl = root;
    root.innerHTML = `
      <div class="quack-app">
        <div class="q-side">
          <div class="q-brand">\u{1F986} Quack</div>
          <div class="q-me">${avatar('you', 26)}<span class="q-dot" data-mydot></span><span data-mystatus>Active</span></div>
          <div class="q-sect">Channels</div>
          <div class="q-item" data-c="#general"><span class="q-hash">#</span>general<b class="q-badge"></b></div>
          <div data-chans></div>
          <div class="q-sect">Direct messages</div>
          ${DMS.map(id => `<div class="q-item" data-c="${id}">${avatar(id, 20)}<span class="q-dot ${STATUS[id]}"></span>${Comms.person(id).name}<b class="q-badge"></b></div>`).join('')}
          <div class="q-side-foot"><button class="bevel-btn" data-cal>\u{1F4C5} Calendar</button>${Settings.gear('quack')}</div>
        </div>
        <div class="q-main">
          <div class="q-head">
            <span class="q-title" data-title></span>
            <span class="sp"></span>
            <button class="bevel-btn" data-huddle>\u{1F4DE} Call</button>
          </div>
          <div class="q-msgs" data-msgs></div>
          <div class="q-typing" data-typing></div>
          <div class="q-compose" data-compose></div>
        </div>
      </div>`;

    Settings.wire(root);
    // (One listener for the whole list: channels you're added to later get their row in renderSide.)
    root.querySelector('.q-side').addEventListener('click', e => {
      const el = e.target.closest('.q-item');
      if (!el) return;
      if (lock && el.dataset.c !== lock) { Sound.error(); return; }
      Sound.click(); if (el.dataset.c !== current) lookAway(); current = el.dataset.c; render();
    });
    root.querySelector('[data-cal]').addEventListener('click', () => { if (lock) { Sound.error(); return; } Sound.click(); OS.open('calendar'); });
    root.querySelector('[data-huddle]').addEventListener('click', huddle);

    Game.on('quack', c => { if (c.id === current) renderMsgs(); renderSide(); }, root);
    Game.on('quackRead', renderSide, root);
    Game.on('files', () => {}, root);
    render();
  }

  // Right-click a channel or person (Josh, Nov 6): mute, mark read/unread, call, profile, and the things you can't do.
  Clip.provide(t => {
    const it = t.closest('.win[data-app="quack"] .q-item');
    if (!it || lock) return null;
    const id = it.dataset.c, c = Comms.convo(id), chan = id.startsWith('#');
    const isMuted = c.muted || (id === '#general' && Settings.get('quack', 'general'));
    const say = html => { Sound.error(); OS.dialog({ title: 'Quack', html: `<div class="dlg-msg">${html}</div>` }); };
    return [
      { label: '\u{1F4AC} Open', fn: () => { Sound.click(); if (id !== current) lookAway(); current = id; render(); } },
      '-',
      { label: isMuted ? '\u{1F514} Unmute' : '\u{1F515} Mute', fn: () => {
        Sound.click();
        c.muted = !isMuted;
        if (id === '#general') Settings.set('quack', 'general', !isMuted);
        Game.stat(isMuted ? 'unmutes' : 'mutes');
        // Gary can't be muted in any way that sticks.
        if (id === 'gary' && !isMuted) setTimeout(() => { if (Game.over) return; c.muted = false; renderSide(); Comms.quack('gary', [['nice try', '\u{1F60E}']]); }, 4000);
        OS.toast(isMuted ? `\u{1F514}<div><b>${c.name}</b> unmuted.</div>` : `\u{1F515}<div><b>${c.name}</b> muted.<br><small>No more quacks. The messages still pile up.</small></div>`, { timeout: 2500 });
        renderSide();
      } },
      c.unread ? { label: '✔ Mark as read', fn: () => { Comms.readConvo(id); renderSide(); } }
        : { label: '✉ Mark as unread', fn: () => { c.unread = 1; Comms.drawTray(false); renderSide(); } },
      '-',
      { label: '\u{1F4DE} Call', disabled: chan, fn: () => huddle(id) },
      { label: '\u{1F464} View profile', disabled: chan, fn: () => profile(id) },
      '-',
      chan ? { label: '\u{1F6AA} Leave channel', fn: () => say(`\u{1F6AB} You can't leave <b>${Comms.esc(c.name)}</b>.<br><small>Membership is required for all employees.</small>`) }
        : { label: '\u{1F648} Hide conversation', fn: () => say('\u{1F6AB} Conversations with coworkers can\'t be hidden.<br><small>Transparency policy.</small>') },
      { label: '\u{1F5D1}️ Delete chat history', fn: () => say('\u{1F6AB} Chat history is kept for <b>7 years</b>.<br><small>Legal hold. Everything you say here is forever.</small>') }
    ];
  });

  const STATUS_TEXT = { on: '\u{1F7E2} Active', away: '\u{1F7E1} Away', busy: '\u{1F534} Busy', dnd: '⛔ Do not disturb (permanently)' };
  function profile(id) {
    Sound.click();
    const p = Comms.person(id);
    OS.dialog({ title: 'Profile', html: `<div class="q-profile">${avatar(id, 56)}<div><b>${p.name}</b><br><small>${p.title || ''}</small><br>${STATUS_TEXT[STATUS[id]] || ''}<br><small>Local time: ${OS.fmt(OS.minutes)}</small></div></div>` });
  }

  // The Call button calls immediately. Nobody wanted that.
  function huddle(target) {
    Sound.unlock();
    if (lock) { Sound.error(); return; }
    const who = typeof target === 'string' ? target : current;
    if (who.startsWith('#')) { Sound.error(); return; }
    const p = Comms.person(who);
    Game.stat('huddles');
    Sound.ding();
    OS.toast(`\u{1F4DE}<div><b>Calling ${p.name}...</b><br>ring ring</div>`, { timeout: 2500 });
    // You missed their call and they asked you to call back (Meeting noShow): this one is welcome (Josh, Nov 8).
    if (Game.stats['callback_' + who]) {
      Game.stats['callback_' + who] = 0;
      Game.stat('calledBack');
      setTimeout(() => { if (Game.over) return; Comms.quack(who, [['thx for', 'calling back', '\u{1F64F}'], [60, 'all sorted', 40]], { onShown: () => { Sound.toot(); Game.adjust('synergy', 1, 'called back'); } }); }, 2600);
      return;
    }
    setTimeout(() => { if (Game.over) return; Comms.quack(who, [['?', 70, 'why call', 40]], { onShown: () => { Sound.wahwah(); Game.adjust('synergy', -2, 'surprise call'); } }); }, 2600);
  }

  function renderSide() {
    if (!rootEl || !rootEl.isConnected) return;
    // Channels you've been added to since (Day 5: #printer-issues, later renamed #PANIC: the row shows the convo's name).
    const chans = rootEl.querySelector('[data-chans]');
    Object.values(Comms.convos).filter(c => c.channel && c.id !== '#general').forEach(c => {
      let el = chans.querySelector(`.q-item[data-c="${c.id}"]`);
      if (!el) { el = document.createElement('div'); el.className = 'q-item'; el.dataset.c = c.id; el.innerHTML = '<span class="q-hash">#</span><span data-cname></span><b class="q-badge"></b>'; chans.appendChild(el); }
      el.querySelector('[data-cname]').textContent = c.name.slice(1);
      el.classList.toggle('q-glow', !!c.glow);
    });
    rootEl.querySelectorAll('.q-item').forEach(el => {
      const c = Comms.convo(el.dataset.c);
      el.classList.toggle('sel', el.dataset.c === current);
      el.classList.toggle('unread', c.unread > 0);
      const b = el.querySelector('.q-badge');
      b.textContent = c.unread > 0 ? c.unread : '';
      b.style.display = c.unread > 0 ? 'inline-block' : 'none';
      // Three little dots next to the name while they're typing (no sound: you only see it if you look).
      let d = el.querySelector('.q-sidedots');
      if (!d) { d = document.createElement('span'); d.className = 'q-sidedots dots'; d.innerHTML = '<i></i><i></i><i></i>'; el.insertBefore(d, b); }
      d.style.display = c.typing && Settings.get('quack', 'typing') !== false ? 'inline-flex' : 'none';
      let mu = el.querySelector('.q-muted');
      if (!mu) { mu = document.createElement('span'); mu.className = 'q-muted'; mu.textContent = '\u{1F515}'; el.insertBefore(mu, b); }
      mu.style.display = c.muted || (el.dataset.c === '#general' && Settings.get('quack', 'general')) ? 'inline' : 'none';
    });
  }

  function renderMsgs() {
    const c = Comms.convo(current);
    const box = rootEl.querySelector('[data-msgs]');
    const wasAtBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40 || box.dataset.conv !== current;
    const keep = box.scrollTop;
    box.dataset.conv = current;
    const shown = c.msgs.filter(m => !(m.hideUntil && m.hideUntil > Date.now()));   // still being "typed"
    if (shown.length === c.msgs.length && OS.isVisible('quack')) viewing = current;    // everything in it is on screen
    box.innerHTML = shown.length ? shown.map(m => m.sys ? `<div class="q-sys">${m.sys}</div>` : `
      <div class="q-msg${m.from === 'you' || m.from === 'fakeyou' ? ' mine' : ''}${m.undelivered ? ' undeliv' : ''}">
        ${avatar(m.from, 32)}
        <div class="q-bubble">${m.undelivered ? '<div class="q-nodeliv">⚠ Not delivered</div>' : ''}
          <div class="q-meta"><b>${m.from === 'you' || m.from === 'fakeyou' ? 'You' : Comms.person(m.from).name}</b> <span>${m.time}</span></div>
          ${m.body ? Comms.bodyHtml(m.body, { chat: m.from !== 'you' }) :(m.from === 'you' ? '<div class="read-line"><span class="sq" style="width:90px"></span><span class="sq" style="width:50px"></span></div>' : '')}
          ${(m.attachments || []).map(id => { const f = Files.byId(id); return f ? `<span class="att-chip">${Files.ICON[f.kind]}${f.name}</span>` : ''; }).join('')}
          ${(m.files || []).map(d => { const def = Tickets.FILES[d];
            if (!def) {                                      // one of YOUR files sent back to you (Nov 8: the Boss's snip ask): click to open it
              const f = Files.byId(d);
              if (f && f.picOf) return `<div class="mg-shotcard q-open" data-open="${f.picOf}">${f.html}</div>`;   // Manager sample only: Dana's circled screenshots
              return f ? `<div class="attach bevel-out q-open" data-open="${d}" title="Click to open">${Files.ICON[f.kind] || ''}<span><b>${Comms.esc(f.name)}</b><small>${f.workBy ? 'click to check it' : 'your file • click to open'}</small></span></div>` : '';
            }
            return `<div class="attach bevel-out q-dl${inFlight.has(d) ? ' busy' : ''}" data-def="${d}" title="Click to download">${Files.ICON[def.kind || 'xlsx']}<span><b>${def.name}</b><small>modified ${def.modified || 'today'}</small></span><i class="dl"></i></div>`; }).join('')}        </div>
      </div>`).join('') : `<div class="q-empty">This is the very beginning of your conversation with ${c.name}.</div>`;
    // Don't yank the chat while you're reading back; but a chat you just opened, or one you just posted in, always
    // shows its newest message (Josh, Nov 11: #general opened part-way up, and his own message landed below the
    // fold). Set again after layout: the window may still be opening and the typing line changes the height.
    const mineNew = shown.length > (+box.dataset.n || 0) && shown.length && shown[shown.length - 1].from === 'you';
    box.dataset.n = shown.length;
    const stick = wasAtBottom || mineNew;
    box.scrollTop = stick ? box.scrollHeight : keep;
    if (stick) [0, 120, 400].forEach(ms => setTimeout(() => { if (box.isConnected && box.dataset.conv === current) box.scrollTop = box.scrollHeight; }, ms));
    box.querySelectorAll('[data-open]').forEach(el => el.addEventListener('click', () => {
      const f = Files.byId(el.dataset.open); if (!f) return;
      Sound.unlock(); Sound.click(); Files.openFile(f);
    }));
    box.querySelectorAll('[data-def]').forEach(el => el.addEventListener('click', () => {
      const def = el.dataset.def;
      if (inFlight.has(def)) return;
      Sound.unlock(); Sound.click();
      inFlight.add(def); el.classList.add('busy');
      setTimeout(() => {
        inFlight.delete(def);
        const f = Files.download(def);
        Sound.pop();
        OS.toast(`${Files.ICON[f.kind]}<div><b>Downloaded</b><br>${f.name}</div>`, { buttons: [{ label: 'Open', fn: () => Files.openFile(f) }] });
        if (rootEl && rootEl.isConnected) renderMsgs();
      }, 700);
    }));
    const typ = rootEl.querySelector('[data-typing]');
    const who = c.typingAll ? 'Everyone' : c.typingWho ? Comms.person(c.typingWho).name : c.name;
    typ.innerHTML = (c.typing || c.typingAll) && Settings.get('quack', 'typing') !== false ? `<span class="dots"><i></i><i></i><i></i></span> ${who} is typing...` : '';
    if (OS.isFocused('quack')) Comms.readConvo(current);
    drawMuteBar();
  }

  function render() {
    if (lock) current = lock;
    rootEl.classList.toggle('q-locked', !!lock);
    rootEl.querySelectorAll('.q-item').forEach(el => el.classList.toggle('q-off', !!lock && el.dataset.c !== lock));
    const c = Comms.convo(current);
    rootEl.querySelector('[data-title]').innerHTML = c.channel ? `# ${c.name.slice(1)}` : `${avatar(current, 22)} ${c.name}`;
    rootEl.querySelector('[data-huddle]').style.display = c.channel ? 'none' : '';      // you can't call a channel (Josh, Nov 9): no Call button there
    renderSide();
    renderMsgs();
    const comp = rootEl.querySelector('[data-compose]');
    comp.innerHTML = '';
    drawMuteBar();
    drafts[current] = drafts[current] || {};
    Compose.mount(comp, { keys: 12, compact: true, enterSends: true, draft: drafts[current], onSend: payload => send(current, payload),
      onQuick: (id, label) => {
        const cid = current;
        Comms.youSaid(cid, [], null, label);
        if (Work.mutedMe(cid)) return blocked(cid);
        Work.quick({ to: cid, channel: 'quack', reply: id, convoId: cid }); render();
      } });
  }

  // They muted you (Work.mutedMe): a gray bar over the composer, and what you send isn't delivered.
  function drawMuteBar() {
    const main = rootEl.querySelector('.q-main');
    let bar = main.querySelector('.q-mutebar');
    if (!bar) { bar = document.createElement('div'); bar.className = 'q-mutebar'; main.insertBefore(bar, main.querySelector('[data-compose]')); }
    const on = Work.mutedMe(current);
    bar.style.display = on ? '' : 'none';
    if (on) bar.innerHTML = current === '#general' ? '\u{1F507} <b>You have been muted by an admin.</b>'
      : `\u{1F507} <b>${Comms.person(current).name} has muted you.</b> <small>Try email.</small>`;
  }
  function blocked(cid) {
    const c = Comms.convo(cid), m = c.msgs[c.msgs.length - 1];
    if (m && m.from === 'you') m.undelivered = true;
    Sound.error();
    render();
  }

  function send(cid, payload) {
    const c = Comms.convo(cid);
    const wasWaiting = c.needsReply;
    Comms.youSaid(cid, payload.attachments, payload.intent, null, payload.words);
    if (Work.mutedMe(cid)) return blocked(cid);
    if (c.channel && cid !== '#general') { Game.stat('quackReplies'); Day.chanReply(cid, 'said'); return render(); }   // Friday's channel: the room answers (js/day.js)
    if (!(payload.attachments || []).length && cid !== 'dale' && Work.chatter(cid, cid)) { Game.stat('quackReplies'); return render(); }
    Game.stat('quackReplies');
    if (wasWaiting) Game.adjust('synergy', 3, 'replied');
    if (cid === 'dale') {                               // Dale does not do chat (except the Day 14 screenshot he asked for)
      if (Day.daleShot((payload.attachments || []).map(Files.byId).filter(Boolean))) return render();
      setTimeout(() => Comms.quack('dale', [['use the portal', 50]]), 2500);
      return render();
    }
    if (!c.channel) Work.deliver({ to: cid, channel: 'quack', attachments: payload.attachments, intent: payload.intent });
    render();
  }

  // Your own status dot.
  setInterval(() => {
    if (!rootEl || !rootEl.isConnected) return;
    const a = away();
    rootEl.querySelector('[data-mydot]').className = 'q-dot ' + (a ? 'away' : 'on');
    rootEl.querySelector('[data-mystatus]').textContent = a ? 'Away' : 'Active';
  }, 500);

  return {
    id: 'quack', title: 'Quack', windowTitle: 'Quack', iconSvg: ICON, gate: 'quack',
    width: 720, height: 590, x: 330, y: 50, build,
    onFocus() { if (rootEl && rootEl.isConnected) { Comms.readConvo(current); renderSide(); } },
    onBlur: lookAway, onMinimize: lookAway, onClose: lookAway,
    open(cid) { if ((lock || cid) !== current) lookAway(); current = lock || cid; OS.open('quack'); if (rootEl && rootEl.isConnected) render(); },
    replyWith(cid, fileId) {                              // that chat, file attached (Grid's Send back)
      const d = drafts[cid] = drafts[cid] || {};
      d.attachments = [...new Set((d.attachments || []).concat(fileId))];
      this.open(cid);
    },
    lockTo(id) { lock = id; if (id) current = id; if (rootEl && rootEl.isConnected) render(); },
    get away() { return away(); },
    get current() { return current; },
    setStatus(id, s) {
      STATUS[id] = s;
      const dot = rootEl && rootEl.isConnected && rootEl.querySelector(`.q-item[data-c="${id}"] .q-dot`);
      if (dot) dot.className = 'q-dot ' + s;
    }
  };
})();
