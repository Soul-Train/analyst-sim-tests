// Per-app settings with a Win95-style dialog. Some options work, some are jokes, some are locked by IT.
// Settings.define(app, title, schema) ; schema item: { key, label, type:'check'|'select', options, value, locked, note }
// Settings.get(app, key) ; Settings.open(app) ; listen with Game.on('settings', ({app, key, value}) => ...)
const Settings = (() => {
  const defs = {};
  const values = {};

  function define(app, title, schema) {
    defs[app] = { title, schema };
    values[app] = values[app] || {};
    schema.forEach(s => { if (!(s.key in values[app])) values[app][s.key] = s.value; });
  }
  const get = (app, key) => values[app] && values[app][key];
  function set(app, key, value) {
    values[app][key] = value;
    Game.emit('settings', { app, key, value });
  }

  function open(app) {
    const d = defs[app];
    if (!d) return;
    Sound.click();
    Game.stat('settingsOpened');
    return OS.dialog({
      title: `${d.title} Settings`, width: 470,
      buttons: [{ label: 'OK', value: true, cls: 'primary' }],
      build(body) {
        body.innerHTML = `<div class="set-list">${d.schema.map(s => {
          const v = values[app][s.key];
          const dis = s.locked ? 'disabled' : '';
          const lock = s.locked ? `<span class="set-lock" title="${s.locked}">\u{1F512} ${s.locked}</span>` : '';
          const note = s.note ? `<div class="set-note">${s.note}</div>` : '';
          if (s.type === 'check') return `<label class="set-row ${dis}"><input type="checkbox" data-k="${s.key}" ${v ? 'checked' : ''} ${dis}> <span>${s.label}</span>${lock}${note}</label>`;
          return `<div class="set-row ${dis}"><span>${s.label}</span> <select data-k="${s.key}" ${dis}>${s.options.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>${lock}${note}</div>`;
        }).join('')}</div>`;
        body.querySelectorAll('[data-k]').forEach(inp => inp.addEventListener('change', () => {
          Sound.click();
          set(app, inp.dataset.k, inp.type === 'checkbox' ? inp.checked : inp.value);
        }));
        body.querySelectorAll('.set-row.disabled').forEach(r => r.addEventListener('click', () => { Sound.error(); Game.stat('lockedSettings'); }));
      }
    });
  }

  const gear = app => `<button class="bevel-btn gear-btn" data-settings="${app}" title="Settings">⚙ Settings</button>`;
  function wire(root) {
    root.querySelectorAll('[data-settings]').forEach(b => b.addEventListener('click', () => open(b.dataset.settings)));
  }

  return { dump: () => values, load: d => Object.keys(d).forEach(a => Object.assign(values[a] = values[a] || {}, d[a])), define, get, set, open, gear, wire };
})();
