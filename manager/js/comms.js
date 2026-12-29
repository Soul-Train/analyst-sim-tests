// Email + Quack message stores. Apps render from these and listen for events.
// Email: { id, from, subj, key, time, unread, body | thread, attachments:[defId], ticketId, sticky, folder, replied }
// Quack convo (per person or channel): { id, name, msgs:[{from, body, time, attachments, files, sticky}], unread, needsReply, since, typing }
const Comms = (() => {
  const emails = [];
  const convos = {};
  let eid = 0;
  const FOLDERS = ['Inbox', 'Tips', 'Important', 'Not My Problem', 'Read Later (Never)', 'Archive', 'Junk', 'Deleted Items'];

  const person = id => Game.people[id] || { name: id, color: '#888', title: '' };
  const threadKey = subj => subj.replace(/^((RE|FW|FWD):\s*)+/i, '').trim().toLowerCase();
  function convo(id) {
    if (!convos[id]) {
      const isChan = id.startsWith('#');
      convos[id] = { id, name: isChan ? id : person(id).name, channel: isChan, msgs: [], unread: 0, needsReply: false, since: 0, typing: false };
    }
    return convos[id];
  }
  convo('#general');

  // ---------- body rendering ----------
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // Office people text in emoji. A few words in message bodies always come out as emoji (never the words you
  // need to act on: chart types, colors, fields, file names, passcodes stay readable).
  const EMOJI_WORDS = {
    thx: '\u{1F64F}', ugh: '\u{1F629}', pls: '\u{1F97A}', nvm: '\u{1F643}', sorry: '\u{1F62C}', urgent: '\u{1F6A8}', URGENT: '\u{1F6A8}',
    coffee: '☕', lunch: '\u{1F355}', meeting: '\u{1F4C5}', printer: '\u{1F5A8}️', deadline: '\u{1F480}', call: '\u{1F4DE}',
    email: '\u{1F4E7}', cake: '\u{1F382}', great: '\u{1F4AF}', fire: '\u{1F525}', money: '\u{1F4B8}', budget: '\u{1F4B8}', eyes: '\u{1F440}',
    // more office words as emoji (Josh, Nov 6: "emojiify a lot of the actual words")
    welcome: '\u{1F44B}', congratulations: '\u{1F389}', thanks: '\u{1F64F}', fixed: '✅', done: '✅', phone: '\u{1F4F1}',
    training: '\u{1F393}', kitchen: '\u{1F37D}️', fridge: '\u{1F9CA}', lol: '\u{1F602}', ok: '\u{1F44C}',
    profit: '\u{1F4B0}', profits: '\u{1F4B0}', growth: '\u{1F4C8}', idea: '\u{1F4A1}', goals: '\u{1F3AF}',
    synergy: '\u{1F91D}', team: '\u{1F465}', parking: '\u{1F17F}️', virus: '\u{1F47E}', secure: '\u{1F512}', yogurt: '\u{1F95B}', sandwich: '\u{1F96A}'
  };
  const EMOJI_RE = new RegExp(`\\b(${Object.keys(EMOJI_WORDS).join('|')})\\b`, 'g');
  // In chat, now and then a run of squiggles is just an emoji instead (people are like that).
  const FILLER = ['\u{1F440}', '\u{1F4AF}', '\u{1F525}', '\u{1F605}', '\u{1F64C}', '\u{1F914}', '\u{1F643}', '\u{1F480}'];
  // How gibberish looks (Esc ▸ Settings): wavy squiggles, alien symbols, or redacted bars. Remembered per browser.
  const PROSE = ['Squiggles', 'Symbols', 'Redacted'];
  let prose = 'Squiggles';
  try { prose = localStorage.getItem('analystsim.prose') || prose; } catch (e) { /* storage off */ }
  const GLYPHS = '⍜⌇⏃⟒⋏⏁⊑⟟⌰⌖⋔⟊⍾⎅⏚☍⊬⍀⌿⟉⋉⏂⍙⎍';
  const GRAWLIX = ['!@#$%!', '#@$!', '%&@#!!', '$#!%', '@#%&!', '&%$#@!'];
  // "#hold": our own little icon for Grid's fix wheel (Josh, Nov 6): a mouse with the LEFT button held down, inside
  // the wheel's four colored slices (Merge, Category, Split, Outlier: top, right, bottom, left).
  // Nov 8 (Josh: it didn't look like the real wheel): solid wedges laid out exactly like the wheel Grid opens (white
  // gaps, blue on top), and its own class (it used to share .hold-ico with the helpdesk's shaking phone).
  const HOLD_ICON = `<svg class="wheel-ico" viewBox="0 0 32 32" width="28" height="28" aria-label="hold the left click">
    <path d="M5.39 5.39 A15 15 0 0 1 26.61 5.39 L22.72 9.28 A9.5 9.5 0 0 0 9.28 9.28 Z" fill="#1F78D1" stroke="#fff" stroke-width="1"/>
    <path d="M26.61 5.39 A15 15 0 0 1 26.61 26.61 L22.72 22.72 A9.5 9.5 0 0 0 22.72 9.28 Z" fill="#E67E22" stroke="#fff" stroke-width="1"/>
    <path d="M26.61 26.61 A15 15 0 0 1 5.39 26.61 L9.28 22.72 A9.5 9.5 0 0 0 22.72 22.72 Z" fill="#13A89E" stroke="#fff" stroke-width="1"/>
    <path d="M5.39 26.61 A15 15 0 0 1 5.39 5.39 L9.28 9.28 A9.5 9.5 0 0 0 9.28 22.72 Z" fill="#8E44AD" stroke="#fff" stroke-width="1"/>
    <circle cx="16" cy="16" r="9" fill="#fff"/>
    <rect x="12" y="10" width="8" height="12" rx="4" fill="#fff" stroke="#222" stroke-width="1.3"/>
    <path d="M16 10 A4 4 0 0 0 12 14 L12 15.5 L16 15.5 Z" fill="#E03C31"/>
    <line x1="16" y1="10" x2="16" y2="15.5" stroke="#222" stroke-width="1.1"/><line x1="12" y1="15.5" x2="20" y2="15.5" stroke="#222" stroke-width="1.1"/></svg>`;
  function gib(t, k) {
    if (prose === 'Redacted') return `<span class="sq redact" style="width:${t}px"></span>`;
    if (prose === 'Symbols') {
      const n = Math.max(2, Math.round(t / 10));
      let s = '', x = Math.round(t) * 31 + k * 17;
      for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; s += GLYPHS[x % GLYPHS.length]; }
      return `<span class="glyphs">${s}</span>`;
    }
    return `<span class="sq" style="width:${t}px"></span>`;
  }
  function bodyHtml(lines, { chat = false } = {}) {
    let k = 0;
    return (lines || []).map(line => '<div class="read-line">' + line.map(t => {
      if (typeof t === 'number') {
        k++;
        if (chat && t >= 40 && (Math.round(t) * 7 + k) % 9 === 0) return `<span class="emo">${FILLER[Math.round(t) % FILLER.length]}</span>`;
        return gib(t, k);
      }
      // "#!": a comic-strip expletive, a burst of symbols like !@#$% (Josh, Nov 6). Never a real swear word.
      if (t === '#!') { k++; return `<span class="grawlix">${GRAWLIX[k % GRAWLIX.length]}</span>`; }
      if (t === '#hold') return `<span class="${chat ? 'kwc' : 'kw'}">${HOLD_ICON}</span>`;
      // "#attach": our attach icon. Never the 📎 emoji: Windows draws it as the old paperclip helper (Josh, Nov 6 + 8).
      if (t === '#attach') return `<span class="${chat ? 'kwc' : 'kw'}">${UI.ATTACH}</span>`;
      // "@insight", "@grid?"...: the app's real logo and name, not a stand-in emoji (Josh, Nov 6)
      // "@-calendar": the icon alone, no name
      const bare = /^@-(\w+)$/.exec(t);
      if (bare && UI.appIcon(bare[1])) return `<span class="${chat ? 'kwc' : 'kw'}">${UI.appIcon(bare[1]).replace(/<b>.*?<\/b>/, '')}</span>`;
      const app = /^@(\w+)(.*)$/.exec(t);
      if (app && UI.appIcon(app[1])) return `<span class="${chat ? 'kwc' : 'kw'}">${UI.appIcon(app[1])}${esc(app[2])}</span>`;
      return `<span class="${chat ? 'kwc' : 'kw'}">${UI.appWords(esc(t).replace(EMOJI_RE, w => EMOJI_WORDS[w]))}</span>`;
    }).join('') + '</div>').join('');
  }

  // ---------- notification meter (taskbar tray) ----------
  const tray = document.getElementById('notif');
  function quackUnread() { return Object.values(convos).reduce((s, c) => s + c.unread, 0); }
  function drawTray(bump) {
    const n = quackUnread();
    tray.querySelector('.n-count').textContent = n > 99 ? '99+' : n > 0 ? n : '';   // a red circle on the duck; none at 0
    tray.querySelector('.n-fill').style.width = Math.min(100, n * 6) + '%';
    tray.classList.toggle('hot', n >= 8);
    if (bump) { tray.classList.remove('shake'); void tray.offsetWidth; tray.classList.add('shake'); }
    OS.badge('quack', n);
  }
  function emailUnread() { return emails.filter(e => e.unread && e.folder === 'Inbox').length; }
  function drawMailBadge() { OS.badge('inbox', emailUnread()); }

  function newMailSound() {
    if (typeof Focus !== 'undefined' && Focus.absorb('mail')) return;   // held while you're in flow (js/focus.js)
    const s = Settings.get('inbox', 'sound');
    const PICK = { 'Envelope': 'mailEnvelope', 'Pneumatic tube': 'mailTube', 'Typewriter bell': 'mailTypewriter', 'Marimba': 'mailMarimba', 'Kazoo': 'mailKazoo' };
    if (PICK[s]) Sound[PICK[s]]();
    else if (s === 'Duck') Sound.quack();
    else if (s === 'Fax machine') Sound.fax();
    else if (s !== 'None (IT disabled this)') Sound.ding();
  }

  // ---------- email ----------
  const oooWarned = new Set();
  // closing: a reply that ends the exchange (it doesn't invite another answer).
  // What you sent goes into the email itself, so their answer can follow it in the same email.
  // `atts` = the files that came with that message: the Inbox shows them right under it (Josh, Nov 10).
  function toThread(e) { if (!e.thread) e.thread = [{ from: e.from, body: e.body, closing: e.closing, atts: (e.attachments || []).slice() }]; }
  function mine(e, { attachments = [], label = null, words = null } = {}) {
    if (!e.thread) e.reply = true;              // a plain email stays "To: You" once it becomes a back-and-forth
    toThread(e);
    e.thread.unshift({ from: 'you', body: label ? [[label]] : words && words.length ? [words.slice()] : [[90, 60], [50]], files: attachments.slice() });
  }
  // ask: the sender expects an answer (the Inbox list tags it REPLY until you've answered).
  function email({ from, subj, body, thread, attachments = [], ticketId = null, sticky = null, silent = false, closing = false, reply = false, ask = false }) {
    // An answer to something you sent lands in that same email, not as a new one (Josh, Nov 6):
    // newest on top, your message and the original quoted below, the email jumps back to the top as unread.
    if (!thread && !ticketId && /^RE:/i.test(subj)) {
      const key = threadKey(subj);
      // The email you just replied to first; else any email with them on this subject that you've written in, so a
      // second answer (after they already replied once) still lands in the chain under what you sent (Josh, Nov 7).
      // A chain you deleted still counts: a new message on it brings it back to the Inbox (Josh, Nov 8: the Boss's ask
      // on a deleted chain stayed in Deleted Items, unseen).
      const cands = emails.filter(x => x.key === key && x.from === from && x.folder !== 'Junk');
      const orig = cands.find(x => x.replied) || cands.find(x => x.thread && x.thread.some(m => m.from === 'you'));
      if (orig) {
        if (orig.folder === 'Deleted Items') orig.folder = 'Inbox';
        toThread(orig);
        orig.thread.unshift({ from, body, closing, atts: attachments.slice() });
        orig.attachments = attachments.concat(orig.attachments.filter(a => !attachments.includes(a)));
        orig.time = OS.fmt(OS.minutes); orig.day = Game.day; orig.unread = true; orig.closing = closing; orig.reply = true; orig.replied = false;
        // REPLY tag only when this answer asks something new; their "RE:" to your reply doesn't re-tag (Josh, Nov 8).
        orig.ask = !!ask;
        emails.splice(emails.indexOf(orig), 1); emails.unshift(orig);
        if (!silent && !Game.over) { newMailSound(); OS.flashTab('inbox'); }
        drawMailBadge();
        Game.emit('mail', orig);
        return orig;
      }
    }
    let folder = 'Inbox';
    const junk = Settings.get('inbox', 'junk');
    // Aggressive junk filtering eats the Boss and HR (but never real work or meeting invites).
    if (junk === 'Aggressive' && (from === 'boss' || from === 'hr') && !ticketId && !/^(RE: )*Invite|why don|Report formatting/i.test(subj)) folder = 'Junk';
    if (typeof Security !== 'undefined' && Security.blocked(from)) folder = 'Junk';     // you reported them as spam
    const e = { id: 'e' + (++eid), from, subj, key: threadKey(subj), time: OS.fmt(OS.minutes), unread: true, body, thread, closing, reply,
      attachments, ticketId, sticky, folder, replied: false, ask, day: Game.day };
    emails.unshift(e);
    if (!silent && !Game.over) { newMailSound(); OS.flashTab('inbox'); }
    drawMailBadge();
    Game.emit('mail', e);
    if (folder === 'Junk') Game.stat('junked');
    // Out of office auto-replies to everyone. People notice.
    if (Settings.get('inbox', 'ooo') && !['it', 'dale', 'hr'].includes(from) && !Game.over) {
      Game.stat('oooReplies');
      if (!oooWarned.has(from)) {
        oooWarned.add(from);
        setTimeout(() => {
          if (Game.over) return;
          quack(from, [['out of office??', 60], ['you are', 'right there', 40]], { onShown: () => Game.adjust('synergy', -4, 'out of office?') });
        }, 4000);
      }
    }
    return e;
  }
  function markRead(e) { if (e.unread) { e.unread = false; drawMailBadge(); Game.emit('mailRead', e); } }
  function markUnread(e) { if (!e.unread) { e.unread = true; drawMailBadge(); Game.emit('mailRead', e); } }
  function move(e, folder) { e.folder = folder; drawMailBadge(); Game.emit('mailMoved', e); }
  function remove(e) {
    if (e.folder === 'Deleted Items') { emails.splice(emails.indexOf(e), 1); Game.stat('permDeleted'); }
    else { e.folder = 'Deleted Items'; Game.stat('deleted'); }
    drawMailBadge();
    Game.emit('mailMoved', e);
  }

  // ---------- quack ----------
  // onShown: called when the message actually pops in (after "is typing"), so a penalty it causes lands then, not before.
  function quack(from, body, { to = null, sticky = null, attachments = [], files = [], needsReply = false, closing = false, onShown = null } = {}) {
    if (Game.over) return;
    if (!Access.has('quack')) {                          // you have no account yet: it piles up
      Game.stat('quacksMissed');
    }
    const c = convo(to || from);
    // "... is typing" first (Josh, Nov 6). The message is stored right away (the game logic sees it now), but it stays
    // hidden while they type: a second or two, longer for longer messages. Then it pops in with the quack.
    const words = (body || []).reduce((n, line) => n + line.length, 0);
    let typeMs = Math.min(3000, 800 + words * 160);
    // Sometimes they type, stop (deleted it all), and start over (Josh, Nov 6). Longer messages only.
    const redo = words >= 4 && Math.random() < 0.18;
    const PAUSE = 1400;
    if (redo) typeMs += typeMs + PAUSE;
    const msg = { from, body, sticky, attachments, files, closing, time: OS.fmt(OS.minutes), hideUntil: Date.now() + typeMs };
    c.msgs.push(msg);
    if (needsReply && !c.needsReply) { c.needsReply = true; c.since = OS.minutes; c.qCount = 0; }
    Game.stat('quacksReceived');
    const setTyping = on => { c.typing = on; c.typingWho = on ? from : null; Game.emit('quack', c); };
    setTyping(true);
    if (redo) {
      const first = (typeMs - PAUSE) / 2;
      setTimeout(() => { if (msg.hideUntil) { setTyping(false); Game.stat('typingRedos'); } }, first);
      setTimeout(() => { if (msg.hideUntil) setTyping(true); }, first + PAUSE);
    }
    setTimeout(() => {
      delete msg.hideUntil;
      if (!c.msgs.some(m => m.hideUntil)) { c.typing = false; c.typingWho = null; }
      c.unread++;
      if (onShown && !Game.over) { try { onShown(); } catch (err) { console.error(err); } }
      // The chat you're looking at (Quack on top, that chat open) doesn't notify: no quack, flash or shake (Josh, Nov 8).
      // Quack open but another window over it still notifies.
      const watching = typeof QuackApp !== 'undefined' && OS.isFocused('quack') && QuackApp.current === c.id;
      if (watching) { Game.emit('quack', c); return; }
      if (Access.has('quack') && !muted(c, body) && typeof Focus !== 'undefined' && Focus.absorb('quack')) { /* held while you're in flow */ }
      else if (Access.has('quack') && !muted(c, body)) {
        const s = Settings.get('quack', 'sound');
        Sound.quack();
        if (s === 'Quack (twice)') setTimeout(() => Sound.quack(), 220);
        if (s === 'Quack (fortissimo, x3)') { setTimeout(() => Sound.quack(), 180); setTimeout(() => Sound.quack(), 360); }
        OS.flashTab('quack');
      }
      drawTray(!muted(c, body));
      Game.emit('quack', c);
    }, typeMs);
  }
  // Muted (right-click ▸ Mute in Quack, or the "Mute #general" setting): it still counts as unread, but no quack,
  // no flashing, no shaking tray. Cake announcements in #general notify you anyway (the setting says so).
  function muted(c, body) {
    if (c.muted) return true;
    if (c.id !== '#general' || !Settings.get('quack', 'general')) return false;
    return !/cake|\u{1F382}/u.test(JSON.stringify(body || []));
  }
  function burst(from, words, gap = 700, opts = {}) {
    const last = words.length - 1;
    words.forEach((w, i) => setTimeout(() => quack(from, [[w]], i === last ? opts : { to: opts.to }), i * gap));
  }
  function typing(id, on) { const c = convo(id); c.typing = on; Game.emit('quack', c); }
  function readConvo(id) { const c = convo(id); if (c.unread) { c.unread = 0; drawTray(false); Game.emit('quackRead', c); } }
  // A message that was already there before you arrived (Josh, Nov 10): no typing, no quack, no unread badge.
  function past(to, from, body, time) { convo(to).msgs.push({ from, body, time, past: true }); }
  // words: what you mashed (Compose payload.words), so the posted message looks like what you typed.
  function youSaid(id, attachments, intent, text, words) {
    const c = convo(id);
    c.msgs.push({ from: 'you', body: text ? [[text]] : words && words.length ? [words.slice()] : null, attachments, intent, time: OS.fmt(OS.minutes) });
    c.needsReply = false;
    Game.emit('quack', c);
    Game.emit('youSaid', { to: id, text, attachments: attachments || [] });
  }

  drawTray(false);

  function dump() { return { emails, convos, eid }; }
  function load(d) { emails.length = 0; d.emails.forEach(e => emails.push(e)); Object.keys(convos).forEach(k => delete convos[k]); Object.assign(convos, d.convos); eid = d.eid; drawMailBadge(); drawTray(false); }
  return { PROSE, get prose() { return prose; }, set prose(v) { prose = v; try { localStorage.setItem('analystsim.prose', v); } catch (e) { /* storage off */ } },
    HOLD_ICON, dump, load, emails, convos, FOLDERS, convo, person, threadKey, email, mine, past, markRead, markUnread, move, remove,
    quack, muted, burst, typing, readConvo, youSaid, bodyHtml, esc, emailUnread, quackUnread, drawMailBadge, drawTray };
})();
