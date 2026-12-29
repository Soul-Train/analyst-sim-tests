// Tickets in play, and judging what you send. Every reply carries an intent stamp:
//   send    - deliver what's attached (a saved .dash, or a snip of a chart for "just a screenshot" people)
//   request - "can you send the right file?"  (good when the file they sent is wrong or a picture)
//   flag    - "there's a problem with this"    (good when something really is wrong; snips count as evidence)
//   anyway  - "I'll use it anyway"             (accepted now, blows up later)
const Work = (() => {
  const tickets = Tickets.LIST.map(t => ({ ...t, spec: JSON.parse(JSON.stringify(t.spec)), state: 'pending', arrived: 0, oldSpec: null, attempts: 0 }));
  const get = id => tickets.find(t => t.id === id);
  const person = id => Game.people[id];
  // Real responses take a few game minutes (people are busy). Only one-word quick replies come back fast.
  const later = (fn, ms) => {
    const mins = ms ? 3 + Math.round(ms / 1400) : 3 + Math.floor(Math.random() * 6);
    OS.after(mins, () => { if (!Game.over) fn(); });
  };
  const soon = (fn, ms) => setTimeout(() => { if (!Game.over) fn(); }, ms);
  const fileName = defId => Tickets.FILES[defId].name;
  // The good / bad reaction sound on a reply (toot, wahwah). Email gets none (Josh, Nov 8: every arriving email makes
  // the same new-mail sound); Quack keeps them.
  const react = (channel, s) => { if (channel !== 'email') Sound[s](); };

  function respond(who, channel, body, subj, opts = {}) {
    if (channel === 'quack') return Comms.quack(who, body, { files: opts.attachments || [] });
    // No subject given: answer in your latest email with them, so it threads under what you sent (Josh, Nov 7:
    // replies kept arriving as "RE:" emails with nothing of yours beneath them).
    if (!subj) {
      const last = Comms.emails.find(x => x.from === who && x.thread && x.thread.some(m => m.from === 'you'));
      subj = last ? 'RE: ' + last.subj.replace(/^(RE: )+/, '') : 'RE: (no subject)';
    } else if (!/^RE:/i.test(subj)) subj = 'RE: ' + subj;
    Comms.email({ from: who, subj, body, attachments: opts.attachments || [] });
  }
  // Thanks for good work, never the same twice in a row (Josh, Nov 6: every reply was identical).
  // A shared pool plus a line or two in each person's own voice.
  const PRAISE = {
    chart: [[['\u{1F44D}', 40, 'great', 60]], [['perfect', 50], [60, '\u{1F4AF}']], [['nice', 40], ['thx!', 50]],
      [['exactly', 'what I needed', 40]], [['love it', '\u{1F64C}', 50]], [['wow', 30, 'that was fast', 40]]],
    clean: [[['✨', 'spotless', 40], ['\u{1F44D}', 60]], [['so clean', '\u{1F9FC}', 50]], [['finally', 'readable', 40]],
      [['thx!', 50, 'looks great', 40]], [['wow', 'no red cells', 40]], [['\u{1F44D}', 'perfect', 50], [70]]],
    boss: [[['great synergy', 40], [70, 'circling back', 30]], [['this is', 'the way', '\u{1F44F}']]],
    pat: [[['ur a lifesaver', '\u{1F64F}', 40]], [['lol thx', 30], [60, '\u{1F602}']]],
    dana: [[['fine', 40], ['\u{1F44D}', 50]], [['ok good', 50], [40, 'for now', 30]]],
    lee: [[['thank u', 40], ['appreciate it', 50]], [['\u{1F64F}', 'thx', 60]]],
    morgan: [[['noted', 40]], [['ok', 30], [70, 'good', 30]]],
    sam: [[['\u{1F60D}', '\u{1F60D}', 40]], [['yesss', '\u{1F389}', 40]]],
    victor: [[['IMPACTFUL', 50], ['\u{1F680}', 40]]]
  };
  // Your standing (Career.standing) changes the tone: cold when you're struggling, amazed (and a bit jealous) when you're a star.
  const COLD = [[['ok', 40]], [['fine.', 30]], [['finally', 40]], [['took a while', 40], ['but ok', 30]], [['\u{1F44D}', 30]]];
  const AMAZED = [[['already?!', '\u{1F633}']], [['how', 'did you', 'do that', '\u{1F92F}']], [['wow', 'again??', 40]], [['teach me', '\u{1F64F}', 40]], [['show off', '\u{1F612}', 40]]];
  const lastPraise = {};
  // He's on one of his walkthrough calls with you right now (Josh, Nov 15: you send what he just walked you through and
  // his email says "wow, that was fast"): the call's "got it! 🙌" is his thanks, so no emailed praise on top.
  const onCallWith = who => who === 'boss' && !!Meeting.current && !!Meeting.current.def.scripted && !Meeting.current.ended;
  function praise(who, kind) {
    const band = Career.standing();
    const pool = band === 'low' ? COLD : band === 'high' && Math.random() < 0.5 ? AMAZED : PRAISE[kind].concat(PRAISE[who] || []);
    let i = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && i === lastPraise[who]) i = (i + 1) % pool.length;
    lastPraise[who] = i;
    return pool[i];
  }
  const prefChannel = who => (person(who).prefers === 'quack' ? 'quack' : 'email');

  let relSeq = 0;
  function release(id) {
    const t = get(id);
    if (!t || t.state !== 'pending') return;
    if (t.later && !Game.features.laterTickets && !(t.day && Game.day >= t.day)) return;      // a later day's ticket
    t.state = 'open';
    t.arrived = OS.minutes;
    t.seq = ++relSeq; t.gotDay = Game.day;            // arrival order and day (a new day resets `arrived`; see openAskOf)
    // First time a task needs a feature you haven't used: they send a screenshot of where it is, marked up.
    const how = HowTo.teach(t);
    const body = t.body;   // no "see attached pic" line (Josh, Nov 10: less text; the picture sits in the Attached strip)
    if (t.via === 'quack') Comms.quack(t.owner, body, { files: t.files.concat(how), needsReply: true });
    else {
      // More work on something you already sent: a reply in the original thread, quoting it, your old file attached.
      const orig = t.replyTo && get(t.replyTo);
      if (orig) Comms.email({ from: t.owner, subj: 'RE: ' + orig.subj, reply: true, ticketId: t.id,
        // Each file sits under the message it came with (Josh, Nov 10): the new ask's file under the new ask, what
        // you sent back under your reply, the first request's file under the first request.
        thread: [{ from: t.owner, body, atts: t.files.concat(how) }]
          .concat(orig.sentFile && Files.byId(orig.sentFile) ? [{ from: 'you', body: [[90, 60], [50]], files: [orig.sentFile] }] : [])
          .concat([{ from: orig.owner, body: orig.body, atts: (orig.files || []).slice() }]),
        // The chain keeps its files (Josh, Nov 6): what you sent back, and the original request's own file.
        // The new ask's own file comes first (it's the one to work on), then the chain's older files.
        attachments: [...new Set(t.files.concat(orig.sentFile && Files.byId(orig.sentFile) ? [orig.sentFile] : [], orig.files || [], how))] });
      else Comms.email({ from: t.owner, subj: t.subj, body, thread: t.thread || null, attachments: t.files.concat(how), ticketId: t.id });
    }
    Game.emit('ticket', t);
  }

  function updateSpec(id) {
    const t = get(id);
    if (!t || !t.newSpec || t.oldSpec) return;
    t.oldSpec = t.spec;
    t.spec = JSON.parse(JSON.stringify(t.newSpec));
    if (Notes.has(t.id)) Notes.task(t);
    Game.emit('ticket', t);
  }

  // You read the request and clicked away: if it isn't on your Dogpile board (a Quack ask, a favor, an email someone
  // forgot to add), it goes on a sticky note on your monitor (Josh, Dec 20: only off-board tasks get sticky notes).
  function seen(id) {
    const t = get(id);
    if (t && t.state === 'open' && !Notes.has(t.id) && !BoardApp.onBoard(t)) Notes.task(t);
  }

  function setCorrect(id, defId) {
    const t = get(id);
    if (!t) return;
    t.correct = defId;
    if (t.problem && t.problem.fix === defId) t.problemSolved = true;
    Game.emit('ticket', t);
  }

  // ---------- the checklist (shared with Insight's status chips) ----------
  const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  function styleOk(st, want) {
    if (want.clean) return !st.logo && !st.threeD && !st.gradient && !(st.pop > 0);
    return Object.keys(want).every(k => (k === 'pop' ? (st.pop || 0) >= want.pop : !!st[k] === want[k]));
  }
  function partsFor(t, chart, clean) {
    const s = t.spec, p = {};
    if (s.vibe) return { vibe: true };
    if (s.deck) return null;                                   // decks are judged slide by slide (judgeDeck)
    if (s.table) return { field: chart.group === s.group, clean: !!clean };
    if (s.group != null) p.field = chart.group === s.group;
    if (s.type) p.type = chart.type === s.type;
    if (s.color) p.color = chart.color === s.color;
    p.clean = !!clean;
    p.filters = sameSet((chart.excluded || []).slice().sort(), (s.filters || []).slice().sort());
    if (s.style) p.style = styleOk(chart.style || {}, s.style);
    if (s.highlight) p.highlight = chart.hi != null && !!chart.hiMax;      // the biggest one is lit (Power BS sets hiMax)
    if (s.page) p.page = (chart.pageCount || 1) >= s.page;                 // "next to your other chart": that many on the page (Nov 15)
    return p;
  }

  let saidHi = false;
  const openFor = who => tickets.filter(t => t.state === 'open' && t.owner === who);

  // Called whenever you send anything. `to` = person id, `channel` = 'email' | 'quack'.
  function deliver({ to, channel, attachments = [], intent = 'send', subj }) {
    Game.stat(channel === 'email' ? 'emailsSent' : 'quacksSent');
    if (channel === 'quack' && mutedMe(to)) return;               // they muted you: not delivered (email still works)
    if (to === 'dale' && Day.daleShot(attachments.map(Files.byId).filter(Boolean))) return;      // Day 14: Dale asked for a screenshot
    if (to === 'dale' || (to === 'it' && Game.features.itAccess)) { Access.replied(); return; }
    if (Day.samHelp(to, channel, attachments.length)) return;     // Day 3: explaining the questions to Sam (a favor)
    const files = attachments.map(Files.byId).filter(Boolean);
    // The Boss's Day 2 lessons answer their own file (his call's two-chart page, his afternoon snip; js/day.js
    // 'youSaid'): not a delivery for any task.
    if (files.length && files.every(f => f.lesson || (f.snip && f.snip.lesson))) return;
    const reSubj = subj ? 'RE: ' + subj.replace(/^(RE: )+/, '') : undefined;
    const mine = openFor(to);
    // Emailing the person who actually has the right file (Lee, on Pat's Q3 thread) gets it sent over.
    if (channel === 'email' && askLee(to)) return;
    if (angryReply(to, channel, files, reSubj)) return;
    Day.contacted(to, channel, subj);                              // out-of-office Lee, Pat in your shared file...
    // Starter mail payoffs: IT doesn't read replies; HR loves a hello.
    if (to === 'it') { later(() => respond('it', 'email', [['this mailbox', 'is not monitored', 60]], reSubj)); return; }
    if (to === 'hr' && !saidHi && !mine.length) {
      saidHi = true;
      Game.adjust('synergy', 3, 'said hi!');
      later(() => respond('hr', 'email', [['\u{1F44B}', 'welcome!', 40], [70, '\u{1F389}', 50]], reSubj));
      return;
    }

    if (intent === 'request' || intent === 'flag') return catchProblem(to, channel, reSubj, mine, intent, files);
    if (intent === 'anyway') {
      const t = mine.find(x => x.problem && !x.problemSolved);
      if (t) { t.usedAnyway = true; Game.stat('usedAnyway'); }
      later(() => respond(to, channel, [['\u{1F44D}', 40]], reSubj));
      return;
    }

    // send it
    const cleanJob = f => f.kind === 'xlsx' && !f.export && get(f.ticketId) && get(f.ticketId).spec.cleanOnly;
    const deliverables = files.filter(f => f.kind === 'dash' || f.export || cleanJob(f) || f.kind === 'deck' || (f.kind === 'png' && f.snip && f.snip.source === 'chart'));
    if (!deliverables.length) {
      // A task whose files really are wrong (Day 2's "why don't these match??"): any reply without a chart asks for the
      // right file (Josh, Nov 12: a separate "Ask for the right file" button after Reply was bad gameplay, and a plain
      // reply sent him to a file he never sent). Sending his pictures back counts as evidence.
      if (mine.some(x => x.problem && !x.problemSolved)) return catchProblem(to, channel, reSubj, mine, 'request', files);
      // Day 1's first chart (t1): sent him the sheet instead? He calls a minute later and walks you through Insight
      // (Onboard.insight; Josh, Nov 8). Once only, and no penalty: you didn't know yet.
      const t1 = mine.find(t => t.id === 't1');
      if (t1 && files.some(f => f.kind === 'xlsx') && !Game.stats.insightCallQueued) {
        Game.stat('insightCallQueued');
        soon(() => Comms.quack('boss', [['got', 'a minute?', '\u{1F4DE}']]), 2500);
        OS.after(1, () => { if (!Game.over) Onboard.insight(); });
        return;
      }
      if (mine.some(t => t.spec.table) && files.some(f => f.kind === 'xlsx')) {
        Game.adjust('synergy', -3, 'raw data?');
        later(() => respond(to, channel, [["that's the", 'raw data', 50], ['the table', 60, 'pls', 30]], reSubj));
      } else if (mine.length && !files.length && channel === 'email') {
        // A plain reply to a task (mashed text, no file; Josh, Nov 8: "I'm lost"): they answer with what to do next,
        // step by step in readable keywords. Asking costs nothing.
        Game.stat('askedHow');
        later(() => respond(to, channel, howTo(mine[0]), reSubj));
      } else if (mine.length && files.length) {
        Game.adjust('synergy', -3, 'no chart?');
        later(() => respond(to, channel, [['where', 80, 'chart?']], reSubj));
      }
      return;
    }
    if (Day.specChange(to, channel, deliverables, reSubj)) return;     // Day 4: Lee changes her mind when you send it
    deliverables.forEach(d => judge(d, to, channel, reSubj));
    // Built on the live Warehouse connection: they ask for the .grid anyway.
    if (deliverables.some(f => f.kind === 'dash' && /^(PreQueL|Warehouse)/.test(f.srcName || ''))) WarehouseApp.askForGrid(to);
    // The second time you ship filters (Josh, Nov 8: a tool's first use is never a joke, so not Day 3's plain t5),
    // somebody pastes a screenshot of it into a deck, draws filters on it, and complains.
    if (!Game.stats.angryShot && deliverables.some(f => f.kind === 'dash' && f.chart && (f.chart.excluded || []).length && f.ticketId !== 't5')) {
      Game.stat('angryShot');
      OS.after(14, angryFilters);
    }
  }

  function angryFilters() {
    if (Game.over) return;
    Comms.email({ from: 'victor', subj: "FW: your sprintboard - FILTERS DON'T WORK", reply: true, attachments: ['sflt'],
      thread: [{ from: 'victor', body: [['I added', 'the filters', '\u270D\uFE0F', 40], ['they', "DON'T WORK", '#!', '\u{1F621}'], [70, 'clicked them', '40 times', 50], ['board', 'at 4', '!!!']] },
        { from: 'morgan', body: [['FW:', 'sprintboard', '\u{1F447}', 40], [60, 'pasted it', 'in the deck', 50]] }] });
  }
  // Fixing it the right way: send Victor the actual dashboard. A picture doesn't click either.
  function angryReply(to, channel, files, reSubj) {
    if (to !== 'victor' || !Game.stats.angryShot || Game.stats.angryFixed) return false;
    // Only the FILTERS thread (or Victor with nothing else open) gets the angry answer; his own tasks are judged normally.
    const angryThread = /filters don.t work/i.test(reSubj || '');
    if (!angryThread && tickets.some(x => x.state === 'open' && x.owner === 'victor')) return false;
    if (files.some(f => f.kind === 'dash')) {
      Game.stat('angryFixed');
      Game.adjust('synergy', 5, 'saved the board deck');
      Game.adjust('impact', 3, '');
      later(() => { respond('victor', channel, [['oh', 40], ['it', 'CLICKS', '\u{1F92F}'], [60, 'great work', 40]], reSubj); react(channel, 'toot'); });
    } else if (files.some(f => f.kind === 'png')) {
      later(() => respond('victor', channel, [['this one', "doesn't click", 'either', '\u{1F620}']], reSubj));
    } else {
      Game.adjust('synergy', -1, '');
      later(() => respond('victor', channel, [['just', 'fix them', '\u{1F620}']], reSubj));
    }
    return true;
  }

  // The fixed file lives with whoever made it. They only send it once you email THEM.
  function askLee(to) {
    const t = tickets.find(x => x.state === 'open' && x.problem && !x.problemSolved && x.problem.by === to && x.owner !== to);
    if (!t) return false;
    t.problemSolved = true;
    t.correct = t.problem.fix;
    Game.stat('caught');
    Game.adjust('impact', 3, 'good catch');                  // Impact gains halved (Josh, Nov 8: too easy)
    later(() => {
      Comms.email({ from: to, subj: 'RE: ' + t.subj.replace(/^(RE: |FW: )+/g, ''), attachments: [t.problem.fix],
        body: [['oops', 40], ['use this one', 70], [90, 'v5 had', 'issues', 50], [60, 'sorry!!', 40]] });
    });
    Game.emit('ticket', t);
    return true;
  }

  function catchProblem(to, channel, reSubj, mine, intent, files) {
    const t = mine.find(x => x.problem && !x.problemSolved);
    if (t && t.problem.by && t.problem.by !== to) {
      // Asking the requester? They point you at the person who has the file.
      const by = Game.people[t.problem.by].name;
      later(() => respond(to, channel, [['ask ' + by, 40], [70, 'he has', 'the file', 50]], reSubj));
      return;
    }
    if (t) {
      t.problemSolved = true;
      t.correct = t.problem.fix;
      const evidence = files.some(f => f.kind === 'png');
      Game.stat('caught');
      Game.adjust('impact', intent === 'flag' ? 3 : 2, 'good catch');
      if (evidence) Game.adjust('impact', 1, 'with evidence');
      Game.adjust('synergy', 2, '');
      const by = t.problem.by;
      later(() => {
        respond(by, prefChannel(by), [['oops', 40], ['use this one', 70], [90, 50]], 'RE: ' + t.subj.replace(/^(RE: )+/, ''), { attachments: [t.problem.fix] });
      }, 3500);
      return;
    }
    if (mine.some(x => x.problem && x.problemSolved)) {         // already fixed (someone sent it before you asked)
      later(() => respond(to, channel, [['sent it', 40], [70, 'check', 'your email', 30]], reSubj));
      return;
    }
    if (intent === 'flag' && mine.some(x => x.id === 't5x')) {
      later(() => respond(to, channel, [['just do', 'the list', 40], ['\u{1F643}', 30]], reSubj));
      return;
    }
    Game.stat('pointlessRequests');
    Game.adjust('synergy', -3, intent === 'request' ? "it's attached??" : 'what problem?');
    later(() => respond(to, channel, intent === 'request' ? [["it's", 'attached??', 50]] : [['?', 60, 'looks fine', 40]], reSubj));
  }

  // The wrong file, said the way each person would say it (Josh, Nov 7: "you already have it" made no sense), then
  // the file they actually want. `ask` = their open request this was meant for.
  const WRONG = {
    boss: [['this is', 'the wrong file', '\u{1F610}']], pat: [['lol', 'wrong file', '\u{1F602}']], dana: [['wrong file.', 40]],
    lee: [['um', 'I think', 'wrong file?', '\u{1F605}']], morgan: [['not this one', '\u{1F643}']], sam: [["that's not it", '\u{1F914}']],
    victor: [['WRONG FILE', '#!']], gary: [['bro', 'wrong file', '\u{1F480}']], hr: [['this is not', 'the requested document', 40]],
    dale: [['wrong attachment', '\u{1F644}']]
  };
  const NOT_MINE = {
    boss: [["that's", "someone else's", '\u{1F914}']], pat: [['?? not mine', '\u{1F602}']], victor: [['why do I', 'have this', '#!']], gary: [['not mine', 'but thx', '\u{1F440}']]
  };
  // Did the player ever get this file (an email attachment, a Quack file, or a download)? (Josh, Nov 8: Dana asked
  // for a file "no email has".)
  function received(defId) {
    if (!defId || !Tickets.FILES[defId]) return false;
    if (Files.list.some(f => f.defId === defId)) return true;
    if (Comms.emails.some(e => (e.attachments || []).includes(defId))) return true;
    return Object.values(Comms.convos).some(c => c.msgs.some(m => (m.files || []).concat(m.attachments || []).includes(defId)));
  }
  function wrongFile(to, channel, reSubj, ask) {
    Game.stat('wrongFile');
    Game.adjust('impact', -5, 'wrong file');
    Game.adjust('synergy', -3, 'wrong file');
    const line = WRONG[to] || [['wrong file', 70, 50]];
    // Only a file you were actually sent, and where to find it: which email (its subject) or Quack, and if it came on
    // an earlier day, that too. A file you haven't got yet (a picture instead of the sheet): no name, just "wrong file".
    const want = [ask.correct, ...(ask.files || [])].find(received);
    const where = !want ? [] : ask.via === 'quack' ? ['on', 'Quack'] : ['in my email', '"' + ask.subj.replace(/^(RE: )+/i, '') + '"'];
    const when = want && ask.gotDay && ask.gotDay < Game.day ? [ask.gotDay === Game.day - 1 ? 'from yesterday' : 'from last week'] : [];
    const need = want ? [[90, 'I need', fileName(want)], where.concat(when)] : [];
    later(() => { respond(to, channel, line.concat(need), reSubj); react(channel, 'wahwah'); });
  }
  // Their open request this delivery was most likely for: the one in this email thread; else today's oldest on the
  // channel you used; else today's oldest; else the oldest of all (by arrival order: a new day resets `arrived`).
  function openAskOf(to, reSubj, channel) {
    const mine = tickets.filter(x => x.state === 'open' && x.owner === to).sort((a, b) => (a.seq || 0) - (b.seq || 0) || a.arrived - b.arrived);
    const key = (reSubj || '').replace(/^(RE: )+/i, '').toLowerCase();
    const ch = x => (x.via === 'quack' ? 'quack' : 'email');
    const today = mine.filter(x => (x.gotDay || Game.day) === Game.day);
    return (key && mine.find(x => x.subj.replace(/^(RE: )+/i, '').toLowerCase() === key))
      || today.find(x => !channel || ch(x) === channel) || today[0] || mine[0] || null;
  }

  function judge(d, to, channel, reSubj) {
    // A page with several charts (Power BS's +, Nov 15): judged on the chart that's for this person's open ask (one that
    // wants several charts first), knowing how many charts are on the page.
    if (d.kind === 'dash' && d.slots && d.slots.length > 1) {
      const want = tickets.filter(x => x.state === 'open' && x.owner === to).sort((a, b) => ((b.spec && b.spec.page) || 0) - ((a.spec && a.spec.page) || 0));
      let s = null;
      for (const x of want) { s = d.slots.find(sl => sl.defId === x.correct || sl.ticketId === x.id); if (s) break; }
      s = s || d.slots[d.sel || 0] || d.slots[0];
      d = Object.assign({}, d, { ticketId: s.ticketId, defId: s.defId, clean: s.clean, chart: Object.assign({}, s.chart, { pageCount: d.slots.length }) });
    }
    const isSnip = d.kind === 'png';
    // normalize to { ticketId, defId, chart, clean, export? }
    const shot = isSnip ? d.snip
      : d.export ? { ticketId: d.ticketId, defId: d.defId, chart: { group: d.export.group }, clean: d.export.clean, isExport: true }
      : d.kind === 'deck' ? { ticketId: d.ticketId, defId: d.defId, isDeck: true, file: d }
      : d.kind === 'xlsx' ? { ticketId: d.ticketId, defId: d.defId, isRaw: true, file: d }
      : d;
    const t = get(shot.ticketId);
    // One file, several people who each want their own version of it (Day 12): it goes to the sender's own open ask.
    const own = tickets.find(x => x !== t && x.state === 'open' && x.owner === to && (x.correct === shot.defId || (x.accepts || []).includes(shot.defId)));
    if (own && (!t || t.state === 'done' || t.owner !== to)) return judgeTicket(own, d, shot, isSnip, to, channel, reSubj);
    if (!t || t.state === 'done') {
      // A follow-up ticket reuses the same file: route it there.
      let f = t && t.followUp && get(t.followUp);
      while (f && f.state === 'done' && f.followUp) f = get(f.followUp);      // a chain of follow-ups: the latest one
      if (f && f.state === 'open') return judgeTicket(f, d, shot, isSnip, to, channel, reSubj);
      // They're waiting on something else: this is the wrong file. Theirs and done: they really do have it.
      const ask = openAskOf(to, reSubj, channel);
      if (ask) return wrongFile(to, channel, reSubj, ask);
      if (t && t.owner !== to) { later(() => respond(to, channel, NOT_MINE[to] || [['?', 90, 'not mine', 50]], reSubj)); return; }
      later(() => respond(to, channel, [['already have it', 40], ['\u{1F44D}', 30]], reSubj));
      return;
    }
    judgeTicket(t, d, shot, isSnip, to, channel, reSubj);
  }

  function judgeTicket(t, d, shot, isSnip, to, channel, reSubj) {
    if (t.owner !== to) {
      // Someone else's file. If this person is waiting on their own, it's the wrong file to them.
      const ask = openAskOf(to, reSubj, channel);
      if (ask) return wrongFile(to, channel, reSubj, ask);
      Game.stat('misdelivered');
      Game.adjust('synergy', -4, 'wrong person');
      later(() => respond(to, channel, NOT_MINE[to] || [['?', 90, 'not mine', 50]], reSubj));
      return;
    }
    if (t.spec.cleanOnly) return judgeClean(t, shot, to, channel, reSubj);
    if (t.spec.deck) return judgeDeck(t, shot, to, channel, reSubj);
    if (shot.isDeck) { later(() => respond(to, channel, [['?', 40], ['not a deck', 'pls', 40]], reSubj)); return; }
    if (t.spec.table && !shot.isExport) {
      Game.adjust('synergy', -3, 'table pls');
      later(() => respond(to, channel, [['export it', 'from', '@insight', 50], ['chart ⋯', '▸ as a table', 40]], reSubj));
      return;
    }
    if (!t.spec.table && shot.isExport) {
      Game.adjust('synergy', -2, 'chart?');
      later(() => respond(to, channel, [['where is', 'the chart', 50]], reSubj));
      return;
    }
    if (t.spec.screenshot && !isSnip) {
      Game.adjust('synergy', -3, 'no files!');
      later(() => respond(to, channel, [['just a screenshot', 50], [70, 'no files', 40]], reSubj));
      return;
    }
    const flawedOk = t.usedAnyway && t.files.includes(shot.defId);
    if (shot.defId !== t.correct && !flawedOk) return wrongFile(to, channel, reSubj, t);

    if (t.spec.vibe) return judgeVibe(t, d, to, channel, reSubj);

    const parts = partsFor(t, shot.chart, shot.clean);
    // The highlight's first time (Day 4, Josh, Nov 9): sent with no highlight, or the wrong one? Not judged: the Boss
    // calls a minute later and walks you through it (Onboard.highlight). Once only; after that it's just marked down.
    if (t.spec.highlight && !parts.highlight && to === 'boss' && !Game.stats.hiCallQueued) {
      Game.stat('hiCallQueued');
      soon(() => Comms.quack('boss', [['got', 'a minute?', '\u{1F4DE}']]), 2500);
      OS.after(1, () => { if (!Game.over) Onboard.highlight(t.id); });
      return;
    }
    const vals = Object.values(parts);
    const q = vals.filter(Boolean).length / vals.length;
    const notes = [];
    if (parts.field === false) notes.push('wrong field');
    if (parts.type === false) notes.push('wrong chart');
    if (parts.color === false) notes.push('wrong color');
    if (!parts.clean) notes.push('red cells', 'still in the file');   // Josh, Nov 12: "messy data" didn't say where
    if (!parts.filters) notes.push('filters?');
    if (parts.style === false) notes.push(t.spec.style.clean ? 'too much' : t.spec.style.pop ? 'more pop' : 'style?');
    if (parts.highlight === false) notes.push('which one is best?');
    if (parts.page === false) notes.push('next to', 'the other chart', '\u{1F4CA}\u{1F4CA}');
    // Something wrong (Josh, Nov 12: "Normally, a task should not complete if the color or something is wrong"):
    // from Day 2 the task stays open, its sticky stays up, and they say what to fix. Send the fixed one in the same
    // thread. Day 1 is forgiving: it completes, and they fixed it themselves (below).
    if (q < 1 && Game.day >= 2) {
      Game.stat('chartsSentBack');
      later(() => {
        respond(t.owner, channel, [notes.concat([40]), ['pls fix', '\u{1F64F}']], reSubj);
        react(channel, 'wahwah');
      });
      return;
    }
    Game.stat('chartsDelivered');
    t.sentFile = d.id;                                  // a follow-up comes back with this file attached
    close(t);
    Career.task(t, q);
    Game.adjust('impact', Math.round(-3 + 13 * q), q === 1 ? 'nailed it' : 'close enough');   // perfect = +10 (Josh, Nov 8: was +20, too easy)
    paceAndChannel(t, channel);

    const happy = t.spec.style && t.spec.style.pop && parts.style ? [['\u{1F929}', 'LOVE IT', 40]] : praise(t.owner, 'chart');
    const walked = onCallWith(t.owner);
    // Day 1, not quite right: "wrong color, but I fixed it. thanks anyway" (Josh's words, Nov 12).
    later(() => {
      if (!(walked && q === 1)) respond(t.owner, channel, q === 1 ? happy : [notes.concat(['but I fixed it']), ['thanks anyway', '\u{1F642}']], reSubj);
      react(channel, q >= 0.75 ? 'toot' : 'wahwah');
    });
    if (flawedOk && shot.defId !== t.correct) {
      OS.after(25, () => {
        Comms.email({ from: t.owner, subj: 'numbers are WRONG', body: [['numbers are wrong', 60], [80, 'in the board deck', 70], [50, '!!!', 40]] });
        Game.adjust('impact', -8, 'used it anyway');
        Game.adjust('synergy', -4, '');
        Game.stat('blewUp');
      });
    }
  }

  // Clean-only jobs: send back the cleaned, SAVED spreadsheet. Unsaved fixes don't count.
  // Favors whose owner sends their own thank-you a few minutes later (js/day.js): no stock one first (Josh, Nov 9).
  const OWN_THANKS = { l2: 1, p5: 1 };
  function judgeClean(t, shot, to, channel, reSubj) {
    if (!shot.isRaw) {
      later(() => respond(to, channel, [['just the', 'cleaned file', 'pls', 40]], reSubj));
      return;
    }
    const f = shot.file;
    const twin = (t.accepts || []).includes(f.defId);       // the same sheet from someone else (Gary's, to the Boss)
    if (f.defId !== t.correct && !twin) return wrongFile(to, channel, reSubj, t);
    t.sentFile = f.id;
    const damage = f.savedDamage || 0;                     // real rows you deleted
    const remaining = Files.problems(f.saved, f.savedHeaders) + damage;
    const frac = Math.max(0, 1 - remaining / (f.initialProblems || 1));
    close(t);
    Game.stat('cleanDelivered');
    if (t.noCredit) {                                       // the giant sheet favor: counts toward nothing, not even a thank-you
      if (t.gary) return;                                   // Gary answers with a tip instead (js/tips.js)
      if (frac === 1 && OWN_THANKS[t.id]) return;           // Lee and Pat thank you once, in their own words (js/day.js)
      later(() => respond(to, channel, frac === 1 ? [['\u{1F44D}']] : [['\u{1F44D}', 40], ['still', remaining + ' problems', 'but ok', 40]], reSubj));
      return;
    }
    Career.task(t, frac);
    Game.adjust('impact', Math.round(-3 + 13 * frac), frac === 1 ? 'spotless' : 'still messy');
    paceAndChannel(t, channel);
    const walked = onCallWith(to);
    // A sheet with a moral cell (js/moral.js): what you saved is the choice. The asker answers it instead of the usual
    // praise (`moralReply` on the ticket); everyone else's reaction is in js/day.js.
    // (Forgot to save? The choice you made still counts: answering a lie as the truth would make no sense.)
    const choice = f.moral ? Moral.read(f.unsaved ? f.sheet : f.saved) : twin && t.moralReply ? 'leave' : null;
    if (choice) Game.emit('moral', { ticket: t, choice });
    later(() => {
      if (choice && frac === 1 && t.moralReply) { respond(to, channel, t.moralReply[choice], reSubj); react(channel, 'toot'); return; }
      // A follow-up that's about to land (the Boss's inventory, right after the staff list) carries the thanks itself:
      // one reply from him, not two (Josh, Nov 10). The ta-da still plays.
      if (frac === 1) { if (!(t.followUp && (t.followDelay || 10) <= 10) && !walked) respond(to, channel, praise(to, 'clean'), reSubj); react(channel, 'toot'); }
      else if (damage) { respond(to, channel, [['wait', 40], ['where did', 'the rows go?', '\u{1F633}'], [60, damage + ' missing', 40]], reSubj); react(channel, 'wahwah'); }
      else { respond(to, channel, [['\u{1F44D}', 40], ['still messy', 60], f.unsaved ? ['did you', 'save it?', 40] : [remaining + ' problems', 50]], reSubj); react(channel, 'wahwah'); }
    }, choice ? 1 : undefined);                            // a moral choice is answered quickly: Day 1's comes close to 5:00
  }

  // The Boss's slide deck (Slidewinder): slide 1 = a snip of the cleaned sheet, slide 2 = a snip of the chart,
  // slide 3 = connect the dots. Judged as SAVED. Your straight line is right; the Boss wants MORE LINES anyway.
  function judgeDeck(t, shot, to, channel, reSubj) {
    if (!shot.isDeck) { later(() => respond(to, channel, [['put them', 'in the deck', 'pls', 40], ['\u{1F39E}️', 30]], reSubj)); return; }
    const f = shot.file, s = f.saved || [];
    if (f.defId !== t.correct) { later(() => respond(to, channel, [['wrong deck?', 50]], reSubj)); return; }
    const def = Tickets.FILES[t.correct] || {}, from = def.snipFrom || {};
    const src = (x, kind) => x && x.pic && x.pic.snip && x.pic.snip.source === kind;
    const fromHere = x => !from.defId || x.pic.snip.defId === from.defId;
    // Each slide by what it wants. A locked slide (the Boss made it, Day 3) counts as done.
    const lockedOk = i => !!(def.slides && def.slides[i] && def.slides[i].locked);
    const ok1 = lockedOk(0) || (src(s[0], 'grid') && fromHere(s[0])), ok2 = lockedOk(1) || (src(s[1], 'chart') && fromHere(s[1])), ok3 = !!(s[2] && s[2].line);
    if (!s.some((x, i) => (x.pic && !lockedOk(i)) || x.line)) {
      later(() => respond(to, channel, f.unsaved ? [["it's empty", 40], ['did you', 'save it?', 40]] : t.spec.dotsOnly ? [['slide 3', 'is empty', 40], ['connect', 'the dots', 'pls', 40]] : [["it's", 'empty??', 40]], reSubj));
      return;
    }
    const clean1 = lockedOk(0) || (ok1 && s[0].pic.snip.clean), clean2 = lockedOk(1) || (ok2 && s[1].pic.snip.clean);
    t.sentFile = f.id;
    close(t);
    Game.stat('decksDelivered');
    const q = (ok1 + ok2 + ok3 + clean1 + clean2) / 5;
    // Day 3's first deck (Josh, Nov 8): only the last slide was yours, and a tool's first use is never a joke. A plain thanks.
    if (t.spec.dotsOnly) {
      Career.task(t, q);
      Game.adjust('impact', Math.round(-3 + 13 * q), q === 1 ? 'deck delivered' : 'deck-ish');
      paceAndChannel(t, channel);
      later(() => { respond(to, channel, [['perfect', '\u{1F64F}'], [60, 'thx!', 40]], reSubj); react(channel, 'toot'); });
      return;
    }
    Career.task(t, q);
    Game.adjust('impact', Math.round(-3 + 13 * q), q === 1 ? 'deck delivered' : 'deck-ish');
    paceAndChannel(t, channel);
    const notes = [];
    if (!ok1) notes.push('slide 1?');
    if (!ok2) notes.push('slide 2?');
    if ((ok1 && !clean1) || (ok2 && !clean2)) notes.push('messy data');
    later(() => {
      respond(to, channel, notes.length ? [['\u{1F44D}', 40], notes.concat([40])] : [['slides 1-2', '\u{1F44D}', 40], [60, 'great', 40]], reSubj);
      react(channel, 'toot');
      // ...and then he gets to the summary slide.
      soon(() => {
        respond(to, channel, ok3 ? [['no!!', 40], ['there need to be', 'MORE LINES', '!!']] : [['slide 3', 'is empty', 40], ['it needs', 'LINES', '!!']], reSubj);
        if (channel !== 'email') Sound.speak(person(to).voice, { syllables: 3, mood: -1, vol: 0.12 });
        Game.stat('moreLines');
      }, 2600);
    });
    // The payoff: his version. Every line he could think of. "Much clearer."
    OS.after(14, () => {
      Comms.email({ from: 'boss', subj: 'RE: ' + t.subj.replace(/^(RE: )+/, ''), attachments: [t.correct === 'dk7' ? 'sp7' : 'sp3'], reply: true,
        body: [['fixed it', '\u{1F44D}', 40], [60, 'much clearer', 50], ['presenting', 'at 3', 40], ['no action needed', 30]] });
      Game.stat('spaghetti');
    });
  }

  // "I'll know it when I see it": faces only, then they pick your first version.
  function judgeVibe(t, d, to, channel, reSubj) {
    t.attempts++;
    Game.stat('vibeAttempts');
    if (!t.first) t.first = d.name;
    t.sentFile = d.id;
    const faces = ['\u{1F620}', '\u{1F937}', '\u{1F928}'];
    if (t.attempts < 3) {
      // A face, then what to do (Josh, Nov 12: a lone 😡 gave no direction): try something different.
      const next = t.attempts === 1 ? ['not that', 'try something', 'different'] : ['hmm', 'closer?', 'no', 'try another one'];
      later(() => { respond(to, channel, [[faces[t.attempts - 1]], next], reSubj); if (channel !== 'email') Sound.speak(person(to).voice, { syllables: 2, mood: -1, vol: 0.1 }); });
      return;
    }
    close(t);
    Career.task(t, 1);
    Game.adjust('impact', 4, 'vision achieved');
    paceAndChannel(t, channel);
    later(() => { respond(to, channel, [['\u{1F44D}', 'the first one', 40], [t.first, 60]], reSubj); react(channel, 'toot'); }, 2600);
  }

  function paceAndChannel(t, channel) {
    const mins = OS.minutes - t.arrived;
    Game.adjust('velocity', mins <= 40 ? 18 : mins <= 80 ? 10 : mins <= 140 ? 5 : 2, mins <= 40 ? 'speedy' : '');
    // An off-the-books favor asked in Quack is answered in Quack (that's the point of keeping it quiet).
    const pref = t.offBooks && t.via ? t.via : person(t.owner).prefers;
    const other = channel === 'email' ? 'quack' : 'email';
    // They muted you on Quack: email is the right channel now, and good work gets you unmuted.
    if (mutedMe(t.owner)) {
      delete mutedBy[t.owner];
      Game.adjust('synergy', 4, 'sent!');
      Game.emit('quack', Comms.convo(t.owner));
      later(() => Comms.quack(t.owner, [['ok', 40], ["you're", 'unmuted', '\u{1F642}']]), 4000);
      return;
    }
    if (pref === 'both') {
      Game.adjust('synergy', 4, 'sent!');
      // They check the other channel first (Josh, Nov 12: a bare "where??" with no task open made no sense): "any
      // idea where <the file you just sent> is?", then a few minutes later "found it".
      const sent = t.sentFile && Files.byId(t.sentFile);
      const what = sent ? sent.name : (Tickets.FILES[t.correct] || {}).name || 'the file';
      later(() => respond(t.owner, other, [['any idea where', what, 'is?', '\u{1F50E}']], 'RE: ' + t.subj), 3000);
      OS.after(4, () => { if (!Game.over) respond(t.owner, other, [['nvm', 'found it', '\u{1F44D}']], 'RE: ' + t.subj); });
    } else if (pref === channel) {
      Game.adjust('synergy', 10, 'right channel');
    } else {
      Game.adjust('synergy', -6, pref === 'quack' ? 'Quack them!' : 'email them!');
      later(() => respond(t.owner, channel, [[pref === 'quack' ? 'quack me' : 'email pls', 60, 'next time', 40]]), 4200);
    }
  }

  const APART = 6;                                   // game minutes between two messages from the same person
  function close(t) {
    t.state = 'done';
    t.doneAt = OS.minutes; t.doneDay = Game.day;     // saved: a lost follow-up timer is caught up from these (js/day.js)
    soon(() => Sound.pop(), 700);
    Game.stat('delivered');
    Notes.done(t);
    // Nobody sends two messages in the same minute (Josh, Nov 11: the Boss's "forgot inventory" reply and his chart
    // email landed together on Day 1): if something else from this person arrived in the last few game minutes,
    // the follow-up waits a little longer. (The day's queue holds back the same way: pace() in js/day.js.)
    if (t.followUp) {
      const send = () => {
        const who = (get(t.followUp) || {}).owner;
        if (tickets.some(x => x.id !== t.id && x.owner === who && x.state === 'open' && OS.minutes - x.arrived < APART)) { OS.after(APART, send); return; }
        release(t.followUp); Game.stat('goBack');
      };
      OS.after(t.followDelay || 10, send);
    }
    Game.emit('ticket', t);
  }

  // ---------- saying no to a task (Josh, Nov 12) ----------
  // "No" (Quack's quick reply, or the Inbox's ✋ Say no on a task email) turns the task down: it goes away for good
  // (state 'declined': its sticky peels off, no follow-up, no payoff, never credited later, no overdue pings), and it
  // costs Impact and Synergy (more with the Boss). The Boss's walkthrough tasks (his Day 1 file and chart, the live
  // SharePit sheet, his highlight call) can't be turned down: he just says "excuse me?".
  const NO_DECLINE = ['c1', 't1'];
  const declinable = t => !!t && t.state === 'open' && !NO_DECLINE.includes(t.id) && !t.spec.sharepit && !t.spec.highlight;
  function decline(t, channel, subj) {
    if (!declinable(t)) return false;
    t.state = 'declined';
    Game.stat('declined');
    Notes.drop(t);
    const boss = t.owner === 'boss';
    Game.adjust('impact', boss ? -6 : -4, 'said no');
    Game.adjust('synergy', boss ? -8 : -4, boss ? 'said no to the boss' : 'said no');
    Object.values(Comms.convos).forEach(c => { if (c.pingFor === t.id) { c.needsReply = false; c.pingFor = null; } });
    if (Comms.convos[t.owner]) Comms.convos[t.owner].needsReply = false;
    const body = boss ? [['excuse me?', '\u{1F620}'], ['fine', "I'll find", 'someone else', 40]]
      : [['oh', '\u{1F615}'], ['ok', "I'll ask", 'someone else', 40]];
    const reSubj = 'RE: ' + (subj || t.subj).replace(/^(RE: )+/, '');
    if (channel === 'quack') soon(() => Comms.quack(t.owner, body, { closing: true }), 2500);
    else OS.after(3, () => { if (!Game.over) Comms.email({ from: t.owner, subj: reSubj, body, closing: true }); });
    Game.emit('ticket', t);
    return true;
  }

  // They stop needing it (Day 1: Gary cleans his own file): the task goes away like a declined one, but costs you nothing.
  function withdraw(id) {
    const t = get(id);
    if (!t || t.state !== 'open') return false;
    t.state = 'declined';
    Notes.drop(t);
    const c = Comms.convos[t.owner];
    if (c) { c.needsReply = false; c.pingFor = null; }
    Game.emit('ticket', t);
    return true;
  }

  // ---------- quick replies (Yes / No / On it / What?) ----------
  // Every message in the game has an answer: we work out what you're replying to, then look it up.
  function contextOf(to, subj, convoId) {
    const key = subj ? Comms.threadKey(subj) : '';
    if (convoId === '#general') return 'general';
    if (to === 'it') return 'it';
    if (/mandatory fun/.test(key)) return 'storm';
    if (/^invite/.test(key)) return 'invite';
    if (/training/.test(key)) return 'training';
    if (/urgent need by 5/.test(key)) return 'deadline';
    if (/welcome aboard/.test(key)) return 'welcome';
    if (/filters don.t work/.test(key)) return 'angry';
    if (openFor(to).length) return 'ticket';
    const c = Comms.convos[to];
    if (c && c.needsReply) return 'ping';
    if (tickets.some(t => t.owner === to && t.state === 'done')) return 'done';
    return 'other';
  }
  // What to do next on a task, as readable keywords (the Readability rule: labels stay real). Used when you reply to a
  // task with just text, and by the "What?" quick reply. App names get their icons (UI.appWords).
  function howTo(t) {
    if (!t) return [['?', 40]];
    const s = t.spec, src = (Tickets.FILES[t.correct] || {}).name;
    const data = src ? ['open', src, '#attach'] : ['open', 'the file', '#attach'];
    // "I'll know it when I see it": no spec to give, so the answer is the honest one (Josh, Nov 12).
    if (s.vibe) return t.attempts ? [['make', 'a different one', '\u{1F3B2}'], ['any chart', 'any color', 'any field'], ['Save', 'reply with the .bs', '#attach']]
      : [data, ['in Power BS:', 'any chart', '\u{1F937}'], ['Save', 'reply with the .bs', '#attach']];
    if (s.sharepit) return [['click', 'the link', 'in my email', '\u{1F517}'], ['I type', 'you click', 'the red cells'], ['no file', 'it saves itself', 40]];
    if (s.cleanOnly) return [data, ['in Grid:', 'fix the red', 'delete junk rows'], ['Save', 'reply with it', '#attach']];
    if (s.deck) return [
      typeof SlidesApp !== 'undefined' && SlidesApp.installed ? ['open', 'the deck', '#attach'] : ['open', 'the deck', '#attach', 'no app? call', 'IT Helpdesk ☎️'],
      ...(s.dotsOnly ? [] : [['slide 1:', 'Snip', 'the clean sheet'], ['slide 2:', 'Snip', 'the chart']]), ['slide 3:', 'connect', 'the dots'],
      ['Save', 'reply with the deck', '#attach']];
    const by = s.group != null ? 'by ' + Tickets.fieldName(s).toLowerCase() : null;
    if (s.table) return [data, ['in Power BS:', 'a table', by].filter(Boolean), ['Export', 'reply with it', '#attach']];
    const what = [s.type ? s.type + ' chart' : 'a chart', by, s.color || null].filter(Boolean);
    return [data, ['in Power BS:'].concat(what)].concat(s.highlight ? [['click', 'the biggest one', '\u{1F3C6}']] : [],
      [s.screenshot ? ['Snip it', 'reply with the picture', '#attach'] : ['Save', 'reply with the .bs', '#attach']]);
  }
  const fx = (k, n, why) => () => Game.adjust(k, n, why);
  const R = {
    yes: {
      ticket: [[['great', 40], ['\u{1F44D}']], fx('synergy', 1, '')],
      ping: [[['\u{1F44B}', 'hey!'], ['all good', '\u{1F44D}']], fx('synergy', 3, 'replied')],
      done: [[['\u{1F642}', 'thx again']]],
      welcome: [[['\u{1F44B}', 'welcome!', 40]], fx('synergy', 3, 'said hi!')],
      storm: [[['STOP', 'replying all', 40]]],          // Josh, Nov 7: a single friendly reply never costs Synergy
      invite: [[['see you', 'there', 40]], fx('synergy', 1, '')],
      training: [[['\u{1F44D}', 'due 4:00 PM', 40]]],
      deadline: [[['great', 'by 5:00 then', 40]], fx('synergy', 1, '')],
      general: [[['\u{1F382}', 'yay', 40]]],
      it: [[['this mailbox', 'is not monitored', 60]]],
      angry: [[['great', 'so fix them', '\u{1F620}']]],
      other: [[['\u{1F44D}', 'cool']]]
    },
    no: {
      ticket: [[['\u{1F622}', 'ok...', 40]], fx('synergy', -3, 'no?')],
      ping: [[['oh', 'ok', '\u{1F605}'], ['nvm then', 40]], fx('synergy', -2, '')],
      done: [[['ok', '\u{1F44D}']]],
      welcome: [[['\u{1F633}', 40]], fx('synergy', -2, 'rude')],
      storm: [[['agreed', 'please remove me', 40]]],
      invite: [[['mandatory', 50]], fx('synergy', -3, 'mandatory')],
      training: [[['mandatory', 'means mandatory', 40]], fx('synergy', -3, '')],
      deadline: [[['it was not', 'a question', 40]], fx('synergy', -5, 'not a question')],
      general: [[['\u{1F382}', 'more for me', 40]]],
      it: [[['this mailbox', 'is not monitored', 60]]],
      angry: [[["they DON'T", 'work', '\u{1F621}']], fx('synergy', -3, 'argued with a VP')],
      other: [[['ok', 'np', '\u{1F44D}']]]
    },
    onit: {
      ticket: [[['\u{1F64F}', 'thx', 40]], fx('synergy', 2, 'on it!')],
      ping: [[['\u{1F44D}', 'thx!']], fx('synergy', 2, 'replied')],
      done: [[['already done', '\u{1F642}', 'but thx']]],
      welcome: [[['\u{1F604}', 'love', 'the energy']]],
      storm: [[['STOP', 'replying all', 40]]],
      invite: [[["it's a", 'meeting', 40]]],
      training: [[['\u{1F44D}', 'LearnZone', 40]], fx('synergy', 1, '')],
      deadline: [[['⏰', 'by 5:00', 40]], fx('synergy', 2, '')],
      general: [[['on the cake?', 40]]],
      it: [[['this mailbox', 'is not monitored', 60]]],
      angry: [[['\u{1F64F}', 'pls hurry', 40], [60, 'board is', 'at 4', 40]], fx('synergy', 1, '')],
      other: [[['\u{1F44D}', 'thx!']]]
    },
    what: {
      ticket: null,                                             // they explain it again (below)
      ping: [[['nvm', 'figured it out', '\u{1F605}']]],
      done: [[['nvm', 'all good', '\u{1F44D}']]],
      welcome: [[['welcome', 'to work', 40]]],
      storm: [[['?', 'remove me', 40]]],
      invite: null,                                             // they resend the details (below)
      training: [[['training', 'LearnZone', 'by 4:00 PM']]],
      deadline: [[['new report', 'by 5:00', '!!!']]],
      general: [[['\u{1F382}', 'kitchen', 40]]],
      it: [[['this mailbox', 'is not monitored', 60]]],
      angry: [[['the filters', '\u{1F449}', 'slide 14', 40], [70, 'I drew them', 'myself', 40]]],
      other: [[['nvm', '\u{1F605}']]]
    }
  };
  const BOSSY_NO = { ticket: -6, ping: -4, other: -2, done: -2 };

  // Chat etiquette. People answer a reply once. Their answer closes the exchange ("closing"), so replying
  // again before they've said anything new is nonsense: "?", then "...are you ok?", then silence and a penalty.
  const exchanges = {};
  function theirCount(to, channel, subj, convoId) {
    if (channel === 'quack') {
      const c = Comms.convos[convoId || to];
      return c ? c.msgs.filter(m => m.from !== 'you' && !m.closing).length : 0;
    }
    // Count their messages, not their emails: a reply lands inside the email you answered (Comms.email), so one
    // email can hold several of theirs (Josh, Nov 7: answering their reply once was treated as spam).
    const key = subj ? Comms.threadKey(subj) : '';
    return Comms.emails.filter(e => e.key === key).reduce((n, e) => n + (e.thread
      ? e.thread.filter(m => m.from === to && !m.closing).length
      : (e.from === to && !e.closing ? 1 : 0)), 0);
  }

  // ---------- Spam and muting (Josh, Nov 7) ----------
  // Messaging again before they've said anything new is spam. Only every 3rd one costs Synergy; at MUTE_AT in a day
  // they mute you on Quack until tomorrow, or until you deliver them something good by email.
  // The Boss can't (he's your manager): he goes Do Not Disturb and calls a quick sync; keep going and HR assigns
  // Reply Etiquette. #general: HR mutes you there.
  const MUTE_AT = 6;
  let spamDay = {}, mutedBy = {};                              // who -> { day, n } / who -> the day they muted you
  const mutedMe = who => mutedBy[who] === Game.day;
  function strike(who) {
    const s = spamDay[who] && spamDay[who].day === Game.day ? spamDay[who] : (spamDay[who] = { day: Game.day, n: 0 });
    s.n++;
    Game.stat('chatSpam');
    if (s.n % 3 === 0) Game.adjust('synergy', -3, 'spamming');
    if (s.n === MUTE_AT) muteMe(who);
    if (who === 'boss' && s.n === MUTE_AT + 3) etiquette();
    return s.n;
  }
  function muteMe(who) {
    Game.stat('mutedYou');
    if (who === 'boss') {
      QuackApp.setStatus('boss', 'dnd');
      soon(() => Comms.quack('boss', [["let's", 'sync', '\u{1F610}']]), 2500);
      OS.after(8, () => { if (!Game.over) Meeting.call({ title: 'Quick sync \u{1F610}', questions: 2 }); });
      return;
    }
    mutedBy[who] = Game.day;
    if (who === '#general') soon(() => Comms.quack('hr', [['\u{1F507}', 'You', 'muted by admin', 40]], { to: '#general', closing: true }), 2500);
    Game.emit('quack', Comms.convo(who));
  }
  function etiquette() {
    TrainingApp.assign('etiquette');
    Comms.email({ from: 'hr', subj: 'ACTION REQUIRED: Reply Etiquette', body: [['your manager', 'requested', 60], ['course:', 'Reply Etiquette', '\u{1F4AC}'], [70, 'LearnZone', 'due 4:00 PM', 40]] });
  }
  // Is this message spam? (You already answered and they've said nothing since.) Handles it if so.
  function spam({ to, channel, subj, convoId }) {
    const xKey = channel === 'quack' ? 'q:' + (convoId || to) : 'e:' + to + ':' + (subj ? Comms.threadKey(subj) : '');
    const ex = exchanges[xKey] = exchanges[xKey] || { seen: -1, spam: 0 };
    const now = theirCount(to, channel, subj, convoId);
    if (ex.seen !== now) { ex.seen = now; ex.spam = 0; return false; }
    ex.spam++;
    const n = strike(convoId === '#general' ? '#general' : to);
    if (n === MUTE_AT && to !== 'boss') return true;           // the mute speaks for itself
    const who0 = convoId === '#general' ? 'hr' : to;
    const send = b => (channel === 'quack'
      ? soon(() => Comms.quack(who0, b, { to: convoId === '#general' ? '#general' : null, closing: true }), 2500)
      : OS.after(4 + Math.floor(Math.random() * 6), () => Comms.email({ from: who0, subj: subj ? 'RE: ' + subj.replace(/^(RE: )+/, '') : 'RE:', body: b, closing: true })));
    if (ex.spam <= 2 && n < 3) send([['?', 40]]);
    else if (ex.spam <= 3 && n < MUTE_AT) send([['...are you ok?', 50]]);
    return true;                                                // and after that they just ignore you
  }
  // Quack Send with nothing attached: chatter. Spam if they haven't said anything since your last one.
  function chatter(to, convoId) {
    if (Game.over) return false;
    return spam({ to, channel: 'quack', convoId });
  }

  function quick({ to, channel, reply, subj, convoId }) {
    if (Game.over) return;    Game.stat('quick_' + reply);
    if (channel === 'quack' && mutedMe(convoId || to)) return;   // not delivered
    // A channel that isn't #general (Friday's #printer-issues / #PANIC): the room answers, not a person (js/day.js).
    if (convoId && convoId.startsWith('#') && convoId !== '#general') { Day.chanReply(convoId, reply); return; }
    if (spam({ to, channel, subj, convoId })) return;
    // A judgment moment waiting on this chat: the quick reply is your choice.
    const jKey = convoId || to;
    if (channel === 'quack' && pendingJ[jKey] && JUDGE[pendingJ[jKey]]) {
      const h = JUDGE[pendingJ[jKey]];
      delete pendingJ[jKey];
      if (Comms.convos[to]) Comms.convos[to].needsReply = false;
      Game.stat('judged');
      (h[reply] || h.other)(jKey);
      return;
    }
    // Pat's Thursday "Happy Friday Eve!" in #general: he's thrilled anyone answered.
    if (convoId === '#general' && Day.fridayEveReply()) {
      const back = { yes: [['\u{1F64C}', 'FRIDAY EVE', 40]], no: [['\u{1F622}', 'it IS', 'Friday eve', 40]], onit: [['on', 'Friday eve?', '\u{1F914}']], what: [['Friday', 'EVE', '\u{1F389}', 40], ['the day', 'before Friday', 40]] };
      if (reply !== 'no') Game.adjust('synergy', 2, 'Friday eve!');
      soon(() => Comms.quack('pat', back[reply] || back.yes, { to: '#general', closing: true }), 2500);
      return;
    }
    const ctx = contextOf(to, subj, convoId);
    const who = convoId === '#general' ? 'hr' : to;
    const reSubj = subj ? 'RE: ' + subj.replace(/^(RE: )+/, '') : undefined;
    let body, effect;
    // "No" to a task turns it down (above), unless it's one that can't be.
    if (reply === 'no' && ctx === 'ticket') {
      const key = subj ? Comms.threadKey(subj) : '';
      const mine = openFor(to);
      const t = mine.find(x => key && Comms.threadKey(x.subj) === key) || mine[0];
      if (decline(t, channel, subj)) return;
    }
    if (reply === 'what' && ctx === 'ticket') {
      body = howTo(openFor(to)[0]);
      effect = null;                                            // asking what they meant is fine
    } else if (reply === 'what' && ctx === 'invite') {
      const m = Object.values(Meeting.defs).find(d => subj && subj.includes(d.title));
      body = m ? [[m.title, OS.fmt(m.start)], m.passcode ? ['Passcode:', m.passcode] : [60]] : [['?', 40]];
    } else {
      [body, effect] = R[reply][ctx] || R[reply].other;
    }
    if (reply === 'no' && to === 'boss' && BOSSY_NO[ctx]) { body = [['excuse me?', 50]]; effect = fx('synergy', BOSSY_NO[ctx], 'said no to the boss'); }
    if (ctx === 'welcome' && saidHi && reply !== 'no') effect = null;
    if (ctx === 'welcome' && reply !== 'no') saidHi = true;
    if (ctx === 'storm' && reply !== 'what') {
      setTimeout(() => Comms.email({ from: 'lee', subj: 'RE: Mandatory fun: Friday', body: [['please remove me', 40]], silent: true }), 2400);
    }
    if (Comms.convos[to]) Comms.convos[to].needsReply = false;
    if (effect) effect();
    // Chat: a quick one-word answer comes back fast. Email: it takes a while, and for small talk
    // people often don't bother answering at all.
    if (channel === 'quack') {
      soon(() => Comms.quack(who, body, { to: convoId === '#general' ? '#general' : null, closing: true }), 2500);
      return;
    }
    const important = ['ticket', 'welcome', 'it', 'angry'].includes(ctx) || reply === 'what' || (reply === 'no' && to === 'boss');
    if (!important && Math.random() < 0.5) { Game.stat('ignoredReplies'); return; }
    OS.after(4 + Math.floor(Math.random() * 9), () => {
      if (!Game.over) Comms.email({ from: who, subj: reSubj || 'RE:', body, closing: true });
    });
  }

  // ---------- judgment moments (Week 2 on) ----------
  // A choice with no correct task answer, made with the quick replies in a chat. defineJudgment(id, {yes, no, onit,
  // what, other}) registers the handlers (fn(convoKey)); ask(id, convoKey) arms it on that chat until you answer.
  // The choice feeds the hidden scores (stats 'morality' and 'competence'), never shown. TODO(ROADMAP): the consultant audit reads them.
  const JUDGE = {}, pendingJ = {};
  const defineJudgment = (id, h) => { JUDGE[id] = h; };
  const ask = (id, convoKey) => { pendingJ[convoKey] = id; };
  const unask = convoKey => { delete pendingJ[convoKey]; };
  const asking = (id, convoKey) => pendingJ[convoKey] === id;
  const clearAsks = () => { Object.keys(pendingJ).forEach(k => delete pendingJ[k]); };   // a new day: yesterday's questions expire
  // Dev menu: finish a task as if you'd delivered it perfectly (their happy reply, Impact, every payoff and follow-up).
  function devComplete(id) {
    const t = get(id);
    if (!t || t.state !== 'open') return false;
    const ch = t.via === 'quack' ? 'quack' : 'email';
    t.sentFile = null;
    // What you "sent" goes into the email too, so their answer threads under it.
    const e = ch === 'email' && Comms.emails.find(x => x.ticketId === t.id);
    if (e) { Comms.mine(e, { label: '(sent)' }); e.replied = true; }
    close(t);
    Game.stat(t.spec.cleanOnly ? 'cleanDelivered' : t.spec.deck ? 'decksDelivered' : t.spec.sharepit ? 'liveSheets' : 'chartsDelivered');
    Game.adjust('impact', 10, 'nailed it (dev)');
    later(() => { if (OWN_THANKS[t.id]) return; respond(t.owner, ch, t.spec.cleanOnly ? [['spotless', 40], ['thx', 40]] : [['great', 60]], 'RE: ' + t.subj.replace(/^(RE: )+/, '')); react(ch, 'toot'); }, 1500);
    return true;
  }
  // Close a task without delivering it (e.g. "just round it").
  function forceDone(id) { const t = get(id); if (t && t.state === 'open') { t.sentFile = null; close(t); } }

  const KEEP = ['state', 'arrived', 'spec', 'oldSpec', 'correct', 'problemSolved', 'usedAnyway', 'attempts', 'first', 'quality', 'col', 'due', 'doneAt', 'doneDay', 'nagged', 'connected', 'sentFile', 'seq', 'gotDay'];
  function dump() { return { tickets: tickets.map(t => { const o = { id: t.id }; KEEP.forEach(k => { if (k in t) o[k] = t[k]; }); return o; }), saidHi, exchanges, pendingJ, spamDay, mutedBy }; }
  function load(d) { d.tickets.forEach(o => Object.assign(get(o.id) || {}, o)); relSeq = Math.max(0, ...tickets.map(t => t.seq || 0)); saidHi = d.saidHi; Object.assign(exchanges, d.exchanges || {}); Object.assign(pendingJ, d.pendingJ || {}); spamDay = d.spamDay || {}; mutedBy = d.mutedBy || {}; }
  return { dump, load, tickets, get, release, seen, quick, chatter, mutedMe, askLee, updateSpec, setCorrect, deliver, partsFor, styleOk, defineJudgment, judge: id => JUDGE[id], ask, unask, asking, judging: key => !!pendingJ[key], clearAsks, forceDone, devComplete, decline, declinable, withdraw };
})();
