(function (CEP) {
  const { $, esc } = CEP.core;
  const { S, loadPlatformState, savePlatformState } = CEP.storage;

  let collapsed = false;
  let expandedIds = new Set(['boq', 'boq-structural']);
  let activeRoute = 'dashboard';
  let tipTimer = null;

  function isMobile() {
    return window.innerWidth < 768;
  }

  function categoryCounts() {
    const counts = {};
    for (const r of S.rows || []) {
      counts[r.cat] = (counts[r.cat] || 0) + 1;
    }
    return counts;
  }

  const ROUTE_TO_CAT = {
    'boq/soil': 'งานดิน',
    'boq/footing': 'งานฐานราก',
    'boq/column': 'งานเสา',
    'boq/beam': 'งานคาน',
    'boq/slab': 'งานพื้น',
    'boq/stair': 'งานบันได',
    'boq/rebar': 'เหล็กเสริมกรมบัญชีกลาง',
    'boq/roof': 'งานหลังคา'
  };

  function hasActiveDescendant(node, route) {
    if (!node) return false;
    if (node.route === route) return true;
    return Array.isArray(node.children) && node.children.some(ch => hasActiveDescendant(ch, route));
  }

  function saveSidebarPrefs() {
    const plat = loadPlatformState();
    plat.sidebarCollapsed = collapsed;
    plat.expandedMenus = [...expandedIds];
    savePlatformState(plat);
  }

  function applyShellClasses() {
    const shell = document.querySelector('.app-shell');
    if (!shell) return;
    shell.classList.toggle('sidebar-collapsed', collapsed && !isMobile());
  }

  function closeMobileDrawer() {
    const shell = document.querySelector('.app-shell');
    const backdrop = $("sidebar-backdrop");
    if (shell) shell.classList.remove('sidebar-mobile-open');
    if (backdrop) backdrop.hidden = true;
  }

  function toggle() {
    const shell = document.querySelector('.app-shell');
    const backdrop = $("sidebar-backdrop");
    if (isMobile()) {
      const opening = !shell.classList.contains('sidebar-mobile-open');
      shell.classList.toggle('sidebar-mobile-open', opening);
      if (backdrop) backdrop.hidden = !opening;
      return;
    }
    collapsed = !collapsed;
    applyShellClasses();
    hideTooltip();
    saveSidebarPrefs();
  }

  function hideTooltip() {
    clearTimeout(tipTimer);
    const tip = $("sb-tooltip");
    if (tip) tip.hidden = true;
  }

  function showTooltip(btn, opts = {}) {
    if (!btn) return;
    const tip = $("sb-tooltip");
    if (!tip) return;
    const label = btn.dataset.tipLabel || '';
    const wip = btn.dataset.tipWip === '1';
    const showInExpanded = wip;
    if (collapsed && !isMobile()) {
      if (!label) return;
      tip.innerHTML = wip
        ? `<span>${esc(label)}</span><span class="sb-tip-status">อยู่ระหว่างการพัฒนา</span>`
        : `<span>${esc(label)}</span>`;
      const rect = btn.getBoundingClientRect();
      tip.style.left = '68px';
      tip.style.top = `${Math.max(66, Math.round(rect.top + rect.height / 2 - 16))}px`;
      tip.hidden = false;
    } else if (showInExpanded) {
      tip.innerHTML = `<span class="sb-tip-status">อยู่ระหว่างการพัฒนา</span>`;
      tip.hidden = false;
      const rect = btn.getBoundingClientRect();
      const tipW = tip.offsetWidth || 160;
      const maxLeft = Math.max(12, window.innerWidth - tipW - 12);
      const targetLeft = isMobile() ? Math.min(maxLeft, 24) : Math.min(maxLeft, Math.round(rect.right - 12));
      tip.style.left = `${targetLeft}px`;
      tip.style.top = `${Math.max(66, Math.round(rect.top + rect.height / 2 - 16))}px`;
    } else {
      hideTooltip();
      return;
    }
    clearTimeout(tipTimer);
    if (opts.autoHideMs) {
      tipTimer = setTimeout(hideTooltip, opts.autoHideMs);
    }
  }

  function renderL3(nodes, dev, counts) {
    return `<div class="sb-children-l3">${nodes.map(n => {
      const wip = n.status === 'wip';
      const locked = wip && !dev;
      const act = n.route === activeRoute;
      const cat = ROUTE_TO_CAT[n.route];
      const cnt = cat ? (counts[cat] || 0) : 0;
      return `<button type="button" class="sb-subbtn${act ? ' is-active' : ''}${wip ? ' is-wip' : ''}" data-sb-route="${esc(n.route)}" data-sb-id="${esc(n.id)}" data-tip-label="${esc(n.label)}" data-tip-wip="${wip ? '1' : '0'}"${locked ? ' aria-disabled="true" data-locked="1"' : ''} title="${wip ? 'อยู่ระหว่างการพัฒนา' : ''}">
        ${CEP.icons.svg(n.icon || 'box', 15)}
        <span class="sb-sublabel">${esc(n.label)}</span>
        ${cnt > 0 ? `<em class="sb-badge">${cnt}</em>` : ''}
        ${locked ? `<span class="sb-lock" aria-hidden="true">${CEP.icons.svg('lock', 12)}</span>` : ''}
      </button>`;
    }).join('')}</div>`;
  }

  function renderL2(nodes, dev, counts) {
    return `<div class="sb-children">${nodes.map(n => {
      const hasKids = Array.isArray(n.children) && n.children.length > 0;
      const open = expandedIds.has(n.id) || hasActiveDescendant(n, activeRoute);
      const wip = n.status === 'wip';
      const locked = wip && !dev;
      const act = n.route && n.route === activeRoute;
      const meta = locked
        ? `<span class="sb-lock" aria-hidden="true">${CEP.icons.svg('lock', 12)}</span>`
        : (hasKids ? `<span class="sb-chev" aria-hidden="true">${CEP.icons.svg('chevron-right', 14)}</span>` : '');

      const btn = `<button type="button" class="sb-subbtn${act ? ' is-active' : ''}${wip ? ' is-wip' : ''}" data-sb-route="${esc(n.route || '')}" data-sb-id="${esc(n.id)}" data-sb-has-kids="${hasKids ? '1' : '0'}" data-tip-label="${esc(n.label)}" data-tip-wip="${wip ? '1' : '0'}"${locked ? ' aria-disabled="true" data-locked="1"' : ''} title="${wip ? 'อยู่ระหว่างการพัฒนา' : ''}">
        ${CEP.icons.svg(n.icon || 'layers', 16)}
        <span class="sb-sublabel">${esc(n.label)}</span>
        ${meta}
      </button>`;

      if (!hasKids) return btn;
      return `<div class="sb-group-l2${open ? ' is-open' : ''}">${btn}${renderL3(n.children, dev, counts)}</div>`;
    }).join('')}</div>`;
  }

  function render() {
    const sb = $("sidebar");
    if (!sb) return;
    const nav = CEP.config.navigation || [];
    const dev = CEP.devMode.isDev();
    const counts = categoryCounts();
    const totalRows = Array.isArray(S.rows) ? S.rows.length : 0;

    sb.innerHTML = `<div class="sb-list">${nav.map(n => {
      const hasKids = Array.isArray(n.children) && n.children.length > 0;
      const open = expandedIds.has(n.id) || hasActiveDescendant(n, activeRoute);
      const wip = n.status === 'wip';
      const locked = wip && !dev;
      const isDevItem = n.action === 'toggle-dev';
      const act = (n.route === activeRoute && !open) || (n.route === activeRoute && !hasKids) || (isDevItem && dev) || (!open && hasActiveDescendant(n, activeRoute));
      const badgeVal = n.id === 'boq' ? totalRows : 0;
      const iconName = isDevItem && dev ? 'unlock' : (n.icon || 'box');

      const rightParts = [];
      if (badgeVal > 0) rightParts.push(`<em class="sb-badge">${badgeVal > 99 ? '99+' : badgeVal}</em>`);
      if (locked) {
        rightParts.push(`<span class="sb-lock" aria-hidden="true">${CEP.icons.svg('lock', 13)}</span>`);
      } else if (hasKids) {
        rightParts.push(`<span class="sb-chev" aria-hidden="true">${CEP.icons.svg('chevron-right', 15)}</span>`);
      }

      const btn = `<button type="button" class="sb-btn${act ? ' is-active' : ''}${wip ? ' is-wip' : ''}" data-sb-id="${esc(n.id)}" data-sb-route="${esc(n.route || '')}" data-sb-action="${esc(n.action || '')}" data-sb-has-kids="${hasKids ? '1' : '0'}" data-tip-label="${esc(n.label)}" data-tip-wip="${wip ? '1' : '0'}"${locked ? ' aria-disabled="true" data-locked="1"' : ''} title="${wip ? 'อยู่ระหว่างการพัฒนา' : ''}" aria-label="${esc(n.label)}">
        <span class="sb-ic-box c-${n.color || 'slate'}">${CEP.icons.svg(iconName, 20)}${badgeVal > 0 ? `<em class="sb-rail-badge">${badgeVal > 99 ? '99+' : badgeVal}</em>` : ''}</span>
        <span class="sb-label">${esc(n.label)}</span>
        <span class="sb-meta">${rightParts.join('')}</span>
      </button>`;

      if (!hasKids) return `<div class="sb-group">${btn}</div>`;
      return `<div class="sb-group${open ? ' is-open' : ''}">${btn}${renderL2(n.children, dev, counts)}</div>`;
    }).join('')}</div>`;
  }

  function handleNavClick(btn) {
    if (!btn) return;
    if (btn.dataset.locked === '1' || btn.disabled) {
      showTooltip(btn, { autoHideMs: 2200 });
      return;
    }
    const id = btn.dataset.sbId;
    const route = btn.dataset.sbRoute;
    const action = btn.dataset.sbAction;
    const hasKids = btn.dataset.sbHasKids === '1';

    if (action === 'toggle-dev') {
      CEP.devMode.toggleDevModal();
      if (isMobile()) closeMobileDrawer();
      return;
    }

    if (hasKids) {
      if (collapsed && !isMobile()) {
        collapsed = false;
        applyShellClasses();
        expandedIds.add(id);
        saveSidebarPrefs();
        render();
        return;
      }
      if (expandedIds.has(id)) expandedIds.delete(id);
      else expandedIds.add(id);
      saveSidebarPrefs();
      render();
      return;
    }

    if (route) {
      CEP.router.navigate(route);
      if (isMobile()) closeMobileDrawer();
    }
  }

  function setActive(route) {
    activeRoute = route || 'dashboard';
    render();
  }

  function updateBadges() {
    render();
  }

  function init() {
    const plat = loadPlatformState();
    if (Array.isArray(plat.expandedMenus)) {
      expandedIds = new Set(plat.expandedMenus);
    }
    if (typeof plat.sidebarCollapsed === 'boolean') {
      collapsed = plat.sidebarCollapsed;
    } else {
      collapsed = window.innerWidth >= 768 && window.innerWidth < 1024;
    }

    applyShellClasses();
    render();

    const sb = $("sidebar");
    if (sb) {
      sb.addEventListener('click', e => handleNavClick(e.target.closest('button[data-sb-id]')));
      sb.addEventListener('mouseover', e => {
        const b = e.target.closest('button[data-sb-id]');
        if (b) showTooltip(b);
      });
      sb.addEventListener('mouseout', e => {
        if (!e.relatedTarget || !e.relatedTarget.closest?.('button[data-sb-id]')) hideTooltip();
      });
      sb.addEventListener('focusin', e => {
        const b = e.target.closest('button[data-sb-id]');
        if (b) showTooltip(b);
      });
      sb.addEventListener('focusout', hideTooltip);
      sb.addEventListener('scroll', hideTooltip, { passive: true });
    }

    $("sidebar-backdrop")?.addEventListener('click', closeMobileDrawer);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        hideTooltip();
        closeMobileDrawer();
      }
    });
    window.addEventListener('resize', () => {
      if (!isMobile()) closeMobileDrawer();
      applyShellClasses();
    });
    CEP.devMode.onChange(() => render());
    CEP.router.onChange(route => setActive(route));
  }

  CEP.ui.sidebar = {
    init,
    render,
    toggle,
    setActive,
    updateBadges
  };
})(window.CEP);
