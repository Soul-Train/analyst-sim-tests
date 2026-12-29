// The dimmed how-to at the start of each testable toy (Josh, Dec 29: "the screen can dim with a few phrases about what you're
// supposed to do"). Everything goes dark except the parts the phrases are about. One click anywhere starts the toy.
// Phrases name the thing, never "it" or "this", and an arrow points from each phrase to that thing (Josh, Dec 29).
// They're numbered in the order of the list. Read like a page: 1 is always top left, then left to right, then down
// (Josh, Dec 29: "a clean left-to-right and top-down tutorial for all toys, where number one is always the top-left thing").
// from = the arrow shows a drag: it runs from this thing to a dashed box at `to`, and the phrase just sits at `at`.
// Used by mockups/engineer-toys.html, js/manager.js and js/standup.js. Shared online with them (CLAUDE.md > Sharing).
//   HowScreen.show(root, [{ box, text, side, to, at, gap }], [x, y]) ➜ a promise, done when it's closed
//   box = what stays lit: an element, a list of elements, or [x, y, width, height] inside root. No text = only lit.
//   side = where the phrase sits: below, above, left, right. at = [x, y], its middle, when that spot is taken.
//   to = what the arrow touches, if it's one part of the box (same kinds as box).
//   hide = an element in the phrase's way, put back when this closes.
//   CHANGED THIS FILE? Raise the ?v= number wherever it's loaded (engineer-toys.html, js/manager.js, js/standup.js). Without that a
//   browser can pair a new page with its old saved copy of this file: Josh got a grayed out backup and an arrow through the words (Dec 29).
//   [x, y] = the middle of the Start button. HowScreen.on = it's showing, so clocks wait.
window.HowScreen = (() => {
  let close = null;
  function show(root, items, start) {
    if (close) close();
    const R = root.getBoundingClientRect(), W = root.offsetWidth, H = root.offsetHeight, k = R.width / W, PAD = 5;
    const boxOf = b => {
      if (typeof b[0] === 'number') return b;
      const rs = (b.getBoundingClientRect ? [b] : [...b]).map(e => e.getBoundingClientRect());
      const x = Math.min(...rs.map(r => r.left)), y = Math.min(...rs.map(r => r.top));
      return [(x - R.left) / k, (y - R.top) / k, (Math.max(...rs.map(r => r.right)) - x) / k, (Math.max(...rs.map(r => r.bottom)) - y) / k];
    };
    const all = items.map(i => ({ ...i, b: boxOf(i.box), t: boxOf(i.to || i.box), f: i.from && boxOf(i.from) }));
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;inset:0;z-index:9900;cursor:pointer';
    const holes = all.map(({ b: [x, y, w, h] }) => `<rect x="${x - PAD}" y="${y - PAD}" width="${w + PAD * 2}" height="${h + PAD * 2}"/>`).join('');
    const svg = (inner, z) => `<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0;z-index:${z}">${inner}</svg>`;
    el.innerHTML = svg(`<mask id="how-lit"><rect width="${W}" height="${H}" fill="#fff"/>${holes}</mask><rect width="${W}" height="${H}" fill="#000" fill-opacity=".86" mask="url(#how-lit)"/>`, 0);
    root.appendChild(el);
    let arrows = '';
    all.filter(i => i.text).forEach(({ b: [x, y, w, h], t: [tx, ty, tw, th], f, text, side = 'below', at, gap = 38 }, n) => {
      const e = document.createElement('div');
      e.style.cssText = `position:absolute;z-index:1;display:flex;align-items:center;gap:12px;padding:5px 12px;background:#111;white-space:nowrap;color:#fff;font-size:21px;line-height:1.3;font-weight:bold`;
      e.innerHTML = `<b style="flex:none;width:36px;height:36px;border-radius:50%;background:#FFD400;color:#000;font-size:23px;line-height:36px;text-align:center">${n + 1}</b><div>${text}</div>`; el.appendChild(e);
      const ew = e.offsetWidth, eh = e.offsetHeight, m = at || {
        below: [x + w / 2, y + h + gap + eh / 2], above: [x + w / 2, y - gap - eh / 2],
        left: [x - gap - ew / 2, ty + th / 2], right: [x + w + gap + ew / 2, ty + th / 2]
      }[side];
      const cx = Math.max(ew / 2 + 12, Math.min(W - ew / 2 - 12, m[0])), cy = Math.max(eh / 2 + 8, Math.min(H - eh / 2 - 8, m[1]));
      e.style.left = cx - ew / 2 + 'px'; e.style.top = cy - eh / 2 + 'px';
      // from the phrase's edge to the nearest edge of the thing
      if (f) arrows += `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="#FFD400" fill-opacity=".15" stroke="#FFD400" stroke-width="3" stroke-dasharray="9 7"/>`;
      // straight up, down or across whenever the thing is level with the phrase; a slant only when it isn't
      const mx = tx + tw / 2, my = ty + th / 2, sx = Math.abs(mx - cx) < ew / 2 - 16 ? mx : cx, sy = Math.abs(my - cy) < eh / 2 - 8 ? my : cy;
      const between = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), fx = f && between(mx, f[0] + 16, f[0] + f[2] - 16);
      const [x1, y1, x2, y2] = f ? [fx, f[1] - 2, between(fx, tx + 30, tx + tw - 30), ty + th - 30] : {
        below: [sx, cy - eh / 2 - 2, mx, ty + th + 3], above: [sx, cy + eh / 2 + 2, mx, ty - 3],
        left: [cx + ew / 2 + 2, sy, tx - 3, my], right: [cx - ew / 2 - 2, sy, tx + tw + 3, my]
      }[side];
      const a = Math.atan2(y2 - y1, x2 - x1), p = (d, s) => `${x2 - d * Math.cos(a) - s * Math.sin(a)} ${y2 - d * Math.sin(a) + s * Math.cos(a)}`;
      const line = `M${x1} ${y1}L${p(12, 0)}`, head = `M${x2} ${y2}L${p(17, 10)}L${p(17, -10)}z`;
      arrows += `<path d="${line}" stroke="#000" stroke-width="9"/><path d="${head}" fill="#FFD400" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="${line}" stroke="#FFD400" stroke-width="5"/><path d="${head}" fill="#FFD400"/>`;
    });
    el.insertAdjacentHTML('beforeend', svg(arrows, 2));
    const go = document.createElement('button');
    go.textContent = 'Start';
    go.style.cssText = `position:absolute;z-index:3;left:${start[0]}px;top:${start[1]}px;transform:translate(-50%,-50%);padding:10px 34px;border:1px solid #000;background:#1F7A3A;color:#fff;font:inherit;font-size:21px;font-weight:bold;cursor:pointer`;
    el.appendChild(go);
    const gone = items.map(i => i.hide).filter(Boolean); gone.forEach(e => { e.style.visibility = 'hidden'; });
    return new Promise(done => {
      close = () => { close = null; gone.forEach(e => { e.style.visibility = ''; }); el.remove(); done(); };
      el.addEventListener('click', e => { e.stopPropagation(); if (close) close(); });
    });
  }
  return { show, get on() { return !!close; } };
})();
