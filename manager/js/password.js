// Passwords: mashed, not typed (Josh, Nov 8). Absurd rules that tick on as you mash, the sticky-note trap,
// the morning login (any mash gets in), and the helpdesk hold line.
const Password = (() => {
  const VEG = ['carrot', 'potato', 'kale', 'leek', 'pea', 'bean', 'onion', 'beet', 'corn', 'radish', 'celery', 'spinach', 'lettuce',
    'cabbage', 'turnip', 'yam', 'squash', 'okra', 'broccoli', 'garlic', 'pepper', 'cucumber', 'artichoke', 'asparagus', 'eggplant',
    'zucchini', 'parsnip', 'kohlrabi', 'shallot', 'chard', 'arugula', 'tomato'];
  const COWORKERS = ['boss', 'pat', 'dana', 'lee', 'morgan', 'victor', 'sam', 'dale'];
  const has = (p, list) => list.some(w => p.toLowerCase().includes(w));

  const R = {
    len: n => ({ label: `At least ${n} characters`, test: p => p.length >= n }),
    upper: { label: 'Contains an UPPERCASE letter', test: p => /[A-Z]/.test(p) },
    veg: { label: 'Contains a vegetable', test: p => has(p, VEG) },
    // Any 4-digit year counts. The game has opinions about some of them.
    regret: { label: 'Contains a year you regret', test: p => /\d{4}/.test(p),
      note: p => {
        const y = +((p.match(/\d{4}/) || [])[0] || 0);
        if (!y) return '';
        if (y > 2026) return 'regretting the future? bold.';
        if (y < 1900) return 'a deep, ancestral regret';
        if (y === 2020) return 'understandable';
        return '';
      } },
    special: { label: 'Contains a special character (!@#$%&*?)', test: p => /[!@#$%^&*?]/.test(p) },
    noPassword: { label: 'Does not contain the word "password"', test: p => !/password/i.test(p) },
    coworker: { label: 'Contains the name of a coworker you trust', test: p => has(p, COWORKERS) },
    quack: { label: 'Contains the word "quack"', test: p => /quack/i.test(p) },
    chart: { label: 'Contains a chart type (bar, line, or pie)', test: p => /(bar|line|pie)/i.test(p) },
    notWindows: { label: 'Is not your computer password', test: p => p !== main },
    notOld: { label: 'Is not your old password', test: p => p !== main }
  };

  const DAY1_RULES = [R.len(12), R.upper, R.veg, R.regret, R.special, R.noPassword];
  // Week 2 policy: the opposite of last week's.
  const FRUIT = ['apple', 'banana', 'pear', 'grape', 'kiwi', 'lemon', 'lime', 'mango', 'peach', 'plum', 'cherry', 'berry', 'melon', 'fig', 'orange', 'tomato'];
  const EXPIRED_RULES = [R.len(14), R.upper,
    { label: 'Contains NO vegetables', test: p => !has(p, VEG.filter(v => v !== 'tomato')),
      note: p => (/peach/i.test(p) ? 'there is a pea in peach' : /tomato/i.test(p) ? 'tomato is a fruit now' : '') },
    { label: 'Contains a fruit', test: p => has(p, FRUIT) },
    R.regret, R.special, R.notOld];
  let main = null;            // the computer password. Never shown again.
  let onSticky = false;

  // The clock stops while a password screen is open (Josh, Nov 7). Returns the function that starts it again.
  // (The IT hold line still costs time on purpose: hold() skips minutes itself.)
  function freeze() {
    const was = OS.running;
    if (was) OS.stopClock();
    let thawed = false;
    return () => { if (thawed) return; thawed = true; if (was && !Game.over && !OS.running) OS.startClock(); };
  }

  // Passwords are mashed, not typed (Josh, Nov 8): every key adds a dot, like mash-typing a reply (js/compose.js).
  // Behind the dots the game writes a password that obeys the rules (it's what the sticky note shows).
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function makeFor(rules) {
    const isR = x => rules.includes(x);
    const lab = re => rules.some(r => re.test(r.label));
    const fruit = lab(/a fruit/), noVeg = lab(/NO vegetables/);
    let p = '';
    if (!noVeg && (isR(R.veg) || lab(/a vegetable/))) p += pick(['Carrot', 'Kale', 'Turnip', 'Radish', 'Celery']);
    if (fruit) p += pick(['Mango', 'Tomato', 'Kiwi', 'Lemon', 'Plum']);
    if (isR(R.quack)) p += 'Quack';
    if (isR(R.chart)) p += pick(['Pie', 'Bar', 'Line']);
    if (isR(R.coworker)) p += pick(['Pat', 'Dana', 'Lee', 'Morgan']);
    if (!/[A-Z]/.test(p)) p = 'Q' + p;
    p += pick(['2020', '1066', '2031', '2016', '1999', '2008']) + pick(['!', '?', '#', '&']);
    const n = Math.max(0, ...rules.map(r => +((r.label.match(/At least (\d+)/) || [])[1] || 0)));
    while (p.length < n) p += pick(['x', 'z', 'q', '7', 'k', 'm']);
    if (p === main) p += '2';
    return p;
  }
  // The keys that count as a mash (the same ones a reply's mash box takes).
  const mashKey = e => !(e.ctrlKey || e.metaKey || e.altKey) && !['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape', 'Enter', 'Backspace', 'Delete'].includes(e.key) && !/^F\d+$/.test(e.key);
  const junk = () => pick('qwertyuiopasdfghjklzxcvbnm1234567890');

  // Generic "create a password" dialog: mash keys, the rules tick on one at a time, OK lights up once all are ticked.
  function create({ title, intro, rules, allowSticky = false }) {
    const thaw = freeze();
    const target = makeFor(rules);
    return new Promise(resolve => {
      OS.dialog({
        title, width: 470, buttons: [],
        build(body, done, box) {
          box.querySelector('.b-close').style.visibility = 'hidden';
          body.innerHTML = `<div class="pw">
            <div class="pw-intro">${intro}</div>
            <label>New password<input type="password" class="pw-in" autocomplete="off" spellcheck="false" placeholder="mash any keys"></label>            <div class="pw-rules">${rules.map((r, i) => `<div class="pw-rule" data-i="${i}">${r.label}</div>`).join('')}</div>
            ${allowSticky ? '<label class="pw-sticky"><input type="checkbox" class="pw-st"> \u{1F4DD} Write it on a sticky note on my monitor</label>' : ''}
            <div class="pw-err"></div>
            <div class="pw-btns"><button class="bevel-btn pw-ok" disabled>OK</button></div></div>`;
          const in1 = body.querySelector('.pw-in'), ok = body.querySelector('.pw-ok');
          let n = 0;
          const check = () => {
            // Rule i ticks after its share of the keys; all of them once the box holds the whole password.
            in1.value = target.slice(0, n) + (n > target.length ? 'x'.repeat(Math.min(n - target.length, 8)) : '');
            rules.forEach((r, i) => {
              const pass = n >= Math.ceil(target.length * (i + 1) / rules.length);
              const el = body.querySelector(`.pw-rule[data-i="${i}"]`);
              el.classList.toggle('ok', pass);
              const note = pass && r.note ? r.note(target) : '';
              el.innerHTML = r.label + (note ? ` <em class="pw-note">(${note})</em>` : '');
            });
            ok.disabled = n < target.length;
          };
          in1.addEventListener('keydown', e => {
            e.stopPropagation();
            if (e.key === 'Enter') { e.preventDefault(); if (!ok.disabled) ok.click(); else Sound.error(); return; }
            if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); n = Math.max(0, n - 1); Sound.clack(); check(); return; }
            if (!mashKey(e)) return;
            e.preventDefault();
            n++; Sound.clack(); Game.stat('keys'); check();
          });
          // Text that arrives without a key press (on-screen keyboards, IME, automation) mashes too.
          in1.addEventListener('beforeinput', e => {
            e.preventDefault();
            if (/^delete/.test(e.inputType)) n = Math.max(0, n - 1);
            else if (/^insert/.test(e.inputType) && e.inputType !== 'insertFromPaste') n += Math.max(1, (e.data || '').length);
            else return;
            Sound.clack(); check();
          });
          in1.addEventListener('paste', e => e.preventDefault());
          body.addEventListener('pointerdown', e => { if (!e.target.closest('button, input[type=checkbox], label.pw-sticky')) setTimeout(() => in1.focus(), 0); });
          ok.addEventListener('click', () => {
            const st = body.querySelector('.pw-st');
            done();
            thaw();
            Sound.chime();
            resolve({ password: target, sticky: !!(st && st.checked) });
          });
          check();
          setTimeout(() => in1.focus(), 50);
        }
      });
    });
  }
  // A login box: any mash gets you in. Enter (or the OK button) logs in once there's at least one dot.
  function mashLogin(inp, go) {
    inp.placeholder = 'mash any keys';
    inp.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); go(); return; }
      if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); inp.value = inp.value.slice(0, -1); Sound.clack(); return; }
      if (!mashKey(e)) return;
      e.preventDefault();
      if (inp.value.length < 24) inp.value += junk();
      Sound.clack(); Game.stat('keys');
    });
    inp.addEventListener('beforeinput', e => {      // text without a key press (on-screen keyboards, IME): still a mash
      e.preventDefault();
      if (/^delete/.test(e.inputType)) inp.value = inp.value.slice(0, -1);
      else if (/^insert/.test(e.inputType) && e.inputType !== 'insertFromPaste' && inp.value.length < 24) inp.value += junk();
      else return;
      Sound.clack();
    });
    inp.addEventListener('paste', e => e.preventDefault());
  }

  // The logon screen: a plain screen with no desktop behind it (start of every day, password setup and resets).
  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const dayLabel = () => `Day ${Game.day} &nbsp;•&nbsp; ${WEEKDAYS[(Game.day - 1) % 5]}, 9:00 AM`;
  function logonScreen() {
    const ov = document.createElement('div');
    ov.id = 'login';
    ov.innerHTML = `<div class="logon-brand">Synergex Workstation<small>${dayLabel()}</small></div>`;
    OS.stage.appendChild(ov);
    return ov;
  }

  async function createMain() {
    const ov = logonScreen();
    const r = await create({
      title: 'Welcome', allowSticky: true, rules: DAY1_RULES,
      intro: '<b>Create your computer password.</b><br>You will need it every morning. It will never be shown again.'
    });
    ov.remove();
    main = r.password;
    Game.stat('passwordsMade');
    if (r.sticky) putSticky();
  }

  function putSticky() {
    onSticky = true;
    Game.stat('passwordSticky');
    Notes.password(main);
  }

  // The security audit finds your sticky note.
  function audit() {
    if (!onSticky || Game.over) return;
    Comms.email({ from: 'it', subj: 'SECURITY AUDIT: violation found', body: [['security audit', 70], [90, 'password', 'on a sticky note', 50], [60, 'reported to', 'your manager', 80]] });
    Game.adjust('synergy', -6, 'security audit');
    Game.adjust('impact', -3, '');
    Game.stat('audited');
  }

  // App accounts (after IT grants access) have their own, escalating rules.
  function createApp(app) {
    const rules = app === 'quack'
      ? [R.len(10), R.quack, R.regret, R.special, R.notWindows]
      : [R.len(14), R.chart, R.veg, R.upper, R.special, R.notWindows];
    return create({ title: `${app === 'quack' ? 'Quack' : 'Power BS'} - Set up your account`, rules,
      intro: `<b>IT created your ${app === 'quack' ? 'Quack' : 'Power BS'} account.</b><br>Set a password. It must be different from all your other passwords.` })
      .then(() => Game.stat('passwordsMade'));
  }

  // ---------- the helpdesk hold line ----------
  // Burns game time (if the clock runs) and real seconds. Then Dale picks up and you tell him what you need
  // with an emoji (no talking to IT in words). want: 'reset' | 'quack' | 'insight' | null (nothing he can help with).
  // Resolves true once Dale fixes it, false if he hangs up.
  const IT_EMOJI = [['\u{1F511}', 'reset', 'Password reset'], ['\u{1F47E}', 'virus', 'Virus'], ['@quack', 'quack', 'Quack access'], ['@insight', 'insight', 'Power BS access'],
    ['\u{1F5A8}️', 'printer', 'Printer'], ['@slides', 'slides', 'Install Slidewinder'], ['\u{1F937}', 'shrug', 'No idea']];
  // Apps are shown by their own logo, never a stand-in emoji (Josh, Nov 6; Slidewinder and Quack too, Nov 8).
  const ICO = e => (/^@\w+$/.test(e) ? `<span class="hold-app">${(OS.app(e.slice(1)) || {}).iconSvg || ''}</span>` : e);
  const DALE_ANNOYED = ['\u{1F644}', '\u{1F611} \u{1F44E}', '\u{1F624} \u{1F44E}\u{1F44E}'];
  let daleDay = -1;                                        // the day you last got through to Dale (his direct line after)
  function hold({ want = null } = {}) {
    return new Promise(resolve => {
      Game.stat('holdCalls');
      OS.dialog({
        title: '\u{1F4DE} IT Helpdesk', width: 520, buttons: [],
        build(body, done, box) {
          box.querySelector('.b-close').style.visibility = 'hidden';
          body.innerHTML = `<div class="hold">
            <div class="hold-ico">\u{1F4DE}</div>
            <div class="hold-status">Ringing...</div>
            <div class="hold-wait"></div>
            <div class="hold-robot"></div>
            <div class="hold-menu"></div>
            <div class="hold-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '*', 0, '#'].map(k => `<button class="bevel-btn" data-k="${k}">${k}</button>`).join('')}</div>
            <div class="hold-hang"><button class="bevel-btn" data-hang>\u{1F4F5} Hang up</button></div>
          </div>`;
          let secs = 0, wait = 12, finished = false;
          const robot = body.querySelector('.hold-robot'), statusEl = body.querySelector('.hold-status'), waitBox = body.querySelector('.hold-wait'), menuEl = body.querySelector('.hold-menu');
          let waitEl = null;
          // One robot line at a time: presses while it talks only make the wait longer.
          let talkingUntil = 0, resume = null;
          const say = () => {
            if (performance.now() < talkingUntil || finished) return;
            Sound.holdStop();
            const d = Sound.speak('robot', { interrupt: true, syllables: 8, vol: 0.12 });
            talkingUntil = performance.now() + d * 1000 + 150;
            robot.innerHTML = Comms.bodyHtml([[60, 'press', String(1 + Math.floor(Math.random() * 9)), 50, 80]], { chat: true });
            clearTimeout(resume);
            resume = setTimeout(() => { if (box.isConnected && !finished) Sound.holdStart(); }, d * 1000 + 200);
          };
          const cost = n => { if (OS.running) OS.skip(n); };

          // ---- the automated menu (Josh, Nov 6): it rings, the voice comes on, and the prompts appear as it talks ----
          // Every call: "our menu options have changed" (the numbers shuffle). Press before it finishes: an option it has read works, others are ignored.
          // 0 = the operator (all busy: the call drops). (The "Representative" button was removed, Josh, Nov 8.)
          // The right queue goes to Dale; the wrong one gets you transferred back to the start.
          const MENUS = {
            // [icon, where it goes, the readable label next to it (Josh, Nov 8: "no idea what menu options to do")]
            top: [['\u{1F511}', 'reset', 'Password'], ['\u{1F47E}', 'virus', 'Virus'], ['\u{1F5A8}️', 'printer', 'Printer'], ['\u{1F4BB}', 'hardware', 'Hardware'], ['➕', 'more', 'More: Slidewinder, software, access...']],
            // Slidewinder sits right in More, and in App access too (Josh, Nov 12: "There is no option to add a
            // slidewinder. HOW?": it was two menus deep, under Software / install).
            more: [['@slides', 'slides', 'Install Slidewinder'], ['\u{1F4BF}', 'software', 'Software / install'], ['\u{1F4F6}', 'network', 'Network'], ['\u{1F510}', 'access', 'App access'], ['\u{1F519}', 'top', 'Back']],
            software: [['@slides', 'slides', 'Slidewinder'], ['\u{1F4CA}', 'other', 'Other software'], ['\u{1F4E7}', 'other', 'Email'], ['\u{1F519}', 'more', 'Back']],
            access: [['@quack', 'quack', 'Quack'], ['@insight', 'insight', 'Power BS'], ['@slides', 'slides', 'Slidewinder'], ['\u{1F5C4}️', 'other', 'Shared drive'], ['\u{1F519}', 'more', 'Back']],
            hardware: [['\u{1F5B1}️', 'other', 'Mouse'], ['⌨️', 'other', 'Keyboard'], ['\u{1F5A5}️', 'other', 'Monitor'], ['\u{1F519}', 'top', 'Back']]
          };
          let menu = null, opts = [], shown = 0, menuT = null, queued = false, picked = null, againT = null;
          // Start a menu over once the robot's line is done; a newer press replaces it (no stacked restarts).
          const again = m => { clearTimeout(againT); againT = setTimeout(() => { if (!finished) showMenu(m); }, 1400); };
          function showMenu(name, changed) {
            menu = name; queued = false;
            const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
            opts = MENUS[name].map(([icon, to, label], i) => ({ icon, to, label, d: digits[i] }));
            if (name === 'top') opts.push({ icon: '\u{1F9D1}‍\u{1F4BC}', to: 'operator', label: 'Operator', d: 0 });
            opts.sort((a, b) => (a.d || 10) - (b.d || 10));
            shown = 0; menuEl.innerHTML = ''; waitBox.innerHTML = '';
            statusEl.textContent = 'Automated assistant';
            Sound.holdStop();
            robot.innerHTML = Comms.bodyHtml(changed ? [[50, 'our menu options', 'have changed', 40]] : [[60, 40, 50]], { chat: true });
            Sound.speak('robot', { interrupt: true, syllables: 7, vol: 0.12 });
            const next = () => {
              if (finished || menu !== name) return;
              if (shown >= opts.length) { menuEl.insertAdjacentHTML('beforeend', '<div class="hold-line dim"><b>#</b> \u{1F501}</div>'); return; }
              const o = opts[shown++];
              menuEl.insertAdjacentHTML('beforeend', `<div class="hold-line"><b>${o.d}</b> ${ICO(o.icon)} <span class="hold-lbl">${o.label}</span></div>`);
              robot.innerHTML = Comms.bodyHtml([[40, 'press', String(o.d), 30]], { chat: true });
              Sound.speak('robot', { interrupt: true, syllables: 4, vol: 0.12 });
              menuT = setTimeout(next, 1100);
            };
            clearTimeout(menuT);
            menuT = setTimeout(next, changed ? 1800 : 900);
          }
          function dropped() {                       // the operator: all busy, the call drops
            menu = null; clearTimeout(menuT); menuEl.innerHTML = '';
            statusEl.textContent = 'Call ended';
            robot.innerHTML = Comms.bodyHtml([[50, 'all operators', 'are busy', 40], ['goodbye', 30]], { chat: true });
            Sound.speak('robot', { interrupt: true, syllables: 6, vol: 0.12 });
            Game.stat('itDropped');
            waitBox.innerHTML = '<button class="bevel-btn" data-redial>\u{1F4DE} Redial</button>';
            waitBox.querySelector('[data-redial]').addEventListener('click', () => { Sound.click(); cost(2); ring(); });
          }
          body.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
            Sound.click(); Game.stat('holdButtons');
            if (queued) {                                    // on hold: pressing buttons makes it worse
              wait += 7; if (waitEl) waitEl.textContent = wait; say(); return;
            }
            if (!menu) return;
            const k = b.dataset.k;
            // Still reading the menu (Josh, Nov 8: it should NOT start over): an option it has read works; anything else
            // is ignored (a buzz), no restart and no time lost.
            if (shown < opts.length && !opts.slice(0, shown).some(x => String(x.d) === k)) { Game.stat('itTooEarly'); Sound.error(); return; }
            if (shown < opts.length) clearTimeout(menuT);
            if (k === '#') { cost(1); showMenu(menu); return; }
            const o = opts.find(x => String(x.d) === k);
            if (!o) { Game.stat('itWrongKey'); cost(1); robot.innerHTML = Comms.bodyHtml([['invalid', 'selection', 40]], { chat: true }); Sound.speak('robot', { interrupt: true, syllables: 5, vol: 0.12 }); clearTimeout(menuT); const m = menu; menu = null; again(m); return; }
            cost(2);
            if (o.to === 'operator') dropped();
            else if (MENUS[o.to]) showMenu(o.to);
            else queue(o.to);
          }));
          // Ringing first.
          function ring() {
            menu = null; queued = false; menuEl.innerHTML = ''; robot.innerHTML = ''; waitBox.innerHTML = '';
            statusEl.textContent = 'Ringing...';
            let n = 0;
            const r = () => { if (finished) return; if (n++ < 3) { if (Sound.ring) Sound.ring(); setTimeout(r, 1300); } else showMenu('top', true); };
            r();
          }
          // The queue you picked: the old hold (music, a wait that changes), then Dale.
          function queue(to) {
            menu = null; queued = true; picked = to; secs = 0; wait = 8 + Math.floor(Math.random() * 8);
            menuEl.innerHTML = '';
            statusEl.textContent = 'On hold';
            waitBox.innerHTML = `Estimated wait: <b>${wait}</b> minutes`;
            waitEl = waitBox.querySelector('b');
            Sound.holdStart();
            iv = setInterval(holdTick, 1000);
          }
          let iv = null;
          // You can always hang up (Josh, Nov 6). The call just ends: nothing gets fixed.
          let hungUp = false;
          body.querySelector('[data-hang]').addEventListener('click', () => {
            if (hungUp) return;
            hungUp = true; finished = true; menu = null;
            clearTimeout(menuT); clearTimeout(resume); clearInterval(iv);
            Sound.holdStop(); Sound.click();
            Game.stat('itHungUp');
            done(); resolve(null);                   // null = you hung up (false = Dale did)
          });
          // You already got through to Dale today: his direct line, no menu, no hold music, and he's not thrilled
          // (Josh, Nov 12 annoyance check: every call used to start the whole menu over).
          // Or he trusts you: you cleaned his inventory sheets (js/apps/sharepit.js).
          const trust = !!Game.stats.daleTrust, direct = trust || daleDay === Game.day;
          if (direct) {
            Game.stat('itDirect');
            menu = null; queued = true; picked = want; secs = 9;
            statusEl.textContent = "Dale's direct line...";
            if (Sound.ring) Sound.ring();
            setTimeout(() => { if (!finished) iv = setInterval(holdTick, 1000); }, 1300);
          } else ring();
          const holdTick = () => {
            secs++;
            if (OS.running) OS.skip(3);                 // a chunk of the workday, gone
            if (secs % 4 === 0 && secs < 10) { wait += Math.random() < 0.5 ? 5 : -2; waitEl.textContent = Math.max(wait, 3); say(); }
            if (secs >= 10) {
              clearInterval(iv);
              finished = true;
              clearTimeout(resume);
              Sound.holdStop();
              // let the robot finish its line before Dale picks up
              setTimeout(() => {
                if (hungUp || !box.isConnected) return;
                body.querySelector('.hold-status').textContent = 'Dale picked up.';
                body.querySelector('.hold-ico').innerHTML = UI.head(Comms.person('dale'), { size: 60, mood: -1 });
                const react = (emo, mood = -1) => { Sound.speak('dale', { syllables: 2, mood, vol: 0.18 }); robot.innerHTML = `<span class="hold-say pop">${emo}</span>`; };
                // The wrong queue: Dale transfers you back to the start of the menu.
                if (want && picked !== want) {
                  Game.stat('itWrongQueue');
                  Game.adjust('synergy', -1, 'wrong queue');
                  body.querySelector('.hold-wait').innerHTML = '';
                  react('\u{1F644} ➡️ \u{1F4DE}');
                  setTimeout(() => {
                    if (!box.isConnected) return;
                    finished = false;
                    body.querySelector('.hold-ico').textContent = '\u{1F4DE}';
                    showMenu('top', true);
                  }, 2200);
                  return;
                }
                daleDay = Game.day;
                if (direct && !trust) body.querySelector('.hold-status').textContent = 'Dale picked up. (You again?)';
                body.querySelector('.hold-wait').innerHTML = '<b>What do you need?</b>';
                Sound.speak('dale', { syllables: 4, mood: -1, vol: 0.18 });
                robot.innerHTML = `<span class="hold-say">${trust ? '\u{1F44D}' : direct ? '\u{1F644}' : '\u{1F612}'} ❓</span>`;
                const pad = body.querySelector('.hold-pad');
                pad.className = 'hold-emos';
                // The readable name under each icon (Josh, Nov 8: Dale's answer was icons only; nobody could find Slidewinder).
                pad.innerHTML = IT_EMOJI.map(([e, k, t]) => `<button class="bevel-btn hold-emo" data-e="${k}" title="${t}"><span>${ICO(e)}</span><span class="hold-emo-lbl">${t}</span></button>`).join('');
                let wrong = 0, over = false;
                const finish = ok => { over = true; setTimeout(() => { done(); Sound.holdStop(); resolve(ok); }, 1500); };
                pad.querySelectorAll('[data-e]').forEach(b => b.addEventListener('click', () => {
                  if (over) return;
                  Sound.click();
                  const k = b.dataset.e;
                  if (!want) { react('\u{1F44E} \u{1F4DE}'); Game.stat('itHangups'); return finish(false); }        // nothing he can do: click
                  if (k === want) { react('✅ \u{1F44D}', 1); return finish(true); }
                  wrong++;
                  b.disabled = true;
                  Game.stat('itWrongEmoji');
                  Game.adjust('synergy', -1, 'IT is annoyed');
                  if (wrong >= 3) { react('\u{1F62E}‍\u{1F4A8} ✅'); return finish(true); }           // fine. he figures it out.
                  react(DALE_ANNOYED[wrong - 1]);
                }));
              }, Math.max(0, talkingUntil - performance.now()));
            }
          };
        }
      });
    });
  }

  // Re-enter the computer password (session timeouts). Forgot it = hold line + reset. Resolves when through.
  function verify(title = 'Session timed out') {
    const thaw = freeze();
    return new Promise(resolve => {
      OS.dialog({
        title, width: 380, buttons: [],
        build(body, done, box) {
          box.querySelector('.b-close').style.visibility = 'hidden';
          body.innerHTML = `<div class="pw"><div class="pw-intro">⏱ <b>Your session has timed out.</b><br>Please log in again to continue.</div>
            <label>Password <input type="password" class="pw-in pv-in" autocomplete="off" spellcheck="false"></label>
            <div class="pw-err"></div>
            <div class="pw-btns"><button class="bevel-btn pv-ok">Log in</button> <button class="bevel-btn pv-forgot">Forgot password?</button></div></div>`;
          const inp = body.querySelector('.pw-in');
          const go = () => {
            if (inp.value.length) { done(); thaw(); Sound.chime(); resolve(); return; }
            Sound.error();
            body.querySelector('.pw-err').textContent = 'Mash some keys first.';
            inp.focus();
          };
          mashLogin(inp, go);
          body.querySelector('.pv-ok').addEventListener('click', go);
          body.querySelector('.pv-forgot').addEventListener('click', async () => {
            done();
            thaw();                                   // the call to IT costs time, as always
            if (!(await hold({ want: 'reset' }))) { verify(title).then(resolve); return; }   // hung up: back to the log in
            const r = await create({ title: 'Password reset', rules: [R.len(16), R.upper, R.veg, R.regret, R.special, R.coworker, R.notOld],
              intro: '<b>Dale reset your password.</b><br>New rules apply. (He added one.)' });
            main = r.password;
            if (onSticky) Notes.updatePassword(main);   // you'd update the sticky note too, obviously
            Game.stat('resets');
            resolve();
          });
          setTimeout(() => inp.focus(), 50);
        }
      });
    });
  }

  // ---------- every morning after Day 1: the login ----------
  // Resolves once you're in. Nothing of the desktop shows until then. "Forgot password?" dials IT right here.
  function login() {
    return new Promise(resolve => {
      const ov = logonScreen();
      ov.insertAdjacentHTML('beforeend', `
        <div class="win bevel-out login-box">
          <div class="titlebar"><span class="t-text">Log On</span></div>
          <div class="login-body">
            <div class="login-day">${dayLabel()}</div>
            <div class="login-key">\u{1F511}</div>
            <label>Password <input type="password" class="login-in" autocomplete="off" spellcheck="false"></label>
            <div class="login-err"></div>
            <div class="login-btns"><button class="bevel-btn login-ok">OK</button> <button class="bevel-btn login-forgot">Forgot password?</button></div>
          </div>
        </div>`);
      const box = ov.querySelector('.login-box'), inp = ov.querySelector('.login-in'), err = ov.querySelector('.login-err');
      // Any mash gets you in (Josh, Nov 8).
      let busy = false;
      const attempt = () => {
        Sound.unlock();
        if (busy) return;
        if (inp.value.length) { busy = true; return success(); }
        Sound.error();
        err.textContent = 'Mash some keys first.';
        inp.focus();
      };
      mashLogin(inp, attempt);
      box.addEventListener('pointerdown', e => { if (!e.target.closest('button')) setTimeout(() => inp.focus(), 0); });
      ov.querySelector('.login-ok').addEventListener('click', attempt);
      ov.querySelector('.login-forgot').addEventListener('click', async () => {
        Sound.unlock(); Sound.click();
        // You're locked out: the call to IT happens right here on the logon screen.
        box.hidden = true;
        if (!(await hold({ want: 'reset' }))) { box.hidden = false; return; }   // hung up: back to the logon box
        OS.setMinutes(OS.minutes + 45);          // you start the day late
        const r = await create({ title: 'Password reset', rules: [R.len(16), R.upper, R.veg, R.regret, R.special, R.coworker, R.notOld],
          intro: '<b>Dale reset your password.</b><br>New rules apply. (He added one.)' });
        main = r.password;
        if (onSticky) Notes.updatePassword(main);
        success();
      });
      if (onSticky) err.innerHTML = '<span class="login-hint">\u{1F4DD} There is a sticky note on your monitor.</span>';
      setTimeout(() => inp.focus(), 50);

      async function success() {
        Sound.chime();
        // The first morning of every new week: it expired. ("Expires in 89 days" meant 6.) New policy, new rules.
        if (Game.day > 5 && Game.day % 5 === 1) {
          box.hidden = true;
          const r = await create({ title: 'Password expired', rules: EXPIRED_RULES,
            intro: '<b>Your password has expired.</b><br>New policy: vegetables are no longer considered secure.' });
          main = r.password;
          if (onSticky) Notes.updatePassword(main);
          Game.stat('expired');
        }
        ov.remove();
        resolve();
      }
    });
  }

  return { dump: () => ({ main, onSticky }), load: d => { main = d.main; onSticky = d.onSticky; },
    createMain, createApp, audit, hold, login, verify, get hasMain() { return !!main; } };
})();
