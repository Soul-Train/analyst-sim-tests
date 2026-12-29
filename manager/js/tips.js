// Tips (Josh, Nov 6): every trick in the game is hidden, and Gary tells you about them. Gary is the coworker who
// knows every shortcut (and, later in the story, the hacker: CHARACTERS.md). Tips are EARNED: Gary asks a favor in
// Quack ("could you handle this for me real quick?", a file to clean; Tickets.GARY), and when you send it back he
// pays with a tip ("sweet. btw Ctrl+S saves your current file. you're welcome"). The first time, he offers to put
// his tips in a Tips folder in YOUR Inbox (he can do that; slightly suspicious): yes / no / on it / what? all answer
// differently. Three bags:
//   basic        - shortcuts and settings anyone could find
//   intermediate - from Day 3 (or 8 tasks shipped): the ones that save real time
//   secret       - from Day 6, once you've done Gary two favors: the powerful ones ("don't tell IT")
// Everything Gary does comes through chat, never email.
const Tips = (() => {
  Game.people.gary = { id: 'gary', name: 'Gary', title: 'Data Operations', color: '#7D8C2E', skin: '#E8B98A', hair: '#6B4F2A', prefers: 'quack', voice: 'lee' };

  // used(): you already do it, so Gary skips it. slow(): you're doing it the slow way, so it's sent first.
  const S = () => Game.stats;
  const TIPS = [
    { id: 'save', bag: 'basic', title: 'Ctrl+S saves', keys: ['Ctrl', 'S'], note: '= SAVE', where: 'in Grid', slow: () => (S().saves || 0) >= 2 },
    { id: 'undo', bag: 'basic', title: 'Ctrl+Z undoes, Ctrl+Y redoes', keys: ['Ctrl', 'Z'], note: '= UNDO', where: 'in Grid' },
    { id: 'quick', bag: 'basic', title: '1 2 3 4 = quick replies', keys: ['1', '2', '3', '4'], note: '= Yes / No / On it / What?', where: 'in Inbox and Quack', used: () => S().quickKeys },
    { id: 'sort', bag: 'basic', title: 'Sort My Files by Date modified', keys: ['Date modified ▼'], note: 'newest file on top', where: 'click the column in My Files' },
    { id: 'conv', bag: 'basic', title: 'Conversation view (Inbox settings)', keys: ['⚙', 'Conversation view'], note: 'reply-all chains = 1 email', where: 'Inbox ⚙', used: () => Settings.get('inbox', 'conversations'), slow: () => S().storms },
    { id: 'mutegen', bag: 'basic', title: 'Mute #general (Quack settings)', keys: ['⚙', 'Mute #general'], note: 'no more cake pings', where: 'Quack ⚙', used: () => Settings.get('quack', 'general') },
    // Josh, Nov 8: Inbox, Sprintly (any app) go in the taskbar tray only once you pin them.
    { id: 'pin', bag: 'basic', title: 'Pin apps to the taskbar tray', keys: ['Right-click', 'Pin to tray'], note: 'its count, bottom right', where: 'any desktop icon', used: () => S().pinned },
    { id: 'esc', bag: 'basic', title: 'Esc pauses the clock', keys: ['Esc'], note: 'the clock stops \u{1F92B}', where: 'anywhere' },
    { id: 'send', bag: 'intermediate', title: 'Ctrl+Enter sends', keys: ['Ctrl', 'Enter'], note: '= SEND', where: 'while you mash a reply', used: () => S().ctrlEnter },
    { id: 'alttab', bag: 'intermediate', title: 'Alt+Tab switches windows (in full screen)', keys: ['Alt', 'Tab'], note: 'hold Alt, tap Tab', where: 'full screen (the ⛶ button), or Alt+Q anytime', used: () => S().altTab },
    { id: 'sendto', bag: 'intermediate', title: 'Right-click a file: Send to ▸ Mail recipient', keys: ['Right-click', 'Send to', 'Mail recipient'], note: 'attaches it to your reply', where: 'My Files' },
    // Josh, Nov 17: the file you're looking at, straight into the reply behind it (Clip.fileHandle in js/clip.js).
    { id: 'dragopen', bag: 'intermediate', title: 'Drag the open file into your reply', keys: ['Title bar icon', 'Reply box'], note: 'drag one onto the other = attached', where: 'Grid or Power BS', used: () => S().titleDrags },
    { id: 'copyopen', bag: 'intermediate', title: 'Ctrl+C the open file, Ctrl+V in a reply', keys: ['Ctrl+C', 'Ctrl+V'], note: 'copy in Grid / Power BS, paste in the reply', where: 'Grid or Power BS, then Inbox or Quack', used: () => S().openFileCopies },
    { id: 'order', bag: 'intermediate', title: 'Read threads oldest first', keys: ['⚙', 'Oldest on top'], note: 'threads make sense', where: 'Inbox ⚙', used: () => Settings.get('inbox', 'order') === 'Oldest on top' },
    { id: 'minimize', bag: 'intermediate', title: 'Minimize meetings and keep working', keys: ['_'], note: 'the pop-out tells you @You', where: 'in a meeting' },
    { id: 'ask', bag: 'intermediate', title: "Wrong file? Ask, don't fix", keys: ['Reply', 'Send'], note: 'they send the right one', where: 'reply box', used: () => S().caught },
    { id: 'colfix', bag: 'secret', title: 'Double-click a column letter', keys: ['B'], note: 'double-click it = fixes the WHOLE column', where: 'in Grid', used: () => S().colFixAll },
    // Only from the LearnZone course "Screenshots: Pictures of Your Screen" (Josh, Nov 8: "hide it in a training").
    { id: 'snipkey', bag: 'course', title: 'Ctrl+Shift+S = Snip', keys: ['Ctrl', 'Shift', 'S'], note: '= SNIP (no button)', where: 'anywhere', used: () => S().snipKey },
    { id: 'junk', bag: 'secret', title: 'Junk filter: Aggressive', keys: ['⚙', 'Junk', 'Aggressive'], note: 'the Boss goes to Junk \u{1F608}', where: 'Inbox ⚙', used: () => Settings.get('inbox', 'junk') === 'Aggressive' }
  ];
  const BAGS = {
    basic: () => true,
    intermediate: () => Game.day >= 3 || (S().delivered || 0) >= 8,
    secret: () => Game.day >= 6 && (S().garyTrust || 0) >= 2,
    course: () => false                                   // only ever taught by its LearnZone course
  };
  // folder: null = not asked yet, 'asked', 'yes' (the Tips folder exists), 'no'.
  const state = { sent: [], style: 0, fired: [], folder: null, favors: 0 };

  // A picture of the keys, the way Gary would draw it.
  const shot = t => `<div class="tipshot"><div class="fs-cap">gary_tip_${t.id}.png</div>
    <div class="ts-keys">${t.keys.map(k => `<kbd>${k}</kbd>`).join('<b>+</b>')}</div>
    <div class="ts-note">${t.note}!!</div><div class="ts-where">(${t.where})</div></div>`;
  TIPS.forEach(t => { Tickets.FILES['tip_' + t.id] = { name: `gary_tip_${t.id}.png`, kind: 'png', modified: 'today', html: shot(t) }; });

  // The payment for a favor, in chat: "sweet. btw <the tip>. you're welcome." With a picture of the keys.
  // why: 'course' = you finished one of his LearnZone courses (training.js), else a favor.
  function send(t, why) {
    state.sent.push(t.id);
    Game.stat('tipsReceived');
    const secret = t.bag === 'secret';
    const hush = secret ? [['don\'t tell IT', '\u{1F92B}']] : [];
    // why: a favor (default), 'course' / 'missed' = you finished his course (missed = without finding his hidden
    // message), 'found' = you found the hidden message in his quiz (js/apps/training.js).
    const lead = why === 'course' || why === 'missed' ? ['you actually', 'did my training?!', '\u{1F92F}']
      : why === 'found' ? ['\u{1F60F}', 'you found', 'my message']
      : [['sweet', '\u{1F44D}'], ['ty ty', '\u{1F64F}'], ['nice', '\u{1F60E}']][state.style++ % 3];
    // ("wel‍come": a zero-width joiner, so the word isn't swapped for the 👋 emoji like other "welcome"s)
    const tail = why === 'missed' ? [['...you missed', 'my message', 'though', '\u{1F644}']] : [["you're wel‍come", '\u{1F60E}']];
    Comms.quack('gary', [lead, ['btw', t.title, 40], [t.where, 40]].concat(hush, tail), { files: ['tip_' + t.id] });
    file(t);
  }
  // Kept in Inbox > Tips, once Gary has made you that folder.
  function file(t) {
    if (state.folder !== 'yes') return;
    const e = Comms.email({ from: 'gary', subj: 'Tip: ' + t.title, body: [[t.title, 40], [60, t.where, 40]].concat(t.bag === 'secret' ? [['don\'t tell IT', '\u{1F92B}']] : []),
      attachments: ['tip_' + t.id], silent: true });
    Comms.move(e, 'Tips');
  }
  // Every favor you finish pays a tip. The first one also gets the folder question.
  function reward(firstTip) {
    state.favors++;
    Game.stat('garyTrust');
    const tip = (firstTip && TIPS.find(x => x.id === firstTip && !state.sent.includes(x.id))) || next(seeded(Game.day * 131 + state.favors * 17 + 3));
    if (tip) send(tip);
    if (state.folder === null) {
      state.folder = 'asked';
      setTimeout(() => {
        if (Game.over) return;
        Comms.quack('gary', [['want me to', 'put that in a', 'Tips folder', 'in your Inbox?', '\u{1F4C1}']], { needsReply: true });
        Work.ask('garyFolder', 'gary');
      }, 4000);
    }
  }
  // He can make a folder in your Inbox. Nobody asks how.
  function makeFolder() {
    state.folder = 'yes';
    Game.stat('garyFolder');
    state.sent.forEach(id => file(TIPS.find(x => x.id === id)));
    Game.emit('mailMoved');
  }
  const say = (body, ms = 2500) => setTimeout(() => { if (!Game.over) Comms.quack('gary', body); }, ms);
  Work.defineJudgment('garyFolder', {
    yes: () => { makeFolder(); say([['done', '\u{1F609}'], [60, 'check', 'your Inbox', 40]]); },
    no: () => { state.folder = 'no'; say([['suit yourself', '\u{1F643}'], [60, "they'll be", 'in chat', 40]]); },
    onit: () => { makeFolder(); say([["I'm the one", 'doing it', '\u{1F602}'], ['but ok', 'done', '\u{1F44D}']]); },
    what: () => { say([['a folder', 40], ['in YOUR', 'Inbox', 40], ['I can do that', '\u{1F60F}']]); setTimeout(() => { Comms.quack('gary', [['so', 'yes?', 40]], { needsReply: true }); Work.ask('garyFolder', 'gary'); }, 4500); }
  });

  // Which tip next: one you're doing the slow way, else a random one from the highest bag you've reached (sometimes a lower one).
  function next(r) {
    const left = TIPS.filter(t => !state.sent.includes(t.id) && BAGS[t.bag]() && !(t.used && t.used()));
    if (!left.length) return null;
    const slow = left.find(t => t.slow && t.slow());
    if (slow) return slow;
    const top = ['secret', 'intermediate', 'basic'].find(b => left.some(t => t.bag === b));
    const pool = r() < 0.6 ? left.filter(t => t.bag === top) : left;
    return pool[Math.floor(r() * pool.length)];
  }
  const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // Gary's favors: from Day 2, one a day at a seeded time (Day 1 has g1). Only one open at a time: if you haven't
  // done the last one, he nudges instead ("still need that one 👀"). An ignored favor earns nothing.
  const favorAt = day => { const r = seeded(day * 7907 + 11); r(); r(); return 10 * 60 + 20 + Math.floor(r() * 260); };
  OS.onMinute(m => {
    if (Game.over || !Access.has('quack') || (typeof Meeting !== 'undefined' && Meeting.current && Meeting.current.joined && !Meeting.current.ended)) return;
    const key = 'favor' + Game.day;
    // (Not on a Week 1 day when a coworker asks the favor instead: Tickets.W1_FAVORS; Josh, Nov 9.)
    if (Game.day >= 2 && !Tickets.W1_FAVORS[Game.day] && m >= favorAt(Game.day) && !state.fired.includes(key)) {
      state.fired.push(key);
      const open = Work.tickets.find(t => t.gary && t.state === 'open');
      const nextFavor = Tickets.GARY.map(d => Work.get(d.id)).find(t => t && t.state === 'pending');
      if (open) Comms.quack('gary', [['still need', 'that one', '\u{1F440}'], [60, 'real quick', 40]], { needsReply: true });
      else if (nextFavor) Work.release(nextFavor.id);
    }
    // Gary, later: "what's the Warehouse server called again?" (the hacker plot's first seed; a judgment moment).
    if (Game.day >= 8 && m >= 15 * 60 && !state.fired.includes('server') && (S().garyTrust || 0) >= 1) {
      state.fired.push('server');
      Comms.quack('gary', [['quick q', 40], ["what's the", 'PreQueL', 'server', 'called again?', '\u{1F440}']], { needsReply: true });
      Work.ask('garyServer', 'gary');
    }
  });
  // A favor done = a tip (Day 1's g1 pays with Ctrl+S: js/day.js). Favors build trust; the secret bag needs two.
  Game.on('ticket', t => { if (t && t.gary && t.id !== 'g1' && t.state === 'done' && !state.fired.includes('paid_' + t.id)) { state.fired.push('paid_' + t.id); OS.after(2, () => reward()); } });

  Work.defineJudgment('garyServer', {
    yes: () => { Game.stat('toldGary'); Game.stat('morality', -1); setTimeout(() => Comms.quack('gary', [['PRD-PQL-04', '\u{1F44D}'], [60, 'ty!!', 'you\'re the best', 40]]), 2500); },
    no: () => { Game.stat('morality', 1); setTimeout(() => Comms.quack('gary', [['np', '\u{1F642}'], [60, "I'll ask", 'Dale', 40]]), 2500); },
    onit: () => { setTimeout(() => Comms.quack('gary', [['?', 40], ['the server', 'name', '\u{1F440}']]), 2500); Work.ask('garyServer', 'gary'); },
    what: () => { setTimeout(() => Comms.quack('gary', [['the PreQueL', 'server', 'name', 40], [60, 'yes or no', '\u{1F642}']]), 2500); Work.ask('garyServer', 'gary'); }
  });

  // Hidden shortcut (a basic tip): 1-4 send the quick replies in the focused Inbox or Quack window, unless you're typing.
  window.addEventListener('keydown', e => {
    if (!/^[1-4]$/.test(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
    const a = document.activeElement;
    if (a && (a.matches('input, textarea, select, .mash') || a.isContentEditable)) return;
    const id = ['inbox', 'quack'].find(x => OS.isFocused(x));
    if (!id) return;
    const btn = document.querySelectorAll(`.win[data-app="${id}"] .quick-btn`)[+e.key - 1];
    if (!btn) return;
    Game.stat('quickKeys');
    btn.click();
  });

  return { TIPS, state, send, reward, hasFolder: () => state.folder === 'yes', dump: () => JSON.parse(JSON.stringify(state)), load: d => { Object.assign(state, d); } };
})();
