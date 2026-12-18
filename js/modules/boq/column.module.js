(function (CEP) {
  const { $, f, esc, num, r2, r2s, cleanLegacyName, uniqSoilName, say, LEG } = CEP.core;
  const { S, nextUid, persist } = CEP.storage;
  const { signedArea2D } = CEP.drawings.geometry;
  const { FLOOR_PCT, FOOT_HOOK, COL_TIE_HOOK, FOOT_BARS, TIE_BARS, wt } = CEP.boq.constants;
  const { render } = CEP.boq.core;

  const COL_EX = {
    e51: { name: 'C1 เสาตอม่อ', ctype: 'pedestal', cshape: 'rect', fl: 3, W: 0.25, L: 0.25, H: 1.00, n: 15, tf: 0.20, fb: 1.50, cf: 0.075, bar: 'DB16', barN: 6, C: 0.035, hook: 0.25, tieBar: 'RB6', tieSp: 0.20, tieH: 0.07, ref: 'เสาตอม่อ C1 (อาคาร 3 ชั้น, 15 ต้น): คอนกรีต 0.94 ลบ.ม., ไม้แบบ 15.00 ตร.ม., ตะปู 3.75 กก., ไม้คร่าว (60%) 2.70 ลบ.ฟ., เหล็กแกน 6-DB16 ยาว 169.20 ม. (267.00 กก.), ปลอก RB6@0.20 ยาว 90.30 ม. (20.05 กก.), ลวดผูกเหล็ก 8.61 กก.' },
    e52: { name: 'C1 เสาชั้น 1', ctype: 'floor', cshape: 'rect', fl: 1, W: 0.20, L: 0.20, H: 3.20, n: 12, tf: 0.20, fb: 1.50, cf: 0.075, bar: 'DB12', barN: 4, C: 0.035, hook: 0.19, tieBar: 'RB6', tieSp: 0.15, tieH: 0.07, ref: 'เสา ค.ส.ล. C1 (บ้าน 1 ชั้น, 12 ต้น): คอนกรีต 1.54 ลบ.ม., ไม้แบบ 30.72 ตร.ม., ตะปู 7.68 กก., ไม้คร่าว (80%) 7.37 ลบ.ฟ., เหล็กแกน 4-DB12 ยาว 168.48 ม. (149.61 กก.), ปลอก RB6@0.15 ยาว 182.16 ม. (40.44 กก.), ลวดผูกเหล็ก 5.70 กก.' },
    e53: { name: 'C เสากลม', ctype: 'floor', cshape: 'circle', fl: 2, W: 0.30, L: 0.30, H: 3.00, n: 9, tf: 0.20, fb: 1.50, cf: 0.075, bar: 'DB20', barN: 6, C: 0.035, hook: 0.15, tieBar: 'RB9', tieSp: 0.15, tieH: 0.08, ref: 'เสากลม Ø 0.30 ม. (อาคาร 2 ชั้น, 9 ต้น): คอนกรีต 1.91 ลบ.ม., ไม้แบบ 25.43 ตร.ม., ตะปู 6.36 กก., ไม้คร่าว (70%) 5.34 ลบ.ฟ., เหล็กแกน 6-DB20 ยาว 174.42 ม. (430.12 กก.), ปลอก RB9@0.15 ยาว 154.98 ม. (77.34 กก.), ลวดผูกเหล็ก 15.22 กก. (ระยะงอปลาย 0.15 ม.)' },
    t_c8: { name: 'C2 เสาหลัก 8 เส้น', ctype: 'floor', cshape: 'rect', fl: 3, W: 0.30, L: 0.30, H: 3.50, n: 8, tf: 0.25, fb: 1.60, cf: 0.075, bar: 'DB16', barN: 8, C: 0.035, hook: 0.25, tieBar: 'RB9', tieSp: 0.15, tieH: 0.08, ref: 'เสาหลักอาคาร 3 ชั้น หน้าตัด 0.30×0.30 ม. เสริมเหล็กแกน 8-DB16 ปลอก RB9 @ 0.15 ม.' }
  };
  const newCol = (o = {}) => ({ id: nextUid(), name: 'C1 เสาตอม่อ', ctype: 'pedestal', cshape: 'rect', fl: 3, W: 0.25, L: 0.25, H: 1.00, n: 15, tf: 0.20, fb: 1.50, cf: 0.075, bar: 'DB16', barN: 6, C: 0.035, hook: 0.25, tieBar: 'RB6', tieSp: 0.20, tieH: 0.07, example: '', ...o });
  let CD = Array.isArray(S.columns) && S.columns.length ? S.columns : [newCol({ example: 'e51' })];
  CD.forEach((c, i) => { if (!c.id) c.id = nextUid(); c.name = cleanLegacyName(c.name) || `C${i + 1}`; if (!c.ctype) c.ctype = 'floor'; if (!c.cshape) c.cshape = 'rect'; if (c.tf === undefined) c.tf = 0.2; if (c.fb === undefined) c.fb = 1.5; if (c.cf === undefined) c.cf = 0.075; if (c.C === undefined) c.C = 0.035; if (c.hook === undefined) c.hook = 0.19; if (c.tieH === undefined) c.tieH = 0.07 });
  let CFID = CD[0].id, CFK = '', CISO = { yaw: 36, pitch: 22, conc: true };
  function colSizeLabel(g) {
    const W = num(g.W), L = g.cshape === 'circle' ? W : num(g.L);
    return g.cshape === 'circle' ? `Ø ${f(W)} ม.` : `${f(W)}×${f(L)} ม.`;
  }
  function colWarnings(g) {
    const isPed = g.ctype === 'pedestal', isCirc = g.cshape === 'circle';
    const W = num(g.W), L = isCirc ? W : num(g.L), H = num(g.H), C = num(g.C), barN = Math.round(num(g.barN));
    const errors = [], notes = [];
    if (W <= 0 || (!isCirc && L <= 0) || H <= 0) errors.push('ขนาดหน้าตัดและความสูงเสาต้องมากกว่า 0');
    const minD = isCirc ? W : Math.min(W, L);
    if (minD > 0 && 2 * C >= minD) errors.push(`ระยะหุ้มเหล็ก 2C (${f(2 * C)} ม.) มากเกินขนาดหน้าตัดเสา (${f(minD)} ม.)`);
    if (isPed) {
      if (num(g.tf) <= 0 || num(g.fb) <= 0) errors.push('เสาตอม่อต้องระบุความหนาและระยะกว้างของฐานราก (B) มากกว่า 0');
      if (H > 0 && num(g.tf) > 0 && num(g.cf) >= H + num(g.tf)) errors.push(`ระยะหุ้มก้นฐานราก Cf (${f(num(g.cf))} ม.) ต้องน้อยกว่าความสูงเสารวมฐาน (${f(H + num(g.tf))} ม.)`);
    }
    if (barN > 0 && ((!isCirc && barN < 4) || (isCirc && barN < 6))) notes.push(`มาตรฐานเสา${isCirc ? 'กลมควรเสริมเหล็กแกนอย่างน้อย 6 เส้น' : 'สี่เหลี่ยมควรเสริมเหล็กแกนอย่างน้อย 4 เส้น'}`);
    if (num(g.tieSp) > 0.30) notes.push(`ระยะเรียงเหล็กปลอก @ ${f(num(g.tieSp))} ม. กว้างกว่า 0.30 ม. (ควรตรวจตามแบบขยาย)`);
    return { errors, notes };
  }
  function colCompute(g) {
    const isPed = g.ctype === 'pedestal', isCirc = g.cshape === 'circle', PI = 3.14;
    const W = num(g.W), L = isCirc ? W : num(g.L), H = num(g.H), n = Math.max(0, Math.round(num(g.n)));
    const fl = Number(g.fl) || 1, pct = FLOOR_PCT[fl] || 80, nm = g.name || 'C1';
    const r = W / 2, area = isCirc ? PI * r * r : W * L, perim = isCirc ? 2 * PI * r : 2 * (W + L);
    const items = [];
    const concQty = area * H * n, formArea = perim * H * n, batten = formArea * (pct / 100) * 0.30, nails = formArea * 0.25;
    const areaLbl = isCirc ? `π×${f(r)}² = ${f(area)}` : `${f(W)}×${f(L)} = ${f(area)}`;
    const perimLbl = isCirc ? `2×3.14×${f(r)} = ${f(perim)}` : `(${f(W)}+${f(L)})×2 = ${f(perim)}`;
    if (concQty > 0) items.push({ key: 'conc', item: 'คอนกรีตโครงสร้างเสา 1:2:4', qty: concQty, unit: 'ลบ.ม.', mat: 2500, lab: 900, hint: '', steps: [`หน้าตัด (${areaLbl} ตร.ม.) × สูง ${f(H)} ม. × ${n} ต้น = ${f(concQty)} ลบ.ม.`] });
    if (formArea > 0) {
      items.push({ key: 'form', item: 'ไม้แบบเสา', qty: formArea, unit: 'ตร.ม.', mat: 100, lab: 150, hint: '', steps: [`เส้นรอบรูป (${perimLbl} ม.) × สูง ${f(H)} ม. × ${n} ต้น = ${f(formArea)} ตร.ม.`] });
      items.push({ key: 'batten', item: 'ไม้คร่าวยึดไม้แบบเสา', qty: batten, unit: 'ลบ.ฟ.', mat: 450, lab: 0, hint: `ใช้ไม้แบบ ${pct}% × 0.30`, steps: [`ไม้คร่าว = ${f(formArea)} × ${f(pct / 100)} × 0.30 = ${f(batten)} ลบ.ฟ.`] });
      items.push({ key: 'nail', item: 'ตะปูยึดไม้แบบเสา', qty: nails, unit: 'กก.', mat: 55, lab: 0, hint: '0.25 กก./ตร.ม.', steps: [`ตะปู = ${f(formArea)} × 0.25 = ${f(nails)} กก.`] });
    }
    const barN = Math.max(0, Math.round(num(g.barN))), C = num(g.C), hkVal = num(g.hook);
    const tf = num(g.tf), fb = num(g.fb), cf = num(g.cf);
    let mainCut = 0, mainLen = 0, mainWt = 0, tieCut = 0, tieCnt = 0, tieLen = 0, tieWt = 0;
    if (area > 0 && H > 0 && n > 0) {
      const hTot = isPed ? H + tf : H;
      if (barN > 0) {
        if (isPed) {
          const aEff = Math.max(0, hTot - cf);
          mainCut = r2(Math.max(0, aEff + fb / 3 + hkVal));
          mainLen = mainCut * barN * n; mainWt = mainLen * wt(g.bar);
          items.push({
            key: `main-${g.bar}`, item: `เหล็กแกนเสา ${g.bar}`, qty: mainWt, unit: 'กก.', mat: 25, lab: 9, hint: `${f(mainLen)} ม.`, steps: [
              `ความยาวต่อท่อน = A + B/3 + H = (${f(hTot)} − ${f(cf)}) + ${f(fb)}/3 + ${f(hkVal)} = ${f(mainCut)} ม.`,
              `ความยาวรวม = ${f(mainCut)} × (${barN} เส้น × ${n} ต้น = ${barN * n} ท่อน) = ${f(mainLen)} ม. · น้ำหนัก = ${f(mainLen)} × ${wt(g.bar)} = ${f(mainWt)} กก.`
            ]
          });
        } else {
          mainCut = r2(Math.max(0, H - 2 * C + 2 * hkVal));
          mainLen = mainCut * barN * n; mainWt = mainLen * wt(g.bar);
          items.push({
            key: `main-${g.bar}`, item: `เหล็กแกนเสา ${g.bar}`, qty: mainWt, unit: 'กก.', mat: 25, lab: 9, hint: `${f(mainLen)} ม.`, steps: [
              `ความยาวต่อท่อน = A − 2C + 2H = ${f(H)} − 2×${f(C)} + 2×${f(hkVal)} = ${f(mainCut)} ม.`,
              `ความยาวรวม = ${f(mainCut)} × (${barN} เส้น × ${n} ต้น = ${barN * n} ท่อน) = ${f(mainLen)} ม. · น้ำหนัก = ${f(mainLen)} × ${wt(g.bar)} = ${f(mainWt)} กก.`
            ]
          });
        }
      }
      const sp = num(g.tieSp), th = num(g.tieH), perimTie = isCirc ? r2(perim) : perim;
      if (sp > 0) {
        tieCut = r2(Math.max(0, perimTie - 8 * C + 2 * th));
        tieCnt = Math.ceil(hTot / sp - 1e-9) + 1;
        tieLen = tieCut * tieCnt * n; tieWt = tieLen * wt(g.tieBar);
        if (tieWt > 0) {
          items.push({
            key: `tie-${g.tieBar}`, item: `เหล็กปลอกเสา ${g.tieBar}`, qty: tieWt, unit: 'กก.', mat: 25, lab: 9, hint: `${f(tieLen)} ม. · ${tieCnt} ปลอก/ต้น`, steps: [
              `ความยาวต่อปลอก = ${f(perimTie)} − 8×${f(C)} + 2×${f(th)} = ${f(tieCut)} ม.`,
              `จำนวนปลอก = (${f(hTot)} ÷ ${f(sp)}) + 1 = ${tieCnt} ปลอก/ต้น · รวมยาว = ${f(tieCut)} × ${tieCnt} × ${n} = ${f(tieLen)} ม.`,
              `น้ำหนัก = ${f(tieLen)} × ${wt(g.tieBar)} = ${f(tieWt)} กก.`
            ]
          });
        }
      }
      const wire = (mainWt + tieWt) * 0.03;
      if (wire > 0) items.push({ key: 'wire', item: 'ลวดผูกเหล็กเสา', qty: wire, unit: 'กก.', mat: 40, lab: 0, hint: `เหล็กรวม ${f(mainWt + tieWt)} กก. × 0.03`, steps: [`น้ำหนักเหล็กรวม = ${f(mainWt + tieWt)} กก. · ลวดผูกเหล็ก = ${f(mainWt + tieWt)} × 0.03 = ${f(wire)} กก.`] });
    }
    return { items, isPed, isCirc, area, perim, concQty, formArea, batten, nails, mainCut, mainLen, mainWt, tieCut, tieCnt, tieLen, tieWt, pct, n, nm };
  }
  function colBarCoords(cshape, W, L, C, barN) {
    if (barN <= 0) return [];
    const cov = Math.min(Math.max(C, 0.015) + 0.008, Math.min(W, L) * 0.34);
    if (cshape === 'circle') {
      const rad = Math.max(0.02, W / 2 - cov), pts = [];
      for (let i = 0; i < barN; i++) { const a = -Math.PI / 2 + 2 * Math.PI * i / barN; pts.push([rad * Math.cos(a), rad * Math.sin(a)]) }
      return pts;
    }
    const hx = Math.max(0.02, W / 2 - cov), hy = Math.max(0.02, L / 2 - cov);
    if (barN === 1) return [[0, 0]];
    if (barN === 2) return [[-hx, 0], [hx, 0]];
    if (barN === 3) return [[-hx, -hy], [hx, -hy], [0, hy]];
    const pts = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
    let rem = barN - 4;
    const order = L >= W ? [2, 3, 0, 1] : [0, 1, 2, 3], sc = [0, 0, 0, 0];
    for (let k = 0; k < rem; k++)sc[order[k % 4]]++;
    for (let k = 1; k <= sc[0]; k++)pts.push([-hx + 2 * hx * k / (sc[0] + 1), -hy]);
    for (let k = 1; k <= sc[1]; k++)pts.push([-hx + 2 * hx * k / (sc[1] + 1), hy]);
    for (let k = 1; k <= sc[2]; k++)pts.push([-hx, -hy + 2 * hy * k / (sc[2] + 1)]);
    for (let k = 1; k <= sc[3]; k++)pts.push([hx, -hy + 2 * hy * k / (sc[3] + 1)]);
    return pts;
  }
  const COL_ISO_CARD = `<div class="sfig" data-fig="iso"><div class="sfig-title">รูปที่ 1: ภาพ 3 มิติ (ไอโซเมทริก) การเสริมเหล็กเสา</div><p class="sfig-sub">ลากบนรูปเพื่อหมุนดู 360° หรือกดปุ่มมุมมอง · แสดงเหล็กแกน เหล็กปลอก และหน้าตัดจริงของเสา</p><div class="iso-bar"><button type="button" data-ciso="reset">ไอโซเมทริก</button><button type="button" data-ciso="rot">หมุน +45°</button><button type="button" data-ciso="top">มุมสูง</button><button type="button" data-ciso="side">มุมข้าง</button><button type="button" data-ciso="conc">ซ่อนเนื้อคอนกรีต</button></div><div class="iso-stage" data-ciso-stage="1"></div><div class="sfig-legend"><span><b style="background:#0ea5e9"></b>เหล็กแกนเสา</span><span><b style="background:#10b981"></b>เหล็กปลอกเสา</span><span><b style="background:#f59e0b"></b>กำลังกรอก</span></div></div>`;
  const COL_ELEV_PED = `<div class="sfig" data-fig="elev"><div class="sfig-title">รูปที่ 2: รูปตัดเสาตอม่อและระยะงอเข้าฐานราก</div><p class="sfig-sub">แสดงความสูงเสาตอม่อ ฐานราก เหล็กแกนยาว A + B/3 + H และเหล็กปลอก</p><svg viewBox="0 0 515 285" role="img" aria-label="รูปตัดเสาตอม่อ"><text data-ch="n" data-cdim="title" x="210" y="20" text-anchor="middle"></text><path class="gnd" d="M0 44H515"/><text x="348" y="37">ระดับดินเดิม</text><rect class="sp" data-ch="W,L,H" x="184" y="44" width="52" height="140"/><rect class="sp" data-ch="tf,fb" x="96" y="184" width="228" height="36"/><path class="dl" data-ch="bar,barN,hook,fb,cf" d="M194 52v156h-66v-12M226 52v156h66v-12"/><path class="dl" data-ch="tieBar,tieSp,tieH" d="M188 64H232M188 86H232M188 108H232M188 130H232M188 152H232M188 174H232M188 196H232"/><path class="dl" data-ch="H" d="M72 44V184M66 44H78M66 184H78"/><text data-ch="H" data-cdim="H" x="62" y="118" text-anchor="end">สูง H</text><path class="dl" data-ch="tf" d="M72 184V220M66 184H78M66 220H78"/><text data-ch="tf" data-cdim="tf" x="62" y="206" text-anchor="end">tf</text><path class="ld" d="M236 92H344M292 202H344M324 212H344"/><text data-ch="bar,barN" data-cdim="mainSpec" x="348" y="76">เหล็กแกน</text><text data-ch="tieBar,tieSp" data-cdim="tieSpec" x="348" y="96">เหล็กปลอก</text><text data-ch="C,hook,cf" data-cdim="ch" x="348" y="116">C / งอ H / Cf</text><text data-ch="bar,H,fb,hook,cf" data-cdim="hookLbl" x="348" y="205">งอเข้าฐาน B/3</text><path class="dl" data-ch="fb" d="M96 238H324M96 233v10M324 233v10"/><text data-ch="fb" data-cdim="fb" x="210" y="256" text-anchor="middle">กว้างฐาน B</text><text data-ch="bar,H,tf,fb,cf,hook" data-cdim="cut" x="210" y="274" text-anchor="middle"></text></svg>${LEG}</div>`;
  const COL_ELEV_FLOOR = `<div class="sfig" data-fig="elev"><div class="sfig-title">รูปที่ 2: รูปตั้งเสาแต่ละชั้น</div><p class="sfig-sub">แสดงความสูงเสาระหว่างชั้น ระยะหุ้ม C งอปลาย 2H และระยะเรียงเหล็กปลอก</p><svg viewBox="0 0 515 280" role="img" aria-label="รูปตั้งเสาแต่ละชั้น"><text data-ch="n" data-cdim="title" x="210" y="20" text-anchor="middle"></text><path class="gnd" d="M110 42H310M110 218H310"/><text x="348" y="45">ระดับพื้น/หลังคานบน</text><text x="348" y="222">ระดับพื้น/หลังคานล่าง</text><rect class="sp" data-ch="W,L,H" x="180" y="42" width="60" height="176"/><path class="dl" data-ch="bar,barN,C,hook" d="M200 64v-12h-8v156h8v-12M220 64v-12h8v156h-8v-12"/><path class="dl" data-ch="tieBar,tieSp,tieH" d="M186 68H234M186 92H234M186 116H234M186 140H234M186 164H234M186 188H234M186 206H234"/><path class="dl" data-ch="H" d="M84 42V218M78 42H90M78 218H90"/><text data-ch="H" data-cdim="H" x="74" y="134" text-anchor="end">สูง H</text><path class="ld" d="M240 100H344M240 120H344M240 140H344"/><text data-ch="bar,barN" data-cdim="mainSpec" x="348" y="103">เหล็กแกน</text><text data-ch="tieBar,tieSp" data-cdim="tieSpec" x="348" y="123">เหล็กปลอก</text><text data-ch="C,hook" data-cdim="ch" x="348" y="143">C / งอ H</text><text data-ch="W,L" data-cdim="wl" x="210" y="242" text-anchor="middle">หน้าตัดเสา</text><text data-ch="bar,H,C,hook" data-cdim="cut" x="210" y="262" text-anchor="middle"></text></svg>${LEG}</div>`;
  const COL_SEC_CARD = `<div class="sfig" data-fig="sec"><div class="sfig-title">รูปที่ 3: แบบขยายหน้าตัดเสาและเหล็กปลอก</div><p class="sfig-sub">แสดงหน้าตัดเสาจริง เหล็กแกน เหล็กปลอก ระยะหุ้ม C และสรุปไม้แบบเสา</p><div data-csec-stage="1"></div>${LEG}</div>`;
  function colIsoSvg(g, r) {
    const isPed = r.isPed, isCirc = r.isCirc;
    const W = Math.max(num(g.W), 0.15), L = isCirc ? W : Math.max(num(g.L), 0.15), H = Math.max(num(g.H), 0.4);
    const maxD = Math.max(W, L), Hvis = Math.max(0.65, Math.min(H, maxD * 5.0));
    const tf = isPed ? Math.max(0.12, Math.min(num(g.tf), Hvis * 0.35)) : 0;
    const fb = isPed ? Math.max(W * 1.6, Math.min(num(g.fb) || 1.2, maxD * 4.2)) : 0;
    const cVis = Math.min(Math.max(num(g.C), 0.02), Math.min(W, L) * 0.25);
    const hVis = Math.min(Math.max(num(g.hook), 0.08), maxD * 0.55);
    const hw = W / 2, hl = L / 2;
    const yr = CISO.yaw * Math.PI / 180, pr = CISO.pitch * Math.PI / 180, cy = Math.cos(yr), sy = Math.sin(yr), cp = Math.cos(pr), sp = Math.sin(pr);
    const rot = (x, y, z) => { const x1 = x * cy - y * sy, y1 = x * sy + y * cy; return { x: x1, y: -z * cp - y1 * sp, d: -y1 * cp + z * sp } };
    const V = [-cp * sy, -cp * cy, sp];
    let colRing = [];
    if (isCirc) { for (let i = 0; i < 24; i++) { const a = 2 * Math.PI * i / 24; colRing.push([hw * Math.cos(a), hw * Math.sin(a)]) } }
    else colRing = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]];
    const fitPts = [];
    for (const [vx, vy] of colRing) for (const z of [0, Hvis]) fitPts.push(rot(vx, vy, z));
    if (isPed) for (const x of [-fb / 2, fb / 2]) for (const y of [-fb / 2, fb / 2]) for (const z of [-tf, 0]) fitPts.push(rot(x, y, z));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of fitPts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    const VW = 460, VH = 300, sc = Math.min((VW - 140) / Math.max(x1 - x0, 0.2), (VH - 74) / Math.max(y1 - y0, 0.3));
    const ox = VW / 2 - (x0 + x1) / 2 * sc, oy = VH / 2 - (y0 + y1) / 2 * sc + 4;
    const P = (x, y, z) => { const p = rot(x, y, z); return { x: +(ox + p.x * sc).toFixed(1), y: +(oy + p.y * sc).toFixed(1), d: p.d } };
    const quadFace = (p0, p1, p2, p3, top = false) => {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p1[0], vy = p2[1] - p1[1], vz = p2[2] - p1[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, q = [P(...p0), P(...p1), P(...p2), P(...p3)];
      return { pts: q, front: nx * V[0] + ny * V[1] + nz * V[2] > 0, depth: (q[0].d + q[1].d + q[2].d + q[3].d) / 4, top };
    };
    const polyPrism = (ring, az, bz) => {
      const rR = signedArea2D(ring) < 0 ? [...ring].reverse() : ring, m = rR.length, fs = [];
      const tQ = rR.map(q => P(q[0], q[1], bz)), bQ = rR.map(q => P(q[0], q[1], az));
      fs.push({ pts: bQ, front: -V[2] > 0, depth: bQ.reduce((s, p) => s + p.d, 0) / m, top: false });
      fs.push({ pts: tQ, front: V[2] > 0, depth: tQ.reduce((s, p) => s + p.d, 0) / m, top: true });
      for (let i = 0; i < m; i++) { const a = rR[i], b = rR[(i + 1) % m]; fs.push(quadFace([a[0], a[1], az], [b[0], b[1], az], [b[0], b[1], bz], [a[0], a[1], bz], false)) }
      return fs;
    };
    let back = '', front = '', barsSvg = '';
    if (CISO.conc) {
      const cHL = ['W', 'L', 'H'].includes(CFK), cStr = cHL ? '#f59e0b' : 'var(--muted)';
      for (const f of polyPrism(colRing, 0, Hvis)) {
        const ps = f.pts.map(p => `${p.x},${p.y}`).join(' ');
        if (!f.front) back += `<polygon points="${ps}" fill="rgba(148,163,184,.06)" stroke="${cStr}" stroke-width=".9" stroke-dasharray="3 3"/>`;
        else front += `<polygon points="${ps}" fill="${f.top ? 'rgba(56,189,248,.07)' : 'rgba(148,163,184,.10)'}" stroke="${cStr}" stroke-width="${cHL ? 2.1 : 1.3}"/>`;
      }
      if (isPed) {
        const fh = fb / 2, fStr = ['tf', 'fb'].includes(CFK) ? '#f59e0b' : 'var(--muted)';
        for (const f of polyPrism([[-fh, -fh], [fh, -fh], [fh, fh], [-fh, fh]], -tf, 0)) {
          const ps = f.pts.map(p => `${p.x},${p.y}`).join(' ');
          if (!f.front) back += `<polygon points="${ps}" fill="rgba(148,163,184,.04)" stroke="${fStr}" stroke-width=".85" stroke-dasharray="3 3"/>`;
          else front += `<polygon points="${ps}" fill="rgba(148,163,184,.08)" stroke="${fStr}" stroke-width="1.1"/>`;
        }
      }
    }
    const segs = [];
    const addPoly = (arr, kind) => { const p3 = arr.map(q => P(...q)); for (let i = 0; i < p3.length - 1; i++)segs.push({ a: p3[i], b: p3[i + 1], kind, d: (p3[i].d + p3[i + 1].d) / 2 }) };
    const bCoords = colBarCoords(g.cshape || 'rect', W, L, cVis, Math.min(Math.round(num(g.barN)), 16));
    const zBot = isPed ? -Math.max(0.04, tf - Math.min(num(g.cf), tf * 0.4)) : cVis, zTop = Math.max(0.15, Hvis - cVis);
    const legPed = isPed ? Math.min(fb * 0.36, Math.max(W * 0.5, fb / 3)) : 0, hookZ = Math.min(tf * 0.45, hVis * 0.35);
    for (const [bx, by] of bCoords) {
      if (isPed) {
        const len = Math.hypot(bx, by) || 1, ux = bx / len, uy = by / len, ex = bx + ux * legPed, ey = by + uy * legPed;
        addPoly([[ex, ey, zBot + hookZ], [ex, ey, zBot], [bx, by, zBot], [bx, by, Hvis - 0.02]], 'main');
      } else {
        const len = Math.hypot(bx, by) || 1, ux = -bx / len, uy = -by / len, hk = Math.min(hVis * 0.55, minSideHook(W, L, cVis));
        addPoly([[bx + ux * hk, by + uy * hk, zBot], [bx, by, zBot], [bx, by, zTop], [bx + ux * hk, by + uy * hk, zTop]], 'main');
      }
    }
    function minSideHook(w, l, cv) { return Math.max(0.03, Math.min(w, l) * 0.32 - cv * 0.2) }
    const nTiesVis = Math.max(4, Math.min(r.tieCnt || 6, 12)), tZ0 = isPed ? zBot + 0.08 : cVis + 0.04, tZ1 = zTop - 0.04;
    if (num(g.tieSp) > 0) {
      for (let i = 0; i < nTiesVis; i++) {
        const zt = nTiesVis === 1 ? (tZ0 + tZ1) / 2 : tZ0 + (tZ1 - tZ0) * i / (nTiesVis - 1);
        if (isCirc) {
          const rT = Math.max(0.03, hw - cVis), ring = [];
          for (let k = 0; k <= 24; k++) { const a = 2 * Math.PI * k / 24; ring.push([rT * Math.cos(a), rT * Math.sin(a), zt]) }
          addPoly(ring, 'tie');
        } else {
          const tx = Math.max(0.03, hw - cVis), ty = Math.max(0.03, hl - cVis);
          addPoly([[-tx, -ty, zt], [tx, -ty, zt], [tx, ty, zt], [-tx, ty, zt], [-tx, -ty, zt]], 'tie');
        }
      }
    }
    segs.sort((a, b) => a.d - b.d);
    const mainHL = ['bar', 'barN', 'hook', 'C', 'cf', 'fb'].includes(CFK), tieHL = ['tieBar', 'tieSp', 'tieH'].includes(CFK);
    for (const s of segs) {
      const col = s.kind === 'main' ? (mainHL ? '#f59e0b' : '#0ea5e9') : (tieHL ? '#f59e0b' : '#10b981');
      const w = s.kind === 'main' ? (mainHL ? 3.1 : 2.3) : (tieHL ? 2.8 : 1.8);
      barsSvg += `<line x1="${s.a.x}" y1="${s.a.y}" x2="${s.b.x}" y2="${s.b.y}" stroke="var(--surface-2)" stroke-width="${w + 1.8}" stroke-linecap="round"/><line x1="${s.a.x}" y1="${s.a.y}" x2="${s.b.x}" y2="${s.b.y}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
    }
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    let vLeft = colRing[0], pLeft = P(vLeft[0], vLeft[1], 0);
    for (const v of colRing) { const p = P(v[0], v[1], 0); if (p.x < pLeft.x) { pLeft = p; vLeft = v } }
    const hBot = pLeft, hTop = P(vLeft[0], vLeft[1], Hvis), hLineX = clamp(Math.min(hBot.x, hTop.x) - 10, 12, VW - 90);
    const spec = `${Math.round(num(g.barN))}-${g.bar} · ป-${g.tieBar}@${num(g.tieSp).toFixed(2)}`;
    let maxY = oy; for (const v of colRing) { maxY = Math.max(maxY, P(v[0], v[1], isPed ? -tf : 0).y) }
    const dims = `<text x="12" y="18" font-weight="700" fill="#0ea5e9">${esc(g.name || 'C1')} · ${esc(spec)}</text>`
      + `<line x1="${hLineX.toFixed(1)}" y1="${hTop.y.toFixed(1)}" x2="${hLineX.toFixed(1)}" y2="${hBot.y.toFixed(1)}" stroke="var(--muted)" stroke-width="1"/>`
      + `<text x="${clamp(hLineX - 5, 76, VW - 76).toFixed(1)}" y="${clamp((hBot.y + hTop.y) / 2 + 4, 36, VH - 10).toFixed(1)}" text-anchor="end" class="${CFK === 'H' ? 'on' : ''}">สูง ${H.toFixed(2)} ม.</text>`
      + `<text x="${clamp(ox, 72, VW - 72).toFixed(1)}" y="${clamp(maxY + 16, 36, VH - 8).toFixed(1)}" text-anchor="middle" class="${CFK === 'W' || CFK === 'L' ? 'on' : ''}">${isCirc ? `Ø ${W.toFixed(2)} ม.` : `${W.toFixed(2)} × ${L.toFixed(2)} ม.`}</text>`;
    return `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="ภาพ 3 มิติ ไอโซเมทริกเสา">${back}${barsSvg}${front}${dims}</svg>`;
  }
  function colSecSvg(g, r) {
    const isCirc = r.isCirc, W = Math.max(num(g.W), 0.15), L = isCirc ? W : Math.max(num(g.L), 0.15), C = num(g.C);
    const has = (...ks) => ks.some(k => k === 'bar' ? r.mainLen > 0 : k === 'tieBar' ? (r.tieLen > 0) : num(g[k]) > 0);
    const cls = (...ks) => (has(...ks) ? ' done' : '') + (Boolean(CFK) && ks.includes(CFK) ? ' on' : '');
    const OX = 148, OY = 104, sc = Math.min(148 / W, 132 / L), pw = W * sc, pl = L * sc, x0 = OX - pw / 2, y0 = OY - pl / 2;
    const cPx = Math.min(Math.max(C * sc, 6), Math.min(pw, pl) * 0.24);
    let shapeSvg = '', dimsSvg = '';
    if (isCirc) {
      const R = pw / 2, Ri = Math.max(8, R - cPx);
      shapeSvg = `<circle class="sp${cls('W')}" cx="${OX}" cy="${OY}" r="${R}"/><circle class="dl${cls('tieBar', 'tieSp', 'tieH', 'C')}" cx="${OX}" cy="${OY}" r="${Ri}"/>`;
      dimsSvg = `<path class="dl${cls('W')}" d="M${OX - R} 22H${OX + R}M${OX - R} 17v10M${OX + R} 17v10"/><text class="${cls('W')}" x="${OX}" y="14" text-anchor="middle">Ø ${W.toFixed(2)} ม.</text>`;
    } else {
      shapeSvg = `<rect class="sp${cls('W', 'L')}" x="${x0}" y="${y0}" width="${pw}" height="${pl}"/><rect class="dl${cls('tieBar', 'tieSp', 'tieH', 'C')}" x="${x0 + cPx}" y="${y0 + cPx}" width="${Math.max(10, pw - 2 * cPx)}" height="${Math.max(10, pl - 2 * cPx)}" rx="3"/><path class="dl${cls('tieH')}" d="M${x0 + pw - cPx - 8} ${y0 + cPx + 2}l8 8M${x0 + pw - cPx - 2} ${y0 + cPx + 8}l-8-8"/>`;
      dimsSvg = `<path class="dl${cls('W')}" d="M${x0} 22H${x0 + pw}M${x0} 17v10M${x0 + pw} 17v10"/><text class="${cls('W')}" x="${OX}" y="14" text-anchor="middle">กว้าง ${W.toFixed(2)} ม.</text><path class="dl${cls('L')}" d="M${x0 - 16} ${y0}V${y0 + pl}M${x0 - 22} ${y0}H${x0 - 10}M${x0 - 22} ${y0 + pl}H${x0 - 10}"/><text class="${cls('L')}" x="${x0 - 26}" y="${OY + 4}" text-anchor="end">${L.toFixed(2)} ม.</text>`;
    }
    const bars = colBarCoords(g.cshape || 'rect', W, L, C, Math.min(Math.round(num(g.barN)), 20));
    for (const [bx, by] of bars) shapeSvg += `<circle class="tb" cx="${(OX + bx * sc).toFixed(1)}" cy="${(OY - by * sc).toFixed(1)}" r="4.2"/>`;
    const info = `<text class="${cls('bar', 'barN')}" x="256" y="46">เหล็กแกนเสา:</text><text class="${cls('bar', 'barN')}" x="256" y="63">${Math.round(num(g.barN))}-${g.bar} · ${f(r.mainLen)} ม.</text><text class="${cls('tieBar', 'tieSp', 'tieH')}" x="256" y="90">เหล็กปลอก (${r.tieCnt} ปลอก/ต้น):</text><text class="${cls('tieBar', 'tieSp', 'tieH')}" x="256" y="107">${g.tieBar}@${num(g.tieSp).toFixed(2)} · ตัด ${f(r.tieCut)} ม.</text><text class="${cls('W', 'L', 'H', 'fl')}" x="256" y="136">ไม้แบบ &amp; ไม้คร่าว:</text><text class="${cls('W', 'L', 'H')}" x="256" y="153">ไม้แบบ ${f(r.formArea)} ตร.ม.</text><text class="${cls('W', 'L', 'H', 'fl')}" x="256" y="170">ไม้คร่าว (${r.pct}%) ${f(r.batten)} ลบ.ฟ.</text><text class="${cls('n')}" x="${OX}" y="198" text-anchor="middle">${esc(g.name || 'C1')} · ทั้งหมด ${r.n} ต้น</text>`;
    return `<svg viewBox="0 0 445 216" role="img" aria-label="แบบขยายหน้าตัดเสา">${shapeSvg}${dimsSvg}${info}</svg>`;
  }
  function cFigUpdate() {
    const g = CD.find(x => x.id == CFID) || CD[0]; if (!g) return;
    const r = colCompute(g), d2 = v => { const n = num(v); return n > 0 ? n.toFixed(2) : '' };
    const isoSvg = colIsoSvg(g, r), secSvg = colSecSvg(g, r), concLbl = CISO.conc ? 'ซ่อนเนื้อคอนกรีต' : 'แสดงเนื้อคอนกรีต';
    document.querySelectorAll('#col-preview [data-ciso-stage], #preview-dialog[data-mode="col"] [data-ciso-stage]').forEach(st => { st.innerHTML = isoSvg });
    document.querySelectorAll('#col-preview [data-csec-stage], #preview-dialog[data-mode="col"] [data-csec-stage]').forEach(st => { st.innerHTML = secSvg });
    document.querySelectorAll('#col-preview [data-ciso="conc"], #preview-dialog[data-mode="col"] [data-ciso="conc"]').forEach(b => { b.textContent = concLbl });
    const dims = {
      elev: {
        title: `${g.name || 'C1'}${r.n > 0 ? ` (${r.n} ต้น)` : ''}`,
        H: d2(g.H) ? `${d2(g.H)} ม.` : 'สูง H',
        tf: d2(g.tf) ? `tf ${d2(g.tf)}` : 'tf',
        fb: d2(g.fb) ? `กว้างฐาน B = ${d2(g.fb)} ม.` : 'กว้างฐาน B',
        wl: `หน้าตัด ${colSizeLabel(g)}`,
        mainSpec: `เหล็กแกน ${Math.round(num(g.barN))}-${g.bar}`,
        tieSpec: `ปลอก ${g.tieBar} @ ${d2(g.tieSp) || '?'} ม.`,
        ch: `C=${num(g.C).toFixed(3).replace(/0$/, '')} · H=${d2(g.hook) || '?'}`,
        hookLbl: `งอฐาน ${f(num(g.fb) / 3)} + H=${d2(g.hook) || '?'} ม.`,
        cut: r.mainCut > 0 ? `ตัดยาว/ท่อน: ${f(r.mainCut)} ม. (${Math.round(num(g.barN)) * r.n} ท่อน)` : ''
      }
    };
    document.querySelectorAll('#col-preview [data-cdim], #preview-dialog[data-mode="col"] [data-cdim]').forEach(el => {
      const figBox = el.closest('[data-fig]'); if (!figBox) return;
      const t = figBox.dataset.fig, k = el.dataset.cdim;
      if (dims[t] && k in dims[t]) el.textContent = dims[t][k];
    });
    document.querySelectorAll('#col-preview [data-ch], #preview-dialog[data-mode="col"] [data-ch]').forEach(el => {
      const ks = el.dataset.ch.split(',');
      el.classList.toggle('done', ks.some(k => k === 'bar' ? r.mainLen > 0 : k === 'tieBar' ? r.tieLen > 0 : num(g[k]) > 0));
      el.classList.toggle('on', Boolean(CFK) && ks.includes(CFK));
    });
    $("col-fig-name").textContent = g.name || '';
  }
  function colShow() {
    const g = CD.find(x => x.id == CFID) || CD[0]; if (!g) return;
    const r = colCompute(g), w = colWarnings(g);
    const icAlert = CEP.icons?.svg ? CEP.icons.svg('alert', 15) : '';
    const icInfo = CEP.icons?.svg ? CEP.icons.svg('info', 15) : '';
    $("cwarn").innerHTML = w.errors.map(t => `<p class="warn-line">${icAlert}<span>${esc(t)}</span></p>`).join('') + w.notes.map(t => `<p class="warn-info warn-line">${icInfo}<span>${esc(t)}</span></p>`).join('');
    let h = `<table><tbody>${r.items.map(it => `<tr><td>${esc(it.item)}${it.hint ? ` <span class="sub" style="font-size:.82rem">(${esc(it.hint)})</span>` : ''}</td><td class="n">${f(it.qty)} ${esc(it.unit)}</td></tr>`).join('')}</tbody></table>`;
    if (CD.length > 1) {
      const T = {}; let totalN = 0;
      for (const cg of CD) {
        totalN += Math.max(0, Math.round(num(cg.n)));
        colCompute(cg).items.forEach(it => { (T[it.item] = T[it.item] || { q: 0, u: it.unit }).q += it.qty });
      }
      h += `<h2 style="font-size:1rem;margin:14px 0 4px">รวมทุกเสา (${CD.length} ชนิด · รวม ${totalN} ต้น)</h2><table><tbody>${Object.keys(T).map(k => `<tr><td>${esc(k)}</td><td class="n">${f(T[k].q)} ${esc(T[k].u)}</td></tr>`).join('')}</tbody></table>`;
    }
    $("cres").innerHTML = h;
    $("cref").textContent = COL_EX[g.example]?.ref || '';
    S.columns = CD; persist(); cFigUpdate();
  }
  const cIn = (k, label, v, ph = '0.00', isInt = false) => `<div><label>${label}</label><input data-ck="${k}"${isInt ? ' data-int="1"' : ''} type="number" min="0" step="${isInt ? '1' : 'any'}" value="${esc(v)}" placeholder="${ph}" aria-label="${esc(label)}"></div>`;
  const cSel = (k, label, v, opts) => `<div><label>${label}</label><select data-ck="${k}">${opts.map(([a, b]) => `<option value="${a}"${String(a) === String(v) ? ' selected' : ''}>${b}</option>`).join('')}</select></div>`;
  function drawCol() {
    const g = CD.find(x => x.id == CFID) || CD[0]; CFID = g.id;
    const isPed = g.ctype === 'pedestal', isCirc = g.cshape === 'circle', pct = FLOOR_PCT[Number(g.fl) || 1] || 80;
    const tabs = `<div class="tools" style="margin:10px 0 0">${CD.map(x => `<button type="button" data-coltab="${x.id}"${x.id === g.id ? ' class="primary"' : ''}>${esc(x.name || 'เสา')}</button>`).join('')}<button type="button" id="cAddTab">+ เพิ่มชนิดเสา</button></div>`;
    const delBtn = CD.length > 1 ? ` <button class="del" data-coldel="${g.id}" type="button">ลบ</button>` : '';
    const dimFields = isCirc
      ? cIn('W', 'เส้นผ่านศูนย์กลางเสา Ø (ม.)', g.W) + cIn('H', 'ความสูงเสา A (ม.)', g.H)
      : cIn('W', 'กว้างเสา b (ม.)', g.W) + cIn('L', 'ยาว/ลึกเสา d (ม.)', g.L) + cIn('H', isPed ? 'สูงเสาตอม่อจากฐานถึงดินเดิม (ม.)' : 'ความสูงเสา A (ม.)', g.H);
    const pedFields = isPed ? cIn('tf', 'ความหนาฐานราก (ม.)', g.tf, '0.20') + cIn('fb', 'ความยาวฐานรากด้านยาวสุด B (ม.)', g.fb, '1.50') + cIn('cf', 'ระยะหุ้มก้นฐานราก Cf (ม.)', g.cf, '0.075') : '';
    $("cbody").innerHTML = `${tabs}<div class="gh">1) ประเภท หน้าตัด และขนาดเสา ${esc(g.name)}${delBtn}</div><p class="gh-hint"><b>${isPed ? 'เสาตอม่อ:' : 'เสาแต่ละชั้น:'}</b> ${isPed ? 'วัดความสูงจากหลังฐานรากถึงระดับดินเดิม และเหล็กแกนงอเข้าฐาน B/3 + H (ยาวต่อท่อน = A + B/3 + H โดย A = สูงรวมฐาน − Cf)' : 'วัดความสูงระหว่างพื้น/คานแต่ละชั้น (ความยาวเหล็กแกนต่อท่อน = A − 2C + 2H)'}</p><div class="grid"><div><label>ชื่อ/รหัสเสา</label><input data-ck="name" value="${esc(g.name)}" placeholder="เช่น C1"></div>${cSel('ctype', 'ประเภทเสา', g.ctype, [['pedestal', 'เสาตอม่อ'], ['floor', 'เสาแต่ละชั้น']])}${cSel('cshape', 'หน้าตัดเสา', g.cshape, [['rect', 'สี่เหลี่ยม (จัตุรัส / ผืนผ้า)'], ['circle', 'เสากลม (วงกลม Ø)']])}${cSel('fl', 'จำนวนชั้นอาคาร', g.fl, [['1', '1 ชั้น (ไม้แบบ 80%)'], ['2', '2 ชั้น (ไม้แบบ 70%)'], ['3', '3 ชั้น (ไม้แบบ 60%)'], ['4', '4 ชั้นขึ้นไป (ไม้แบบ 50%)']])}<div><label>ร้อยละใช้ไม้แบบ (%)<span class="std-pill">มาตรฐาน</span></label><input type="number" value="${pct}" readonly title="เกณฑ์กรมบัญชีกลางตามจำนวนชั้นอาคาร"></div>${dimFields}${cIn('n', 'จำนวนเสา (ต้น)', g.n, '1', true)}${pedFields}</div><div class="gh">2) เหล็กเสริมคอนกรีตเสา (เหล็กแกน + เหล็กปลอก)</div><p class="gh-hint"><b>เหล็กปลอก:</b> ความยาวต่อปลอก = เส้นรอบรูป − 8C + 2H · จำนวนปลอก = (ความสูง ÷ ระยะเรียง) + 1 (ปัดขึ้น)</p><div class="grid">${cSel('bar', 'ขนาดเหล็กแกนเสา (DB / RB)', g.bar, FOOT_BARS.map(b => [b, b]))}${cIn('barN', 'จำนวนเหล็กแกนต่อต้น (เส้น)', g.barN, '4', true)}${cIn('C', 'C ระยะหุ้มเหล็กเสา (ม.)', g.C, '0.035')}${cIn('hook', 'H ระยะงอปลายเหล็กแกน (ม.)', g.hook, '0.19')}${cSel('tieBar', 'ขนาดเหล็กปลอกเสา', g.tieBar, TIE_BARS.map(b => [b, b]))}${cIn('tieSp', 'ระยะเรียงปลอก @ (ม.)', g.tieSp, '0.20')}${cIn('tieH', 'H ระยะงอปลายปลอก (ม.)', g.tieH, '0.07')}</div>`;
    $("cnote").textContent = 'เกณฑ์กรมบัญชีกลาง: ไม้แบบ 1–4 ชั้น = 80/70/60/50% · ไม้คร่าว 30% · ตะปู 0.25 กก./ตร.ม. · ระยะหุ้มเสา C = 3.50 ซม. (0.035 ม.) · งอปลอก RB6=0.07, RB9=0.08 ม. · ลวดผูกเหล็ก × 0.03';
    $("cfigbox").innerHTML = COL_ISO_CARD + (isPed ? COL_ELEV_PED : COL_ELEV_FLOOR) + COL_SEC_CARD;
    colShow();
  }
  function syncCols(list) {
    for (const g of list) { const w = colWarnings(g); if (w.errors.length) { say(`เสา ${g.name || 'นี้'}: ${w.errors[0]}`); return } }
    const scope = new Set(list.map(g => g.id)), reps = new Map();
    const prev = new Map(S.rows.filter(r => r.source && r.source.colKey).map(r => [r.source.colKey, r]));
    for (const g of list) {
      const r = colCompute(g), sz = colSizeLabel(g);
      const ctx = `เสา ${r.nm} (${g.ctype === 'pedestal' ? 'เสาตอม่อ' : 'เสาแต่ละชั้น'}) · ${sz} สูง ${f(num(g.H))} ม. · ${r.n} ต้น`;
      for (const it of r.items) {
        const q = r2s(it.qty); if (q <= 0) continue;
        const colKey = `${g.id}:${it.key}`, old = prev.get(colKey);
        const defaultName = `${it.item} ${r.nm} (${sz})`;
        const name = old && old.name !== old.source.defaultName ? old.name : defaultName;
        reps.set(colKey, { id: old?.id ?? nextUid(), cat: 'งานเสา', name, unit: it.unit, qty: q, mat: old?.mat ?? it.mat, lab: old?.lab ?? it.lab, source: { colId: g.id, colKey, defaultName, context: ctx, steps: it.steps } });
      }
    }
    if (!reps.size) { say('กรอกขนาดและจำนวนเสาก่อนส่งลงตาราง'); return }
    const rows = []; let upd = 0;
    for (const row of S.rows) {
      if (!scope.has(row.source?.colId)) { rows.push(row); continue }
      const ck = row.source.colKey;
      if (reps.has(ck)) { rows.push(reps.get(ck)); reps.delete(ck); upd++ }
    }
    const added = reps.size; S.rows = [...rows, ...reps.values()];
    render(); say(`ส่งงานเสาแล้ว · เพิ่ม ${added} รายการ · อัปเดต ${upd} รายการ`);
  }

  function init() {
    {
      let cIsoDrag = null;
      const cIsoAct = b => {
        const a = b.dataset.ciso; if (!a) return;
        if (a === 'reset') { CISO.yaw = 36; CISO.pitch = 22 }
        else if (a === 'rot') CISO.yaw = (CISO.yaw + 45) % 360;
        else if (a === 'top') { CISO.yaw = 32; CISO.pitch = 68 }
        else if (a === 'side') { CISO.yaw = 0; CISO.pitch = 10 }
        else if (a === 'conc') CISO.conc = !CISO.conc;
        cFigUpdate();
      };
      for (const box of [$("col-preview"), $("preview-dialog")]) {
        box.addEventListener('click', e => { if (box === $("preview-dialog") && box.dataset.mode !== 'col') return; const b = e.target.closest('[data-ciso]'); if (b) cIsoAct(b) });
        box.addEventListener('pointerdown', e => {
          if (box === $("preview-dialog") && box.dataset.mode !== 'col') return;
          const st = e.target.closest('[data-ciso-stage]'); if (!st) return;
          cIsoDrag = { st, id: e.pointerId, x: e.clientX, y: e.clientY, yaw: CISO.yaw, pitch: CISO.pitch };
          st.classList.add('dragging'); st.setPointerCapture?.(e.pointerId);
        });
        box.addEventListener('pointermove', e => {
          if (!cIsoDrag || e.pointerId !== cIsoDrag.id) return;
          CISO.yaw = cIsoDrag.yaw - (e.clientX - cIsoDrag.x) * 0.55;
          CISO.pitch = Math.max(5, Math.min(82, cIsoDrag.pitch + (e.clientY - cIsoDrag.y) * 0.45));
          cFigUpdate();
        });
        const endDrag = e => { if (cIsoDrag && e.pointerId === cIsoDrag.id) { cIsoDrag.st.classList.remove('dragging'); cIsoDrag = null } };
        box.addEventListener('pointerup', endDrag);
        box.addEventListener('pointercancel', endDrag);
      }
    }
    $("colCard").addEventListener('input', e => {
      const el = e.target, k = el.dataset.ck; if (!k || el.tagName === 'SELECT') return;
      const g = CD.find(x => x.id == CFID); if (!g) return;
      g[k] = el.value;
      if (k === 'name') { const tb = document.querySelector(`[data-coltab="${g.id}"]`); if (tb) tb.textContent = el.value || 'เสา' }
      colShow();
    });
    $("colCard").addEventListener('change', e => {
      const el = e.target, k = el.dataset.ck; if (el.tagName !== 'SELECT' || !k) return;
      const g = CD.find(x => x.id == CFID); if (!g) return;
      g[k] = el.value;
      if (k === 'bar' && FOOT_HOOK[g.bar]) g.hook = FOOT_HOOK[g.bar];
      if (k === 'tieBar' && COL_TIE_HOOK[g.tieBar]) g.tieH = COL_TIE_HOOK[g.tieBar];
      if (k === 'cshape' && g.cshape === 'circle' && num(g.barN) < 6) g.barN = 6;
      drawCol();
    });
    $("colCard").addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'cAddTab') { const ng = newCol({ name: uniqSoilName(CD, 'C' + (CD.length + 1)) }); CD.push(ng); CFID = ng.id; drawCol() }
      else if (b.dataset.coltab) { CFID = b.dataset.coltab; drawCol() }
      else if (b.dataset.coldel) { CD = CD.filter(x => x.id != b.dataset.coldel); CFID = CD[0].id; drawCol() }
    });
    $("cex").addEventListener('change', e => {
      const v = e.target.value; e.target.value = ''; if (!v || !COL_EX[v]) return;
      const ex = COL_EX[v], ng = newCol({ ...ex, name: uniqSoilName(CD, ex.name), example: v });
      CD.push(ng); CFID = ng.id; drawCol(); say(`เพิ่มแถบ ${ng.name} แล้ว`);
    });
    $("cResetTab").onclick = () => {
      const idx = CD.findIndex(x => x.id == CFID); if (idx < 0) return;
      const curCol = CD[idx];
      if (!confirm(`รีเซ็ตขนาดและข้อมูลของเสา ${curCol.name || 'นี้'} กลับเป็นค่าเริ่มต้น?`)) return;
      const exKey = curCol.example && COL_EX[curCol.example] ? curCol.example : (curCol.cshape === 'circle' ? 'e53' : curCol.ctype === 'floor' ? 'e52' : 'e51');
      CD[idx] = newCol({ ...COL_EX[exKey], id: curCol.id, name: curCol.name, example: exKey });
      CISO = { yaw: 36, pitch: 22, conc: true };
      drawCol(); say(`รีเซ็ตเสา ${curCol.name || 'นี้'} กลับเป็นค่าเริ่มต้นแล้ว`);
    };
    $("cReset").onclick = () => {
      if (!confirm('รีเซ็ตงานเสาทั้งหมดกลับเป็นค่าเริ่มต้น (เสาตอม่อ C1)? รายการในตาราง BOQ ด้านล่างจะไม่ถูกลบ')) return;
      CD = [newCol({ example: 'e51' })]; CFID = CD[0].id; CISO = { yaw: 36, pitch: 22, conc: true };
      drawCol(); say('รีเซ็ตงานเสาทั้งหมดกลับเป็นค่าเริ่มต้นแล้ว');
    };
    $("colCard").addEventListener('focusin', e => { const k = e.target.dataset && e.target.dataset.ck; if (!k) return; CFK = k; cFigUpdate() });
    $("colCard").addEventListener('focusout', () => { CFK = ''; cFigUpdate() });
    $("cAdd").onclick = () => { const g = CD.find(x => x.id == CFID); if (g) syncCols([g]) };
    $("cAll").onclick = () => syncCols(CD);
    drawCol();
  }

  CEP.boq.column = {
    init,
    colCompute,
    colWarnings,
    colBarCoords,
    colIsoSvg,
    colSecSvg,
    drawCol,
    colShow,
    syncCols
  };
})(window.CEP);
