// Moral cells in Grid: one cell in a sheet that asks what kind of person you are (mockup: mockups/moral-wheel.html).
// The number trembles and shakes harder the closer the mouse gets, with a heartbeat that gets louder too. Click it (or
// hold) for its own wheel: Leave alone / Exaggerate / Erase / Swap. Leaving it untouched counts as leaving it alone.
//
// A file asks for one with `moral: { row, col, who, with, lie }` in js/tickets.js (row = the item's name in column 0,
// col = the cell, who = the column with the person's name, with = who else to put it on, lie = the exaggerated value).
// What you did is read from the sheet when you send it (read), saved or not.
const Moral = (() => {
  const R = 124, R0 = 32, BOX = 300, D = Math.PI / 180, NEAR = 320, BEAT = 1100;
  const ORDER = ['leave', 'lie', 'erase', 'swap'];            // top, right, bottom, left
  const LOOK = {
    leave: { icon: '✋', label: 'Leave alone', fill: '#efe6c6', ink: '#222', edge: '#fffbe6' },
    lie:   { icon: '⬆️', label: 'Exaggerate', fill: '#c99a1e', ink: '#fff', edge: '#5a4208' },
    erase: { icon: '\u{1F5D1}️', label: 'Erase', fill: '#3a0d0d', ink: '#ffb0b0', edge: '#160404' },
    swap:  { icon: '\u{1F500}', label: 'Swap with', fill: '#5b2c83', ink: '#fff', edge: '#2a1040' }
  };
  let W = null, busy = false, lastBeat = 0;

  // The rough, torn-edge filter for the cell's border and the wheel's rim.
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute"><defs><filter id="moral-rough" x="-20%" y="-20%" width="140%" height="140%">
    <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter></defs></svg>`);

  // ---------- the data ----------
  function mark(sheet, m) {
    const row = sheet.find(r => r[0].text === m.row);
    if (!row) return;
    Object.assign(row[m.col], { moral: true, orig: row[m.col].text, lie: m.lie });
    Object.assign(row[m.who], { orig: row[m.who].text, swap: m.with, moralWho: true });
  }
  const rowOf = sheet => sheet.find(r => r.some(c => c.moral));
  // What the sheet says now: 'leave' | 'lie' | 'erase' | 'swap'.
  function read(sheet) {
    const row = rowOf(sheet);
    if (!row) return 'erase';
    const who = row.find(c => c.moralWho), cell = row.find(c => c.moral);
    if (who && who.text !== who.orig) return 'swap';
    return cell.text !== cell.orig ? 'lie' : 'leave';
  }

  // ---------- the wheel ----------
  const stagePos = (x, y) => { const s = OS.stage.getBoundingClientRect(); return { x: (x - s.left) / OS.scale, y: (y - s.top) / OS.scale }; };
  const box = el => { const b = el.getBoundingClientRect(), p = stagePos(b.left, b.top); return { left: p.x, top: p.y, width: b.width / OS.scale, height: b.height / OS.scale }; };
  const pt = (a, r) => `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  const arc = i => { const a0 = (-135 + i * 90) * D, a1 = (-45 + i * 90) * D; return `M${pt(a0, R)} A${R} ${R} 0 0 1 ${pt(a1, R)} L${pt(a1, R0)} A${R0} ${R0} 0 0 0 ${pt(a0, R0)}Z`; };

  // Opens at the press. Let go without moving and it stays up: click a slice. Drag onto a slice and let go also works.
  // The middle or outside closes it and changes nothing.
  function open(cx, cy, value, swapName, onPick) {
    if (W || busy) return;
    const p = stagePos(cx, cy), S = OS.stage;
    const x = Math.max(BOX / 2, Math.min(S.offsetWidth - BOX / 2, p.x)), y = Math.max(BOX / 2, Math.min(S.offsetHeight - BOX / 2, p.y));
    const slice = (k, i) => {
      const m = (-90 + i * 90) * D, lx = 80 * Math.cos(m), ly = 80 * Math.sin(m), L = LOOK[k], two = k === 'swap' ? swapName : '';
      const word = (t, dy) => `<text class="wl" fill="${L.ink}" stroke="${L.edge}" x="${lx}" y="${ly + dy}" text-anchor="middle">${Comms.esc(t)}</text>`;
      return `<g data-w="${k}" data-mx="${Math.cos(m).toFixed(3)}" data-my="${Math.sin(m).toFixed(3)}"><path d="${arc(i)}" fill="${L.fill}" stroke="#111" stroke-width="2"/><path d="${arc(i)}" fill="url(#moral-lg)"/>
        <text x="${lx}" y="${ly - 10}" text-anchor="middle" font-size="20">${L.icon}</text>${word(L.label, 10)}${two ? word(two, 24) : ''}</g>`;
    };
    const dim = document.createElement('div');
    dim.className = 'moral-dim';
    dim.style.setProperty('--x', x + 'px'); dim.style.setProperty('--y', y + 'px');
    const el = document.createElement('div');
    el.className = 'moral-wheel';
    el.style.left = (x - BOX / 2) + 'px'; el.style.top = (y - BOX / 2) + 'px';
    el.innerHTML = `<svg width="${BOX}" height="${BOX}" viewBox="${-BOX / 2} ${-BOX / 2} ${BOX} ${BOX}">
      <defs><linearGradient id="moral-lg" gradientUnits="userSpaceOnUse" x1="0" y1="${-R}" x2="0" y2="${R}"><stop offset="0" stop-color="#fffbe6" stop-opacity="0.3"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></linearGradient></defs>
      <circle r="${R + 2}" fill="#1a1010"/>${ORDER.map(slice).join('')}
      <circle r="${R + 3}" fill="none" stroke="#1a1010" stroke-width="10" filter="url(#moral-rough)"/>
      <circle r="${R0}" fill="#fff" stroke="#6b1414" stroke-width="4" filter="url(#moral-rough)"/>
      <text class="wc" y="5" text-anchor="middle">${Comms.esc(value)}</text></svg>`;
    S.appendChild(dim); S.appendChild(el);
    requestAnimationFrame(() => dim.classList.add('on'));

    const pick = ev => {
      const q = stagePos(ev.clientX, ev.clientY), dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy);
      return d < R0 || d > R + 8 ? null : ORDER[Math.floor(((Math.atan2(dy, dx) / D + 360 + 135) % 360) / 90)];
    };
    let moved = false, held = true;
    const move = ev => {
      if (Math.hypot(ev.clientX - cx, ev.clientY - cy) / OS.scale > 14) moved = true;
      const k = pick(ev);
      el.querySelectorAll('[data-w]').forEach(g => {
        const on = g.dataset.w === k;
        g.classList.toggle('hot', on);
        g.style.transform = on ? `translate(${g.dataset.mx * 6}px, ${g.dataset.my * 6}px)` : '';
      });
    };
    const close = k => {
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointerup', up, true);
      clearInterval(W.beat); W = null;
      el.classList.add('out'); dim.classList.remove('on');
      setTimeout(() => { el.remove(); dim.remove(); }, 260);
      if (k) onPick(k); else Sound.click();
    };
    const up = ev => { if (!held) return; held = false; if (moved) { const k = pick(ev); if (k) { eatClick(); close(k); } } };
    const down = ev => { ev.preventDefault(); ev.stopPropagation(); eatClick(); close(pick(ev)); };
    // The click that this press makes must not also land on what's under the wheel.
    const eatClick = () => {
      const eat = ev => { ev.preventDefault(); ev.stopPropagation(); };
      document.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => document.removeEventListener('click', eat, true), 400);
    };
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointerdown', down, true);
    Sound.heartbeat(1);
    W = { beat: setInterval(() => { if (!Game.paused) Sound.heartbeat(1); }, BEAT) };
  }

  // ---------- what each choice looks like ----------
  const fx = (cls, text, css) => { const e = document.createElement('div'); e.className = 'moral-fx ' + cls; e.textContent = text; Object.assign(e.style, css); OS.stage.appendChild(e); return e; };
  const px = b => ({ left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', lineHeight: b.height + 'px' });
  // Changes the sheet and plays it out on the table; `done` redraws. Returns how long it takes (ms).
  function act(kind, sheet, table, done) {
    const r = sheet.findIndex(row => row.some(c => c.moral));
    if (r < 0 || busy) return 0;
    const row = sheet[r], cell = row.find(c => c.moral), who = row.find(c => c.moralWho), wc = row.indexOf(who);
    const tr = table.querySelector(`tr[data-row="${r}"]`), mc = tr.querySelector('.mc'), v = mc.querySelector('.mv');
    const tdAt = (rr, c) => table.querySelector(`td[data-r="${rr}"][data-c="${c}"]`);
    // Who has the other name now: the two people trade places, both ways.
    const other = who ? sheet.findIndex((x, i) => i !== r && !x[0].flag && x[wc].text === (who.text === who.orig ? who.swap : who.orig)) : -1;
    const trade = () => { if (other >= 0) { const t = who.text; who.text = sheet[other][wc].text; sheet[other][wc].text = t; } };
    let ms = 0;
    busy = true;
    mc.parentNode.classList.remove('decided');
    if (kind === 'leave') {
      const changed = read(sheet) !== 'leave';
      Sound.moralLeave(changed);
      if (who && who.text !== who.orig) { trade(); tdAt(r, wc).textContent = who.text; tdAt(other, wc).textContent = sheet[other][wc].text; }
      cell.text = cell.orig;
      setTimeout(() => { v.textContent = cell.text; mc.classList.add('settle'); }, changed ? 400 : 250);
      ms = 1200;
    } else if (kind === 'lie') {
      Sound.moralLie();
      const from = parseFloat(cell.text) || 0, to = parseFloat(cell.lie), t0 = performance.now();
      cell.text = cell.lie;
      v.classList.add('grow');
      const count = setInterval(() => {
        const e = Math.pow(Math.min(1, (performance.now() - t0) / 1400), 2);
        v.textContent = Math.round(from + (to - from) * e);
        v.style.transform = `scale(${1 + 0.35 * e})`;
      }, 30);
      const sparks = setInterval(() => {
        const b = box(v), a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 50;
        const s = fx('spark', '✦', { left: (b.left + b.width / 2 - 6) + 'px', top: (b.top + b.height / 2 - 10) + 'px' });
        s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px');
        setTimeout(() => s.remove(), 850);
      }, 70);
      setTimeout(() => { clearInterval(count); clearInterval(sparks); v.textContent = cell.lie; v.style.transform = ''; v.classList.remove('grow'); v.classList.add('peak'); }, 1420);
      setTimeout(() => { v.classList.remove('peak'); v.classList.add('deflate'); }, 1650);
      ms = 2200;
    } else if (kind === 'erase') {
      Sound.moralErase();
      const win = table.closest('.win');
      if (win) { win.classList.add('moral-shake'); setTimeout(() => win.classList.remove('moral-shake'), 500); }
      const bits = [], rnd = n => (Math.random() - 0.5) * n;
      tr.querySelectorAll('td').forEach(td => {
        const b = box(td);
        bits.push({ el: fx('shard', td.textContent, px(b)), x: 0, y: 0, r: 0, vx: rnd(9), vy: -4 - Math.random() * 5, vr: rnd(18) });
        for (let i = 0; i < 4; i++) {
          const s = 4 + Math.random() * 8;
          bits.push({ el: fx('chip', '', { width: s + 'px', height: s + 'px', left: (b.left + Math.random() * b.width) + 'px', top: (b.top + Math.random() * b.height) + 'px' }),
            x: 0, y: 0, r: 0, vx: rnd(14), vy: -6 - Math.random() * 6, vr: rnd(40) });
        }
      });
      tr.style.visibility = 'hidden';
      const t0 = performance.now();
      const fall = setInterval(() => {
        const k = (performance.now() - t0) / 1100;
        bits.forEach(p => { p.vy += 0.55; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg)`; p.el.style.opacity = Math.max(0, 1 - k); });
        if (k >= 1) { clearInterval(fall); bits.forEach(p => p.el.remove()); }
      }, 16);
      // The row leaves the data only when the table is about to be redrawn: until then the table's row numbers must match.
      setTimeout(() => { const i = sheet.findIndex(x => x.some(c => c.moral)); if (i >= 0) sheet.splice(i, 1); }, 790);
      ms = 800;
    } else {
      Sound.moralSwap();
      const a = tdAt(r, wc), b = other >= 0 && tdAt(other, wc);
      if (b) {
        const ghost = (from, to) => {
          const g = fx('ghost', from.textContent, px(box(from))), t = box(to);
          setTimeout(() => g.classList.add('lift'), 30);
          setTimeout(() => { g.style.left = t.left + 'px'; g.style.top = t.top + 'px'; }, 260);
          setTimeout(() => g.classList.remove('lift'), 860);
          setTimeout(() => g.remove(), 1110);
        };
        ghost(a, b); ghost(b, a);
        a.style.color = b.style.color = 'transparent';
        trade();
      }
      ms = 1130;
    }
    if (kind !== 'erase') cell.choice = kind;
    setTimeout(() => { busy = false; done(); }, ms);
    return ms;
  }

  // ---------- the pull: shake and heartbeat, by how close the mouse is ----------
  let mx = -9999, my = -9999;
  document.addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, true);
  setInterval(() => {
    const v = document.querySelector('.sheet td.moral .mv');
    if (!v || busy) return;
    if (W || Game.paused || !OS.isFocused('grid')) { v.style.transform = ''; return; }
    const b = v.getBoundingClientRect(), d = Math.hypot(mx - (b.left + b.width / 2), my - (b.top + b.height / 2)) / OS.scale;
    const decided = !!v.closest('.decided');
    let k = Math.max(0, Math.min(1, 1 - d / NEAR)), a = 0.35 + k * k * 3.2;
    if (decided) { a *= 0.3; k *= 0.3; }                     // you've chosen: it only trembles, and the heart is quiet
    const rnd = () => Math.random() * 2 - 1;
    v.style.transform = `translate(${(rnd() * a).toFixed(2)}px, ${(rnd() * a).toFixed(2)}px) rotate(${(rnd() * k * 4).toFixed(2)}deg)`;
    if (!decided && k > 0 && performance.now() - lastBeat >= BEAT) { lastBeat = performance.now(); Sound.heartbeat(k * k); }
  }, 40);

  return { mark, read, open, act, get busy() { return busy || !!W; } };
})();
