// Shared reply box (Inbox, Quack). Pick an intent stamp first (Papers, Please style), then mash keys.
// Compose.mount(container, { keys, onSend(payload), draft, compact, label })
// payload = { intent: 'send'|'request'|'flag'|'anyway', attachments:[fileId] }
const Compose = (() => {
  // What your mashing types is what gets sent (Josh, Nov 8: it typed symbols, then posted squiggles): "words" of
  // gibberish in the player's Gibberish style (Esc > Settings: Squiggles, Symbols or Redacted; Comms.bodyHtml).
  // draft.words = the width of each word; the sent message keeps the same words (payload.words).
  const STAMPS = [
    { id: 'send',    label: 'SEND IT',               color: '#2E8B38' },
    { id: 'request', label: 'REQUEST THE RIGHT FILE', color: '#1F5FBF' },
    { id: 'flag',    label: 'FLAG A PROBLEM',         color: '#D9342B' },
    { id: 'anyway',  label: 'USE IT ANYWAY',          color: '#7D6608' }
  ];

  // stamps: show the four intent stamps (later days). Otherwise the reply's intent is fixed (default 'send').
  // Quick replies: click one instead of mashing. Every message in the game has an answer for each (Work.quick).
  const QUICK = [
    { id: 'yes',  label: '\u{1F44D} Yes' },
    { id: 'no',   label: '\u{1F44E} No' },
    { id: 'onit', label: '⏳ On it' },
    { id: 'what', label: '❓ What?' }
  ];

  // ask: { label, on, onClick } shows one extra button right above the mash box (e.g. "Ask for the right file").
  // enterSends: Enter sends once the meter is full (Quack; Josh, Nov 8). Ctrl+Enter sends everywhere.
  function mount(container, { keys = 30, onSend, onQuick = null, draft = {}, compact = false, label = 'Reply', stamps = false, intent = 'send', ask = null, enterSends = false, quick = QUICK }) {   // quick: another set of quick replies (the Manager's reports)
    if (!stamps) draft.intent = intent;
    draft.words = draft.words || [];
    draft.left = draft.left || 0;
    draft.count = draft.count || 0;
    draft.attachments = draft.attachments || [];

    const el = document.createElement('div');
    el.className = 'compose' + (compact ? ' compact' : '');
    el.innerHTML = `
      ${compact ? '' : `<div class="label">${label}</div>`}
      ${onQuick ? `<div class="quick-row"><span>Quick reply:</span>${quick.map(q => `<button class="quick-btn" data-quick="${q.id}">${q.label}</button>`).join('')}</div>` : ''}
      ${stamps ? `<div class="stamps">${STAMPS.map(s => `<button class="stamp-btn" data-intent="${s.id}" style="--c:${s.color}">${s.label}</button>`).join('')}</div>` : ''}
      ${ask ? `<div class="ask-row"><button class="bevel-btn ask-btn${ask.on ? ' on' : ''}" data-ask>${ask.label}</button></div>` : ''}
      <div class="mash-wrap"><div class="mash bevel-in" tabindex="0"></div><div class="mash-stamp"></div></div>
      <div class="att-row"></div>
      <div class="compose-row">
        <button class="bevel-btn attach-btn" title="Attach a file">${UI.ATTACH} Attach</button>
        <div class="meter bevel-in"><i></i></div>
        <button class="bevel-btn send-btn" disabled>Send</button>
      </div>`;
    container.appendChild(el);

    const mash = el.querySelector('.mash');
    const meter = el.querySelector('.meter i');
    const send = el.querySelector('.send-btn');
    const attRow = el.querySelector('.att-row');
    const bigStamp = el.querySelector('.mash-stamp');

    function drawAtt() {
      attRow.innerHTML = draft.attachments.map(id => {
        const f = Files.byId(id);
        return f ? `<span class="att-chip" data-id="${id}">${Files.ICON[f.kind]}${f.name}<b title="Remove">×</b></span>` : '';
      }).join('');
      attRow.querySelectorAll('.att-chip b').forEach(b => b.addEventListener('click', () => {
        draft.attachments = draft.attachments.filter(x => x !== b.parentElement.dataset.id);
        Sound.click();
        drawAtt();
      }));
      refresh();                                      // an attachment alone can make Send ready
    }

    function refresh() {
      const st = STAMPS.find(s => s.id === draft.intent);
      el.querySelectorAll('.stamp-btn').forEach(b => b.classList.toggle('sel', b.dataset.intent === draft.intent));
      bigStamp.innerHTML = stamps && st ? `<span style="--c:${st.color}">${st.label}</span>` : '';
      mash.innerHTML = draft.words.length ? Comms.bodyHtml([draft.words.slice()]) : '';
      mash.classList.toggle('empty', !draft.words.length);
      mash.classList.toggle('locked', !draft.intent);
      const pct = Math.min(1, draft.count / keys);
      meter.style.width = pct * 100 + '%';
      // A reply with a file attached can go without typing (Josh, Dec 20: "times at which it's perfectly fine to not
      // type a reply and just respond with the attachment").
      const ready = (pct >= 1 || draft.attachments.length > 0) && !!draft.intent;
      send.disabled = !ready;
      send.classList.toggle('ready', ready);
    }

    el.querySelectorAll('.stamp-btn').forEach(b => b.addEventListener('click', () => {
      Sound.unlock(); Sound.stamp();
      draft.intent = b.dataset.intent;
      refresh();
      mash.focus();
    }));

    mash.addEventListener('keydown', e => {
      // Hidden (a Gary tip): Ctrl+Enter sends.
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (!send.disabled) { Game.stat('ctrlEnter'); send.click(); } return; }
      if (enterSends && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); if (!send.disabled) send.click(); else Sound.error(); return; }
      // Ctrl+V: paste the copied picture (a snip) as an attachment.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); e.stopPropagation(); pasteAttach(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'F5', 'F11', 'F12', 'Escape'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (!draft.intent) { Sound.error(); return; }
      Sound.clack();
      Game.stat('keys');
      if (e.key === 'Enter' || e.key === 'Backspace' || e.key === 'Delete') return;   // no undo, no newline
      draft.count++;
      // A new word every 3-6 keys; each key makes the current word a little longer.
      if (!draft.words.length || draft.left <= 0) { draft.words.push(10); draft.left = 2 + Math.floor(Math.random() * 4); }
      else { draft.words[draft.words.length - 1] += 9; draft.left--; }
      refresh();
      mash.scrollTop = mash.scrollHeight;
    });

    el.querySelectorAll('[data-quick]').forEach(b => b.addEventListener('click', () => {
      Sound.unlock();
      Sound.whoosh();
      Game.stat('quickReplies');
      onQuick(b.dataset.quick, quick.find(q => q.id === b.dataset.quick).label);
    }));

    if (ask) el.querySelector('[data-ask]').addEventListener('click', () => { Sound.unlock(); Sound.click(); ask.onClick(); });

    el.querySelector('.attach-btn').addEventListener('click', async () => {
      Sound.unlock(); Sound.click();
      const f = await Files.pick({ title: 'Attach file', verb: 'Attach' });
      if (f && !draft.attachments.includes(f.id)) { draft.attachments.push(f.id); drawAtt(); }
      mash.focus();
    });

    // A copied picture, pasted (Ctrl+V or right-click) or a file dragged onto the reply box: attached.
    const attach = id => { if (Files.byId(id) && !draft.attachments.includes(id)) { draft.attachments.push(id); Sound.pop(); drawAtt(); return true; } return false; };
    function pasteAttach() { const c = Clip.get(); if (!c || !attach(c.fileId)) Sound.error(); else Game.stat('pastes'); }
    Clip.dropzone(el, id => { attach(id); mash.focus(); });
    el._paste = pasteAttach;
    el._attach = attach;

    send.addEventListener('click', () => {
      if (send.disabled) return;
      const payload = { intent: draft.intent, attachments: draft.attachments.slice(), words: draft.words.slice() };
      draft.words = []; draft.left = 0; draft.count = 0; draft.attachments = []; draft.intent = stamps ? null : intent;
      Sound.whoosh();
      Game.stat('intent_' + payload.intent);
      onSend(payload);
    });

    drawAtt();
    refresh();
    setTimeout(() => mash.focus(), 0);
    return el;
  }

  return { mount, STAMPS, QUICK };
})();
