// Inbox: email. Folders, delete, move, Reply / Reply All / Forward above the message, and Settings
// (Conversation view is OFF by default, so a reply-all storm arrives as a pile of separate emails).
// Attachments must be downloaded. Replies need an intent stamp, then key mashing.
const InboxApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="7" width="28" height="19" fill="#FFF475" stroke="#000" stroke-width="2"/>
    <path d="M2 8l14 11L30 8" fill="none" stroke="#000" stroke-width="2"/></svg>`;

  let selectedId = null;
  let folder = 'Inbox';
  let compose = null;        // { emailId, mode: 'reply'|'all'|'forward', to }
  const drafts = {};
  const inFlight = new Set();
  let readTimer = null;
  let pendingShow = null, pendingAttach = null;
  let viewingTicket = null;    // the request you're reading; when you look away it goes on a sticky note
  let viewingTraining = false;  // an ACTION REQUIRED training email: looking away from it sticks a training note up
  function lookAway() {
    if (viewingTicket) { Work.seen(viewingTicket); viewingTicket = null; }
    if (viewingTraining) { viewingTraining = false; Notes.training(); }
  }

  Settings.define('inbox', 'Inbox', [
    { key: 'conversations', label: 'Conversation view (group replies to the same message)', type: 'check', value: false },
    { key: 'order', label: 'Message order in threads and conversations', type: 'select', options: ['Newest on top', 'Oldest on top'], value: 'Newest on top' },
    { key: 'pane', label: 'Reading pane', type: 'select', options: ['Right', 'Bottom', 'Off'], value: 'Right', note: 'Off: you will not be able to read email.' },
    { key: 'markRead', label: 'Mark as read', type: 'select', options: ['When selected', 'After 5 seconds', 'Never'], value: 'When selected' },
    { key: 'sound', label: 'New mail sound', type: 'select', options: ['Ding', 'Envelope', 'Pneumatic tube', 'Typewriter bell', 'Marimba', 'Kazoo', 'Duck', 'Fax machine', 'None (IT disabled this)'], value: 'Ding' },
    { key: 'junk', label: 'Junk mail filter', type: 'select', options: ['Off', 'Low', 'Aggressive'], value: 'Low', note: 'Aggressive may filter people above you.' },
    { key: 'ooo', label: 'Out of office auto-reply', type: 'check', value: false },
    { key: 'signature', label: 'Signature: "Sent from my desk phone"', type: 'check', value: true },
    { key: 'receipts', label: 'Tell people when I read their email', type: 'check', value: true, locked: 'Managed by IT' },
    { key: 'unsend', label: 'Undo send', type: 'select', options: ['Off'], value: 'Off', locked: 'Not available in this version' },
    { key: 'replyAll', label: 'Warn me before Reply All', type: 'check', value: false, locked: 'Disabled company-wide' }
  ]);

  const oldestFirst = () => Settings.get('inbox', 'order') === 'Oldest on top';

  function avatar(pid, size = 26) {
    if (pid === 'you') return `<span class="avatar you" style="width:${size}px;height:${size}px">You</span>`;
    const p = Comms.person(pid);
    return `<span class="avatar" style="width:${size}px;height:${size}px;background:${p.color}">${p.name[0]}</span>`;
  }

  // Rows in the list: single emails, or conversations (same subject) when Conversation view is on.
  function rows() {
    const inFolder = Comms.emails.filter(e => e.folder === folder);
    if (!Settings.get('inbox', 'conversations')) return inFolder.map(e => ({ id: e.id, items: [e] }));
    const map = new Map();
    inFolder.forEach(e => { if (!map.has(e.key)) map.set(e.key, []); map.get(e.key).push(e); });
    return [...map.values()].map(items => ({ id: items[0].id, items }));
  }

  function build(root) {
    root.innerHTML = `
      <div class="inbox-app">
        <div class="inbox-toolbar bevel-out">
          <button class="bevel-btn" data-cal>\u{1F4C5} Calendar</button>
          ${Game.features.itAccess ? '<button class="bevel-btn" data-hd>\u{1F3A7} IT Helpdesk</button>' : ''}
          <span class="sp"></span>
          ${Settings.gear('inbox')}
        </div>
        <div class="inbox-main" data-main>
          <div class="inbox-folders bevel-in" data-folders></div>
          <div class="inbox-list bevel-in" data-list></div>
          <div class="inbox-read bevel-in" data-read></div>
        </div>
        <div class="inbox-status bevel-out">
          <span>Unread: <b data-unread></b></span>
          <span class="sp"></span>
          <span data-msg></span>
        </div>
      </div>`;
    Settings.wire(root);
    const mainEl = root.querySelector('[data-main]');
    const foldersEl = root.querySelector('[data-folders]');
    const listEl = root.querySelector('[data-list]');
    const readEl = root.querySelector('[data-read]');
    const unreadEl = root.querySelector('[data-unread]');
    const msgEl = root.querySelector('[data-msg]');
    const byId = id => Comms.emails.find(e => e.id === id);
    const ticketOf = e => e && e.ticketId && Work.get(e.ticketId);

    function layout() {
      const pane = Settings.get('inbox', 'pane');
      mainEl.classList.toggle('pane-bottom', pane === 'Bottom');
      mainEl.classList.toggle('pane-off', pane === 'Off');
    }

    function renderFolders() {
      // The Tips folder only exists once Gary has made it for you (js/tips.js).
      // Two sections (Josh, Nov 7): MAIL (where mail lives) and CLEANUP (where it goes to die). Shorter display names.
      const CLEANUP = ['Junk', 'Deleted Items'], SHOW = { 'Read Later (Never)': 'Read Later' };
      const fld = f => {
        const n = Comms.emails.filter(e => e.folder === f && e.unread).length;
        return `<div class="fld${f === folder ? ' sel' : ''}" data-f="${f}" title="${f}">${f === 'Deleted Items' ? '\u{1F5D1}' : f === 'Junk' ? '\u{1F6AB}' : '\u{1F4C1}'} ${SHOW[f] || f}${n ? ` <b>(${n})</b>` : ''}</div>`;
      };
      const all = Comms.FOLDERS.filter(f => f !== 'Tips' || Tips.hasFolder());
      foldersEl.innerHTML = '<div class="fld-sec">MAIL</div>' + all.filter(f => !CLEANUP.includes(f)).map(fld).join('')
        + '<div class="fld-sec">CLEANUP</div>' + all.filter(f => CLEANUP.includes(f)).map(fld).join('');
      foldersEl.querySelectorAll('.fld').forEach(el => el.addEventListener('click', () => {
        Sound.click(); lookAway(); folder = el.dataset.f; selectedId = null; compose = null; renderAll();
      }));
    }

    function renderList() {
      const rs = rows();
      listEl.innerHTML = rs.length ? '' : '<div class="empty-state small">Empty</div>';
      // Date headers (Josh, Nov 7): Today (with its unread count), Yesterday (its weekday), Earlier.
      const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
      const group = e => (e.day === Game.day ? 'Today' : e.day === Game.day - 1 ? 'Yesterday' : 'Earlier');
      let lastGroup = null;
      rs.forEach(r => {
        const e = r.items[0];
        const g = group(e);
        if (g !== lastGroup) {
          lastGroup = g;
          const unreadToday = g === 'Today' ? rs.filter(x => group(x.items[0]) === 'Today' && x.items.some(y => y.unread)).length : 0;
          const side = g === 'Today' ? (unreadToday ? `${unreadToday} unread` : '') : g === 'Yesterday' ? DAYS[(Game.day - 2) % 5] || '' : '';
          listEl.insertAdjacentHTML('beforeend', `<div class="mgroup">${g}<span>${side}</span></div>`);
        }
        const t = ticketOf(e);
        const unread = r.items.some(x => x.unread);
        const row = document.createElement('div');
        row.dataset.id = e.id;
        // Josh, Nov 7: a wider list, the whole subject on its own line, a tag for what it needs from you
        // (TASK: a job; REPLY: they expect an answer; FYI: automated, nothing to do), and the attachment count.
        const kind = kindOf(e), nAtt = r.items.reduce((s, x) => s + x.attachments.length, 0);
        const tag = t && t.state === 'open' ? '<span class="task-tag" title="This is a task">TASK</span>'
          : r.items.some(x => x.ask && !x.replied) ? '<span class="task-tag reply-tag" title="They expect an answer">REPLY</span>'
          : kind === 'auto' ? '<span class="task-tag fyi-tag" title="Automated: nothing to do">FYI</span>' : '';
        row.className = 'mrow k-' + kind + (unread ? ' unread' : '') + (r.items.some(x => x.id === selectedId) ? ' sel' : '');
        row.innerHTML = `<div class="from"><span class="fname">${{ invite: '\u{1F4C5} ', auto: '\u{1F916} ', external: '⚠️ ' }[kind] || ''}${Comms.person(e.from).name}${r.items.length > 1 ? ` <small class="conv">(${r.items.length})</small>` : e.thread ? ` <small>(${e.thread.length})</small>` : ''}</span>
            <span class="rmeta">${t && t.state === 'done' ? '<span class="closed-tag">CLOSED</span>' : e.replied ? '<span class="replied-tag" title="You replied">↩</span>' : ''}${nAtt ? `<span class="clip" title="${nAtt} attachment${nAtt > 1 ? 's' : ''}">${UI.CLIP}${nAtt}</span>` : ''}<span class="time">${e.time}</span></span></div>
          <div class="subj">${tag ? tag + ' ' : ''}${Comms.esc(e.subj)}</div>`;
        // Click to read; drag onto a folder on the left to file it.
        row.addEventListener('pointerdown', ev => {
          if (ev.button !== 0) return;
          const sx = ev.clientX, sy = ev.clientY;
          let ghost = null, target = null;
          try { row.setPointerCapture(ev.pointerId); } catch (err) { /* synthetic */ }
          const folderAt = p => { const el = document.elementFromPoint(p.clientX, p.clientY); return el && el.closest('.fld'); };
          const move = p => {
            if (!ghost && Math.hypot(p.clientX - sx, p.clientY - sy) > 6) {
              ghost = row.cloneNode(true);
              ghost.classList.add('mail-ghost');
              OS.stage.appendChild(ghost);
            }
            if (!ghost) return;
            const sr = OS.stage.getBoundingClientRect();
            ghost.style.left = (p.clientX - sr.left) / OS.scale - 20 + 'px';
            ghost.style.top = (p.clientY - sr.top) / OS.scale - 12 + 'px';
            ghost.style.visibility = 'hidden';                 // so elementFromPoint sees what's underneath
            const f = folderAt(p);
            ghost.style.visibility = '';
            if (target && target !== f) target.classList.remove('drop-hot');
            target = f && f.dataset.f !== folder ? f : null;
            if (target) target.classList.add('drop-hot');
          };
          const up = () => {
            row.removeEventListener('pointermove', move);
            row.removeEventListener('pointerup', up);
            if (!ghost) { select(e.id); return; }
            ghost.remove();
            if (target) {
              target.classList.remove('drop-hot');
              const dest = target.dataset.f;
              r.items.forEach(x => (dest === 'Deleted Items' ? Comms.remove(x) : Comms.move(x, dest)));
              Game.stat('filed');
              Sound.pop();
              if (r.items.some(x => x.id === selectedId)) { lookAway(); selectedId = null; compose = null; }
              msgEl.textContent = `Moved to ${dest}.`;
              renderAll();
            }
          };
          row.addEventListener('pointermove', move);
          row.addEventListener('pointerup', up);
        });
        listEl.appendChild(row);
      });
      unreadEl.textContent = Comms.emailUnread();
    }

    function select(id) {
      Sound.unlock(); Sound.click();
      if (selectedId !== id) { compose = null; lookAway(); }
      selectedId = id;
      const se = byId(id);
      viewingTicket = se && se.ticketId ? se.ticketId : null;
      // A training email (HR's ACTION REQUIRED / OVERDUE / refresher, IT's Security Awareness): the sticky note goes up
      // as soon as you open it (Josh, Nov 6), not when you look away.
      viewingTraining = !!(se && TrainingApp.due().length && (/ACTION REQUIRED|OVERDUE|REMINDER|refresher|training/i.test(se.subj)
        || /Security Awareness/.test(JSON.stringify(se.body || ''))));
      if (viewingTraining) setTimeout(() => Notes.training(), 900);
      clearTimeout(readTimer);
      const mode = Settings.get('inbox', 'markRead');
      const group = currentGroup();
      if (mode === 'When selected') group.forEach(Comms.markRead);
      else if (mode === 'After 5 seconds') readTimer = setTimeout(() => group.forEach(Comms.markRead), 5000);
      renderAll();
    }

    function currentGroup() {
      const e = byId(selectedId);
      if (!e) return [];
      if (!Settings.get('inbox', 'conversations')) return [e];
      return Comms.emails.filter(x => x.folder === e.folder && x.key === e.key);
    }

    // One downloadable attachment tile.
    function attachTile(d) {
      const def = Tickets.FILES[d] || Files.byId(d) || { name: '(file deleted)', kind: 'xlsx' };
      const what = { xlsx: 'Spreadsheet', png: 'Screenshot', dash: 'Sprintboard', list: 'Text file', exe: 'Program', deck: 'Slide deck' }[def.kind || 'xlsx'] || 'File';
      return `<div class="attach bevel-out${inFlight.has(d) ? ' busy' : ''}" data-def="${d}" title="Click to download">
        ${Files.ICON[def.kind || 'xlsx']}<span><b>${def.name}</b><small>${what} • modified ${def.modified || 'today'}</small></span><i class="dl"></i></div>`;
    }
    // In a chain, each file sits right under the message it came with (Josh, Nov 10: bunched at the bottom, you couldn't
    // tell which file the Boss's new ask was about). `atts` on a thread message = its own files; a file no message
    // claims (older saves, Pat's reply-all chain) goes under the newest message.
    function threadHtml(e) {
      const msgs = oldestFirst() ? e.thread.slice().reverse() : e.thread;
      const top = oldestFirst() ? msgs.length - 1 : 0;
      const owned = new Set();
      e.thread.forEach(m => (m.atts || []).concat(m.files || []).forEach(a => owned.add(a)));
      const loose = e.attachments.filter(a => !owned.has(a));
      const shown = new Set();
      return msgs.map((m, i) => {
        const atts = (m.atts || []).concat(m === e.thread[0] ? loose : []).filter(a => !shown.has(a) && shown.add(a));
        return `
        <div class="tmsg${i !== top ? ' quoted' : ''}" style="--lvl:${Math.min(Math.abs(i - top), 6)}">
          <div class="tmeta">${avatar(m.from, 18)} <b>${m.from === 'you' ? 'You' : Comms.person(m.from).name}</b> <span>wrote:</span></div>
          ${Comms.bodyHtml(m.body)}
          ${(m.files || []).map(id => { const f = Files.byId(id); return f ? `<span class="att-chip">${Files.ICON[f.kind]}${f.name}</span>` : ''; }).join('')}
          ${atts.length ? `<div class="attach-row in-msg"><span class="in-msg-lbl">${UI.CLIP} Attached (${atts.length})</span>${atts.map(attachTile).join('')}</div>` : ''}
        </div>`; }).join('<div class="tsep">-----Original Message-----</div>');
    }

    // What kind of email this is, so each looks different (Josh, Nov 6): a calendar invite, an automated message
    // (IT, HR, Facilities, auto-replies, recalls), outside mail (spam: EXTERNAL banner), or a person typing.
    function kindOf(e) {
      if (e.spam || /^(sp_|g4ry$)/.test(e.from)) return 'external';
      if (/^(RE: )*Invite:/.test(e.subj)) return 'invite';
      if (['it', 'fac'].includes(e.from) || /^(Recall|Automatic reply|Ticket #)/.test(e.subj)) return 'auto';
      if (e.from === 'hr' && /^(ACTION REQUIRED|OVERDUE|REMINDER|Training complete|LearnZone|Correction|Application received)/.test(e.subj)) return 'auto';   // HR's system notices (the welcome is a person)
      return 'person';
    }
    // An invite with a passcode leaves the Inbox when you answer it (or delete it): the passcode goes on a sticky
    // note on the monitor so nobody has to dig through Deleted Items (Josh, Nov 7).
    function passNote(e) {
      if (kindOf(e) !== 'invite') return;
      const m = Object.values(Meeting.defs).find(d => e.subj.includes(d.title));
      if (m && m.passcode && m.state !== 'done') Notes.passcode(m);
    }
    function inviteHtml(e) {
      const m = Object.values(Meeting.defs).find(d => e.subj.includes(d.title));
      return `<div class="inv-card"><div class="inv-cal"><b>${m ? OS.fmt(m.start).replace(/ (AM|PM)/, '') : '?'}</b><small>${m ? (m.start < 720 ? 'AM' : 'PM') : ''}</small></div>
        <div class="inv-info"><div class="inv-title">${Comms.esc(m ? m.title : e.subj.replace(/^(RE: )*Invite: /, ''))}</div>
          <div class="inv-when">\u{1F4C5} Today, ${m ? OS.fmt(m.start) + ' to ' + OS.fmt(m.start + m.len) : ''}${m ? ` <small>(${m.len} min)</small>` : ''}</div>
          ${m && m.passcode ? `<div class="inv-pass">\u{1F512} Passcode: <b>${Clip.codeHtml(m.passcode)}</b></div>` : ''}
          <div class="inv-req">Organizer: ${Comms.person(e.from).name} • <b>Required</b></div></div>
        <div class="inv-btns"><button class="bevel-btn" data-inv="yes">✔ Accept</button><button class="bevel-btn" data-inv="maybe">? Tentative</button><button class="bevel-btn" data-inv="no">✖ Decline</button></div></div>`;
    }
    function msgHtml(e) {
      const p = Comms.person(e.from);
      const kind = kindOf(e);
      if (kind === 'invite') return `<div class="msg-block k-invite"><div class="msg-meta">${avatar(e.from, 20)} <b>${p.name}</b> <span class="mtime">${e.time}</span></div>${inviteHtml(e)}</div>`;
      return `<div class="msg-block k-${kind}">
        ${kind === 'auto' ? '<div class="auto-band">\u{1F916} Automated message • Do not reply</div>' : kind === 'external' ? `<div class="ext-band">⚠️ EXTERNAL: this sender (${Comms.esc(p.title || p.name)}) is outside your organization. Be careful with links and attachments.</div>` : ''}
        <div class="msg-meta big">${avatar(e.from, 34)}<span class="mwho"><b>${p.name}</b><span class="ptitle">${p.title || ''}</span></span><span class="mtime">${e.time}</span></div>
        <div class="read-body">${e.thread ? threadHtml(e) : Comms.bodyHtml(e.body)}</div>
        ${e.postings ? Careers.postingsHtml() : ''}
        ${e.pip ? Standing.pipHtml() : ''}
        ${e.ticketId && Work.get(e.ticketId) && Work.get(e.ticketId).spec.sharepit ? SharePitApp.linkHtml(Work.get(e.ticketId)) : ''}
        ${e.attachments.length && !e.thread ? `<div class="attach-box"><div class="attach-head">${UI.CLIP} <b>Attachments (${e.attachments.length})</b><span>click to download</span></div><div class="attach-row">${e.attachments.map(attachTile).join('')}</div></div>` : ''}
      </div>`;
    }

    function renderRead() {
      const e = byId(selectedId);
      if (!e) {
        readEl.innerHTML = `<div class="empty-state">${Comms.emails.some(x => x.folder === folder) ? 'Pick an email.' : 'Nothing here.'}</div>`;
        return;
      }
      const group = currentGroup();
      const t = ticketOf(e);
      const toName = compose ? Comms.person(compose.to).name : '';
      readEl.innerHTML = `
        <div class="msg-toolbar">
          <button class="bevel-btn" data-act="reply">↩ Reply</button>
          <button class="bevel-btn" data-act="all">↩↩ Reply All</button>
          <button class="bevel-btn" data-act="forward">↪ Forward</button>
          ${t && t.state === 'open' && Work.declinable(t) ? '<button class="bevel-btn" data-act="decline" title="Turn this task down (it goes away; it costs you)">✋ Say no</button>' : ''}
          <button class="bevel-btn" data-act="delete">\u{1F5D1} Delete</button>
          <button class="bevel-btn" data-act="move">\u{1F4C1} Move</button>
          ${e.folder === 'Junk' ? '<button class="bevel-btn" data-act="notspam">✅ Not spam</button>' : '<button class="bevel-btn" data-act="spam">🚩 Report spam</button>'}
        </div>
        <div class="read-head">
          <div class="subj">${Comms.esc(e.subj)}${group.length > 1 ? ` <small>(${group.length} messages)</small>` : ''}</div>
          <div class="meta">${e.thread && !e.reply ? 'To: <b>Everyone</b>' : 'To: <b>You</b>'}</div>
          ${t && t.state === 'open' && t.due ? `<div class="due-chip${OS.minutes > t.due ? ' late' : ''}">${OS.minutes > t.due ? 'Overdue' : 'Due'} ${OS.fmt(t.due)}</div>` : ''}
        </div>
        <div class="read-scroll">
          ${(oldestFirst() ? group.slice().reverse() : group).map(msgHtml).join('<hr class="conv-sep">')}
        </div>
        <div data-compose></div>`;

      readEl.querySelectorAll('[data-def]').forEach(el => el.addEventListener('click', () => download(el)));
      // An app named in an email opens it, the same as its desktop icon (Josh, Dec 25). No icon yet = not yours to open yet.
      readEl.querySelectorAll('.read-body [data-openapp]').forEach(el => {
        const id = el.dataset.openapp;
        if (!document.querySelector(`.icon[data-icon="${id}"]`)) return;
        el.classList.add('app-link');
        el.addEventListener('click', () => { if (String(getSelection())) return; Sound.unlock(); Sound.click(); OS.open(id); });
      });
      SharePitApp.wire(readEl, renderRead);              // a shared link (Day 3's live sheet): opens SharePit, nothing downloads
      // Invite buttons: every meeting is required.
      // Any answer takes the invite out of the Inbox, like a real mail client (Josh, Nov 6).
      readEl.querySelectorAll('[data-inv]').forEach(b => b.addEventListener('click', async () => {
        Sound.click();
        const v = b.dataset.inv;
        if (v === 'no') { Game.stat('declineAttempts'); Sound.error(); await OS.dialog({ title: 'Calendar', html: '<div class="dlg-msg">✖ This meeting cannot be declined.<br><small>The organizer has marked it Required. You are going.</small></div>' }); }
        else OS.toast(v === 'yes' ? '<div>✔ <b>Accepted.</b><br><small>(It was required anyway.)</small></div>' : '<div>? <b>Tentative</b> has been changed to <b>Accepted</b> by your manager.</div>', { timeout: 3500 });
        passNote(e);
        if (e.folder !== 'Deleted Items' && byId(e.id)) act('delete', e);
      }));
      readEl.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act(b.dataset.act, e)));
      if (e.postings || group.some(x => x.postings)) Careers.wire(readEl, renderRead);   // the job postings' Apply buttons
      if (e.pip || group.some(x => x.pip)) Standing.wire(readEl, renderRead);          // the Performance Improvement Plan (js/standing.js)
      if (compose && compose.emailId === e.id) {
        drafts[e.id] = drafts[e.id] || {};
        Compose.mount(readEl.querySelector('[data-compose]'), {
          keys: 24, draft: drafts[e.id], enterSends: true,
          label: compose.mode === 'forward' ? `Forward to ${toName}` : compose.mode === 'all' ? 'Reply All (everyone)'
            : compose.mode === 'ask' ? `Ask ${toName} for the right file` : `Reply to ${toName}`,
          intent: compose.mode === 'ask' ? 'request' : 'send',
          // (Was "Ask for the right file", above the mash box. Josh, Nov 12: gone; a plain reply asks now, js/work.js.)
          ask: false && t && t.state === 'open' && t.problem && !t.problemSolved && compose.mode !== 'forward'
            ? (compose.mode === 'ask'
              ? { label: '↩ Never mind, just reply', on: true, onClick: () => { compose = { emailId: e.id, mode: 'reply', to: e.from }; renderRead(); } }
              : { label: '\u{1F4C2} Ask for the right file', onClick: () => act('ask', e) })
            : null,
          onSend: payload => send(e, payload),
          onQuick: null                                   // quick replies are a chat thing; email needs real (mashed) replies
        });
      }
    }

    async function act(a, e) {
      Sound.unlock(); Sound.click();
      if (a === 'reply' || a === 'all') { compose = { emailId: e.id, mode: a, to: e.from }; renderRead(); return; }
      if (a === 'ask') { compose = { emailId: e.id, mode: 'ask', to: e.from }; renderRead(); return; }
      if (a === 'decline') {
        const t = ticketOf(e);
        const ok = await OS.dialog({ title: 'Say no', width: 380, html: `Turn down "${Comms.esc(t.subj)}"?<br><br><small>The task goes away for good. ${Comms.esc(Comms.person(t.owner).name)} won't be happy, and you get no credit for it later.</small>`, buttons: [{ label: '✋ Say no', value: true }, { label: 'Cancel', value: false }] });
        if (!ok || t.state !== 'open') return;
        Comms.mine(e, { label: '✋ no' }); e.replied = true;
        Work.decline(t, 'email', e.subj);
        renderAll(); return;
      }
      if (a === 'spam') { Sound.click(); Security.report(e); renderAll(); return; }
      if (a === 'notspam') { Security.notSpam(e); renderAll(); return; }
      if (a === 'forward') {
        const to = await pickPerson('Forward to');
        if (to) { compose = { emailId: e.id, mode: 'forward', to }; renderRead(); }
        return;
      }
      if (a === 'delete') {
        if (e.folder !== 'Deleted Items') passNote(e);
        if (e.folder === 'Deleted Items') {
          const openTask = currentGroup().some(x => x.ticketId && Work.get(x.ticketId) && Work.get(x.ticketId).state === 'open');
          if (openTask) {
            Sound.error();
            await OS.dialog({ title: 'Inbox', html: '<div class="dlg-msg">\u{1F6AB} <b>Retention policy:</b> emails linked to open work cannot be permanently deleted.</div>' });
            return;
          }
          const ok = await OS.dialog({ title: 'Inbox', html: '<div class="dlg-msg">Permanently delete this message?</div>', buttons: [{ label: 'Yes', value: true, cls: 'primary' }, { label: 'No', value: false }] });
          if (!ok) return;
        }
        // Remember where we were so the next email gets selected, like a real mail client.
        const before = rows().map(r => r.id);
        const idx = before.indexOf(rows().find(r => r.items.some(x => x.id === selectedId)).id);
        // Conversation view deletes the whole conversation, except an unread email with open work in it (Josh, Nov 8:
        // a new task on an old chain went to Deleted Items with the chain, unseen).
        const unseenTask = x => x.id !== selectedId && x.unread && x.ticketId && Work.get(x.ticketId) && Work.get(x.ticketId).state === 'open';
        currentGroup().filter(x => !unseenTask(x)).forEach(Comms.remove);
        Sound.thunk();
        lookAway();
        compose = null;
        const after = rows();
        const next = after[Math.min(idx, after.length - 1)];
        selectedId = null;
        renderAll();
        if (next) select(next.id);
        return;
      }
      if (a === 'move') {
        const f = await pickFolder();
        if (f) { currentGroup().forEach(x => Comms.move(x, f)); Game.stat('filed'); selectedId = null; compose = null; msgEl.textContent = `Moved to ${f}.`; renderAll(); }
        return;
      }
      if (a === 'unread') { currentGroup().forEach(Comms.markUnread); selectedId = null; renderAll(); }
    }

    function pickPerson(title) {
      let chosen = null;
      const ids = Object.keys(Game.people).filter(id => !['it', 'fac'].includes(id));
      return OS.dialog({
        title, width: 320, buttons: [{ label: 'OK', value: 'ok', cls: 'primary' }, { label: 'Cancel', value: null }],
        build(body) {
          body.innerHTML = `<div class="pick-list bevel-in">${ids.map(id => `<div class="pick-row" data-p="${id}">${avatar(id, 20)} ${Comms.person(id).name} <i class="pick-mod">${Comms.person(id).title}</i></div>`).join('')}</div>`;
          body.querySelectorAll('.pick-row').forEach(r => r.addEventListener('click', () => {
            body.querySelectorAll('.pick-row').forEach(x => x.classList.remove('sel')); r.classList.add('sel'); chosen = r.dataset.p; Sound.click();
          }));
        }
      }).then(v => (v === 'ok' ? chosen : null));
    }
    function pickFolder() {
      let chosen = null;
      return OS.dialog({
        title: 'Move to folder', width: 300, buttons: [{ label: 'Move', value: 'ok', cls: 'primary' }, { label: 'Cancel', value: null }],
        build(body) {
          body.innerHTML = `<div class="pick-list bevel-in">${Comms.FOLDERS.filter(f => f !== folder && (f !== 'Tips' || Tips.hasFolder())).map(f => `<div class="pick-row" data-f="${f}">\u{1F4C1} ${f}</div>`).join('')}</div>`;
          body.querySelectorAll('.pick-row').forEach(r => r.addEventListener('click', () => {
            body.querySelectorAll('.pick-row').forEach(x => x.classList.remove('sel')); r.classList.add('sel'); chosen = r.dataset.f; Sound.click();
          }));
        }
      }).then(v => (v === 'ok' ? chosen : null));
    }

    function download(el) {
      const def = el.dataset.def;
      if (inFlight.has(def)) return;
      Sound.unlock(); Sound.click();
      inFlight.add(def);
      el.classList.add('busy');
      setTimeout(() => {
        inFlight.delete(def);
        const live = readEl.querySelector(`[data-def="${def}"]`);
        if (live) { live.classList.remove('busy'); live.classList.add('done'); }
        const f = Files.download(def);
        Sound.pop();
        OS.toast(`${Files.ICON[f.kind]}<div><b>Downloaded</b><br>${f.name}</div>`, {
          buttons: [{ label: 'Open', fn: () => Files.openFile(f) }, { label: 'Show in Files', fn: () => OS.open('files') }]
        });
      }, 700);
    }

    // A one-click quick reply (Yes / No / On it / What?).
    function quickReply(e, id, label) {
      const c = compose;
      compose = null;
      if (c.mode !== 'forward') Comms.mine(e, { label });
      e.replied = true;
      msgEl.textContent = `Replied "${label}" to ${c.mode === 'all' ? 'everyone' : Comms.person(e.from).name}.`;
      Work.quick({ to: e.from, channel: 'email', reply: id, subj: e.subj });
      renderAll();
      const sc = readEl.querySelector('.read-scroll');
      if (sc) sc.insertAdjacentHTML('afterbegin', `<div class="sent-flash">${label}</div>`);
    }

    function send(e, payload) {
      const c = compose;
      compose = null;
      if (!e.replied && !e.ticketId && c.mode !== 'forward') { Game.adjust('synergy', 2, 'replied'); Game.stat('emailReplies'); }
      if (c.mode !== 'forward') Comms.mine(e, { attachments: payload.attachments || [], words: payload.words });
      e.replied = true;
      if (c.mode === 'all') {
        Game.stat('replyAlls');
        if (e.key === Comms.threadKey('Mandatory fun: Friday')) {      // feeding the storm
          Game.adjust('synergy', -3, 'reply-all?!');
          ['pat', 'lee'].forEach((w, i) => setTimeout(() => Comms.email({ from: w, subj: 'RE: Mandatory fun: Friday', body: [['STOP', 'replying all', 40]] }), 2500 + i * 900));
        }
      }
      msgEl.textContent = `Sent to ${c.mode === 'all' ? 'everyone' : Comms.person(c.to).name}.`;
      Work.deliver({ to: c.to, channel: 'email', attachments: payload.attachments, intent: payload.intent, subj: e.subj });
      // Reply All reaches everyone on a thread, including whoever has the right file.
      if (c.mode === 'all' && e.thread) [...new Set(e.thread.map(m => m.from))].filter(p => p !== c.to).forEach(p => Work.askLee(p));
      renderAll();
      const sc = readEl.querySelector('.read-scroll');
      if (sc) sc.insertAdjacentHTML('afterbegin', '<div class="sent-flash">Sent!</div>');
    }

    function renderAll() { layout(); renderFolders(); renderList(); renderRead(); }

    root.querySelector('[data-cal]').addEventListener('click', () => { Sound.click(); OS.open('calendar'); });
    const hd = root.querySelector('[data-hd]'); if (hd) hd.addEventListener('click', () => { Sound.click(); OS.open('helpdesk'); });

    // A new message in the email you're reading shows up in it right away (Josh, Nov 11: you heard it arrive, but the
    // open email didn't change). Your reply draft is kept (drafts[]); you're looking at it, so it counts as read.
    Game.on('mail', m => {
      if (m && selectedId && currentGroup().some(x => x.id === m.id)) {
        if (Settings.get('inbox', 'markRead') === 'When selected') Comms.markRead(m);
        renderFolders(); renderList(); renderRead();
        return;
      }
      renderFolders(); renderList(); msgEl.textContent = 'New mail!';
    }, root);
    Game.on('mailRead', () => { renderFolders(); renderList(); }, root);
    Game.on('mailMoved', () => { renderFolders(); renderList(); }, root);
    Game.on('settings', s => { if (s.app === 'inbox') renderAll(); }, root);
    Game.on('ticket', t => {
      renderList();
      const e = byId(selectedId);
      if (e && e.ticketId === t.id && !(compose && compose.emailId === e.id)) renderRead();
    }, root);

    renderAll();
    // The task board can ask us to open a ticket's email.
    const showPending = () => {
      if (!pendingShow) return;
      const e = Comms.emails.find(x => x.ticketId === pendingShow && x.folder !== 'Deleted Items') || Comms.emails.find(x => x.ticketId === pendingShow);
      pendingShow = null;
      if (e) { folder = e.folder; select(e.id); }
      // Grid's "Send back": the reply opens with the file already in it.
      const id = pendingAttach;
      pendingAttach = null;
      if (e && id) {
        const d = drafts[e.id] = drafts[e.id] || {};
        d.attachments = [...new Set((d.attachments || []).concat(id))];
        compose = { emailId: e.id, mode: 'reply', to: e.from };
        renderRead();
      }
    };
    Game.on('inboxShow', showPending, root);
    showPending();
  }

  return {
    id: 'inbox', title: 'Inbox', windowTitle: 'Inbox', iconSvg: ICON,
    showTicket(id) { pendingShow = id; OS.open('inbox'); Game.emit('inboxShow'); },
    replyWith(ticketId, fileId) { pendingAttach = fileId; this.showTicket(ticketId); },     // a reply to that task, file attached (Grid's Send back)
    get selectedEmail() { return Comms.emails.find(x => x.id === selectedId) || null; },   // (dev menu: complete this task)
    onBlur: lookAway, onMinimize: lookAway, onClose: lookAway,
    width: 960, height: 630, x: 150, y: 16, build
  };
})();
