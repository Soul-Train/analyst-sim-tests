// The offer letter (Josh, Nov 6): right after "you're hired", the screen goes black and HR's offer letter slides up.
// One page you scroll, in one consistent pattern (Josh: "blurry text with funny highlights, and a long section at
// the end of tick boxes, before the signature"):
//   - the top: key facts, the three desktop meters (Impact, Synergy, Velocity) with squiggle expectations;
//   - numbered sections of blurry, unreadable legalese, each with a few readable phrases highlighted in yellow,
//     getting more ridiculous the further down you read (corporate words -> the job's real costs -> the rituals);
//   - Acknowledgements: a long list of boxes to tick ("Click here to check all :)" at the top), then the signature.
// The salary is never shown ("Your salary is confidential."); the letter talks about bonuses instead.
const Offer = (() => {
  // Sections: [heading, [blur paragraphs]]. A paragraph is a list of sentences. "lead|phrase" = a blurred lead-in
  // that the highlighted phrase finishes ("The obligations in this section shall continue" + "in perpetuity"), so
  // the two read as one sentence. A plain sentence ("We know.") is highlighted whole. A leading "^" puts that
  // highlight first in the paragraph (no blur before it); a trailing "#" makes it the paragraph's last words;
  // "highlight>rest" highlights the start of a sentence and blurs the rest.
  const SECTIONS = [
    ['1. Compensation', [['Your salary is confidential.', 'Signing bonus: $0.00, paid in two installments.',
      'Any adjustment to compensation shall be made|pending stakeholder buy-in']]],
    ['2. Performance bonuses', 'BONUS', [['All bonuses shall be awarded|in support of perpendicularistic alignment', 'Bonuses are uncapped, except where capped.']]],
    ['3. Benefits', [['Benefits are delivered|through cross-functional collaboration', 'Dental', 'covers the teeth on the left side', 'one incisor of your choice.',
      'Coverage begins after ninety days,|subject to your emotional availability']]],
    ['4. Hours', [['The Employee shall be available at all times,|including weekends', 'All meetings shall be attended on camera,|with mandatory eye contact',
      'Failure to demonstrate Synergy|may result in mandatory team building#']]],
    ['5. Restrictive covenants', [['The obligations in this section shall continue|in perpetuity', 'The Employee shall complete all assigned work,|including unlimited scope creep'],
      ['^As revealed by your background check,>the Employee shall keep no secrets from the Company.', 'This review included|your search history', 'We know.']]],
    ['6. Disputes', [['^Disputes will be heard on the fifth Thursday of February.', 'The Company makes|no guarantees regarding the accuracy of client-provided data'],
      ['The Employee releases the Company from all claims,|including any mental damages arising from legacy infrastructure',
        'The Company shall|disavow any resulting existential dread', 'The Company is|not legally responsible']]],
    ['7. Executive rituals', [['The Employee shall attend all Executive Rituals|as required by the sentient database',
      'Attendance shall be confirmed by|quarterly blood sacrifice', 'Never ask.']]]
  ];
  const TICKS = [
    // Corporate words with a twist, office life, data life, salary and meters, then the dark end (Josh, Nov 6).
    'I understand my position is temporary, but my responsibilities are permanent.',
    'I will leverage my core competencies, once they are identified.',
    'I will produce value-added deliverables, and then add value to them.',
    'I will circle back, and then circle back on the back circling.',
    'I will get stakeholder buy-in before I buy into anything.',
    'I understand that "immediately" means yesterday.',
    'I understand that every deadline is a stretch goal.',
    'I accept that the source of truth is open to interpretation and always understood.',
    'I agree to accept the potential of unclear project indecision.',
    'I will not discuss my salary with anyone including myself.',
    'I agree that Synergy is a number.',
    'I understand my emotional availability is a deliverable.',
    'I believe in the row, the column, and the holy database.',
    'I understand that the Company is not responsible for the emotional consequences of data reconciliation.'
  ];

  // The legalese itself: real sentences, blurred past reading. Seeded so the letter is the same every time.
  const LEX = {
    a: ['Notwithstanding the foregoing', 'Pursuant to Section 4(b)(ii)', 'Except as otherwise provided herein', 'Without limiting the generality of the foregoing',
      'For the avoidance of doubt', 'Subject to the terms of Exhibit C', 'In consideration of the mutual covenants herein', 'As the parties acknowledge'],
    b: ['the Employee', 'the Company', 'the Employee, hereinafter "the Resource",', 'the undersigned', 'any successor or assign of the Company', 'the parties hereto'],
    c: ['shall irrevocably waive', 'shall indemnify the Company against', 'hereby assigns to the Company', 'shall not, directly or indirectly, disclose',
      'agrees to forfeit', 'shall be deemed to have accepted', 'shall promptly return', 'shall remain bound by'],
    d: ['any and all claims arising hereunder', 'all rights, title and interest throughout the universe', 'the Confidential Information',
      'such compensation as may be determined', 'the provisions of the Employee Handbook, as amended from time to time', 'any work product, whether or not reduced to writing',
      'the obligations set forth in Schedule 2', 'all remedies available at law or in equity'],
    e: ['to the fullest extent permitted by law.', 'in the sole discretion of the Company.', 'whether during or after the term hereof.', 'without further notice.',
      'as the Company may reasonably require.', 'in any jurisdiction, known or unknown.', 'effective retroactively.', 'and this clause shall survive termination.']
  };
  // One blurry paragraph: filler legalese, then each sentence (its lead-in blurred, its phrase highlighted).
  function legalese(sentences, seed) {
    let s = seed * 9301 + 49297;
    const pick = arr => { s = (s * 9301 + 49297) % 233280; return arr[Math.floor(s / 233280 * arr.length)]; };
    const filler = () => `${pick(LEX.a)}, ${pick(LEX.b)} ${pick(LEX.c)} ${pick(LEX.d)} ${pick(LEX.e)}`;
    const hi = w => `<span class="of-hi">${w}</span>`;
    const first = sentences.length && sentences[0][0] === '^', last = sentences.length && /#$/.test(sentences[sentences.length - 1]);
    return (first ? [] : [filler()]).concat(sentences.map((w, i) => {
      w = w.replace(/^\^/, '').replace(/#$/, '');
      const [lead, phrase] = w.includes('|') ? w.split('|') : [null, w];
      if (lead) return `${lead} ${hi(phrase + '.')}`;
      const [h, tail] = w.split('>');       // "highlight>blurred rest of the sentence"
      return (first && i === 0 ? hi(h) : `${filler()} ${hi(h)}`) + (tail ? ' ' + tail : '');
    }), last ? [] : [filler()]).join(' ');
  }

  // Josh's one-off editor (tests/offer-editor.html, Nov 6): the same letter, every word editable in place. Edits are
  // kept in this browser as you type; "Save as file" downloads the edited letter so the changes can be built in.
  // Bump the number whenever Josh's edits have been built in, so the editor starts from the new letter.
  const EDIT_KEY = 'analystsim.offerEdit.5';
  function editor(el) {
    const paper = el.querySelector('[data-paper]');
    try { const saved = localStorage.getItem(EDIT_KEY); if (saved) paper.innerHTML = saved; } catch (e) { /* storage off */ }
    paper.contentEditable = 'true';
    paper.spellcheck = false;
    el.classList.add('editing', 'show');
    // Typing near an edge makes the browser scroll the game screen itself; keep it pinned.
    const pin = () => { if (OS.stage.scrollTop || OS.stage.scrollLeft) { OS.stage.scrollTop = 0; OS.stage.scrollLeft = 0; } };
    OS.stage.addEventListener('scroll', pin);
    el.querySelector('[data-skip]').remove();
    el.insertAdjacentHTML('beforeend', `<div class="of-editbar">
      <b>Editing the offer letter</b><span>Click anywhere in it and type.</span>
      <label><input type="checkbox" data-unblur> Unblur to edit</label>
      <button class="bevel-btn" data-save>Save as file</button><button class="bevel-btn" data-reset>Reset</button>
      <span class="of-status" data-status></span></div>`);
    const status = el.querySelector('[data-status]');
    let t = 0;
    paper.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        try { localStorage.setItem(EDIT_KEY, paper.innerHTML); status.textContent = 'Saved in this browser'; } catch (e) { status.textContent = 'Could not save'; }
      }, 400);
    });
    el.querySelector('[data-unblur]').addEventListener('change', e => el.classList.toggle('unblur', e.target.checked));
    el.querySelector('[data-save]').addEventListener('click', () => {
      const html = `<!DOCTYPE html>\n<meta charset="utf-8">\n<title>Offer letter (edited)</title>\n<!-- Josh's edits to the offer letter. Send this file back to build them in. -->\n${paper.innerHTML}\n`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      a.download = 'offer-letter-EDITED.html';
      document.body.appendChild(a); a.click(); a.remove();
      status.textContent = 'Downloaded offer-letter-EDITED.html';
    });
    el.querySelector('[data-reset]').addEventListener('click', () => {
      try { localStorage.removeItem(EDIT_KEY); } catch (e) { /* storage off */ }
      location.reload();
    });
  }

  function run({ edit = false } = {}) {
    return new Promise(done => {
      const rates = (typeof Payday !== 'undefined' && Payday.RATES) || { impact: 14, velocity: 10, synergy: 6 };
      const usd = v => '$' + v.toFixed(2);
      // The three words you'll see on your desktop every day, each with its expectations (in blurry legalese).
      const facts = (rows, cls = '') => `<div class="of-facts ${cls}">${rows.map(([x, y]) => `<div><span>${x}</span><b>${y}</b></div>`).join('')}</div>`;
      const BONUS = `<div class="of-p">At the end of each week you will undergo a Weekly Assessment. Most of your pay comes from bonuses:</div>` +
        // The same silly factors show on Friday's pay stub (Payday.FACTORS).
        facts([['Impact Bonus', `${usd(rates.impact)} per point × Alignment Factor (1.00)`], ['Velocity Bonus', `${usd(rates.velocity)} per point, minus time spent breathing`],
          ['Synergy Adjustment', `${usd(rates.synergy)} per point above 50, adjusted for tone of voice`]]);
      let seed = 0;
      const sections = SECTIONS.map(([h, ...parts]) => `<div class="of-h">${h}</div>` + parts.map(p =>
        p === 'BONUS' ? BONUS : p.map(ph => `<div class="of-blur">${legalese(ph, ++seed)}</div>`).join('')).join('')).join('');
      const el = document.createElement('div');
      el.id = 'offer';
      el.innerHTML = `
        <div class="of-paper" data-paper>
          <div class="of-head"><div class="of-logo">SYNERGEX</div><div class="of-tag">Leveraging Tomorrow, Today™</div>
            <div class="of-note">CONFIDENTIAL</div></div>
          <div class="of-title">Offer of Employment</div>
          <div class="of-p">Dear <span class="of-tpl">[CANDIDATE_FIRST_NAME]</span>,</div>
          <div class="of-p">After an extensive and highly selective hiring process, we are pleased to offer you the position of:</div>
          ${facts([['Title', 'Junior Analyst I (Level 0.5)'], ['Reporting to', 'Your manager (to be determined)'], ['Location', 'Cube 3F. Remote Fridays!'],
            ['Start date', 'Monday, 9:00 AM.']], 'of-key')}
          <div class="of-meters">${['Impact', 'Synergy', 'Velocity'].map((w, i) =>
            `<div class="of-mcol"><div class="of-mword">${w}</div><div class="of-note">Expectations:</div><div class="of-blur">${legalese([], 90 + i)}</div></div>`).join('')}</div>
          ${sections}
          <div class="of-h">8. Acknowledgements</div>
          <div class="of-ticks" data-ticks>
            <label class="of-tick of-all" data-all><span class="of-tbox"></span><span>Click here to check all :)</span></label>
            <div class="of-note">By ticking each box, you acknowledge that:</div>
            ${TICKS.map(t => `<label class="of-tick" data-tick><span class="of-tbox"></span><span>${t}</span></label>`).join('')}
          </div>
          <div class="of-p of-welcome"><b>Welcome aboard!</b> We're excited to leverage your human capital.</div>
          <div class="of-signbox">
            <div class="of-check"><span class="of-tbox on"></span> I have read and understood this offer. <span class="of-note">(this box was checked for you)</span></div>
            <div class="of-padwrap" data-padwrap><canvas class="of-pad" data-pad width="520" height="120"></canvas>
              <div class="of-x">✖</div><div class="of-line"></div><div class="of-hint" data-hint>sign here with your mouse</div></div>
            <div class="of-under"><span>Your signature</span><span>Date: today</span></div>
            <div class="of-counter"><span class="of-vsig">Victor</span><span>Countersigned: Victor, VP (auto-pen)</span></div>
            <div class="of-msg" data-msg></div>
            <div class="of-btns"><button class="bevel-btn" data-clear>Clear</button><button class="bevel-btn of-decline" data-decline>Decline</button>
              <button class="bevel-btn of-accept" data-accept disabled>Accept offer</button></div>
          </div>
        </div>
        <button class="bevel-btn of-skip" data-skip>⬇ Skip to signature <small>(most candidates do)</small></button>`;
      OS.stage.appendChild(el);
      if (edit) { editor(el); return; }
      const $ = s => el.querySelector(s);
      const paper = $('[data-paper]'), msg = $('[data-msg]');

      // ---------- the boxes ----------
      const ticks = [...el.querySelectorAll('[data-tick]')], all = $('[data-all]');
      const syncAll = () => {
        const on = ticks.every(x => x.classList.contains('on'));
        all.classList.toggle('on', on);
        const tab = $('[data-ticktab]'); if (tab) tab.classList.toggle('gone', on);
      };
      const checkAll = on => { ticks.forEach(t => { t.classList.toggle('on', on); t.classList.remove('miss'); }); if (on) Game.stat('offerCheckAll'); syncAll(); Sound.click(); };
      ticks.forEach(t => t.addEventListener('click', e => {
        e.preventDefault();
        t.classList.toggle('on'); t.classList.remove('miss');
        syncAll(); Sound.click();
      }));
      all.addEventListener('click', e => { e.preventDefault(); checkAll(!all.classList.contains('on')); });

      // ---------- the tabs in the margin: TICK HERE (clicking it ticks every box) and SIGN HERE ----------
      requestAnimationFrame(() => {
        const tab = (label, top, attr) => paper.insertAdjacentHTML('beforeend', `<button class="of-tab" ${attr} style="top:${top}px">${label}</button>`);
        tab('SKIP TO BOTTOM', 30, 'data-skiptab');                       // Josh, Nov 7: a yellow tab at the top right
        tab('TICK HERE', $('[data-ticks]').offsetTop + 2, 'data-ticktab');
        tab('SIGN HERE', $('[data-padwrap]').offsetTop + 46, 'data-signtab');
        $('[data-ticktab]').addEventListener('click', () => checkAll(true));
        $('[data-signtab]').addEventListener('click', () => paper.scrollTo({ top: paper.scrollHeight, behavior: 'smooth' }));
        $('[data-skiptab]').addEventListener('click', () => { Sound.click(); paper.scrollTo({ top: paper.scrollHeight, behavior: 'smooth' }); Game.stat('offerSkipped'); });
        el.classList.add('show');
      });
      $('[data-skip]').addEventListener('click', () => { paper.scrollTo({ top: paper.scrollHeight, behavior: 'smooth' }); Game.stat('offerSkipped'); });
      paper.addEventListener('scroll', () => { if (paper.scrollTop + paper.clientHeight > paper.scrollHeight - 30) $('[data-skip]').classList.add('gone'); });

      // ---------- the signature pad: scribble with the mouse ----------
      const pad = $('[data-pad]'), ctx = pad.getContext('2d');
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1a2a8a'; ctx.lineWidth = 2.6;
      let ink = 0, last = null, strokes = 0;
      const at = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; };
      pad.addEventListener('pointerdown', e => {
        e.preventDefault(); pad.setPointerCapture(e.pointerId); last = at(e); strokes++;
        $('[data-hint]').classList.add('gone');
      });
      pad.addEventListener('pointermove', e => {
        if (!last) return;
        const p = at(e);
        ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
        ink += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p;
        if (ink > 220) $('[data-accept]').disabled = false;
      });
      const up = () => {
        if (!last) return; last = null;
        if (ink < 40) msg.textContent = "That's a dot. Please sign your full name.";
        else if (ink <= 220) msg.textContent = 'Keep going (your full legal name, please).';
        else msg.textContent = '';
      };
      pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
      $('[data-clear]').addEventListener('click', () => { ctx.clearRect(0, 0, pad.width, pad.height); ink = 0; strokes = 0; $('[data-accept]').disabled = true; msg.textContent = ''; $('[data-hint]').classList.remove('gone'); });
      let declines = 0;
      $('[data-decline]').addEventListener('click', () => {
        Sound.error();
        msg.textContent = ['Declining requires manager approval.',
          'Are you sure? You would lose your $0.00 signing bonus.',
          'To decline, please sign above.'][Math.min(declines++, 2)];
        if (declines >= 3) $('[data-decline]').disabled = true;
      });
      $('[data-accept]').addEventListener('click', async () => {
        // Skipped to the signature? The boxes still need ticking: they shake, and the page scrolls up to them.
        const missed = ticks.filter(t => !t.classList.contains('on'));
        if (missed.length) {
          Sound.error();
          missed.forEach(t => t.classList.add('miss'));
          msg.textContent = `${missed.length} box${missed.length > 1 ? 'es are' : ' is'} not ticked. Your enthusiasm has been noted.`;
          paper.scrollTo({ top: $('[data-ticks]').offsetTop - 60, behavior: 'smooth' });
          Game.stat('offerMissedTicks');
          return;
        }
        $('[data-accept]').disabled = true; $('[data-clear]').disabled = true; $('[data-decline]').disabled = true;
        Game.stat('offerSigned'); if (strokes >= 6) Game.stat('offerFancySig');
        Sound.chime();
        msg.textContent = 'Signature accepted.';
        await new Promise(r => setTimeout(r, 1800));
        // The letter fades slowly into black (Josh, Nov 6); the black stays until whatever comes next is up,
        // so the interview never shows through. Then the next screen just pops in.
        el.classList.add('out');
        $('[data-skip]').remove();
        await new Promise(r => setTimeout(r, 1700));
        done();
        setTimeout(() => el.remove(), 120);
      });
    });
  }
  return { run };
})();
