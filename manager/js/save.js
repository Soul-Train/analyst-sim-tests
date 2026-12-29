// Saving: 3 slots + an autosave (start of each day), stored in the browser (localStorage).
// Every module exposes dump()/load(). Loading reloads the page and restores on boot, so each module
// starts from a clean slate. Anything scheduled to arrive later is delivered at save time. A meeting
// in progress is saved as finished (you resume right after it).
const Save = (() => {
  const KEY = 'analystsim.slot.';
  const SLOTS = ['1', '2', '3', 'auto'];
  const mods = () => ({ Game, Career, Comms, Files, Work, Day, CalendarApp, Meeting, Updates, WarehouseApp, Access, Settings, TrainingApp, InsightApp, Password, Notes, Tips, Security, Stapley, SlidesApp });

  function snapshot() {
    OS.flushPending();
    const data = {};
    Object.entries(mods()).forEach(([k, m]) => { data[k] = m.dump(); });
    return JSON.parse(JSON.stringify({ v: 1, day: Game.day, minutes: OS.minutes, data }));
  }
  const meta = s => ({ day: s.day, time: OS.fmt(s.minutes), title: s.data.Game.title || 'Junior Analyst I',
    impact: Math.round(s.data.Game.meters.impact), savedAt: Date.now() });

  function write(slot) {
    try {
      const s = snapshot();
      localStorage.setItem(KEY + slot, JSON.stringify({ meta: meta(s), s }));
      return true;
    } catch (e) { console.error('[save]', e); return false; }
  }
  function read(slot) { try { return JSON.parse(localStorage.getItem(KEY + slot)); } catch (e) { return null; } }
  const slots = () => SLOTS.map(id => ({ id, rec: read(id) }));
  const latest = () => slots().filter(x => x.rec).sort((a, b) => b.rec.meta.savedAt - a.rec.meta.savedAt)[0] || null;

  // Load = reload the page with a note to restore this slot on boot.
  function load(slot) {
    try { sessionStorage.setItem('analystsim.load', slot); } catch (e) { /* ignore */ }
    location.reload();
  }
  function pendingLoad() {
    try { const s = sessionStorage.getItem('analystsim.load'); sessionStorage.removeItem('analystsim.load'); return s; } catch (e) { return null; }
  }
  function restore(slot) {
    const rec = read(slot);
    if (!rec) return false;
    const d = rec.s.data;
    Object.entries(mods()).forEach(([k, m]) => { if (d[k]) m.load(d[k]); });   // Notes last: it needs Work
    OS.setMinutes(rec.s.minutes);
    HUD.setTitle(Game.title || 'Junior Analyst I');
    Game.emit('files');
    Game.emit('ticket', {});
    return rec.s.fresh ? 'fresh' : true;
  }

  // Clock out: carry everything that lasts (meters, career, files, mail, password, access...) into tomorrow.
  // Today's schedule (Day beats, calendar, meetings) starts fresh. Saved as the autosave, then the page
  // reloads into it: the new day starts with the login screen (`fresh`).
  function nextDay() {
    const s = snapshot();
    ['Day', 'CalendarApp', 'Meeting', 'Updates'].forEach(k => { delete s.data[k]; });
    s.day = s.data.Game.day = s.day + 1;
    s.minutes = 9 * 60;
    s.fresh = true;
    try { localStorage.setItem(KEY + 'auto', JSON.stringify({ meta: meta(s), s })); } catch (e) { console.error('[save]', e); }
    load('auto');
  }

  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} hr ago`; };
  const label = id => (id === 'auto' ? 'Autosave' : 'Slot ' + id);

  // The save/load dialog (from the Esc menu or the start screen).
  function dialog(mode = 'save') {
    let chosen = null;
    return OS.dialog({
      title: mode === 'save' ? 'Save game' : 'Load game', width: 380, buttons: [],
      build(body, done) {
        const draw = () => {
          body.innerHTML = `<div class="save-list">${slots().filter(x => mode === 'load' || x.id !== 'auto').map(({ id, rec }) => `
            <div class="save-row${chosen === id ? ' sel' : ''}${rec ? '' : ' empty'}" data-slot="${id}">
              <b>${label(id)}</b> ${rec ? `• Day ${rec.meta.day}, ${rec.meta.time}<br>
              <small>${rec.meta.title} • Impact ${rec.meta.impact} • saved ${ago(rec.meta.savedAt)}</small>` : '<br><small>empty</small>'}
            </div>`).join('')}</div>
            <div class="save-msg" data-msg></div>
            <div class="pw-btns">
              ${mode === 'save' ? '<button class="bevel-btn" data-do="save">Save here</button>' : '<button class="bevel-btn" data-do="load">Load</button>'}
              <button class="bevel-btn" data-do="cancel">Cancel</button></div>`;
          body.querySelectorAll('[data-slot]').forEach(r => r.addEventListener('click', () => { chosen = r.dataset.slot; Sound.click(); draw(); }));
          body.querySelector('[data-do="cancel"]').addEventListener('click', () => done(null));
          const go = body.querySelector('[data-do="save"],[data-do="load"]');
          go.addEventListener('click', () => {
            const msg = body.querySelector('[data-msg]');
            if (!chosen) { Sound.error(); msg.textContent = 'Pick a slot first.'; return; }
            if (mode === 'save') {
              if (write(chosen)) { Sound.chime(); Game.stat('saves_game'); draw(); body.querySelector('[data-msg]').textContent = `Saved to ${label(chosen)}.`; }
              else { Sound.error(); msg.textContent = 'Could not save (browser storage is off or full).'; }
            } else {
              if (!read(chosen)) { Sound.error(); msg.textContent = 'That slot is empty.'; return; }
              load(chosen);
            }
          });
        };
        draw();
      }
    });
  }

  return { write, read, slots, latest, load, pendingLoad, restore, dialog, nextDay, snapshot, KEY, autosave: () => write('auto') };
})();
