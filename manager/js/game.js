// Shared game state: event bus, the three corporate meters, and stats for the payday report.
// Events: 'meter' {key, delta, value, reason}, 'mail', 'quack', 'files', 'ticket', 'calendar', 'dayEnd', ...
const Game = (() => {
  const handlers = {};

  // Listeners tied to a window's root element die with that window.
  function on(evt, fn, owner) {
    (handlers[evt] = handlers[evt] || []).push({ fn, owner });
  }
  function emit(evt, arg) {
    const list = handlers[evt] || [];
    handlers[evt] = list.filter(h => !h.owner || h.owner.isConnected);
    // One broken listener must never break the day (ticket closing, the clock, etc.).
    handlers[evt].slice().forEach(h => { try { h.fn(arg); } catch (e) { console.error('[Game.on ' + evt + ']', e); } });
  }

  // ---------- meters (0..100) ----------
  const meters = { impact: 35, velocity: 35, synergy: 35 };
  const earned = { impact: 0, velocity: 0, synergy: 0 };   // lifetime gains, for the report
  function adjust(key, delta, reason = '') {
    if (!delta) return;
    meters[key] = Math.max(0, Math.min(100, meters[key] + delta));
    if (delta > 0) earned[key] += delta;
    emit('meter', { key, delta, value: meters[key], reason });
  }

  // ---------- stats (for the payday Impact Report) ----------
  const stats = {};
  function stat(key, n = 1) { stats[key] = (stats[key] || 0) + n; emit('stat', key); }

  const people = {};   // filled by tickets.js

  // Day 1 is the quick demo. These pieces exist in the code but switch on for later days.
  const features = {
    itAccess: false,       // Quack/Insight locked behind Dale's helpdesk
    snip: false,           // Snip tool
    laterTickets: false    // tickets marked `later` (table export, filters, pop, vibe, screenshots)
  };
  let over = false;

  // Save/load (see js/save.js)
  // Day number (1 = Monday of week 1) and the stats at the start of today (for the end-of-day card).
  let day = 1, dayStart = {};
  function dump() { return { meters, earned, stats, title: Game.title, over: false, day, dayStart }; }
  function load(d) { Object.assign(meters, d.meters); Object.assign(earned, d.earned); Object.assign(stats, d.stats); Game.title = d.title; day = d.day || 1; dayStart = d.dayStart || {}; }
  // Today's stats only (stats are lifetime).
  const today = () => Object.fromEntries(Object.keys(stats).map(k => [k, stats[k] - (dayStart[k] || 0)]));
  function beginDay() { dayStart = { ...stats }; }
  return {
    dump, load,
    on, emit, adjust, stat,
    meters, earned, stats, people, features, today, beginDay,
    get day() { return day; },
    set day(v) { day = v; },
    get over() { return over; },
    set over(v) { over = v; }
  };
})();
