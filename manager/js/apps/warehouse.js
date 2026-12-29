// PreQueL (was "Warehouse", renamed Nov 8; internal id still 'warehouse'): the company database. A long connection sequence (all clicks), then a query you build by clicking
// blocks (SELECT / FROM / JOIN / WHERE / GROUP BY), Execute, and save the results as a .grid for Grid and Insight.
// Doing it right (join the clients table, filter TEST rows and NULLs) gives a clean file; doing it lazy still works,
// it just leaves cleaning for Grid. After the first Warehouse task, Insight can connect to it directly
// (and people still ask for the .grid).
const WarehouseApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="16" cy="7" rx="11" ry="4" fill="#C9D6E8" stroke="#000" stroke-width="2"/>
    <path d="M5 7v18c0 2.2 4.9 4 11 4s11-1.8 11-4V7" fill="#9FB6D6" stroke="#000" stroke-width="2"/>
    <path d="M5 13c0 2.2 4.9 4 11 4s11-1.8 11-4M5 19c0 2.2 4.9 4 11 4s11-1.8 11-4" fill="none" stroke="#000" stroke-width="1.5"/></svg>`;

  // ---------- the data ----------
  const NAMES = ['Acme Co', 'Birch Ltd', 'Cobalt Inc', 'Delta LLC', 'Ember Co', 'Fjord Ltd', 'Gamma Inc', 'Helix LLC',
    'Iris Co', 'Juno Ltd', 'Kilo Corp', 'Lumen Inc', 'Mono Co', 'Nova Ltd', 'Orbit Inc', 'Pike LLC'];
  const REG = ['North', 'South', 'East', 'West'];
  const CLIENTS = NAMES.map((name, i) => ({ id: 'C-' + String(i + 1).padStart(2, '0'), name, region: REG[(i * 7 + 3) % 4] }));
  const sales = (seed, month) => CLIENTS.map((c, i) => ({
    id: 1000 + i, client_id: c.id,
    revenue: [3, 9, 14].includes(i) ? null : String(1000 + ((i * 7919 + seed) % 19000)),
    date: `2019-${month}-${String(4 + i).padStart(2, '0')}`, status: (i * 3 + seed) % 2 ? 'Open' : 'Closed'
  })).concat([{ id: 9998, client_id: 'C-TEST', revenue: '0', date: 'test', status: 'TEST' }, { id: 9999, client_id: 'C-TEST', revenue: '1', date: 'test', status: 'TEST' }]);
  const TABLES = { sales: sales(31, '04'), sales_backup_2019_DONOTUSE: sales(77, '01') };

  // ---------- query blocks: click to cycle ----------
  const OPTS = {
    select: [['*', '*'], ['cols', 'clients.name, clients.region, revenue, date, status']],
    from: [['sales', 'dbo.sales'], ['sales_backup_2019_DONOTUSE', 'dbo.sales_backup_2019_DONOTUSE'], ['regions_OLD', 'dbo.regions_OLD']],
    join: [['none', '-- (no join)'], ['clients', 'JOIN dbo.clients ON sales.client_id = clients.id']],
    where: [['none', '-- (no filter)'], ['notest', "WHERE status <> 'TEST'"], ['clean', "WHERE status <> 'TEST' AND revenue IS NOT NULL"]],
    group: [['none', '-- (no grouping)'], ['region', 'GROUP BY clients.region']]
  };
  const q = { select: '*', from: 'sales', join: 'none', where: 'none', group: 'none' };
  const st = { step: 'login', server: 'PRD-PQL-04-OLD', auth: 'PreQueL Authentication', trust: false, timedOut: false, result: null, last: null, running: false };
  const COLS_STAR = [{ name: 'id', width: 70 }, { name: 'client_id', width: 90 }, { name: 'revenue', width: 100, num: true }, { name: 'date', width: 120 }, { name: 'status', width: 90 }];

  function run() {
    if (q.from === 'regions_OLD') return { error: "Msg 208: Invalid object name 'dbo.regions_OLD'. (It was renamed to regions_OLD_OLD.)" };
    const joined = q.join === 'clients';
    let rows = TABLES[q.from].slice();
    if (q.where !== 'none') rows = rows.filter(r => r.status !== 'TEST');
    if (q.where === 'clean') rows = rows.filter(r => r.revenue !== null);
    const client = id => CLIENTS.find(c => c.id === id);
    if (q.group === 'region') {
      const sums = {};
      rows.forEach(r => { const reg = joined && client(r.client_id) ? client(r.client_id).region : 'NULL'; sums[reg] = (sums[reg] || 0) + (+r.revenue || 0); });
      return { grouped: true, cols: ['region', 'SUM(revenue)'], view: Object.entries(sums).map(([k, v]) => [k, String(v)]), clean: joined && q.where === 'clean' };
    }
    if (q.select === '*') {
      return { cols: COLS_STAR.map(c => c.name), colDefs: COLS_STAR, view: rows.map(r => [String(r.id), r.client_id, r.revenue ?? 'NULL', r.date, r.status]),
        cells: rows.map(r => [String(r.id), r.client_id, r.revenue ?? 'NULL', r.date, r.status]) };
    }
    // the chartable shape: Client, Region, Revenue, Date, Status
    const cells = rows.map(r => {
      const c = client(r.client_id);
      const out = [joined && c ? c.name : r.client_id, joined && c ? c.region : { v: 'NULL', fix: c ? c.region : 'North' },
        r.revenue === null ? { v: 'NULL', fix: '0' } : r.revenue, r.date, r.status];
      return r.status === 'TEST' ? { flag: 'test', cells: out.map(x => (typeof x === 'object' ? x.v : x)) } : out;
    });
    const view = cells.map(r => (Array.isArray(r) ? r : r.cells).map(x => (typeof x === 'object' ? x.v : x)));
    return { cols: ['Client', 'Region', 'Revenue', 'Date', 'Status'], view, cells, chartable: true };
  }

  const openTicket = () => { const t = Work.tickets.find(x => x.state === 'open' && x.correct === 'wh'); return t ? t.id : null; };
  const defId = () => (q.from === 'sales' ? 'wh' : 'whold');

  async function saveResults() {
    const r = st.result;
    if (!r || r.error) { Sound.error(); return; }
    Sound.click();
    let f;
    if (r.grouped) {
      f = Files.saveExport({ ticketId: openTicket(), defId: defId(), group: 1, clean: r.clean, cols: ['Region', 'Sum of Revenue'], rows: r.view, srcName: 'SalesDW_query' });
    } else {
      f = Files.fromQuery({ name: `query_results_${q.from}.grid`, rows: r.cells, cols: r.chartable ? null : r.colDefs, defId: defId(), ticketId: openTicket() });
    }
    Game.stat('whExports');
    Sound.pop();
    OS.toast(`${Files.ICON.xlsx}<div><b>Results saved</b><br>${f.name}</div>`, { buttons: [{ label: 'Open', fn: () => OS.open('grid', f.id) }], timeout: 5000 });
  }

  // Insight's direct connection: the last chartable result as a live source (no file in My Files).
  function liveFile() {
    if (!st.last || !st.last.chartable) return null;
    return Files.fromQuery({ name: 'PreQueL: SalesDW (live)', rows: st.last.cells, defId: st.last.defId, ticketId: openTicket(), folder: 'Live' });
  }

  // ---------- the window ----------
  let rootEl = null;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function render() {
    if (!rootEl || !rootEl.isConnected) return;
    const r = rootEl;
    if (st.step !== 'connected') return renderConnect(r);
    const lab = k => (k === 'select' && q.group === 'region' ? 'clients.region, SUM(revenue)' : OPTS[k].find(o => o[0] === q[k])[1]);
    const res = st.result;
    r.innerHTML = `<div class="wh-app">
      <div class="wh-side bevel-in"><div class="wh-srv">🖥 ${esc(st.server)}</div>
        <div class="wh-tree">📁 Databases<br>&nbsp;&nbsp;📁 SalesDW<br>&nbsp;&nbsp;&nbsp;&nbsp;📁 Tables<br>
        ${['dbo.sales', 'dbo.clients', 'dbo.sales_backup_2019_DONOTUSE', 'dbo.regions_OLD_OLD', 'dbo.test_dont_delete'].map(t => `&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;▦ ${t}<br>`).join('')}</div></div>
      <div class="wh-main">
        <div class="wh-q bevel-in">
          <div class="wh-hint">Click a block to change it. ▶ Execute runs the query.</div>
          ${['select', 'from', 'join', 'where', 'group'].map(k => `<div class="wh-line">${k === 'select' ? '<b class="wh-kw">SELECT</b> ' : k === 'from' ? '<b class="wh-kw">FROM</b> ' : ''}<button class="wh-blk ${q[k] === 'none' ? 'off' : ''}" data-k="${k}">${esc(lab(k))}</button></div>`).join('')}
        </div>
        <div class="wh-bar"><button class="bevel-btn" data-run ${st.running ? 'disabled' : ''}>▶ Execute</button>
          <button class="bevel-btn" data-save ${res && !res.error ? '' : 'disabled'}>💾 Save results as .grid</button>
          <span class="sp"></span><span class="wh-conn">● Connected</span></div>
        <div class="wh-res bevel-in">${st.running ? '<div class="wh-msg">Executing query... (00:00:0' + Math.floor(Math.random() * 9 + 1) + ')</div>'
          : !res ? '<div class="wh-msg">No results yet.</div>'
          : res.error ? `<div class="wh-msg err">${esc(res.error)}</div>`
          : `<table class="sh"><tr>${res.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${res.view.slice(0, 40).map(row => `<tr>${row.map(c => `<td class="${c === 'NULL' || c === 'TEST' ? 'null' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</table>
             <div class="wh-msg">(${res.view.length} rows affected)</div>`}</div>
      </div></div>`;
    r.querySelectorAll('.wh-blk').forEach(b => b.addEventListener('click', () => {
      const o = OPTS[b.dataset.k], i = o.findIndex(x => x[0] === q[b.dataset.k]);
      q[b.dataset.k] = o[(i + 1) % o.length][0];
      Sound.click(); render();
    }));
    r.querySelector('[data-run]').addEventListener('click', () => {
      Sound.unlock(); Sound.click();
      st.running = true; render();
      setTimeout(() => {
        st.running = false;
        st.result = run();
        if (st.result.chartable) st.last = { ...st.result, defId: defId() };
        Game.stat('queries');
        st.result.error ? Sound.error() : Sound.pop();
        render();
      }, 1200);
    });
    r.querySelector('[data-save]').addEventListener('click', saveResults);
  }

  // The connection sequence: every screen is one or two clicks, and there are a lot of screens.
  const SERVERS = ['PRD-PQL-04-OLD', 'DEV-PQL-02 (do not use)', 'localhost', 'PRD-PQL-04\\ANALYTICS'];
  const AUTHS = ['PreQueL Authentication', 'Corporate Single Sign-On'];
  function renderConnect(r) {
    const box = inner => { r.innerHTML = `<div class="wh-connect"><div class="wh-dlg bevel-out"><div class="wh-dlg-t">Connect to Server</div>${inner}</div></div>`; };
    const go = (sel, fn) => { const b = r.querySelector(sel); if (b) b.addEventListener('click', () => { Sound.unlock(); Sound.click(); fn(); }); };
    if (st.step === 'login') {
      box(`<div class="wh-form">
        <label>Server type</label><div class="wh-fix">Database Engine</div>
        <label>Server name</label><button class="wh-pick" data-srv>${esc(st.server)} ▾</button>
        <label>Authentication</label><button class="wh-pick" data-auth>${esc(st.auth)} ▾</button>
        <label></label><div class="wh-note">☐ Remember password <i>(disabled by policy)</i></div></div>
        <div class="wh-err" data-err>${st.err || ''}</div>
        <div class="wh-btns"><button class="bevel-btn" data-go>Connect</button></div>`);
      go('[data-srv]', () => { st.server = SERVERS[(SERVERS.indexOf(st.server) + 1) % SERVERS.length]; st.err = ''; render(); });
      go('[data-auth]', () => { st.auth = AUTHS[(AUTHS.indexOf(st.auth) + 1) % AUTHS.length]; st.err = ''; render(); });
      go('[data-go]', () => {
        Game.stat('whConnects');
        if (st.server === 'localhost') st.err = 'A network-related or instance-specific error occurred. (Your computer is not a server.)';
        else if (st.server.startsWith('PRD-PQL-04-OLD')) st.err = 'This server was decommissioned in 2019. (It is still on. Nobody knows why.)';
        else if (st.server.startsWith('DEV')) st.err = 'Login failed. DEV is for developers. You are not a developer.';
        else if (st.auth !== 'Corporate Single Sign-On') st.err = "Login failed for user 'you'. (Try Single Sign-On.)";
        else { st.err = ''; st.step = 'vpn'; }
        if (st.err) Sound.error();
        render();
      });
    } else if (st.step === 'vpn') {
      box(`<div class="wh-msg2">⚠️ Cannot reach <b>${esc(st.server)}</b>.<br>Are you on the VPN? (You are at the office.)</div>
        <div class="wh-btns"><button class="bevel-btn" data-vpn>🔒 Connect VPN</button></div>`);
      go('[data-vpn]', () => {
        box(`<div class="wh-msg2">Connecting VPN...<br><b>Approve the sign-in on your phone.</b></div><div class="wh-btns"><button class="bevel-btn" data-ok>📱 Approve (phone)</button></div>`);
        go('[data-ok]', () => { st.step = 'cert'; render(); });
      });
    } else if (st.step === 'cert') {
      box(`<div class="wh-msg2">⚠️ The certificate chain was issued by an authority that is not trusted.</div>
        <label class="wh-chk"><input type="checkbox" data-trust ${st.trust ? 'checked' : ''}> Trust server certificate</label>
        <div class="wh-btns"><button class="bevel-btn" data-go>Connect</button></div>`);
      r.querySelector('[data-trust]').addEventListener('change', e => { st.trust = e.target.checked; Sound.click(); });
      go('[data-go]', () => {
        if (!st.trust) { Sound.error(); return; }
        st.step = st.timedOut ? 'connected' : 'timeout'; render();
      });
    } else if (st.step === 'timeout') {
      box(`<div class="wh-msg2">⌛ Connection Timeout Expired.<br>The timeout period elapsed during the post-login phase.<br><small>(It usually works the second time.)</small></div>
        <div class="wh-btns"><button class="bevel-btn" data-retry>Retry</button></div>`);
      go('[data-retry]', () => { st.timedOut = true; st.step = 'connected'; Game.stat('whConnected'); render(); });
    }
  }

  function build(root) { rootEl = root; render(); }
  // Closing the window drops the connection. It never remembers you.
  function onClose() { st.step = 'login'; st.trust = false; st.err = ''; }

  // ---------- after the first Warehouse task: Insight connects directly ----------
  Game.on('ticket', t => {
    if (!t || t.id !== 't16' || t.state !== 'done' || Game.stats.whDirect) return;
    OS.after(5, () => {
      if (Game.stats.whDirect) return;
      Game.stat('whDirect');
      Comms.email({ from: 'it', subj: 'Power BS can now connect to PreQueL directly ✅', body: [['Power BS', 'can now connect', 'to PreQueL', 'directly', '✅'], [70, 'File ▸', 'Connect to PreQueL', 40], ['no more', '.grid files', 'needed', '\u{1F389}']] });
    });
  });
  // ...and people still ask for the .grid.
  const asked = new Set();
  function askForGrid(to) {
    if (asked.has(to) || Game.over) return;
    asked.add(to);
    Game.stat('askedForGrid');
    OS.after(6, () => {
      const body = [['looks great', '\u{1F44D}', 40], ['can you also', 'send it as a .grid?', '\u{1F64F}'], [70, 'I like to', 'have the file', 40]];
      if (Comms.person(to).prefers === 'quack') Comms.quack(to, body); else Comms.email({ from: to, subj: 'RE: can I get the .grid', body });
    });
  }

  function dump() { return { q: { ...q }, timedOut: st.timedOut, last: st.last, asked: [...asked] }; }
  function load(d) { Object.assign(q, d.q || {}); st.timedOut = !!d.timedOut; st.last = d.last || null; (d.asked || []).forEach(a => asked.add(a)); }

  return { id: 'warehouse', title: 'PreQueL', windowTitle: 'PreQueL - SalesDW', iconSvg: ICON, noIcon: true,
    width: 820, height: 520, x: 200, y: 70, build, onClose, liveFile, askForGrid, dump, load, get state() { return st; }, query: q };
})();
