// Standing reactions (Josh, Nov 7): Week 1 is your first impression, and from Week 2 the office treats you by it.
// The band itself lives in Career (Career.standing(): 'low' | 'mid' | 'high'; HR's daily rating shows it).
//   low:  a "Quick sync 😐" call with the Boss every morning, a Performance Improvement Plan to sign (once),
//         cold replies (Work.praise), and Dana hands a task you're sitting on to Lee.
//   back from low: the Boss cancels the sync, and Lee: "...who are you and what did you do with the new hire?"
//   high: a Spot Award in #general (Morgan's 🙂), Victor learns your name (wrong), IT flags you as too fast,
//         "since you're so fast" brings extra asks, Gary tries to recruit you, amazed replies (Work.praise).
// Spam and muting are in Work (spam / muteMe).
const Standing = (() => {
  const h = (hh, mm = 0) => hh * 60 + mm;
  const st = () => Career.state.standing;

  // Today's beats, merged into the day's own (Day: plan().beats.concat(..., Standing.beats(day))).
  function beats(day) {
    const s = st(), out = [];
    if (day < 6) return out;
    if (s.band === 'low') {
      out.push([h(9, 20), 'st_sync', () => {
        Comms.quack('boss', [['quick sync?', '\u{1F610}']]);
        OS.after(2, () => { if (!Game.over) Meeting.call({ title: 'Quick sync \u{1F610}', questions: 2 }); });
      }]);
      if (!s.pip) out.push([h(9, 50), 'st_pip', pipMail]);
    }
    if (s.moved === 'up' && s.prev === 'low') {
      out.push([h(9, 8), 'st_cancel', () => Comms.email({ from: 'boss', subj: 'Canceled: Quick sync \u{1F610}', body: [['canceled', 40], [60, 'keep it up', '\u{1F44D}']] })]);
      out.push([h(9, 35), 'st_who', () => Comms.quack('lee', [['...who are you', 40], ['and what did you do', 'with the new hire?', '\u{1F928}']])]);
    }
    if (s.band === 'high') {
      if (!s.spot || s.spot === day) {
        out.push([h(9, 12), 'st_spot', () => {
          s.spot = day;
          Game.stat('spotAward');
          Comms.quack('hr', [['\u{1F3C6}', 'Spot Award:', 'You', 40], [70, 'outstanding', 'velocity', '\u{1F389}']], { to: '#general' });
          setTimeout(() => { if (!Game.over) Comms.quack('morgan', [['\u{1F642}']], { to: '#general' }); }, 2500);
        }]);
        out.push([h(11, 0), 'st_victor', () => Comms.email({ from: 'victor', subj: 'great work', body: [['great work', 'Doug', '\u{1F44F}'], [70, 'keep it up', 40]] })]);
      }
      if (day >= 7 && (!s.itFlag || s.itFlag === day)) out.push([h(10, 40), 'st_it', () => {
        s.itFlag = day;
        Comms.email({ from: 'it', subj: 'Unusual activity detected', body: [['unusual activity', 'on your account', '\u{1F6A8}'], ['files cleaned:', 'too fast', 40], [70, 'are you', 'a robot?', 40]] });
      }]);
      if (day >= 8 && (!s.gary || s.gary === day)) out.push([h(14, 10), 'st_gary', () => {
        s.gary = day;
        Comms.quack('gary', [['ever thought about', 'engineering?', '\u{1F60E}'], [60, 'no meetings', 40], ['(lie)', 30]]);
      }]);
      out.push([h(13, 30), 'st_sofast', () => {
        const t = Day.volunteer();
        if (t) Comms.quack(t.owner, [["since you're", 'so fast', '⚡'], [60, 'one more', '\u{1F64F}']]);
      }]);
    }
    return out;
  }

  // Low: a task of Dana's you've sat on for 45 minutes goes to Lee instead (once a day). Story tasks stay yours.
  OS.onMinute(m => {
    const s = st();
    if (Game.over || Game.day < 6 || s.band !== 'low' || s.takenDay === Game.day) return;
    const t = Work.tickets.find(x => x.state === 'open' && x.owner === 'dana' && !x.followUp && !x.trial && !x.offBooks && !x.noCredit && m - x.arrived >= 45);
    if (!t) return;
    s.takenDay = Game.day;
    t.state = 'done'; t.takenAway = true;
    Notes.done(t);
    Game.stat('takenAway');
    Game.adjust('synergy', -3, 'reassigned');
    Comms.quack('dana', [['nvm', 40], ["Lee's got it", '\u{1F642}']]);
    OS.after(6, () => { if (!Game.over) Comms.quack('lee', [['Dana gave me', 'your thing', '\u{1F62C}']]); });
    Game.emit('ticket', t);
  });

  // ---------- The Performance Improvement Plan: tick the boxes, sign with the mouse ----------
  function pipMail() {
    const e = Comms.email({ from: 'boss', subj: 'Performance Improvement Plan', body: [['as discussed', 40], [70, 'please review', 'and sign', '✍️'], ['by', 'end of day', 40]] });
    e.pip = true;
  }
  // What the plan asks for: whatever went wrong (Game.stats).
  function goals() {
    const s = Game.stats, g = [];
    if (s.lateMeetings || s.missedCalls) g.push('Attend meetings');
    if (s.chatSpam) g.push('Send each message once');
    if (s.ignoredPings) g.push('Answer messages');
    if (s.overdue) g.push('Finish tasks on time');
    if (g.length < 3) ['Deliver tasks', 'Show up', 'Be at work'].forEach(x => { if (g.length < 3 && !g.includes(x)) g.push(x); });
    return g.slice(0, 4);
  }
  function pipHtml() {
    const s = st();
    return s.pip ? '<div class="pip-done">✍️ Performance Improvement Plan: <b>signed</b></div>'
      : '<button class="bevel-btn pip-open" data-pip>\u{1F4C4} Review and sign the plan</button>';
  }
  function wire(root, rerender) {
    const b = root.querySelector('[data-pip]');
    if (b) b.addEventListener('click', () => { Sound.click(); sign(rerender); });
  }
  function sign(rerender) {
    OS.dialog({
      title: 'Performance Improvement Plan', width: 460, buttons: [],
      build(body, done) {
        body.innerHTML = `<div class="pip">
          <div class="pip-h">Performance Improvement Plan <small>Employee: You • Review: 30 days</small></div>
          ${goals().map((g, i) => `<label class="pip-row"><span class="pip-box" data-i="${i}"></span>${g}</label>`).join('')}
          <div class="pip-fine">${Comms.bodyHtml([[90, 70, 'at will', 60], [80, 'no guarantee', 50, 90], [60, 'termination', 'may', 70]])}</div>
          <div class="pip-sig-l">Sign here:</div><canvas class="pip-sig" width="400" height="80"></canvas>
          <div class="pip-btns"><button class="bevel-btn" data-sign disabled>✍️ Sign</button></div></div>`;
        const boxes = [...body.querySelectorAll('.pip-box')], cv = body.querySelector('canvas'), btn = body.querySelector('[data-sign]');
        let ink = 0, down = false;
        const ready = () => { btn.disabled = !(ink > 30 && boxes.every(x => x.classList.contains('on'))); };
        boxes.forEach(x => x.parentNode.addEventListener('click', ev => { ev.preventDefault(); Sound.click(); x.classList.toggle('on'); x.textContent = x.classList.contains('on') ? '✔' : ''; ready(); }));
        const ctx = cv.getContext('2d');
        ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#1B2A6B';
        const at = ev => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) * cv.width / r.width, (ev.clientY - r.top) * cv.height / r.height]; };
        cv.addEventListener('pointerdown', ev => { down = true; cv.setPointerCapture(ev.pointerId); ctx.beginPath(); ctx.moveTo(...at(ev)); });
        cv.addEventListener('pointermove', ev => { if (!down) return; ctx.lineTo(...at(ev)); ctx.stroke(); ink++; ready(); });
        cv.addEventListener('pointerup', () => { down = false; });
        btn.addEventListener('click', () => {
          done();
          st().pip = Game.day;
          Game.stat('pipSigned');
          Sound.pop();
          OS.after(3, () => { if (!Game.over) Comms.quack('boss', [['\u{1F44D}', 40], ["let's", 'turn this around', 40]]); });
          if (rerender) rerender();
        });
      }
    });
  }

  return { beats, pipHtml, wire, sign };
})();
