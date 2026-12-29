// Escape pause menu: freezes the clock, the meetings, the training video, and the sound.
// Resume, Save (multi-day saving comes with the progression build), Settings, Controls, Restart, Quit.
const Pause = (() => {
  let open = false, wasRunning = false, el = null;
  // Day speed is not a setting (Josh, Nov 6). TODO(ROADMAP): a faster day as a Challenge mode (OS.setSpeed).

  function show() {
    open = true;
    Game.paused = true;
    wasRunning = OS.running;
    OS.stopClock();
    Sound.pauseAll();
    el = document.createElement('div');
    el.id = 'pause';
    el.innerHTML = `<div class="win bevel-out pause-box">
        <div class="titlebar"><span class="t-text">Paused</span></div>
        <div class="pause-body">
          <div class="pause-time">${OS.fmt(OS.minutes)} • ${Game.title || 'Junior Analyst I'}</div>
          <button class="bevel-btn pbtn primary" data-p="resume">▶ Resume</button>
          <button class="bevel-btn pbtn" data-p="save">\u{1F4BE} Save game</button>
          <button class="bevel-btn pbtn" data-p="load">\u{1F4C2} Load game</button>
          <button class="bevel-btn pbtn" data-p="settings">⚙ Settings</button>
          <button class="bevel-btn pbtn" data-p="controls">⌨ Controls</button>
          <button class="bevel-btn pbtn" data-p="restart">↻ Restart day</button>
          <button class="bevel-btn pbtn" data-p="quit">⏏ Quit to desktop</button>
          <div class="pause-note" data-note></div>
        </div></div>`;
    if (BUILD.test) el.querySelectorAll('[data-p="save"], [data-p="load"]').forEach(b => b.remove());      // a shared test never saves
    OS.stage.appendChild(el);
    el.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => act(b.dataset.p)));
  }

  function hide() {
    if (!open) return;
    open = false;
    Game.paused = false;
    el.remove(); el = null;
    Sound.resumeAll();
    if (wasRunning && !Game.over) OS.startClock();
  }

  const note = t => { const n = el && el.querySelector('[data-note]'); if (n) n.innerHTML = t; };

  function act(a) {
    Sound.resumeAll(); Sound.click(); Sound.pauseAll();
    if (a === 'resume') return hide();
    // Save/Load dialogs run while the game stays paused; closing them returns to this menu.
    if (a === 'save' || a === 'load') {
      el.style.visibility = 'hidden';
      Save.dialog(a).then(() => { if (el) el.style.visibility = ''; });
      return;
    }
    if (a === 'controls') return note(`<b>Esc</b> pause • <b>Ctrl+S</b> save in Grid • <b>Ctrl+Z / Ctrl+Y</b> undo/redo in Grid<br>
      Drag emails onto folders • drag Power BS fields onto the canvas • drag sticky notes anywhere`);
    if (a === 'restart') { if (BUILD.test || confirm('Restart the day? Progress today is lost.')) location.reload(); return; }
    if (a === 'quit') {
      el.querySelector('.pause-body').innerHTML = `<div class="pause-bye"><b>Clocked out.</b><br>You can close this window now.<br><small>(Your Synergy will be recorded.)</small></div>
        <button class="bevel-btn pbtn" data-p2="back">↩ Back to work</button>`;
      el.querySelector('[data-p2]').addEventListener('click', () => { hide(); });
      try { window.close(); } catch (e) { /* browsers only let scripts close windows they opened */ }
      return;
    }
    if (a === 'settings') {
      note(`<div class="pset"><label>Volume <input type="range" min="0" max="100" value="${Math.round(Sound.volume / 0.9 * 100)}" data-vol></label>
        <label><input type="checkbox" data-notes ${document.getElementById('notes').style.display === 'none' ? '' : 'checked'}> Show sticky notes</label>
        <label>Gibberish style <select data-prose>${Comms.PROSE.map(k => `<option ${k === Comms.prose ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>`);
      el.querySelector('[data-prose]').addEventListener('change', e => { Comms.prose = e.target.value; });
      el.querySelector('[data-vol]').addEventListener('input', e => Sound.setVolume(e.target.value / 100 * 0.9));
      el.querySelector('[data-notes]').addEventListener('change', e => { document.getElementById('notes').style.display = e.target.checked ? '' : 'none'; });
    }
  }

  // Esc always works: listened for first (window, capture phase), so no text box or key-mash area can swallow it,
  // and the menu sits above every overlay (dialogs, logon, interview, the report).
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.repeat) return;
    if (document.querySelector('#snip-layer')) return;                // Esc cancels a snip instead
    e.preventDefault();
    e.stopPropagation();
    open ? hide() : show();
  }, true);

  return { show, hide, get open() { return open; } };
})();

// Leaving the game (switching tabs, minimizing the browser) pauses it, sound included.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !Pause.open && OS.running && !Game.over) Pause.show();
});
