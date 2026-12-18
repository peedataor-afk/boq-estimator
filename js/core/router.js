(function (CEP) {
  const { $, f, esc, num, say } = CEP.core;
  const { S, loadPlatformState, savePlatformState } = CEP.storage;

  let currentRoute = 'dashboard';
  let clockTimer = null;
  let suppressHashSync = false;
  const listeners = [];
  const routeMap = new Map();
  const flatNodes = [];

  function indexNavTree(nodes, trail = []) {
    for (const node of nodes || []) {
      const nextTrail = [...trail, node.label];
      const entry = {
        node,
        trail: nextTrail,
        breadcrumb: nextTrail.join(' > ')
      };
      if (node.route && !routeMap.has(node.route)) {
        routeMap.set(node.route, entry);
      }
      flatNodes.push(entry);
      if (Array.isArray(node.children) && node.children.length) {
        indexNavTree(node.children, nextTrail);
      }
    }
  }

  function parseHashRoute() {
    const raw = String(window.location.hash || '').replace(/^#\/?/, '').trim();
    return raw || '';
  }

  function writeHash(route, replace = false) {
    const targetHash = `#/${route || 'dashboard'}`;
    if (window.location.hash === targetHash) return;
    suppressHashSync = true;
    try {
      if (replace && window.history?.replaceState) {
        window.history.replaceState(null, '', targetHash);
      } else {
        window.location.hash = targetHash;
      }
    } finally {
      setTimeout(() => {
        suppressHashSync = false;
      }, 0);
    }
  }

  function isLocked(node) {
    return Boolean(node && node.status === 'wip' && !CEP.devMode.isDev());
  }

  function getEntry(route) {
    return routeMap.get(route) || null;
  }

  function getFlatNodes() {
    return flatNodes;
  }

  function getRouteTrail(route) {
    const entry = routeMap.get(route);
    return entry?.trail ? [...entry.trail] : [];
  }

  function getRoute() {
    return currentRoute;
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function formatThaiClock(date) {
    const days = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
    const months = [
      'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
      'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
    ];
    const d = days[date.getDay()];
    const day = date.getDate();
    const m = months[date.getMonth()];
    const y = date.getFullYear() + 543;
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `วัน${d}ที่ ${day} ${m} ${y} · ${hh}:${mm} น.`;
  }

  function computeBoqMetrics() {
    let direct = 0;
    for (const r of S.rows || []) {
      direct += num(r.qty) * (num(r.mat) + num(r.lab));
    }
    const ovh = num($("ovh")?.value ?? S.vals?.ovh ?? 12);
    const cont = num($("cont")?.value ?? S.vals?.cont ?? 3);
    const vat = num($("vat")?.value ?? S.vals?.vat ?? 7);
    const pre = direct * (1 + (ovh + cont) / 100);
    const total = pre * (1 + vat / 100);
    return {
      projectName: ($("pname")?.value || S.vals?.pname || '').trim() || 'ยังไม่ระบุชื่อโครงการ',
      rowCount: Array.isArray(S.rows) ? S.rows.length : 0,
      total
    };
  }

  function renderDashboardShell() {
    const host = $("view-dashboard");
    if (!host) return;
    if (CEP.modules?.dashboard?.render) {
      CEP.modules.dashboard.render(host);
      return;
    }

    const plat = loadPlatformState();
    const cfg = CEP.config.platform || {};
    const platformName = (plat.platformName || cfg.defaultName || 'ช่างหัวใจฟู').trim();
    const metrics = computeBoqMetrics();
    const now = new Date();
    const h = now.getHours();
    const greet = h < 12 ? 'สวัสดีตอนเช้า' : h < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น';
    const readyTools = [
      { route: 'boq/soil', title: 'ถอดปริมาณงานดิน', sub: 'ขุดดิน · ถมกลับคืน · ถมปรับระดับ', icon: 'soil', color: 'amber' },
      { route: 'boq/footing', title: 'ถอดปริมาณงานฐานราก', sub: 'รองรับ 6 รูปทรง + 2D/3D 360°', icon: 'footing', color: 'emerald' },
      { route: 'boq/column', title: 'ถอดปริมาณงานเสา', sub: 'เสาตอม่อ · เสาชั้น · เสาเหลี่ยม/กลม', icon: 'column', color: 'cyan' },
      { route: 'boq/beam', title: 'ถอดปริมาณงานคาน', sub: 'GB/B/RB · คอม้า · เหล็กเสริมพิเศษ', icon: 'beam', color: 'blue' }
    ];

    host.innerHTML = `<div class="shell-panel">
      <div class="shell-header-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <h2>${esc(platformName)}</h2>
            <p class="sub" style="margin:4px 0 2px">${esc(greet)} · ${esc(cfg.subtitle || 'Construction Engineering Platform')}</p>
            <p id="shell-clock" class="sub" style="margin:0;font-size:.82rem">${esc(formatThaiClock(now))}</p>
          </div>
          <button type="button" class="primary" data-nav-route="boq/soil">เปิดระบบถอดปริมาณ BOQ</button>
        </div>
      </div>

      <div class="shell-grid-4">
        <div class="shell-stat-card">
          <span class="sb-ic-box c-blue">${CEP.icons.svg('file', 20)}</span>
          <div><div class="stat-val" style="font-size:1rem">${esc(metrics.projectName)}</div><div class="stat-lbl">โครงการปัจจุบัน</div></div>
        </div>
        <div class="shell-stat-card">
          <span class="sb-ic-box c-emerald">${CEP.icons.svg('table', 20)}</span>
          <div><div class="stat-val">${metrics.rowCount} รายการ</div><div class="stat-lbl">รายการในตาราง BOQ</div></div>
        </div>
        <div class="shell-stat-card">
          <span class="sb-ic-box c-amber">${CEP.icons.svg('summary', 20)}</span>
          <div><div class="stat-val">${f(metrics.total)} บาท</div><div class="stat-lbl">ยอดประมาณการรวม</div></div>
        </div>
        <div class="shell-stat-card">
          <span class="sb-ic-box c-cyan">${CEP.icons.svg('calculator', 20)}</span>
          <div><div class="stat-val">4 หมวด</div><div class="stat-lbl">เครื่องมือคำนวณพร้อมใช้งาน</div></div>
        </div>
      </div>

      <div class="shell-card">
        <h3>เครื่องมือถอดปริมาณและประมาณราคาที่พร้อมใช้งาน</h3>
        <div class="shell-tools-grid">
          ${readyTools.map(tool => `<button type="button" class="shell-tool-btn" data-nav-route="${tool.route}">
            <span class="sb-ic-box c-${tool.color}">${CEP.icons.svg(tool.icon, 20)}</span>
            <span><b style="display:block;font-size:.9rem">${esc(tool.title)}</b><small style="color:var(--text-secondary)">${esc(tool.sub)}</small></span>
          </button>`).join('')}
        </div>
      </div>
    </div>`;

    host.querySelectorAll('[data-nav-route]').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.navRoute));
    });

    clearInterval(clockTimer);
    clockTimer = setInterval(() => {
      const el = $("shell-clock");
      if (el && currentRoute === 'dashboard') el.textContent = formatThaiClock(new Date());
    }, 30000);
  }

  function renderPage(route, entry) {
    const host = $("view-page");
    if (!host) return;
    const plat = loadPlatformState();
    const cfg = CEP.config.platform || {};

    if (route === 'favorites') {
      const favs = Array.isArray(plat.favorites) ? plat.favorites : [];
      const cards = favs.map(r => routeMap.get(r)).filter(Boolean);
      host.innerHTML = `<div class="shell-panel">
        <div class="shell-card">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
            <span class="sb-ic-box c-amber">${CEP.icons.svg('star', 20)}</span>
            <div><h2>รายการโปรด</h2><p class="sub" style="margin:2px 0 0;font-size:.84rem">ทางลัดไปยังเครื่องมือที่คุณใช้งานเป็นประจำ</p></div>
          </div>
          ${cards.length ? `<div class="shell-tools-grid">${cards.map(({ node, breadcrumb }) => `<button type="button" class="shell-tool-btn" data-nav-route="${esc(node.route)}">
            <span class="sb-ic-box c-${node.color || 'blue'}">${CEP.icons.svg(node.icon || 'star', 20)}</span>
            <span><b style="display:block;font-size:.9rem">${esc(node.label)}</b><small style="color:var(--text-secondary)">${esc(breadcrumb)}</small></span>
          </button>`).join('')}</div>` : `<div class="shell-empty">ยังไม่มีรายการโปรด — คุณสามารถกดรูปดาวบนการ์ดเครื่องมือในหน้าหลักเพื่อปักหมุดได้ทันที</div>`}
        </div>
      </div>`;
      host.querySelectorAll('[data-nav-route]').forEach(b => b.addEventListener('click', () => navigate(b.dataset.navRoute)));
      return;
    }

    if (route === 'settings') {
      const currentName = (plat.platformName || cfg.defaultName || 'ช่างหัวใจฟู').trim();
      const curTheme = CEP.theme.getTheme();
      const isDev = CEP.devMode.isDev();
      const platVersion = (cfg.version || '2.0.0').trim();
      host.innerHTML = `<div class="shell-panel">
        <div class="shell-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px">
            <div style="display:flex;align-items:center;gap:10px">
              <span class="sb-ic-box c-slate">${CEP.icons.svg('settings', 20)}</span>
              <div><h2>ตั้งค่าระบบ</h2><p class="sub" style="margin:2px 0 0;font-size:.84rem">กำหนดชื่อแพลตฟอร์ม ธีมหน้าจอ และเครื่องมือผู้พัฒนา</p></div>
            </div>
            <span class="boq-std-badge">เวอร์ชัน v${esc(platVersion)}</span>
          </div>
          <div class="shell-settings-form">
            <div>
              <label for="setPlatformName">ชื่อแพลตฟอร์ม</label>
              <input id="setPlatformName" type="text" value="${esc(currentName)}" placeholder="${esc(cfg.defaultName || 'ช่างหัวใจฟู')}">
            </div>
            <div>
              <label for="setTheme">ธีมระบบ</label>
              <select id="setTheme">
                <option value="dark"${curTheme === 'dark' ? ' selected' : ''}>มืด (Dark Enterprise)</option>
                <option value="light"${curTheme === 'light' ? ' selected' : ''}>สว่าง (Light)</option>
                <option value="auto"${curTheme === 'auto' ? ' selected' : ''}>ตามอุปกรณ์</option>
              </select>
            </div>
          </div>
          <div class="tools" style="margin-top:14px">
            <button type="button" class="primary" id="savePlatformSettingsBtn">บันทึกการตั้งค่า</button>
            <button type="button" id="toggleDevFromSettingsBtn">${CEP.icons.svg(isDev ? 'unlock' : 'lock', 16)} <span>${isDev ? 'ล็อกกลับมุมมองผู้ใช้ทั่วไป' : 'เข้าสู่โหมดผู้พัฒนา'}</span></button>
          </div>
        </div>
      </div>`;

      $("setTheme").addEventListener('change', e => CEP.theme.setTheme(e.target.value));
      $("savePlatformSettingsBtn").addEventListener('click', () => {
        const next = loadPlatformState();
        next.platformName = ($("setPlatformName").value || '').trim() || cfg.defaultName || 'ช่างหัวใจฟู';
        savePlatformState(next);
        CEP.modules?.dashboard?.syncTitle?.();
        say('บันทึกการตั้งค่าแพลตฟอร์มแล้ว');
      });
      $("toggleDevFromSettingsBtn").addEventListener('click', () => CEP.devMode.toggleDevModal());
      return;
    }

    const node = entry?.node || { label: route, icon: 'layers', color: 'slate', status: 'wip' };
    host.innerHTML = `<div class="shell-panel">
      <div class="shell-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:12px">
            <span class="sb-ic-box c-${node.color || 'slate'}">${CEP.icons.svg(node.icon || 'layers', 20)}</span>
            <div>
              <h2>${esc(node.label)}</h2>
              <p class="sub" style="margin:2px 0 0;font-size:.82rem">${esc(entry?.breadcrumb || route)}</p>
            </div>
          </div>
          <span class="sb-wip-tag">กำลังพัฒนา · มุมมองผู้พัฒนา</span>
        </div>
        <div class="shell-empty" style="margin-top:14px">
          โมดูลนี้อยู่ในแผนพัฒนาต่อเนื่องระยะถัดไป (ยังไม่เปิดใช้งานสำหรับผู้ใช้ทั่วไป)
        </div>
      </div>
    </div>`;
  }

  function recordRecent(route) {
    if (!route || route === 'dashboard' || route === 'dev-mode') return;
    const plat = loadPlatformState();
    const list = Array.isArray(plat.recent) ? plat.recent.filter(r => r !== route) : [];
    list.unshift(route);
    plat.recent = list.slice(0, 8);
    plat.activeRoute = route;
    savePlatformState(plat);
  }

  function saveActiveRoute(route) {
    const plat = loadPlatformState();
    plat.activeRoute = route;
    savePlatformState(plat);
  }

  function navigate(route, opts = {}) {
    const target = route || 'dashboard';
    const entry = routeMap.get(target);
    if (entry && entry.node.action === 'toggle-dev') {
      CEP.devMode.toggleDevModal();
      return false;
    }
    if (entry && isLocked(entry.node)) {
      say(`หมวด "${entry.node.label}" อยู่ระหว่างการพัฒนา`);
      return false;
    }

    currentRoute = target;
    if (!opts.skipHistory) recordRecent(target);
    else saveActiveRoute(target);
    if (!opts.fromHash) {
      writeHash(target, Boolean(opts.replaceHash));
    }

    const dashEl = $("view-dashboard");
    const boqEl = $("view-boq");
    const pageEl = $("view-page");
    const isBoq = target === 'boq' || target.startsWith('boq/');

    if (dashEl) dashEl.hidden = target !== 'dashboard';
    if (boqEl) boqEl.hidden = !isBoq;
    if (pageEl) pageEl.hidden = target === 'dashboard' || isBoq;

    if (target === 'dashboard') {
      renderDashboardShell();
    } else if (isBoq) {
      CEP.boq.core?.openRoute?.(target);
    } else {
      renderPage(target, entry);
    }

    for (const fn of listeners) fn(currentRoute, entry);
    if (!opts.preserveScroll && !isBoq) window.scrollTo({ top: 0, behavior: 'auto' });
    return true;
  }

  function syncRoute(route, opts = {}) {
    if (!route) return;
    const entry = routeMap.get(route) || null;
    currentRoute = route;
    if (!opts.skipHistory) recordRecent(route);
    else saveActiveRoute(route);
    if (!opts.fromHash) {
      writeHash(route, Boolean(opts.replaceHash));
    }
    for (const fn of listeners) fn(currentRoute, entry);
  }

  function handleHashChange() {
    if (suppressHashSync) return;
    const hashRoute = parseHashRoute() || 'dashboard';
    const entry = routeMap.get(hashRoute);
    if (!entry) {
      navigate('dashboard', { skipHistory: true, replaceHash: true });
      return;
    }
    if (isLocked(entry.node)) {
      say(`หมวด "${entry.node.label}" อยู่ระหว่างการพัฒนา`);
      writeHash(currentRoute || 'dashboard', true);
      return;
    }
    if (hashRoute !== currentRoute) {
      navigate(hashRoute, { fromHash: true });
    }
  }

  function init() {
    routeMap.clear();
    flatNodes.length = 0;
    indexNavTree(CEP.config.navigation || []);

    CEP.devMode.onChange(isDev => {
      const entry = routeMap.get(currentRoute);
      if (!isDev && entry && entry.node.status === 'wip') {
        navigate('dashboard', { skipHistory: true, replaceHash: true });
      } else if (currentRoute === 'dashboard') {
        renderDashboardShell();
      } else if (currentRoute === 'settings') {
        renderPage('settings', entry);
      } else if (currentRoute === 'boq') {
        CEP.boq.core?.openRoute?.('boq');
      }
    });

    window.addEventListener('hashchange', handleHashChange);

    const plat = loadPlatformState();
    const hashRoute = parseHashRoute();
    let initial = 'dashboard';
    if (hashRoute) {
      const hEntry = routeMap.get(hashRoute);
      if (hEntry && !isLocked(hEntry.node)) {
        initial = hashRoute;
      } else if (hEntry && isLocked(hEntry.node)) {
        say(`หมวด "${hEntry.node.label}" อยู่ระหว่างการพัฒนา`);
      }
    } else if (plat.activeRoute && routeMap.has(plat.activeRoute) && !isLocked(routeMap.get(plat.activeRoute).node)) {
      initial = plat.activeRoute;
    }
    navigate(initial, { skipHistory: true, preserveScroll: true, replaceHash: true });
  }

  CEP.router = {
    navigate,
    syncRoute,
    getRoute,
    getEntry,
    getRouteTrail,
    getFlatNodes,
    parseHashRoute,
    isLocked,
    onChange,
    init
  };
})(window.CEP);
