(function (CEP) {
  const { $, esc } = CEP.core;
  const { S } = CEP.storage;

  let cmdIndex = 0;
  let cmdResults = [];

  function themeIconName(mode) {
    if (mode === 'light') return 'sun';
    if (mode === 'auto') return 'monitor';
    return 'moon';
  }

  function syncThemeIcon() {
    const btn = $("tbThemeBtn");
    if (!btn) return;
    const mode = CEP.theme.getTheme();
    const label = mode === 'dark' ? 'โหมดมืด' : mode === 'light' ? 'โหมดสว่าง' : 'ตามอุปกรณ์';
    btn.innerHTML = CEP.icons.svg(themeIconName(mode), 19);
    btn.title = `สลับธีมหน้าจอ (ปัจจุบัน: ${label})`;
  }

  function updateBadges() {
    const badge = $("tbBoqBadge");
    if (!badge) return;
    const count = Array.isArray(S.rows) ? S.rows.length : 0;
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count <= 0;
  }

  function syncActiveButtons(route) {
    const r = route || CEP.router.getRoute();
    const homeBtn = $("tbHomeBtn");
    const boqBtn = $("tbBoqBtn");
    const sumBtn = $("tbSumBtn");
    if (homeBtn) homeBtn.classList.toggle('is-active', r === 'dashboard');
    if (boqBtn) boqBtn.classList.toggle('is-active', r === 'boq' || (r.startsWith('boq/') && r !== 'boq/summary'));
    if (sumBtn) sumBtn.classList.toggle('is-active', r === 'boq/summary');
  }

  function renderCmdList(query = '') {
    const listEl = $("cmdList");
    if (!listEl) return;
    const q = String(query || '').trim().toLowerCase();
    const dev = CEP.devMode.isDev();
    const all = CEP.router.getFlatNodes().filter(({ node }) => node.searchable !== false);

    cmdResults = all.filter(({ node, breadcrumb }) => {
      if (!q) return true;
      return (
        node.label.toLowerCase().includes(q) ||
        breadcrumb.toLowerCase().includes(q) ||
        (node.route || '').toLowerCase().includes(q)
      );
    }).slice(0, 24);

    if (cmdIndex >= cmdResults.length) cmdIndex = 0;

    if (!cmdResults.length) {
      listEl.innerHTML = '<div class="shell-empty" style="margin:6px">ไม่พบเมนูที่ตรงกับคำค้นหา</div>';
      return;
    }

    listEl.innerHTML = cmdResults.map((entry, idx) => {
      const { node, breadcrumb } = entry;
      const wip = node.status === 'wip';
      const locked = wip && !dev;
      return `<button type="button" class="cmd-item${idx === cmdIndex ? ' is-selected' : ''}${wip ? ' is-wip' : ''}" data-cmd-idx="${idx}"${locked ? ' disabled aria-disabled="true"' : ''}>
        <span class="sb-ic-box c-${node.color || 'blue'}" style="width:32px;height:32px">${CEP.icons.svg(node.icon || 'box', 17)}</span>
        <span class="cmd-item-info">
          <div class="cmd-item-title">${esc(node.label)}</div>
          <div class="cmd-item-path">${esc(breadcrumb)}</div>
        </span>
        ${wip ? `<span class="sb-wip-tag">กำลังพัฒนา</span>${locked ? CEP.icons.svg('lock', 14) : ''}` : ''}
      </button>`;
    }).join('');
  }

  function openSearch() {
    const dlg = $("cmd-dialog");
    const inp = $("cmdSearchInput");
    if (!dlg || !inp) return;
    cmdIndex = 0;
    inp.value = '';
    renderCmdList('');
    if (!dlg.open) dlg.showModal();
    inp.focus();
  }

  function triggerSelected() {
    const picked = cmdResults[cmdIndex];
    if (!picked) return;
    const { node } = picked;
    if (CEP.router.isLocked(node)) return;
    $("cmd-dialog")?.close();
    if (node.action === 'toggle-dev') CEP.devMode.toggleDevModal();
    else CEP.router.navigate(node.route);
  }

  function init() {
    const topbar = $("topbar");
    if (!topbar) return;

    topbar.innerHTML = `<div class="topbar-left">
      <button type="button" id="sbToggle" class="topbar-menu-btn" title="พับ / ขยายแถบเมนู" aria-label="สลับแถบเมนูด้านข้าง">${CEP.icons.svg('menu', 21)}</button>
      <button type="button" id="cmdOpenBtn" class="topbar-search-btn" title="ค้นหาเมนูทั้งหมด (Ctrl+K)">
        ${CEP.icons.svg('search', 16)}
        <span>ค้นหาเมนู</span>
        <kbd>Ctrl K</kbd>
      </button>
    </div>
    <div class="topbar-right">
      <button type="button" id="tbHomeBtn" class="topbar-icon-btn" title="หน้าหลัก Dashboard" aria-label="หน้าหลัก">${CEP.icons.svg('home', 19)}</button>
      <button type="button" id="tbBoqBtn" class="topbar-icon-btn" title="ประมาณราคาก่อสร้าง (BOQ)" aria-label="ประมาณราคาก่อสร้าง">${CEP.icons.svg('calculator', 19)}<em id="tbBoqBadge" class="topbar-badge" hidden></em></button>
      <button type="button" id="tbSumBtn" class="topbar-chip-btn" title="ดูตารางสรุปราคา BOQ">${CEP.icons.svg('summary', 16)}<span>สรุปราคา</span></button>
      <span class="topbar-divider" aria-hidden="true"></span>
      <button type="button" id="devBtn" class="dev-pill" title="สำหรับผู้พัฒนา (คีย์ลัด Ctrl+Shift+D)">สำหรับผู้พัฒนา</button>
      <button type="button" id="tbThemeBtn" class="topbar-icon-btn" title="สลับธีมหน้าจอ" aria-label="สลับธีม">${CEP.icons.svg('moon', 19)}</button>
      <button type="button" id="tbAppsBtn" class="topbar-icon-btn" title="เมนูด่วนและทั้งหมด (Ctrl+K)" aria-label="เมนูด่วน">${CEP.icons.svg('grid', 19)}</button>
    </div>`;

    $("sbToggle").addEventListener('click', () => CEP.ui.sidebar?.toggle?.());
    $("cmdOpenBtn").addEventListener('click', openSearch);
    $("tbAppsBtn").addEventListener('click', openSearch);
    $("tbHomeBtn").addEventListener('click', () => CEP.router.navigate('dashboard'));
    $("tbBoqBtn").addEventListener('click', () => CEP.router.navigate('boq'));
    $("tbSumBtn").addEventListener('click', () => CEP.router.navigate('boq/summary'));
    $("tbThemeBtn").addEventListener('click', () => {
      CEP.theme.cycleTheme();
      syncThemeIcon();
    });

    const cmdDlg = $("cmd-dialog");
    const cmdInp = $("cmdSearchInput");
    const cmdList = $("cmdList");
    const cmdClose = $("cmdCloseBtn");
    if (cmdClose && cmdDlg) cmdClose.addEventListener('click', () => cmdDlg.close());
    if (cmdInp) {
      cmdInp.addEventListener('input', () => {
        cmdIndex = 0;
        renderCmdList(cmdInp.value);
      });
      cmdInp.addEventListener('keydown', e => {
        if (!cmdResults.length) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          cmdIndex = (cmdIndex + 1) % cmdResults.length;
          renderCmdList(cmdInp.value);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          cmdIndex = (cmdIndex - 1 + cmdResults.length) % cmdResults.length;
          renderCmdList(cmdInp.value);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          triggerSelected();
        }
      });
    }
    if (cmdList) {
      cmdList.addEventListener('click', e => {
        const btn = e.target.closest('[data-cmd-idx]');
        if (!btn || btn.disabled) return;
        cmdIndex = Number(btn.dataset.cmdIdx);
        triggerSelected();
      });
    }

    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      }
    });

    CEP.theme.onChange(syncThemeIcon);
    CEP.router.onChange(syncActiveButtons);
    syncThemeIcon();
    updateBadges();
  }

  CEP.ui.topbar = {
    init,
    updateBadges,
    syncThemeIcon,
    openSearch
  };
})(window.CEP);
