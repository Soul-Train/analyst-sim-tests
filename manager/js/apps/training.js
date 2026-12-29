// LearnZone: the training catalog. Pick a course; the required ones say "Required, due 4:00 PM" (Josh, Nov 6: with a
// security training too, "there should be multiple trainings inside the training app, and you have to pick the
// correct one"). Every course: unskippable videos (Next unlocks only when a video ends), an idle timeout that restarts
// the video, then a picture quiz where the right answer is always the same button.
// The optional courses are taught by Gary and are incredibly basic ("How to Sit in a Chair"). Nobody finishes them.
// The few who do get a Quack from Gary, amazed, with a real tip (js/tips.js).
const TrainingApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="5" width="28" height="19" rx="2" fill="#E67E22" stroke="#000" stroke-width="2"/>
    <path d="M13 10v9l8-4.5z" fill="#fff" stroke="#000" stroke-width="1.5"/><rect x="10" y="25" width="12" height="3" fill="#000"/></svg>`;

  const V = (title, art, bg, a, b, secs = 8) => ({ title, art, bg, words: [a, b], secs });
  const Q = (scene, ...answers) => ({ scene, answers: answers.map(([icon, label]) => ({ icon, label })) });
  const IDLE_SECONDS = 30;

  const COURSES = {
    hr: {
      name: 'Being At Work 101', by: 'HR', icon: '\u{1F3E2}', rating: '★★★☆☆',
      videos: [V('Welcome to Work', '\u{1F44B}', '#2E86DE', 'work', 'is work', 9), V('Wellness Is Good', '\u{1F9D8}', '#27AE60', 'wellness', 'is good', 9),
        V('Water Is Wet', '\u{1F4A7}', '#8E44AD', 'water', 'is wet'), V('Numbers Are Numbers', '\u{1F522}', '#D35400', 'numbers', 'are numbers'),
        V('Always Report', '\u{1F4E3}', '#C0392B', 'Always report', 'to HR')],
      // Josh, Nov 11: every scene is a normal office moment nobody would ever report; the answer is still HR.
      // The last one is a whole life: born, school, married, work, gone.
      quiz: [Q('\u{1F9D1}‍\u{1F4BC} \u{1F44B} ☀️', ['\u{1F44B}', 'Wave back'], ['\u{1F642}', 'Smile'], ['☕', 'Get coffee']),   // a coworker says good morning
        Q('\u{1F9D1}‍\u{1F4BC} \u{1F6AA} \u{1F642}', ['\u{1F64F}', 'Say thanks'], ['\u{1F6B6}', 'Walk through'], ['\u{1F6AA}', 'Hold the next one']),   // someone holds the door
        Q('\u{1F9D1}‍\u{1F4BB} \u{1F369} \u{1F4E6}', ['\u{1F369}', 'Take one'], ['\u{1F64F}', 'Say thanks'], ['\u{1F645}', 'No thanks']),   // a coworker brings donuts
        Q('\u{1F476} \u{1F3EB} \u{1F48D} \u{1F4BC} \u{1FAA6}', ['\u{1F389}', 'Celebrate it'], ['\u{1F937}', 'Live it'], ['\u{1F56F}️', 'Pay respects'])],
      right: { icon: '\u{1F4E3}', label: 'Report it to HR' }
    },
    security: {
      name: 'Security Awareness (Mandatory)', by: 'IT', icon: '\u{1F6E1}️', rating: '★☆☆☆☆',
      videos: [V('Passwords Are Secret', '\u{1F511}', '#566573', 'passwords', 'are secret'), V('Do Not Click', '\u{1F5B1}️❌', '#C0392B', 'do not', 'click'),
        V('The Internet Is Outside', '\u{1F310}', '#2E86DE', 'the internet', 'is outside'), V('Strangers With USB Drives', '\u{1F4BE}', '#8E44AD', 'never', 'plug it in'),
        V('When in Doubt', '\u{1F6A9}', '#D35400', 'Report it', 'as spam')],
      quiz: [Q('\u{1F4E7} \u{1F451} \u{1F4B0}', ['\u{1F4B8}', 'Send bank info'], ['\u{1F4E8}', 'Reply All'], ['\u{1F64F}', 'Wish them well']),
        Q('\u{1F17F}️ \u{1F4BE} \u{1F440}', ['\u{1F50C}', 'Plug it in'], ['\u{1F35F}', 'Eat it'], ['\u{1F381}', 'Gift it to Gary']),
        Q('\u{1F511} \u{1F4DD} \u{1F5A5}️', ['\u{1F4F8}', 'Post it in #general'], ['\u{1F4DD}', 'Add another sticky'], ['\u{1F914}', 'Memorize it']),
        Q('\u{1F41F} \u{1F4E7} \u{1F3A3}', ['\u{1F3A3}', 'Bite'], ['\u{1F35C}', 'Cook it'], ['\u{1F420}', 'Swim away'])],
      right: { icon: '\u{1F6A9}', label: 'Report it as spam' }
    },
    // Optional. Never required. Taught by Gary. The reward is at the very end.
    chair: {
      name: 'How to Sit in a Chair', by: 'Gary', icon: '\u{1FA91}', rating: '★★★★★ (1 review: Gary)', optional: true, reward: 'esc',
      videos: [V('This Is a Chair', '\u{1FA91}', '#7D6608', 'chair', 'is a chair'), V('Sitting', '⬇️\u{1FA91}', '#27AE60', 'sit', 'down'),
        V('Standing Up (Advanced)', '⬆️\u{1F9CD}', '#C0392B', 'stand', 'up', 9)],
      quiz: [Q('\u{1F9CD} \u{1FA91} ❓', ['\u{1F6CC}', 'Lie on it'], ['\u{1F9D7}', 'Climb it'], ['\u{1F6AA}', 'Leave']),
        Q('\u{1FA91} \u{1F525}', ['\u{1F9EF}', 'Extinguish'], ['\u{1F525}', 'Warm hands'], ['\u{1F4E3}', 'Report it to HR'])],
      right: { icon: '\u{1FA91}', label: 'Sit in it' }
    },
    staple: {
      name: 'Advanced Stapling (Level 3)', by: 'Gary', icon: '\u{1F5C2}️', rating: '★★★★☆', optional: true, reward: 'colfix', hidden: 1,
      videos: [V('The Stapler', '\u{1F534}', '#B3221B', 'this is', 'the stapler'), V('Paper', '\u{1F4C4}', '#2E86DE', 'this is', 'paper'),
        V('The Staple Goes In', '\u{1F4C4}⬇️', '#8E44AD', 'press', 'firmly'), V('Removing a Staple (Do Not)', '\u{1F6AB}', '#566573', 'never', 'remove it')],
      quiz: [Q('\u{1F4C4}\u{1F4C4} ❓', ['\u{1F9F7}', 'Safety pin'], ['\u{1F36F}', 'Honey'], ['\u{1F4AA}', 'Hold them forever']),
        Q('\u{1F534} \u{1F449} \u{1F9D1}‍\u{1F4BC}', ['\u{1F91D}', 'Lend it'], ['\u{1F4B5}', 'Sell it'], ['\u{1F622}', 'Let it go'])],
      right: { icon: '\u{1F534}', label: 'Staple it' }
    },
    replyall: {
      name: 'Reply All: A History', by: 'Gary', icon: '\u{1F4E8}', rating: '★☆☆☆☆ (Pat)', optional: true, reward: 'conv', hidden: 1,
      videos: [V('In the Beginning, There Was Reply', '\u{1F4E7}', '#2E86DE', 'reply', 'was good'), V('Then There Was All', '\u{1F465}', '#D35400', 'then', 'all'),
        V('The Great Storm of 2009', '\u{1F32A}️', '#566573', '4,000', 'replies'), V('Please Remove Me', '\u{1F64F}', '#C0392B', 'please', 'remove me')],
      quiz: [Q('\u{1F4E7} \u{1F465}\u{1F465}\u{1F465}', ['\u{1F4E8}', 'Reply All: "+1"'], ['\u{1F4E8}', 'Reply All: "remove me"'], ['\u{1F4E8}', 'Reply All: "stop"']),
        Q('\u{1F32A}️ \u{1F4EC}', ['\u{1F4E8}', 'Reply All'], ['\u{1F4E8}', 'Reply All (louder)'], ['\u{1F4E3}', 'Report it to HR'])],
      right: { icon: '\u{1F645}', label: 'Do not Reply All' }
    },
    microwave: {
      name: 'Microwave Etiquette (Fish Edition)', by: 'Gary', icon: '\u{1F41F}', rating: '★★☆☆☆', optional: true, reward: 'junk', hidden: 1,
      videos: [V('This Is a Microwave', '\u{1F4E6}', '#566573', 'this is', 'a microwave'), V('Fish', '\u{1F41F}', '#2E86DE', 'this is', 'a fish'),
        V('Why', '\u{1F914}', '#C0392B', 'why', 'would you')],
      quiz: [Q('\u{1F41F} ➡️ \u{1F4E6}', ['⏲️', '3 minutes'], ['⏲️', '10 minutes'], ['\u{1F525}', 'Until it beeps']),
        Q('\u{1F443} \u{1F41F} \u{1F3E2}', ['\u{1F56F}️', 'Light a candle'], ['\u{1F3C3}', 'Run'], ['\u{1F4E3}', 'Blame Gary'])],
      right: { icon: '\u{1F6AB}', label: 'No fish' }
    },
    lifting: {
      name: 'Lifting Boxes With Your Knees', by: 'Gary', icon: '\u{1F4E6}', rating: '★★★☆☆', optional: true, reward: 'send',
      videos: [V('Knees', '\u{1F9B5}', '#27AE60', 'these are', 'knees'), V('Box', '\u{1F4E6}', '#7D6608', 'this is', 'a box'),
        V('Lift', '⬆️\u{1F4E6}', '#D35400', 'lift', 'with knees', 9)],
      quiz: [Q('\u{1F4E6} ⬆️', ['\u{1F9B4}', 'Use your back'], ['\u{1F918}', 'Use your teeth'], ['\u{1F4E3}', 'Report it to HR'])],
      right: { icon: '\u{1F9B5}', label: 'Use your knees' }
    },
    // Josh, Nov 8: the Snip hotkey (Ctrl+Shift+S) is hidden in a course dedicated to Snip; Gary's "psst" line shows it
    // on question 2, and finishing the course sends the tip.
    snip: {
      name: 'Screenshots: Pictures of Your Screen', by: 'Gary', icon: '✂️', rating: '★★★★☆ (2 reviews: Gary, Gary)', optional: true, reward: 'snipkey', hidden: 1,
      videos: [V('This Is Your Screen', '\u{1F5A5}️', '#2E86DE', 'this is', 'your screen'), V('Scissors', '✂️', '#C0392B', 'cut', 'carefully'),
        V('A Picture of a Picture', '\u{1F5BC}️', '#8E44AD', 'snip', 'the chart'), V('Paste', '\u{1F4CB}', '#27AE60', 'Ctrl+V or', 'right-click ▸ Paste')],
      quiz: [Q('\u{1F4CA} ➡️ \u{1F9D1}‍\u{1F4BC}', ['\u{1F5A8}️', 'Print it'], ['\u{1F4F8}', 'Photo it with your phone'], ['\u{1F4E0}', 'Fax it']),
        Q('\u{1F5A5}️ ✂️ ❓', ['✂️', 'Cut the monitor'], ['\u{1F4CF}', 'Measure it'], ['\u{1F58D}️', 'Trace it'])],
      right: { icon: '✂️', label: 'Snip it' }
    },
    // Dale's forgotten course (Josh, Dec 22-24): nobody mentions it, it's just there towards the bottom. Its
    // certificate has a button that unlocks Dale's IT_Inventory folder in SharePit (js/apps/sharepit.js).
    inventory: {
      name: 'Handling and Updating the Inventory', by: 'IT', icon: '\u{1F5C3}️', rating: 'No reviews yet', optional: true, access: true,
      videos: [V('What We Have', '\u{1F4BB}', '#566573', 'count', 'the laptops'), V('Who Has It', '\u{1F9D1}‍\u{1F4BB}', '#2E86DE', 'write down', 'who has it'),
        V('Update the Sheet', '\u{1F4CB}', '#27AE60', 'update', 'the sheet')],
      quiz: [Q('\u{1F4BB} ➡️ \u{1F9D1}‍\u{1F4BC}', ['\u{1F937}', 'Hope for the best'], ['\u{1F9E0}', 'Remember it'], ['\u{1F4E3}', 'Report it to HR']),
        Q('\u{1F5A5}️ \u{1F4A5}', ['\u{1F9F9}', 'Hide it'], ['\u{1F381}', 'Gift it to Gary'], ['\u{1F6B6}', 'Walk away'])],
      right: { icon: '\u{1F4CB}', label: 'Update the sheet' }
    },
    fun: {
      name: 'Mandatory Fun 201', by: 'HR', icon: '\u{1F389}', rating: '★★★★★ (required rating)', optional: true, reward: 'minimize', prereq: 'Mandatory Fun 101 (not offered)',
      videos: [V('Fun', '\u{1F389}', '#E67E22', 'fun', 'is mandatory'), V('Smiling', '\u{1F642}', '#2E86DE', 'smile', 'more'),
        V('Fun Is Now Over', '⏰', '#566573', 'back', 'to work')],
      quiz: [Q('\u{1F389} \u{1F610}', ['\u{1F610}', 'Neutral face'], ['\u{1F62D}', 'Cry'], ['\u{1F3C3}', 'Leave'])],
      right: { icon: '\u{1F642}', label: 'Smile' }
    }
  };
  // Assigned by HR when you spam the Boss (Work.etiquette). Only listed once assigned.
  COURSES.etiquette = {
    name: 'Reply Etiquette', by: 'HR', icon: '\u{1F4AC}', rating: '★★☆☆☆', assignedOnly: true,
    videos: [V('One Message Is Enough', '1️⃣', '#2E86DE', 'one', 'message'), V('Wait For an Answer', '⏳', '#27AE60', 'wait', 'for it'),
      V('Your Manager Has Feelings', '\u{1F610}', '#C0392B', 'feelings', 'exist')],
    quiz: [Q('\u{1F4AC}\u{1F4AC}\u{1F4AC}\u{1F4AC} \u{1F610}', ['\u{1F4AC}', 'One more'], ['\u{1F4E3}', 'ALL CAPS'], ['\u{1F4DE}', 'Call them']),
      Q('\u{1F44D} ⏳', ['\u{1F44D}', 'Thumbs up again'], ['❓', 'Ask "?"'], ['\u{1F4E8}', 'Email it too'])],
    right: { icon: '⏳', label: 'Wait' }
  };
  const ORDER = ['hr', 'security', 'snip', 'chair', 'staple', 'replyall', 'microwave', 'lifting', 'inventory', 'fun', 'etiquette'];

  // required: courses you have to do (with a due time); completed: done courses; course: the one open (null = catalog).
  const st = { required: [], completed: {}, course: null, step: 0, progress: 0, playing: false, quiz: 0, lastInput: performance.now(), locked: false, bonus: null };
  const C = () => COURSES[st.course] || COURSES.hr;
  const isDone = id => !!st.completed[id];
  let rootEl = null, iv = null, voiceT = 0;

  function reset() { Object.assign(st, { step: 0, progress: 0, playing: false, quiz: 0, locked: false, bonus: null }); }
  function assign(course = 'hr') { if (!st.required.includes(course)) st.required.push(course); Game.emit('training'); if (rootEl && rootEl.isConnected) render(); }
  // The annual refresher. It's the same course. It's been a week.
  function again(course = 'hr') {
    delete st.completed[course];
    if (!st.required.includes(course)) st.required.push(course);
    if (st.course === course) reset();
    Game.emit('training');
    if (rootEl && rootEl.isConnected) render();
  }
  function open(id) { st.course = id; reset(); poke(); Sound.click(); render(); }

  function build(root) {
    rootEl = root;
    root.addEventListener('pointerdown', poke, true);
    root.addEventListener('keydown', poke, true);
    poke();
    render();
    if (!iv) iv = setInterval(tick, 250);
  }
  function poke() { st.lastInput = performance.now(); }

  function tick() {
    if (!rootEl || !rootEl.isConnected) { clearInterval(iv); iv = null; st.playing = false; return; }
    if (!st.course || isDone(st.course) || st.locked || Game.over || Game.paused) { if (Game.paused) st.lastInput += 250; return; }
    if (st.step < C().videos.length && st.playing) {
      const v = C().videos[st.step];
      st.progress = Math.min(1, st.progress + 0.25 / v.secs);
      if (performance.now() - voiceT > 2200 && OS.isVisible('training')) { voiceT = performance.now(); Sound.speak(C().by === 'Gary' ? 'lee' : 'hr', { syllables: 5, vol: 0.06 }); }
      if (st.progress >= 1) { st.playing = false; Sound.ding(); render(); }
      else drawProgress();
    }
    // Idle keeps counting while you work elsewhere: that's the joke.
    if (performance.now() - st.lastInput > IDLE_SECONDS * 1000) timeout();
  }

  function timeout() {
    st.locked = true;
    st.playing = false;
    Game.stat('trainingTimeouts');
    Sound.error();
    OS.flashTab('training');
    if (st.step < C().videos.length) st.progress = 0;           // back to the start of this video
    render();
  }
  function resume() { if (!st.locked) return; Sound.click(); st.locked = false; poke(); render(); }

  function drawProgress() {
    const bar = rootEl && rootEl.querySelector('.lz-bar i');
    if (bar) bar.style.width = st.progress * 100 + '%';
    const t = rootEl && rootEl.querySelector('.lz-time');
    if (t && st.course && st.step < C().videos.length) { const v = C().videos[st.step]; t.textContent = `0:${String(Math.floor(st.progress * v.secs)).padStart(2, '0')} / 0:${String(v.secs).padStart(2, '0')}`; }
  }

  const secs = c => c.videos.reduce((s, v) => s + v.secs, 0);
  function catalogHtml() {
    const due = ORDER.filter(id => st.required.includes(id) && !isDone(id));
    return `<div class="lz-cat"><div class="lz-cat-head">${due.length ? `⚠️ You have <b>${due.length}</b> required course${due.length > 1 ? 's' : ''} due today.` : '✔ Nothing due. (There is always more to learn.)'}</div>
      <div class="lz-cards">${ORDER.filter(id => !COURSES[id].assignedOnly || st.required.includes(id)).map(id => {
        const c = COURSES[id], req = st.required.includes(id), done = isDone(id);
        const tag = done ? '<span class="lz-tag ok">✔ Completed</span>' : req ? '<span class="lz-tag req">Required • due 4:00 PM</span>' : '<span class="lz-tag opt">Optional</span>';
        return `<button class="lz-card${req && !done ? ' req' : ''}" data-course="${id}"><span class="lz-ci">${c.icon}</span>
          <span class="lz-cn"><b>${c.name}</b><small>Instructor: ${c.by} • ${c.videos.length} videos • 0:${String(secs(c)).padStart(2, '0')}${c.prereq ? ' • Prerequisite: ' + c.prereq : ''}</small>
          <small class="lz-stars">${c.rating}</small></span>${tag}</button>`;
      }).join('')}</div></div>`;
  }

  function render() {
    if (!rootEl || !rootEl.isConnected) return;
    if (!st.course) {
      rootEl.innerHTML = `<div class="lz-app"><div class="lz-head"><b>LearnZone</b> Course catalog <span class="sp"></span></div><div class="lz-body lz-one">${catalogHtml()}</div></div>`;
      rootEl.querySelectorAll('[data-course]').forEach(b => b.addEventListener('click', () => open(b.dataset.course)));
      return;
    }
    const c = C(), done = isDone(st.course);
    const side = c.videos.map((v, i) => `<div class="lz-mod ${done || i < st.step ? 'done' : i === st.step ? 'cur' : ''}">${done || i < st.step ? '✔' : i + 1}. ${v.title}</div>`).join('') +
      `<div class="lz-mod ${st.step === c.videos.length && !done ? 'cur' : done ? 'done' : ''}">${done ? '✔' : '✎'} Knowledge Check</div>`;
    let main;
    if (done) {
      main = `<div class="lz-cert"><div class="lz-cert-t">Certificate of Completion</div><div class="lz-cert-n">You</div>
        <div>has completed <b>${c.name}</b></div><div class="lz-seal">\u{1F3C5}</div>
        ${c.access ? `<button class="bevel-btn lz-access" data-access>${Game.stats.daleDay ? 'Open IT_Inventory ▸' : 'Get access to IT_Inventory ▸'}</button>` : ''}
</div>`;
    } else if (st.step < c.videos.length) {
      const v = c.videos[st.step];
      const ended = st.progress >= 1;
      main = `<div class="lz-video" style="--bg:${v.bg}">
          <div class="lz-art">${v.art}</div><div class="lz-cap">${Comms.bodyHtml([[60, v.words[0], 50, v.words[1], 40]], { chat: true })}</div>
          ${!st.playing && !ended ? '<button class="lz-play" data-play>▶</button>' : ''}
          ${st.locked ? '<div class="lz-locked"><div>⏱ <b>Your session has timed out.</b><br><small>For your security, the video will restart.</small></div><button class="bevel-btn lz-resume" data-resume>Resume</button></div>' : ''}
        </div>
        <div class="lz-controls"><button class="lz-pp${!st.playing && !ended ? ' lz-glow' : ''}" data-pp title="${st.playing ? 'Pause' : 'Play'}">${st.playing ? '⏸' : '▶'}</button><div class="lz-bar" title="Seeking is disabled for this course"><i></i></div><span class="lz-time"></span></div>
        <div class="lz-nav"><span class="lz-req">⚠ Required. You must watch the entire video.</span><button class="bevel-btn lz-next" data-next ${ended ? '' : 'disabled'}>Next ▶</button></div>`;
    } else {
      const q = c.quiz[st.quiz];
      const opts = q.answers.concat([c.right]);
      const order = [0, 1, 2, 3].sort((a, b) => ((a * 7 + st.quiz * 3) % 4) - ((b * 7 + st.quiz * 3) % 4));
      // Gary hid a message in one question of some of his courses (`hidden` = which question; Josh, Nov 6): a line
      // typed in invisible text, found by hovering over the odd gap or selecting it. A lone "-G" hints it's there.
      const tip = c.hidden === st.quiz && typeof Tips !== 'undefined' && Tips.TIPS.find(t => t.id === c.reward);
      const secret = tip ? `<div class="lz-hidden" data-hidden>psst: ${tip.title} (${tip.where}) \u{1F440} -G</div><div class="lz-g">-G</div>` : '';
      main = `<div class="lz-quiz"><div class="lz-qn">Question ${st.quiz + 1} of ${c.quiz.length}</div>
        <div class="lz-scene">${q.scene}</div>${secret}<div class="lz-ask">❓</div>
        <div class="lz-ans">${order.map(i => `<button class="lz-a" data-a="${i}"><span>${opts[i].icon}</span>${opts[i].label}</button>`).join('')}</div>
        <div class="lz-fb" data-fb></div></div>`;
    }
    const req = st.required.includes(st.course) && !done;
    rootEl.innerHTML = `<div class="lz-app"><div class="lz-head"><button class="bevel-btn lz-back" data-back>◀ Catalog</button> <b>LearnZone</b> ${c.name} <span class="sp"></span>
      ${req ? '<span class="lz-due">Due today 4:00 PM</span>' : c.optional ? '<span class="lz-due opt">Optional</span>' : ''}</div><div class="lz-body"><div class="lz-side">${side}</div><div class="lz-main">${main}</div></div></div>`;
    drawProgress();
    rootEl.querySelector('[data-back]').addEventListener('click', () => {
      Sound.click();
      if (!done && (st.step > 0 || st.progress > 0)) Game.stat('trainingAbandoned');     // progress is not saved
      st.course = null; reset(); render();
    });
    const acc = rootEl.querySelector('[data-access]');
    if (acc) acc.addEventListener('click', () => { Sound.unlock(); Sound.click(); SharePitApp.unlockDale(); render(); });
    const res = rootEl.querySelector('[data-resume]');
    if (res) res.addEventListener('click', resume);
    const play = rootEl.querySelector('[data-play]');
    if (play) play.addEventListener('click', () => { Sound.unlock(); Sound.click(); st.playing = true; render(); });
    // The small ▶ / ⏸ under the video plays and pauses too (Josh, Nov 8: it did nothing).
    const pp = rootEl.querySelector('[data-pp]');
    if (pp) pp.addEventListener('click', () => {
      if (st.locked || st.progress >= 1) { Sound.error(); return; }
      Sound.unlock(); Sound.click(); st.playing = !st.playing; render();
    });
    const next = rootEl.querySelector('[data-next]');
    if (next) next.addEventListener('click', () => {
      if (next.disabled) return;
      Sound.click();
      st.step++; st.progress = 0; st.playing = st.step < c.videos.length;
      Game.stat('trainingVideos');
      render();
    });
    rootEl.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => answer(+b.dataset.a)));
    // Found it: hover over the hidden line for a moment, or select it.
    const hid = rootEl.querySelector('[data-hidden]');
    if (hid) {
      let t = 0;
      hid.addEventListener('pointerenter', () => { t = setTimeout(() => foundIt(hid), 500); });
      hid.addEventListener('pointerleave', () => clearTimeout(t));
      hid.addEventListener('pointerup', () => { const s = getSelection(); if (s && !s.isCollapsed && hid.contains(s.anchorNode)) foundIt(hid); });
    }
    rootEl.querySelectorAll('.lz-bar').forEach(b => b.addEventListener('click', () => { Sound.error(); Game.stat('seekAttempts'); }));
  }

  function answer(i) {
    const c = C(), q = c.quiz[st.quiz];
    const opts = q.answers.concat([c.right]);
    const fb = rootEl.querySelector('[data-fb]');
    if (opts[i] === c.right) {
      Sound.ping(st.quiz * 2);
      st.quiz++;
      if (st.quiz >= c.quiz.length) return finish();
      render();
    } else {
      Sound.error();
      Game.stat('quizWrong');
      fb.innerHTML = `✖ Incorrect. The correct answer is <b>${c.right.icon} ${c.right.label}</b>.`;
    }
  }

  function foundIt(el) {
    el.classList.add('found');
    const id = st.course, c = C();
    st.found = st.found || {};
    if (st.found[id]) return;
    st.found[id] = true;
    Game.stat('garyMessagesFound');
    const tip = Tips.TIPS.find(t => t.id === c.reward);
    if (tip && !Tips.state.sent.includes(tip.id)) setTimeout(() => { if (!Game.over) Tips.send(tip, 'found'); }, 1500);
    else setTimeout(() => { if (!Game.over) Comms.quack('gary', [['\u{1F60F}', 'you found', 'my message']]); }, 1500);
  }

  function finish() {
    const id = st.course, c = C();
    st.completed[id] = true;
    Sound.chime();
    Game.emit('training');                                   // the monitor's training sticky peels off when nothing is due
    if (id === 'security') {
      Game.stat('securityDone');
      Game.adjust('synergy', 5, 'secure!');
      Comms.email({ from: 'it', subj: 'Security Awareness: complete \u{1F6E1}️', body: [['congratulations', 60], ['you are now', 'secure', '\u{1F512}'], [70, 'please do not', 'click anything', 40]] });
    } else if (id === 'hr') {
      Game.stat('trainingDone');
      Game.adjust('synergy', 8, 'compliant!');
      Comms.email({ from: 'hr', subj: 'Training complete \u{1F389}', body: [['congratulations', 60], [80, 'certificate', 50], ['you are', 'compliant', 40]] });
    } else {
      // An optional course (one of Gary's), all the way to the end. No tip on the certificate (Josh, Nov 6): Gary
      // pings you in Quack, amazed you actually did his training, with a tip (its own, or any one you don't have yet).
      Game.stat('optionalCourses');
      if (st.required.some(r => !isDone(r))) Comms.email({ from: 'hr', subj: 'LearnZone: wrong course', body: [['the course', 'you completed', 'is not', 'the required one', 40], [70, 'still due:', '4:00 PM', 40]] });
      if (typeof Tips !== 'undefined' && !c.access) {          // not Dale's: it isn't Gary's course, so Gary says nothing
        const found = st.found && st.found[id];
        const tip = Tips.TIPS.find(t => t.id === c.reward && !Tips.state.sent.includes(t.id)) || Tips.TIPS.find(t => !Tips.state.sent.includes(t.id));
        if (found) setTimeout(() => { if (!Game.over) Comms.quack('gary', [['you actually', 'did my training?!', '\u{1F92F}'], ['AND found', 'my message', '\u{1F60F}']]); }, 3500);
        else if (tip) { Game.stat('trainingTips'); setTimeout(() => { if (!Game.over) Tips.send(tip, c.hidden != null ? 'missed' : 'course'); }, 3500); }
      }
    }
    render();
  }

  // Older saves had one course (done / course); move them to the catalog format.
  function load(d) {
    if (!d.required) d = { required: d.assigned ? [d.course || 'hr'] : [], completed: d.done ? { [d.course || 'hr']: true } : {}, course: null };
    Object.assign(st, d, { playing: false, locked: false, lastInput: performance.now() });
  }

  return {
    dump: () => JSON.parse(JSON.stringify(st)), load,
    id: 'training', title: 'Training', windowTitle: 'LearnZone - Mandatory Training', iconSvg: ICON,
    width: 780, height: 520, x: 250, y: 70, build, assign, again,
    // Required courses still due (for the sticky note on the monitor).
    due: () => st.required.filter(id => !isDone(id) && COURSES[id]).map(id => ({ id, name: COURSES[id].name })),
    // g4ry's "spam" attachment: the open course (or the first one due) is complete in 0:04 (js/security.js).
    hack() {
      const id = (st.course && !isDone(st.course)) ? st.course : st.required.find(r => !isDone(r)) || 'hr';
      st.course = id; reset(); finish();
    },
    get course() { return st.course; },
    get done() { return isDone('hr'); }
  };
})();
