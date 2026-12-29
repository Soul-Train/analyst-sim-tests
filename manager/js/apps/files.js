// My Files: one big list of everything you've downloaded, saved, exported or snipped.
// Newest first by default; click a column (Name, Type, Date modified, Size, Folder) to sort. Double-click to open.
const FilesApp = (() => {
  const ICON = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <path d="M2 8h11l3 3h14v17H2z" fill="#F2C230" stroke="#000" stroke-width="2"/>
    <path d="M2 13h28" stroke="#000" stroke-width="1.5"/></svg>`;

  function build(root) {
    root.innerHTML = `
      <div class="files-app one"><div class="files-main bevel-in" data-main></div></div>
      <div class="files-status bevel-out" data-status></div>`;
    const main = root.querySelector('[data-main]');
    function render() {
      const fs = Files.visible();
      if (!fs.length) {
        main.innerHTML = '<div class="pick-empty">Nothing here yet.<br><small>Click an email attachment to download it, save a sprintboard from Power BS, or export a table.</small></div>';
      } else {
        Files.table(main, fs, (f, dbl) => { if (dbl) Files.openFile(f); });
      }
      root.querySelector('[data-status]').textContent = `${fs.length} item(s) • newest first • click a column to sort`;
    }
    Game.on('files', render, root);
    render();
  }

  return { id: 'files', title: 'My Files', windowTitle: 'My Files', iconSvg: ICON, width: 680, height: 400, x: 330, y: 140, build };
})();
