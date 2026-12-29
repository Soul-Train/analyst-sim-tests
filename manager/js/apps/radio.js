// Elevator FM (Josh, Nov 9): the desktop radio. Original synthesized loops, picked in the app or turned off. Off by
// default. Plays low under everything, pauses during calls, meetings and the IT hold line, and comes back after.
// You start with the awful corporate stations; the four good ones unlock one per Friday (Week 1's Friday report
// unlocks the first). Listen to every station: tests/elevator-fm.html (keep the two in step).
const RadioApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <path d="M7 11 L24 4" stroke="#333" stroke-width="2"/><circle cx="24" cy="4" r="1.6" fill="#333"/>
    <rect x="3" y="11" width="26" height="17" rx="3" fill="#B5651D" stroke="#000" stroke-width="2"/>
    <rect x="6" y="14" width="12" height="11" rx="2" fill="#2B2B2B"/>
    <path d="M7.5 16.5h9M7.5 19h9M7.5 21.5h9" stroke="#777" stroke-width="1.2"/>
    <rect x="20" y="14" width="7" height="4" fill="#C8F7C5" stroke="#000"/>
    <circle cx="23.5" cy="22.5" r="2.6" fill="#ddd" stroke="#000"/></svg>`;

  // ---------- the synth (same instruments as tests/elevator-fm.html, on the game's own audio bus) ----------
  // No snaps (Josh, Nov 9): every sound fades in (linear, at least 12 ms; 3 ms for drums) and fades out smoothly
  // instead of being cut (the old 4 ms exponential attacks on square waves were the polka's clicks); each station
  // plays into its own "voice" that fades out when you switch; a gentle lowpass softens square-wave edges.
  // No limiter: rendered offline, every station peaks under 0.3, and a fast compressor added clicks of its own.
  let ctx = null, bus = null, voice = null, noiseBuf = null;
  function ac() {
    if (ctx) return ctx;
    ctx = Sound.unlock(); const out = Sound.out();
    if (!ctx || !out) { ctx = null; return null; }
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 7500;
    bus = ctx.createGain(); bus.gain.value = 0;
    bus.connect(lp).connect(out);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  // A fresh voice for each station; the old one fades out over 80 ms, then lets go.
  function newVoice() {
    if (voice) { const v = voice; v.gain.setTargetAtTime(0, ctx.currentTime, 0.025); setTimeout(() => v.disconnect(), 400); }
    voice = ctx.createGain(); voice.gain.value = 1; voice.connect(bus);
  }
  // Fade in (linear), then a smooth exponential tail; stop only once it's silent.
  function env(g, t, vol, att, dur) {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.setTargetAtTime(0, t + att, Math.max(0.01, (dur - att) / 4));
    return t + Math.max(dur, att) * 1.6 + 0.05;                         // when it's safe to stop
  }
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  function note(m, t, dur, { type = 'triangle', vol = 0.05, att = 0.012, detune = 0, vib = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(mf(m), t); o.detune.value = detune;
    const end = env(g, t, vol, Math.max(0.012, att), dur);
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = vib; l.connect(lg).connect(o.detune); l.start(t); l.stop(end); }
    // Buzzy waves (sawtooth, square) get their own soft filter so their sharp edges don't tick on short notes.
    if (type === 'sawtooth' || type === 'square') {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(3500, mf(m) * 6); f.Q.value = 0.5;
      o.connect(f).connect(g);
    } else o.connect(g);
    g.connect(voice); o.start(t); o.stop(end);
  }
  function noise(t, dur, { vol = 0.05, hp = 6000, bp = 0 } = {}) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = bp ? 'bandpass' : 'highpass'; f.frequency.value = bp || hp;
    const end = env(g, t, vol, 0.006, dur);                             // 6 ms: a soft hit, not a snap
    s.connect(f).connect(g).connect(voice); s.start(t); s.stop(end);
  }
  function kick(t, vol = 0.35) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const end = env(g, t, vol, 0.003, 0.25); o.connect(g).connect(voice); o.start(t); o.stop(end); }
  const snare = (t, vol = 0.12) => noise(t, 0.16, { vol, bp: 1800 });
  // A soft shaker, not a hi-hat (Josh, Nov 9: the polka and Rise & Grind "snapped": a 40 ms burst of 7 kHz noise
  // through the 7.5 kHz lowpass is a click). Lower, rounder and a little longer.
  const hat = (t, vol = 0.03) => noise(t, 0.07, { vol: vol * 0.6, bp: 5000 });
  const rim = (t, vol = 0.06) => noise(t, 0.03, { vol, bp: 3200 });
  function kazoo(m, t, dur, vol = 0.05) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(mf(m), t); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3;
    l.frequency.value = 6.5; lg.gain.value = 35; l.connect(lg).connect(o.detune);
    const end = env(g, t, vol, 0.04, dur);
    o.connect(f).connect(g).connect(voice); o.start(t); l.start(t); o.stop(end); l.stop(end);
  }
  const MAJ7 = [0, 4, 7, 11], MIN7 = [0, 3, 7, 10], DOM7 = [0, 4, 7, 10], TRI_MIN = [0, 3, 7], TRI_MAJ = [0, 4, 7];

  // ---------- the stations (Josh's five awful ones from the start; 4 good, unlocked one per Friday) ----------
  // Josh, Nov 9: only these awful ones stay; the other ideas were dropped. Names are Josh's picks (Nov 9): the polka
  // was "Return to Office", the one-note one "Approved Music (Legal Reviewed)", and the good four were Cubicle Lo-fi,
  // Smooth Elevator Jazz, 90s Synth and Boogie Break Room.
  const STATIONS = [
    { name: 'Exceeding Expectations', freq: '91.5', bpm: 78, baseBpm: 78, swing: 0.18, bars: 2,
      onLoop() { this.bpm += 5; },
      step(s, bar, t, len) {
        const r = [53, 50][bar % 2], q = bar % 2 ? MIN7 : MAJ7;
        if (s === 0) q.forEach(i => note(r + i, t, len * 15, { vol: 0.035, att: 0.08 }));
        if (s === 0 || s === 10) note(r - 12, t, len * 5, { type: 'sine', vol: 0.12 });
        if ([0, 7, 10].includes(s)) kick(t, 0.25);
        if (s === 4 || s === 12) snare(t, 0.07);
        if (s % 2 === 0) hat(t, 0.015);
      } },
    // Josh, Nov 9: count-in, verse, verse, a bridge, a big build to the final chord... then a tape stop and it starts
    // over. It never resolves. A 0 in the melody is a hole: the whole band drops out for that beat, right where a
    // note was clearly about to go (Josh: "conspicuous holes").
    { name: 'One Team, One Dream (Company Anthem)', freq: '94.5', bpm: 132, swing: 0, bars: 16,   // 132: Josh, Nov 9 ("a little slow" at 112)
      mel: [null,
        [60, 64, 67, 72], [71, 67, 64, 0], [62, 65, 0, 72], [71, 67, 62, null],
        [60, 64, 67, 0], [74, 72, 69, 67], [65, 69, 0, 77], [76, 72, 67, null],
        [69, 72, 76, 0], [65, 69, 72, 77], [74, 0, 69, 65], [67, 71, 74, 0],
        [79, 77, 76, 74], null, null],
      roots: [0, 48, 53, 50, 55, 48, 50, 53, 48, 57, 53, 50, 55, 53, 55, 0],
      step(s, bar, t, len) {
        if (bar === 0) { if (s % 4 === 0) rim(t, 0.08); return; }                       // count-in: click click click click
        if (bar === 15) { if (s === 0) noise(t, 0.35, { vol: 0.07, bp: 600 }); return; } // the tape stops. From the top.
        if (bar === 14) {                                                               // the big build up the G7, louder and louder
          if (s === 0) [55, 59, 62, 65].forEach(i => note(i, t, len * 16, { type: 'triangle', vol: 0.03, att: 0.3 }));
          if (s % 2 === 0) { const up = [67, 71, 74, 77, 79, 83, 86, 89][s / 2]; note(up, t, len * 1.8, { type: 'square', vol: 0.015 + s * 0.002 }); note(up - 12, t, len * 1.8, { type: 'triangle', vol: 0.04 }); }
          snare(t, 0.03 + s * 0.006);
          return;
        }
        if (this.mel[bar] && this.mel[bar][s >> 2] === 0) return;     // a hole: everyone stops for the beat
        const m = this.mel[bar] && this.mel[bar][s / 4];
        if (s % 4 === 0 && m) { note(m + 12, t, len * 3.5, { type: 'square', vol: 0.02 }); note(m, t, len * 3.5, { type: 'triangle', vol: 0.04 }); }
        if (s === 0 || s === 8) { note(this.roots[bar] - 12 + (s === 8 ? 7 : 0), t, len * 3, { type: 'triangle', vol: 0.14 }); kick(t, 0.18); }
        if (bar === 13) { if (s % 2 === 0) snare(t, 0.03 + s * 0.003); }               // a snare roll starts
        else if (s === 4 || s === 12) snare(t, 0.06);
      } },
    // Josh, Nov 9: four different bars of melody, and it speeds up more slowly (a little every 4 bars).
    { name: 'Rise & Grind', freq: '99.9', bpm: 110, baseBpm: 110, swing: 0, bars: 4, amp: 1,
      onLoop() { this.bpm += 2.5; this.amp = Math.min(2, this.amp + 0.05); },
      start() { this.amp = 1; },
      mel: [[57, 57, 60, 57, 62, 60, 57, 55], [57, 60, 64, 62, 60, 57, 60, 62], [65, 64, 62, 60, 62, 64, 65, 67], [69, 67, 64, 62, 64, 60, 62, 57]],
      step(s, bar, t, len) {
        const a = this.amp || 1;
        if (s % 2 === 0) note(this.mel[bar % 4][s / 2], t, len * 1.6, { type: 'sawtooth', vol: 0.02 * a });
        if (s % 4 === 0) { note([45, 41, 48, 43][bar % 4], t, len * 3, { type: 'triangle', vol: 0.08 * a }); kick(t, 0.2 * a); }
        if (s === 4 || s === 12) snare(t, 0.06 * a);
      } },
    // Josh, Nov 9: a real polka: oom-pah, oom-pah (bass on the beat, a short chord on the off-beat), accordion on top.
    { name: 'Mandatory Fun', freq: '100.7', bpm: 128, swing: 0, bars: 4,
      mel: [[72, 76, 79, 76, 72, 76, 79, 76], [74, 77, 79, 77, 74, 71, 67, 71], [72, 76, 79, 84, 83, 81, 79, 77], [76, 74, 72, 71, 72, 67, 72, null]],
      step(s, bar, t, len) {
        const g = bar === 1, root = g ? 43 : 48, ch = g ? [62, 65, 71] : [64, 67, 72];
        if (s % 4 === 0) note(root - 12 + (s % 8 === 4 ? 7 : 0), t, len * 1.5, { type: 'triangle', vol: 0.18 });          // oom
        if (s % 4 === 2) ch.forEach(m => note(m, t, len * 0.9, { type: 'triangle', vol: 0.03, att: 0.015 }));  // pah (softer, no hat)
        const m = s % 2 === 0 && this.mel[bar][s / 2];
        if (m) { note(m, t, len * 1.8, { type: 'square', vol: 0.014 }); note(m, t, len * 1.8, { type: 'square', vol: 0.011, detune: 12 }); }
      } },
    // Josh, Nov 9: brought back. Every risky note was removed, so it's mostly the same note.
    { name: 'Legally Approved', freq: '97.1', bpm: 100, swing: 0, bars: 4,
      step(s, bar, t, len) {
        if (s % 4 === 0) note(bar === 2 && s === 8 ? 74 : 72, t, len * 3.6, { type: 'triangle', vol: 0.05 });
        if (s === 0) note(48, t, len * 15, { vol: 0.03 });
      } },
    // The good ones: one unlocks each Friday you finish (Day 5, 10, 15, 20).
    { name: 'Deep Work', freq: '104.7', good: 1, bpm: 78, swing: 0.18, bars: 4,
      chords: [[53, MAJ7], [52, MIN7], [50, MIN7], [48, MAJ7]],
      step(s, bar, t, len) {
        const [r, q] = this.chords[bar % 4];
        if (s === 0) q.forEach(i => note(r + i, t, len * 15, { vol: 0.035, att: 0.08 }));
        if (s === 0 || s === 10) note(r - 12, t, len * 5, { type: 'sine', vol: 0.12 });
        if ([0, 7, 10].includes(s)) kick(t, 0.25);
        if (s === 4 || s === 12) snare(t, 0.07);
        if (s % 2 === 0) hat(t, 0.015);
        if ([2, 6, 14].includes(s) && (bar + s) % 3) note(r + 12 + [0, 2, 4, 7, 9][(bar * 3 + s) % 5], t, len * 3, { type: 'sine', vol: 0.04 });
      } },
    { name: 'Out of Office', freq: '105.5', good: 2, bpm: 120, swing: 0, bars: 4,
      chords: [[50, MIN7], [43, DOM7], [48, MAJ7], [48, MAJ7]],
      step(s, bar, t, len) {
        const [r, q] = this.chords[bar % 4];
        if ([0, 3, 6, 10, 12].includes(s)) q.forEach(i => note(r + 12 + i, t, len * 1.6, { type: 'sine', vol: 0.025 }));
        if (s === 0 || s === 8) note(r - 12, t, len * 5, { type: 'sine', vol: 0.13 });
        if (s === 6 || s === 14) note(r - 5, t, len * 2, { type: 'sine', vol: 0.11 });
        if ([3, 6, 10, 13].includes(s)) rim(t, 0.04);
        hat(t, 0.01);
        if ([0, 6, 8].includes(s) && bar % 2 === 0) note(r + 24 + q[(s / 2) % 4], t, len * 5, { type: 'sine', vol: 0.05, att: 0.005 });
      } },
    { name: 'Casual Friday', freq: '106.1', good: 3, bpm: 104, swing: 0, bars: 4,
      chords: [[45, TRI_MIN], [41, TRI_MAJ], [48, TRI_MAJ], [43, TRI_MAJ]],
      step(s, bar, t, len) {
        const [r, q] = this.chords[bar % 4];
        note(r + 24 + q[[0, 1, 2, 1, 2, 0, 1, 2][s % 8]] + (s >= 8 ? 12 : 0), t, len * 0.9, { type: 'square', vol: 0.018 });
        if (s % 2 === 0) note(r - 12 + (s % 4 === 2 ? 12 : 0), t, len * 1.8, { type: 'sawtooth', vol: 0.03 });
        if (s % 4 === 0) kick(t, 0.28);
        if (s === 4 || s === 12) snare(t, 0.09);
        if (s % 4 === 2) hat(t, 0.025);
      } },
    { name: 'Happy Hour', freq: '107.9', good: 4, bpm: 128, swing: 0.3, bars: 6,
      roots: [48, 53, 48, 55, 53, 48],
      step(s, bar, t, len) {
        const r = this.roots[bar % 6];
        if (s % 2 === 0) note(r - 12 + [0, 4, 7, 9, 10, 9, 7, 4][s / 2], t, len * 1.7, { type: 'triangle', vol: 0.16 });
        if (s === 6 || s === 14) DOM7.forEach(i => note(r + 12 + i, t, len * 0.8, { type: 'triangle', vol: 0.03 }));
        if (s === 0 || s === 8) kick(t, 0.22);
        if (s === 4 || s === 12) snare(t, 0.08);
        if (s % 2 === 0) hat(t, 0.02);
      } }
  ];
  // Fridays finished: Day 6+ = 1 good station, Day 11+ = 2, Day 16+ = 3, Day 21+ = 4.
  const goodUnlocked = () => Math.max(0, Math.min(4, Math.floor((Game.day - 1) / 5)));
  const unlocked = st => !st.good || st.good <= goodUnlocked();

  // ---------- the player (a small look-ahead sequencer, 16 steps a bar) ----------
  const pref = (() => { try { return JSON.parse(localStorage.getItem('elevatorFM') || '{}'); } catch (e) { return {}; } })();
  let station = pref.station < STATIONS.length ? pref.station || 0 : 0, vol = pref.vol != null ? pref.vol : 0.6, on = false, ducked = false;
  let timer = null, nextT = 0, step = 0, bar = 0;
  let collapsed = !!pref.collapsed;                                   // the playlist folded away (the LIST button)
  const save = () => { try { localStorage.setItem('elevatorFM', JSON.stringify({ station, vol, collapsed, seenGood: pref.seenGood || 0 })); } catch (e) {} };
  let titleOn = false;                                               // the title screen's music (title())
  // "low under everything". The slider follows how loud it sounds, not the raw gain (Josh, Nov 12: it "does not seem to
  // do much"; a straight line barely changes what you hear above the middle). The old default (60%) sounds the same;
  // 0 is silent, the top end is about 3x louder than before.
  const curve = v => Math.min(1, 0.33 * Math.pow(v / 0.6, 2.5));
  const level = () => (titleOn ? 0.5 : on && !ducked ? curve(vol) : 0);
  function setLevel() { if (bus) bus.gain.setTargetAtTime(level(), ctx.currentTime, 0.15); drawTray(); }
  // A small green play button in the taskbar tray (bottom right) whenever a station is on (Josh, Nov 9): click it to
  // bring the radio window back. Gone when the radio is off. Not for the title screen's music.
  function drawTray() {
    let b = document.getElementById('fm-tray');
    const show = on && !titleOn;
    if (!show) { if (b) b.remove(); return; }
    if (!b) {
      const clock = document.getElementById('clock'); if (!clock) return;
      b = document.createElement('button');
      b.id = 'fm-tray'; b.className = 'tray-ic';
      b.innerHTML = '<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path d="M5 3 L17 10 L5 17 Z" fill="#1FA33A" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/></svg>';
      b.addEventListener('click', () => { Sound.unlock(); Sound.click(); OS.open('radio'); });
      clock.before(b);
    }
    b.title = 'Elevator FM: ' + STATIONS[station].name + (ducked ? ' (paused for the call)' : '');
  }
  function play(i) {
    if (!ac()) return;
    if (titleOn) title(false);
    if (i != null) station = i;
    const st = STATIONS[station];
    if (!unlocked(st)) return;
    on = true; save();
    clearInterval(timer);
    newVoice();                                                    // the last station fades out instead of snapping off
    if (st.baseBpm) st.bpm = st.baseBpm;
    if (st.start) st.start();
    step = 0; bar = 0; nextT = ctx.currentTime + 0.1;
    timer = setInterval(tick, 25);
    setLevel(); draw();
  }
  function tick() {
    const st = STATIONS[station];
    if (ducked) { nextT = ctx.currentTime + 0.1; return; }          // paused: hold the place, don't pile up notes
    // The timer ran late (a busy moment, a background tab): skip ahead rather than fire a pile of notes at once.
    if (nextT < ctx.currentTime - 0.05) nextT = ctx.currentTime + 0.05;
    const len = 60 / st.bpm / 4;
    while (nextT < ctx.currentTime + 0.2) {
      try { st.step(step, bar, nextT + (step % 2 ? st.swing * len : 0), len); } catch (e) { console.error('[Elevator FM]', e); }
      nextT += len; step++;
      if (step === 16) { step = 0; bar = (bar + 1) % st.bars; if (bar === 0 && st.onLoop) st.onLoop(); }
    }
  }
  function stop() { on = false; clearInterval(timer); timer = null; if (voice) newVoice(); setLevel(); draw(); }

  // The title screen plays the Company Anthem (Josh, Nov 9). It starts as soon as the browser allows sound (the first
  // click or key on the title screen) and fades out when you start or load a game. Doesn't touch the radio's own
  // station or volume.
  const ANTHEM = STATIONS.findIndex(s => /Company Anthem/.test(s.name));
  function title(onOff) {
    if (onOff) {
      if (titleOn || !ac()) return;
      titleOn = true; ducked = false;
      titleKeep = station; station = ANTHEM;
      clearInterval(timer); newVoice();
      step = 0; bar = 0; nextT = ctx.currentTime + 0.1;
      timer = setInterval(tick, 25);
      setLevel();
    } else if (titleOn) {
      titleOn = false;
      clearInterval(timer); timer = null; newVoice();
      station = titleKeep; on = false;
      setLevel();
    }
  }
  let titleKeep = station;

  // Pause during calls, meetings and the IT hold line (people would hear it), then come back.
  setInterval(() => {
    if (!on) return;
    const c = typeof Meeting !== 'undefined' && Meeting.current;
    const busy = !!(c && c.joined && !c.ended) || !!document.querySelector('#incoming.show') || Sound.holding || !!Game.over;
    if (busy !== ducked) { ducked = busy; setLevel(); draw(); }
  }, 400);

  // A new good station since you last looked: say so once.
  function announce() {
    const n = goodUnlocked(), seen = pref.seenGood || 0;
    if (n > seen) {
      pref.seenGood = n; save();
      const st = STATIONS.find(x => x.good === n);
      if (st) OS.toast(`${ICON.replace('<svg', '<svg width="28" height="28"')}<div><b>Elevator FM</b><br>New station: ${st.freq} ${st.name}</div>`, { timeout: 5000 });
    }
  }
  setTimeout(() => { if (Game.day >= 6) announce(); }, 4000);

  // ---------- the window ----------
  let rootEl = null;
  function build(root) {
    rootEl = root;
    // The look (Josh, Nov 9; mockups/radio-winamp.html, option A with a collapse button so it can shrink to B): a dark
    // metal 90s music player of our own: a black-and-green display (station number, dancing bars), the name scrolling
    // by, small previous / play / stop / next buttons, and the stations as a numbered playlist docked underneath.
    // LIST folds the playlist away and the window shrinks to just the player; it remembers which way you left it.
    root.innerHTML = `<div class="fm">
      <div class="fm-top">
        <div class="fm-lcd fm-time"><span class="fm-state"></span><span class="fm-freq"></span>
          <div class="fm-viz">${Array.from({ length: 12 }, (_, i) => `<i style="animation-delay:-${((i * 37) % 90) / 100}s"></i>`).join('')}</div></div>
        <div class="fm-right">
          <div class="fm-lcd fm-title"><span class="fm-name"></span></div>
          <div class="fm-meta"><span class="fm-lcd fm-bpm"></span>bpm <span class="fm-lcd">FM</span> <em>mono</em> <em class="fm-stereo">stereo</em></div>
          <label class="fm-vol">vol <input type="range" min="0" max="100" value="${Math.round(vol * 100)}"></label>
        </div>
      </div>
      <div class="fm-btm">
        <button class="fm-b" data-b="prev" title="Previous station">|◀</button><button class="fm-b fm-play" data-b="play" title="Play">▶</button><button class="fm-b" data-b="stop" title="Stop">■</button><button class="fm-b" data-b="next" title="Next station">▶|</button>
        <button class="fm-pill" data-b="shuffle" title="Shuffle">SHUFFLE</button><button class="fm-pill fm-listbtn" data-b="list" title="Show or hide the station list">LIST</button>
        <span class="fm-logo">♪ E·FM</span>
      </div>
      <div class="fm-list">${STATIONS.map((st, i) => `<button class="fm-st${st.good ? ' good' : ''}" data-i="${i}"><i>${i + 1}.</i><span></span><b>${st.freq}</b></button>`).join('')}</div>
      <div class="fm-foot"><span>New stations unlock every Friday.</span><span class="fm-count"></span></div></div>`;
    // Previous / next: the nearest station you have (locked ones are skipped).
    const hop = d => { let i = station; for (let n = 0; n < STATIONS.length; n++) { i = (i + d + STATIONS.length) % STATIONS.length; if (unlocked(STATIONS[i])) break; } play(i); };
    root.querySelector('.fm-btm').addEventListener('click', e => {
      const b = e.target.closest('[data-b]'); if (!b) return;
      Sound.unlock();
      const k = b.dataset.b;
      if (k === 'play') play();
      else if (k === 'stop') stop();
      else if (k === 'prev') hop(-1);
      else if (k === 'next') hop(1);
      else if (k === 'shuffle') { Sound.error(); OS.toast('<div><b>Elevator FM</b><br>Shuffle has been disabled by IT.</div>', { timeout: 3000 }); }
      else if (k === 'list') { Sound.click(); collapsed = !collapsed; save(); draw(); }
    });
    root.querySelector('.fm-vol input').addEventListener('input', e => { vol = e.target.value / 100; save(); setLevel(); });
    root.querySelector('.fm-list').addEventListener('click', e => {
      const b = e.target.closest('.fm-st'); if (!b) return;
      const i = +b.dataset.i;
      if (!unlocked(STATIONS[i])) { Sound.error(); return; }
      play(i);                                                     // no UI click sound: the music itself answers
    });
    draw();
  }
  const H_OPEN = 352, H_SHUT = 134;                                  // the window's height with and without the playlist
  function draw() {
    if (!rootEl || !rootEl.isConnected) return;
    const st = STATIONS[station], live = on && !ducked;
    const fm = rootEl.querySelector('.fm');
    fm.classList.toggle('playing', live);
    fm.classList.toggle('shut', collapsed);
    const w = rootEl.closest('.win');
    if (w && !w.classList.contains('maximized')) w.style.height = (collapsed ? H_SHUT : H_OPEN) + 'px';
    rootEl.querySelector('.fm-freq').textContent = st.freq;
    rootEl.querySelector('.fm-state').textContent = !on ? '■' : ducked ? '▮▮' : '▶';
    rootEl.querySelector('.fm-name').textContent = `${station + 1}. ${st.name.toUpperCase()} *** ${!on ? 'OFF' : ducked ? 'PAUSED FOR THE CALL' : 'APPROVED FOR WORKPLACE LISTENING'} ***`;
    rootEl.querySelector('.fm-bpm').textContent = st.bpm;
    rootEl.querySelector('.fm-stereo').classList.toggle('on', live);
    rootEl.querySelector('.fm-play').classList.toggle('down', on);
    rootEl.querySelector('.fm-listbtn').classList.toggle('on', !collapsed);
    rootEl.querySelector('.fm-count').textContent = `${STATIONS.filter(unlocked).length} of ${STATIONS.length}`;
    rootEl.querySelectorAll('.fm-st').forEach(b => {
      const s = STATIONS[+b.dataset.i], ok = unlocked(s);
      b.classList.toggle('sel', +b.dataset.i === station);
      b.classList.toggle('locked', !ok);
      b.querySelector('span').textContent = ok ? s.name.replace(' (Company Anthem)', '') : '🔒 unlocks Friday';
    });
  }

  return { id: 'radio', title: 'Elevator FM', iconSvg: ICON, iconAt: { x: 1190, y: 596 }, width: 380, height: H_OPEN, x: 820, y: 120, build,   // icon: bottom right of the desktop (Josh, Nov 11)
    get on() { return on; }, play, stop, titleMusic: title, STATIONS };   // (not `title`: that's the app's name)
})();
