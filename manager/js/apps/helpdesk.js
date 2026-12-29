// ServiceNever: the IT helpdesk portal. Request app access, watch tickets sit in Pending, or call and wait.
const HelpdeskApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <circle cx="16" cy="16" r="13" fill="#566573" stroke="#000" stroke-width="2"/>
    <path d="M9 18v-3a7 7 0 0 1 14 0v3" fill="none" stroke="#fff" stroke-width="2.5"/>
    <rect x="7" y="17" width="4" height="6" rx="1" fill="#fff"/><rect x="21" y="17" width="4" height="6" rx="1" fill="#fff"/></svg>`;
  let rootEl = null, chosen = 'quack', mashCount = 0;
  const NEED = 10;

  function build(root, arg) {
    rootEl = root;
    if (arg) chosen = arg;
    render();
    Game.on('helpdesk', render, root);
    Game.on('access', render, root);
  }
  function onArg(a) { chosen = a; render(); }

  function render() {
    if (!rootEl || !rootEl.isConnected) return;
    const open = Game.features.itAccess ? Object.keys(Access.LOCKED).filter(a => Access.state[a] === 'locked') : [];
    if (!open.includes(chosen)) chosen = open[0];
    rootEl.innerHTML = `
      <div class="hd-app">
        <div class="hd-banner"><b>ServiceNever</b> <span>IT Self-Service Portal</span><span class="sp"></span>
          <button class="bevel-btn" data-call>\u{1F4DE} Call the Helpdesk</button></div>
        <div class="hd-main">
          <div class="hd-form bevel-in">
            <div class="hd-h">New request</div>
            ${open.length ? `
              <div class="hd-row"><span>Type</span><select disabled><option>Access request</option></select></div>
              <div class="hd-row"><span>Application</span>${open.map(a => `<label class="hd-app-opt"><input type="radio" name="hdapp" value="${a}" ${a === chosen ? 'checked' : ''}> ${Access.LOCKED[a]}</label>`).join('')}</div>
              <div class="hd-row col"><span>Business justification</span><div class="mash bevel-in ${mashCount ? '' : 'empty'}" tabindex="0" data-mash></div>
                <div class="meter bevel-in"><i style="width:${Math.min(100, mashCount / NEED * 100)}%"></i></div></div>
              <button class="bevel-btn hd-submit" data-submit ${mashCount >= NEED ? '' : 'disabled'}>Submit</button>`
              : '<div class="pick-empty">Nothing left to request.<br><small>Enjoy your access.</small></div>'}
          </div>
          <div class="hd-list bevel-in">
            <div class="hd-h">My tickets</div>
            ${Access.tickets.length ? `<table class="hd-table"><tr><th>Number</th><th>App</th><th>Opened</th><th>Status</th></tr>
              ${Access.tickets.map(t => `<tr><td>${t.id}</td><td>${Access.LOCKED[t.app]}</td><td>${t.opened}</td>
              <td class="st-${t.status.replace(/\s/g, '')}">${t.status}</td></tr>`).join('')}</table>`
              : '<div class="pick-empty"><small>No tickets. Yet.</small></div>'}
            <div class="hd-tip">\u{1F4A1} Tip: tickets may take 3-5 business days.</div>
          </div>
        </div>
      </div>`;
    rootEl.querySelector('[data-call]').addEventListener('click', () => { Sound.unlock(); Access.call(); });
    rootEl.querySelectorAll('input[name=hdapp]').forEach(r => r.addEventListener('change', () => { chosen = r.value; Sound.click(); }));
    const mash = rootEl.querySelector('[data-mash]');
    if (mash) {
      mash.textContent = '≈~'.repeat(Math.floor(mashCount / 2));
      mash.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1 && e.key !== 'Enter') return;
        e.preventDefault(); e.stopPropagation();
        Sound.clack(); Game.stat('keys');
        mashCount++;
        mash.classList.remove('empty');
        mash.textContent += mashCount % 2 ? '≈' : '~ ';
        rootEl.querySelector('.meter i').style.width = Math.min(100, mashCount / NEED * 100) + '%';
        rootEl.querySelector('[data-submit]').disabled = mashCount < NEED;
      });
      setTimeout(() => mash.focus(), 0);
    }
    const sub = rootEl.querySelector('[data-submit]');
    if (sub) sub.addEventListener('click', () => {
      Sound.whoosh();
      Access.request(chosen);
      mashCount = 0;
      OS.toast(`${ICON}<div><b>Ticket submitted</b><br>${Access.LOCKED[chosen]} access</div>`, { timeout: 3500 });
      render();
    });
  }

  // Always on the desktop, top right, next to the meters (Josh, Nov 6). IT's first email says where it is.
  return { id: 'helpdesk', title: 'IT Helpdesk', windowTitle: 'ServiceNever - IT Helpdesk', iconSvg: ICON, iconAt: { x: 950, y: 8 },
    width: 760, height: 470, x: 260, y: 110, build, onArg };
})();
