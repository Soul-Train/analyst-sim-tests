// Day 0: the job interview, as a video call. Nothing here is a quiz; it's just the call, and the call happens to
// need everything the job needs. Instead of hints, only the piece you need right now is lit; the rest is dark.
//   0. an incoming call on a black screen: click the green phone to answer
//   1. the interviewer (HR's cartoon head) is on camera; yours is off. They type in the chat: answer with a quick reply
//   2. "can you hear me?": unmute yourself
//   3. "turn on your camera?": the camera button; your own cartoon head appears in your tile (Josh, Dec 4)
//   4. "answer with these": the meeting buttons (match the icon in their bubble)
//   5. "can you send your resume?": the Attach button in the chat opens your own computer: one resume, four embarrassing files
//      (the wrong one gets posted; she reacts; she asks again)
//   6. a file in the chat: download it, Open it, click the red cells (the spreadsheet test)
// Then "you're hired", the promises float up, the offer letter (js/offer.js: read the fine print, sign with the mouse),
// hard cut to Monday.
const Interview = (() => {
  let autoWant = null;
  const sleep = ms => new Promise(r => { let left = ms; const t = () => { if (!Game.paused) left -= 100; if (left <= 0) r(); else setTimeout(t, 100); }; setTimeout(t, 100); });
  const bubble = lines => Comms.bodyHtml(lines, { chat: true });
  // The same four answers as every meeting at work. The interviewer's bubble shows which one they want.
  const CANNED = [
    { icon: '\u{1F4A1}', say: 'Great point!' },
    { icon: '\u{1F504}', say: 'Let me circle back' },
    { icon: '\u{1F507}', say: 'Sorry, I was on mute' },
    { icon: '\u{1F4CB}', say: 'Happy to take that!' }
  ];

  // A plain phone handset (drawn, so it's never an emoji in the wrong color). Green = answer, red = decline.
  // You, as drawn in every call at work (js/apps/meeting.js YOU): keep the two in step.
  const YOU = { name: 'You', color: '#5A8F5A', skin: '#F1C79B', hair: '#3B2A1A' };
  // The interviewer's head width; their speech bubble sits just above it (css/interview.css .iv-them ~ .iv-bub, keep in step).
  const THEM_SIZE = 300;
  const PHONE = `<svg viewBox="0 0 24 24" width="40" height="40"><path fill="currentColor" d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>`;

  function run() {
    return new Promise(finish => {
      const el = document.createElement('div');
      el.id = 'interview';
      el.className = 'ringing';
      el.innerHTML = `
        <div class="iv-ring" data-ring>
          <div class="iv-ring-card">
            <div class="iv-ring-ico">\u{1F4F9}</div>
            <div class="iv-ring-t">Incoming call</div>
            <div class="iv-ring-s">Interview: Junior Analyst I<br><small>Synergex HR</small></div>
            <div class="iv-ring-btns"><button class="iv-dec" data-dec title="Decline">${PHONE}</button><button class="iv-ans" data-ans title="Answer">${PHONE}</button></div>
          </div>
        </div>
        <div class="iv-top"><b>\u{1F4F9} Interview: Junior Analyst I</b><span class="iv-rec">● REC</span><span class="iv-sp"></span><span class="iv-note" data-note></span></div>
        <div class="iv-body">
          <div class="iv-stage gz" data-z="stage">
            <div class="iv-them"><div class="iv-head" data-thead>${UI.head(Comms.person('hr'), { size: THEM_SIZE })}</div>
              <div class="iv-name">Interviewer (HR) <span data-tmic>\u{1F3A4}</span></div><div class="iv-bub" data-bub hidden></div></div>
            <div class="iv-you" data-you><div class="iv-black small" data-ycam>\u{1F4F7}<small>Camera off</small></div>
              <div class="iv-name">You <span data-ymic>\u{1F507}</span></div><div class="iv-bub mine" data-ybub hidden></div></div>
            <div class="win bevel-out iv-gwin gz" data-z="grid" data-gwin hidden>
              <div class="titlebar"><span class="t-text">Grid - candidate_test.grid</span></div><div class="iv-gbody" data-gbody></div></div>
          </div>
          <div class="iv-chatp gz" data-z="chat">
            <div class="iv-chead">\u{1F4AC} Chat</div>
            <div class="iv-chat" data-chat></div>
            <div class="iv-qr gz" data-z="qr" data-qr>${[['yes', '\u{1F44D} Yes'], ['no', '\u{1F44E} No'], ['onit', '⏳ On it'], ['what', '❓ What?']].map(([k, l]) => `<button class="bevel-btn" data-r="${k}">${l}</button>`).join('')}</div>
            <div class="iv-attrow gz" data-z="clip"><button class="bevel-btn iv-clip" data-clip title="Attach a file">${UI.ATTACH} Attach</button></div>
          </div>
        </div>
        <div class="iv-bar">
          <button class="iv-mic muted gz" data-z="mic" data-mic>\u{1F507} Unmute</button>
          <button class="iv-cam gz" data-z="cam" data-cam>\u{1F4F7} Start video</button>
          <span class="iv-sep"></span>
          <span class="iv-cans gz" data-z="canned">${CANNED.map((c, i) => `<button class="iv-canned" data-say="${i}" title="${c.say}">${c.icon}<span>${c.say}</span></button>`).join('')}</span>
          <span class="iv-sp"></span>
          <button class="iv-leave" data-leave>Leave</button>
        </div>
        <div class="iv-cut" data-cut hidden></div>`;
      OS.stage.appendChild(el);
      const $ = s => el.querySelector(s);
      const bub = $('[data-bub]'), ybub = $('[data-ybub]'), chat = $('[data-chat]');
      let muted = true, want = null, answered = null, onUnmute = null, onCam = null;

      // ---------- the spotlight: only the zones in `on` are lit; everything else is dark and doesn't respond ----------
      function light(...on) {
        el.classList.add('guide');
        el.querySelectorAll('.gz').forEach(z => z.classList.toggle('lit', on.includes(z.dataset.z)));
      }

      // ---------- the call ----------
      // The interviewer on camera (HR's cartoon head, mouth open while talking) with a speech bubble above.
      const themHead = talking => { $('[data-thead]').innerHTML = UI.head(Comms.person('hr'), { size: THEM_SIZE, talking }); };
      async function say(lines, { question = false, ms = 1500 } = {}) {
        bub.hidden = false;
        bub.innerHTML = bubble(lines);
        bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop');
        $('[data-tmic]').classList.add('talk'); themHead(true);
        const d = Sound.speak('hr', { syllables: 7, question, mood: 1, vol: 0.13 }) || 1;
        await sleep(Math.max(ms, d * 1000));
        $('[data-tmic]').classList.remove('talk'); themHead(false);
      }
      function note(t) {
        const n = $('[data-note]'); n.textContent = t; n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash');
        clearTimeout(n._t); n._t = setTimeout(() => { n.textContent = ''; }, 4000);
      }
      function youSay(html) { ybub.hidden = false; ybub.innerHTML = html; clearTimeout(ybub._t); ybub._t = setTimeout(() => { ybub.hidden = true; }, 2200); }
      function drawMic() {
        const b = $('[data-mic]');
        b.classList.toggle('muted', muted);
        b.innerHTML = muted ? '\u{1F507} Unmute' : '\u{1F3A4} Mute';
        $('[data-ymic]').textContent = muted ? '\u{1F507}' : '\u{1F3A4}';
      }
      $('[data-mic]').addEventListener('click', () => {
        muted = !muted; muted ? Sound.muteBoop() : Sound.unmuteBip(); drawMic();
        if (!muted && onUnmute) { const f = onUnmute; onUnmute = null; f(); }
      });
      // Your camera works (Josh, Dec 4): your own cartoon head (the same one as in every call at work) fills your tile.
      let camOn = false;
      $('[data-cam]').addEventListener('click', () => {
        Sound.click();
        camOn = !camOn;
        const c = $('[data-ycam]');
        c.className = camOn ? 'iv-head' : 'iv-black small';
        c.innerHTML = camOn ? UI.head(YOU, { size: 120 }) : '\u{1F4F7}<small>Camera off</small>';
        $('[data-cam]').innerHTML = camOn ? '\u{1F4F7} Stop video' : '\u{1F4F7} Start video';
        if (onCam) { const f = onCam; onCam = null; f(); }
      });
      $('[data-leave]').addEventListener('click', () => { Sound.error(); note('Leaving your own interview is a bold move. Maybe not.'); });

      // The interviewer asks; the bubble's icon says which answer they want. Resolves on the right answer, unmuted.
      function callout(c, lines) {
        want = c; autoWant = c;
        el.classList.add('callout');
        say([lines.concat([c.icon])], { question: true });
        return new Promise(r => { answered = r; });
      }
      // Spamming a reaction (Josh, Nov 7: the interviewer's voice overlapped itself): while the interviewer is
      // answering one, more clicks are ignored, and your own voice doesn't stack either.
      let fussing = false, youAt = 0;
      el.querySelectorAll('[data-say]').forEach(b => b.addEventListener('click', async () => {
        const c = CANNED[+b.dataset.say];
        if (fussing) return;
        if (muted) {                                         // the classic
          Sound.error(); youSay('<i>(muted)</i>');
          fussing = true;
          await say([['...hello?', '\u{1F507}']], { ms: 900 });
          fussing = false;
          return;
        }
        if (performance.now() - youAt > 700) { youAt = performance.now(); Sound.speak('lee', { syllables: 3, vol: 0.16 }); }
        youSay(`${c.icon} ${c.say}`);
        if (!want) return;
        if (c !== want) { fussing = true; await say([['\u{1F928}', 'the', want.icon, 'one', '\u{1F642}']], { ms: 900 }); fussing = false; return; }
        want = null;
        el.classList.remove('callout');
        Sound.chime();
        const r = answered; answered = null;
        await sleep(500);
        r();
      }));

      // ---------- the chat ----------
      function msg(html, mine = false) {
        chat.insertAdjacentHTML('beforeend', `<div class="iv-msg${mine ? ' mine' : ''}">${mine ? '' : '<b>Interviewer</b>'}${html}</div>`);
        chat.scrollTop = chat.scrollHeight;
        return chat.lastElementChild;
      }
      async function typeMsg(lines, pause = 900) {
        const t = msg('<i class="iv-typing">typing…</i>');
        await sleep(pause);
        t.innerHTML = '<b>Interviewer</b>' + bubble(lines);
        Sound.click();
        chat.scrollTop = chat.scrollHeight;
      }
      function chatReply() {
        const qr = $('[data-qr]');
        return new Promise(done => qr.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
          if (!qr.classList.contains('lit')) return;
          Sound.whoosh();
          qr.querySelectorAll('[data-r]').forEach(x => { x.onclick = null; });
          msg(b.textContent, true);
          done(b.dataset.r);
        }));
      }
      // A file in the chat: click to download, then Open.
      function chatFile() {
        return new Promise(done => {
          const m = msg(`<div class="iv-att" data-att>${Files.ICON.xlsx}<span>candidate_test.grid<small>12 KB • click to download</small></span></div>`);
          const att = m.querySelector('[data-att]');
          att.addEventListener('click', () => {
            if (att.classList.contains('busy')) return;
            att.classList.add('busy');
            Sound.click();
            att.querySelector('small').innerHTML = '<span class="iv-prog"><i></i></span>';
            const bar = att.querySelector('.iv-prog i');
            let p = 0;
            const iv = setInterval(() => {
              p += 12; bar.style.width = Math.min(100, p) + '%';
              if (p < 100) return;
              clearInterval(iv);
              Sound.pop();
              att.querySelector('small').innerHTML = '✔ Downloaded';
              att.insertAdjacentHTML('afterend', '<button class="bevel-btn iv-open" data-open>\u{1F4C2} Open</button>');
              chat.scrollTop = chat.scrollHeight;              // the Open button must be on screen, not below the fold
              done(m.querySelector('[data-open]'));
            }, 120);
          }, { once: true });
        });
      }

      // ---------- "can you send your resume?": the paperclip, and your own very personal computer ----------
      // Only one file is the resume. The others are embarrassing; each one gets posted in the chat anyway.
      const MY_FILES = [
        { name: 'interview_cheat_sheet.txt', icon: Files.ICON.list, size: '2 KB', react: [['\u{1F633}', 'is that', 'a cheat sheet?']] },
        { name: 'angry_letter_to_old_boss_DONT_SEND.txt', icon: Files.ICON.list, size: '9 KB', react: [['\u{1F62C}', 'oh', 40], ['that one', 'was not', 'for me', 40]] },
        { name: 'Resume_FINAL_v3.txt', icon: Files.ICON.list, size: '4 KB', resume: true },
        { name: 'me_crying_in_the_car.png', icon: Files.ICON.png, size: '1.2 MB', react: [['\u{1F633}', 'are you', 'ok?', 40]] },
        { name: 'rejection_letters (47).zip', icon: Files.ICON.folder, size: '47 KB', react: [['\u{1F61F}', '...47?', 40]] }
      ];
      function sendResume() {
        return new Promise(done => {
          const clip = $('[data-clip]');
          clip.onclick = () => {
            if (!clip.closest('.gz').classList.contains('lit') || el.querySelector('.iv-picker')) return;
            Sound.click();
            const p = document.createElement('div');
            p.className = 'win bevel-out iv-picker';
            p.innerHTML = `<div class="titlebar"><span class="t-text">Attach file - My Computer</span><button class="b-close" data-x>X</button></div>
              <div class="iv-plist bevel-in">${MY_FILES.map((f, i) => `<div class="iv-prow" data-i="${i}">${f.icon}<span>${Comms.esc(f.name)}</span><small>${f.size}</small></div>`).join('')}</div>`;
            el.appendChild(p);
            p.querySelector('[data-x]').addEventListener('click', () => { Sound.click(); p.remove(); });
            p.querySelectorAll('[data-i]').forEach(row => row.addEventListener('click', async () => {
              const f = MY_FILES[+row.dataset.i];
              p.remove();
              Sound.whoosh();
              msg(`<div class="iv-att sent">${f.icon}<span>${Comms.esc(f.name)}<small>${f.size}</small></span></div>`, true);
              if (f.resume) { Game.stat('interviewResume'); done(); return; }
              // The wrong file: she saw it. Everyone saw it.
              Game.stat('interviewOops');
              Sound.error();
              light('stage', 'chat');
              await sleep(700);
              await say(f.react, { ms: 1400 });
              await sleep(300);
              await typeMsg([['um', 40], ['your', 'resume?', '\u{1F4C4}']], 800);
              light('stage', 'chat', 'clip');
            }));
          };
        });
      }

      // ---------- the spreadsheet test: nothing but red cells ----------
      function gridTest() {
        return new Promise(done => {
          const rows = [['Ana Ruiz', 'Sales', '12'], ['Ben Cho', ['N/A', 'IT'], '7'], [['', 'Cara Diaz'], 'HR', '9'], ['Dev Patel', 'Sales', ['1O', '10']]];
          $('[data-gbody]').innerHTML = `<table class="iv-grid"><tr><th></th><th>Name</th><th>Dept</th><th>Qty</th></tr>
            ${rows.map((r, i) => `<tr><td class="rn">${i + 2}</td>${r.map(c => Array.isArray(c)
              ? `<td class="dirty" data-fix="${c[1]}">${c[0] || '&nbsp;'}</td>` : `<td>${c}</td>`).join('')}</tr>`).join('')}</table>
            <div class="iv-hint">Click the red cells to fix them. Problems left: <b data-left>3</b></div>`;
          $('[data-gwin]').hidden = false;
          Sound.thunk();
          let left = 3;
          $('[data-gbody]').querySelectorAll('td.dirty').forEach(td => td.addEventListener('click', () => {
            if (!td.classList.contains('dirty')) return;
            td.classList.remove('dirty'); td.classList.add('fixed');
            td.textContent = td.dataset.fix;
            Sound.ping(3 - left);
            $('[data-left]').textContent = --left;
            if (left === 0) { Sound.chime(); setTimeout(done, 500); }
          }));
        });
      }

      // ---------- you're hired, the promises, the hard cut ----------
      async function hired() {
        light('stage', 'chat');
        msg('<div class="iv-big">\u{1F389} you\'re hired!! \u{1F389}</div><div class="iv-sub">\u{1F4DD} one last thing: sign your offer letter</div>');
        await say([["you're", 'hired!', '\u{1F91D}', '\u{1F389}'], ['HR will send', 'your offer letter', '✍️', 'sign it!']], { ms: 2200 });
        const promises = ['Machine learning!', 'Strategic insights!', 'Remote Fridays!', 'Your own team!'];
        for (let i = 0; i < promises.length; i++) {
          await sleep(750);
          el.insertAdjacentHTML('beforeend', `<div class="iv-promise" style="left:${[8, 40, 14, 44][i]}%;top:${[56, 52, 30, 26][i]}%;--c:${['#ff4fa3', '#2fa8e8', '#2fbf6a', '#8a5bff'][i]}">${promises[i]}</div>`);
          Sound.meterUp();
        }
        await sleep(2300);
        await Offer.run();                                  // the screen goes black: the offer letter, sign with the mouse
        // The letter faded to black: one more second of black (Josh, Nov 7), then the hard cut to Monday.
        const cut = $('[data-cut]');
        cut.hidden = false;
        cut.innerHTML = '';
        await sleep(1000);
        cut.innerHTML = '<div class="pd-big">Monday.</div><div class="pd-sub">9:00 AM. Your new desk.</div>';
        Sound.thunk();
        await sleep(2400);
      }

      // ---------- 0. the incoming call (after a moment of black screen) ----------
      const answer = () => new Promise(async r => {
        await sleep(1800);
        $('.iv-ring-card').classList.add('show');
        const ring = setInterval(() => { if (!Game.paused) Sound.ring ? Sound.ring() : Sound.ding(); }, 1600);
        Sound.ring ? Sound.ring() : Sound.ding();
        $('[data-dec]').addEventListener('click', () => { Sound.error(); $('[data-dec]').title = "It's your job interview."; $('.iv-ring-s small').textContent = "(it's your job interview)"; });
        $('[data-ans]').addEventListener('click', () => { clearInterval(ring); Sound.unlock(); Sound.chime(); r(); }, { once: true });
      });

      (async () => {
        Game.stat('interviews');
        await answer();
        el.classList.remove('ringing');
        light();
        note('Connecting...');
        await sleep(1600);
        // It's an interview: everything is asked as a question. The questions just happen to teach the job.
        // 1. The chat: both cameras are black, so they type first.
        light('chat');
        await sleep(500);
        await typeMsg([['hi!', '\u{1F44B}', "I'm from HR"]], 900);
        await sleep(400);
        await typeMsg([['can you', 'see this?']], 900);
        await sleep(500);
        light('chat', 'qr');
        const r = await chatReply();
        light('chat');
        await sleep(600);
        await typeMsg([[r === 'no' ? 'you replied, so' : 'great', '\u{1F44D}'], r === 'no' ? ['I think', 'you can', '\u{1F605}'] : [40]], 900);
        await sleep(700);
        // 2. Unmute. The chat stays lit: you just read it, and it's still the conversation.
        await typeMsg([['can you', 'hear me?', '\u{1F3A4}'], ['I think', "you're", 'muted', '\u{1F507}']], 1000);
        await sleep(900);
        light('chat', 'mic');
        await new Promise(res => { onUnmute = res; });
        await sleep(500);
        light('stage', 'chat');
        await say([['there you are!', '\u{1F60A}']], { ms: 1300 });
        await sleep(500);
        // 3. The camera: your head appears.
        await say([['can you', 'turn on', 'your camera?', '\u{1F4F7}']], { ms: 1300 });
        await sleep(400);
        light('stage', 'cam');
        await new Promise(res => { onCam = res; });
        light('stage');
        await sleep(1100);
        await say([['looking good!', '\u{1F44D}']], { ms: 1300 });
        await sleep(600);
        // 4. The meeting buttons: a question, answered with the button that has the same icon.
        await say([['first question', '\u{1F4DD}'], ['answer with', 'the button', 'that matches', '\u{1F447}']], { ms: 1800 });
        await sleep(500);
        light('stage', 'canned');
        await callout(CANNED[3], ['can you', 'start', 'Monday?']);
        light('stage');
        await sleep(400);
        await say([['love that', '\u{1F929}']], { ms: 1200 });
        await sleep(700);
        // The classic. The right answer is to circle back.
        await say([['next one', '\u{1F914}']], { ms: 1000 });
        await sleep(300);
        light('stage', 'canned');
        await callout(CANNED[1], ['where do you', 'see yourself', 'in 5 years?']);
        light('stage');
        await sleep(400);
        await say([['perfect answer', '\u{1F62D}'], ['we love', 'circling back', 40]], { ms: 1500 });
        await sleep(700);
        // 5. Attach a file: "can you send your resume?" The paperclip in the chat. Pick the right file.
        light('stage', 'chat');
        await say([['oh!', 'can you', 'send me', 'your resume?', '\u{1F4C4}']], { ms: 1500 });
        await typeMsg([['use', 'Attach', 'in the chat', '\u{1F447}']], 800);
        light('stage', 'chat', 'clip');
        await sendResume();
        light('stage', 'chat');
        await sleep(700);
        await say([['got it!', '\u{1F44D}'], ['very', 'impressive', 40]], { ms: 1300 });
        await sleep(600);
        // 5. A file in the chat: download, open, and the spreadsheet test.
        light('stage', 'chat');
        await say([['last question', '\u{1F4C4}'], ['can you', 'open', 'the file', 'in the chat?']], { ms: 1600 });
        await sleep(300);
        const openBtn = await chatFile();
        await new Promise(r2 => openBtn.addEventListener('click', () => { Sound.click(); openBtn.disabled = true; r2(); }, { once: true }));
        await sleep(400);
        light('stage', 'grid');
        say([['can you', 'clean up', 'this sheet?', '\u{1F64F}']], { ms: 1200 });
        await gridTest();
        await sleep(700);
        light('stage', 'chat');
        msg(bubble([['wow', '\u{1F929}']]));
        await sleep(600);
        await say([['incredible', '\u{1F62D}'], ["you're", 'exactly', 'what we need', 50]], { ms: 1700 });
        $('[data-gwin]').hidden = true;
        await hired();
        el.remove();
        finish();
      })();
    });
  }

  // For autoplay (F3, js/dev.js): which meeting button the interviewer's current question wants.
  return { run, get want() { return autoWant; } };
})();
