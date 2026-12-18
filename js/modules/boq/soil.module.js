(function (CEP) {
  const { $, f, esc, num, r2s, cleanLegacyName, uniqSoilName, say, LEG } = CEP.core;
  const { S, nextUid, persist } = CEP.storage;
  const { SOILMAT } = CEP.boq.constants;
  const { render } = CEP.boq.core;

  const newGroup = (o = {}) => ({ id: nextUid(), name: 'F1', A: '', B: '', H: '', n: '', sand: '', lean: '', ft: '', cw: '', cl: '', ch: '', ...o });
  const EX31 = () => ({ method: 'pct', pct: 30, gap: 0.5, groups: [newGroup({ A: 1.2, B: 1.2, H: 1.3, n: 15, sand: 0.05, lean: 0.05, ft: 0.2, cw: 0.2, cl: 0.2, ch: 1 })] });
  const newFill = (o = {}) => ({ id: nextUid(), name: 'พื้นที่ถม 1', shape: 'rect', w: '', l: '', d: '', tw: '', tl: '', bw: '', bl: '', h: '', mode: 'machine', mat: 'laterite', pct: 60, ...o });
  let SD = S.soil && Array.isArray(S.soil.groups) && S.soil.groups.length && (Array.isArray(S.soil.fills) && S.soil.fills.length || S.soil.fill)
    ? S.soil
    : { ...EX31(), fills: [newFill()] };
  if (!Array.isArray(SD.fills) || !SD.fills.length) SD.fills = [newFill(SD.fill || {})];
  SD.groups.forEach((g, idx) => { g.name = cleanLegacyName(g.name) || (`F${idx + 1}`); });
  SD.fills.forEach((fl, idx) => { if (!fl.id) fl.id = nextUid(); fl.name = cleanLegacyName(fl.name) || (`พื้นที่ถม ${idx + 1}`); });
  function soilCompute() {
    const pc = SD.method === 'pct', p = num(SD.pct), gap = num(SD.gap), items = [], lines = []; let tex = 0;
    for (const g of SD.groups) {
      const A = num(g.A), B = num(g.B), H = num(g.H), n = num(g.n), nm = g.name || 'ฐานราก';
      const v = (pc ? A * B * H * (1 + p / 100) : (A + 2 * gap) * (B + 2 * gap) * H) * n;
      const dOne = A * B * (num(g.sand) + num(g.lean) + num(g.ft)) + num(g.cw) * num(g.cl) * num(g.ch), d = dOne * n, back = v - d;
      tex += v;
      const exStep = pc ? `ปริมาตรขุด = A × B × H × ${f(1 + p / 100)} × จำนวน = ${f(A)} × ${f(B)} × ${f(H)} × ${f(1 + p / 100)} × ${f(n)} = ${f(v)} ลบ.ม.` : `ปริมาตรขุด = (A + 2×${f(gap)}) × (B + 2×${f(gap)}) × H × จำนวน = ${f(A + 2 * gap)} × ${f(B + 2 * gap)} × ${f(H)} × ${f(n)} = ${f(v)} ลบ.ม.`;
      lines.push([`ขุดดิน ${nm}`, v, 'ลบ.ม.']);
      if (v > 0) items.push({ key: `g${g.id}-ex`, item: `ขุดดินฐานราก ${nm}`, qty: v, mat: 0, lab: 180, ctx: `งานขุดดิน ${nm} · ${pc ? `เผื่อพังทลาย ${f(p)}%` : `เผื่อที่ทำงานข้างละ ${f(gap)} ม.`}`, steps: [exStep] });
      if (d > 0 && back > 0) {
        lines.push([`แทนที่ ${nm}`, d, 'ลบ.ม.'], [`ถมกลับคืน ${nm}`, back, 'ลบ.ม.']);
        items.push({ key: `g${g.id}-bk`, item: `ถมดินกลับคืน ${nm}`, qty: back, mat: 0, lab: 120, ctx: `ถมกลับคืน ${nm} (ค่าแรงอย่างเดียว)`, steps: [exStep, `ปริมาตรแทนที่ต่อฐานราก = ทราย + คอนกรีตหยาบ + ฐานราก + ตอม่อ = ${f(dOne)} ลบ.ม. × ${f(n)} ฐานราก = ${f(d)} ลบ.ม.`, `ถมกลับคืน = ปริมาตรขุด − ปริมาตรแทนที่ = ${f(v)} − ${f(d)} = ${f(back)} ลบ.ม.`] });
      }
    }
    for (const F of SD.fills) {
      const h = num(F.h), mt = SOILMAT[F.mat] || SOILMAT.soil, fp = F.mode === 'machine' ? mt[1] : mt[2], fnm = F.name || 'พื้นที่ถม'; let V0 = 0, st = '';
      if (F.shape === 'circle') { const r = num(F.d) / 2; V0 = 3.14 * r * r * h; st = `V = π r² H = 3.14 × ${f(r)}² × ${f(h)} = ${f(V0)} ลบ.ม.` }
      else if (F.shape === 'prism') { const a1 = num(F.tw) * num(F.tl), a2 = num(F.bw) * num(F.bl); V0 = (a1 + a2 + Math.sqrt(a1 * a2)) * h / 3; st = `V = (A₁ + A₂ + √(A₁A₂)) × H/3 = (${f(a1)} + ${f(a2)} + ${f(Math.sqrt(a1 * a2))}) × ${f(h)}/3 = ${f(V0)} ลบ.ม.` }
      else { V0 = num(F.w) * num(F.l) * h; st = `V = กว้าง × ยาว × สูง = ${f(num(F.w))} × ${f(num(F.l))} × ${f(h)} = ${f(V0)} ลบ.ม.` }
      const VQ = V0 * (1 + fp / 100);
      if (V0 > 0) {
        lines.push([`ถมปรับระดับ ${fnm} (ก่อนเผื่อ)`, V0, 'ลบ.ม.'], [`ถมปรับระดับ ${fnm} เผื่ออัดแน่น ${f(fp)}%`, VQ, 'ลบ.ม.']);
        items.push({ key: `f${F.id}`, item: `ถมปรับระดับ ${fnm} ด้วย${mt[0]} (${F.mode === 'machine' ? 'เครื่องจักร' : 'แรงงาน'})`, qty: VQ, mat: 250, lab: 120, ctx: `ถมปรับระดับ ${fnm} · ${mt[0]} เผื่ออัดแน่น ${f(fp)}%`, steps: [st, `ปริมาตรถม = ${f(V0)} × ${f(1 + fp / 100)} = ${f(VQ)} ลบ.ม.`] });
      }
    }
    lines.push(['รวมปริมาตรขุดดิน', tex, 'ลบ.ม.']);
    return { items, lines };
  }
  function soilWarnings() {
    const errs = [], infos = [];
    const cg = SD.groups.find(x => x.id == SFG) || SD.groups[0];
    if (cg) {
      const A = num(cg.A), B = num(cg.B), H = num(cg.H), n = num(cg.n), nm = cg.name || 'ฐานราก';
      const layers = num(cg.sand) + num(cg.lean) + num(cg.ft) + num(cg.ch);
      if (H > 0 && layers > H + 1e-9) errs.push(`ฐานราก ${nm}: ความหนาชั้นวัสดุ + ตอม่อ (${f(layers)} ม.) มากกว่าความลึกหลุม H (${f(H)} ม.)`);
      if ((A > 0 && num(cg.cw) > A + 1e-9) || (B > 0 && num(cg.cl) > B + 1e-9)) errs.push(`ฐานราก ${nm}: ขนาดตอม่อ (${f(num(cg.cw))}×${f(num(cg.cl))}) ใหญ่กว่าฐานราก A×B (${f(A)}×${f(B)})`);
      if (A > 0 && B > 0 && H > 0 && n > 0) {
        const pc = SD.method === 'pct', p = num(SD.pct), gap = num(SD.gap);
        const v = (pc ? A * B * H * (1 + p / 100) : (A + 2 * gap) * (B + 2 * gap) * H) * n;
        const d = (A * B * (num(cg.sand) + num(cg.lean) + num(cg.ft)) + num(cg.cw) * num(cg.cl) * num(cg.ch)) * n;
        if (v > 0 && d >= v) errs.push(`ฐานราก ${nm}: ปริมาตรแทนที่ (${f(d)} ลบ.ม.) มากกว่าหรือเท่ากับปริมาตรขุด (${f(v)} ลบ.ม.) จึงไม่มีดินถมกลับคืน`);
      }
    }
    const cf = SD.fills.find(x => x.id == SFF) || SD.fills[0];
    if (cf && cf.shape === 'prism') {
      const tw = num(cf.tw), tl = num(cf.tl), bw = num(cf.bw), bl = num(cf.bl);
      if (tw > 0 && tl > 0 && (bw > tw + 1e-9 || bl > tl + 1e-9)) infos.push(`พื้นที่ถม ${cf.name || ''}: ขนาดก้นหลุม (${f(bw)}×${f(bl)}) กว้างกว่าปากหลุม (${f(tw)}×${f(tl)})`);
    }
    return { errs, infos };
  }
  function soilShow() {
    const R = soilCompute(), w = soilWarnings();
    const icAlert = CEP.icons?.svg ? CEP.icons.svg('alert', 15) : '';
    const icInfo = CEP.icons?.svg ? CEP.icons.svg('info', 15) : '';
    $("swarn").innerHTML = w.errs.map(t => `<p class="warn-line">${icAlert}<span>${esc(t)}</span></p>`).join('') + w.infos.map(t => `<p class="warn-info warn-line">${icInfo}<span>${esc(t)}</span></p>`).join('');
    $("sres").innerHTML = `<table><tbody>${R.lines.map(l => `<tr><td>${esc(l[0])}</td><td class="n">${f(l[1])} ${l[2]}</td></tr>`).join('')}</tbody></table>`;
    S.soil = SD; persist(); sFigUpdate();
  }
  const sIn = (attr, k, label, v, ph = '0.00') => `<div><label>${label}</label><input ${attr} data-k="${k}"${k === 'n' ? ' data-int="1"' : ''} type="number" min="0" step="${k === 'n' ? '1' : 'any'}" value="${esc(v)}" placeholder="${ph}" aria-label="${esc(label)}"></div>`;
  const sSel = (attr, k, label, v, opts) => `<div><label>${label}</label><select ${attr} data-k="${k}">${opts.map(([a, b]) => `<option value="${a}"${a === v ? ' selected' : ''}>${b}</option>`).join('')}</select></div>`;
  function drawSoil() {
    const cf = SD.fills.find(x => x.id == SFF) || SD.fills[0]; SFF = cf.id;
    const pc = SD.method === 'pct';
    SD.pct = 30;
    { const m = SOILMAT[cf.mat] || SOILMAT.soil; cf.pct = cf.mode === 'machine' ? m[1] : m[2] }
    const glob = sSel('data-s="1"', 'method', 'วิธีคิดปริมาตรขุด', SD.method, [['pct', 'เผื่อเป็นร้อยละ (มาตรฐาน 30%)'], ['gap', 'เผื่อที่ทำงานรอบฐานราก (ข้างละ 0.50 ม.)']]) + (pc ? '<div><label>เผื่อพังทลาย/ทำงาน (%)<span class="std-pill">มาตรฐาน</span></label><input data-s="1" data-k="pct" type="number" value="30" readonly title="ตามเกณฑ์กรมบัญชีกลาง (งานขุดดินฐานรากเผื่อกันดินพังและทำงาน 30%)"></div>' : sIn('data-s="1"', 'gap', 'เผื่อที่ทำงานข้างละ (ม.)', SD.gap, '0.50'));
    const cg = SD.groups.find(x => x.id == SFG) || SD.groups[0]; SFG = cg.id;
    const tabs = `<div class="tools" style="margin:10px 0 0">${SD.groups.map(x => `<button type="button" data-stab="${x.id}"${x.id === cg.id ? ' class="primary"' : ''}>${esc(x.name || 'ฐานราก')}</button>`).join('')}<button type="button" id="sAddG">+ เพิ่มชนิดฐานราก</button></div>`;
    const groups = tabs + [cg].map(g => { const a = `data-g="${g.id}"`; return `<div class="gh">ฐานราก ${esc(g.name)}${SD.groups.length > 1 ? ` <button class="del" data-sdel="${g.id}" type="button">ลบ</button>` : ''}</div><div class="grid"><div><label>ชื่อ/รหัสฐานราก</label><input ${a} data-k="name" value="${esc(g.name)}" placeholder="เช่น F1"></div>${sIn(a, 'A', 'A กว้าง (ม.)', g.A)}${sIn(a, 'B', 'B ยาว (ม.)', g.B)}${sIn(a, 'H', 'H ลึกจากดินเดิมถึงท้องหลุม (ม.)', g.H)}${sIn(a, 'n', 'จำนวนฐานราก', g.n, '0')}${sIn(a, 'sand', 'ทรายหยาบหนา (ม.)', g.sand, 'ใช้หาปริมาตรแทนที่')}${sIn(a, 'lean', 'คอนกรีตหยาบหนา (ม.)', g.lean)}${sIn(a, 'ft', 'ฐานรากหนา (ม.)', g.ft)}${sIn(a, 'cw', 'ตอม่อกว้าง (ม.)', g.cw)}${sIn(a, 'cl', 'ตอม่อยาว (ม.)', g.cl)}${sIn(a, 'ch', 'ตอม่อสูงในหลุม (ม.)', g.ch)}</div>` }).join('');
    const ftabs = `<div class="tools" style="margin:10px 0 0">${SD.fills.map(x => `<button type="button" data-ftab="${x.id}"${x.id === cf.id ? ' class="primary"' : ''}>${esc(x.name || 'พื้นที่ถม')}</button>`).join('')}<button type="button" id="sAddF">+ เพิ่มพื้นที่ถม</button></div>`;
    const fa = `data-f="${cf.id}"`;
    let dims;
    if (cf.shape === 'circle') dims = sIn(fa, 'd', 'เส้นผ่านศูนย์กลาง (ม.)', cf.d);
    else if (cf.shape === 'prism') dims = sIn(fa, 'tw', 'ปากหลุม กว้าง (ม.)', cf.tw) + sIn(fa, 'tl', 'ปากหลุม ยาว (ม.)', cf.tl) + sIn(fa, 'bw', 'ก้นหลุม กว้าง (ม.)', cf.bw) + sIn(fa, 'bl', 'ก้นหลุม ยาว (ม.)', cf.bl);
    else dims = sIn(fa, 'w', 'กว้าง (ม.)', cf.w) + sIn(fa, 'l', 'ยาว (ม.)', cf.l);
    const fillForm = `<div class="gh">ถมปรับระดับ: ${esc(cf.name || 'พื้นที่ถม')}${SD.fills.length > 1 ? ` <button class="del" data-sfdel="${cf.id}" type="button">ลบ</button>` : ''}</div><div class="grid"><div><label>ชื่อพื้นที่ถม</label><input ${fa} data-k="name" value="${esc(cf.name)}" placeholder="เช่น พื้นที่ถม 1"></div>${sSel(fa, 'shape', 'รูปร่างพื้นที่ถม', cf.shape, [['rect', 'สี่เหลี่ยม'], ['circle', 'วงกลม'], ['prism', 'หลุมทรงตัดปลาย (ปากกว้าง ก้นแคบ)']])}${dims}${sIn(fa, 'h', 'H ความสูง/ความลึกที่ถม (ม.)', cf.h)}${sSel(fa, 'mode', 'วิธีถม', cf.mode, [['machine', 'เครื่องจักร'], ['labor', 'แรงงาน']])}${sSel(fa, 'mat', 'วัสดุถม', cf.mat, Object.entries(SOILMAT).map(([k, v]) => [k, v[0]]))}<div><label>เผื่ออัดแน่น (%)<span class="std-pill">มาตรฐาน</span></label><input ${fa} data-k="pct" type="number" value="${esc(cf.pct)}" readonly title="ตามเกณฑ์กรมบัญชีกลาง (อัตโนมัติตามชนิดวัสดุและวิธีถม)"></div></div>`;
    $("sbody").innerHTML = `<div class="gh">1) ขุดดินและถมกลับคืน</div><p class="gh-hint"><b>ใช้เมื่อ:</b> ขุดหลุมฐานราก/บ่อแล้วนำ<b>ดินเดิมที่ขุดได้</b>มากลบคืนรอบฐานรากและตอม่อให้เท่าระดับดินเดิม (งานถมกลับคืนคิด<b>เฉพาะค่าแรง</b> ไม่ต้องซื้อดินเพิ่ม)</p><div class="grid">${glob}</div>${groups}<div class="gh">2) ถมปรับระดับ (พื้นที่ × ความสูง × เผื่ออัดแน่น)</div><p class="gh-hint"><b>ใช้เมื่อ:</b> ต้อง<b>สั่งซื้อดิน/ทราย/ลูกรังจากภายนอกมาถมเพิ่ม</b> เพื่อยกระดับพื้นที่ก่อสร้างหรือถมบ่อ/หลุมเดิม (คิดทั้ง<b>ค่าวัสดุ + ค่าแรง/เครื่องจักร</b> และเผื่อการยุบตัวจากการบดอัดแน่น) · <b>สี่เหลี่ยม:</b> ลาน/ใต้พื้นอาคาร · <b>วงกลม:</b> บ่อ/สระกลม · <b>ทรงตัดปลาย:</b> บ่อที่ปากกว้างกว่าก้น</p>${ftabs}${fillForm}`;
    $("snote").textContent = cf.shape === 'prism' ? 'สูตรหลุมทรงตัดปลาย: V = (A₁ + A₂ + √(A₁A₂)) × H/3 แล้วคูณเผื่ออัดแน่นตามเกณฑ์กรมบัญชีกลาง' : 'เกณฑ์กรมบัญชีกลาง: ขุดฐานรากเผื่อพังทลาย 30% (หรือเผื่อข้างละ 0.50 ม. กรณีลึกเกิน 2 ม.) · ถมปรับระดับ เครื่องจักร: ทราย 40, ดิน 60, ลูกรัง 60, อิฐหัก 50% · แรงงาน: ทราย 25, ดิน 30, ลูกรัง 35, อิฐหัก 25%';
    $("sfigbox").innerHTML = SOIL_ISO_CARD + GFIG + (FFIG[cf.shape] || FFIG.rect);
    soilShow();
  }
  let SISO = { yaw: 36, pitch: 26, shell: true, view: 'pit' };
  const SOIL_ISO_CARD = `<div class="sfig" data-fig="iso"><div class="sfig-title">รูปที่ 1: ภาพ 3 มิติ (ไอโซเมทริก) งานดิน</div><p class="sfig-sub">ลากบนรูปเพื่อหมุนดู 360° หรือกดสลับดู <b>หลุมขุดฐานราก</b> ↔ <b>พื้นที่ถมปรับระดับ</b></p><div class="iso-bar"><button type="button" data-siso="pit">หลุมขุดฐานราก</button><button type="button" data-siso="fill">พื้นที่ถมปรับระดับ</button><button type="button" data-siso="reset">ไอโซเมทริก</button><button type="button" data-siso="rot">หมุน +45°</button><button type="button" data-siso="top">มุมสูง</button><button type="button" data-siso="side">มุมข้าง</button><button type="button" data-siso="shell">ซ่อนขอบหลุมขุด</button></div><div class="iso-stage" data-siso-stage="1"></div><div class="sfig-legend"><span><b style="background:#f59e0b"></b>ขอบเขตขุด / พื้นที่ถม</span><span><b style="background:#0ea5e9"></b>ฐานราก / ตอม่อแทนที่</span><span><b style="background:#eab308"></b>ทรายรองก้นหลุม</span></div></div>`;
  function soilIsoSvg() {
    const yr = SISO.yaw * Math.PI / 180, pr = SISO.pitch * Math.PI / 180, cy = Math.cos(yr), sy = Math.sin(yr), cp = Math.cos(pr), sp = Math.sin(pr);
    const rot = (x, y, z) => { const x1 = x * cy - y * sy, y1 = x * sy + y * cy; return { x: x1, y: -z * cp - y1 * sp, d: -y1 * cp + z * sp }; };
    const V = [-cp * sy, -cp * cy, sp];
    const quad3 = (P, p0, p1, p2, p3, top = false) => {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p1[0], vy = p2[1] - p1[1], vz = p2[2] - p1[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, q = [P(...p0), P(...p1), P(...p2), P(...p3)];
      return { pts: q, front: nx * V[0] + ny * V[1] + nz * V[2] > 0, depth: (q[0].d + q[1].d + q[2].d + q[3].d) / 4, top };
    };
    const frustum3 = (P, ax, bx, ay, by, tax, tbx, tay, tby, az, bz) => [
      quad3(P, [ax, ay, az], [ax, by, az], [bx, by, az], [bx, ay, az], false),
      quad3(P, [tax, tay, bz], [tbx, tay, bz], [tbx, tby, bz], [tax, tby, bz], true),
      quad3(P, [ax, ay, az], [bx, ay, az], [tbx, tay, bz], [tax, tay, bz], false),
      quad3(P, [bx, by, az], [ax, by, az], [tax, tby, bz], [tbx, tby, bz], false),
      quad3(P, [ax, by, az], [ax, ay, az], [tax, tay, bz], [tax, tby, bz], false),
      quad3(P, [bx, ay, az], [bx, by, az], [tbx, tby, bz], [tbx, tay, bz], false)
    ];
    const box3 = (P, ax, bx, ay, by, az, bz) => frustum3(P, ax, bx, ay, by, ax, bx, ay, by, az, bz);
    const poly3 = (P, ring, az, bz) => {
      let sa = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; sa += a[0] * b[1] - b[0] * a[1]; }
      const rR = sa < 0 ? [...ring].reverse() : ring, m = rR.length, fs = [];
      const tQ = rR.map(q => P(q[0], q[1], bz)), bQ = rR.map(q => P(q[0], q[1], az));
      fs.push({ pts: bQ, front: -V[2] > 0, depth: bQ.reduce((s, p) => s + p.d, 0) / m, top: false });
      fs.push({ pts: tQ, front: V[2] > 0, depth: tQ.reduce((s, p) => s + p.d, 0) / m, top: true });
      for (let i = 0; i < m; i++) { const a = rR[i], b = rR[(i + 1) % m]; fs.push(quad3(P, [a[0], a[1], az], [b[0], b[1], az], [b[0], b[1], bz], [a[0], a[1], bz], false)); }
      return fs;
    };
    const VW = 460, VH = 300, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    if (SISO.view === 'fill') {
      const F = SD.fills.find(x => x.id == SFF) || SD.fills[0] || {};
      const mt = SOILMAT[F.mat] || SOILMAT.soil, fp = F.mode === 'machine' ? mt[1] : mt[2];
      const hReal = Math.max(num(F.h), 0.2);
      let ring = [], maxPlan = 2, hVis = hReal, topW = 2, topL = 2, botW = 2, botL = 2, V0 = 0;
      if (F.shape === 'circle') {
        const d = Math.max(num(F.d), 1.0); maxPlan = d; topW = d; topL = d; botW = d; botL = d;
        hVis = Math.min(Math.max(hReal, d * 0.22), d * 0.85);
        for (let i = 0; i < 24; i++) { const a = 2 * Math.PI * i / 24; ring.push([d / 2 * Math.cos(a), d / 2 * Math.sin(a)]); }
        V0 = 3.14 * (num(F.d) / 2) * (num(F.d) / 2) * num(F.h);
      } else if (F.shape === 'prism') {
        topW = Math.max(num(F.tw), 0.8); topL = Math.max(num(F.tl), 0.8);
        botW = Math.max(num(F.bw), 0.4); botL = Math.max(num(F.bl), 0.4);
        maxPlan = Math.max(topW, topL, botW, botL);
        hVis = Math.min(Math.max(hReal, maxPlan * 0.25), maxPlan * 0.85);
        const mw = Math.max(topW, botW) / 2, ml = Math.max(topL, botL) / 2;
        ring = [[-mw, -ml], [mw, -ml], [mw, ml], [-mw, ml]];
        const a1 = num(F.tw) * num(F.tl), a2 = num(F.bw) * num(F.bl);
        V0 = (a1 + a2 + Math.sqrt(a1 * a2)) * num(F.h) / 3;
      } else {
        topW = Math.max(num(F.w), 0.8); topL = Math.max(num(F.l), 0.8); botW = topW; botL = topL; maxPlan = Math.max(topW, topL);
        hVis = Math.min(Math.max(hReal, maxPlan * 0.22), maxPlan * 0.85);
        ring = [[-topW / 2, -topL / 2], [topW / 2, -topL / 2], [topW / 2, topL / 2], [-topW / 2, topL / 2]];
        V0 = num(F.w) * num(F.l) * num(F.h);
      }
      const fit = [];
      for (const [vx, vy] of ring) for (const z of [-hVis, 0]) fit.push(rot(vx, vy, z));
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of fit) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      const sc = Math.min((VW - 134) / Math.max(x1 - x0, 0.2), (VH - 78) / Math.max(y1 - y0, 0.2));
      const ox = VW / 2 - (x0 + x1) / 2 * sc, oy = VH / 2 - (y0 + y1) / 2 * sc + 4;
      const P = (x, y, z) => { const p = rot(x, y, z); return { x: +(ox + p.x * sc).toFixed(1), y: +(oy + p.y * sc).toFixed(1), d: p.d }; };
      const faces = F.shape === 'circle' ? poly3(P, ring, -hVis, 0) : F.shape === 'prism' ? frustum3(P, -botW / 2, botW / 2, -botL / 2, botL / 2, -topW / 2, topW / 2, -topL / 2, topL / 2, -hVis, 0) : box3(P, -topW / 2, topW / 2, -topL / 2, topL / 2, -hVis, 0);
      const fHL = SFT === 'f' && ['w', 'l', 'd', 'tw', 'tl', 'bw', 'bl', 'h'].includes(SFK), strokeC = fHL ? '#f59e0b' : '#d97706';
      let back = '', front = '';
      for (const f of faces) {
        const ps = f.pts.map(p => `${p.x},${p.y}`).join(' ');
        if (!f.front) back += SISO.shell ? `<polygon points="${ps}" fill="rgba(245,158,11,.05)" stroke="${strokeC}" stroke-width=".9" stroke-dasharray="3 3"/>` : '';
        else front += `<polygon points="${ps}" fill="${f.top ? 'rgba(245,158,11,.24)' : 'rgba(245,158,11,.14)'}" stroke="${strokeC}" stroke-width="${fHL ? 2.1 : 1.35}"/>`;
      }
      const VQ = V0 * (1 + fp / 100);
      let vLeft = ring[0], pLeft = P(vLeft[0], vLeft[1], -hVis);
      for (const v of ring) { const p = P(v[0], v[1], -hVis); if (p.x < pLeft.x) { pLeft = p; vLeft = v; } }
      const hTop = P(vLeft[0], vLeft[1], 0), hxLine = clamp(Math.min(pLeft.x, hTop.x) - 10, 12, VW - 80);
      let maxY = oy; for (const v of ring) maxY = Math.max(maxY, P(v[0], v[1], -hVis).y);
      const sizeTxt = F.shape === 'circle' ? `Ø ${num(F.d).toFixed(2)} ม.` : F.shape === 'prism' ? `ปาก ${num(F.tw).toFixed(2)}×${num(F.tl).toFixed(2)} · ก้น ${num(F.bw).toFixed(2)}×${num(F.bl).toFixed(2)} ม.` : `${num(F.w).toFixed(2)} × ${num(F.l).toFixed(2)} ม.`;
      const dims = `<text x="12" y="18" font-weight="700" fill="#f59e0b">${esc(F.name || 'พื้นที่ถม')} · ${mt[0]} (+${fp}%) = ${f(VQ)} ลบ.ม.</text>`
        + `<line x1="${hxLine.toFixed(1)}" y1="${hTop.y.toFixed(1)}" x2="${hxLine.toFixed(1)}" y2="${pLeft.y.toFixed(1)}" stroke="var(--muted)" stroke-width="1"/>`
        + `<text x="${clamp(hxLine - 5, 72, VW - 72).toFixed(1)}" y="${clamp((pLeft.y + hTop.y) / 2 + 4, 34, VH - 10).toFixed(1)}" text-anchor="end" class="${SFT === 'f' && SFK === 'h' ? 'on' : ''}">H ${num(F.h).toFixed(2)} ม.</text>`
        + `<text x="${clamp(ox, 95, VW - 95).toFixed(1)}" y="${clamp(maxY + 16, 36, VH - 8).toFixed(1)}" text-anchor="middle" class="${SFT === 'f' && SFK !== 'h' ? 'on' : ''}">${sizeTxt}</text>`;
      return `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="ภาพ 3 มิติ พื้นที่ถมปรับระดับ">${back}${front}${dims}</svg>`;
    }
    const g = SD.groups.find(x => x.id == SFG) || SD.groups[0] || {};
    const A = Math.max(num(g.A), 0.3), B = Math.max(num(g.B), 0.3), H = Math.max(num(g.H), 0.3), n = Math.max(0, Math.round(num(g.n)));
    const pc = SD.method === 'pct', gap = Math.max(num(SD.gap), 0.05), kPct = Math.sqrt(1 + Math.max(num(SD.pct), 0) / 100);
    const Apit = pc ? A * kPct : A + 2 * gap, Bpit = pc ? B * kPct : B + 2 * gap;
    const hw = Apit / 2, hl = Bpit / 2;
    const fit = [];
    for (const x of [-hw, hw]) for (const y of [-hl, hl]) for (const z of [-H, 0]) fit.push(rot(x, y, z));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of fit) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const sc = Math.min((VW - 134) / Math.max(x1 - x0, 0.2), (VH - 78) / Math.max(y1 - y0, 0.2));
    const ox = VW / 2 - (x0 + x1) / 2 * sc, oy = VH / 2 - (y0 + y1) / 2 * sc + 4;
    const P = (x, y, z) => { const p = rot(x, y, z); return { x: +(ox + p.x * sc).toFixed(1), y: +(oy + p.y * sc).toFixed(1), d: p.d }; };
    let back = '', mid = '', front = '';
    const drawSolid = (fs, fillTop, fillSide, stroke, sw, target, dash = '') => {
      for (const f of fs) {
        const ps = f.pts.map(p => `${p.x},${p.y}`).join(' ');
        if (!f.front) back += `<polygon points="${ps}" fill="rgba(148,163,184,.04)" stroke="${stroke}" stroke-width=".85" stroke-dasharray="3 3"/>`;
        else target.push({ depth: f.depth, svg: `<polygon points="${ps}" fill="${f.top ? fillTop : fillSide}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>` });
      }
    };
    const items3D = [];
    let zCur = -H;
    const sand = Math.min(num(g.sand), H), lean = Math.min(num(g.lean), Math.max(0, -zCur)), ft = Math.min(num(g.ft), Math.max(0, -zCur));
    if (sand > 0) {
      const hlS = SFT === 'g' && SFK === 'sand';
      drawSolid(box3(P, -A / 2, A / 2, -B / 2, B / 2, zCur, zCur + sand), 'rgba(234,179,8,.42)', 'rgba(234,179,8,.28)', hlS ? '#f59e0b' : '#ca8a04', hlS ? 2 : 1.1, items3D);
      zCur += sand;
    }
    if (lean > 0) {
      const hlL = SFT === 'g' && SFK === 'lean';
      drawSolid(box3(P, -A / 2, A / 2, -B / 2, B / 2, zCur, zCur + lean), 'rgba(148,163,184,.40)', 'rgba(148,163,184,.26)', hlL ? '#f59e0b' : '#64748b', hlL ? 2 : 1.1, items3D);
      zCur += lean;
    }
    if (ft > 0) {
      const hlF = SFT === 'g' && ['A', 'B', 'ft'].includes(SFK);
      drawSolid(box3(P, -A / 2, A / 2, -B / 2, B / 2, zCur, zCur + ft), 'rgba(14,165,233,.32)', 'rgba(14,165,233,.20)', hlF ? '#f59e0b' : '#0284c7', hlF ? 2.1 : 1.2, items3D);
      zCur += ft;
    }
    const ch = num(g.ch);
    if (ch > 0) {
      const cw = Math.min(Math.max(num(g.cw), 0.12), A), cl = Math.min(Math.max(num(g.cl), 0.12), B);
      const hlC = SFT === 'g' && ['cw', 'cl', 'ch'].includes(SFK);
      drawSolid(box3(P, -cw / 2, cw / 2, -cl / 2, cl / 2, zCur, Math.min(0.05, zCur + ch)), 'rgba(56,189,248,.38)', 'rgba(56,189,248,.24)', hlC ? '#f59e0b' : '#0ea5e9', hlC ? 2.1 : 1.2, items3D);
    }
    items3D.sort((a, b) => a.depth - b.depth);
    mid = items3D.map(x => x.svg).join('');
    if (SISO.shell) {
      const pHL = SFT === 'g' && ['H', 'pct', 'gap'].includes(SFK), pC = pHL ? '#f59e0b' : 'var(--muted)';
      for (const f of box3(P, -hw, hw, -hl, hl, -H, 0)) {
        const ps = f.pts.map(p => `${p.x},${p.y}`).join(' ');
        if (!f.front) back += `<polygon points="${ps}" fill="rgba(245,158,11,.03)" stroke="${pC}" stroke-width=".9" stroke-dasharray="4 3"/>`;
        else front += `<polygon points="${ps}" fill="${f.top ? 'rgba(245,158,11,.03)' : 'rgba(148,163,184,.05)'}" stroke="${pC}" stroke-width="${pHL ? 1.9 : 1.15}" stroke-dasharray="${f.top ? '5 3' : 'none'}"/>`;
      }
    }
    const vRaw = (pc ? num(g.A) * num(g.B) * num(g.H) * (1 + num(SD.pct) / 100) : (num(g.A) + 2 * num(SD.gap)) * (num(g.B) + 2 * num(SD.gap)) * num(g.H)) * n;
    const dRaw = (num(g.A) * num(g.B) * (num(g.sand) + num(g.lean) + num(g.ft)) + num(g.cw) * num(g.cl) * num(g.ch)) * n;
    const bRaw = Math.max(0, vRaw - dRaw);
    let vLeft = [-hw, -hl], pLeft = P(-hw, -hl, -H);
    for (const [vx, vy] of [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]) { const p = P(vx, vy, -H); if (p.x < pLeft.x) { pLeft = p; vLeft = [vx, vy]; } }
    const hTop = P(vLeft[0], vLeft[1], 0), hxLine = clamp(Math.min(pLeft.x, hTop.x) - 10, 12, VW - 80);
    let maxY = oy; for (const [vx, vy] of [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]) maxY = Math.max(maxY, P(vx, vy, -H).y);
    const dims = `<text x="12" y="18" font-weight="700" fill="#0ea5e9">${esc(g.name || 'F1')} · ขุด ${f(vRaw)} ลบ.ม.${dRaw > 0 ? ` · ถมกลับ ${f(bRaw)} ลบ.ม.` : ''}</text>`
      + `<line x1="${hxLine.toFixed(1)}" y1="${hTop.y.toFixed(1)}" x2="${hxLine.toFixed(1)}" y2="${pLeft.y.toFixed(1)}" stroke="var(--muted)" stroke-width="1"/>`
      + `<text x="${clamp(hxLine - 5, 72, VW - 72).toFixed(1)}" y="${clamp((pLeft.y + hTop.y) / 2 + 4, 34, VH - 10).toFixed(1)}" text-anchor="end" class="${SFT === 'g' && SFK === 'H' ? 'on' : ''}">ลึก ${num(g.H).toFixed(2)} ม.</text>`
      + `<text x="${clamp(ox, 85, VW - 85).toFixed(1)}" y="${clamp(maxY + 16, 36, VH - 8).toFixed(1)}" text-anchor="middle" class="${SFT === 'g' && ['A', 'B'].includes(SFK) ? 'on' : ''}">ฐาน ${num(g.A).toFixed(2)}×${num(g.B).toFixed(2)} ม. (${pc ? `+${num(SD.pct)}%` : `+ข้างละ ${num(SD.gap).toFixed(2)} ม.`})</text>`;
    return `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="ภาพ 3 มิติ หลุมขุดฐานราก">${back}${mid}${front}${dims}</svg>`;
  }
  const GFIG = `<div class="sfig" data-fig="g"><div class="sfig-title">รูปที่ 2: รูปตัดหลุมขุดดินฐานรากและส่วนแทนที่</div><p class="sfig-sub">แสดงขอบเขตขุดดิน ระยะเผื่อ ความลึก H และชั้นวัสดุใต้ดิน (ทราย คอนกรีตหยาบ ฐานราก ตอม่อ) สำหรับคำนวณดินขุดและดินถมกลับคืน</p><svg viewBox="0 0 490 272" role="img" aria-label="รูปตัดหลุมขุดฐานราก"><polygon class="sp" data-h="pct,gap" points="76,40 324,40 324,222 76,222" stroke-dasharray="5 3"/><rect class="sp" data-h="sand" x="116" y="210" width="168" height="12"/><rect class="sp" data-h="lean" x="116" y="198" width="168" height="12"/><rect class="sp" data-h="ft" x="116" y="168" width="168" height="30"/><rect class="sp" data-h="cw,cl,ch" x="172" y="40" width="56" height="128"/><path class="gnd" d="M0 40H490"/><text x="342" y="33">ระดับดินเดิม</text><text data-h="n" data-dim="title" x="200" y="26" text-anchor="middle"></text><text data-h="pct,gap" x="96" y="109" text-anchor="middle">เผื่อ</text><text data-h="pct,gap" data-dim="allow" x="96" y="122" text-anchor="middle"></text><path class="dl" data-h="pct,gap" d="M78 128H114M78 124v8M114 124v8"/><text data-h="cw,cl,ch" x="234" y="96">ตอม่อ</text><text data-h="cw,cl,ch" data-dim="col" x="232" y="111" font-size="10"></text><path class="ld" d="M284 181H336M284 204L312 204L324 200H336M284 216L312 216L324 220H336"/><text data-h="ft" data-dim="ft" x="341" y="185">ฐานรากหนา</text><text data-h="lean" data-dim="lean" x="341" y="204">คอนกรีตหยาบหนา</text><text data-h="sand" data-dim="sand" x="341" y="223">ทรายหยาบหนา</text><path class="dl" data-h="H" d="M58 40V222M52 40H64M52 222H64"/><text data-h="H" x="50" y="128" text-anchor="end">H ลึก</text><text data-h="H" data-dim="H" x="50" y="143" text-anchor="end"></text><path class="dl" data-h="A,B" d="M116 240H284M116 235v10M284 235v10"/><text data-h="A,B" data-dim="AB" x="200" y="259" text-anchor="middle">A กว้าง / B ยาว ของฐานราก</text></svg>${LEG}</div>`;
  const FFIG = {
    rect: `<div class="sfig" data-fig="f"><div class="sfig-title">รูปที่ 3: พื้นที่ถมปรับระดับ (รูปสี่เหลี่ยม)</div><p class="sfig-sub">แสดงขนาดกว้าง ยาว และความสูงที่ถม H สำหรับคำนวณปริมาตรงานถมปรับระดับ</p><svg viewBox="-12 0 366 205" role="img" aria-label="พื้นที่ถมสี่เหลี่ยม"><polygon class="sp" data-h="w,l" points="66,70 216,70 264,40 114,40"/><polygon class="sp" data-h="h" points="66,70 216,70 216,160 66,160"/><polygon class="sp" data-h="l,h" points="216,70 264,40 264,130 216,160"/><path class="dl" data-h="w" d="M66 175H216M66 170v10M216 170v10"/><text data-h="w" data-dim="w" x="141" y="193" text-anchor="middle">กว้าง</text><path class="dl" data-h="l" d="M224 168L272 138"/><text data-h="l" data-dim="l" x="252" y="168">ยาว</text><path class="dl" data-h="h" d="M52 70V160M46 70H58M46 160H58"/><text data-h="h" x="44" y="110" text-anchor="end">H</text><text data-h="h" data-dim="h" x="44" y="125" text-anchor="end"></text></svg>${LEG}</div>`,
    circle: `<div class="sfig" data-fig="f"><div class="sfig-title">รูปที่ 3: พื้นที่ถมปรับระดับ (บ่อกลม / ทรงกระบอก)</div><p class="sfig-sub">แสดงเส้นผ่านศูนย์กลาง d และความลึกที่ถม H สำหรับคำนวณปริมาตรงานถมบ่อกลม</p><svg viewBox="0 0 340 195" role="img" aria-label="บ่อกลม"><path class="sp" data-h="h" d="M90 55V140A80 20 0 0 0 250 140V55z"/><ellipse class="sp" data-h="d" cx="170" cy="55" rx="80" ry="20"/><path class="dl" data-h="d" d="M90 55H250M90 50v10M250 50v10"/><text data-h="d" data-dim="d" x="170" y="27" text-anchor="middle">เส้นผ่านศูนย์กลาง d</text><path class="dl" data-h="h" d="M68 55V140M62 55H74M62 140H74"/><text data-h="h" x="58" y="94" text-anchor="end">H</text><text data-h="h" data-dim="h" x="58" y="109" text-anchor="end"></text></svg>${LEG}</div>`,
    prism: `<div class="sfig" data-fig="f"><div class="sfig-title">รูปที่ 3: พื้นที่ถมปรับระดับ (หลุมทรงตัดปลาย)</div><p class="sfig-sub">แสดงขนาดปากหลุม ก้นหลุม และความลึก H สำหรับคำนวณปริมาตรหลุมปากกว้างก้นแคบ</p><svg viewBox="0 0 355 195" role="img" aria-label="หลุมทรงตัดปลาย"><polygon class="sp" data-h="h" points="34,50 266,50 208,150 92,150"/><path class="dl" data-h="tw,tl" d="M34 38H266M34 33v10M266 33v10"/><text data-h="tw,tl" data-dim="top" x="150" y="26" text-anchor="middle">ปากหลุม กว้าง × ยาว</text><path class="dl" data-h="bw,bl" d="M92 164H208M92 159v10M208 159v10"/><text data-h="bw,bl" data-dim="bot" x="150" y="184" text-anchor="middle">ก้นหลุม กว้าง × ยาว</text><path class="dl" data-h="h" d="M284 50V150M278 50H290M278 150H290"/><text data-h="h" x="296" y="96">H</text><text data-h="h" data-dim="h" x="296" y="111"></text></svg>${LEG}</div>`
  };
  let SFK = '', SFT = '', SFG = null, SFF = null;
  function sFigUpdate() {
    const g = SD.groups.find(x => x.id == SFG) || SD.groups[0] || {}, F = SD.fills.find(x => x.id == SFF) || SD.fills[0] || {}, src = { g: { ...g, pct: SD.pct, gap: SD.gap }, f: F };
    const d2 = v => { const n = num(v); return n > 0 ? n.toFixed(2) : '' };
    const dPair = (a, b, la, lb) => { const sa = d2(a), sb = d2(b); return sa && sb ? `${la} ${sa} × ${lb} ${sb} ม.` : sa ? `${la} ${sa} ม.` : sb ? `${lb} ${sb} ม.` : '' };
    const dims = {
      g: {
        title: `${g.name || 'ฐานราก'}${num(g.n) > 0 ? ` (${Math.round(num(g.n))} ฐานราก)` : ''}`,
        allow: SD.method === 'pct' ? `+${num(SD.pct)}%` : (d2(SD.gap) ? `${d2(SD.gap)} ม.` : 'ข้างละ ?'),
        H: d2(g.H) ? `${d2(g.H)} ม.` : '',
        AB: dPair(g.A, g.B, 'A', 'B') || 'A กว้าง / B ยาว ของฐานราก',
        ft: d2(g.ft) ? `ฐานราก ${d2(g.ft)} ม.` : 'ฐานรากหนา',
        lean: d2(g.lean) ? `คอนกรีตหยาบ ${d2(g.lean)} ม.` : 'คอนกรีตหยาบหนา',
        sand: d2(g.sand) ? `ทรายหยาบ ${d2(g.sand)} ม.` : 'ทรายหยาบหนา',
        col: [g.cw, g.cl, g.ch].some(x => num(x) > 0) ? `${d2(g.cw) || '?'}×${d2(g.cl) || '?'}×${d2(g.ch) || '?'} ม.` : '(กว้าง×ยาว×สูง)'
      },
      f: {
        w: d2(F.w) ? `กว้าง ${d2(F.w)} ม.` : 'กว้าง',
        l: d2(F.l) ? `ยาว ${d2(F.l)} ม.` : 'ยาว',
        d: d2(F.d) ? `เส้นผ่านศูนย์กลาง d = ${d2(F.d)} ม.` : 'เส้นผ่านศูนย์กลาง d',
        h: d2(F.h) ? `${d2(F.h)} ม.` : '',
        top: (d2(F.tw) || d2(F.tl)) ? `ปากหลุม ${d2(F.tw) || '?'} × ${d2(F.tl) || '?'} ม.` : 'ปากหลุม กว้าง × ยาว',
        bot: (d2(F.bw) || d2(F.bl)) ? `ก้นหลุม ${d2(F.bw) || '?'} × ${d2(F.bl) || '?'} ม.` : 'ก้นหลุม กว้าง × ยาว'
      }
    };
    document.querySelectorAll('#soil-preview [data-dim], #preview-dialog[data-mode="soil"] [data-dim]').forEach(el => {
      const figBox = el.closest('[data-fig]'); if (!figBox) return;
      const t = figBox.dataset.fig, k = el.dataset.dim;
      if (dims[t] && k in dims[t]) el.textContent = dims[t][k];
    });
    document.querySelectorAll('#soil-preview [data-h], #preview-dialog[data-mode="soil"] [data-h]').forEach(el => {
      const figBox = el.closest('[data-fig]'); if (!figBox) return;
      const t = figBox.dataset.fig, ks = el.dataset.h.split(',').filter(k => !((k === 'pct' || k === 'gap') && k !== SD.method));
      el.classList.toggle('done', ks.length > 0 && ks.every(k => num(src[t][k]) > 0));
      el.classList.toggle('on', t === SFT && ks.includes(SFK));
    });
    const sIso = soilIsoSvg();
    const sLbl = SISO.view === 'pit' ? (SISO.shell ? 'ซ่อนขอบหลุมขุด' : 'แสดงขอบหลุมขุด') : (SISO.shell ? 'ซ่อนเส้นประกรอบ' : 'แสดงเส้นประกรอบ');
    document.querySelectorAll('#soil-preview [data-siso-stage], #preview-dialog[data-mode="soil"] [data-siso-stage]').forEach(st => { st.innerHTML = sIso; });
    document.querySelectorAll('#soil-preview [data-siso="pit"], #preview-dialog[data-mode="soil"] [data-siso="pit"]').forEach(b => b.classList.toggle('primary', SISO.view === 'pit'));
    document.querySelectorAll('#soil-preview [data-siso="fill"], #preview-dialog[data-mode="soil"] [data-siso="fill"]').forEach(b => b.classList.toggle('primary', SISO.view === 'fill'));
    document.querySelectorAll('#soil-preview [data-siso="shell"], #preview-dialog[data-mode="soil"] [data-siso="shell"]').forEach(b => { b.textContent = sLbl; });
  }

  function init() {
    $("soilCard").addEventListener('input', e => {
      const el = e.target, k = el.dataset.k; if (!k || el.tagName === 'SELECT') return;
      if (el.dataset.g) { const g = SD.groups.find(x => x.id == el.dataset.g); if (g) g[k] = el.value; if (k === 'name') { const tb = document.querySelector(`[data-stab="${el.dataset.g}"]`); if (tb) tb.textContent = el.value || 'ฐานราก' } }
      else if (el.dataset.f) { const fl = SD.fills.find(x => x.id == el.dataset.f); if (fl) fl[k] = el.value; if (k === 'name') { const tb = document.querySelector(`[data-ftab="${el.dataset.f}"]`); if (tb) tb.textContent = el.value || 'พื้นที่ถม' } }
      else if (el.dataset.s) SD[k] = el.value;
      soilShow();
    });
    $("soilCard").addEventListener('change', e => {
      const el = e.target, k = el.dataset.k; if (el.tagName !== 'SELECT' || !k) return;
      if (el.dataset.s) SD[k] = el.value;
      else if (el.dataset.f) { const fl = SD.fills.find(x => x.id == el.dataset.f); if (fl) { fl[k] = el.value; if (k === 'mode' || k === 'mat') { const m = SOILMAT[fl.mat] || SOILMAT.soil; fl.pct = fl.mode === 'machine' ? m[1] : m[2] } } }
      drawSoil();
    });
    $("soilCard").addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'sAddG') { const ng = newGroup({ name: uniqSoilName(SD.groups, 'F' + (SD.groups.length + 1)) }); SD.groups.push(ng); SFG = ng.id; drawSoil() }
      else if (b.dataset.stab) { SFG = b.dataset.stab; drawSoil() }
      else if (b.dataset.sdel) { SD.groups = SD.groups.filter(x => x.id != b.dataset.sdel); drawSoil() }
      else if (b.id === 'sAddF') { const nf = newFill({ name: uniqSoilName(SD.fills, 'พื้นที่ถม ' + (SD.fills.length + 1)) }); SD.fills.push(nf); SFF = nf.id; drawSoil() }
      else if (b.dataset.ftab) { SFF = b.dataset.ftab; drawSoil() }
      else if (b.dataset.sfdel) { SD.fills = SD.fills.filter(x => x.id != b.dataset.sfdel); drawSoil() }
    });
    $("sex").addEventListener('change', e => {
      const v = e.target.value; e.target.value = ''; if (!v) return;
      let label = '';
      if (v === 'e31') { SD.method = 'pct'; SD.pct = 30; const ng = newGroup({ name: uniqSoilName(SD.groups, 'F1 (เผื่อ 30%)'), A: 1.2, B: 1.2, H: 1.3, n: 15, sand: 0.05, lean: 0.05, ft: 0.2, cw: 0.2, cl: 0.2, ch: 1 }); SD.groups.push(ng); SFG = ng.id; label = ng.name }
      else if (v === 'e33') { SD.method = 'gap'; SD.gap = 0.5; const ng = newGroup({ name: uniqSoilName(SD.groups, 'F1 (เผื่อ 0.50 ม.)'), A: 1.2, B: 1.2, H: 1.3, n: 15, sand: 0.05, lean: 0.05, ft: 0.2, cw: 0.2, cl: 0.2, ch: 1 }); SD.groups.push(ng); SFG = ng.id; label = ng.name }
      else if (v === 'e32') { SD.method = 'pct'; SD.pct = 30; const ng = newGroup({ name: uniqSoilName(SD.groups, 'บ่อดักไขมัน'), A: 0.66, B: 0.66, H: 0.52, n: 1 }); SD.groups.push(ng); SFG = ng.id; label = ng.name }
      else if (v === 'e35') { const nf = newFill({ name: uniqSoilName(SD.fills, 'ถมบ่อกลม'), shape: 'circle', d: 100, h: 1.5 }); SD.fills.push(nf); SFF = nf.id; label = nf.name }
      else if (v === 'e36') { const nf = newFill({ name: uniqSoilName(SD.fills, 'ถมหลุมทรงตัดปลาย'), shape: 'prism', tw: 17, tl: 24, bw: 8, bl: 16, h: 1.5 }); SD.fills.push(nf); SFF = nf.id; label = nf.name }
      drawSoil();
      if (label) say(`เพิ่มแถบ ${label} แล้ว`);
    });
    {
      let sIsoDrag = null;
      const sIsoAct = b => {
        const a = b.dataset.siso; if (!a) return;
        if (a === 'pit' || a === 'fill') SISO.view = a;
        else if (a === 'reset') { SISO.yaw = 36; SISO.pitch = 26; }
        else if (a === 'rot') SISO.yaw = (SISO.yaw + 45) % 360;
        else if (a === 'top') { SISO.yaw = 32; SISO.pitch = 70; }
        else if (a === 'side') { SISO.yaw = 0; SISO.pitch = 10; }
        else if (a === 'shell') SISO.shell = !SISO.shell;
        sFigUpdate();
      };
      for (const box of [$("soil-preview"), $("preview-dialog")]) {
        box.addEventListener('click', e => { if (box === $("preview-dialog") && box.dataset.mode !== 'soil') return; const b = e.target.closest('[data-siso]'); if (b) sIsoAct(b); });
        box.addEventListener('pointerdown', e => {
          if (box === $("preview-dialog") && box.dataset.mode !== 'soil') return;
          const st = e.target.closest('[data-siso-stage]'); if (!st) return;
          sIsoDrag = { st, id: e.pointerId, x: e.clientX, y: e.clientY, yaw: SISO.yaw, pitch: SISO.pitch };
          st.classList.add('dragging'); st.setPointerCapture?.(e.pointerId);
        });
        box.addEventListener('pointermove', e => {
          if (!sIsoDrag || e.pointerId !== sIsoDrag.id) return;
          SISO.yaw = sIsoDrag.yaw - (e.clientX - sIsoDrag.x) * 0.55;
          SISO.pitch = Math.max(5, Math.min(82, sIsoDrag.pitch + (e.clientY - sIsoDrag.y) * 0.45));
          sFigUpdate();
        });
        const endDrag = e => { if (sIsoDrag && e.pointerId === sIsoDrag.id) { sIsoDrag.st.classList.remove('dragging'); sIsoDrag = null; } };
        box.addEventListener('pointerup', endDrag);
        box.addEventListener('pointercancel', endDrag);
      }
    }
    $("soilCard").addEventListener('focusin', e => { const el = e.target, k = el.dataset && el.dataset.k; if (!k) return; SFK = k; SFT = el.dataset.f ? 'f' : 'g'; SISO.view = el.dataset.f ? 'fill' : 'pit'; if (el.dataset.g) SFG = el.dataset.g; if (el.dataset.f) SFF = el.dataset.f; sFigUpdate() });
    $("soilCard").addEventListener('focusout', () => { SFK = ''; sFigUpdate() });
    $("sAdd").onclick = () => {
      const R = soilCompute(), keys = new Set(R.items.map(i => i.key));
      if (!R.items.length) { say('กรอกขนาดและปริมาณก่อนส่งลงตาราง'); return }
      const old = new Map(S.rows.filter(r => r.source && r.source.soilKey).map(r => [r.source.soilKey, r]));
      const rows = S.rows.filter(r => !(r.source && r.source.soilKey && !keys.has(r.source.soilKey)));
      let added = 0, upd = 0;
      for (const it of R.items) {
        const o = old.get(it.key), src = { soilKey: it.key, defaultName: it.item, context: it.ctx, steps: it.steps };
        if (o) { const prevDef = o.source?.defaultName; o.qty = r2s(it.qty); o.source = src; if (!prevDef || o.name === prevDef) o.name = it.item; upd++ }
        else { rows.push({ id: nextUid(), cat: 'งานดิน', name: it.item, unit: 'ลบ.ม.', qty: r2s(it.qty), mat: it.mat, lab: it.lab, source: src }); added++ }
      }
      S.rows = rows; render(); say(`ส่งงานดินแล้ว · เพิ่ม ${added} รายการ · อัปเดต ${upd} รายการ`);
    };
    $("sReset").onclick = () => {
      if (!confirm('รีเซ็ตข้อมูลงานดินทั้งหมดกลับเป็นค่าเริ่มต้น? รายการในตาราง BOQ ด้านล่างจะไม่ถูกลบ')) return;
      SD = { ...EX31(), fills: [newFill()] }; SFG = SD.groups[0].id; SFF = SD.fills[0].id;
      SISO = { yaw: 36, pitch: 26, shell: true, view: 'pit' };
      drawSoil(); say('รีเซ็ตงานดินกลับเป็นค่าเริ่มต้นแล้ว');
    };
    drawSoil();
  }

  CEP.boq.soil = {
    init,
    soilCompute,
    soilWarnings,
    soilIsoSvg,
    drawSoil,
    soilShow
  };
})(window.CEP);
