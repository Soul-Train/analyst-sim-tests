// PreQueL mockup sounds (Josh, Nov 18: "appropriate sounds encouraging the user as they click through these and then as
// the code is executed. Each different kind of transformation should have its own sound."). Mockup only: used by
// mockups/prequel-grid-toy.html and the listen page tests/prequel-sounds.html. Same WebAudio style as js/audio.js
// (tones and filtered noise, no files). ?mute in the address silences it; PQS.muted toggles it.
const PQS = (() => {
  let ctx = null, master = null;
  const api = { muted: /[?&]mute\b/.test(location.search) };
  function ac() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, { start = 0, dur = 0.2, type = 'sine', vol = 0.2, slideTo = null } = {}) {
    if (api.muted) return; const a = ac(); if (!a) return;
    const t = a.currentTime + start, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, { start = 0, type = 'bandpass', freq = 1000, freqTo = null, q = 1, vol = 0.3 } = {}) {
    if (api.muted) return; const a = ac(); if (!a) return;
    const t = a.currentTime + start, len = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master); src.start(t);
  }
  Object.assign(api, {
    // ----- picking (the fix wheel) -----
    wheelOpen() { tone(420, { dur: 0.09, vol: 0.12, slideTo: 640 }); noise(0.05, { freq: 2500, vol: 0.05 }); },          // a soft pop as the wheel opens
    hover() { tone(1250, { dur: 0.025, vol: 0.04 }); },                                                                 // a tiny tick per wedge you drag over
    pick() { tone(523, { dur: 0.09, type: 'triangle', vol: 0.12 }); tone(440, { start: 0.08, dur: 0.12, type: 'triangle', vol: 0.1 }); },   // picked something (not Lee's color)
    pickRight() { [659, 784, 1047].forEach((f, k) => tone(f, { start: k * 0.06, dur: 0.16, type: 'triangle', vol: 0.12 })); },     // picked Lee's color: a bright little rise
    // ----- Execute and each line of the query -----
    execute() { noise(0.12, { type: 'lowpass', freq: 600, vol: 0.25 }); tone(90, { dur: 0.18, vol: 0.25, slideTo: 60 }); tone(220, { start: 0.12, dur: 0.3, type: 'sawtooth', vol: 0.04, slideTo: 440 }); },   // ka-chunk + whir
    from() { for (let i = 0; i < 4; i++) noise(0.05, { start: i * 0.06, type: 'highpass', freq: 2500 + i * 300, vol: 0.08 }); },   // FROM a new table: rows shuffle in
    join() { tone(280, { dur: 0.3, vol: 0.1, slideTo: 980 }); noise(0.28, { freq: 1500, freqTo: 4000, q: 2, vol: 0.06 }); },      // JOIN: a zip as the new columns slide in
    fillTick(i) { tone(880 + i * 25, { dur: 0.03, vol: 0.035 }); },                                                       // each row's new cells filling in
    markRed() { tone(494, { dur: 0.14, type: 'square', vol: 0.05 }); tone(392, { start: 0.14, dur: 0.22, type: 'square', vol: 0.05 }); },   // rows marked red: "uh-oh"
    fall() { tone(900, { dur: 0.42, vol: 0.09, slideTo: 180 }); tone(70, { start: 0.38, dur: 0.16, vol: 0.2, slideTo: 50 }); },   // marked rows drop out: a falling whistle + a thud
    settle() { tone(330, { dur: 0.05, type: 'triangle', vol: 0.07 }); tone(392, { start: 0.05, dur: 0.06, type: 'triangle', vol: 0.06 }); },   // the rest close up
    groupTint(n) { const scale = [392, 440, 494, 587, 659, 784]; for (let i = 0; i < n; i++) tone(scale[i % scale.length], { start: i * 0.09, dur: 0.18, type: 'triangle', vol: 0.08 }); },   // one note per group color
    squash() { noise(0.35, { freq: 1400, freqTo: 350, q: 3, vol: 0.12 }); tone(160, { start: 0.25, dur: 0.14, vol: 0.15, slideTo: 110 }); },   // GROUP BY: rows squash together (an accordion squeeze)
    countUp(sec) { const n = 10; for (let i = 0; i < n; i++) tone(1300 + i * 70, { start: sec * (1 - Math.pow(1 - i / n, 1.6)), dur: 0.035, vol: 0.05 }); },   // the total counting up: coin ticks
    fold() { noise(0.16, { type: 'highpass', freq: 3200, freqTo: 1400, vol: 0.09 }); noise(0.14, { start: 0.14, type: 'highpass', freq: 2800, freqTo: 1200, vol: 0.07 }); },   // SELECT: columns fold away like paper
    // ----- the end -----
    success() { [523, 659, 784].forEach((f, k) => tone(f, { start: k * 0.09, dur: 0.22, type: 'triangle', vol: 0.12 })); tone(1047, { start: 0.27, dur: 0.5, type: 'triangle', vol: 0.12 }); },   // matches the sticky note: ta-da
    notYet() { tone(392, { dur: 0.14, type: 'triangle', vol: 0.08 }); tone(349, { start: 0.15, dur: 0.22, type: 'triangle', vol: 0.07 }); },   // ran, but not the table yet: a gentle "hmm"
    error() { tone(110, { dur: 0.32, type: 'square', vol: 0.06 }); tone(104, { dur: 0.32, type: 'square', vol: 0.05 }); },   // the query failed (SELECT/GROUP BY mismatch): a low buzz
    save() { tone(1568, { dur: 0.08, type: 'square', vol: 0.05 }); tone(2093, { start: 0.08, dur: 0.3, type: 'triangle', vol: 0.08 }); noise(0.1, { freq: 5000, vol: 0.04 }); }   // Save results: ka-ching
  });
  return api;
})();
