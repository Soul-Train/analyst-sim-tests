// Tutorial highlights, one shared look (Josh, Dec 4: "when many people try the game, they can't find where to click
// during any tutorial moment. We need to make the aura around the thing to click bigger, maybe add an arrow?").
// Every kind of "click here" mark (the Boss's walkthrough .ob-pulse, the interview's lit buttons, the glowing Quack
// channel, the SharePit link, LearnZone's play button, Slidewinder's Snip button, Grid's first junk rows) gets a big
// pulsing aura with an expanding ring and, behind the ARROWS switch, a bobbing yellow arrow pointing at it. Both are
// drawn in one layer on the stage (#coach), so no window's overflow can clip them; they follow the target every frame
// and vanish the frame its highlight class goes away (or when it's scrolled out of view or covered by a window).
const Coach = (() => {
  const ARROWS = true;                 // THE switch: false = the bigger aura only, no arrows
  const TARGETS = [
    '.ob-pulse:not(.ob-point)',        // the Boss's walkthrough calls (js/onboard.js) + Power BS's bars (js/apps/insight.js)
    // Day 0 interview: the lit zones you click (js/interview.js light()); 'stage', 'chat' and 'grid' are lit only so
    // they aren't dimmed, so they get no aura
    '#interview.guide .gz.lit:is([data-z="qr"], [data-z="clip"], [data-z="mic"], [data-z="cam"], [data-z="canned"])',
    '#interview.ringing .iv-ans',      // Day 0: answer the ringing call
    '.q-glow',                         // Quack: a channel you must look at (Day 5)
    '.sp-glow',                        // the SharePit link the first time (Day 3)
    '#snip-btn.pulse-me',              // Slidewinder: snip a chart now
    '.lz-glow',                        // LearnZone: press play
    '.sheet th.rowh.teach',            // Grid: the first junk rows you ever see
  ].join(',');
  const NO_ARROW = '.ob-scroll-hint, .sheet th.rowh.teach';   // these carry their own pointer/label already
  const TYPE = 'textarea, input[type="text"], [contenteditable="true"], .mash, .q-input, .compose-box';
  const PAD = 6, BORDER = 4, GAP = 8, LEN = 60, BOB = 12;
  let layer = null;
  const auras = [], arrows = [];
  const ARROW_SVG = '<svg viewBox="0 0 60 44"><polygon points="3,14 33,14 33,3 57,22 33,41 33,30 3,30" fill="#FFD34D" stroke="#000" stroke-width="3" stroke-linejoin="round"/></svg>';

  function get(list, i, cls, html) {
    if (!list[i]) { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; layer.appendChild(d); list[i] = d; }
    list[i].style.display = '';
    return list[i];
  }

  // The part of `el` you can actually see (in page pixels), or null: clipped by every scrolling/hidden-overflow box
  // it sits in, and null if a window or dialog covers its middle.
  function shownRect(el) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.visibility === 'hidden' || +cs.opacity < 0.1) return null;
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const c = p.getBoundingClientRect();
        x0 = Math.max(x0, c.left); y0 = Math.max(y0, c.top); x1 = Math.min(x1, c.right); y1 = Math.min(y1, c.bottom);
        if (x1 - x0 < 2 || y1 - y0 < 2) return null;
      }
    }
    // Grid's fix wheel lets clicks through to the sheet (pointer-events: none) and is always on top: never "covered"
    // (Josh, Dec 20: its Split slice got no glow).
    if (el.closest('.fix-wheel')) return { x0, y0, x1, y1 };
    const hit = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
    if (!hit || !(el.contains(hit) || hit.contains(el))) return null;
    return { x0, y0, x1, y1 };
  }

  // Something you'd read or click under a point (stage coordinates): text, a button, a picture.
  function busy(x, y, s, sc) {
    const hit = document.elementFromPoint(s.left + x * sc, s.top + y * sc);
    if (!hit) return false;
    if (hit.closest('button, input, textarea, select, img, svg, .icon, .mg-sh-ask')) return true;   // .mg-sh-ask: the question in the Manager's pop-up
    return [...hit.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
  }
  // Where the arrow goes: always outside the aura, so it never sits on the target's own label. Sides in order above
  // (pointing down), left, right, below; the first with room on screen and no text or button under the arrow wins
  // (Dec 4: above the interview's answer button it hid "call"). Keeps last frame's side while it's still free.
  function placeArrow(a, b, W, H, s, sc) {
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, half = LEN / 2, d = GAP + half;
    const sides = [
      { rot: 90, x: cx, y: b.y0 - d, room: b.y0 - d - half - BOB >= 0, along: [0, 1] },
      { rot: 0, x: b.x0 - d, y: cy, room: b.x0 - d - half - BOB >= 0, along: [1, 0] },
      { rot: 180, x: b.x1 + d, y: cy, room: b.x1 + d + half + BOB <= W, along: [1, 0] },
      { rot: -90, x: cx, y: b.y1 + d, room: b.y1 + d + half + BOB <= H, along: [0, 1] },
    ].filter(o => o.room);
    const free = o => [-0.4, 0, 0.4].every(t => !busy(o.x + o.along[0] * t * LEN, o.y + o.along[1] * t * LEN, s, sc));
    const last = sides.find(o => o.rot === a._rot);
    const pick = (last && free(last) && last) || sides.find(free) || sides[0] || { rot: 90, x: cx, y: b.y0 - d };
    a._rot = pick.rot;
    const x = Math.max(half, Math.min(W - half, pick.x)), y = Math.max(half, Math.min(H - half, pick.y));
    Object.assign(a.style, { left: x + 'px', top: y + 'px', transform: `translate(-50%, -50%) rotate(${pick.rot}deg)` });
  }

  function frame() {
    requestAnimationFrame(frame);
    if (!OS.stage) return;
    if (!layer || !layer.isConnected) { layer = document.createElement('div'); layer.id = 'coach'; OS.stage.appendChild(layer); auras.length = arrows.length = 0; }
    const s = OS.stage.getBoundingClientRect(), sc = OS.scale || 1, W = OS.W || 1280, H = OS.H || 720;
    let na = 0, nr = 0;
    const lit = [];
    for (const el of document.querySelectorAll(TARGETS)) {
      if (layer.contains(el)) continue;
      const r = shownRect(el);
      if (!r) continue;
      const out = PAD + BORDER;
      const b = { x0: (r.x0 - s.left) / sc - out, y0: (r.y0 - s.top) / sc - out, x1: (r.x1 - s.left) / sc + out, y1: (r.y1 - s.top) / sc + out };
      // A fix-wheel slice glows along its own wedge outline instead (css/grid.css; Josh, Dec 20: the box didn't match
      // the slice). It still gets the arrow.
      if (el.closest('.fix-wheel')) { lit.push({ el, b }); continue; }
      const a = get(auras, na++, 'coach-aura');
      Object.assign(a.style, { left: b.x0 + 'px', top: b.y0 + 'px', width: b.x1 - b.x0 + 'px', height: b.y1 - b.y0 + 'px' });
      if (!el.matches(NO_ARROW)) lit.push({ el, b });
    }
    // One arrow at a time (Josh, Dec 20: two arrows at once, on Quack's typing box and Send, were confusing). With
    // several things lit, it points at the place to type, else at the first one.
    const typing = x => x.el.matches(TYPE) || !!x.el.querySelector(TYPE);
    const pick = lit.find(typing) || lit[0];
    if (ARROWS && pick) placeArrow(get(arrows, nr++, 'coach-arrow', ARROW_SVG), pick.b, W, H, s, sc);
    for (let i = na; i < auras.length; i++) auras[i].style.display = 'none';
    for (let i = nr; i < arrows.length; i++) arrows[i].style.display = 'none';
  }
  requestAnimationFrame(frame);
  return { ARROWS };
})();
