(function (CEP) {
  const { $, f, esc, num, say } = CEP.core;
  const { S, nextUid, persist, loadPlatformState, savePlatformState } = CEP.storage;
  const { applyTheme } = CEP.theme;
  const { PRESETS, READY_CATS } = CEP.boq.constants;

  function mk(p, q) { return { id: nextUid(), cat: p[0], name: p[1], unit: p[2], qty: q || 0, mat: p[3], lab: p[4] } }
  function save() { S.vals = { pname: $("pname").value, area: $("area").value, ovh: $("ovh").value, cont: $("cont").value, vat: $("vat").value, theme: $("theme").value }; return persist() }
  function loadVals() { const v = S.vals || {}; for (const k in v) { if ($(k) && v[k] !== undefined) $(k).value = v[k] } applyTheme() }
  function traceMarkup(row) {
    const source = row.source;
    if (!source || !Array.isArray(source.steps)) return '';
    return `<details class="trace"><summary>ดูที่มาของปริมาณ</summary><p>${esc(source.context)}</p><ul>${source.steps.map(step => `<li>${esc(step)}</li>`).join('')}</ul><p>ปริมาณที่ลง BOQ ${f(row.qty)} ${esc(row.unit)}</p></details>`;
  }

  function render() {
    const body = $("rows"), R = visRows();
    if (!R.length) { body.innerHTML = '<tr><td colspan="9" class="empty">ยังไม่มีรายการ เลือกงานจากรายการด้านบนแล้วกด “เพิ่มรายการที่เลือก”</td></tr>'; calc(); return }
    const cats = [...new Set(R.map(r => r.cat))];
    let h = "";
    for (const c of cats) {
      h += `<tr class="catrow"><td colspan="9">${esc(c)} <span class="sum" data-cat="${esc(c)}"></span></td></tr>`;
      for (const r of R.filter(x => x.cat === c)) {
        h += `<tr data-id="${r.id}">
  <td><input data-k="name" value="${esc(r.name)}" aria-label="รายการงาน">${traceMarkup(r)}</td>
  <td style="width:74px"><input data-k="unit" value="${esc(r.unit)}" aria-label="หน่วย"${r.source ? ' readonly' : ''}></td>
  <td class="n" style="width:96px"><input data-k="qty" type="number" min="0" step="any" value="${r.qty}" aria-label="ปริมาณ"${r.source ? ' readonly title="แก้ตัวเลขที่ช่องถอดปริมาณด้านบนแล้วส่งอีกครั้ง"' : ''}></td>
  <td class="n" style="width:110px"><input data-k="mat" type="number" min="0" step="any" value="${r.mat}" aria-label="วัสดุต่อหน่วย"></td>
  <td class="n" style="width:110px"><input data-k="lab" type="number" min="0" step="any" value="${r.lab}" aria-label="แรงต่อหน่วย"></td>
  <td class="n mat" data-o="m"></td><td class="n lab" data-o="l"></td><td class="n" data-o="t"></td>
  <td><button class="del" data-del="${r.id}" aria-label="ลบรายการ">ลบ</button></td></tr>`;
      }
    }
    body.innerHTML = h; calc();
  }
  function calc() {
    let M = 0, L = 0; const cs = {};
    for (const r of S.rows) {
      const m = num(r.qty) * num(r.mat), l = num(r.qty) * num(r.lab); M += m; L += l; cs[r.cat] = (cs[r.cat] || 0) + m + l;
      const tr = document.querySelector(`tr[data-id="${r.id}"]`);
      if (tr) { tr.querySelector('[data-o="m"]').textContent = f(m); tr.querySelector('[data-o="l"]').textContent = f(l); tr.querySelector('[data-o="t"]').textContent = f(m + l) }
    }
    document.querySelectorAll(".sum").forEach(e => e.textContent = "รวม " + f(cs[e.dataset.cat] || 0) + " บาท");
    const D = M + L, ov = D * num($("ovh").value) / 100, ct = D * num($("cont").value) / 100, pre = D + ov + ct, vat = pre * num($("vat").value) / 100, T = pre + vat, A = num($("area").value);
    $("sMat").textContent = f(M); $("sLab").textContent = f(L); $("sDirect").textContent = f(D); $("sPre").textContent = f(pre); $("sTotal").textContent = f(T);
    $("bar").style.width = (D ? M / D * 100 : 50) + "%";
    $("barSplit").textContent = D > 0 ? `วัสดุ ${Math.round(M / D * 100)}% · ค่าแรง ${Math.round(L / D * 100)}%` : "";
    $("sPerSqm").textContent = A > 0 ? "ประมาณ " + f(T / A) + " บาท/ตร.ม." : "";
    save(); drawSum();
    if ($("boqDashboard") && !$("boqDashboard").hidden) renderBoqDashboard();
    if (typeof updateTileBadges === 'function') updateTileBadges();
  }

  const T = (n, i, c) => ({ n, i, c });
  const IC = {
    g1: '<path d="M4 20V5M20 20V5M4 5h16M4 12h16M2 20h20"/><path class="f" d="M4 5h16v7H4z"/>',
    g2: '<path class="f" d="M5 11l7-6 7 6v9H5z"/><path d="M3 12l9-8 9 8M10 20v-5h4v5"/>',
    g3: '<circle class="f" cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    soil: '<path d="M3 7c3-2 6 2 9 0s6 2 9 0M3 12c3-2 6 2 9 0s6 2 9 0M3 17c3-2 6 2 9 0s6 2 9 0"/><path class="f" d="M3 19c3-2 6 2 9 0s6 2 9 0v2H3z"/>',
    foot: '<path class="f" d="M3 17h18v4H3z"/><path d="M3 17h18v4H3zM9 17V4h6v13"/>',
    col: '<path class="f" d="M9 3h6v18H9z"/><path d="M5 3h14M5 21h14M9 3v18M15 3v18"/>',
    beam: '<path class="f" d="M4 9h16v6H4z"/><path d="M4 9h16v6H4zM2 5v14M22 5v14M8 9v6M12 9v6M16 9v6"/>',
    slab: '<path class="f" d="M3 11l9-5 9 5-9 5z"/><path d="M3 11l9-5 9 5-9 5zM3 11v3l9 5 9-5v-3M12 16v3"/>',
    stair: '<path class="f" d="M4 20v-4h4v-4h4V8h4V4h4v16z"/><path d="M4 20v-4h4v-4h4V8h4V4h4M4 20h16"/>',
    rebar: '<rect x="5" y="4" width="14" height="16" rx="2"/><circle class="f" cx="9" cy="8" r="1.4"/><circle class="f" cx="15" cy="8" r="1.4"/><circle class="f" cx="9" cy="16" r="1.4"/><circle class="f" cx="12" cy="16" r="1.4"/><circle class="f" cx="15" cy="16" r="1.4"/>',
    roof: '<path class="f" d="M2 12l10-8 10 8z"/><path d="M6 12v8h12v-8M10 20v-4h4v4"/>',
    sum: '<rect class="f" x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM8.5 12h7M8.5 16h5"/>',
    wall: '<rect class="f" x="3" y="5" width="18" height="14" rx="1"/><path d="M3 10h18M3 15h18M9 5v5M15 10v5M9 15v4"/>',
    tile: '<rect class="f" x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect class="f" x="13" y="13" width="7" height="7"/>',
    ceil: '<path d="M3 4h18M12 4v5M9 18l-1 2M12 18v2M15 18l1 2"/><path class="f" d="M7 9h10l2 5H5z"/>',
    door: '<path class="f" d="M5 3h9v18H5z"/><path d="M5 3h9v18H5zM3 21h18M11 12h.01M17 8h4v6h-4z"/>',
    paint: '<rect class="f" x="4" y="4" width="13" height="5" rx="1"/><path d="M17 6.5h3v5h-9v3M11 14.5v6"/>',
    san: '<path class="f" d="M7 4h10v5H7z"/><path d="M7 4h10v5H7zM5 11h14c0 4-2 6-5 7v3h-4v-3c-3-1-5-3-5-7z"/>',
    elec: '<path class="f" d="M13 3L5 13h6l-1 8 8-10h-6z"/>',
    water: '<path class="f" d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z"/>',
    drain: '<circle class="f" cx="12" cy="12" r="9"/><path d="M8 9h8M7 12h10M8 15h8"/>',
    ac: '<rect class="f" x="3" y="5" width="18" height="7" rx="1.5"/><path d="M3 12.5h18M7 15v2M12 15v4M17 15v2"/>'
  };
  const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ""}</svg>`;
  const G = [{ n: "งานโครงสร้าง", i: "g1", t: [T("งานดิน", "soil", "งานดิน"), T("ฐานราก", "foot", "งานฐานราก"), T("เสา", "col", "งานเสา"), T("คาน", "beam", "งานคาน"), T("พื้น", "slab", "งานพื้น"), T("บันได", "stair", "งานบันได"), T("เหล็กเสริม (กรมบัญชีกลาง)", "rebar", "เหล็กเสริมกรมบัญชีกลาง"), T("หลังคา", "roof", "งานหลังคา"), T("สรุปงานโครงสร้าง", "sum", null)] },
  { n: "งานสถาปัตยกรรม", i: "g2", t: [T("ผนัง", "wall", "งานผนัง"), T("พื้นและกระเบื้อง", "tile", "งานพื้นและกระเบื้อง"), T("ฝ้าเพดาน", "ceil", "งานฝ้าเพดาน"), T("ประตู-หน้าต่าง", "door", "งานประตูหน้าต่าง"), T("ทาสี", "paint", "งานทาสี"), T("สุขภัณฑ์", "san", "งานสุขภัณฑ์"), T("สรุปงานสถาปัตย์", "sum", null)] },
  { n: "งานระบบ", i: "g3", t: [T("ไฟฟ้า", "elec", "ระบบไฟฟ้า"), T("ประปา", "water", "ระบบประปา"), T("สุขาภิบาล", "drain", "ระบบสุขาภิบาล"), T("ปรับอากาศ", "ac", "ระบบปรับอากาศ"), T("สรุปงานระบบ", "sum", null)] }];
  let GI = 0, TI = 0;
  const gcats = g => g.t.filter(x => x.c).map(x => x.c);
  function visRows() { const g = G[GI], t = g.t[TI], all = G.flatMap(gcats); return S.rows.filter(r => t.c ? r.cat === t.c : gcats(g).includes(r.cat) || (GI === 0 && !all.includes(r.cat))) }
  function updateTileBadges() {
    const counts = {}, g = G[GI], all = G.flatMap(gcats);
    for (const r of S.rows) counts[r.cat] = (counts[r.cat] || 0) + 1;
    const grpTotal = gcats(g).reduce((s, c) => s + (counts[c] || 0), 0) + (GI === 0 ? S.rows.filter(r => !all.includes(r.cat)).length : 0);
    document.querySelectorAll('#nav .tile').forEach(btn => {
      const c = btn.dataset.cat, n = c ? (counts[c] || 0) : grpTotal, b = btn.querySelector('.tbadge');
      if (!b) return;
      b.textContent = n;
      b.hidden = !n;
    });
    updateProjectChip();
    CEP.ui?.topbar?.updateBadges?.();
    CEP.ui?.sidebar?.updateBadges?.();
  }
  function drawNav() {
    const DEV = CEP.devMode.isDev();
    const g = G[GI], t = g.t[TI], cs = t.c ? [t.c] : gcats(g);
    const counts = {};
    for (const r of S.rows) counts[r.cat] = (counts[r.cat] || 0) + 1;

    const primaryTabs = g.t
      .map((x, i) => ({ x, i }))
      .filter(({ x, i }) => !x.c || READY_CATS.has(x.c) || i === TI);

    const moreGroupsMarkup = G.map((grp, gi) => {
      const grpWip = !gcats(grp).some(c => READY_CATS.has(c));
      const grpItems = grp.t.map((x, ti) => {
        const wip = grpWip || (Boolean(x.c) && !READY_CATS.has(x.c));
        const lock = wip && !DEV;
        const active = gi === GI && ti === TI;
        const cnt = x.c ? (counts[x.c] || 0) : 0;
        return `<button type="button" class="boq-more-item${active ? ' is-active' : ''}${wip ? ' is-wip' : ''}" data-more-g="${gi}" data-more-t="${ti}"${lock ? ' disabled aria-disabled="true"' : ''}>
          <span class="boq-more-ic">${ic(x.i)}</span>
          <span class="boq-more-lbl">${esc(x.n)}</span>
          ${cnt > 0 ? `<em class="tbadge">${cnt}</em>` : ''}
          ${wip ? `<span class="wip-tag">กำลังพัฒนา</span>${lock ? CEP.icons.svg('lock', 12) : ''}` : ''}
        </button>`;
      }).join('');
      return `<div class="boq-more-group"><div class="boq-more-ghead">${ic(grp.i)}<span>${esc(grp.n)}</span></div><div class="boq-more-grid">${grpItems}</div></div>`;
    }).join('');

    $("nav").innerHTML = `<div class="boq-compact-nav">
      <button type="button" class="boq-overview-pill" data-boq-overview="1" title="กลับหน้าภาพรวมประมาณราคา">
        ${CEP.icons.svg('grid', 15)}<span>ภาพรวม</span>
      </button>
      <div class="tiles boq-tab-strip" role="tablist" aria-label="หมวดงานย่อย">${primaryTabs.map(({ x, i }) => {
        const wip = Boolean(x.c) && !READY_CATS.has(x.c), lock = wip && !DEV;
        const tTitle = wip ? 'อยู่ระหว่างการพัฒนา' : x.n;
        return `<button type="button" class="tile${i === TI ? " on" : ""}${wip ? " wip" : ""}" data-t="${i}" data-cat="${x.c || ''}"${lock ? ' disabled aria-disabled="true"' : ''} title="${esc(tTitle)}"><span>${ic(x.i)}</span><b>${esc(x.n)}</b><em class="tbadge" hidden></em></button>`;
      }).join("")}</div>
      <div class="boq-more-wrap">
        <button type="button" id="boqMoreBtn" class="boq-more-btn" aria-expanded="false" aria-controls="boqMoreMenu" title="เลือกหมวดงานทั้งหมด">
          ${CEP.icons.svg('layers', 15)}<span>หมวดเพิ่มเติม</span>${CEP.icons.svg('chevron-down', 14)}
        </button>
        <div id="boqMoreMenu" class="boq-more-menu" hidden>${moreGroupsMarkup}</div>
      </div>
    </div>`;

    const isBeam = t.c === 'งานคาน', isSoil = t.c === 'งานดิน', isFoot = t.c === 'งานฐานราก', isCol = t.c === 'งานเสา';
    const hasPreview = isBeam || isSoil || isFoot || isCol;
    $("beamCard").style.display = isBeam ? "" : "none";
    $("beam-preview").hidden = !isBeam;
    $("soil-preview").hidden = !isSoil;
    $("soilCard").style.display = isSoil ? "" : "none";
    $("foot-preview").hidden = !isFoot;
    $("footCard").style.display = isFoot ? "" : "none";
    $("col-preview").hidden = !isCol;
    $("colCard").style.display = isCol ? "" : "none";
    $("work-layout").classList.toggle('beam-open', hasPreview);
    if ($("boqSplitter")) $("boqSplitter").hidden = !hasPreview;
    if ($("boqResetSplitBtn")) $("boqResetSplitBtn").hidden = !hasPreview;
    if (hasPreview) $("catNote").textContent = "";
    else if (!t.c) $("catNote").textContent = "สรุปยอดแต่ละหมวดของกลุ่มนี้ และรายการทั้งหมดในตารางประมาณราคา";
    else $("catNote").innerHTML = `<span class="wip-tag" style="margin-right:6px;vertical-align:1px">กำลังพัฒนา</span>${DEV ? 'โหมดผู้พัฒนา: ' : ''}ตัวถอดปริมาณตามสูตรของหมวดนี้กำลังพัฒนา ตอนนี้สามารถเลือกรายการสำเร็จรูปด้านล่างแล้วกรอกปริมาณเองได้`;
    $("preset").innerHTML = PRESETS.map((p, i) => cs.includes(p[0]) ? `<option value="${i}">${t.c ? "" : p[0] + " – "}${p[1]}</option>` : "").join("");
    updateTileBadges();
  }
  function drawSum() {
    const g = G[GI]; if (g.t[TI].c) { $("sumBox").innerHTML = ""; return }
    const rows = g.t.filter(x => x.c).map(x => { let m = 0, l = 0; S.rows.filter(r => r.cat === x.c).forEach(r => { m += num(r.qty) * num(r.mat); l += num(r.qty) * num(r.lab) }); return `<tr><td>${ic(x.i)} ${x.n}</td><td class="n">${f(m)}</td><td class="n">${f(l)}</td><td class="n">${f(m + l)}</td></tr>` }).join("");
    $("sumBox").innerHTML = `<div class="tablebox" style="margin-bottom:12px"><table style="min-width:0"><thead><tr><th>หมวด</th><th class="n">วัสดุ</th><th class="n">แรง</th><th class="n">รวม</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  const INT_FIELDS = new Set(['b_tn', 'b_bn', 'b_kn', 'b_sn', 'b_tn2', 'b_bn2']);
  function fmt2(el) {
    if (!el || el.type !== 'number' || !el.closest?.('#view-boq') || INT_FIELDS.has(el.id) || el.dataset.k === 'n' || el.dataset.int === '1' || el === document.activeElement || el.value === '') return;
    const n = Number(el.value);
    if (!Number.isFinite(n) || Math.abs(n * 100 - Math.round(n * 100)) > 1e-9) return; // ไม่ปัดค่าที่มีทศนิยมมากกว่า 2 ตำแหน่ง
    const s = n.toFixed(2); if (el.value !== s) el.value = s;
  }
  let fmtQueued = false;
  function fmtAll() {
    fmtQueued = false;
    const scope = $("view-boq") || document;
    scope.querySelectorAll('input[type=number]').forEach(fmt2);
  }

  const ROUTE_TO_TAB = {
    'boq/soil': [0, 0],
    'boq/footing': [0, 1],
    'boq/column': [0, 2],
    'boq/beam': [0, 3],
    'boq/slab': [0, 4],
    'boq/stair': [0, 5],
    'boq/rebar': [0, 6],
    'boq/roof': [0, 7],
    'boq/arch': [1, 0],
    'boq/mep': [2, 0]
  };
  const STRUCT_TABS = ['boq/soil', 'boq/footing', 'boq/column', 'boq/beam', 'boq/slab', 'boq/stair', 'boq/rebar', 'boq/roof', 'boq/table'];
  let activeBoqRoute = 'boq';
  let projectPinnedOpen = false;
  const DEFAULT_SPLIT = 0.56;

  function tabToRoute(gi, ti) {
    if (gi === 0) return STRUCT_TABS[ti] || 'boq/soil';
    if (gi === 1) return 'boq/arch';
    if (gi === 2) return 'boq/mep';
    return 'boq';
  }

  function resetPreviewViewport(route) {
    const previewMap = {
      'boq/soil': 'soil-preview',
      'boq/footing': 'foot-preview',
      'boq/column': 'col-preview',
      'boq/beam': 'beam-preview'
    };
    const previewId = previewMap[route];
    if (previewId && $(previewId)) {
      $(previewId).open = true;
    }
    const rail = document.querySelector('#work-layout .right-rail');
    if (rail) rail.scrollTop = 0;
    ['sfigbox', 'ffigbox', 'cfigbox', 'fig'].forEach(id => {
      const box = $(id);
      if (box) {
        box.scrollTop = 0;
        box.scrollLeft = 0;
      }
    });
  }

  function renderBoqDashboard() {
    const host = $("boqDashboard");
    if (!host) return;
    const DEV = CEP.devMode.isDev();
    const rows = Array.isArray(S.rows) ? S.rows : [];
    let matTotal = 0;
    let labTotal = 0;
    const counts = {};
    const unpriced = [];

    for (const r of rows) {
      const q = num(r.qty);
      const m = num(r.mat);
      const l = num(r.lab);
      matTotal += q * m;
      labTotal += q * l;
      if (r.cat) counts[r.cat] = (counts[r.cat] || 0) + 1;
      if (m <= 0 && l <= 0) unpriced.push(r);
    }

    const direct = matTotal + labTotal;
    const ovh = num($("ovh")?.value ?? S.vals?.ovh ?? 12);
    const cont = num($("cont")?.value ?? S.vals?.cont ?? 3);
    const vat = num($("vat")?.value ?? S.vals?.vat ?? 7);
    const pre = direct * (1 + (ovh + cont) / 100);
    const grandTotal = pre * (1 + vat / 100);
    const area = num($("area")?.value ?? S.vals?.area ?? 0);
    const perSqmText = area > 0 ? `${f(grandTotal / area)} บาท/ตร.ม.` : 'ยังไม่ได้ระบุพื้นที่ใช้สอย';
    const pname = ($("pname")?.value || S.vals?.pname || '').trim() || 'ยังไม่ระบุชื่อโครงการ';

    const soilDrafts = (Array.isArray(S.soil?.groups) ? S.soil.groups.length : 1) + (Array.isArray(S.soil?.fills) ? S.soil.fills.length : 1);
    const draftMap = {
      'boq/soil': `${soilDrafts} ชุดร่าง`,
      'boq/footing': `${Array.isArray(S.footings) && S.footings.length ? S.footings.length : 1} แบบฐานราก`,
      'boq/column': `${Array.isArray(S.columns) && S.columns.length ? S.columns.length : 1} แบบเสา`,
      'boq/beam': `${Array.isArray(S.beams) && S.beams.length ? S.beams.length : 1} แบบคาน`
    };

    const unpricedBody = !rows.length
      ? '<div class="shell-empty" style="padding:16px">ยังไม่มีรายการในตารางประมาณราคา — เลือกหมวดงานด้านล่างเพื่อเริ่มถอดปริมาณ</div>'
      : (!unpriced.length
        ? `<div class="boq-dash-ok">${CEP.icons.svg('check', 16)}<span>ทุกรายการในตารางประมาณราคากรอกราคาครบแล้ว (${rows.length} รายการ)</span></div>`
        : `<div class="boq-dash-unpriced-list">${unpriced.slice(0, 6).map(r => `<div class="boq-dash-unpriced-row">
            <div><span class="boq-dash-cat-pill">${esc(r.cat || 'ทั่วไป')}</span> <b>${esc(r.name)}</b></div>
            <span class="boq-dash-qty">${f(num(r.qty))} ${esc(r.unit || '')}</span>
          </div>`).join('')}${unpriced.length > 6 ? `<p class="sub" style="margin:6px 0 0;font-size:.8rem">และอีก ${unpriced.length - 6} รายการที่ยังไม่ได้กรอกราคา</p>` : ''}</div>`);

    const groupsMarkup = G.map((grp, gi) => {
      const grpWip = !gcats(grp).some(c => READY_CATS.has(c));
      const cards = grp.t.map((x, ti) => {
        const targetRoute = tabToRoute(gi, ti);
        const wip = grpWip || (Boolean(x.c) && !READY_CATS.has(x.c));
        const lock = wip && !DEV;
        const cnt = x.c ? (counts[x.c] || 0) : gcats(grp).reduce((s, c) => s + (counts[c] || 0), 0);
        const draftInfo = draftMap[targetRoute] ? `${draftMap[targetRoute]} · ` : '';
        return `<button type="button" class="boq-cat-card${wip ? ' is-wip' : ''}" data-boq-dash-route="${esc(targetRoute)}"${lock ? ' disabled aria-disabled="true"' : ''} title="${wip ? 'อยู่ระหว่างการพัฒนา' : esc(x.n)}">
          <span class="boq-cat-ic">${ic(x.i)}</span>
          <span class="boq-cat-info">
            <span class="boq-cat-name">${esc(x.n)}</span>
            <span class="boq-cat-meta">${x.c ? `${draftInfo}ใน BOQ ${cnt} รายการ` : `รวมทั้งหมดในกลุ่ม ${cnt} รายการ`}</span>
          </span>
          <span class="boq-cat-right">
            ${wip ? `<span class="wip-tag">กำลังพัฒนา</span>${lock ? CEP.icons.svg('lock', 13) : ''}` : '<span class="boq-ready-dot">พร้อมใช้</span>'}
          </span>
        </button>`;
      }).join('');
      return `<div class="boq-dash-group">
        <div class="boq-dash-ghead">${ic(grp.i)}<h3>${esc(grp.n)}</h3></div>
        <div class="boq-dash-cat-grid">${cards}</div>
      </div>`;
    }).join('');

    host.innerHTML = `<div class="boq-dash-shell">
      <div class="boq-dash-banner">
        <div>
          <span class="boq-dash-eyebrow">ภาพรวมโปรแกรมประมาณราคา (BOQ)</span>
          <h2 class="boq-dash-title">${esc(pname)}</h2>
          <p class="boq-dash-sub">พื้นที่ใช้สอย: <b>${area > 0 ? `${f(area)} ตร.ม.` : 'ยังไม่ได้ระบุ'}</b> · ราคาเฉลี่ย: <b>${esc(perSqmText)}</b></p>
        </div>
        <div class="boq-dash-actions">
          <button type="button" data-boq-dash-route="boq/project">${CEP.icons.svg('file', 15)}<span>แก้ไขข้อมูลโครงการ</span></button>
          <button type="button" data-boq-dash-route="boq/table">${CEP.icons.svg('table', 15)}<span>ตารางประมาณราคา</span></button>
          <button type="button" class="primary" data-boq-dash-route="boq/soil">${CEP.icons.svg('calculator', 15)}<span>เริ่มถอดปริมาณงาน</span></button>
        </div>
      </div>

      <div class="boq-dash-kpi-grid">
        <button type="button" class="boq-dash-kpi" data-boq-dash-route="boq/table">
          <span class="boq-dash-kpi-lbl">จำนวนรายการ BOQ</span>
          <b class="boq-dash-kpi-val">${rows.length} รายการ</b>
          <span class="boq-dash-kpi-sub">คลิกเพื่อแก้ไขในตาราง</span>
        </button>
        <button type="button" class="boq-dash-kpi" data-boq-dash-route="boq/summary">
          <span class="boq-dash-kpi-lbl">ค่าวัสดุรวม</span>
          <b class="boq-dash-kpi-val is-mat">${f(matTotal)} บาท</b>
          <span class="boq-dash-kpi-sub">${direct > 0 ? `สัดส่วน ${Math.round(matTotal / direct * 100)}% ของต้นทุนโดยตรง` : 'ยังไม่มีต้นทุนวัสดุ'}</span>
        </button>
        <button type="button" class="boq-dash-kpi" data-boq-dash-route="boq/summary">
          <span class="boq-dash-kpi-lbl">ค่าแรงรวม</span>
          <b class="boq-dash-kpi-val is-lab">${f(labTotal)} บาท</b>
          <span class="boq-dash-kpi-sub">${direct > 0 ? `สัดส่วน ${Math.round(labTotal / direct * 100)}% ของต้นทุนโดยตรง` : 'ยังไม่มีต้นทุนค่าแรง'}</span>
        </button>
        <button type="button" class="boq-dash-kpi is-total" data-boq-dash-route="boq/summary">
          <span class="boq-dash-kpi-lbl">ราคาก่อสร้างรวม (รวม VAT ${f(vat)}%)</span>
          <b class="boq-dash-kpi-val">${f(grandTotal)} บาท</b>
          <span class="boq-dash-kpi-sub">${esc(perSqmText)}</span>
        </button>
      </div>

      <section class="boq-dash-card" aria-label="รายการที่ยังไม่ได้กรอกราคา">
        <div class="boq-dash-card-head">
          <div>
            <h3>รายการที่ยังไม่ได้กรอกราคา</h3>
            <p class="sub" style="margin:2px 0 0;font-size:.8rem">ตรวจสอบรายการที่ค่าวัสดุและค่าแรงยังเป็น 0 ก่อนสรุปราคา</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="boq-dash-count-pill${unpriced.length > 0 ? ' is-warn' : ''}">${unpriced.length} รายการ</span>
            ${unpriced.length > 0 ? '<button type="button" data-boq-dash-route="boq/table">ไปกรอกราคาในตาราง BOQ</button>' : ''}
          </div>
        </div>
        ${unpricedBody}
      </section>

      <section class="boq-dash-card" aria-label="หมวดงานถอดปริมาณ">
        <div class="boq-dash-card-head">
          <div>
            <h3>หมวดงานถอดปริมาณทั้งหมด</h3>
            <p class="sub" style="margin:2px 0 0;font-size:.8rem">เลือกหมวดงานที่ต้องการถอดปริมาณหรือตรวจสอบรายการ</p>
          </div>
        </div>
        ${groupsMarkup}
      </section>
    </div>`;

    host.querySelectorAll('[data-boq-dash-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!btn.disabled && btn.dataset.boqDashRoute) {
          CEP.router?.navigate?.(btn.dataset.boqDashRoute);
        }
      });
    });
  }

  function updateProjectChip() {
    const chip = $("boqProjectChip");
    if (!chip) return;
    const pname = ($("pname")?.value || '').trim() || 'ยังไม่ระบุชื่อโครงการ';
    const area = num($("area")?.value);
    chip.textContent = area > 0 ? `${pname} · ${f(area)} ตร.ม.` : pname;
    chip.title = chip.textContent;
  }

  function updateBoqHeader(route) {
    activeBoqRoute = route || tabToRoute(GI, TI);
    const bc = $("boqBreadcrumb");
    if (bc) {
      const sep = `<span class="boq-bc-sep" aria-hidden="true">${CEP.icons?.svg ? CEP.icons.svg('chevron-right', 13) : '&gt;'}</span>`;
      const parts = [`<button type="button" class="boq-bc-link" data-bc-route="dashboard">หน้าหลัก</button>`];

      if (activeBoqRoute === 'boq') {
        parts.push(`${sep}<span class="boq-bc-current">ประมาณราคาก่อสร้าง</span>`);
      } else {
        parts.push(`${sep}<button type="button" class="boq-bc-link" data-bc-route="boq">ประมาณราคาก่อสร้าง</button>`);
        if (activeBoqRoute === 'boq/project') {
          parts.push(`${sep}<span class="boq-bc-current">ข้อมูลโครงการ</span>`);
        } else if (activeBoqRoute === 'boq/table') {
          parts.push(`${sep}<span class="boq-bc-current">ตารางประมาณราคา (BOQ)</span>`);
        } else if (activeBoqRoute === 'boq/summary') {
          parts.push(`${sep}<span class="boq-bc-current">สรุปราคา</span>`);
        } else {
          const trail = CEP.router?.getRouteTrail?.(activeBoqRoute) || [];
          const subTrail = trail.filter(lbl => lbl !== 'หน้าหลัก' && lbl !== 'ประมาณราคาก่อสร้าง');
          if (subTrail.length >= 2) {
            for (let i = 0; i < subTrail.length - 1; i++) {
              parts.push(`${sep}<span class="boq-bc-mid">${esc(subTrail[i])}</span>`);
            }
            parts.push(`${sep}<span class="boq-bc-current">${esc(subTrail[subTrail.length - 1])}</span>`);
          } else {
            const grpLabel = G[GI]?.n || 'งานโครงสร้าง';
            const leafLabel = subTrail[0] || G[GI]?.t[TI]?.n || activeBoqRoute;
            if (grpLabel && grpLabel !== leafLabel) {
              parts.push(`${sep}<span class="boq-bc-mid">${esc(grpLabel)}</span>`);
            }
            parts.push(`${sep}<span class="boq-bc-current">${esc(leafLabel)}</span>`);
          }
        }
      }
      bc.innerHTML = parts.join('');
    }

    updateProjectChip();

    const favBtn = $("boqFavBtn");
    if (favBtn) {
      const favs = CEP.modules?.dashboard?.getFavorites?.() || [];
      const isFav = favs.includes(activeBoqRoute);
      favBtn.classList.toggle('is-fav', isFav);
      favBtn.innerHTML = `${CEP.icons?.svg ? CEP.icons.svg(isFav ? 'star-filled' : 'star', 15) : ''}<span>${isFav ? 'อยู่ในรายการโปรด' : 'รายการโปรด'}</span>`;
    }

    const toggleProj = $("boqToggleProjectBtn");
    const bar = $("boqProjectBar");
    if (toggleProj && bar) {
      toggleProj.classList.toggle('is-open', !bar.classList.contains('is-compact'));
    }
  }

  function applyProjectBarMode(expandProject) {
    const bar = $("boqProjectBar");
    if (!bar) return;
    const shouldExpand = Boolean(expandProject) || projectPinnedOpen;
    bar.classList.toggle('is-compact', !shouldExpand);
    bar.classList.toggle('is-focused', Boolean(expandProject));
  }

  function setBoqWorkspaceMode(isOverview) {
    const dashEl = $("boqDashboard");
    const navEl = $("nav");
    const workEl = $("work-layout");
    if (dashEl) dashEl.hidden = !isOverview;
    if (navEl) navEl.hidden = isOverview;
    if (workEl) workEl.hidden = isOverview;
    if (isOverview) {
      if ($("boqSplitter")) $("boqSplitter").hidden = true;
      if ($("boqResetSplitBtn")) $("boqResetSplitBtn").hidden = true;
    }
  }

  function openRoute(route) {
    if (route === 'boq') {
      setBoqWorkspaceMode(true);
      applyProjectBarMode(false);
      renderBoqDashboard();
      updateBoqHeader('boq');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    setBoqWorkspaceMode(false);
    if (route === 'boq/project') {
      applyProjectBarMode(true);
      drawNav();
      render();
      updateBoqHeader(route);
      $("boqProjectBar")?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (route === 'boq/table') {
      GI = 0; TI = 8;
      applyProjectBarMode(false);
      drawNav();
      render();
      updateBoqHeader(route);
      $("view-boq")?.querySelector('.tablebox')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (route === 'boq/summary') {
      applyProjectBarMode(false);
      drawNav();
      render();
      updateBoqHeader(route);
      $("view-boq")?.querySelector('.price-summary')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const pair = ROUTE_TO_TAB[route];
    if (pair) {
      GI = pair[0];
      TI = pair[1];
      applyProjectBarMode(false);
      drawNav();
      render();
      updateBoqHeader(route);
      resetPreviewViewport(route);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function initWorkspaceSplitter() {
    const layout = $("work-layout");
    const splitter = $("boqSplitter");
    const resetBtn = $("boqResetSplitBtn");
    if (!layout || !splitter) return;

    function clampRatio(r) {
      return Math.min(0.70, Math.max(0.38, Number(r) || DEFAULT_SPLIT));
    }

    function applyRatio(ratio) {
      const clamped = clampRatio(ratio);
      const leftFr = (clamped * 100).toFixed(2);
      const rightFr = ((1 - clamped) * 100).toFixed(2);
      layout.style.setProperty('--boq-split-left', `${leftFr}fr`);
      layout.style.setProperty('--boq-split-right', `${rightFr}fr`);
      return clamped;
    }

    function persistRatio(ratio) {
      const clamped = applyRatio(ratio);
      const plat = loadPlatformState();
      plat.workspaceSplit = Number(clamped.toFixed(4));
      savePlatformState(plat);
      return clamped;
    }

    const saved = loadPlatformState().workspaceSplit;
    let currentRatio = applyRatio(typeof saved === 'number' ? saved : DEFAULT_SPLIT);

    let dragState = null;
    splitter.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const rect = layout.getBoundingClientRect();
      if (rect.width < 760) return;
      dragState = { id: e.pointerId, rect };
      splitter.classList.add('is-dragging');
      try { splitter.setPointerCapture?.(e.pointerId); } catch (_) { }
      e.preventDefault();
    });

    window.addEventListener('pointermove', e => {
      if (!dragState || e.pointerId !== dragState.id) return;
      const { rect } = dragState;
      const usable = Math.max(1, rect.width - 10);
      const minLeftPx = Math.min(380, usable * 0.42);
      const minRightPx = Math.min(340, usable * 0.36);
      const x = Math.min(usable - minRightPx, Math.max(minLeftPx, e.clientX - rect.left));
      currentRatio = applyRatio(x / usable);
    });

    const endDrag = e => {
      if (!dragState || e.pointerId !== dragState.id) return;
      splitter.classList.remove('is-dragging');
      dragState = null;
      currentRatio = persistRatio(currentRatio);
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    splitter.addEventListener('dblclick', () => {
      currentRatio = persistRatio(DEFAULT_SPLIT);
      say('คืนสัดส่วนพื้นที่ทำงานเริ่มต้นแล้ว');
    });

    splitter.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        currentRatio = persistRatio(currentRatio - 0.02);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        currentRatio = persistRatio(currentRatio + 0.02);
      } else if (e.key === 'Home') {
        e.preventDefault();
        currentRatio = persistRatio(DEFAULT_SPLIT);
        say('คืนสัดส่วนพื้นที่ทำงานเริ่มต้นแล้ว');
      }
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        currentRatio = persistRatio(DEFAULT_SPLIT);
        say('คืนสัดส่วนพื้นที่ทำงานเริ่มต้นแล้ว');
      });
    }
  }

  CEP.devMode.onChange(isDev => {
    if (!isDev) {
      const g = G[GI], t = g?.t[TI];
      const gWip = !gcats(g).some(c => READY_CATS.has(c));
      const tWip = Boolean(t?.c) && !READY_CATS.has(t.c);
      if (gWip || tWip) { GI = 0; TI = 0; }
    }
    if ($("boqDashboard") && !$("boqDashboard").hidden) renderBoqDashboard();
    else { drawNav(); render(); }
  });

  function initCore() {
    initWorkspaceSplitter();
    $("preview-expand").addEventListener('click', () => {
      const dialog = $("preview-dialog");
      if (dialog.open) return;
      dialog.dataset.mode = 'beam';
      const name = $("fig-name").textContent;
      $("preview-dialog-title").textContent = name ? `รูปประกอบคาน ${name}` : 'รูปประกอบคาน';
      $("preview-dialog-fig").innerHTML = $("fig").innerHTML;
      dialog.showModal();
    });
    $("soil-expand").addEventListener('click', () => {
      const dialog = $("preview-dialog");
      if (dialog.open) return;
      dialog.dataset.mode = 'soil';
      $("preview-dialog-title").textContent = 'รูปประกอบงานดิน';
      $("preview-dialog-fig").innerHTML = $("sfigbox").innerHTML;
      dialog.showModal();
    });
    $("foot-expand").addEventListener('click', () => {
      const dialog = $("preview-dialog");
      if (dialog.open) return;
      dialog.dataset.mode = 'foot';
      const nm = $("foot-fig-name").textContent;
      $("preview-dialog-title").textContent = nm ? `รูปประกอบงานฐานราก ${nm}` : 'รูปประกอบงานฐานราก';
      $("preview-dialog-fig").innerHTML = $("ffigbox").innerHTML;
      dialog.showModal();
    });
    $("col-expand").addEventListener('click', () => {
      const dialog = $("preview-dialog");
      if (dialog.open) return;
      dialog.dataset.mode = 'col';
      const nm = $("col-fig-name").textContent;
      $("preview-dialog-title").textContent = nm ? `รูปประกอบงานเสา ${nm}` : 'รูปประกอบงานเสา';
      $("preview-dialog-fig").innerHTML = $("cfigbox").innerHTML;
      dialog.showModal();
    });
    $("printBtn").onclick = () => window.print();
    $("preset").innerHTML = PRESETS.map((p, i) => `<option value="${i}">${esc(p[0])} – ${esc(p[1])}</option>`).join("");
    $("rows").addEventListener("input", e => {
      const k = e.target.dataset.k; if (!k) return;
      const r = S.rows.find(x => x.id == e.target.closest("tr").dataset.id);
      if (!r || (r.source && (k === 'qty' || k === 'unit'))) return;
      r[k] = (k === "name" || k === "unit") ? e.target.value : num(e.target.value); calc();
    });
    $("rows").addEventListener("click", e => {
      const id = e.target.dataset.del; if (!id) return;
      S.rows = S.rows.filter(x => x.id != id); render();
    });
    $("addPreset").onclick = () => { S.rows.push(mk(PRESETS[$("preset").value], 0)); render(); say("เพิ่มรายการแล้ว ใส่ปริมาณได้เลย") };
    $("addBlank").onclick = () => { S.rows.push({ id: nextUid(), cat: G[GI].t[TI].c || G[GI].t[0].c, name: "รายการใหม่", unit: "หน่วย", qty: 0, mat: 0, lab: 0 }); render() };
    let armed = false;
    $("clearAll").onclick = () => {
      if (!armed) { armed = true; $("clearAll").textContent = "กดอีกครั้งเพื่อยืนยันล้าง"; setTimeout(() => { armed = false; $("clearAll").textContent = "ล้างทั้งหมด" }, 3000); return }
      S.rows = []; armed = false; $("clearAll").textContent = "ล้างทั้งหมด"; render();
    };
    $("copyCsv").onclick = async () => {
      const q = s => '"' + String(s).replace(/"/g, '""') + '"';
      let t = "หมวด,รายการ,หน่วย,ปริมาณ,วัสดุ/หน่วย,แรง/หน่วย,รวมวัสดุ,รวมแรง,รวม\n";
      for (const r of S.rows) { const m = r.qty * r.mat, l = r.qty * r.lab; t += [q(r.cat), q(r.name), q(r.unit), r.qty, r.mat, r.lab, m, l, m + l].join(",") + "\n" }
      t += `\nราคารวมทั้งสิ้น,${$("sTotal").textContent}`;
      try { await navigator.clipboard.writeText(t); say("คัดลอกแล้ว วางลงใน Excel หรือ Google Sheets ได้") } catch (e) { say("คัดลอกไม่สำเร็จ ลองใช้ปุ่มพิมพ์ของเบราว์เซอร์แทน") }
    };
    ["pname", "area", "ovh", "cont", "vat"].forEach(i => $(i).addEventListener("input", calc));
    $("theme").addEventListener("change", () => { CEP.theme.setTheme($("theme").value); });
    $("nav").addEventListener("click", e => {
      const ov = e.target.closest("[data-boq-overview]");
      if (ov) {
        CEP.router?.navigate?.('boq');
        return;
      }
      const moreBtn = e.target.closest("#boqMoreBtn");
      if (moreBtn) {
        const menu = $("boqMoreMenu");
        if (menu) {
          const openNext = menu.hidden;
          menu.hidden = !openNext;
          moreBtn.setAttribute('aria-expanded', openNext ? 'true' : 'false');
        }
        return;
      }
      const moreItem = e.target.closest("[data-more-g]");
      if (moreItem) {
        if (moreItem.disabled) return;
        GI = +moreItem.dataset.moreG;
        TI = +moreItem.dataset.moreT;
        const r = tabToRoute(GI, TI);
        applyProjectBarMode(false);
        drawNav();
        render();
        CEP.router?.syncRoute?.(r);
        updateBoqHeader(r);
        resetPreviewViewport(r);
        return;
      }
      const b = e.target.closest("button[data-t]");
      if (!b || b.disabled) return;
      TI = +b.dataset.t;
      const r = tabToRoute(GI, TI);
      applyProjectBarMode(false);
      drawNav();
      render();
      CEP.router?.syncRoute?.(r);
      updateBoqHeader(r);
      resetPreviewViewport(r);
    });
    document.addEventListener("click", e => {
      const menu = $("boqMoreMenu");
      const btn = $("boqMoreBtn");
      if (menu && !menu.hidden && !e.target.closest?.(".boq-more-wrap")) {
        menu.hidden = true;
        btn?.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener("keydown", e => {
      if (e.key === 'Escape') {
        const menu = $("boqMoreMenu");
        if (menu && !menu.hidden) {
          menu.hidden = true;
          $("boqMoreBtn")?.setAttribute('aria-expanded', 'false');
        }
      }
    });
    $("boqBreadcrumb")?.addEventListener("click", e => {
      const b = e.target.closest("[data-bc-route]");
      if (b) CEP.router?.navigate?.(b.dataset.bcRoute);
    });
    $("boqToggleProjectBtn")?.addEventListener("click", () => {
      const bar = $("boqProjectBar");
      if (!bar) return;
      projectPinnedOpen = bar.classList.contains('is-compact');
      bar.classList.toggle('is-compact', !projectPinnedOpen);
      bar.classList.remove('is-focused');
      updateBoqHeader(activeBoqRoute);
    });
    $("boqFavBtn")?.addEventListener("click", () => {
      const added = CEP.modules?.dashboard?.toggleFavorite?.(activeBoqRoute);
      updateBoqHeader(activeBoqRoute);
      say(added ? 'เพิ่มเข้าในรายการโปรดแล้ว' : 'นำออกจากรายการโปรดแล้ว');
    });
    $("boqTopPrintBtn")?.addEventListener("click", () => window.print());
    document.addEventListener('focusout', e => fmt2(e.target));
    new MutationObserver(() => { if (!fmtQueued) { fmtQueued = true; requestAnimationFrame(fmtAll) } }).observe($("view-boq") || document.body, { childList: true, subtree: true });
  }

  function initNav() {
    drawNav();
    loadVals();
    render();
    applyProjectBarMode(false);
    updateBoqHeader(activeBoqRoute);
  }

  CEP.boq.core = {
    mk,
    save,
    loadVals,
    render,
    calc,
    drawNav,
    drawSum,
    updateTileBadges,
    openRoute,
    fmt2,
    fmtAll,
    initCore,
    initNav
  };
})(window.CEP);
