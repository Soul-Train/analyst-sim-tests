// Small shared UI bits: chart colors, chart-type icons, the spec sticky note, people heads.
const UI = (() => {
  const COLORS = {
    red: '#D9342B', orange: '#F28C1E', yellow: '#F2C230',
    green: '#3CB043', blue: '#1F5FBF', purple: '#7B3FB5',
    pink: '#FF2D95'                              // Insight's default. Always wrong.
  };
  const PICKABLE = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'];

  const TYPE_ICON = {
    bar: '<svg viewBox="0 0 24 24"><rect x="3" y="12" width="5" height="9" fill="#444"/><rect x="10" y="5" width="5" height="16" fill="#444"/><rect x="17" y="9" width="5" height="12" fill="#444"/></svg>',
    line: '<svg viewBox="0 0 24 24"><path d="M2 18L8 10L14 14L22 4" fill="none" stroke="#444" stroke-width="3"/></svg>',
    pie: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#444"/><path d="M12 12V2A10 10 0 0 1 22 12Z" fill="#999"/></svg>'
  };

  // Sticky note: chart icon, color square, field name, plus style/filter/screenshot marks.
  // Missing pieces mean "any". `old` = crossed-out previous spec.
  function sticky(spec, old = null) {
    const one = s => {
      if (s.vibe) return '<div class="st-vibe">?</div>';
      if (s.cleanOnly) return '<div class="st-vibe">\u{1F9F9}</div><div class="st-field">clean, save,<br>send back</div>';
      if (s.deck) return '<div class="st-vibe">\u{1F39E}️</div><div class="st-field">fill the deck<br>(Slidewinder)</div>';
      const st = s.style || {};
      const marks = [
        st.clean ? '<span class="st-mark" title="plain">plain</span>' : '',
        st.logo ? '<span class="st-mark" title="logo">+logo</span>' : '',
        st.threeD ? '<span class="st-mark" title="3D">3D</span>' : '',
        st.gradient ? '<span class="st-mark" title="gradient">gradient</span>' : '',
        st.pop ? `<span class="st-mark pop" title="make it pop">${'✨'.repeat(st.pop)}</span>` : '',
        s.filters && s.filters.length ? '<span class="st-mark" title="filters">filters</span>' : '',
        s.screenshot ? '<span class="st-mark" title="screenshot">\u{1F4F7} snip</span>' : ''
      ].join('');
      return `<div class="st-row">${s.type ? `<span class="st-ico">${TYPE_ICON[s.type]}</span>` : ''}
        ${s.color ? `<span class="st-color" style="background:${COLORS[s.color]}"></span>` : ''}</div>
        ${s.group != null ? `<div class="st-field">${Tickets.fieldName(s)}</div>` : ''}
        ${marks ? `<div class="st-marks">${marks}</div>` : ''}`;
    };
    return `<div class="sticky">
      ${old ? `<div class="st-old">${one(old)}</div>` : ''}${one(spec)}</div>`;
  }

  // A round-headed cartoon person (SVG). mood: 0 neutral, 1 happy, -1 annoyed. talking adds an open mouth.
  function head(p, { size = 90, mood = 0, talking = false } = {}) {
    const mouth = talking ? '<ellipse class="mouth talk" cx="50" cy="70" rx="9" ry="6" fill="#5A1A1A"/>'
      : mood > 0 ? '<path d="M38 66 Q50 78 62 66" stroke="#222" stroke-width="3" fill="none"/>'
      : mood < 0 ? '<path d="M38 72 Q50 64 62 72" stroke="#222" stroke-width="3" fill="none"/>'
      : '<path d="M40 70 H60" stroke="#222" stroke-width="3"/>';
    return `<svg class="head" viewBox="0 0 100 110" width="${size}" height="${size * 1.1}">
      <path d="M14 110 Q14 84 50 84 Q86 84 86 110Z" fill="${p.color}" stroke="#222" stroke-width="3"/>
      ${p.tie ? '<path d="M46 86 L54 86 L52 96 L56 110 L44 110 L48 96Z" fill="#C0392B" stroke="#222" stroke-width="2"/>' : ''}
      <circle cx="50" cy="48" r="32" fill="${p.skin}" stroke="#222" stroke-width="3"/>
      <path d="M18 44 Q22 12 50 14 Q80 12 82 44 Q70 26 50 28 Q30 26 18 44Z" fill="${p.hair}" stroke="#222" stroke-width="2"/>
      <g class="eyes"><ellipse cx="38" cy="50" rx="8" ry="10" fill="#fff" stroke="#222" stroke-width="2"/>
      <ellipse cx="62" cy="50" rx="8" ry="10" fill="#fff" stroke="#222" stroke-width="2"/>
      <circle cx="39" cy="52" r="4" fill="#222"/><circle cx="61" cy="52" r="4" fill="#222"/></g>
      ${mood < 0 ? '<path d="M30 38 L44 42 M70 38 L56 42" stroke="#222" stroke-width="3"/>' : ''}
      ${mouth}</svg>`;
  }

  // "Attach": the same drawn paperclip as the Inbox's (Josh, Dec 25: "the paperclip we always use", "Yes, everywhere"; it
  // was a page with a +). Still never the 📎 emoji (Josh, Nov 6: it reads as the old paperclip helper).
  const CLIP_PATH = '<path d="M10.5 4.5 5.6 9.4a1.3 1.3 0 0 0 1.9 1.9l5.2-5.2a2.6 2.6 0 0 0-3.7-3.7L3.6 7.8a3.9 3.9 0 0 0 5.5 5.5l4.4-4.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>';
  const ATTACH = `<svg class="ico-attach" viewBox="0 0 16 16" width="16" height="16" style="vertical-align:-3px">${CLIP_PATH}</svg>`;
  // An app's real desktop logo + name, inline in text ("@insight" in a message, a step on a sticky note...).
  const appIcon = id => { const a = typeof OS !== 'undefined' && OS.app && OS.app(id); return a ? `<span class="app-inline" data-openapp="${id}">${a.iconSvg}<b>${a.title}</b></span>` : ''; };
  // App names written as words get the app's real icon in front (Josh, Nov 6: "Quack", "Insight", "Grid" should always
  // be the program's icon). Use on plain text (already escaped), not on HTML that has tags.
  // "Power BS" (Josh, Nov 9) is the chart app, internal id `insight` (it was called Insight; old text still matches).
  const APP_WORDS = { Quack: 'quack', 'Power BS': 'insight', Insight: 'insight', Grid: 'grid', LearnZone: 'training', Slidewinder: 'slides',
    PreQueL: 'warehouse', Inbox: 'inbox', Dogpile: 'board', Sprintly: 'board', Calendar: 'calendar' };
  const APP_RE = new RegExp(`(^|[^\\w.@])(${Object.keys(APP_WORDS).join('|')})\\b`, 'g');
  const appWords = text => String(text).replace(APP_RE, (m, pre, w) => {
    const a = typeof OS !== 'undefined' && OS.app && OS.app(APP_WORDS[w]);
    return a ? `${pre}<span class="app-inline" data-openapp="${APP_WORDS[w]}">${a.iconSvg}<b>${w === 'Insight' ? a.title : w}</b></span>` : m;
  });
  // A paperclip, like real mail: on Inbox rows with attachments and above the attachments in an open email.
  const CLIP = `<svg class="clip-ico" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">${CLIP_PATH}</svg>`;
  return { COLORS, PICKABLE, TYPE_ICON, sticky, head, ATTACH, CLIP, appIcon, appWords };
})();
