// The Meeting About the Meeting (a meeting def with `sleepy: true`): while you sit in it, your eyelids close.
// Click to blink yourself awake. Chat pings help too (that's why everyone is Quacking you). If your eyes
// close all the way you doze off: a few minutes vanish, the Boss notices, Synergy drops.
const Sleepy = (() => {
  const stage = document.getElementById('stage');
  const lids = document.createElement('div');
  lids.id = 'lids';
  // Look C (Josh, Nov 8): the open area is an almond eye shape that narrows to a slit, the screen goes blurry,
  // and it builds up slowly: a yawn first, then the lids droop and pop back up a few times, then the slit and z z z.
  lids.innerHTML = '<div class="lid-blur"></div><svg viewBox="0 0 1280 720" preserveAspectRatio="none"><path class="lid-eye" fill-rule="evenodd"/></svg>' +
    '<div class="lid-yawn">\u{1F971} this meeting is sooo long...</div><div class="lid-zzz">z z z</div><div class="lid-hint">click to stay awake</div>';
  stage.appendChild(lids);
  const eye = lids.querySelector('.lid-eye');
  let drowsy = 0, dozing = false, pingAt = 0, droop = 0, nextDroop = 0, yawned = false;
  // The dark area around an almond eye opening; o = how open (1 = wide, 0 = shut).
  // The lens reaches far past both screen edges, so wide open shows no lid at all, and it narrows to a slit.
  const eyePath = o => { const cy = 360, h = 2 * (900 * o * o + 4);
    return `M-20,-20H1300V740H-20Z M-400,${cy} Q640,${cy - h} 1680,${cy} Q640,${cy + h} -400,${cy}Z`; };
  // Josh, Nov 12: random picks every 5-9 s flooded the chat, repeated Pat, and Lee asked "are you awake?" while you
  // were wide awake. Now: each line once per meeting, in this order, one every 12-18 s, only once you're getting
  // drowsy; "are you awake?" waits until your eyes are half shut.
  const PINGS = [
    ['pat', [['lol', 'this meeting']]], ['dana', [['who', 'scheduled this']]], ['morgan', [['same', '\u{1F634}']]],
    ['pat', [['is this', 'about', 'the other meeting?']]], ['lee', [['\u{1F971}']]], ['morgan', [['brb', 'coffee', '☕']]]
  ];
  const AWAKE = ['lee', [['you look', 'half asleep', '\u{1F440}'], ['are you', 'awake?']]];
  let pinged = 0, askedAwake = false, tipped = false, meetingKey = null;

  const active = () => {
    const c = Meeting.current;
    return !!(c && c.def.sleepy && c.joined && !c.ended && OS.isVisible('meeting') && !Game.paused && !Game.over);
  };
  function draw() {
    const k = Math.min(1, drowsy);
    lids.style.display = k > 0.02 ? 'block' : 'none';
    lids.style.setProperty('--k', k);
    // Nearly no lid for the first stretch (just the yawn and a little blur), then they close, plus the droops.
    const o = dozing ? 0 : Math.max(0.03, 1 - Math.pow(Math.max(0, k - 0.12) / 0.88, 1.4) * 0.97 - droop);
    eye.setAttribute('d', eyePath(o));
    lids.classList.toggle('heavy', k > 0.6);
    lids.classList.toggle('zz', k > 0.82 || dozing);
  }

  setInterval(() => {
    if (dozing) return;
    if (!active()) { drowsy = Math.max(0, drowsy - 0.05); droop = 0; draw(); return; }
    drowsy += 0.009;                                    // about 28 seconds from wide awake to asleep, slow at first
    if (!yawned && drowsy > 0.1) {                      // say why it's happening before anything closes
      yawned = true; lids.classList.add('yawn'); setTimeout(() => lids.classList.remove('yawn'), 3500);
    }
    // Droops: the lids sag for a moment and pop back up (you catching yourself), more often as you get sleepier.
    droop = Math.max(0, droop - 0.06);
    if (drowsy > 0.25 && drowsy < 0.85 && Date.now() > nextDroop) {
      droop = 0.25 + drowsy * 0.3;
      nextDroop = Date.now() + 3500 - drowsy * 2000 + Math.random() * 1500;
    }
    const key = Meeting.current.def.id + ':' + Game.day;   // a new sleepy meeting starts the list over
    if (key !== meetingKey) { meetingKey = key; pinged = 0; askedAwake = false; tipped = false; pingAt = 0; }
    // The way out, from the office's tipster (Josh, Nov 12 annoyance check: minimizing the meeting stops the sleepiness,
    // and nothing said so).
    if (drowsy > 0.45 && !tipped) {
      tipped = true; pingAt = Math.max(pingAt, Date.now() + 6000);
      Comms.quack('gary', [['pro tip', '\u{1F92B}'], ['minimize the meeting', '_', 'eyes stay open', '\u{1F440}']]);
      if (Tips.state && !Tips.state.sent.includes('minimize')) Tips.state.sent.push('minimize');   // counts as his "minimize meetings" tip
    } else if (drowsy > 0.6 && !askedAwake) {                  // eyes half shut: Lee notices (on the video, you're nodding off)
      askedAwake = true; pingAt = Date.now() + 8000;
      Comms.quack(AWAKE[0], AWAKE[1]);
    } else if (drowsy > 0.25 && Date.now() > pingAt && pinged < PINGS.length) {   // the team is bored too
      pingAt = Date.now() + 12000 + Math.random() * 6000;
      const [who, body] = PINGS[pinged++];
      Comms.quack(who, body);
    }
    if (drowsy >= 1) doze();
    draw();
  }, 250);

  // Blink: every click while you're in the meeting opens your eyes a bit.
  stage.addEventListener('pointerdown', () => { if (active() && !dozing) { drowsy = Math.max(0, drowsy - 0.14); draw(); } }, true);
  Game.on('quack', () => { if (active()) { drowsy = Math.max(0, drowsy - 0.08); draw(); } });

  async function doze() {
    dozing = true;
    Game.stat('dozed');
    lids.classList.add('asleep');
    draw();                                             // shut
    Sound.wahwah();
    await new Promise(r => setTimeout(r, 1800));
    OS.skip(6);
    Game.adjust('synergy', -4, 'dozed off');
    Comms.quack('boss', [['@You', '?', 40], ['are we', 'keeping you up?', 50]], { needsReply: true });
    lids.classList.remove('asleep');
    drowsy = 0.35; droop = 0;
    dozing = false;
    draw();
    OS.toast('<div><b>You dozed off.</b><br>6 minutes are gone. Nobody noticed. (The Boss noticed.)</div>', { timeout: 5000 });
  }
  return { get drowsy() { return drowsy; } };
})();
