(function (CEP) {
  const { $, f, esc, num, say } = CEP.core;
  const { S, loadPlatformState, savePlatformState } = CEP.storage;

  let activeFilter = 'all';
  let editingBrand = false;
  let editingUser = false;
  let editingFavs = false;
  let clockTimer = null;
  let lastHost = null;

  function formatThaiDateTime(date) {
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

  function formatTimeOnly(date) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm} น.`;
  }

  function getGreeting(date) {
    const h = date.getHours();
    if (h < 12) return 'สวัสดีตอนเช้า';
    if (h < 17) return 'สวัสดีตอนบ่าย';
    return 'สวัสดีตอนเย็น';
  }

  function getPlatformName() {
    const plat = loadPlatformState();
    const cfg = CEP.config.platform || {};
    return (plat.platformName || cfg.defaultName || 'ช่างหัวใจฟู').trim();
  }

  function setPlatformName(name) {
    const cfg = CEP.config.platform || {};
    const clean = String(name || '').trim() || cfg.defaultName || 'ช่างหัวใจฟู';
    const plat = loadPlatformState();
    plat.platformName = clean;
    savePlatformState(plat);
    syncTitle();
    return clean;
  }

  function syncTitle() {
    const cfg = CEP.config.platform || {};
    document.title = `${getPlatformName()} — ${cfg.subtitle || 'Construction Engineering Platform'}`;
  }

  function getUserLabel() {
    const plat = loadPlatformState();
    return String(plat.userLabel || '').trim();
  }

  function setUserLabel(label) {
    const plat = loadPlatformState();
    plat.userLabel = String(label || '').trim();
    savePlatformState(plat);
  }

  function getFavorites() {
    const plat = loadPlatformState();
    return Array.isArray(plat.favorites) ? plat.favorites : [];
  }

  function toggleFavorite(route) {
    if (!route) return false;
    const plat = loadPlatformState();
    const list = Array.isArray(plat.favorites) ? [...plat.favorites] : [];
    const idx = list.indexOf(route);
    let added = false;
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(route);
      added = true;
    }
    plat.favorites = list;
    savePlatformState(plat);
    if (lastHost && CEP.router.getRoute() === 'dashboard') {
      render(lastHost);
    }
    return added;
  }

  function moveFavorite(route, delta) {
    const plat = loadPlatformState();
    const list = Array.isArray(plat.favorites) ? [...plat.favorites] : [];
    const idx = list.indexOf(route);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return;
    const tmp = list[idx];
    list[idx] = list[nextIdx];
    list[nextIdx] = tmp;
    plat.favorites = list;
    savePlatformState(plat);
    if (lastHost && CEP.router.getRoute() === 'dashboard') {
      render(lastHost);
    }
  }

  function getRecent() {
    const plat = loadPlatformState();
    return Array.isArray(plat.recent) ? plat.recent : [];
  }

  function clearRecent() {
    const plat = loadPlatformState();
    plat.recent = [];
    savePlatformState(plat);
    if (lastHost && CEP.router.getRoute() === 'dashboard') {
      render(lastHost);
    }
    say('ล้างประวัติการใช้งานล่าสุดแล้ว');
  }

  function getBoqStats() {
    const rows = Array.isArray(S.rows) ? S.rows : [];
    let matSum = 0;
    let labSum = 0;
    const catCounts = {};
    for (const r of rows) {
      matSum += num(r.qty) * num(r.mat);
      labSum += num(r.qty) * num(r.lab);
      if (r.cat) catCounts[r.cat] = (catCounts[r.cat] || 0) + 1;
    }
    const direct = matSum + labSum;
    const ovh = num($("ovh")?.value ?? S.vals?.ovh ?? 12);
    const cont = num($("cont")?.value ?? S.vals?.cont ?? 3);
    const vat = num($("vat")?.value ?? S.vals?.vat ?? 7);
    const pre = direct * (1 + (ovh + cont) / 100);
    const total = pre * (1 + vat / 100);
    const area = num($("area")?.value ?? S.vals?.area ?? 0);
    const projectName = ($("pname")?.value || S.vals?.pname || '').trim() || 'ยังไม่ระบุชื่อโครงการ';

    const soilGroups = Array.isArray(S.soil?.groups) ? S.soil.groups.length : 1;
    const soilFills = Array.isArray(S.soil?.fills) ? S.soil.fills.length : 1;
    const footCount = Array.isArray(S.footings) && S.footings.length ? S.footings.length : 1;
    const colCount = Array.isArray(S.columns) && S.columns.length ? S.columns.length : 1;
    const beamCount = Array.isArray(S.beams) && S.beams.length ? S.beams.length : 1;

    return {
      projectName,
      area,
      rowCount: rows.length,
      matSum,
      labSum,
      direct,
      pre,
      total,
      perSqm: area > 0 ? total / area : 0,
      soilDrafts: soilGroups + soilFills,
      footDrafts: footCount,
      colDrafts: colCount,
      beamDrafts: beamCount,
      totalDrafts: soilGroups + soilFills + footCount + colCount + beamCount,
      catCounts
    };
  }

  function buildReadyTools(stats) {
    return [
      {
        route: 'boq/soil',
        group: 'structural',
        icon: 'soil',
        color: 'amber',
        title: 'ถอดปริมาณงานดิน',
        desc: 'ขุดดิน · ถมกลับคืน · ถมปรับระดับ · ภาพ 2D/3D',
        stat: `ร่างคำนวณ ${stats.soilDrafts} ชุด · ใน BOQ ${stats.catCounts['งานดิน'] || 0} รายการ`
      },
      {
        route: 'boq/footing',
        group: 'structural',
        icon: 'footing',
        color: 'emerald',
        title: 'ถอดปริมาณงานฐานราก',
        desc: '6 รูปทรงมาตรฐานไทย + รูปตัด/แปลน 2D + 3D 360°',
        stat: `แบบฐานราก ${stats.footDrafts} ชนิด · ใน BOQ ${stats.catCounts['งานฐานราก'] || 0} รายการ`
      },
      {
        route: 'boq/column',
        group: 'structural',
        icon: 'column',
        color: 'cyan',
        title: 'ถอดปริมาณงานเสา',
        desc: 'เสาตอม่อ · เสาแต่ละชั้น (สี่เหลี่ยม/กลม Ø) + 3D 360°',
        stat: `แบบเสา ${stats.colDrafts} ชนิด · ใน BOQ ${stats.catCounts['งานเสา'] || 0} รายการ`
      },
      {
        route: 'boq/beam',
        group: 'structural',
        icon: 'beam',
        color: 'blue',
        title: 'ถอดปริมาณงานคาน',
        desc: 'GB/B/RB · เหล็กคอม้า · เหล็กเสริมพิเศษ + หน้าตัด 2D/3D',
        stat: `แบบคาน ${stats.beamDrafts} ชนิด · ใน BOQ ${stats.catCounts['งานคาน'] || 0} รายการ`
      },
      {
        route: 'boq',
        group: 'boq',
        icon: 'grid',
        color: 'emerald',
        title: 'ภาพรวมประมาณราคา (BOQ)',
        desc: 'สรุปยอดรวม ค่าวัสดุ ค่าแรง และรายการที่ยังไม่กรอกราคา',
        stat: stats.rowCount > 0 ? `${stats.rowCount} รายการ · ${f(stats.total)} บาท` : 'พร้อมเริ่มประมาณราคา'
      },
      {
        route: 'boq/project',
        group: 'boq',
        icon: 'file',
        color: 'blue',
        title: 'ข้อมูลโครงการ',
        desc: 'กำหนดชื่อโครงการ พื้นที่ใช้สอย และธีมการทำงาน',
        stat: stats.area > 0 ? `พื้นที่ ${f(stats.area)} ตร.ม.` : 'ยังไม่ได้ระบุพื้นที่ใช้สอย'
      },
      {
        route: 'boq/table',
        group: 'boq',
        icon: 'table',
        color: 'cyan',
        title: 'ตารางประมาณราคา (BOQ)',
        desc: 'แก้ไขราคาต่อหน่วย ตรวจสอบที่มา ส่งออก CSV / PDF',
        stat: stats.rowCount > 0 ? `${stats.rowCount} รายการในตาราง` : 'ยังไม่มีรายการในตาราง'
      },
      {
        route: 'boq/summary',
        group: 'boq',
        icon: 'summary',
        color: 'emerald',
        title: 'สรุปราคาประมาณการ',
        desc: 'รวมค่าวัสดุ ค่าแรง ค่าดำเนินการ และภาษีมูลค่าเพิ่ม',
        stat: stats.total > 0 ? `รวมทั้งสิ้น ${f(stats.total)} บาท` : 'ยังไม่มีมูลค่าประมาณการ'
      },
      {
        route: 'settings',
        group: 'system',
        icon: 'settings',
        color: 'slate',
        title: 'ตั้งค่าระบบ',
        desc: 'ปรับชื่อแพลตฟอร์ม ธีมหน้าจอ และโหมดผู้พัฒนา',
        stat: CEP.devMode.isDev() ? 'โหมดผู้พัฒนา: เปิดใช้งาน' : 'โหมดผู้ใช้ทั่วไป'
      }
    ];
  }

  function collectWipModules() {
    const out = [];
    function walk(nodes, parentLabel) {
      for (const n of nodes || []) {
        if (n.status === 'wip') {
          const childCount = Array.isArray(n.children) ? n.children.length : 0;
          out.push({
            id: n.id,
            label: n.label,
            icon: n.icon || 'layers',
            color: n.color || 'slate',
            route: n.route || '',
            sub: childCount ? `${childCount} โมดูลย่อย` : (parentLabel || 'โมดูลหลักของแพลตฟอร์ม')
          });
        } else if (Array.isArray(n.children) && n.children.length) {
          walk(n.children, n.label);
        }
      }
    }
    walk(CEP.config.navigation || [], '');
    return out;
  }

  function render(host) {
    if (!host) return;
    lastHost = host;
    syncTitle();

    const now = new Date();
    const dev = CEP.devMode.isDev();
    const stats = getBoqStats();
    const platformName = getPlatformName();
    const userLabel = getUserLabel();
    const greetText = userLabel ? `${getGreeting(now)} ${userLabel}` : getGreeting(now);
    const subtitle = (CEP.config.platform && CEP.config.platform.subtitle) || 'Construction Engineering Platform';
    const readyTools = buildReadyTools(stats);
    const filteredTools = activeFilter === 'all' ? readyTools : readyTools.filter(t => t.group === activeFilter);
    const favRoutes = getFavorites();
    const favSet = new Set(favRoutes);
    const favEntries = favRoutes.map(r => {
      const tool = readyTools.find(t => t.route === r);
      if (tool) return { route: tool.route, label: tool.title, icon: tool.icon, color: tool.color };
      const entry = CEP.router.getEntry?.(r);
      if (entry && !CEP.router.isLocked(entry.node)) {
        return { route: entry.node.route, label: entry.node.label, icon: entry.node.icon || 'star', color: entry.node.color || 'blue' };
      }
      return null;
    }).filter(Boolean);

    const recentRoutes = getRecent().map(r => {
      const tool = readyTools.find(t => t.route === r);
      if (tool) return { route: tool.route, label: tool.title, icon: tool.icon, color: tool.color };
      const entry = CEP.router.getEntry?.(r);
      if (entry && !CEP.router.isLocked(entry.node)) {
        return { route: entry.node.route, label: entry.node.label, icon: entry.node.icon || 'box', color: entry.node.color || 'blue' };
      }
      return null;
    }).filter(Boolean);

    const wipList = collectWipModules();
    const announcements = Array.isArray(CEP.config.platform?.announcements) ? CEP.config.platform.announcements : [];

    const headBlock = editingBrand
      ? `<form id="dashBrandForm" class="dash-brand-form">
          <input id="dashBrandInput" type="text" value="${esc(platformName)}" placeholder="ระบุชื่อแพลตฟอร์ม" aria-label="ชื่อแพลตฟอร์ม">
          <button type="submit" class="primary" style="min-height:34px;padding:0 12px">บันทึก</button>
          <button type="button" id="dashBrandCancel" style="min-height:34px;padding:0 10px">ยกเลิก</button>
        </form>`
      : `<div class="dash-brand-row">
          <h1 class="dash-brand-title">${esc(platformName)}</h1>
          <button type="button" id="dashBrandEdit" class="dash-edit-btn" title="แก้ไขชื่อแพลตฟอร์ม">${CEP.icons.svg('edit', 14)}<span>แก้ไขชื่อ</span></button>
        </div>`;

    const userBlock = editingUser
      ? `<form id="dashUserForm" class="dash-brand-form" style="margin-top:6px">
          <input id="dashUserInput" type="text" value="${esc(userLabel)}" placeholder="ชื่อผู้ใช้งาน (เว้นว่างได้)" aria-label="ชื่อผู้ใช้งาน">
          <button type="submit" class="primary" style="min-height:32px;padding:0 10px">ตกลง</button>
          <button type="button" id="dashUserCancel" style="min-height:32px;padding:0 10px">ยกเลิก</button>
        </form>`
      : `<div class="dash-greet-row">
          <p class="dash-greet">${esc(greetText)} · <span style="color:var(--text-secondary);font-size:.9rem">${esc(subtitle)}</span></p>
          <button type="button" id="dashUserEdit" class="dash-edit-btn" title="ตั้งชื่อทักทายผู้ใช้งาน">${CEP.icons.svg('edit', 13)}<span>${userLabel ? 'เปลี่ยนชื่อ' : 'เพิ่มชื่อทักทาย'}</span></button>
        </div>`;

    const favEditorMarkup = editingFavs
      ? `<div class="dash-fav-editor">
          <div style="font-size:.76rem;color:var(--text-secondary);margin-bottom:2px">จัดลำดับหรือถอดรายการโปรด</div>
          ${favEntries.length ? favEntries.map((item, idx) => `<div class="dash-fav-edit-row">
            <span style="display:inline-flex;align-items:center;gap:6px;min-width:0"><span class="sb-ic-box c-${item.color}" style="width:24px;height:24px">${CEP.icons.svg(item.icon, 14)}</span><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(item.label)}</span></span>
            <span class="dash-fav-edit-actions">
              <button type="button" class="dash-tiny-btn" data-fav-move="${esc(item.route)}" data-delta="-1"${idx === 0 ? ' disabled' : ''} title="เลื่อนขึ้น">${CEP.icons.svg('arrow-up', 13)}</button>
              <button type="button" class="dash-tiny-btn" data-fav-move="${esc(item.route)}" data-delta="1"${idx === favEntries.length - 1 ? ' disabled' : ''} title="เลื่อนลง">${CEP.icons.svg('arrow-down', 13)}</button>
              <button type="button" class="dash-tiny-btn" data-fav-toggle="${esc(item.route)}" title="นำออกจากรายการโปรด">${CEP.icons.svg('trash', 13)}</button>
            </span>
          </div>`).join('') : '<div class="shell-empty" style="padding:12px">กดไอคอนรูปดาวที่การ์ดเครื่องมือด้านซ้ายเพื่อเพิ่มรายการโปรด</div>'}
        </div>`
      : '';

    host.innerHTML = `<div class="dash-grid">
      <div class="dash-left">
        <header class="dash-head">
          ${headBlock}
          ${userBlock}
          <p id="dashClock" class="dash-clock">${esc(formatThaiDateTime(now))}</p>
        </header>

        <section aria-label="สรุปสถานะโครงการปัจจุบัน">
          <div class="dash-section-label">
            <span>ภาพรวมโครงการและ BOQ ปัจจุบัน</span>
            <span class="dash-sec-meta">ข้อมูลโครงการปัจจุบัน</span>
          </div>
          <div class="dash-kpi-grid">
            <button type="button" class="dash-kpi-card is-accent" data-nav-route="boq">
              <span class="sb-ic-box c-emerald">${CEP.icons.svg('file', 20)}</span>
              <span class="dash-kpi-body">
                <div class="dash-kpi-val" title="${esc(stats.projectName)}">${esc(stats.projectName)}</div>
                <div class="dash-kpi-lbl">โครงการปัจจุบัน</div>
                <div class="dash-kpi-sub">${stats.area > 0 ? `พื้นที่ ${f(stats.area)} ตร.ม.` : 'คลิกเพื่อเปิดภาพรวม BOQ'}</div>
              </span>
            </button>
            <button type="button" class="dash-kpi-card" data-nav-route="boq/table">
              <span class="sb-ic-box c-blue">${CEP.icons.svg('table', 20)}</span>
              <span class="dash-kpi-body">
                <div class="dash-kpi-val">${stats.rowCount} รายการ</div>
                <div class="dash-kpi-lbl">รายการในตาราง BOQ</div>
                <div class="dash-kpi-sub" style="color:var(--text-secondary)">${stats.direct > 0 ? `วัสดุ ${Math.round(stats.matSum / stats.direct * 100)}% · แรง ${Math.round(stats.labSum / stats.direct * 100)}%` : 'ยังไม่มีรายการในตาราง'}</div>
              </span>
            </button>
            <button type="button" class="dash-kpi-card" data-nav-route="boq/summary">
              <span class="sb-ic-box c-amber">${CEP.icons.svg('summary', 20)}</span>
              <span class="dash-kpi-body">
                <div class="dash-kpi-val">${f(stats.total)} บาท</div>
                <div class="dash-kpi-lbl">ยอดประมาณการรวม</div>
                <div class="dash-kpi-sub" style="color:var(--text-secondary)">${stats.perSqm > 0 ? `เฉลี่ย ${f(stats.perSqm)} บาท/ตร.ม.` : 'รวมภาษีและค่าดำเนินการ'}</div>
              </span>
            </button>
            <button type="button" class="dash-kpi-card" data-nav-route="boq/soil">
              <span class="sb-ic-box c-cyan">${CEP.icons.svg('calculator', 20)}</span>
              <span class="dash-kpi-body">
                <div class="dash-kpi-val">4 หมวด</div>
                <div class="dash-kpi-lbl">เครื่องมือพร้อมใช้งาน</div>
                <div class="dash-kpi-sub" style="color:var(--ic-cyan)">แบบร่างทั้งหมด ${stats.totalDrafts} ชุด</div>
              </span>
            </button>
          </div>
        </section>

        <section class="dash-card" aria-label="เครื่องมือที่พร้อมใช้งาน">
          <div class="dash-sec-head">
            <div class="dash-sec-title">
              <h2>เครื่องมือที่พร้อมใช้งาน</h2>
              <span class="dash-sec-meta">${filteredTools.length} เครื่องมือ · อัปเดต ณ ${esc(formatTimeOnly(now))}</span>
            </div>
            <button type="button" id="dashRefreshBtn" class="dash-mini-btn" title="อัปเดตข้อมูลล่าสุด">${CEP.icons.svg('rotate-ccw', 14)}<span>รีเฟรช</span></button>
          </div>
          <div class="dash-pills" role="tablist" aria-label="กรองหมวดเครื่องมือ">
            <button type="button" class="dash-pill${activeFilter === 'all' ? ' is-active' : ''}" data-dash-filter="all">ทั้งหมด</button>
            <button type="button" class="dash-pill${activeFilter === 'structural' ? ' is-active' : ''}" data-dash-filter="structural">งานโครงสร้าง</button>
            <button type="button" class="dash-pill${activeFilter === 'boq' ? ' is-active' : ''}" data-dash-filter="boq">BOQ และราคา</button>
            <button type="button" class="dash-pill${activeFilter === 'system' ? ' is-active' : ''}" data-dash-filter="system">ระบบ</button>
          </div>
          <div class="dash-tools-grid">
            ${filteredTools.map(tool => {
              const isFav = favSet.has(tool.route);
              return `<div class="dash-tool-card">
                <button type="button" class="dash-tool-main" data-nav-route="${esc(tool.route)}">
                  <span class="sb-ic-box c-${tool.color}">${CEP.icons.svg(tool.icon, 20)}</span>
                  <span class="dash-tool-info">
                    <div class="dash-tool-name">${esc(tool.title)}</div>
                    <div class="dash-tool-desc">${esc(tool.desc)}</div>
                    <div class="dash-tool-stat">${esc(tool.stat)}</div>
                  </span>
                </button>
                <button type="button" class="dash-star-btn${isFav ? ' is-fav' : ''}" data-fav-toggle="${esc(tool.route)}" title="${isFav ? 'นำออกจากรายการโปรด' : 'เพิ่มเป็นรายการโปรด'}" aria-label="${isFav ? 'นำออกจากรายการโปรด' : 'เพิ่มเป็นรายการโปรด'}">
                  ${CEP.icons.svg(isFav ? 'star-filled' : 'star', 16)}
                </button>
              </div>`;
            }).join('')}
          </div>
        </section>

        <section class="dash-card" aria-label="โมดูลที่กำลังพัฒนา">
          <div class="dash-sec-head">
            <div class="dash-sec-title">
              <h3>โมดูลที่กำลังพัฒนา</h3>
              <span class="sb-wip-tag">${wipList.length} หมวด</span>
            </div>
            <button type="button" id="dashDevToggleBtn" class="dash-mini-btn">${CEP.icons.svg(dev ? 'unlock' : 'lock', 14)}<span>${dev ? 'โหมดผู้พัฒนาเปิดอยู่' : 'ปลดล็อกทดสอบ'}</span></button>
          </div>
          <div class="dash-wip-grid">
            ${wipList.map(item => `<button type="button" class="dash-wip-item${dev ? ' is-unlocked' : ''}" data-wip-route="${esc(item.route)}"${!dev ? ' disabled aria-disabled="true"' : ''} title="${esc(item.label)} — อยู่ระหว่างการพัฒนา">
              <span class="sb-ic-box c-${item.color}" style="width:32px;height:32px">${CEP.icons.svg(item.icon, 16)}</span>
              <span class="dash-wip-body">
                <div class="dash-wip-title">${esc(item.label)}</div>
                <div class="dash-wip-sub">${esc(item.sub)}</div>
              </span>
              <span class="sb-wip-tag">กำลังพัฒนา</span>
              ${!dev ? `<span class="sb-lock">${CEP.icons.svg('lock', 13)}</span>` : ''}
            </button>`).join('')}
          </div>
        </section>
      </div>

      <aside class="dash-right" aria-label="ข้อมูลด่วน รายการโปรด และประวัติล่าสุด">
        <div class="dash-notice-card">
          <div class="dash-notice-head">
            <span class="dash-notice-icon">${CEP.icons.svg('bell', 18)}</span>
            <div>
              <h3 class="dash-notice-title">ประกาศและข่าวสาร</h3>
              ${announcements.length
                ? `<ul class="dash-notice-list">${announcements.map(a => `<li>${esc(a)}</li>`).join('')}</ul>`
                : '<p class="dash-notice-body">ยังไม่มีประกาศใหม่ในขณะนี้ · ข้อมูล BOQ ของคุณถูกบันทึกอัตโนมัติในเบราว์เซอร์</p>'}
            </div>
          </div>
          <div class="dash-notice-actions">
            <button type="button" class="dash-btn-amber" data-nav-route="boq">เปิดโปรแกรมประมาณราคา</button>
            <button type="button" class="dash-btn-amber-ghost" data-nav-route="settings">ตั้งค่าระบบ</button>
          </div>
        </div>

        <section class="dash-card" aria-label="รายการโปรด">
          <div class="dash-sec-head">
            <div class="dash-sec-title">
              <h3>รายการโปรด</h3>
            </div>
            <button type="button" id="dashFavEditBtn" class="dash-mini-btn">${CEP.icons.svg('sliders', 13)}<span>${editingFavs ? 'เสร็จสิ้น' : 'จัดลำดับ/แก้ไข'}</span></button>
          </div>
          ${favEntries.length
            ? `<div class="dash-fav-grid">${favEntries.map(item => `<button type="button" class="dash-fav-tile" data-nav-route="${esc(item.route)}">
                <span class="sb-ic-box c-${item.color}" style="width:40px;height:40px">${CEP.icons.svg(item.icon, 20)}</span>
                <span class="fav-lbl">${esc(item.label)}</span>
              </button>`).join('')}</div>`
            : '<div class="shell-empty" style="margin-top:12px;padding:18px 12px">ยังไม่มีรายการโปรด — กดรูปดาวที่การ์ดเครื่องมือด้านซ้ายเพื่อปักหมุด</div>'}
          ${favEditorMarkup}
        </section>

        <div class="dash-recent-bar" aria-label="ใช้งานล่าสุด">
          <span class="dash-recent-title">${CEP.icons.svg('clock', 14)}<span>ใช้ล่าสุด</span></span>
          <div class="dash-recent-items">
            ${recentRoutes.length
              ? recentRoutes.map(item => `<button type="button" class="dash-recent-ic sb-ic-box c-${item.color}" data-nav-route="${esc(item.route)}" title="${esc(item.label)}" aria-label="${esc(item.label)}">${CEP.icons.svg(item.icon, 16)}</button>`).join('')
              : '<span class="dash-recent-empty">ยังไม่มีประวัติการเปิดใช้งาน</span>'}
          </div>
          ${recentRoutes.length ? '<button type="button" id="dashClearRecentBtn" class="dash-clear-btn">ล้าง</button>' : ''}
        </div>

        <section class="dash-card" aria-label="ข้อมูลระบบ">
          <div class="dash-sec-head">
            <div class="dash-sec-title">
              <h3>สถานะระบบ</h3>
            </div>
            <button type="button" id="dashCmdBtn" class="dash-mini-btn">${CEP.icons.svg('search', 13)}<span>Ctrl K</span></button>
          </div>
          <div class="dash-sys-rows">
            <div class="dash-sys-row"><span>เวอร์ชันแพลตฟอร์ม</span><b>v${esc(CEP.config.platform?.version || '2.0.0')}</b></div>
            <div class="dash-sys-row"><span>การจัดเก็บข้อมูล</span><b>บันทึกไว้ในอุปกรณ์นี้ (${stats.rowCount} รายการ)</b></div>
            <div class="dash-sys-row"><span>สถานะโหมดผู้พัฒนา</span><b>${dev ? 'ปลดล็อกทดสอบแล้ว' : 'โหมดผู้ใช้ทั่วไป'}</b></div>
            <div class="dash-sys-row"><span>มาตรฐานคำนวณ</span><b>กรมบัญชีกลาง · มอก.</b></div>
          </div>
        </section>
      </aside>
    </div>`;

    bindEvents(host);
    startClock();
  }

  function bindEvents(host) {
    host.querySelectorAll('[data-nav-route]').forEach(btn => {
      btn.addEventListener('click', () => CEP.router.navigate(btn.dataset.navRoute));
    });
    host.querySelectorAll('[data-wip-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!btn.disabled && btn.dataset.wipRoute) CEP.router.navigate(btn.dataset.wipRoute);
      });
    });
    host.querySelectorAll('[data-dash-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.dashFilter;
        render(host);
      });
    });
    host.querySelectorAll('[data-fav-toggle]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const added = toggleFavorite(btn.dataset.favToggle);
        say(added ? 'เพิ่มเข้าในรายการโปรดแล้ว' : 'นำออกจากรายการโปรดแล้ว');
      });
    });
    host.querySelectorAll('[data-fav-move]').forEach(btn => {
      btn.addEventListener('click', () => moveFavorite(btn.dataset.favMove, Number(btn.dataset.delta)));
    });

    $("dashBrandEdit")?.addEventListener('click', () => {
      editingBrand = true;
      render(host);
      $("dashBrandInput")?.focus();
      $("dashBrandInput")?.select();
    });
    $("dashBrandCancel")?.addEventListener('click', () => {
      editingBrand = false;
      render(host);
    });
    $("dashBrandForm")?.addEventListener('submit', e => {
      e.preventDefault();
      setPlatformName($("dashBrandInput").value);
      editingBrand = false;
      render(host);
      say('อัปเดตชื่อแพลตฟอร์มแล้ว');
    });

    $("dashUserEdit")?.addEventListener('click', () => {
      editingUser = true;
      render(host);
      $("dashUserInput")?.focus();
    });
    $("dashUserCancel")?.addEventListener('click', () => {
      editingUser = false;
      render(host);
    });
    $("dashUserForm")?.addEventListener('submit', e => {
      e.preventDefault();
      setUserLabel($("dashUserInput").value);
      editingUser = false;
      render(host);
      say('บันทึกชื่อทักทายแล้ว');
    });

    $("dashFavEditBtn")?.addEventListener('click', () => {
      editingFavs = !editingFavs;
      render(host);
    });
    $("dashRefreshBtn")?.addEventListener('click', () => {
      render(host);
      say('อัปเดตข้อมูล Dashboard แล้ว');
    });
    $("dashClearRecentBtn")?.addEventListener('click', clearRecent);
    $("dashDevToggleBtn")?.addEventListener('click', () => CEP.devMode.toggleDevModal());
    $("dashCmdBtn")?.addEventListener('click', () => CEP.ui.topbar?.openSearch?.());
  }

  function startClock() {
    clearInterval(clockTimer);
    clockTimer = setInterval(() => {
      const el = $("dashClock");
      if (el && CEP.router.getRoute() === 'dashboard') {
        el.textContent = formatThaiDateTime(new Date());
      }
    }, 15000);
  }

  CEP.modules.dashboard = {
    render,
    toggleFavorite,
    getFavorites,
    syncTitle
  };
})(window.CEP);
