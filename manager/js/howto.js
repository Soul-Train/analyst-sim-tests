// "Here's where that is": the first time a task needs a feature you haven't used, the person asking also
// sends a screenshot of the tool with the spot marked. How they mark it depends on who they are
// (the Boss circles it, Lee draws a neat box, Morgan writes HERE, Dana highlights, Sam points, Victor scribbles).
// The pictures are small static copies of the real app windows, built from the apps' own CSS classes.
const HowTo = (() => {
  const MARK = { boss: 'circle', lee: 'box', morgan: 'arrow', dana: 'highlight', sam: 'point', victor: 'scribble', pat: 'circle', hr: 'box' };
  const FILE = {
    boss: 'screenshot.png', lee: 'where_the_button_is.png', morgan: 'HERE.png', dana: 'Screen Shot 2019-04-02 at 9.14.07 AM.png',
    sam: 'IMG_4471.png', victor: 'image001.png', pat: 'see attached.png', hr: 'Job Aid - Screenshot (v2).png'
  };
  const FEATURES = ['chart', 'table', 'filters', 'style-logo', 'style-threeD', 'style-gradient', 'style-pop', 'gridrows', 'snip', 'sharepit', 'highlight'];

  const T = (on, key) => (on === key ? ' ht-t' : '');
  const win = (title, body, w = 640, h = 540) => `<div class="win bevel-out ht-win" style="width:${w}px;height:${h}px">
    <div class="titlebar"><span class="t-text">${title}</span><button>_</button><button>□</button><button>X</button></div>
    <div class="content">${body}</div></div>`;
  const bars = () => `<div class="fs-chart ht-chart"><div class="fs-title">Revenue by Region</div><div class="fs-bars">${[[62, 'North'], [48, 'South'], [80, 'East'], [55, 'West']]
    .map(([v, l]) => `<div><i style="height:${v}%"></i><span>${l}</span></div>`).join('')}</div></div>`;

  function insight(on) {
    const connected = on !== 'chart';
    const filters = connected ? `<div class="${T(on, 'filters').trim()}"><div class="ins-head">Filters</div>
      <div class="flt"><b>Region</b>${['North', 'South', 'East', 'West'].map(v => `<label><input type="checkbox" checked> ${v}</label>`).join('')}</div>
      <div class="flt"><b>Status</b><label><input type="checkbox" checked> Open</label><label><input type="checkbox" checked> Closed</label></div></div>` : '';
    return win('Power BS - ' + (connected ? 'regional_rollup.grid' : 'New report'), `<div class="insight-app">
      <div class="ins-menubar"><div class="menu"><button class="menu-title">File ▾</button>
        <div class="menu-list bevel-out"><button>\u{1F50C} Connect to data...</button><button>↻ Refresh data</button><hr>
          <button>\u{1F4BE} Save sprintboard</button><button>\u{1F4C4} Export to table</button></div></div>
        <span class="menu-help">Help</span></div>
      <div class="ins-toolbar bevel-out"><button class="bevel-btn save-btn">\u{1F4BE}</button><span class="tb-sep"></span>
        <button class="bevel-btn type-btn"><i>${UI.TYPE_ICON.bar}</i>Bar</button><button class="bevel-btn type-btn"><i>${UI.TYPE_ICON.line}</i>Line</button>
        <button class="bevel-btn type-btn pie-btn"><i>${UI.TYPE_ICON.pie}</i>PIE</button><button class="bevel-btn add-chart">+</button></div>
      <div class="ins-main">
        <div class="ins-fields bevel-in"><div class="ins-head">Fields</div>
          ${connected ? `<div class="ins-src">${Files.ICON.xlsx}<span>regional_rollup.grid</span></div>${Tickets.FIELDS.slice(0, 4).map(n => `<div class="chip">${n}</div>`).join('')}` : '<div class="ins-src"><div class="ins-nodata">Not connected</div></div>'}
          ${filters}</div>
        <div class="ins-canvas bevel-in">${connected ? bars() + (on === 'table'
          // A table (Nov 15): the chart's own ⋯, top right, and its menu (it was the File menu, which nobody opened).
          ? '<button class="bevel-btn vis-dots ht-t">⋯</button><div class="vis-menu bevel-out open"><button class="ht-t">\u{1F4C4} Export data as a table</button><button>\u{1F5D1} Remove this chart</button></div>' : '') : `<button class="bevel-btn big-connect ht-t">\u{1F50C} Connect to data...</button><div class="drop-sub">(also in the File menu)</div>`}</div>
        <div class="ins-colors bevel-in"><div class="ins-head">Color</div>
          ${UI.PICKABLE.map(n => `<button class="swatch" style="background:${UI.COLORS[n]}"></button>`).join('')}
          <div class="ins-head st-head">Style</div>
          <button class="bevel-btn sty${T(on, 'style-logo')}">\u{1F3F7} Logo</button><button class="bevel-btn sty${T(on, 'style-threeD')}">\u{1F9CA} 3D</button>
          <button class="bevel-btn sty${T(on, 'style-gradient')}">\u{1F308} Gradient</button><button class="pop-btn${T(on, 'style-pop')}">✨ MAKE IT POP ✨</button>
          <button class="bevel-btn sty plain">Plain</button></div>
      </div></div>`);
  }

  function grid() {
    const cols = ['Item', 'Qty', 'Location', 'Last Count', 'Owner'];
    const rows = [['Stapler', '14', 'Shelf B', '2019-03-02', 'Lee'], ['Toner', '3', 'Closet', '2019-03-02', 'Gary'], ['Toner', '3', 'Closet', '2019-03-02', 'Gary', 'dup'], ['TEST', 'test', 'test', 'test', 'test', 'test']];
    return win('Grid - inventory_count.grid', `<div class="grid-app">
      <div class="grid-scroll bevel-in"><table class="sheet"><tr><th class="rowh corner"></th>${cols.map((_, c) => `<th class="colh">${String.fromCharCode(65 + c)}</th>`).join('')}</tr>
        <tr><th class="rowh">1</th>${cols.map((c, i) => i === 1 ? '<td class="fieldname dirty-head ht-t">Qunatity</td>' : `<td class="fieldname">${c}</td>`).join('')}</tr>
        ${rows.map((r, i) => `<tr class="${r[5] ? 'flag-' + r[5] : ''}"><th class="rowh${r[5] ? ' flagged' : ''}${r[5] === 'dup' ? ' ht-t' : ''}">${r[5] ? `<span class="row-flag">✕</span>` : i + 2}</th>
          ${r.slice(0, 5).map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table></div></div>`, 640, 300);
  }

  // The first chart task (Josh, Nov 6): "make it in Insight" comes with a screenshot of the BOSS's desktop, the
  // Insight icon circled. His desktop also has a few files you really don't have.
  function desktop() {
    const apps = ['inbox', 'quack', 'calendar', 'files', 'grid', 'insight', 'training'];
    const ico = id => { const a = OS.app(id); return a ? `<div class="ht-dicon${id === 'insight' ? ' ht-t' : ''}">${a.iconSvg}<span>${a.title}</span></div>` : ''; };
    const junk = [['xlsx', 'Q3_numbers_REAL_REAL_v9.grid'], ['list', 'resignation_letter_DRAFT_3.txt'], ['xlsx', 'fantasy_football_2019.grid'],
      ['png', 'me_and_the_CEO (cropped).png'], ['folder', 'DO NOT OPEN (taxes)'], ['list', 'how_does_Power_BS_work???.txt'],
      ['xlsx', 'golf_handicap_TRACKER.grid'], ['folder', 'New Folder (7)']];
    return `<div class="ht-desk"><div class="ht-dcol">${apps.map(ico).join('')}</div>
      <div class="ht-dfiles">${junk.map(([k, n]) => `<div class="ht-dicon">${Files.ICON[k]}<span>${n}</span></div>`).join('')}</div>
      <div class="ht-dbar"><span class="bevel-btn">Work</span><span class="ht-sp"></span><span class="bevel-in ht-clock">10:12 AM</span></div></div>`;
  }

  // Snip (Josh, Nov 8: the old picture was a dark box with a tiny circled ✂): three numbered frames with readable
  // labels: 1 the "✂ Snip" button (marked), 2 drag a box around the chart, 3 Ctrl+V in the reply.
  function taskbar() {
    const frame = (n, label, body) => `<div class="ht-sf"><div class="ht-sf-n">${n}</div><div class="ht-sf-b">${body}</div><div class="ht-sf-l">${label}</div></div>`;
    return `<div class="ht-snip">
      ${frame(1, 'click the scissors', `<div class="ht-bar bevel-out ht-traybar"><span class="ht-sp"></span><span class="bevel-in ht-tray"><span class="tray-ic ht-t">${(OS.app('snip') || {}).iconSvg || ''}</span><span class="tray-ic">${(OS.app('quack') || {}).iconSvg || ''}</span><span class="ht-clock">9:04</span></span></div>`)}
      ${frame(2, 'drag a box around it', `<div class="ht-sf-chart">${bars()}<i class="ht-sf-box"></i></div>`)}
      ${frame(3, 'paste it, Send', `<div class="ht-sf-paste"><div class="ht-sf-reply bevel-in"><span class="ht-sf-chip">${UI.ATTACH} snip.png</span></div><div class="ht-sf-menu bevel-out"><span>Copy</span><b>Paste <i>Ctrl+V</i></b></div></div>`)}
    </div>`;
  }

  // SharePit (Josh, Nov 9; Day 3): two numbered frames: 1 the link in the email (marked), 2 a red cell under his cursor.
  function sharepit() {
    const frame = (n, label, body) => `<div class="ht-sf"><div class="ht-sf-n">${n}</div><div class="ht-sf-b">${body}</div><div class="ht-sf-l">${label}</div></div>`;
    const ico = (OS.app('sharepit') || {}).iconSvg || '';
    return `<div class="ht-snip ht-sp">
      ${frame(1, 'click the link in my email', `<div class="ht-sp-link bevel-out ht-t">${ico}<span><b>Q3_review_numbers</b><small>SharePit link</small></span></div>`)}
      ${frame(2, 'click the red cells as I type', `<table class="sheet ht-sp-sheet"><tr><td class="fieldname">Region</td><td class="fieldname">Q3 Revenue</td></tr>
        <tr><td>North</td><td class="num">16,200</td></tr><tr><td class="dirty ht-t">Sotuh</td><td class="num">13,4</td></tr></table>`)}
      ${frame(3, 'no file: it saves itself', `<div class="ht-sp-saved">✔ saved</div>`)}
    </div>`;
  }

  // Highlight (Josh, Nov 9; Day 4; look: mockups/week1-looks.html): three numbered frames: 1 the biggest bar (marked,
  // with the hand and the "click to highlight" tag), 2 it lights up (gold edge, trophy, the others gray), 3 save + send.
  function highlight() {
    const frame = (n, label, body) => `<div class="ht-sf"><div class="ht-sf-n">${n}</div><div class="ht-sf-b">${body}</div><div class="ht-sf-l">${label}</div></div>`;
    const V = [[58, 'N'], [44, 'S'], [82, 'E'], [63, 'W']];
    const chart = lit => `<div class="ht-hi-bars">${V.map(([v], i) => `<i class="${i === 2 ? (lit ? 'lit' : 'ht-t') : lit ? 'dim' : ''}" style="height:${v}%">${i === 2 && lit ? '<b>\u{1F3C6}</b>' : ''}</i>`).join('')}</div>`;
    return `<div class="ht-snip ht-sp">
      ${frame(1, 'click the biggest bar', chart(false) + '<span class="ht-hi-hand">\u{1F446}</span><span class="ht-hi-tag">click to highlight</span>')}
      ${frame(2, 'it lights up', chart(true))}
      ${frame(3, 'save + send', `<div class="ht-sp-saved">\u{1F4BE} ➡️ ${UI.ATTACH}</div>`)}
    </div>`;
  }

  function html(feature, who) {
    const strip = feature === 'snip' || feature === 'sharepit' || feature === 'highlight';
    const body = feature === 'gridrows' ? grid() : feature === 'snip' ? taskbar() : feature === 'sharepit' ? sharepit() : feature === 'highlight' ? highlight() : feature === 'chart' ? desktop() : insight(feature);
    const scale = strip ? 1 : feature === 'gridrows' ? 0.72 : 0.62, w = strip ? 490 : 640,
      h = feature === 'gridrows' ? 300 : strip ? 180 : feature === 'chart' ? 420 : 540;
    return `<div class="ht-pic mk-${MARK[who] || 'circle'}" style="width:${Math.round(w * scale)}px;height:${Math.round(h * scale)}px">
      <div class="ht-inner" style="transform:scale(${scale})">${body}</div></div>`;
  }

  // One file def per (feature, person), registered up front so saved games still find them.
  const id = (f, who) => `how-${f}-${who}`;
  Object.keys(Game.people).forEach(who => FEATURES.forEach(f => {
    // The Boss names his Power BS pictures "PowerBS here.png" (Josh, Nov 11); his Export one (Day 2's "just export it
    // as a table") is "Export button here.png" (Josh, Nov 12).
    const pbs = who === 'boss' && !['gridrows', 'snip', 'sharepit'].includes(f);
    // Morgan's say what they show (Josh, Nov 12: her filter picture was just "HERE.png", no help).
    const morgan = { filters: 'Filtering done HERE.png', table: 'Export HERE.png', chart: 'Charts HERE.png' }[f];
    Tickets.FILES[id(f, who)] = { name: who === 'boss' && f === 'table' ? 'Export button here.png' : pbs ? 'PowerBS here.png' : who === 'morgan' && morgan ? morgan : FILE[who] || 'screenshot.png', kind: 'png', modified: 'today', get html() { return html(f, who); } };
  }));

  // What a task needs that you might not have used yet.
  function needs(t) {
    const s = t.spec, out = [];
    if (s.deck) return s.dotsOnly ? [] : ['snip'];     // the full deck needs snips: the Boss circles the ✂ button
    if (s.sharepit) return ['sharepit'];               // a link, not a file: where it is, what to click
    if (s.cleanOnly) {
      const def = Tickets.FILES[t.correct];
      if (def && ((def.rows || []).some(r => !Array.isArray(r)) || def.typos)) out.push('gridrows');
      return out;
    }
    if (s.table) out.push('table');
    else if (s.type || s.group != null) out.push('chart');
    if (s.filters && s.filters.length) out.push('filters');
    if (s.highlight) out.push('highlight');
    if (s.style) ['logo', 'threeD', 'gradient'].forEach(k => { if (s.style[k]) out.push('style-' + k); });
    if (s.style && s.style.pop) out.push('style-pop');
    if (s.screenshot) out.push('snip');
    return out;
  }
  // Marks the new features as shown and returns the screenshots to attach.
  function teach(t) {
    const fresh = needs(t).filter(f => !Game.stats['taught_' + f]);
    fresh.forEach(f => Game.stat('taught_' + f));
    return fresh.map(f => id(f, t.owner));
  }
  return { teach, needs, html, FEATURES };
})();
