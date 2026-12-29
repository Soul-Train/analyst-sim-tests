// End of day -> "One week later" -> the Weekly Impact Report (excessive business language) -> pay stub.
const Payday = (() => {
  // `s(n, 'word')` -> "1 word" / "3 words"
  const s = (n, w, pl = w + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? w : pl}`;
  const LINES = [
    ['cellsCleaned',   n => `Spearheaded an enterprise-wide data integrity transformation across ${s(n, 'mission-critical data point')}`],
    ['columnsCleaned', n => `Drove end-to-end remediation of ${s(n, 'strategic data vertical')}`],
    ['downloads',      n => `Onboarded ${s(n, 'inbound stakeholder deliverable')} into the local knowledge ecosystem`],
    ['saves',          n => `Operationalized ${s(n, 'version-controlled persistence event')}`],
    ['unsavedLost',    n => `Embraced ${s(n, 'opportunity', 'opportunities')} to start fresh`],
    ['connects',       n => `Established ${s(n, 'secure, scalable, cloud-adjacent data pipeline')}`],
    ['lyingBars',      () => `Demonstrated resilience in the face of non-linear progress`],
    ['restarts',       () => `Embraced a mandatory platform modernization event`],
    ['postpones',      n => `Strategically deferred ${s(n, 'platform update')}`],
    ['expired',        () => `Rotated credentials in line with updated produce policy`],
    ['coeditUndone',   n => `Co-created ${s(n, 'cell')} in a real-time collaborative environment`],
    ['notResponding',  () => `Practiced patience with a mission-critical platform`],
    ['fakePromo',      () => `Was briefly promoted (in error)`],
    ['dozed',          n => `Completed ${s(n, 'restorative micro-break')} during strategic alignment`],
    ['deprecated',     n => `Sunsetted ${s(n, 'legacy insight artifact')}`],
    ['blamed',         () => `Was featured in a cross-functional lessons-learned communication`],
    ['defended',       n => `Received peer advocacy from ${s(n, 'colleague')} (favors: redeemed)`],
    ['angryFixed',     () => `Educated a senior stakeholder on interactive filtering paradigms`],
    ['confidentialRead', () => `Exercised discretion with a confidential communication (recalled)`],
    ['fieldsDropped',  n => `Executed ${s(n, 'drag-and-drop paradigm shift')}`],
    ['pies',           n => `Explored ${s(n, 'circular visualization framework')}`],
    ['dashSaves',      n => `Architected ${s(n, 'executive-ready insight artifact')}`],
    ['delivered',      n => `Delivered ${s(n, 'actionable visual insight suite')}, unlocking cross-functional alignment`],
    ['chartsDelivered', n => `Formulated ${s(n, 'insight')} into executive-ready KPIs`],
    ['cleanDelivered', n => `Socialized ${s(n, 'remediated dataset')} with key stakeholders`],
    ['perfect',        n => `Exceeded stakeholder expectations ${s(n, 'time')} (pending verification)`],
    ['wrongFile',      n => `Pioneered ${s(n, 'agile feedback loop')} with key partners`],
    ['misdelivered',   n => `Expanded the distribution footprint of ${s(n, 'deliverable')}`],
    ['meetings',       n => `Showed up to ${s(n, 'high-impact synergy touchpoint')}`],
    ['lateMeetings',   n => `Leveraged fashionably strategic arrival at ${s(n, 'meeting')}`],
    ['callouts',       n => `Contributed ${s(n, 'value-add verbal affirmation')} ("Great point!")`],
    ['mutedReplies',   n => `Championed ${s(n, 'silent, asynchronous contribution')}`],
    ['missedCallouts', n => `Practiced ${s(n, 'strategic pause')} for maximum gravitas`],
    ['leaveAttempts',  n => `Explored ${s(n, 'work-life boundary initiative')}`],
    ['declineAttempts', n => `Proactively assessed ${s(n, 'calendar optimization opportunity', 'calendar optimization opportunities')}`],
    ['crunches',       () => `Maintained composure through ambient snack-based disruption`],
    ['quacksReceived', n => `Absorbed ${s(n, 'high-priority interruption')} with grace`],
    ['quackReplies',   n => `Sustained real-time omnichannel presence across ${s(n, 'engagement')}`],
    ['emailReplies',   n => `Proactively engaged ${s(n, 'culture-building stakeholder')}`],
    ['huddles',        n => `Fostered ${s(n, 'spontaneous, unplanned call')}`],
    ['callsTaken',     n => `Took ${s(n, 'call')} that could have been an email`],
    ['missedCalls',    n => `Protected focus time from ${s(n, 'call')}`],
    ['storms',         () => `Navigated a company-wide reply-all communications event`],
    ['volunteered',    n => `Proactively volunteered for ${s(n, 'action item')}`],
    ['quickReplies',   n => `Delivered ${s(n, 'concise, high-signal response')}`],
    ['keys',           n => `Authored ${s(n, 'keystroke')} of thought leadership`],
    ['itTickets',      n => `Partnered with IT on ${s(n, 'access enablement initiative')}`],
    ['holdCalls',      n => `Invested ${s(n, 'extended engagement')} with the Helpdesk hold line`],
    ['passwordsMade',  n => `Architected ${s(n, 'compliant credential')} (contents classified)`],
    ['audited',        () => `Volunteered for a security audit`],
    ['trainingDone',   () => `Achieved full compliance in Being At Work 101`],
    ['trainingTimeouts', n => `Rewatched ${s(n, 'mandatory video')} in the name of security`],
    ['quizWrong',      n => `Explored ${s(n, 'alternative')} to reporting it to HR`],
    ['caught',         n => `Caught ${s(n, 'upstream data quality issue')} before they reached leadership`],
    ['pointlessRequests', n => `Sought clarity ${s(n, 'time')} where none was needed`],
    ['blewUp',         n => `Took ${s(n, 'calculated risk')}`],
    ['exports',        n => `Transformed ${s(n, 'interactive sprintboard')} into a table`],
    ['pops',           n => `Made it pop ${s(n, 'time')}`],
    ['snips',          n => `Captured ${s(n, 'high-fidelity visual artifact')}`],
    ['picturesAsData', n => `Attempted to analyze ${s(n, 'picture')}`],
    ['vibeAttempts',   n => `Iterated ${s(n, 'time')} toward a shared vision`],
    ['goBack',         () => `Returned to the original, as requested`],
    ['filterClicks',   n => `Applied and un-applied ${s(n, 'filter')}`],
    ['deleted',        n => `Decluttered ${s(n, 'email')}`],
    ['filed',          n => `Curated ${s(n, 'email')} into a scalable folder taxonomy`],
    ['replyAlls',      n => `Kept everyone in the loop ${s(n, 'time')}`],
    ['settingsOpened', n => `Optimized personal tooling across ${s(n, 'settings session')}`],
    ['lockedSettings', n => `Respected ${s(n, 'IT-managed boundary', 'IT-managed boundaries')}`],
    ['wrongCanned',    n => `Offered ${s(n, 'unexpected perspective')} in meetings`],
    ['wrongPasscodes', n => `Stress-tested meeting security ${s(n, 'time')}`],
    ['bossHi',         n => `Received ${s(n, '"hi"', '"hi"s')} from the Boss (agenda: TBD)`]
  ];

  // An emoji for each line of the report (what you actually did, roughly).
  const EMO = {
    cellsCleaned: '\u{1F9F9}', columnsCleaned: '\u{1F9FC}', downloads: '\u{1F4E5}', saves: '\u{1F4BE}', unsavedLost: '\u{1F4A8}', connects: '\u{1F50C}',
    lyingBars: '\u23F3', restarts: '\u{1F504}', postpones: '\u23F0', confidentialRead: '\u{1F92B}', fieldsDropped: '\u{1F5B1}\uFE0F', pies: '\u{1F967}',
    dashSaves: '\u{1F4CA}', delivered: '\u{1F4E8}', chartsDelivered: '\u{1F4C8}', cleanDelivered: '\u2728', perfect: '\u{1F3AF}', wrongFile: '\u{1F4C1}',
    misdelivered: '\u{1F4EE}', meetings: '\u{1F4C5}', lateMeetings: '\u{1F3C3}', callouts: '\u{1F4A1}', mutedReplies: '\u{1F507}', missedCallouts: '\u{1F636}',
    leaveAttempts: '\u{1F6AA}', declineAttempts: '\u{1F645}', crunches: '\u{1F35F}', quacksReceived: '\u{1F986}', quackReplies: '\u{1F4AC}', emailReplies: '\u{1F4E7}',
    huddles: '\u{1F4DE}', callsTaken: '\u{1F4DE}', missedCalls: '\u{1F4F5}', storms: '\u{1F32A}\uFE0F', volunteered: '\u{1F64B}', quickReplies: '\u26A1',
    keys: '\u2328\uFE0F', itTickets: '\u{1F3AB}', holdCalls: '\u{1F3B5}', passwordsMade: '\u{1F511}', audited: '\u{1F575}\uFE0F', trainingDone: '\u{1F393}',
    trainingTimeouts: '\u{1F4FA}', quizWrong: '\u2753', caught: '\u{1F50D}', pointlessRequests: '\u{1F937}', blewUp: '\u{1F4A5}', exports: '\u{1F4C4}',
    pops: '\u{1F386}', snips: '\u2702\uFE0F', picturesAsData: '\u{1F5BC}\uFE0F', vibeAttempts: '\u{1F52E}', goBack: '\u21A9\uFE0F', filterClicks: '\u{1F39B}\uFE0F',
    deleted: '\u{1F5D1}\uFE0F', filed: '\u{1F5C2}\uFE0F', replyAlls: '\u{1F4E2}', settingsOpened: '\u2699\uFE0F', lockedSettings: '\u{1F512}', wrongCanned: '\u{1F928}',
    wrongPasscodes: '\u{1F510}', dozed: '\u{1F634}', deprecated: '\u{1FAA6}', blamed: '\u{1F3AF}', angryFixed: '\u{1F58D}\uFE0F', expired: '\u{1F34E}',
    coeditUndone: '\u{1F465}', notResponding: '\u{1F9CA}', fakePromo: '\u{1F389}', bossHi: '\u{1F44B}'
  };

  const STUB = [
    ['Gross pay', 612.4], ['Federal tax', -48.99], ['State tax', -18.37], ['Benefits', -94.0],
    ['Pizza Party Contribution', -12.0]
  ];
  // Performance bonuses (Josh, Nov 6): every Friday's Weekly Assessment pays out on your meters, and most of the money
  // comes from here, not the base. Synergy is an adjustment around 50: below it, it costs you.
  const RATES = { impact: 14, velocity: 10, synergy: 6 };
  const bonuses = () => {
    const m = k => Math.round(Game.meters[k]);
    // The offer letter's silly factors show here too (Josh, Nov 6). They never change the money.
    return [
      [`Impact Bonus (Impact ${m('impact')} × $${RATES.impact.toFixed(2)} × Alignment Factor 1.00)`, m('impact') * RATES.impact],
      [`Velocity Bonus (Velocity ${m('velocity')} × $${RATES.velocity.toFixed(2)})`, m('velocity') * RATES.velocity],
      ['Time Spent Breathing (pending review)', -0],
      [`Synergy Adjustment (Synergy ${m('synergy')} vs. 50 × $${RATES.synergy.toFixed(2)}, adjusted for tone of voice)`, (m('synergy') - 50) * RATES.synergy]
    ];
  };
  const money = v => (v < 0 || Object.is(v, -0) ? '-' : '') + '$' + Math.abs(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  const dateOf = d => `${WEEKDAYS[(d - 1) % 5]} the ${ord(8 + d + 2 * Math.floor((d - 1) / 5))}`;   // Day 1 = Monday the 9th

  // weekly: Friday's Weekly Impact Report + pay stub. Otherwise the end-of-day card (Mon-Thu).
  // next: 'nextDay' (clock out into tomorrow) or 'demoEnd' (past the last built day).
  function run({ weekly = false, next = 'nextDay' } = {}) {
    if (Game.over) return;
    Game.over = true;
    OS.stopClock();
    const el = document.createElement('div');
    el.id = 'payday';
    OS.stage.appendChild(el);

    const card = (html, ms) => new Promise(r => {
      el.innerHTML = `<div class="pd-card">${html}</div>`;
      setTimeout(r, ms);
    });

    (async () => {
      Sound.chime();
      await card('<div class="pd-big">5:00 PM</div><div class="pd-sub">That\'s the day.</div>', 2600);
      if (weekly) await card('<div class="pd-big italic">Payday.</div>', 2000);
      report();
    })();

    function report() {
      const st = weekly ? Game.stats : Game.today();   // TODO(STORYBOARD 1): weekly = this week's stats once week 2 exists
      const lines = LINES.filter(([k]) => st[k] > 0).map(([k, f]) => [EMO[k] || '\u2714\uFE0F', f(st[k])]);
      lines.unshift(['\u{1F3E2}', weekly ? `Attended ${Game.day % 5 || 5} full days of work` : 'Attended 1 (one) full day of work']);
      lines.splice(1, 0, ['\u{1FAA3}', "Achieved high-level alignment on the buckets we're trying to do"]);
      if (lines.length < 3) lines.push(['\u{1F6E1}\uFE0F', 'Maintained an exceptionally low-risk profile']);
      // Tasks per hour vs. a typical junior (Josh, Nov 6). The best analysts do several times the work.
      const done = st.delivered || 0, hours = weekly ? 8 * (Game.day % 5 || 5) : 8;
      lines.splice(2, 0, ['\u23F1\uFE0F', `Throughput: ${(done / hours).toFixed(1)} tasks/hour (typical ${Game.title || 'Junior Analyst I'}: 0.5)`, 'tph']);
      // Judgment moments land on the report. Things you lost are struck out, with who got them.
      if (st.creditLost) lines.push(['\u{1F4CA}', `<s>Delivered a client-ready sprintboard to leadership</s><span class="pd-why">(credited to Morgan)</span>`, 'struck']);
      if (st.creditClaimed) lines.push(['\u{1F3F7}\uFE0F', 'Ensured accurate attribution of a client deliverable']);
      if (st.rounded) lines.push(['\u{1F4B2}', 'Resolved a $3 variance with executive-level rounding']);
      if (st.leaked) lines.push(['\u{1F4E3}', 'Kept the team in the loop on a recalled communication']);
      if (st.discreet) lines.push(['\u{1F910}', 'Maintained discretion regarding headcount planning']);
      el.innerHTML = `
        <div class="pd-report">
          <div class="pd-head">
            <div class="pd-logo">⭐</div>
            <div><div class="pd-title">${weekly ? 'Weekly Impact Report' : 'End-of-Day Status Report'}</div><div class="pd-who">Employee: You &nbsp;•&nbsp; ${weekly ? 'Week of the ' + ord(9 + 7 * (Math.ceil(Game.day / 5) - 1)) : dateOf(Game.day)}</div></div>
          </div>
          <div class="pd-lines" data-lines></div>
          <div class="pd-meters" data-meters></div>
          <div class="pd-career" data-career></div>
          ${weekly ? '<div class="pd-strengths" data-strengths></div>' : ''}
          ${weekly && Game.day === 10 ? '<div class="pd-offer" data-offer></div>' : ''}
          <div class="pd-rating" data-rating></div>
          <div class="pd-actions" data-actions></div>
        </div>`;
      const box = el.querySelector('[data-lines]');
      let i = 0;
      const next = () => {
        if (i >= lines.length) return meters();
        const d = document.createElement('div');
        const [emo, text, cls] = lines[i++];
        d.className = 'pd-line' + (cls ? ' ' + cls : '');
        d.innerHTML = `<span class="pd-check">${emo}</span><span>${text}</span>`;
        box.appendChild(d);
        box.scrollTop = box.scrollHeight;                  // long days scroll (the newest line stays in view)
        Sound.click();
        setTimeout(next, 420);   // two columns, all on one screen
      };
      setTimeout(next, 500);
    }

    function meters() {
      const m = el.querySelector('[data-meters]');
      m.innerHTML = ['impact', 'velocity', 'synergy'].map(k => `
        <div class="meter-card big" data-k="${k}"><div class="m-top"><span class="m-title">${k[0].toUpperCase() + k.slice(1)}</span>
        <span class="m-val">${Math.round(Game.meters[k])}</span></div><div class="m-track"><div class="m-fill" style="width:0"></div><div class="m-shine"></div></div></div>`).join('');
      setTimeout(() => m.querySelectorAll('.meter-card').forEach(c => { c.querySelector('.m-fill').style.width = Game.meters[c.dataset.k] + '%'; }), 50);
      Sound.meterUp();
      // The end-of-day promotion check: the career bar fills, each tick crossed stamps a new title.
      const promo = Career.check();
      setTimeout(async () => {
        await Career.show(el.querySelector('[data-career]'), promo);
        const sb = el.querySelector('[data-strengths]');
        if (sb) { Career.strengths(sb); Sound.meterUp(); await new Promise(r => setTimeout(r, 1200)); }
        const ob = el.querySelector('[data-offer]');           // Day 10: the Week 2 application's answer (js/careers.js)
        if (ob) { Careers.offer(ob); await new Promise(r => setTimeout(r, 1400)); }
        await rating(el.querySelector('[data-rating]'));
        const a = el.querySelector('[data-actions]');
        a.innerHTML = weekly ? '<button class="bevel-btn pd-btn">\u{1F4B5} Collect paycheck</button>'
          : '<button class="bevel-btn pd-btn">\u{1F552} Clock out</button>';
        a.querySelector('button').addEventListener('click', weekly ? stub : () => { Sound.click(); proceed(); });
      }, 1600);
    }

    // The rating is a form field in the HR system, not a rubber stamp. It scrolls through the hopeful options,
    // lands on your standing (Career.standing: Needs Improvement / Meets / Exceeds Expectations), and locks.
    function rating(box) {
      const band = Career.standing();
      const OPTS = band === 'high' ? ['Far Exceeds Expectations', 'Strong Performer', 'Exceeds Expectations']
        : band === 'low' ? ['Far Exceeds Expectations', 'Exceeds Expectations', 'Strong Performer', 'Meets Expectations', 'Needs Improvement']
        : ['Far Exceeds Expectations', 'Exceeds Expectations', 'Strong Performer', 'Meets Expectations'];
      box.classList.toggle('low', band === 'low');
      box.innerHTML = `<span class="rt-label">Overall rating:</span>
        <span class="rt-select"><span class="rt-val">(calculating...)</span><span class="rt-arrow">▾</span></span>
        <span class="rt-lock"></span>`;
      const val = box.querySelector('.rt-val');
      return new Promise(res => {
        let i = 0;
        const step = () => {
          val.textContent = OPTS[i];
          Sound.click();
          if (i === OPTS.length - 1) {
            box.querySelector('.rt-select').classList.add('locked');
            box.querySelector('.rt-lock').innerHTML = '\u{1F512} <small>set by HR</small>';
            Sound.pop();
            setTimeout(res, 400);
            return;
          }
          i++;
          setTimeout(step, 420 + i * 120);
        };
        setTimeout(step, 300);
      });
    }

    function stub() {
      Sound.cash();
      // A raise of a few cents per hour... effective next pay period.
      const raise = Career.state.raise;
      const rows = STUB.concat(bonuses(), raise ? [[`Merit Increase (+$${raise.toFixed(2)}/hr, effective next period)`, 0]] : []);
      const net = rows.reduce((s, [, v]) => s + v, 0);
      el.innerHTML = `
        <div class="pd-stub">
          <div class="pd-stub-head"><b>EARNINGS STATEMENT</b><span>Pay period: Week of the ${ord(9 + 7 * (Math.ceil(Game.day / 5) - 1))}</span></div>
          <table>${rows.map(([k, v]) => `<tr class="${v === 0 ? 'zero' : ''}${k.startsWith('Pizza') ? ' pizza' : ''}${/Bonus|Adjustment/.test(k) ? (v < 0 ? ' minus' : ' bonus') : ''}"><td>${k.replace(/ \((.+)\)$/, ' <small>($1)</small>')}</td><td>${money(v)}</td></tr>`).join('')}
            <tr class="net"><td>NET PAY</td><td>${money(net)}</td></tr></table>
          <div class="pd-fine">Bonuses per your Weekly Assessment (offer letter, Section 2). Your Impact, Velocity and Synergy will be assessed again next Friday.${raise ? ' *"Effective immediately" takes effect next pay period.' : ''}</div>
          <button class="bevel-btn pd-btn" data-again>\u{1F552} Clock out</button>
        </div>`;
      el.querySelector('[data-again]').addEventListener('click', () => { Sound.click(); proceed(); });
    }

    function proceed() {
      if (next === 'nextDay') { Save.nextDay(); return; }
      el.innerHTML = `<div class="demo-end"><div class="pd-big">See you tomorrow.</div>
        <div class="pd-sub">That's as far as the game goes for now (${WEEKDAYS[Game.day % 5]} is still being built). Thanks for working here.</div>
        <button class="bevel-btn pd-btn" onclick="location.reload()">\u21BB Back to the start</button></div>`;
    }
  }

  return { run, GROSS: STUB[0][1], RATES };              // GROSS: the offer letter quotes the same weekly pay
})();
