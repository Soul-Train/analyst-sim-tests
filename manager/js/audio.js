// WebAudio synth. No asset files. Context is created lazily on the first user gesture.
const Sound = (() => {
  let ctx = null;
  let master = null;

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const ready = () => ctx && ctx.state === 'running';
  // ?mute in the address (used by automated tests): the whole game is silent.
  const MUTED = /[?&]mute\b/.test(location.search);
  let volume = MUTED ? 0 : 0.9;

  function tone(freq, { start = 0, dur = 0.2, type = 'sine', vol = 0.2, slideTo = null } = {}) {
    const a = ac();
    if (!a) return;
    const t = a.currentTime + start;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(dur, { start = 0, type = 'bandpass', freq = 1000, freqTo = null, q = 1, vol = 0.3 } = {}) {
    const a = ac();
    if (!a) return;
    const t = a.currentTime + start;
    const len = Math.max(1, Math.floor(a.sampleRate * dur));
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t);
  }

  // A muted-trumpet / kazoo note: sawtooth through a "wah" lowpass, with vibrato.
  function horn(freq, { start = 0, dur = 0.25, vol = 0.16, slideTo = null, wah = 1, buzz = false, out = null } = {}) {
    const a = ac();
    if (!a) return;
    const t = a.currentTime + start;
    const o = a.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const lfo = a.createOscillator();
    const lg = a.createGain();
    lfo.frequency.value = buzz ? 28 : 6;
    lg.gain.value = freq * (buzz ? 0.03 : 0.02);
    lfo.connect(lg).connect(o.frequency);
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 6;
    f.frequency.setValueAtTime(freq * 1.5, t);
    f.frequency.exponentialRampToValueAtTime(freq * (3 + 4 * wah), t + dur * 0.35);
    f.frequency.exponentialRampToValueAtTime(freq * 1.4, t + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(out || master);
    o.start(t); lfo.start(t);
    o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  const QUACK = new Audio('sounds/quack.mp3');
  QUACK.preload = 'auto';

  const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];   // one octave in 8 notes
  const thump = () => { tone(110, { dur: 0.22, vol: 0.22, slideTo: 70 }); tone(55, { dur: 0.18, vol: 0.12 }); };   // a soft low kick
  const PENT = [0, 2, 4, 7, 9];
  function pentFreq(base, step) {
    const semis = PENT[step % 5] + 12 * Math.floor(step / 5);
    return base * Math.pow(2, semis / 12);
  }

  // Voices for gibberish speech. base = pitch, buzz = kazoo flutter.
  const VOICES = {
    boss:   { base: 98,  spread: 0.35, speed: 1.0, buzz: false },
    pat:    { base: 196, spread: 0.4,  speed: 1.3, buzz: true },
    dana:   { base: 262, spread: 0.45, speed: 1.5, buzz: true },
    lee:    { base: 165, spread: 0.3,  speed: 1.2, buzz: true },
    hr:     { base: 233, spread: 0.3,  speed: 1.4, buzz: true },
    dale:   { base: 78,  spread: 0.15, speed: 0.7, buzz: false },   // IT. Hates this.
    robot:  { base: 180, spread: 0.02, speed: 1.1, buzz: false },
    you:    { base: 131, spread: 0.45, speed: 1.35, buzz: false }   // you, leading a standup (js/standup.js)
  };
  let holdTimer = null;
  const speaking = {};   // voiceId -> the buses of speeches still playing

  return {
    unlock: ac,
    out: () => (ac() ? master : null),        // the master bus (Elevator FM plugs its own volume in here: js/apps/radio.js)
    setVolume(v) { volume = v; if (master) master.gain.value = v; try { QUACK.volume = Math.min(1, v); } catch (e) {} },
    get volume() { return volume; },
    pauseAll() { if (ctx) ctx.suspend(); this.holdStop(); },
    resumeAll() { if (ctx) ctx.resume(); },
    ready,

    click() { tone(520, { dur: 0.04, type: 'square', vol: 0.05 }); },
    // Focus mode (js/focus.js): a soft rising swell going in, a tiny tick for a held ping, glass cracking when broken.
    focusIn() { [392, 494, 587].forEach((f, k) => tone(f, { start: k * 0.07, dur: 0.6, type: 'triangle', vol: 0.06 })); },
    focusTick() { tone(1400, { dur: 0.03, vol: 0.03 }); },
    shatter() {
      [2600, 3400, 2200, 3900, 1800, 3000].forEach((f, k) => tone(f * (0.95 + Math.random() * 0.1), { start: k * 0.025, dur: 0.12, type: 'square', vol: 0.03 }));
      tone(180, { dur: 0.3, vol: 0.12, slideTo: 60 });
    },

    ping(streak = 0) {
      const f = pentFreq(392, Math.max(0, Math.min(streak, 16)));   // three octaves of climbing notes
      tone(f, { dur: 0.22, vol: 0.22 });
      tone(f * 2, { dur: 0.12, vol: 0.06 });
    },

    // Cleaning a sheet (Josh, Nov 8; tests/clean-sounds.html): each file gets one of three patterns (Files.cleanSound).
    // i = how many fixes so far on this file. F / G = an 8-note scale that loops from the bottom, a low thump on notes
    // 1, 5, 8 (F) or 1, 4, 7 (G). 1-4 (Josh's picks from tests/clean-patterns-new.html; they replaced A):
    // 1 hill (up 5, down 4), 2 chord walk (3 notes per chord over 4 chords), 3 office jingle (an 8-note mallet tune),
    // 4 low-high bounce (a low and a high note, both walking up a scale).
    cleanFix(pattern, i) {
      const semi = (base, s) => base * Math.pow(2, s / 12);
      const mallet = (f, vol = 0.2) => { tone(f, { dur: 0.18, type: 'triangle', vol }); tone(f * 4, { dur: 0.03, vol: vol * 0.12 }); };
      if (pattern === '1' || pattern === 'A') { tone(pentFreq(392, [0, 1, 2, 3, 4, 3, 2, 1][i % 8]), { dur: 0.22, vol: 0.2 }); return; }
      if (pattern === '2') {
        const r = [0, 7, 9, 5][Math.floor(i / 3) % 4];
        tone(semi(262, r + [0, 4, 7][i % 3]), { dur: 0.22, type: 'triangle', vol: 0.2 });
        if (i % 3 === 0) tone(semi(131, r), { dur: 0.3, vol: 0.12 });
        return;
      }
      if (pattern === '3') { mallet(semi(392, [0, 4, 7, 4, 9, 7, 4, 2][i % 8])); return; }
      // 5 = Josh's sitcom-piano line (Nov 8, from his sheet music; top notes only):
      // D5 G4 D5 D5 G4 | D5 F#4 D5 D5 F#4 | E5 G4 E5 E5 G4 | C5 C4 C5 C5 C4 (Josh's last edit, Nov 8), as semitones from A4.
      // 6 = a walking jazz line (Josh, Nov 8): C E G A | A C E Eb | D F A Ab | G F D Db, then back to C.
      // 7 = the standard boogie bassline (Josh, Nov 8): C E G A Bb A G E, then the same run on F, C, G, F, C (48 notes).
      // Both in the same middle range and plain tone as 1, F and G (Josh: not lower than the others).
      if (pattern === '6') { tone(semi(261.63, [0, 4, 7, 9, -3, 0, 4, 3, 2, 5, 9, 8, 7, 5, 2, 1][i % 16]), { dur: 0.22, vol: 0.2 }); return; }
      if (pattern === '7') {
        const run = [0, 4, 7, 9, 10, 9, 7, 4], roots = [0, 5, 0, 7, 5, 0];
        tone(semi(261.63, roots[Math.floor(i / 8) % 6] + run[i % 8]), { dur: 0.22, vol: 0.2 });
        return;
      }
      if (pattern === '5') {
        const f = semi(440, [5, -2, 5, 5, -2, 5, -3, 5, 5, -3, 7, -2, 7, 7, -2, 3, -9, 3, 3, -9][i % 20]);
        tone(f, { dur: 0.45, type: 'triangle', vol: 0.18 }); tone(f * 1.003, { dur: 0.35, vol: 0.09 });
        tone(f * 2, { dur: 0.12, vol: 0.045 }); tone(f * 3, { dur: 0.05, vol: 0.018 });
        return;
      }
      if (pattern === '4') {
        const s = MAJOR[Math.floor(i / 2) % 8];
        if (i % 2) tone(semi(523, s), { dur: 0.16, vol: 0.16 }); else tone(semi(131, s), { dur: 0.22, type: 'triangle', vol: 0.2 });
        return;
      }
      const s = i % 8;
      tone(330 * Math.pow(2, MAJOR[s] / 12), { dur: 0.2, vol: 0.2 });
      if ((pattern === 'G' ? [0, 3, 6] : [0, 4, 7]).includes(s)) thump();
    },
    // The whole file is clean.
    cleanDone(pattern) {
      const chord = root => [1, 1.26, 1.5, 2].forEach((m, k) => tone(root * m, { start: k * 0.06, dur: 0.9, type: 'triangle', vol: 0.16 }));
      if (pattern === '1' || pattern === 'A') return chord(392);
      if (pattern === '2') return chord(262);
      if (pattern === '5') return chord(392);   // G major, the line's key
      if (pattern === '6' || pattern === '7') return chord(262);
      if (pattern === '3') {
        [0, 4, 7, 12].forEach((s, k) => { const f = 392 * Math.pow(2, s / 12), v = 0.18 + k * 0.01;
          tone(f, { start: k * 0.06, dur: 0.18, type: 'triangle', vol: v }); tone(f * 4, { start: k * 0.06, dur: 0.03, vol: v * 0.12 }); });
        return;
      }
      if (pattern === '4') { thump(); return chord(262); }
      thump(); chord(330);
    },

    chime() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        tone(f, { start: i * 0.075, dur: 0.9, type: 'triangle', vol: 0.2 });
        tone(f * 2, { start: i * 0.075, dur: 0.5, vol: 0.05 });
      });
    },

    clack() {
      noise(0.035, { freq: 1800 + Math.random() * 2200, q: 0.9, vol: 0.35 });
      tone(140 + Math.random() * 60, { dur: 0.05, type: 'square', vol: 0.04 });
    },

    whoosh() {
      noise(0.45, { freq: 400, freqTo: 3200, q: 2, vol: 0.35 });
      tone(988, { start: 0.38, dur: 0.15, vol: 0.12 });
      tone(1318, { start: 0.46, dur: 0.25, vol: 0.12 });
    },

    // Power BS's ✨ MAKE IT POP ✨ (Josh, Nov 12: it played the chime, Grid's "file clean" sound). Little high glints
    // tumbling over a soft rising shimmer. Listen: tests/sparkle-and-clock.html (keep in step).
    sparkle() {
      [2637, 3520, 3136, 4186, 2794, 3951, 4699].forEach((f, k) => tone(f, { start: k * 0.045, dur: 0.25, vol: 0.05 }));
      tone(1568, { dur: 0.35, type: 'triangle', vol: 0.03, slideTo: 3136 });
    },
    // The 4:50 "10 min left" warning (Josh, Nov 12: it was the ding, the default new-mail sound). Two low wall-clock
    // bongs, nothing like mail. Listen: tests/sparkle-and-clock.html (keep in step).
    clockWarn() {
      [[196, 0], [174.6, 0.7]].forEach(([f, s]) => {
        tone(f, { start: s, dur: 1.6, type: 'triangle', vol: 0.2 });
        tone(f * 2, { start: s, dur: 1.2, vol: 0.07 });
        tone(f * 3, { start: s, dur: 0.8, vol: 0.025 });
      });
    },
    // ---------- moral choices in Grid (js/moral.js; from mockups/moral-wheel.html) ----------
    // One heartbeat, thump-thump. v = 0..1: how close the mouse is.
    heartbeat(v = 1) {
      const k = Math.max(0.03, Math.min(1, v));
      tone(72, { dur: 0.19, vol: 0.55 * k, slideTo: 48 });
      tone(70, { start: 0.22, dur: 0.25, vol: 0.42 * k, slideTo: 44 });
      noise(0.08, { type: 'lowpass', freq: 900, freqTo: 200, q: 0.7, vol: 0.05 * k });
    },
    // Leave alone: a soft press (or typing, if it puts back something you changed), then a plain steady chord.
    moralLeave(typed) {
      if (typed) for (let i = 0; i < 6; i++) noise(0.025, { start: i * 0.07, freq: 3800, freqTo: 2000, q: 2, vol: 0.15 });
      else tone(130, { start: 0.5, dur: 0.15, vol: 0.3, slideTo: 85 });
      [[196, 0.12], [392, 0.1], [587.3, 0.07]].forEach(([f, v]) => tone(f, { start: 0.5, dur: 1.1, type: 'triangle', vol: v }));
    },
    // Exaggerate: a smooth climb with quick blips, a small shine, then one note that sags flat.
    moralLie() {
      const a = ac();
      if (!a) return;
      const t = a.currentTime, o = a.createOscillator(), lp = a.createBiquadFilter(), g = a.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(660, t + 1.4);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(2600, t + 1.4);
      g.gain.setValueAtTime(0.005, t); g.gain.exponentialRampToValueAtTime(0.08, t + 1.36); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.42);
      o.connect(lp).connect(g).connect(master); o.start(t); o.stop(t + 1.45);
      for (let at = 0, gap = 0.18, i = 0; at < 1.3; at += gap, gap = Math.max(0.06, gap * 0.85), i++) tone(700 + i * 40, { start: at, dur: 0.05, vol: 0.025 });
      [880, 1108.7, 1318.5].forEach(f => tone(f, { start: 1.4, dur: 0.22, vol: 0.06 }));
      tone(247, { start: 1.6, dur: 0.8, type: 'triangle', vol: 0.09, slideTo: 220 });
    },
    // Erase: a deep boom and falling pieces.
    moralErase() {
      tone(1800, { dur: 0.05, type: 'square', vol: 0.06, slideTo: 300 });
      tone(110, { dur: 0.95, vol: 0.42, slideTo: 34 });
      noise(0.75, { type: 'lowpass', freq: 5200, freqTo: 140, q: 0.7, vol: 0.36 });
      for (let i = 0; i < 14; i++) noise(0.05, { start: 0.15 + Math.random() * 0.95, freq: 6500, freqTo: 2400, q: 3, vol: 0.04 + Math.random() * 0.07 });
    },
    // Swap: a lift, two soft set-downs, then a sly two-note drop.
    moralSwap() {
      noise(0.3, { freq: 400, freqTo: 1600, q: 1.2, vol: 0.12 });
      tone(140, { start: 0.85, dur: 0.13, vol: 0.28, slideTo: 90 }); tone(130, { start: 0.92, dur: 0.13, vol: 0.24, slideTo: 85 });
      tone(659.3, { start: 1.0, dur: 0.19, type: 'triangle', vol: 0.16 }); tone(493.9, { start: 1.2, dur: 0.5, type: 'triangle', vol: 0.16 });
    },

    ding() {
      tone(880, { dur: 0.25, vol: 0.15 });
      tone(1318, { start: 0.12, dur: 0.4, vol: 0.15 });
    },

    // New-mail sound candidates (Josh, Nov 6: "a different new email noise"; listen on tests/email-sounds.html).
    // Envelope: paper slides through a slot, lands with a soft pat.
    mailEnvelope() {
      noise(0.28, { freq: 2600, freqTo: 900, q: 0.8, vol: 0.22 });
      noise(0.06, { start: 0.27, type: 'lowpass', freq: 500, q: 0.7, vol: 0.4 });
      tone(150, { start: 0.27, dur: 0.08, vol: 0.12 });
    },
    // Pneumatic tube: a capsule shoots down the pipe (fwoomp) and pops into the tray.
    mailTube() {
      noise(0.5, { freq: 300, freqTo: 2200, q: 3, vol: 0.3 });
      tone(220, { start: 0.42, dur: 0.12, vol: 0.14, slideTo: 520 });
      noise(0.04, { start: 0.52, type: 'highpass', freq: 3000, q: 0.7, vol: 0.25 });
    },
    // Typewriter bell: the bright "ting" at the end of a line, then the carriage slam.
    mailTypewriter() {
      tone(2093, { dur: 0.9, vol: 0.12 });
      tone(4186, { dur: 0.4, vol: 0.04 });
      tone(3136, { dur: 0.6, vol: 0.03 });
      noise(0.12, { start: 0.35, freq: 900, freqTo: 300, q: 1.2, vol: 0.25 });
    },
    // Corporate marimba: three soft wooden notes going up, like every office phone system.
    mailMarimba() {
      [523.25, 659.25, 987.77].forEach((f, i) => {
        tone(f, { start: i * 0.11, dur: 0.35, type: 'sine', vol: 0.18 });
        tone(f * 4, { start: i * 0.11, dur: 0.05, type: 'sine', vol: 0.04 });
      });
    },
    // You've got memo: a cheery kazoo "doo-dee!" in the office voices' style.
    mailKazoo() {
      horn(392, { dur: 0.14, vol: 0.12, buzz: true });
      horn(587, { start: 0.16, dur: 0.24, vol: 0.12, buzz: true, slideTo: 622 });
    },

    // An incoming call: two quick warbles.
    ring() {
      [0, 0.35].forEach(s => { tone(660, { start: s, dur: 0.14, vol: 0.13 }); tone(830, { start: s + 0.15, dur: 0.14, vol: 0.13 }); });
    },
    // A call or meeting ending: the falling three-note "bloop".
    meetEnd() {
      [784, 587.3, 392].forEach((f, i) => tone(f, { start: i * 0.13, dur: 0.28, type: 'triangle', vol: 0.18 }));
    },

    pop() {
      tone(300, { dur: 0.12, vol: 0.18, slideTo: 700 });
      tone(900, { start: 0.1, dur: 0.1, type: 'triangle', vol: 0.08 });
    },

    thunk() { tone(180, { dur: 0.08, type: 'square', vol: 0.06, slideTo: 90 }); },

    // The Quack ping: a real, deliberately annoying duck (sounds/quack.mp3, see CREDITS.md).
    // Plays through <audio> so it works from file://. Falls back to the synth honk if it can't load.
    quack() {
      try {
        const a = QUACK.cloneNode();
        a.volume = Math.min(1, 0.8 * volume);
        const p = a.play();
        if (p && p.catch) p.catch(() => this.quackSynth());
        return;
      } catch (e) { /* fall through */ }
      this.quackSynth();
    },
    quackSynth() {
      [0, 0.16].forEach((s, i) => {
        const f = i ? 620 : 700;
        tone(f, { start: s, dur: 0.14, type: 'square', vol: 0.11, slideTo: f * 0.55 });
        tone(f * 1.5, { start: s, dur: 0.1, type: 'sawtooth', vol: 0.06, slideTo: f * 0.8 });
        noise(0.12, { start: s, freq: 1400, q: 4, vol: 0.12 });
      });
    },

    // Rubber stamp slam.
    stamp() {
      noise(0.09, { type: 'lowpass', freq: 500, q: 0.7, vol: 0.6 });
      tone(90, { dur: 0.12, type: 'square', vol: 0.12, slideTo: 50 });
    },

    meterUp() {
      [0, 4, 7, 12].forEach((s, i) => tone(784 * Math.pow(2, s / 12), { start: i * 0.05, dur: 0.25, vol: 0.06 }));
    },
    meterDown() {
      tone(392, { dur: 0.18, type: 'triangle', vol: 0.09 });
      tone(311, { start: 0.12, dur: 0.3, type: 'triangle', vol: 0.09 });
    },

    muteBoop() {
      tone(660, { dur: 0.08, vol: 0.12 });
      tone(440, { start: 0.08, dur: 0.12, vol: 0.12 });
    },
    unmuteBip() {
      tone(440, { dur: 0.06, vol: 0.12 });
      tone(660, { start: 0.06, dur: 0.1, vol: 0.12 });
    },

    // "They said your name": urgent triple bell.
    alert() {
      [0, 0.12, 0.24].forEach(s => { tone(1175, { start: s, dur: 0.1, type: 'triangle', vol: 0.2 }); tone(1568, { start: s + 0.05, dur: 0.08, vol: 0.1 }); });
    },

    // The bad reaction: a short game-show wrong-answer buzz (Josh, Nov 8, option J on tests/reaction-sounds.html;
    // replaced a 2 s sad trombone). Kept the name wahwah so every caller still works.
    wahwah() {
      tone(110, { dur: 0.28, type: 'square', vol: 0.08 });
      tone(116, { dur: 0.28, type: 'sawtooth', vol: 0.06 });
    },
    // The good reaction: ta-da, two bright notes up with a sparkle (Josh, Nov 8, option A; replaced a trombone toot).
    toot() {
      tone(784, { dur: 0.1, type: 'triangle', vol: 0.2 });
      tone(1047, { start: 0.1, dur: 0.3, type: 'triangle', vol: 0.22 });
      tone(2093, { start: 0.12, dur: 0.18, vol: 0.05 });
      tone(3136, { start: 0.16, dur: 0.14, vol: 0.03 });
    },

    // Gibberish speech. Returns duration in seconds. `question` makes it rise at the end.
    // Each speech goes through its own bus, so hush(voiceId) can cut it off (the helpdesk robot: pressing keys
    // used to stack its sentences on top of each other, Josh, Nov 8).
    hush(voiceId) {
      (speaking[voiceId] || []).forEach(b => { try { b.disconnect(); } catch (e) { /* gone */ } });
      speaking[voiceId] = [];
    },
    speak(voiceId, { syllables = 6, question = false, mood = 0, vol = 0.15, interrupt = false } = {}) {
      const v = VOICES[voiceId] || VOICES.lee;
      const a = ac();
      if (!a) return 0;
      if (interrupt) this.hush(voiceId);
      const out = a.createGain(); out.connect(master);
      (speaking[voiceId] = speaking[voiceId] || []).push(out);
      let t = 0;
      for (let i = 0; i < syllables; i++) {
        const last = i === syllables - 1;
        const d = (0.11 + Math.random() * 0.16) / v.speed;
        let f = v.base * (1 + (Math.random() - 0.5) * v.spread) * (1 + mood * 0.1);
        let to = null;
        if (last && question) to = f * 1.6;
        else if (last && mood < 0) to = f * 0.7;
        horn(f, { start: t, dur: last ? d * 1.8 : d, vol, slideTo: to, wah: Math.random(), buzz: v.buzz, out });
        t += (last ? d * 1.8 : d) + (Math.random() < 0.2 ? 0.08 : 0.015);
      }
      setTimeout(() => { const l = speaking[voiceId] || []; const i = l.indexOf(out); if (i >= 0) l.splice(i, 1); }, (t + 0.3) * 1000);
      return t;
    },

    // Coffee-shop crunch from an unmuted coworker.
    crunch() {
      for (let i = 0; i < 8; i++) noise(0.06, { start: i * 0.13 + Math.random() * 0.04, freq: 2500, q: 0.5, vol: 0.25 });
    },

    cash() {
      tone(1568, { dur: 0.12, type: 'square', vol: 0.07 });
      tone(2093, { start: 0.09, dur: 0.5, type: 'triangle', vol: 0.18 });
      tone(2637, { start: 0.2, dur: 0.5, vol: 0.1 });
      for (let i = 0; i < 6; i++) tone(3000 + Math.random() * 1500, { start: 0.3 + i * 0.05, dur: 0.05, vol: 0.05 });
    },

    // Meeting drops onto the calendar like a Tetris block.
    drop() {
      tone(900, { dur: 0.25, type: 'square', vol: 0.05, slideTo: 200 });
      noise(0.08, { start: 0.25, type: 'lowpass', freq: 300, vol: 0.4 });
    },

    // Fax machine handshake, for people who pick it as their new-mail sound.
    fax() {
      tone(1100, { dur: 0.35, type: 'square', vol: 0.05 });
      tone(2100, { start: 0.4, dur: 0.5, type: 'sawtooth', vol: 0.04, slideTo: 1300 });
      noise(0.6, { start: 0.9, freq: 2400, q: 3, vol: 0.12 });
    },

    // Elevator muzak for the helpdesk hold line. Loops until holdStop().
    holdStart() {
      if (holdTimer) return;
      const tune = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 988, 784, 659, 587];
      let i = 0;
      const step = () => {
        const f = tune[i % tune.length];
        tone(f, { dur: 0.32, type: 'triangle', vol: 0.07 });
        if (i % 2 === 0) tone(f / 2, { dur: 0.6, type: 'sine', vol: 0.05 });
        i++;
      };
      step();
      holdTimer = setInterval(step, 340);
    },
    holdStop() { clearInterval(holdTimer); holdTimer = null; },
    get holding() { return !!holdTimer; },

    error() {
      tone(160, { dur: 0.25, type: 'square', vol: 0.08 });
      tone(150, { start: 0.05, dur: 0.25, type: 'sawtooth', vol: 0.05 });
    }
  };
})();
