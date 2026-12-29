// Stapley (Josh, Nov 6: "that old office suite's paperclip helper"): our own helper, a red stapler with googly eyes
// (an Office Space nod; no real likeness). IT installs him on STAPLEY_DAY. He pops up next to your cursor at the worst
// moment with the wrong idea ("It looks like you're making a bar chart. Would you like to export it as a table?").
// "Don't show me this again" takes three "are you sure?"s and then a boss battle: he hops around and you have to click
// him 8 times. He comes back after the next IT restart. Work > Help summons him any time.
const Stapley = (() => {
  const STAPLEY_DAY = 4;                 // [Josh to decide] which day / tier; Thursday of Week 1 has no new tools
  const st = { off: false, defeated: 0, last: -999, today: 0, day: 0, installed: false, greeted: false };
  // He only pops once he's been introduced (Josh, Nov 8: he popped before IT's "New: Stapley" email).
  // Game.stats.stapleyMet is the hook: IT's Day 4 "meet Stapley" meeting sets it when he pops onto the call
  // (js/day.js MEETINGS4); reading IT's email is the fallback for anyone who skipped the meeting.
  const met = () => !!Game.stats.stapleyMet;
  Game.on('mailRead', e => { if (e && !e.unread && /^New: Stapley/.test(e.subj || '') && !met()) Game.stat('stapleyMet'); });
  let el = null, mx = 640, my = 360, fight = null;
  window.addEventListener('pointermove', e => {
    const r = OS.stage.getBoundingClientRect();
    mx = (e.clientX - r.left) / OS.scale; my = (e.clientY - r.top) / OS.scale;
  }, true);

  const SVG = `<svg viewBox="0 0 80 64" width="80" height="64">
    <rect x="6" y="40" width="64" height="12" rx="4" fill="#B3221B" stroke="#2a0a08" stroke-width="2.5"/>
    <path d="M8 38 L66 26 Q74 25 74 32 L74 36 L10 46 Z" fill="#D9342B" stroke="#2a0a08" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="10" y="50" width="56" height="6" rx="2" fill="#555" stroke="#222" stroke-width="1.5"/>
    <circle cx="34" cy="24" r="9" fill="#fff" stroke="#222" stroke-width="2"/><circle cx="54" cy="21" r="9" fill="#fff" stroke="#222" stroke-width="2"/>
    <circle class="sp-pupil" cx="36" cy="25" r="3.5" fill="#111"/><circle class="sp-pupil" cx="56" cy="22" r="3.5" fill="#111"/>
    <path d="M26 12 l12 3 M48 9 l12 2" stroke="#222" stroke-width="2.5" stroke-linecap="round"/></svg>`;

  // What he "helps" with, by what you just did (stat keys).
  const IDEAS = {
    keys: ["It looks like you're writing a letter!", 'Would you like me to add clip art?', '\u{1F5BC}️ Added clip art to your signature.'],
    fieldsDropped: ["It looks like you're making a bar chart!", 'Would you like to export it as a table instead?', '\u{1F4C4} I told your boss you prefer tables.'],
    cellsCleaned: ["It looks like you're cleaning data!", 'Would you like me to make it pop?', '\u{1F386} I made it pop. (Grid does not support pop.)'],
    meetings: ["It looks like you're in a meeting!", 'Would you like to schedule a follow-up meeting about this meeting?', '\u{1F4C5} Scheduled "Follow-up: Meeting" for 4:55 PM.'],
    saves: ["It looks like you saved a file!", 'Would you like to save it again, to be safe?', '\u{1F4BE} Saved it 14 more times.'],
    downloads: ["It looks like you downloaded a file!", 'Would you like me to rename it FINAL_v2?', '\u{1F4C1} Renamed it FINAL_v2_FINAL.']
  };
  Game.on('stat', k => {
    if (!IDEAS[k] || st.off || Game.over || Game.paused || Game.day < STAPLEY_DAY || !met() || el) return;
    if (st.day !== Game.day) { st.day = Game.day; st.today = 0; }
    if (st.today >= 8 || OS.minutes - st.last < 25 || Math.random() < 0.5) return;
    pop(k);
  });
  OS.onMinute(m => {
    // After IT's 9:25 "meet Stapley" meeting (Day 4), so he's introduced on the call first (Josh, Nov 8).
    if (Game.day >= STAPLEY_DAY && !st.installed && m >= 9 * 60 + 45) {
      st.installed = true;
      Comms.email({ from: 'it', subj: 'New: Stapley, your productivity assistant', body: [['meet', 'Stapley', '\u{1F44B}'], [70, 'he will', 'help you', 'automatically', 40], ['cannot be', 'uninstalled', '\u{1F642}']] });
    }
    // (An older save: the email was already read before the hook existed.)
    if (st.installed && !met() && Comms.emails.some(e => /^New: Stapley/.test(e.subj) && !e.unread)) Game.stat('stapleyMet');
  });
  // Back after every IT restart.
  Game.on('stat', k => { if (k === 'restarts' && st.off) { st.off = false; setTimeout(() => OS.toast('<div><b>Stapley is back!</b><br>Reinstalled with today\'s updates.</div>', { timeout: 5000 }), 4000); } });

  function place(box) {
    const x = Math.max(10, Math.min(1280 - 330, mx + 18)), y = Math.max(10, Math.min(720 - 190, my + 12));
    box.style.left = x + 'px'; box.style.top = y + 'px';
  }
  function pop(k, forced) {
    const [hello, offer, done] = IDEAS[k] || IDEAS.fieldsDropped;
    st.last = OS.minutes; st.today++;
    Game.stat('stapleyPops');
    el = document.createElement('div');
    el.className = 'stapley';
    // His very first pop says who he is.
    const hi = st.greeted ? '' : '<div class="sp-hi">Hi, I\'m Stapley! \u{1F44B}</div>';
    st.greeted = true;
    el.innerHTML = `<div class="sp-bubble">${hi}<b>${hello}</b><br>${offer}
      <div class="sp-btns"><button class="bevel-btn" data-s="yes">Yes</button><button class="bevel-btn" data-s="no">No</button>
      <button class="bevel-btn small" data-s="never">Don't show me this again</button></div></div><div class="sp-body">${SVG}</div>`;
    place(el);
    OS.stage.appendChild(el);
    Sound.pop();
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      Sound.click();
      const s = b.dataset.s;
      if (s === 'yes') { Game.stat('stapleyYes'); say(done, 2600); }
      if (s === 'no') { st.last = OS.minutes - 18; say("OK! I'll ask again in a few minutes \u{1F60A}", 1800); }
      if (s === 'never') areYouSure(0);
    });
    if (!forced) setTimeout(() => { if (el && !fight) close(); }, 12000);
  }
  function say(text, ms) {
    if (!el) return;
    el.querySelector('.sp-bubble').innerHTML = text;
    setTimeout(close, ms);
  }
  function close() { if (el) el.remove(); el = null; }
  const SURE = ['Are you sure?', 'Are you REALLY sure? \u{1F97A} I have feelings.', 'Last chance! IT installed me for your productivity.'];
  function areYouSure(i) {
    if (!el) return;
    if (i >= SURE.length) return battle();
    el.querySelector('.sp-bubble').innerHTML = `<b>${SURE[i]}</b><div class="sp-btns"><button class="bevel-btn" data-y>Yes</button><button class="bevel-btn" data-n>No</button></div>`;
    el.querySelector('[data-y]').addEventListener('click', e => { e.stopPropagation(); Sound.click(); areYouSure(i + 1); });
    el.querySelector('[data-n]').addEventListener('click', e => { e.stopPropagation(); Sound.click(); say('Yay! \u{1F60A} Best friends.', 1600); });
  }
  // The boss battle: he grows, hops, and dodges. Eight hits.
  function battle() {
    Game.stat('stapleyBattles');
    fight = { hp: 8 };
    el.classList.add('sp-boss');
    el.querySelector('.sp-bubble').innerHTML = '<b>NO.</b> \u{1F620} If you want me gone, you\'ll have to catch me.';
    const hop = () => { el.style.left = (40 + Math.random() * 1000) + 'px'; el.style.top = (30 + Math.random() * 480) + 'px'; };
    const body = el.querySelector('.sp-body');
    body.addEventListener('pointerdown', e => {
      e.stopPropagation();
      if (!fight) return;
      fight.hp--;
      Sound.thunk ? Sound.thunk() : Sound.click();
      el.querySelector('.sp-bubble').innerHTML = fight.hp > 0 ? `<b>${['Ow!', 'Hey!', 'Rude!', 'Ouch!', 'Stop it!', "I'm telling IT!", 'Please!'][fight.hp % 7]}</b> (${fight.hp} left)` : '<b>Fine.</b> \u{1F622}';
      if (fight.hp <= 0) {
        fight = null;
        st.off = true; st.defeated++;
        Game.stat('stapleyDefeated');
        setTimeout(() => { close(); OS.toast('<div><b>Stapley has been turned off.</b><br><small>He will return after the next update.</small></div>', { timeout: 5000 }); }, 1200);
        return;
      }
      hop();
    });
    hop();
  }
  // Work > Help.
  function summon() { if (el) return; const keys = Object.keys(IDEAS); pop(keys[Math.floor(Math.random() * keys.length)], true); }

  return { summon, STAPLEY_DAY, SVG, dump: () => ({ ...st }), load: d => Object.assign(st, d) };
})();
