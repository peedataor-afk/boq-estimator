(function (CEP) {
  const { $, f, esc, num, r2, r2s, cleanLegacyName, uniqSoilName, say, LEG } = CEP.core;
  const { S, nextUid, persist } = CEP.storage;
  const { triPts, triInset, polyPerim, signedArea2D, clipLinePoly, triBarSegments } = CEP.drawings.geometry;
  const { FLOOR_PCT, FOOT_HOOK, TIE_HOOK, FOOT_BARS, TIE_BARS, wt } = CEP.boq.constants;
  const { render } = CEP.boq.core;

  const FOOT_SHAPES = [
    ['rect', 'สี่เหลี่ยม (แผ่ / เข็ม 1,2,4+ ต้น)'],
    ['tri', 'สามเหลี่ยมตัดมุม (ฐานรากเข็ม 3 ต้น)'],
    ['trap', 'ทรงปิรามิดตัดปลาย / หัวลาด (ฐานรากแผ่)'],
    ['comb', 'ฐานรากแผ่ร่วม 2 เสา (ชิดเขต / สองเสา)'],
    ['strip', 'ฐานรากตีนเป็ด / รั้ว (แผ่ต่อเนื่อง)'],
    ['circle', 'ฐานรากวงกลม (ฐานถังน้ำ / เสากลม)']
  ];
  const FOOT_EX = {
    e41: { fshape: 'rect', name: 'F1 (ฐานแผ่ 1.50)', ftype: 'shallow', fl: 1, W: 1.5, L: 1.5, t: 0.2, n: 15, sand: 0.05, lean: 0.05, pileN: 0, pileDesc: '', shape: 'flat', bar: 'DB12', mode: 'spacing', sp: 0.2, nx: 9, ny: 9, C: 0.075, H: 0.19, tieBar: 'RB6', tieN: 0, tieH: 0.06, ref: 'ฐานรากแผ่ F1 (อาคาร 1 ชั้น, 15 ฐาน): ทราย (+25%) 2.11 ลบ.ม., คอนกรีตหยาบ 1.69 ลบ.ม., คอนกรีตโครงสร้าง 6.75 ลบ.ม., ไม้แบบ 18.00 ตร.ม., ไม้คร่าว (80%) 4.32 ลบ.ฟ., ตะปู 4.50 กก., DB12 ยาว 467.10 ม. (414.78 กก.), ลวดผูกเหล็ก 12.44 กก.' },
    e42: { fshape: 'rect', name: 'F2 (ฐานแผ่ 1.60×2.00)', ftype: 'shallow', fl: 2, W: 1.6, L: 2.0, t: 0.3, n: 7, sand: 0.1, lean: 0.1, pileN: 0, pileDesc: '', shape: 'flat', bar: 'DB16', mode: 'spacing', sp: 0.25, nx: 9, ny: 8, C: 0.075, H: 0.25, tieBar: 'RB6', tieN: 0, tieH: 0.06, ref: 'ฐานรากแผ่ F2 (อาคาร 2 ชั้น, 7 ฐาน): ทราย (+25%) 2.80 ลบ.ม., คอนกรีตหยาบ 2.24 ลบ.ม., คอนกรีตโครงสร้าง 6.72 ลบ.ม., ไม้แบบ 15.12 ตร.ม., ไม้คร่าว (70%) 3.18 ลบ.ฟ., ตะปู 3.78 กก., DB16 ยาว 254.45 ม. (401.52 กก.), ลวดผูกเหล็ก 12.05 กก.' },
    e43: { fshape: 'rect', name: 'F1 (เข็มเดี่ยว 0.80)', ftype: 'pile', fl: 2, W: 0.8, L: 0.8, t: 0.6, n: 9, sand: 0.1, lean: 0.1, pileN: 1, pileDesc: 'เสาเข็มไอ 0.26×0.26 ม. รับน้ำหนักปลอดภัย 35 ตัน/ต้น', shape: 'bent', bar: 'DB25', mode: 'count', sp: 0.15, nx: 6, ny: 6, C: 0.075, H: 0.42, tieBar: 'RB9', tieN: 1, tieH: 0.08, ref: 'ฐานรากเสาเข็ม F1 (อาคาร 2 ชั้น, 9 ฐาน): เสาเข็ม 9 ต้น, ทราย (+25%) 0.72 ลบ.ม., คอนกรีตหยาบ 0.58 ลบ.ม., คอนกรีตโครงสร้าง 3.46 ลบ.ม., ไม้แบบ 17.28 ตร.ม., ไม้คร่าว (70%) 3.63 ลบ.ฟ., ตะปู 4.32 กก., DB25 ยาว 258.12 ม. (994.54 กก.), รัดรอบ RB9 ยาว 24.84 ม. (12.40 กก.), ลวดผูกเหล็ก 30.21 กก.' },
    t_tri: { fshape: 'tri', name: 'F3 เข็ม 3 ต้น', ftype: 'pile', fl: 2, W: 1.80, L: 1.80, ch: 0.45, t: 0.60, n: 6, sand: 0.10, lean: 0.10, pileN: 3, pileDesc: 'เข็มไอ 0.22×0.22 ม. (สามเหลี่ยมตัดมุม)', shape: 'bent', bar: 'DB16', mode: 'count', sp: 0.15, nx: 4, ny: 4, C: 0.075, H: 0.25, tieBar: 'RB9', tieN: 1, tieH: 0.08, ref: 'ฐานรากเสาเข็ม 3 ต้น (F3 นิยมในบ้านพักอาศัย 2–3 ชั้น): ใช้เหล็กตะแกรง 3 ทิศทางขนานขอบฐาน งอขึ้นปากตะกร้อ + เหล็กรัดรอบทรงหกเหลี่ยม' },
    t_trap: { fshape: 'trap', name: 'F หัวลาด', ftype: 'shallow', fl: 1, W: 1.80, L: 1.80, t: 0.45, t1: 0.20, tw: 0.45, tl: 0.45, n: 8, sand: 0.05, lean: 0.05, pileN: 0, pileDesc: '', shape: 'flat', bar: 'DB16', mode: 'spacing', sp: 0.20, nx: 9, ny: 9, C: 0.075, H: 0.25, tieBar: 'RB6', tieN: 0, tieH: 0.06, ref: 'ฐานรากแผ่หัวลาด (ประหยัดคอนกรีตบนฐานรากขนาดใหญ่): คิดคอนกรีตเป็นส่วนขอบตั้ง (หนา t₁) + ส่วนลาดทรงปิรามิดตัดปลาย และคิดไม้แบบเฉพาะขอบตั้งด้านล่าง' },
    t_comb: { fshape: 'comb', name: 'CF1 ร่วม 2 เสา', ftype: 'shallow', fl: 2, W: 1.40, L: 3.20, colSp: 1.80, layers: 2, t: 0.40, n: 2, sand: 0.10, lean: 0.10, pileN: 0, pileDesc: '', shape: 'flat', bar: 'DB16', mode: 'spacing', sp: 0.20, nx: 16, ny: 7, C: 0.075, H: 0.25, tieBar: 'RB6', tieN: 0, tieH: 0.06, ref: 'ฐานรากแผ่ร่วม 2 เสา (ชิดเขตที่ดิน / เสาใกล้กัน): เสริมเหล็กตะแกรง 2 ชั้น (ล่างและบน) เพื่อรับโมเมนต์ดัดระหว่างเสา' },
    t_strip: { fshape: 'strip', name: 'SF1 ตีนเป็ด', ftype: 'shallow', fl: 1, W: 0.80, L: 10.00, longN: 4, t: 0.25, n: 1, sand: 0.05, lean: 0.05, pileN: 0, pileDesc: '', shape: 'flat', bar: 'DB12', mode: 'spacing', sp: 0.20, nx: 51, ny: 4, C: 0.05, H: 0.19, tieBar: 'RB6', tieN: 0, tieH: 0.06, ref: 'ฐานรากตีนเป็ด / กำแพงกันดิน / รั้วยาว 10 ม.: ไม้แบบคิดเฉพาะ 2 ด้านยาว เหล็กขวางรับโมเมนต์ + เหล็กวิ่งตามยาวต่อเนื่อง' },
    t_circ: { fshape: 'circle', name: 'CF วงกลม', ftype: 'shallow', fl: 1, W: 1.60, L: 1.60, t: 0.35, n: 4, sand: 0.05, lean: 0.05, pileN: 0, pileDesc: '', shape: 'flat', bar: 'DB12', mode: 'spacing', sp: 0.20, nx: 9, ny: 9, C: 0.075, H: 0.19, tieBar: 'RB6', tieN: 0, tieH: 0.06, ref: 'ฐานรากวงกลม (ฐานถังน้ำ / เสากลม): คอนกรีต πr²×t, ไม้แบบ πD×t, คำนวณความยาวคอร์ดเหล็กตะแกรงจริงทุกเส้นตามแนวเส้นรอบวง' }
  };
  const newFoot = (o = {}) => ({ id: nextUid(), fshape: 'rect', name: 'F1', ftype: 'shallow', fl: 1, W: 1.5, L: 1.5, ch: 0.45, t: 0.2, t1: 0.2, tw: 0.45, tl: 0.45, colSp: 1.8, layers: 1, longN: 4, n: 15, sand: 0.05, lean: 0.05, pileN: 0, pileDesc: '', shape: 'flat', bar: 'DB12', mode: 'spacing', sp: 0.2, nx: 9, ny: 9, C: 0.075, H: 0.19, tieBar: 'RB6', tieN: 0, tieH: 0.06, example: '', ...o });
  let FD = Array.isArray(S.footings) && S.footings.length ? S.footings : [newFoot({ example: 'e41' })];
  FD.forEach((ft, i) => { if (!ft.id) ft.id = nextUid(); ft.name = cleanLegacyName(ft.name) || `F${i + 1}`; if (!ft.fshape) ft.fshape = 'rect'; if (ft.ch === undefined) ft.ch = 0.45; if (ft.t1 === undefined) ft.t1 = 0.2; if (ft.tw === undefined) ft.tw = 0.45; if (ft.tl === undefined) ft.tl = 0.45; if (ft.colSp === undefined) ft.colSp = 1.8; if (ft.layers === undefined) ft.layers = 1; if (ft.longN === undefined) ft.longN = 4 });
  let FFID = FD[0].id, FFK = '', FISO = { yaw: 38, pitch: 28, conc: true };
  function footWarnings(g) {
    const fs = g.fshape || 'rect', W = num(g.W), L = fs === 'circle' || fs === 'tri' ? W : num(g.L), t = num(g.t), C = num(g.C);
    const errors = [], notes = [];
    if (W <= 0 || (fs !== 'circle' && fs !== 'tri' && L <= 0) || t <= 0) errors.push('ขนาดฐานราก (กว้าง/ยาว/หนา) ต้องมากกว่า 0');
    if (fs === 'tri' && W > 0 && num(g.ch) >= W / 2) errors.push(`ระยะตัดมุมสามเหลี่ยม (${f(num(g.ch))} ม.) ต้องน้อยกว่าครึ่งหนึ่งของความยาวด้าน (${f(W / 2)} ม.)`);
    if (fs === 'tri' && W > 0 && W <= 2 * Math.sqrt(3) * C + 0.04) errors.push(`ฐานสามเหลี่ยมแคบเกินระยะหุ้มเหล็ก C (${f(C)} ม.)`);
    if (fs === 'trap') {
      const t1 = num(g.t1), tw = num(g.tw), tl = num(g.tl);
      if (t > 0 && t1 > t + 1e-9) errors.push(`ความหนาขอบตั้ง t₁ (${f(t1)} ม.) ต้องไม่มากกว่าความหนารวม t (${f(t)} ม.)`);
      if (W > 0 && tw > W + 1e-9) errors.push(`แท่นบนกว้าง tw (${f(tw)} ม.) ต้องไม่มากกว่าฐานล่าง W (${f(W)} ม.)`);
      if (L > 0 && tl > L + 1e-9) errors.push(`แท่นบนยาว tl (${f(tl)} ม.) ต้องไม่มากกว่าฐานล่าง L (${f(L)} ม.)`);
    }
    if (fs === 'comb' && Math.max(W, L) > 0 && num(g.colSp) >= Math.max(W, L)) errors.push(`ระยะห่าง 2 เสา (${f(num(g.colSp))} ม.) ต้องน้อยกว่าความยาวฐานราก (${f(Math.max(W, L))} ม.)`);
    const minPlan = fs === 'circle' || fs === 'tri' ? W : Math.min(W, L);
    if (minPlan > 0 && 2 * C >= minPlan) errors.push(`ระยะหุ้มเหล็ก 2C (${f(2 * C)} ม.) มากเกินขนาดหน้าตัดฐานราก (${f(minPlan)} ม.)`);
    const effT = fs === 'trap' && num(g.t1) > 0 ? Math.min(t, num(g.t1)) : t;
    if (effT > 0 && 2 * C >= effT) errors.push(`ระยะหุ้มเหล็ก 2C (${f(2 * C)} ม.) มากเกินความหนา${fs === 'trap' ? 'ขอบตั้ง t₁' : 'ฐานราก'} (${f(effT)} ม.)`);
    if (fs === 'strip' && L > 10) notes.push(`ฐานตีนเป็ดยาว ${f(L)} ม. (เกินความยาวเหล็กเส้นมาตรฐาน 10 ม. ต่อท่อน — ควรเผื่อระยะทาบเหล็กในรายการประกอบแบบ)`);
    return { errors, notes };
  }
  function footSizeLabel(g) {
    const fs = g.fshape || 'rect', W = num(g.W), L = num(g.L);
    if (fs === 'circle') return `Ø ${f(W)} ม.`;
    if (fs === 'tri') return `สามเหลี่ยมด้าน ${f(W)} ม.`;
    return `${f(W)}×${f(L)} ม.`;
  }
  function footCompute(g) {
    const fs = g.fshape || 'rect', W = num(g.W), L = fs === 'circle' || fs === 'tri' ? W : num(g.L), t = num(g.t), n = Math.max(0, Math.round(num(g.n))), sand = num(g.sand), lean = num(g.lean);
    const fl = Number(g.fl) || 1, pct = FLOOR_PCT[fl] || 80, C = num(g.C), H = num(g.H), nm = g.name || 'F1';
    const ch = fs === 'tri' ? Math.min(Math.max(num(g.ch), 0), W * 0.45) : 0;
    const t1 = fs === 'trap' ? Math.min(Math.max(num(g.t1), 0.05), Math.max(t, 0.05)) : t;
    const tw = fs === 'trap' ? Math.min(Math.max(num(g.tw), 0.15), Math.max(W, 0.15)) : W;
    const tl = fs === 'trap' ? Math.min(Math.max(num(g.tl), 0.15), Math.max(L, 0.15)) : L;
    const layers = fs === 'comb' && Number(g.layers) === 2 ? 2 : 1;
    const items = [];
    let area = 0, perim = 0, formPerim = 0, conc1 = 0, formH = t, areaFormula = '', concStep = '', formStep = '';
    if (fs === 'tri') {
      const S3 = Math.sqrt(3);
      area = W > 0 ? (S3 / 4) * (W * W - 3 * ch * ch) : 0;
      perim = W > 0 ? 3 * (W - ch) : 0; formPerim = perim; conc1 = area * t;
      areaFormula = ch > 0 ? `(√3÷4)×(${f(W)}² − 3×${f(ch)}²) = ${f(area)} ตร.ม.` : `(√3÷4)×${f(W)}² = ${f(area)} ตร.ม.`;
      concStep = `พื้นที่สามเหลี่ยมตัดมุม ${areaFormula} · คอนกรีต = ${f(area)} × ${f(t)} × ${n} = ${f(conc1 * n)} ลบ.ม.`;
      formStep = `เส้นรอบรูป = 3×(${f(W)} − ${f(ch)}) = ${f(perim)} ม. · ไม้แบบ = ${f(perim)} × ${f(t)} × ${n} = ${f(perim * t * n)} ตร.ม.`;
    } else if (fs === 'trap') {
      area = W * L; perim = 2 * (W + L); formPerim = perim; formH = t1;
      const A2 = tw * tl, ts = Math.max(0, t - t1);
      conc1 = area * t1 + (area + A2 + Math.sqrt(area * A2)) * ts / 3;
      areaFormula = `${f(W)} × ${f(L)} = ${f(area)} ตร.ม.`;
      concStep = `ส่วนขอบ (${f(area)}×${f(t1)}) + ส่วนลาดหัวตัด [(${f(area)}+${f(A2)}+√(${f(area)}×${f(A2)}))×${f(ts)}÷3] = ${f(conc1)} ลบ.ม./ฐาน × ${n} = ${f(conc1 * n)} ลบ.ม.`;
      formStep = `ไม้แบบเฉพาะขอบตั้งด้านล่าง = [(${f(W)}+${f(L)})×2] × ${f(t1)} × ${n} = ${f(perim * t1 * n)} ตร.ม.`;
    } else if (fs === 'circle') {
      const rad = W / 2; area = Math.PI * rad * rad; perim = Math.PI * W; formPerim = perim; conc1 = area * t;
      areaFormula = `π × (${f(rad)})² = ${f(area)} ตร.ม.`;
      concStep = `คอนกรีตฐานกลม = π × ${f(rad)}² × ${f(t)} × ${n} = ${f(conc1 * n)} ลบ.ม.`;
      formStep = `เส้นรอบวง = π × ${f(W)} = ${f(perim)} ม. · ไม้แบบ = ${f(perim)} × ${f(t)} × ${n} = ${f(perim * t * n)} ตร.ม.`;
    } else if (fs === 'strip') {
      area = W * L; perim = 2 * (W + L); formPerim = 2 * L; conc1 = area * t;
      areaFormula = `${f(W)} × ${f(L)} = ${f(area)} ตร.ม.`;
      concStep = `ปริมาตรคอนกรีต = ${f(W)} × ${f(L)} × ${f(t)} × ${n} = ${f(conc1 * n)} ลบ.ม.`;
      formStep = `ไม้แบบ 2 ด้านยาว = 2 × ${f(L)} × ${f(t)} × ${n} = ${f(formPerim * t * n)} ตร.ม.`;
    } else {
      area = W * L; perim = 2 * (W + L); formPerim = perim; conc1 = area * t;
      areaFormula = `${f(W)} × ${f(L)} = ${f(area)} ตร.ม.`;
      concStep = `ปริมาตรคอนกรีต = ${f(W)} × ${f(L)} × ${f(t)} × ${n} = ${f(conc1 * n)} ลบ.ม.`;
      formStep = `พื้นที่ไม้แบบ = [(${f(W)} + ${f(L)}) × 2] × ${f(t)} × ${n} = ${f(formPerim * t * n)} ตร.ม.`;
    }
    if (g.ftype === 'pile' && num(g.pileN) > 0 && n > 0) {
      const pn = Math.round(num(g.pileN)), pq = pn * n;
      items.push({ key: 'pile', item: `เสาเข็มฐานราก${g.pileDesc ? ` (${g.pileDesc})` : ''}`, qty: pq, unit: 'ต้น', mat: 3500, lab: 1500, hint: `${pn} ต้น/ฐาน × ${n} ฐาน`, steps: [`จำนวนเสาเข็ม = ${pn} ต้น/ฐาน × ${n} ฐาน = ${pq} ต้น`] });
    }
    if (sand > 0 && area > 0 && n > 0) {
      const sRaw = area * sand * n, sQty = sRaw * 1.25;
      items.push({ key: 'sand', item: 'ทรายหยาบอัดแน่นรองก้นหลุม', qty: sQty, unit: 'ลบ.ม.', mat: 350, lab: 120, hint: `ก่อนเผื่อ ${f(sRaw)} ลบ.ม. · +25%`, steps: [`พื้นที่ ${areaFormula} · ก่อนเผื่อ = ${f(area)} × ${f(sand)} × ${n} = ${f(sRaw)} ลบ.ม.`, `เผื่อบดอัด 25% = ${f(sRaw)} × 1.25 = ${f(sQty)} ลบ.ม.`] });
    }
    if (lean > 0 && area > 0 && n > 0) {
      const lQty = area * lean * n;
      items.push({ key: 'lean', item: 'คอนกรีตหยาบ 1:3:5 รองพื้น', qty: lQty, unit: 'ลบ.ม.', mat: 2000, lab: 700, hint: '', steps: [`พื้นที่ ${areaFormula} · คอนกรีตหยาบ = ${f(area)} × ${f(lean)} × ${n} = ${f(lQty)} ลบ.ม.`] });
    }
    const concQty = conc1 * n;
    if (concQty > 0) items.push({ key: 'conc', item: 'คอนกรีตโครงสร้างฐานราก 1:2:4', qty: concQty, unit: 'ลบ.ม.', mat: 2500, lab: 900, hint: '', steps: [concStep] });
    const formArea = formPerim * formH * n, batten = formArea * (pct / 100) * 0.30, nails = formArea * 0.25;
    if (formArea > 0) {
      items.push({ key: 'form', item: 'ไม้แบบฐานราก', qty: formArea, unit: 'ตร.ม.', mat: 100, lab: 150, hint: '', steps: [formStep] });
      items.push({ key: 'batten', item: 'ไม้คร่าวยึดไม้แบบฐานราก', qty: batten, unit: 'ลบ.ฟ.', mat: 450, lab: 0, hint: `ใช้ไม้แบบ ${pct}% × 0.30`, steps: [`ไม้คร่าว = ${f(formArea)} × ${f(pct / 100)} × 0.30 = ${f(batten)} ลบ.ฟ.`] });
      items.push({ key: 'nail', item: 'ตะปูยึดไม้แบบฐานราก', qty: nails, unit: 'กก.', mat: 55, lab: 0, hint: '0.25 กก./ตร.ม.', steps: [`ตะปู = ${f(formArea)} × 0.25 = ${f(nails)} กก.`] });
    }
    let lenW = 0, lenL = 0, cntW = 0, cntL = 0, mainLen = 0, mainWt = 0, tieCut = 0, tieLen = 0, tieWt = 0, barSummary = '';
    if (area > 0 && n > 0) {
      const effH = fs === 'trap' ? t1 : t;
      const bendLeg = g.shape === 'bent' ? 2 * Math.max(0, effH - 2 * C) : 0;
      const sp = num(g.sp), mass = wt(g.bar);
      let barSteps = [];
      if (fs === 'tri') {
        const bandW = Math.max(0.08, (W - 2 * Math.sqrt(3) * C) * Math.sqrt(3) / 2 * 0.38);
        const cntDir = g.mode === 'spacing' && sp > 0 ? Math.ceil(bandW / sp - 1e-9) + 1 : Math.max(0, Math.round(num(g.nx)));
        const segs = triBarSegments(W, ch, C, cntDir);
        let sumTri = 0, maxSeg = 0;
        for (const sg of segs) { maxSeg = Math.max(maxSeg, sg.len); sumTri += r2(sg.len + bendLeg + 2 * H) }
        lenW = maxSeg > 0 ? r2(maxSeg + bendLeg + 2 * H) : 0; lenL = lenW;
        cntW = cntDir; cntL = cntDir * 2;
        mainLen = sumTri * n;
        barSummary = `${cntDir}×3 = ${segs.length} ท่อน/ฐาน`;
        barSteps = [`ตัดความยาวจริงตามขอบรูปสามเหลี่ยมตัดมุม (หักระยะหุ้ม C=${f(C)} ม.${bendLeg ? ` + งอขึ้น 2×${f(Math.max(0, effH - 2 * C))}` : ''} + งอปลาย 2×${f(H)}) · ยาวสุด ${f(lenW)} ม./ท่อน`, `รวม ${segs.length} ท่อน/ฐาน = ${f(sumTri)} ม. × ${n} ฐาน = ${f(mainLen)} ม.`, `น้ำหนักเหล็ก ${g.bar} = ${f(mainLen)} ม. × ${mass} กก./ม. = ${f(mainLen * mass)} กก.`];
      } else if (fs === 'circle') {
        const Re = Math.max(0.05, W / 2 - C);
        const cntDir = g.mode === 'spacing' && sp > 0 ? Math.ceil(W / sp - 1e-9) + 1 : Math.max(0, Math.round(num(g.nx)));
        cntW = cntDir; cntL = cntDir;
        let sum1 = 0;
        for (let i = 0; i < cntDir; i++) {
          const y = cntDir === 1 ? 0 : -Re + (2 * Re) * (i + 0.5) / cntDir;
          const chLen = 2 * Math.sqrt(Math.max(0, Re * Re - y * y));
          sum1 += r2(chLen + bendLeg + 2 * H);
        }
        lenW = r2(2 * Re + bendLeg + 2 * H); lenL = lenW;
        mainLen = sum1 * 2 * n;
        barSummary = `${cntDir}+${cntDir} ท่อน (คอร์ดวงกลม)`;
        barSteps = [`คอร์ดวงกลมรัศมีหักระยะหุ้ม ${f(Re)} ม. จำนวน ${cntDir} ท่อน/แกน × 2 แกน = ${cntDir * 2} ท่อน/ฐาน`, `รวมความยาว 1 ฐาน = 2 × ${f(sum1)} = ${f(sum1 * 2)} ม. × ${n} ฐาน = ${f(mainLen)} ม.`, `น้ำหนักเหล็ก ${g.bar} = ${f(mainLen)} ม. × ${mass} กก./ม. = ${f(mainLen * mass)} กก.`];
      } else if (fs === 'strip') {
        lenW = r2(Math.max(0.05, W - 2 * C) + bendLeg + 2 * H);
        lenL = r2(Math.max(0.05, L - 2 * C) + 2 * H);
        cntW = g.mode === 'spacing' && sp > 0 ? Math.ceil(L / sp - 1e-9) + 1 : Math.max(0, Math.round(num(g.nx)));
        cntL = Math.max(0, Math.round(num(g.longN)));
        mainLen = (lenW * cntW + lenL * cntL) * n;
        barSummary = `ขวาง ${cntW} + ยาว ${cntL} ท่อน`;
        barSteps = [`เหล็กขวางฐานราก = ${f(lenW)} ม. × ${cntW} ท่อน · เหล็กตามยาว = ${f(lenL)} ม. × ${cntL} เส้น`, `ความยาวรวม = (${f(lenW)}×${cntW} + ${f(lenL)}×${cntL}) × ${n} = ${f(mainLen)} ม.`, `น้ำหนักเหล็ก ${g.bar} = ${f(mainLen)} ม. × ${mass} กก./ม. = ${f(mainLen * mass)} กก.`];
      } else {
        lenW = r2(Math.max(0, W - 2 * C) + bendLeg + 2 * H);
        lenL = r2(Math.max(0, L - 2 * C) + bendLeg + 2 * H);
        if (g.mode === 'spacing' && sp > 0) {
          cntW = Math.ceil(L / sp - 1e-9) + 1;
          cntL = Math.ceil(W / sp - 1e-9) + 1;
        } else {
          cntW = Math.max(0, Math.round(num(g.nx)));
          cntL = Math.max(0, Math.round(num(g.ny)));
        }
        mainLen = (lenW * cntW + lenL * cntL) * layers * n;
        barSummary = `${cntW}+${cntL} ท่อน${layers > 1 ? ' × 2 ชั้น' : ''}`;
        const L1 = g.shape === 'bent'
          ? `ความยาวต่อท่อน (งอขึ้น A + 2B + 2H) ด้านกว้าง = ${f(lenW)} ม. · ด้านยาว = ${f(lenL)} ม.`
          : `ความยาวต่อท่อน (A − 2C + 2H) ด้านกว้าง = ${f(lenW)} ม. (${cntW} ท่อน) · ด้านยาว = ${f(lenL)} ม. (${cntL} ท่อน)`;
        barSteps = [L1, `ความยาวเหล็กรวม = (${f(lenW)}×${cntW} + ${f(lenL)}×${cntL})${layers > 1 ? ' × 2 ชั้น' : ''} × ${n} ฐาน = ${f(mainLen)} ม.`, `น้ำหนักเหล็ก ${g.bar} = ${f(mainLen)} ม. × ${mass} กก./ม. = ${f(mainLen * mass)} กก.`];
      }
      mainWt = mainLen * mass;
      if (mainWt > 0) items.push({ key: `main-${g.bar}`, item: `เหล็กเสริมตะแกรง ${g.bar}${layers > 1 ? ' (2 ชั้น)' : ''}`, qty: mainWt, unit: 'กก.', mat: 25, lab: 9, hint: `${f(mainLen)} ม.`, steps: barSteps });
      if (num(g.tieN) > 0 && fs !== 'strip') {
        const tn = Math.round(num(g.tieN)), th = num(g.tieH);
        if (fs === 'tri') {
          const ip = triInset(W, ch, C);
          tieCut = ip ? r2(Math.max(0.1, polyPerim(ip) + 2 * th)) : 0;
        } else if (fs === 'circle') {
          tieCut = r2(Math.PI * Math.max(0.1, W - 2 * C) + 2 * th);
        } else {
          tieCut = r2(2 * (W + L) - 8 * C + 2 * th);
        }
        tieLen = tieCut * tn * n;
        const tMass = wt(g.tieBar);
        tieWt = tieLen * tMass;
        if (tieWt > 0) {
          items.push({
            key: `tie-${g.tieBar}`, item: `เหล็กรัดรอบฐานราก ${g.tieBar}`, qty: tieWt, unit: 'กก.', mat: 25, lab: 9, hint: `${f(tieLen)} ม.`, steps: [
              `ความยาวต่อท่อน = ${f(tieCut)} ม. (หักระยะหุ้ม C=${f(C)} + งอปลาย 2×${f(th)})`,
              `ความยาวรวม = ${f(tieCut)} × ${tn} ท่อน × ${n} ฐาน = ${f(tieLen)} ม. · น้ำหนัก = ${f(tieLen)} × ${tMass} = ${f(tieWt)} กก.`
            ]
          });
        }
      }
      const wire = (mainWt + tieWt) * 0.03;
      if (wire > 0) items.push({ key: 'wire', item: 'ลวดผูกเหล็กฐานราก', qty: wire, unit: 'กก.', mat: 40, lab: 0, hint: `เหล็กรวม ${f(mainWt + tieWt)} กก. × 0.03`, steps: [`น้ำหนักเหล็กรวม = ${f(mainWt + tieWt)} กก. · ลวดผูกเหล็ก = ${f(mainWt + tieWt)} × 0.03 = ${f(wire)} กก.`] });
    }
    return { items, fs, area, perim, concQty, lenW, lenL, cntW, cntL, layers, barSummary, mainLen, tieCut, tieLen, formArea, batten, pct, n, nm };
  }
  const FOOT_ISO_CARD = `<div class="sfig" data-fig="iso"><div class="sfig-title">รูปที่ 1: ภาพ 3 มิติ (ไอโซเมทริก) การเสริมเหล็กฐานราก</div><p class="sfig-sub">ลากบนรูปเพื่อหมุนดูรอบทิศทาง 360° หรือกดปุ่มมุมมอง · แสดงตะแกรงเหล็กจริงตามรูปทรงและขนาดที่เลือก</p><div class="iso-bar"><button type="button" data-iso="reset">ไอโซเมทริก</button><button type="button" data-iso="rot">หมุน +45°</button><button type="button" data-iso="top">มุมสูง</button><button type="button" data-iso="side">มุมข้าง</button><button type="button" data-iso="conc">ซ่อนเนื้อคอนกรีต</button></div><div class="iso-stage" data-iso-stage="1"></div><div class="sfig-legend"><span><b style="background:#0ea5e9"></b>เหล็กตะแกรง</span><span><b style="background:#f59e0b"></b>เหล็กรัดรอบ / กำลังกรอก</span><span><b style="background:var(--muted)"></b>เหล็กตอม่อประกอบ</span></div></div>`;
  const FOOT_SEC_FLAT = `<div class="sfig" data-fig="sec"><div class="sfig-title">รูปที่ 2: รูปตัดฐานรากแผ่ (เหล็กตะแกรงไม่งอขึ้น)</div><p class="sfig-sub">แสดงขนาดฐานราก ความหนา t ชั้นทรายหยาบ คอนกรีตหยาบ และความยาวตัดต่อท่อนของเหล็กตะแกรง</p><svg viewBox="0 0 515 275" role="img" aria-label="รูปตัดฐานรากแผ่"><text data-h="n" data-dim="title" x="210" y="20" text-anchor="middle"></text><path class="gnd" d="M0 42H515"/><text x="346" y="35">ระดับดินเดิม</text><rect class="sp" x="184" y="42" width="52" height="104"/><rect class="sp" data-h="W,L,t" x="104" y="146" width="212" height="36"/><rect class="sp" data-h="lean" x="96" y="182" width="228" height="12"/><rect class="sp" data-h="sand" x="96" y="194" width="228" height="12"/><path class="dl" data-h="bar,C,H" d="M118 164v8h184v-8"/><path class="dl" data-h="t" d="M74 146V182M68 146H80M68 182H80"/><text data-h="t" data-dim="t" x="64" y="168" text-anchor="end">หนา t</text><path class="ld" d="M324 164H342M324 188L334 188L338 184H342M324 200L334 200L338 206H342"/><text data-h="bar,sp,nx,ny" data-dim="rebar" x="346" y="152">เหล็กตะแกรง</text><text data-h="C,H" data-dim="ch" x="346" y="168">C / งอ H</text><text data-h="lean" data-dim="lean" x="346" y="188">คอนกรีตหยาบ</text><text data-h="sand" data-dim="sand" x="346" y="210">ทรายหยาบ (+25%)</text><path class="dl" data-h="W,L" d="M104 226H316M104 221v10M316 221v10"/><text data-h="W,L" data-dim="wl" x="210" y="245" text-anchor="middle">กว้าง × ยาว</text><text data-h="bar,W,L,C,H" data-dim="cut" x="210" y="263" text-anchor="middle"></text></svg>${LEG}</div>`;
  const FOOT_SEC_BENT = `<div class="sfig" data-fig="sec"><div class="sfig-title">รูปที่ 2: รูปตัดฐานราก (งอเหล็กขึ้นปากตะกร้อ + รัดรอบ)</div><p class="sfig-sub">แสดงเหล็กตะแกรงงอขึ้นตามความหนาฐานราก เหล็กรัดรอบ เสาเข็ม (ถ้ามี) และชั้นวัสดุรองก้นหลุม</p><svg viewBox="0 0 515 295" role="img" aria-label="รูปตัดฐานรากเสาเข็ม"><text data-h="n" data-dim="title" x="210" y="20" text-anchor="middle"></text><path class="gnd" d="M0 40H515"/><text x="346" y="33">ระดับดินเดิม</text><rect class="sp" x="184" y="40" width="52" height="80"/><rect class="sp" data-h="W,L,t" x="104" y="120" width="212" height="62"/><path class="dl" data-h="bar,C,H" d="M126 130h-10v44h188v-44h-10"/><rect class="dl" data-h="tieBar,tieN,tieH" x="112" y="136" width="196" height="4" rx="1"/><rect class="sp" data-h="lean" x="96" y="182" width="228" height="11"/><rect class="sp" data-h="sand" x="96" y="193" width="228" height="11"/><path class="sp" data-h="pileN" d="M192 204v34l18-6 18 6v-34z"/><path class="dl" data-h="t" d="M74 120V182M68 120H80M68 182H80"/><text data-h="t" data-dim="t" x="64" y="155" text-anchor="end">หนา t</text><path class="ld" d="M312 138L334 130H342M316 150H342M324 188H342M324 200L334 200L338 205H342M228 222L334 222H342"/><text data-h="tieBar,tieN,tieH" data-dim="tie" x="346" y="132">เหล็กรัดรอบ</text><text data-h="bar,sp,nx,ny" data-dim="rebar" x="346" y="150">เหล็กตะแกรงงอขึ้น</text><text data-h="C,H" data-dim="ch" x="346" y="166">C / งอ H</text><text data-h="lean" data-dim="lean" x="346" y="188">คอนกรีตหยาบ</text><text data-h="sand" data-dim="sand" x="346" y="207">ทรายหยาบ (+25%)</text><text data-h="pileN" data-dim="pile" x="346" y="226">เสาเข็ม</text><path class="dl" data-h="W,L" d="M104 252H316M104 247v10M316 247v10"/><text data-h="W,L" data-dim="wl" x="210" y="270" text-anchor="middle">กว้าง × ยาว</text><text data-h="bar,W,L,t,C,H" data-dim="cut" x="210" y="287" text-anchor="middle"></text></svg>${LEG}</div>`;
  const FOOT_SEC_TRAP = `<div class="sfig" data-fig="sec"><div class="sfig-title">รูปที่ 2: รูปตัดฐานรากแผ่หัวลาด (ทรงปิรามิดตัดปลาย)</div><p class="sfig-sub">แสดงขอบตั้ง t₁ ส่วนลาดถึงความหนารวม t แท่นบน (tw×tl) และเหล็กตะแกรงด้านล่าง</p><svg viewBox="0 0 515 278" role="img" aria-label="รูปตัดฐานรากหัวลาด"><text data-h="n" data-dim="title" x="210" y="20" text-anchor="middle"></text><path class="gnd" d="M0 40H515"/><text x="346" y="33">ระดับดินเดิม</text><rect class="sp" x="184" y="40" width="52" height="76"/><polygon class="sp" data-h="W,L,t,t1,tw,tl" points="104,158 170,116 250,116 316,158 316,184 104,184"/><rect class="sp" data-h="lean" x="96" y="184" width="228" height="11"/><rect class="sp" data-h="sand" x="96" y="195" width="228" height="11"/><path class="dl" data-h="bar,C,H" d="M118 164v9h184v-9"/><path class="dl" data-h="t" d="M46 116V184M40 116H52M40 184H52"/><text data-h="t" data-dim="t" x="38" y="148" text-anchor="end">t รวม</text><path class="dl" data-h="t1" d="M94 158V184M88 158H100M88 184H100"/><text data-h="t1" data-dim="t1" x="86" y="176" text-anchor="end">t₁</text><path class="ld" d="M250 116H342M316 170H342M324 189H342M324 201L334 201L338 206H342"/><text data-h="tw,tl" data-dim="top" x="346" y="120">แท่นบน</text><text data-h="bar,sp,nx,ny" data-dim="rebar" x="346" y="152">เหล็กตะแกรง</text><text data-h="C,H" data-dim="ch" x="346" y="172">C / งอ H</text><text data-h="lean" data-dim="lean" x="346" y="191">คอนกรีตหยาบ</text><text data-h="sand" data-dim="sand" x="346" y="211">ทรายหยาบ (+25%)</text><path class="dl" data-h="W,L" d="M104 228H316M104 223v10M316 223v10"/><text data-h="W,L" data-dim="wl" x="210" y="246" text-anchor="middle">กว้าง × ยาว</text><text data-h="bar,W,L,C,H" data-dim="cut" x="210" y="264" text-anchor="middle"></text></svg>${LEG}</div>`;
  const FOOT_SEC_COMB = `<div class="sfig" data-fig="sec"><div class="sfig-title">รูปที่ 2: รูปตัดฐานรากแผ่ร่วม 2 เสา (ชิดเขต / เสาใกล้กัน)</div><p class="sfig-sub">แสดงระยะห่างศูนย์กลาง 2 เสา เหล็กตะแกรงล่าง + บน (กรณี 2 ชั้น) และชั้นวัสดุรองก้นหลุม</p><svg viewBox="0 0 515 285" role="img" aria-label="รูปตัดฐานรากร่วม 2 เสา"><text data-h="n" data-dim="title" x="210" y="20" text-anchor="middle"></text><path class="gnd" d="M0 42H515"/><text x="346" y="35">ระดับดินเดิม</text><rect class="sp" x="128" y="42" width="36" height="102"/><rect class="sp" x="256" y="42" width="36" height="102"/><path class="dl" data-h="colSp" d="M146 66H274M146 61v10M274 61v10"/><text data-h="colSp" data-dim="colSp" x="210" y="61" text-anchor="middle">ระยะ 2 เสา</text><rect class="sp" data-h="W,L,t" x="104" y="144" width="212" height="42"/><rect class="sp" data-h="lean" x="96" y="186" width="228" height="11"/><rect class="sp" data-h="sand" x="96" y="197" width="228" height="11"/><path class="dl" data-h="bar,C,H" d="M118 170v8h184v-8"/><g data-top-layer="1"><path class="dl" data-h="layers,bar,C,H" d="M118 160v-8h184v8"/></g><path class="dl" data-h="t" d="M74 144V186M68 144H80M68 186H80"/><text data-h="t" data-dim="t" x="64" y="168" text-anchor="end">หนา t</text><path class="ld" d="M324 156H342M324 176H342M324 192L334 192L338 188H342M324 203L334 203L338 208H342"/><text data-h="layers" data-dim="layers" x="346" y="152">ตะแกรง 2 ชั้น</text><text data-h="bar,sp,nx,ny" data-dim="rebar" x="346" y="167">เหล็กตะแกรง</text><text data-h="C,H" data-dim="ch" x="346" y="181">C / งอ H</text><text data-h="lean" data-dim="lean" x="346" y="196">คอนกรีตหยาบ</text><text data-h="sand" data-dim="sand" x="346" y="213">ทรายหยาบ (+25%)</text><path class="dl" data-h="W,L" d="M104 228H316M104 223v10M316 223v10"/><text data-h="W,L" data-dim="wl" x="210" y="246" text-anchor="middle">กว้าง × ยาว</text><text data-h="bar,W,L,C,H" data-dim="cut" x="210" y="264" text-anchor="middle"></text></svg>${LEG}</div>`;
  const FOOT_PLAN_CARD = `<div class="sfig" data-fig="plan"><div class="sfig-title">รูปที่ 3: แปลนฐานรากและการวางเหล็กตะแกรง</div><p class="sfig-sub">แสดงขนาดพื้นที่รับน้ำหนัก รูปทรงจริง เหล็กตะแกรง เหล็กรัดรอบ และสรุปไม้แบบ</p><div data-plan-stage="1"></div>${LEG}</div>`;
  function footIsoSvg(g, r) {
    const fs = g.fshape || 'rect', W = Math.max(num(g.W), 0.3), L = fs === 'circle' || fs === 'tri' ? W : Math.max(num(g.L), 0.3), t = Math.max(num(g.t), 0.15), C = num(g.C);
    const Lvis = fs === 'strip' ? Math.min(L, Math.max(W * 3.2, 2.4)) : L;
    const yr = FISO.yaw * Math.PI / 180, pr = FISO.pitch * Math.PI / 180, cy = Math.cos(yr), sy = Math.sin(yr), cp = Math.cos(pr), sp = Math.sin(pr);
    const rot = (x, y, z) => { const x1 = x * cy - y * sy, y1 = x * sy + y * cy; return { x: x1, y: -z * cp - y1 * sp, d: -y1 * cp + z * sp } };
    const colH = Math.max(0.32, Math.min(W, Lvis) * 0.40), hasPile = g.ftype === 'pile' && num(g.pileN) > 0, pileH = hasPile ? Math.max(0.38, t * 0.72) : 0;
    const hw = W / 2, hl = Lvis / 2, cVis = Math.min(Math.max(C, 0.03), Math.min(W, Lvis, t) * 0.24), hVis = Math.min(Math.max(num(g.H), 0.08), Math.min(W, Lvis) * 0.22);
    const ch = fs === 'tri' ? Math.min(Math.max(num(g.ch), 0), W * 0.48) : 0;
    const t1 = fs === 'trap' ? Math.min(Math.max(num(g.t1), 0.05), t) : t;
    const tw = fs === 'trap' ? Math.min(Math.max(num(g.tw), 0.18), W) : W;
    const tl = fs === 'trap' ? Math.min(Math.max(num(g.tl), 0.18), Lvis) : Lvis;
    const cw = Math.min(0.26, W * 0.30), cl = Math.min(0.26, Lvis * 0.30);
    let baseRing = [];
    if (fs === 'tri') baseRing = triPts(W, ch);
    else if (fs === 'circle') { for (let i = 0; i < 24; i++) { const a = 2 * Math.PI * i / 24; baseRing.push([hw * Math.cos(a), hw * Math.sin(a)]) } }
    else baseRing = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]];
    const pts = [];
    for (const [vx, vy] of baseRing) for (const z of [-pileH, 0, t]) pts.push(rot(vx, vy, z));
    for (const x of [-cw / 2, cw / 2]) for (const y of [-cl / 2, cl / 2]) pts.push(rot(x, y, t + colH));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    const VW = 460, VH = 300, sc = Math.min((VW - 132) / Math.max(x1 - x0, 0.2), (VH - 82) / Math.max(y1 - y0, 0.2));
    const ox = VW / 2 - (x0 + x1) / 2 * sc, oy = VH / 2 - (y0 + y1) / 2 * sc + 4;
    const P = (x, y, z) => { const p = rot(x, y, z); return { x: +(ox + p.x * sc).toFixed(1), y: +(oy + p.y * sc).toFixed(1), d: p.d } };
    const V = [-cp * sy, -cp * cy, sp];
    const quadFace = (p0, p1, p2, p3, top = false) => {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p1[0], vy = p2[1] - p1[1], vz = p2[2] - p1[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const q = [P(...p0), P(...p1), P(...p2), P(...p3)];
      return { pts: q, front: nx * V[0] + ny * V[1] + nz * V[2] > 0, depth: (q[0].d + q[1].d + q[2].d + q[3].d) / 4, top };
    };
    const frustumFaces = (ax, bx, ay, by, tax, tbx, tay, tby, az, bz, opts = {}) => {
      const fsArr = [];
      if (!opts.skipBot) fsArr.push(quadFace([ax, ay, az], [ax, by, az], [bx, by, az], [bx, ay, az], false));
      if (!opts.skipTop) fsArr.push(quadFace([tax, tay, bz], [tbx, tay, bz], [tbx, tby, bz], [tax, tby, bz], true));
      fsArr.push(
        quadFace([ax, ay, az], [bx, ay, az], [tbx, tay, bz], [tax, tay, bz], false),
        quadFace([bx, by, az], [ax, by, az], [tax, tby, bz], [tbx, tby, bz], false),
        quadFace([ax, by, az], [ax, ay, az], [tax, tay, bz], [tax, tby, bz], false),
        quadFace([bx, ay, az], [bx, by, az], [tbx, tby, bz], [tbx, tay, bz], false)
      );
      return fsArr;
    };
    const prismFaces = (ax, bx, ay, by, az, bz, opts) => frustumFaces(ax, bx, ay, by, ax, bx, ay, by, az, bz, opts);
    const polyPrismFaces = (ring, az, bz) => {
      const rRing = signedArea2D(ring) < 0 ? [...ring].reverse() : ring, m = rRing.length, faces = [];
      const topQ = rRing.map(q => P(q[0], q[1], bz)), botQ = rRing.map(q => P(q[0], q[1], az));
      faces.push({ pts: botQ, front: -V[2] > 0, depth: botQ.reduce((s, p) => s + p.d, 0) / m, top: false });
      faces.push({ pts: topQ, front: V[2] > 0, depth: topQ.reduce((s, p) => s + p.d, 0) / m, top: true });
      for (let i = 0; i < m; i++) { const a = rRing[i], b = rRing[(i + 1) % m]; faces.push(quadFace([a[0], a[1], az], [b[0], b[1], az], [b[0], b[1], bz], [a[0], a[1], bz], false)) }
      return faces;
    };
    let back = '', front = '', barsSvg = '';
    if (hasPile) {
      const pn = Math.min(Math.round(num(g.pileN)), 4), ps = Math.min(0.18, Math.min(W, Lvis) * 0.22) / 2;
      let offs = [];
      if (fs === 'tri') {
        const rP = Math.max(0.14, (W / Math.sqrt(3) - ch * Math.sqrt(3) / 2) * 0.55);
        offs = [[0, rP], [-rP * 0.866, -rP * 0.5], [rP * 0.866, -rP * 0.5]].slice(0, pn === 1 ? 1 : pn === 2 ? 2 : 3);
      } else if (fs === 'strip') {
        offs = pn === 1 ? [[0, 0]] : pn === 2 ? [[0, -Lvis * 0.26], [0, Lvis * 0.26]] : [[0, -Lvis * 0.32], [0, 0], [0, Lvis * 0.32]];
      } else {
        offs = pn === 1 ? [[0, 0]] : pn === 2 ? (Lvis >= W ? [[0, -Lvis * 0.24], [0, Lvis * 0.24]] : [[-W * 0.24, 0], [W * 0.24, 0]]) : pn === 3 ? [[0, Lvis * 0.21], [-W * 0.21, -Lvis * 0.18], [W * 0.21, -Lvis * 0.18]] : [[-W * 0.22, -Lvis * 0.22], [W * 0.22, -Lvis * 0.22], [-W * 0.22, Lvis * 0.22], [W * 0.22, Lvis * 0.22]];
      }
      const pHL = FFK === 'pileN', pCol = pHL ? '#f59e0b' : 'var(--muted)';
      const pFs = offs.flatMap(([px, py]) => prismFaces(px - ps, px + ps, py - ps, py + ps, -pileH, 0)).filter(f => f.front).sort((a, b) => a.depth - b.depth);
      for (const f of pFs) back += `<polygon points="${f.pts.map(p => `${p.x},${p.y}`).join(' ')}" fill="${pHL ? 'rgba(245,158,11,.28)' : 'rgba(100,116,139,.18)'}" stroke="${pCol}" stroke-width="${pHL ? 2 : 1.2}"/>`;
    }
    const footHL = ['W', 'L', 't', 'ch', 't1', 'tw', 'tl'].includes(FFK);
    let colCenters = [[0, 0]];
    if (fs === 'comb') { const d = Math.min(Math.max(num(g.colSp) / 2, cw * 0.8), Math.max((Lvis >= W ? Lvis : W) / 2 - cw * 0.7, 0.2)); colCenters = Lvis >= W ? [[0, -d], [0, d]] : [[-d, 0], [d, 0]] }
    if (FISO.conc) {
      let fFs = [];
      if (fs === 'tri' || fs === 'circle') fFs = polyPrismFaces(baseRing, 0, t);
      else if (fs === 'trap') {
        fFs = [...prismFaces(-hw, hw, -hl, hl, 0, t1, { skipTop: true }), ...frustumFaces(-hw, hw, -hl, hl, -tw / 2, tw / 2, -tl / 2, tl / 2, t1, t, { skipBot: true })];
      } else fFs = prismFaces(-hw, hw, -hl, hl, 0, t);
      const fStr = footHL ? '#f59e0b' : 'var(--muted)';
      for (const f of fFs) {
        const ps = f.pts.map(p => `${p.x},${p.y}`).join(' ');
        if (!f.front) back += `<polygon points="${ps}" fill="rgba(148,163,184,.06)" stroke="${fStr}" stroke-width=".9" stroke-dasharray="3 3"/>`;
        else front += `<polygon points="${ps}" fill="${f.top ? 'rgba(56,189,248,.07)' : 'rgba(148,163,184,.10)'}" stroke="${fStr}" stroke-width="${footHL ? 2.1 : 1.3}"/>`;
      }
      const colPolys = fs === 'strip'
        ? prismFaces(-cw * 0.7, cw * 0.7, -hl, hl, t, t + colH)
        : colCenters.flatMap(([cx, cy2]) => prismFaces(cx - cw / 2, cx + cw / 2, cy2 - cl / 2, cy2 + cl / 2, t, t + colH));
      for (const f of colPolys.filter(x => x.front)) front += `<polygon points="${f.pts.map(p => `${p.x},${p.y}`).join(' ')}" fill="rgba(148,163,184,.08)" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 2"/>`;
    }
    const segs = [];
    const addPoly = (arr, kind) => {
      const p3 = arr.map(q => P(...q));
      for (let i = 0; i < p3.length - 1; i++)segs.push({ a: p3[i], b: p3[i + 1], kind, d: (p3[i].d + p3[i + 1].d) / 2 });
    };
    const effH = fs === 'trap' ? t1 : t, cEff = Math.min(cVis, effH * 0.35);
    const zTopEdge = Math.max(cEff + 0.025, effH - cEff), zTopFull = Math.max(cEff + 0.05, t - cVis), zMid = Math.min(zTopEdge - 0.01, cEff + 0.015);
    const flatTop1 = Math.min(zTopEdge, cEff + hVis * 0.65), flatTop2 = Math.min(zTopEdge, zMid + hVis * 0.65);
    if (fs === 'tri') {
      const cntD = Math.min(Math.max(r.cntW || 3, 2), 7);
      const tSegs = triBarSegments(W, ch, cEff, cntD);
      for (const sg of tSegs) {
        const zb = Math.min(zTopEdge - 0.015, cEff + sg.dir * 0.01);
        const ux = (sg.b[0] - sg.a[0]) / sg.len, uy = (sg.b[1] - sg.a[1]) / sg.len, hkLen = Math.min(hVis * 0.65, sg.len * 0.32);
        const pA = [sg.a[0], sg.a[1], zb], pB = [sg.b[0], sg.b[1], zb];
        if (g.shape === 'bent') {
          const zB = Math.max(zb + 0.02, zTopEdge - sg.dir * 0.008);
          addPoly([[sg.a[0] + ux * hkLen, sg.a[1] + uy * hkLen, zB], [sg.a[0], sg.a[1], zB], pA, pB, [sg.b[0], sg.b[1], zB], [sg.b[0] - ux * hkLen, sg.b[1] - uy * hkLen, zB]], 'main');
        } else addPoly([[sg.a[0], sg.a[1], Math.min(zTopEdge, zb + hVis * 0.6)], pA, pB, [sg.b[0], sg.b[1], Math.min(zTopEdge, zb + hVis * 0.6)]], 'main');
      }
      if (num(g.tieN) > 0) {
        const tp = triInset(W, ch, cEff), tn = Math.min(Math.round(num(g.tieN)), 4);
        if (tp) {
          for (let i = 0; i < tn; i++) {
            const zt = Math.max(cEff + 0.03, Math.min(zTopEdge - 0.01, zTopEdge - 0.04 - i * 0.08));
            addPoly([...tp.map(q => [q[0], q[1], zt]), [tp[0][0], tp[0][1], zt]], 'tie');
          }
        }
      }
    } else if (fs === 'circle') {
      const Re = Math.max(0.08, hw - cEff), cntD = Math.min(Math.max(r.cntW || 4, 3), 10);
      for (let i = 0; i < cntD; i++) {
        const y = -Re + (2 * Re) * (i + 0.5) / cntD, dx2 = Math.sqrt(Math.max(0.01, Re * Re - y * y)), hkLen = Math.min(hVis * 0.7, dx2 * 0.45);
        if (g.shape === 'bent') addPoly([[-dx2 + hkLen, y, zTopEdge], [-dx2, y, zTopEdge], [-dx2, y, cEff], [dx2, y, cEff], [dx2, y, zTopEdge], [dx2 - hkLen, y, zTopEdge]], 'main');
        else addPoly([[-dx2, y, flatTop1], [-dx2, y, cEff], [dx2, y, cEff], [dx2, y, flatTop1]], 'main');
        const x = y, dy2 = dx2, zTop2 = Math.max(zMid + 0.015, zTopEdge - 0.012);
        if (g.shape === 'bent') addPoly([[x, -dy2 + hkLen, zTop2], [x, -dy2, zTop2], [x, -dy2, zMid], [x, dy2, zMid], [x, dy2, zTop2], [x, dy2 - hkLen, zTop2]], 'main');
        else addPoly([[x, -dy2, flatTop2], [x, -dy2, zMid], [x, dy2, zMid], [x, dy2, flatTop2]], 'main');
      }
      if (num(g.tieN) > 0) {
        const tn = Math.min(Math.round(num(g.tieN)), 4), rT = Math.max(0.06, Re);
        for (let i = 0; i < tn; i++) {
          const zt = Math.max(cEff + 0.03, Math.min(zTopEdge - 0.01, zTopEdge - 0.04 - i * 0.08)), ring = [];
          for (let k = 0; k <= 24; k++) { const a = 2 * Math.PI * k / 24; ring.push([rT * Math.cos(a), rT * Math.sin(a), zt]) }
          addPoly(ring, 'tie');
        }
      }
    } else {
      const nxV = fs === 'strip' ? Math.min(Math.max(Math.round(Lvis / Math.max(num(g.sp) || 0.2, 0.12)) + 1, 5), 12) : Math.min(Math.max(r.cntW || 2, 2), 11);
      const nyV = fs === 'strip' ? Math.min(Math.max(r.cntL || 2, 2), 8) : Math.min(Math.max(r.cntL || 2, 2), 11);
      const bx0 = -hw + cEff, bx1 = hw - cEff, by0 = -hl + cEff, by1 = hl - cEff;
      const hkx = Math.min(hVis, (bx1 - bx0) * 0.32), hky = Math.min(hVis, (by1 - by0) * 0.32);
      const zMats = r.layers === 2 ? [cEff, Math.max(cEff + 0.05, zTopFull)] : [cEff];
      for (const zm of zMats) {
        const isTop = zm > cEff + 0.02;
        const hookZ = isTop ? Math.max(cEff + 0.02, zm - hVis * 0.5) : flatTop1;
        for (let i = 0; i < nxV; i++) {
          const y = nxV === 1 ? 0 : by0 + (by1 - by0) * i / (nxV - 1);
          if (g.shape === 'bent' && !isTop) addPoly([[bx0 + hkx, y, zTopEdge], [bx0, y, zTopEdge], [bx0, y, zm], [bx1, y, zm], [bx1, y, zTopEdge], [bx1 - hkx, y, zTopEdge]], 'main');
          else addPoly([[bx0, y, hookZ], [bx0, y, zm], [bx1, y, zm], [bx1, y, hookZ]], 'main');
        }
        for (let i = 0; i < nyV; i++) {
          const x = nyV === 1 ? 0 : bx0 + (bx1 - bx0) * i / (nyV - 1), zm2 = isTop ? Math.max(cEff + 0.03, zm - 0.015) : zMid;
          const hookZ2 = isTop ? Math.max(cEff + 0.02, zm2 - hVis * 0.5) : flatTop2, zTop2 = Math.max(zm2 + 0.015, zTopEdge - 0.012);
          if (g.shape === 'bent' && !isTop && fs !== 'strip') addPoly([[x, by0 + hky, zTop2], [x, by0, zTop2], [x, by0, zm2], [x, by1, zm2], [x, by1, zTop2], [x, by1 - hky, zTop2]], 'main');
          else addPoly([[x, by0, hookZ2], [x, by0, zm2], [x, by1, zm2], [x, by1, hookZ2]], 'main');
        }
      }
      if (num(g.tieN) > 0 && fs !== 'strip') {
        const tn = Math.min(Math.round(num(g.tieN)), 4), tx0 = bx0 - 0.01, tx1 = bx1 + 0.01, ty0 = by0 - 0.01, ty1 = by1 + 0.01;
        const hktX = Math.min(hVis * 0.45, (tx1 - tx0) * 0.25), hktY = Math.min(hVis * 0.35, (ty1 - ty0) * 0.25);
        for (let i = 0; i < tn; i++) {
          const zt = Math.max(cEff + 0.03, Math.min(zTopEdge - 0.01, zTopEdge - 0.04 - i * 0.08));
          addPoly([[tx0 + hktX, ty0 + hktY, zt], [tx0, ty0, zt], [tx1, ty0, zt], [tx1, ty1, zt], [tx0, ty1, zt], [tx0, ty0, zt], [tx0 + hktY, ty0 + hktX, zt]], 'tie');
        }
      }
    }
    const dx = cw * 0.33, dy = cl * 0.33, dzTop = t + colH - 0.04;
    if (fs === 'strip') {
      for (const yw of [-hl * 0.75, -hl * 0.25, hl * 0.25, hl * 0.75]) for (const sx of [-1, 1]) addPoly([[sx * dx * 1.4, yw, zMid + 0.01], [sx * dx, yw, zMid + 0.01], [sx * dx, yw, dzTop]], 'col');
      for (const sz of [t + 0.06, dzTop - 0.04]) for (const sx of [-1, 1]) addPoly([[sx * dx, -hl + 0.08, sz], [sx * dx, hl - 0.08, sz]], 'col');
    } else {
      for (const [cx, cy2] of colCenters) {
        for (const [sx, sy2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) addPoly([[cx + sx * dx * 1.8, cy2 + sy2 * dy * 1.8, zMid + 0.01], [cx + sx * dx, cy2 + sy2 * dy, zMid + 0.01], [cx + sx * dx, cy2 + sy2 * dy, dzTop]], 'col');
        for (const sz of [t + 0.06, t + colH * 0.5, t + colH - 0.1]) addPoly([[cx - dx, cy2 - dy, sz], [cx + dx, cy2 - dy, sz], [cx + dx, cy2 + dy, sz], [cx - dx, cy2 + dy, sz], [cx - dx, cy2 - dy, sz]], 'col');
      }
    }
    segs.sort((a, b) => a.d - b.d);
    const mainHL = ['bar', 'sp', 'nx', 'ny', 'C', 'H', 'shape', 'layers', 'longN'].includes(FFK), tieHL = ['tieBar', 'tieN', 'tieH'].includes(FFK);
    for (const s of segs) {
      const col = s.kind === 'main' ? (mainHL ? '#f59e0b' : '#0ea5e9') : s.kind === 'tie' ? (tieHL ? '#fb7185' : '#f59e0b') : 'var(--muted)';
      const w = s.kind === 'main' ? (mainHL ? 3 : 2.2) : s.kind === 'tie' ? (tieHL ? 3.2 : 2.4) : 1.15;
      const op = s.kind === 'col' ? '0.55' : '1';
      if (s.kind !== 'col') barsSvg += `<line x1="${s.a.x}" y1="${s.a.y}" x2="${s.b.x}" y2="${s.b.y}" stroke="var(--surface-2)" stroke-width="${w + 2}" stroke-linecap="round"/>`;
      barsSvg += `<line x1="${s.a.x}" y1="${s.a.y}" x2="${s.b.x}" y2="${s.b.y}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
    }
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const outPos = (mx, my, dist = 15) => {
      const vx = mx - ox, vy = my - oy, len = Math.hypot(vx, vy);
      const ux = len > 1 ? vx / len : 0, uy = len > 1 ? vy / len : 1;
      return [mx + ux * dist, my + uy * dist];
    };
    let vLeft = baseRing[0], pLeft = P(vLeft[0], vLeft[1], 0);
    for (const v of baseRing) { const p = P(v[0], v[1], 0); if (p.x < pLeft.x) { pLeft = p; vLeft = v } }
    const tBot = pLeft, tTop = P(vLeft[0], vLeft[1], fs === 'trap' ? t1 : t);
    const tLineX = clamp(Math.min(tBot.x, tTop.x) - 9, 12, VW - 80);
    const tLbl = fs === 'trap' ? `t ${t.toFixed(2)} (ขอบ ${t1.toFixed(2)})` : `t ${t.toFixed(2)} ม.`;
    const spec = `${g.mode === 'spacing' ? `${g.bar} @ ${num(g.sp).toFixed(2)}` : `${r.barSummary} ${g.bar}`}${num(g.tieN) > 0 && fs !== 'strip' ? ` + รัดรอบ ${g.tieBar}` : ''}`;
    let dims = `<text x="12" y="18" font-weight="700" fill="#0ea5e9">${esc(g.name || 'F1')} · ${esc(spec)}</text>`
      + `<line x1="${tLineX.toFixed(1)}" y1="${tTop.y.toFixed(1)}" x2="${tLineX.toFixed(1)}" y2="${tBot.y.toFixed(1)}" stroke="var(--muted)" stroke-width="1"/>`
      + `<text x="${clamp(tLineX - 5, 76, VW - 76).toFixed(1)}" y="${clamp((tBot.y + tTop.y) / 2 + 4, 34, VH - 10).toFixed(1)}" text-anchor="end" class="${FFK === 't' || FFK === 't1' ? 'on' : ''}">${tLbl}</text>`;
    if (fs === 'circle') {
      let maxY = oy; for (const v of baseRing) { maxY = Math.max(maxY, P(v[0], v[1], 0).y) }
      dims += `<text x="${clamp(ox, 60, VW - 60).toFixed(1)}" y="${clamp(maxY + 16, 36, VH - 8).toFixed(1)}" text-anchor="middle" class="${FFK === 'W' ? 'on' : ''}">Ø ${W.toFixed(2)} ม.</text>`;
    } else if (fs === 'tri') {
      const edges = ch > 1e-6 ? [[baseRing[0], baseRing[1]], [baseRing[2], baseRing[3]], [baseRing[4], baseRing[5]]] : [[baseRing[0], baseRing[1]], [baseRing[1], baseRing[2]], [baseRing[2], baseRing[0]]];
      let best = edges[0], bestY = -1e9;
      for (const [a, b] of edges) { const my = (P(a[0], a[1], 0).y + P(b[0], b[1], 0).y) / 2; if (my > bestY) { bestY = my; best = [a, b] } }
      const p1 = P(best[0][0], best[0][1], 0), p2 = P(best[1][0], best[1][1], 0), [lx, ly] = outPos((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, 15);
      dims += `<text x="${clamp(lx, 92, VW - 92).toFixed(1)}" y="${clamp(ly, 36, VH - 8).toFixed(1)}" text-anchor="middle" class="${FFK === 'W' || FFK === 'ch' ? 'on' : ''}">ด้าน ${W.toFixed(2)} ม. (ตัดมุม ${ch.toFixed(2)})</text>`;
    } else {
      const wE1 = [P(-hw, -hl, 0), P(hw, -hl, 0)], wE2 = [P(-hw, hl, 0), P(hw, hl, 0)];
      const wE = (wE1[0].y + wE1[1].y) >= (wE2[0].y + wE2[1].y) ? wE1 : wE2;
      const lE1 = [P(-hw, -hl, 0), P(-hw, hl, 0)], lE2 = [P(hw, -hl, 0), P(hw, hl, 0)];
      const lE = (lE1[0].y + lE1[1].y) >= (lE2[0].y + lE2[1].y) ? lE1 : lE2;
      const [wx, wy] = outPos((wE[0].x + wE[1].x) / 2, (wE[0].y + wE[1].y) / 2, 15);
      let [lx, ly] = outPos((lE[0].x + lE[1].x) / 2, (lE[0].y + lE[1].y) / 2, 15);
      if (Math.abs(wx - lx) < 78 && Math.abs(wy - ly) < 18) ly += ly >= oy ? 16 : -16;
      const lTxt = fs === 'strip' && L > Lvis + 1e-6 ? `L ${L.toFixed(2)} ม. (ช่วงตัด)` : `L ${L.toFixed(2)} ม.`;
      dims += `<text x="${clamp(wx, 48, VW - 48).toFixed(1)}" y="${clamp(wy, 36, VH - 8).toFixed(1)}" text-anchor="middle" class="${FFK === 'W' ? 'on' : ''}">W ${W.toFixed(2)} ม.</text><text x="${clamp(lx, 58, VW - 58).toFixed(1)}" y="${clamp(ly, 36, VH - 8).toFixed(1)}" text-anchor="middle" class="${FFK === 'L' ? 'on' : ''}">${lTxt}</text>`;
    }
    return `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="ภาพ 3 มิติ ไอโซเมทริกการเสริมเหล็กฐานราก">${back}${barsSvg}${front}${dims}</svg>`;
  }
  const fHas = (g, r, k) => {
    const fs = g.fshape || 'rect';
    if (k === 'bar') return r.mainLen > 0;
    if (k === 'tieBar' || k === 'tieN' || k === 'tieH') return num(g.tieN) > 0 && fs !== 'strip';
    if (k === 'pileN') return g.ftype === 'pile' && num(g.pileN) > 0;
    if (k === 'layers') return fs === 'comb' && Number(g.layers) === 2;
    return num(g[k]) > 0;
  };
  function footPlanSvg(g, r) {
    const fs = g.fshape || 'rect', W = Math.max(num(g.W), 0.3), L = fs === 'circle' || fs === 'tri' ? W : Math.max(num(g.L), 0.3);
    const done = (...ks) => ks.some(k => fHas(g, r, k)) ? ' done' : '';
    const on = (...ks) => Boolean(FFK) && ks.includes(FFK) ? ' on' : '';
    const cls = (...ks) => done(...ks) + on(...ks);
    const OX = 168, OY = 106, Lshow = fs === 'strip' ? Math.min(L, W * 2.4) : L, sc = Math.min(170 / W, 130 / Lshow);
    const pw = W * sc, pl = Lshow * sc, x0 = OX - pw / 2, y0 = OY - pl / 2;
    const hasTie = num(g.tieN) > 0 && fs !== 'strip';
    let shapeSvg = '', topDim = `<path class="dl${cls('W')}" d="M${x0} 22H${x0 + pw}M${x0} 17v10M${x0 + pw} 17v10"/><text class="${cls('W')}" x="${OX}" y="14" text-anchor="middle">กว้าง ${W.toFixed(2)} ม.</text>`, leftDim = `<path class="dl${cls('L')}" d="M${x0 - 18} ${y0}V${y0 + pl}M${x0 - 24} ${y0}H${x0 - 12}M${x0 - 24} ${y0 + pl}H${x0 - 12}"/><text class="${cls('L')}" x="${x0 - 28}" y="${OY - 4}" text-anchor="end">ยาว</text><text class="${cls('L')}" x="${x0 - 28}" y="${OY + 11}" text-anchor="end">${L.toFixed(2)} ม.${fs === 'strip' && L > Lshow + 1e-6 ? ' (ตัด)' : ''}</text>`;
    if (fs === 'circle') {
      const R = pw / 2, cntP = Math.min(Math.max(r.cntW || 4, 3), 8), Ri = Math.max(8, R - 9);
      shapeSvg = `<circle class="sp${cls('W')}" cx="${OX}" cy="${OY}" r="${R}"/>`
        + (hasTie ? `<circle class="dl${cls('tieBar', 'tieN', 'C')}" cx="${OX}" cy="${OY}" r="${Ri}"/>` : `<circle class="ld" cx="${OX}" cy="${OY}" r="${Ri}"/>`);
      for (let i = 0; i < cntP; i++) {
        const d = -1 + 2 * (i + 0.5) / cntP, h2 = Math.sqrt(Math.max(0.05, 1 - d * d)) * Ri;
        shapeSvg += `<line class="dl${cls('bar', 'sp', 'nx', 'ny')}" x1="${(OX + d * Ri).toFixed(1)}" y1="${(OY - h2).toFixed(1)}" x2="${(OX + d * Ri).toFixed(1)}" y2="${(OY + h2).toFixed(1)}"/><line class="dl${cls('bar', 'sp', 'nx', 'ny')}" x1="${(OX - h2).toFixed(1)}" y1="${(OY + d * Ri).toFixed(1)}" x2="${(OX + h2).toFixed(1)}" y2="${(OY + d * Ri).toFixed(1)}"/>`;
      }
      shapeSvg += `<rect class="sp" x="${OX - 14}" y="${OY - 14}" width="28" height="28"/>`;
      topDim = `<path class="dl${cls('W')}" d="M${OX - R} 22H${OX + R}M${OX - R} 17v10M${OX + R} 17v10"/><text class="${cls('W')}" x="${OX}" y="14" text-anchor="middle">Ø ${W.toFixed(2)} ม.</text>`;
      leftDim = '';
    } else if (fs === 'tri') {
      const rawPts = triPts(W, num(g.ch));
      const ys = rawPts.map(q => q[1]), yMin = Math.min(...ys), yMax = Math.max(...ys), yMid = (yMin + yMax) / 2;
      const scT = Math.min(168 / W, 130 / Math.max(0.2, yMax - yMin));
      const mapPt = ([px, py]) => `${(OX + px * scT).toFixed(1)},${(OY - (py - yMid) * scT).toFixed(1)}`;
      const pts = rawPts.map(mapPt).join(' ');
      const ipPts = triInset(W, num(g.ch), Math.min(Math.max(num(g.C), 0.04), W * 0.12));
      const ip = ipPts ? ipPts.map(mapPt).join(' ') : '';
      const bars3 = triBarSegments(W, num(g.ch), Math.min(Math.max(num(g.C), 0.04), W * 0.12), Math.min(Math.max(r.cntW || 3, 2), 6));
      const barLines = bars3.map(sg => `<line class="dl${cls('bar', 'sp', 'nx', 'ny')}" x1="${(OX + sg.a[0] * scT).toFixed(1)}" y1="${(OY - (sg.a[1] - yMid) * scT).toFixed(1)}" x2="${(OX + sg.b[0] * scT).toFixed(1)}" y2="${(OY - (sg.b[1] - yMid) * scT).toFixed(1)}"/>`).join('');
      const rP = Math.max(0.14, (W / Math.sqrt(3) - num(g.ch) * Math.sqrt(3) / 2) * 0.55);
      const pPs = [[0, rP], [-rP * 0.866, -rP * 0.5], [rP * 0.866, -rP * 0.5]].map(([px, py]) => `<circle class="sp${cls('pileN')}" cx="${(OX + px * scT).toFixed(1)}" cy="${(OY - (py - yMid) * scT).toFixed(1)}" r="10"/>`).join('');
      shapeSvg = `<polygon class="sp${cls('W', 'ch')}" points="${pts}"/>${ip ? `<polygon class="${hasTie ? `dl${cls('tieBar', 'tieN', 'C')}` : 'ld'}" points="${ip}"/>` : ''}${barLines}${pPs}<rect class="sp" x="${OX - 13}" y="${(OY + yMid * scT - 13).toFixed(1)}" width="26" height="26"/>`;
      topDim = `<text class="${cls('W', 'ch')}" x="${OX}" y="16" text-anchor="middle">ด้าน ${W.toFixed(2)} ม. · ตัดมุม ${num(g.ch).toFixed(2)} ม.</text>`;
      leftDim = '';
    } else {
      shapeSvg = `<rect class="sp${cls('W', 'L')}" x="${x0}" y="${y0}" width="${pw}" height="${pl}"/>`
        + (hasTie ? `<rect class="dl${cls('tieBar', 'tieN', 'C')}" x="${x0 + 9}" y="${y0 + 9}" width="${Math.max(10, pw - 18)}" height="${Math.max(10, pl - 18)}" rx="2"/>` : `<rect class="ld" x="${x0 + 9}" y="${y0 + 9}" width="${Math.max(10, pw - 18)}" height="${Math.max(10, pl - 18)}" rx="2"/>`);
      const nxP = fs === 'strip' ? Math.min(Math.max(r.cntL || 2, 2), 6) : Math.min(Math.max(r.cntL || 4, 2), 8);
      const nyP = fs === 'strip' ? Math.min(Math.max(r.cntW || 5, 3), 9) : Math.min(Math.max(r.cntW || 4, 2), 8);
      for (let i = 0; i < nxP; i++) { const x = nxP === 1 ? OX : x0 + 16 + (pw - 32) * i / (nxP - 1); shapeSvg += `<line class="dl${cls('bar', 'sp', 'nx', 'ny', 'longN')}" x1="${x.toFixed(1)}" y1="${y0 + 11}" x2="${x.toFixed(1)}" y2="${y0 + pl - 11}"/>` }
      for (let i = 0; i < nyP; i++) { const y = nyP === 1 ? OY : y0 + 16 + (pl - 32) * i / (nyP - 1); shapeSvg += `<line class="dl${cls('bar', 'sp', 'nx', 'ny', 'layers')}" x1="${x0 + 11}" y1="${y.toFixed(1)}" x2="${x0 + pw - 11}" y2="${y.toFixed(1)}"/>` }
      if (fs === 'trap') {
        const tws = Math.min(pw - 16, Math.max(24, num(g.tw) * sc)), tls = Math.min(pl - 16, Math.max(24, num(g.tl) * sc));
        const tx = OX - tws / 2, ty = OY - tls / 2;
        shapeSvg += `<line class="ld" x1="${x0}" y1="${y0}" x2="${tx}" y2="${ty}"/><line class="ld" x1="${x0 + pw}" y1="${y0}" x2="${tx + tws}" y2="${ty}"/><line class="ld" x1="${x0}" y1="${y0 + pl}" x2="${tx}" y2="${ty + tls}"/><line class="ld" x1="${x0 + pw}" y1="${y0 + pl}" x2="${tx + tws}" y2="${ty + tls}"/><rect class="sp${cls('tw', 'tl')}" x="${tx}" y="${ty}" width="${tws}" height="${tls}"/>`;
      } else if (fs === 'comb') {
        if (L >= W) {
          const off = Math.min(pl * 0.28, Math.max(20, num(g.colSp) / 2 * sc));
          shapeSvg += `<rect class="sp${cls('colSp')}" x="${OX - 14}" y="${OY - off - 12}" width="28" height="24"/><rect class="sp${cls('colSp')}" x="${OX - 14}" y="${OY + off - 12}" width="28" height="24"/><line class="ld${cls('colSp')}" x1="${OX}" y1="${OY - off}" x2="${OX}" y2="${OY + off}"/><text class="${cls('colSp')}" x="${OX + 18}" y="${OY + 4}" font-size="10">${num(g.colSp).toFixed(2)}</text>`;
        } else {
          const off = Math.min(pw * 0.28, Math.max(20, num(g.colSp) / 2 * sc));
          shapeSvg += `<rect class="sp${cls('colSp')}" x="${OX - off - 14}" y="${OY - 12}" width="28" height="24"/><rect class="sp${cls('colSp')}" x="${OX + off - 14}" y="${OY - 12}" width="28" height="24"/><line class="ld${cls('colSp')}" x1="${OX - off}" y1="${OY}" x2="${OX + off}" y2="${OY}"/><text class="${cls('colSp')}" x="${OX}" y="${OY - 16}" text-anchor="middle" font-size="10">${num(g.colSp).toFixed(2)}</text>`;
        }
      } else if (fs === 'strip') {
        shapeSvg += `<rect class="sp" x="${OX - 10}" y="${y0}" width="20" height="${pl}"/>`;
      } else {
        shapeSvg += `<rect class="sp" x="${OX - 15}" y="${OY - 13}" width="30" height="26"/>`;
      }
    }
    const info = `<text class="${cls('bar', 'sp', 'nx', 'ny')}" x="276" y="48">เหล็กเสริมตะแกรง:</text><text class="${cls('bar', 'sp', 'nx', 'ny', 'layers', 'longN')}" x="276" y="65">${esc(r.barSummary || '-')}</text><text class="${cls('bar', 'W', 'L', 'sp', 'nx', 'ny')}" x="276" y="82">รวมยาว ${f(r.mainLen)} ม.</text><text class="${cls('tieBar', 'tieN', 'tieH')}" x="276" y="108">${hasTie ? `รัดรอบ ${g.tieBar}: ${f(r.tieCut)} ม.` : 'ไม่ใส่เหล็กรัดรอบ'}</text><text class="${cls('W', 'L', 't', 'fl')}" x="276" y="134">ไม้แบบ &amp; ไม้คร่าว:</text><text class="${cls('W', 'L', 't', 't1')}" x="276" y="151">ไม้แบบ ${f(r.formArea)} ตร.ม.</text><text class="${cls('W', 'L', 't', 'fl')}" x="276" y="168">ไม้คร่าว (${r.pct}%) ${f(r.batten)} ลบ.ฟ.</text><text class="${cls('n')}" x="${OX}" y="204" text-anchor="middle">${esc(g.name || 'F1')} · ทั้งหมด ${r.n} ฐานราก</text>`;
    return `<svg viewBox="0 0 450 222" role="img" aria-label="แปลนฐานราก">${shapeSvg}${topDim}${leftDim}${info}</svg>`;
  }
  function fFigUpdate() {
    const g = FD.find(x => x.id == FFID) || FD[0]; if (!g) return;
    const r = footCompute(g), d2 = v => { const n = num(v); return n > 0 ? n.toFixed(2) : '' };
    const n = r.n, fs = r.fs;
    const spec = g.mode === 'spacing' ? `${g.bar} @ ${d2(g.sp) || '?'}` : `${r.barSummary} ${g.bar}`;
    const isoSvg = footIsoSvg(g, r), planSvg = footPlanSvg(g, r), concLbl = FISO.conc ? 'ซ่อนเนื้อคอนกรีต' : 'แสดงเนื้อคอนกรีต';
    document.querySelectorAll('#foot-preview [data-iso-stage], #preview-dialog[data-mode="foot"] [data-iso-stage]').forEach(st => { st.innerHTML = isoSvg });
    document.querySelectorAll('#foot-preview [data-plan-stage], #preview-dialog[data-mode="foot"] [data-plan-stage]').forEach(st => { st.innerHTML = planSvg });
    document.querySelectorAll('#foot-preview [data-iso="conc"], #preview-dialog[data-mode="foot"] [data-iso="conc"]').forEach(b => { b.textContent = concLbl });
    const dims = {
      sec: {
        title: `${g.name || 'F1'}${n > 0 ? ` (${n} ฐานราก)` : ''}`,
        t: d2(g.t) ? `${d2(g.t)} ม.` : 'หนา t',
        t1: d2(g.t1) ? `t₁ ${d2(g.t1)}` : 't₁',
        top: `แท่นบน ${d2(g.tw) || '?'}×${d2(g.tl) || '?'} ม.`,
        colSp: d2(g.colSp) ? `ระยะ 2 เสา ${d2(g.colSp)} ม.` : 'ระยะ 2 เสา',
        layers: r.layers === 2 ? 'ตะแกรง 2 ชั้น (ล่าง+บน)' : 'ตะแกรง 1 ชั้น (ล่าง)',
        rebar: spec,
        ch: `C=${num(g.C).toFixed(3).replace(/0$/, '')} · H=${d2(g.H) || '?'} ม.`,
        lean: d2(g.lean) ? `คอนกรีตหยาบ ${d2(g.lean)} ม.` : 'คอนกรีตหยาบ',
        sand: d2(g.sand) ? `ทราย ${d2(g.sand)} ม. (+25%)` : 'ทรายหยาบ (+25%)',
        wl: footSizeLabel(g),
        cut: r.lenW > 0 ? `ตัดยาว/ท่อน: ${f(r.lenW)}${Math.abs(r.lenW - r.lenL) > 1e-4 ? ` / ${f(r.lenL)}` : ''} ม.` : '',
        tie: num(g.tieN) > 0 && fs !== 'strip' ? `รัดรอบ ${g.tieBar} (${Math.round(num(g.tieN))} ท่อน)` : 'ไม่ใส่เหล็กรัดรอบ',
        pile: g.ftype === 'pile' && num(g.pileN) > 0 ? `เข็ม ${Math.round(num(g.pileN))} ต้น/ฐาน` : 'ฐานรากแผ่'
      }
    };
    document.querySelectorAll('#foot-preview [data-dim], #preview-dialog[data-mode="foot"] [data-dim]').forEach(el => {
      const figBox = el.closest('[data-fig]'); if (!figBox) return;
      const t = figBox.dataset.fig, k = el.dataset.dim;
      if (dims[t] && k in dims[t]) el.textContent = dims[t][k];
    });
    document.querySelectorAll('#foot-preview [data-top-layer], #preview-dialog[data-mode="foot"] [data-top-layer]').forEach(el => {
      el.style.display = r.layers === 2 ? '' : 'none';
    });
    document.querySelectorAll('#foot-preview [data-h], #preview-dialog[data-mode="foot"] [data-h]').forEach(el => {
      const figBox = el.closest('[data-fig]'); if (!figBox) return;
      const ks = el.dataset.h.split(',');
      el.classList.toggle('done', ks.some(k => fHas(g, r, k)));
      el.classList.toggle('on', Boolean(FFK) && ks.includes(FFK));
    });
    $("foot-fig-name").textContent = g.name || '';
  }
  function footShow() {
    const g = FD.find(x => x.id == FFID) || FD[0]; if (!g) return;
    const r = footCompute(g), w = footWarnings(g);
    const icAlert = CEP.icons?.svg ? CEP.icons.svg('alert', 15) : '';
    const icInfo = CEP.icons?.svg ? CEP.icons.svg('info', 15) : '';
    $("fwarn").innerHTML = w.errors.map(t => `<p class="warn-line">${icAlert}<span>${esc(t)}</span></p>`).join('') + w.notes.map(t => `<p class="warn-info warn-line">${icInfo}<span>${esc(t)}</span></p>`).join('');
    let h = `<table><tbody>${r.items.map(it => `<tr><td>${esc(it.item)}${it.hint ? ` <span class="sub" style="font-size:.82rem">(${esc(it.hint)})</span>` : ''}</td><td class="n">${f(it.qty)} ${esc(it.unit)}</td></tr>`).join('')}</tbody></table>`;
    if (FD.length > 1) {
      const T = {}; let totalN = 0;
      for (const fg of FD) {
        totalN += Math.max(0, Math.round(num(fg.n)));
        footCompute(fg).items.forEach(it => { (T[it.item] = T[it.item] || { q: 0, u: it.unit }).q += it.qty });
      }
      h += `<h2 style="font-size:1rem;margin:14px 0 4px">รวมทุกฐานราก (${FD.length} แบบ · รวม ${totalN} ฐาน)</h2><table><tbody>${Object.keys(T).map(k => `<tr><td>${esc(k)}</td><td class="n">${f(T[k].q)} ${esc(T[k].u)}</td></tr>`).join('')}</tbody></table>`;
    }
    $("fres").innerHTML = h;
    $("fref").textContent = FOOT_EX[g.example]?.ref || '';
    S.footings = FD; persist(); fFigUpdate();
  }
  const fIn = (k, label, v, ph = '0.00', isInt = false) => `<div><label>${label}</label><input data-fk="${k}"${isInt ? ' data-int="1"' : ''} type="number" min="0" step="${isInt ? '1' : 'any'}" value="${esc(v)}" placeholder="${ph}" aria-label="${esc(label)}"></div>`;
  const fSel = (k, label, v, opts) => `<div><label>${label}</label><select data-fk="${k}">${opts.map(([a, b]) => `<option value="${a}"${String(a) === String(v) ? ' selected' : ''}>${b}</option>`).join('')}</select></div>`;
  function drawFoot() {
    const g = FD.find(x => x.id == FFID) || FD[0]; FFID = g.id;
    const fs = g.fshape || 'rect', pct = FLOOR_PCT[Number(g.fl) || 1] || 80;
    const tabs = `<div class="tools" style="margin:10px 0 0">${FD.map(x => `<button type="button" data-foottab="${x.id}"${x.id === g.id ? ' class="primary"' : ''}>${esc(x.name || 'ฐานราก')}</button>`).join('')}<button type="button" id="fAddTab">+ เพิ่มชนิดฐานราก</button></div>`;
    const delBtn = FD.length > 1 ? ` <button class="del" data-footdel="${g.id}" type="button">ลบ</button>` : '';
    let dimFields = '';
    if (fs === 'circle') dimFields = fIn('W', 'เส้นผ่านศูนย์กลาง Ø (ม.)', g.W) + fIn('t', 'ความหนาฐานราก t (ม.)', g.t);
    else if (fs === 'tri') dimFields = fIn('W', 'ความยาวด้านสามเหลี่ยม (ม.)', g.W) + fIn('ch', 'ความยาวด้านตัดมุม (ม.)', g.ch, '0.45') + fIn('t', 'ความหนาฐานราก t (ม.)', g.t);
    else if (fs === 'trap') dimFields = fIn('W', 'กว้างฐานล่าง W (ม.)', g.W) + fIn('L', 'ยาวฐานล่าง L (ม.)', g.L) + fIn('t1', 'หนาขอบตั้ง t₁ (ม.)', g.t1, '0.20') + fIn('t', 'หนารวมตรงเสา t (ม.)', g.t, '0.45') + fIn('tw', 'แท่นบนกว้าง tw (ม.)', g.tw, '0.45') + fIn('tl', 'แท่นบนยาว tl (ม.)', g.tl, '0.45');
    else if (fs === 'comb') dimFields = fIn('W', 'กว้างฐานราก W (ม.)', g.W) + fIn('L', 'ยาวฐานราก L (ม.)', g.L) + fIn('t', 'ความหนาฐานราก t (ม.)', g.t) + fIn('colSp', 'ระยะห่างศูนย์กลาง 2 เสา (ม.)', g.colSp, '1.80');
    else if (fs === 'strip') dimFields = fIn('W', 'กว้างฐานตีนเป็ด W (ม.)', g.W) + fIn('L', 'ความยาวต่อเนื่องรวม L (ม.)', g.L, '10.00') + fIn('t', 'ความหนาฐานราก t (ม.)', g.t);
    else dimFields = fIn('W', 'กว้างฐานราก W (ม.)', g.W) + fIn('L', 'ยาวฐานราก L (ม.)', g.L) + fIn('t', 'ความหนาฐานราก t (ม.)', g.t);
    const pileFields = g.ftype === 'pile' ? `<div><label>รายละเอียดเสาเข็ม</label><input data-fk="pileDesc" value="${esc(g.pileDesc)}" placeholder="เช่น เข็มไอ 0.26×0.26 ม."></div>${fIn('pileN', 'จำนวนเสาเข็มต่อ 1 ฐาน', g.pileN, '1', true)}` : '';
    let rebarModeFields = '';
    if (fs === 'strip') rebarModeFields = (g.mode === 'spacing' ? fIn('sp', 'ระยะห่างเหล็กขวาง @ (ม.)', g.sp, '0.20') : fIn('nx', 'จำนวนเหล็กขวาง (ท่อน)', g.nx, '51', true)) + fIn('longN', 'จำนวนเหล็กตามยาว (เส้น)', g.longN, '4', true);
    else if (fs === 'tri' || fs === 'circle') rebarModeFields = g.mode === 'spacing' ? fIn('sp', 'ระยะห่างเหล็ก @ (ม.)', g.sp, '0.20') : fIn('nx', fs === 'tri' ? 'จำนวนท่อนต่อ 1 ทิศทาง' : 'จำนวนท่อนต่อ 1 แกน', g.nx, '4', true);
    else rebarModeFields = g.mode === 'spacing' ? fIn('sp', 'ระยะห่างเหล็ก @ (ม.)', g.sp, '0.20') : fIn('nx', 'จำนวนเหล็กด้านกว้าง (ท่อน)', g.nx, '6', true) + fIn('ny', 'จำนวนเหล็กด้านยาว (ท่อน)', g.ny, '6', true);
    const combLayers = fs === 'comb' ? fSel('layers', 'จำนวนชั้นเหล็กตะแกรง', g.layers, [['1', '1 ชั้น (ล่างอย่างเดียว)'], ['2', '2 ชั้น (ล่าง + บน — แนะนำ)']]) : '';
    const showTie = fs !== 'strip' && (g.shape === 'bent' || g.ftype === 'pile' || num(g.tieN) > 0);
    const tieFields = showTie ? fSel('tieBar', 'ขนาดเหล็กรัดรอบ', g.tieBar, TIE_BARS.map(b => [b, b])) + fIn('tieN', 'จำนวนเหล็กรัดรอบ/ฐาน', g.tieN, '1', true) + fIn('tieH', 'H งอปลายรัดรอบ (ม.)', g.tieH, '0.08') : '';
    $("fbody").innerHTML = `${tabs}<div class="gh">1) รูปทรง ข้อมูลทั่วไป และขนาดฐานราก ${esc(g.name)}${delBtn}</div><p class="gh-hint"><b>คำแนะนำ:</b> เลือกรูปทรงฐานรากที่ต้องการ แล้วกรอกขนาดและจำนวนฐานรากจากแบบแปลนและแบบขยาย</p><div class="grid"><div><label>ชื่อ/รหัสฐานราก</label><input data-fk="name" value="${esc(g.name)}" placeholder="เช่น F1"></div>${fSel('fshape', 'รูปทรงฐานราก', fs, FOOT_SHAPES)}${fSel('ftype', 'ชนิดฐานราก', g.ftype, [['shallow', 'ฐานรากแผ่ (Shallow)'], ['pile', 'ฐานรากเสาเข็ม (Piled)']])}${fSel('fl', 'จำนวนชั้นอาคาร', g.fl, [['1', '1 ชั้น (ไม้แบบ 80%)'], ['2', '2 ชั้น (ไม้แบบ 70%)'], ['3', '3 ชั้น (ไม้แบบ 60%)'], ['4', '4 ชั้นขึ้นไป (ไม้แบบ 50%)']])}<div><label>ร้อยละใช้ไม้แบบ (%)<span class="std-pill">มาตรฐาน</span></label><input type="number" value="${pct}" readonly title="เกณฑ์กรมบัญชีกลางตามจำนวนชั้นอาคาร"></div>${dimFields}${fIn('n', 'จำนวนฐานราก', g.n, '1', true)}${fIn('sand', 'ทรายหยาบหนา (ม.)', g.sand)}<div><label>เผื่อบดอัดทราย (%)<span class="std-pill">มาตรฐาน</span></label><input type="number" value="25" readonly title="ทรายหยาบอัดแน่นรองก้นหลุมเผื่อ 25%"></div>${fIn('lean', 'คอนกรีตหยาบหนา (ม.)', g.lean)}${pileFields}</div><div class="gh">2) เหล็กเสริมคอนกรีตฐานราก (ตะแกรง + เหล็กรัดรอบ)</div><p class="gh-hint"><b>ไม่งอขึ้น:</b> ตัดยาว = A − 2C + 2H · <b>งอขึ้นปากตะกร้อ:</b> ตัดยาว = A + 2B + 2H (สำหรับฐานรากหนาหรือฐานรากเสาเข็ม)</p><div class="grid">${fSel('shape', 'รูปแบบเหล็กตะแกรง', g.shape, [['flat', 'ไม่งอขึ้นตามความหนา (A−2C+2H)'], ['bent', 'งอขึ้นปากตะกร้อ (A+2B+2H)']])}${fSel('bar', 'ขนาดเหล็กตะแกรง (DB / RB)', g.bar, FOOT_BARS.map(b => [b, b]))}${combLayers}${fSel('mode', 'วิธีกำหนดจำนวนท่อน', g.mode, [['spacing', 'ตามระยะห่าง @ (ม.)'], ['count', 'ระบุจำนวนท่อนตรงๆ (เช่น 6+6)']])}${rebarModeFields}${fIn('C', 'C ระยะคอนกรีตหุ้มเหล็ก (ม.)', g.C, '0.075')}${fIn('H', 'H ระยะงอปลาย (ม.)', g.H, '0.19')}${tieFields}</div>`;
    $("fnote").textContent = 'เกณฑ์กรมบัญชีกลาง: ทรายเผื่อบดอัด 25% · ไม้แบบ 1–4 ชั้น = 80/70/60/50% · ไม้คร่าว 30% · ตะปู 0.25 กก./ตร.ม. · ระยะหุ้มฐานราก 7.5 ซม. (0.075 ม.) · ลวดผูกเหล็ก 30 กก./ตัน (× 0.03)';
    const secSvg = fs === 'trap' ? FOOT_SEC_TRAP : fs === 'comb' ? FOOT_SEC_COMB : (g.shape === 'bent' ? FOOT_SEC_BENT : FOOT_SEC_FLAT);
    $("ffigbox").innerHTML = FOOT_ISO_CARD + secSvg + FOOT_PLAN_CARD;
    footShow();
  }
  const SHAPE_EX_MAP = { tri: 't_tri', trap: 't_trap', comb: 't_comb', strip: 't_strip', circle: 't_circ', rect: 'e41' };
  const shapeDefault = g => FOOT_EX[g.example && FOOT_EX[g.example] ? g.example : (SHAPE_EX_MAP[g.fshape] || 'e41')];
  function syncFoots(list) {
    for (const g of list) {
      const w = footWarnings(g);
      if (w.errors.length) { say(`ฐานราก ${g.name || 'นี้'}: ${w.errors[0]}`); return }
    }
    const scope = new Set(list.map(g => g.id));
    const reps = new Map();
    const prev = new Map(S.rows.filter(r => r.source && r.source.footKey).map(r => [r.source.footKey, r]));
    for (const g of list) {
      const r = footCompute(g), sz = footSizeLabel(g);
      const ctx = `ฐานราก ${r.nm} (${g.ftype === 'pile' ? 'เสาเข็ม' : 'ฐานรากแผ่'}) · ${sz} หนา ${f(num(g.t))} ม. · ${r.n} ฐาน`;
      for (const it of r.items) {
        const q = r2s(it.qty); if (q <= 0) continue;
        const footKey = `${g.id}:${it.key}`, old = prev.get(footKey);
        const defaultName = `${it.item} ${r.nm} (${sz})`;
        const name = old && old.name !== old.source.defaultName ? old.name : defaultName;
        reps.set(footKey, { id: old?.id ?? nextUid(), cat: 'งานฐานราก', name, unit: it.unit, qty: q, mat: old?.mat ?? it.mat, lab: old?.lab ?? it.lab, source: { footId: g.id, footKey, defaultName, context: ctx, steps: it.steps } });
      }
    }
    if (!reps.size) { say('กรอกขนาดและจำนวนฐานรากก่อนส่งลงตาราง'); return }
    const rows = []; let upd = 0;
    for (const row of S.rows) {
      if (!scope.has(row.source?.footId)) { rows.push(row); continue }
      const fk = row.source.footKey;
      if (reps.has(fk)) { rows.push(reps.get(fk)); reps.delete(fk); upd++ }
    }
    const added = reps.size;
    S.rows = [...rows, ...reps.values()];
    render(); say(`ส่งงานฐานรากแล้ว · เพิ่ม ${added} รายการ · อัปเดต ${upd} รายการ`);
  }

  function init() {
    {
      let isoDrag = null;
      const isoAct = b => {
        const a = b.dataset.iso; if (!a) return;
        if (a === 'reset') { FISO.yaw = 38; FISO.pitch = 28 }
        else if (a === 'rot') FISO.yaw = (FISO.yaw + 45) % 360;
        else if (a === 'top') { FISO.yaw = 35; FISO.pitch = 72 }
        else if (a === 'side') { FISO.yaw = 0; FISO.pitch = 10 }
        else if (a === 'conc') FISO.conc = !FISO.conc;
        fFigUpdate();
      };
      for (const box of [$("foot-preview"), $("preview-dialog")]) {
        box.addEventListener('click', e => { if (box === $("preview-dialog") && box.dataset.mode !== 'foot') return; const b = e.target.closest('[data-iso]'); if (b) isoAct(b) });
        box.addEventListener('pointerdown', e => {
          if (box === $("preview-dialog") && box.dataset.mode !== 'foot') return;
          const st = e.target.closest('[data-iso-stage]'); if (!st) return;
          isoDrag = { st, id: e.pointerId, x: e.clientX, y: e.clientY, yaw: FISO.yaw, pitch: FISO.pitch };
          st.classList.add('dragging'); st.setPointerCapture?.(e.pointerId);
        });
        box.addEventListener('pointermove', e => {
          if (!isoDrag || e.pointerId !== isoDrag.id) return;
          FISO.yaw = isoDrag.yaw - (e.clientX - isoDrag.x) * 0.55;
          FISO.pitch = Math.max(5, Math.min(82, isoDrag.pitch + (e.clientY - isoDrag.y) * 0.45));
          fFigUpdate();
        });
        const endDrag = e => { if (isoDrag && e.pointerId === isoDrag.id) { isoDrag.st.classList.remove('dragging'); isoDrag = null } };
        box.addEventListener('pointerup', endDrag);
        box.addEventListener('pointercancel', endDrag);
      }
    }
    $("footCard").addEventListener('input', e => {
      const el = e.target, k = el.dataset.fk; if (!k || el.tagName === 'SELECT') return;
      const g = FD.find(x => x.id == FFID); if (!g) return;
      g[k] = el.value;
      if (k === 'name') { const tb = document.querySelector(`[data-foottab="${g.id}"]`); if (tb) tb.textContent = el.value || 'ฐานราก' }
      footShow();
    });
    $("footCard").addEventListener('change', e => {
      const el = e.target, k = el.dataset.fk; if (el.tagName !== 'SELECT' || !k) return;
      const g = FD.find(x => x.id == FFID); if (!g) return;
      g[k] = el.value;
      if (k === 'bar' && FOOT_HOOK[g.bar]) g.H = FOOT_HOOK[g.bar];
      if (k === 'tieBar' && TIE_HOOK[g.tieBar]) g.tieH = TIE_HOOK[g.tieBar];
      if (k === 'ftype' && g.ftype === 'pile') { g.shape = 'bent'; if (!num(g.pileN)) g.pileN = 1; if (!num(g.tieN)) g.tieN = 1 }
      if (k === 'fshape') {
        if (g.fshape === 'tri') { g.ftype = 'pile'; g.pileN = 3; g.shape = 'bent'; if (!num(g.tieN)) g.tieN = 1; if (num(g.W) < 1) g.W = 1.8; g.ch = 0.45; g.t = 0.6 }
        else if (g.fshape === 'trap') { g.ftype = 'shallow'; g.shape = 'flat'; g.t1 = 0.2; g.t = 0.45; g.tw = 0.45; g.tl = 0.45 }
        else if (g.fshape === 'comb') { g.ftype = 'shallow'; g.shape = 'flat'; g.layers = 2; g.W = 1.4; g.L = 3.2; g.t = 0.4; g.colSp = 1.8 }
        else if (g.fshape === 'strip') { g.ftype = 'shallow'; g.shape = 'flat'; g.W = 0.8; g.L = 10; g.t = 0.25; g.longN = 4; g.n = 1 }
        else if (g.fshape === 'circle') { g.ftype = 'shallow'; g.shape = 'flat'; g.W = 1.6; g.t = 0.35 }
        else if (g.fshape === 'rect') { g.layers = 1; if (num(g.L) > 5 || num(g.W) < 0.4) { g.W = 1.5; g.L = 1.5; g.t = 0.25 } }
      }
      drawFoot();
    });
    $("fResetTab").onclick = () => {
      const idx = FD.findIndex(x => x.id == FFID); if (idx < 0) return;
      const cur = FD[idx];
      if (!confirm(`รีเซ็ตขนาดและข้อมูลของฐานราก ${cur.name || 'นี้'} กลับเป็นค่าเริ่มต้น?`)) return;
      const exKey = cur.example && FOOT_EX[cur.example] ? cur.example : (SHAPE_EX_MAP[cur.fshape] || 'e41');
      FD[idx] = newFoot({ ...shapeDefault(cur), id: cur.id, name: cur.name, example: exKey });
      FISO = { yaw: 38, pitch: 28, conc: true };
      drawFoot(); say(`รีเซ็ตฐานราก ${cur.name || 'นี้'} กลับเป็นค่าเริ่มต้นแล้ว`);
    };
    $("fReset").onclick = () => {
      if (!confirm('รีเซ็ตฐานรากทั้งหมดกลับเป็นค่าเริ่มต้น (ฐานราก F1)? รายการในตาราง BOQ ด้านล่างจะไม่ถูกลบ')) return;
      FD = [newFoot({ example: 'e41' })]; FFID = FD[0].id;
      FISO = { yaw: 38, pitch: 28, conc: true };
      drawFoot(); say('รีเซ็ตงานฐานรากทั้งหมดกลับเป็นค่าเริ่มต้นแล้ว');
    };
    $("footCard").addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'fAddTab') {
        const ng = newFoot({ name: uniqSoilName(FD, 'F' + (FD.length + 1)) });
        FD.push(ng); FFID = ng.id; drawFoot();
      } else if (b.dataset.foottab) { FFID = b.dataset.foottab; drawFoot() }
      else if (b.dataset.footdel) { FD = FD.filter(x => x.id != b.dataset.footdel); FFID = FD[0].id; drawFoot() }
    });
    $("fex").addEventListener('change', e => {
      const v = e.target.value; e.target.value = ''; if (!v || !FOOT_EX[v]) return;
      const ex = FOOT_EX[v];
      const ng = newFoot({ ...ex, name: uniqSoilName(FD, ex.name), example: v });
      FD.push(ng); FFID = ng.id; drawFoot();
      say(`เพิ่มแถบ ${ng.name} แล้ว`);
    });
    $("footCard").addEventListener('focusin', e => { const k = e.target.dataset && e.target.dataset.fk; if (!k) return; FFK = k; fFigUpdate() });
    $("footCard").addEventListener('focusout', () => { FFK = ''; fFigUpdate() });
    $("fAdd").onclick = () => { const g = FD.find(x => x.id == FFID); if (g) syncFoots([g]) };
    $("fAll").onclick = () => syncFoots(FD);
    drawFoot();
  }

  CEP.boq.footing = {
    init,
    footCompute,
    footWarnings,
    footIsoSvg,
    footPlanSvg,
    drawFoot,
    footShow,
    syncFoots
  };
})(window.CEP);
