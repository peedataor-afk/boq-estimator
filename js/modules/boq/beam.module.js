(function (CEP) {
  const { $, f, esc, num, r2, say } = CEP.core;
  const { S, nextUid, persist } = CEP.storage;
  const { HK, barMass, legacyMass, FLOOR_PCT, wt, hk } = CEP.boq.constants;
  const { render } = CEP.boq.core;

  const barFields = { td: 'DB', bd: 'DB', kd: 'DB', sd: 'DB', zd: 'RB' };
  // ช่องเหล็กหลัก/คอม้า/พิเศษ เลือกได้ทั้ง DB และ RB (ค่าเก็บเป็นรหัส เช่น "DB16" "RB9"; ค่าเก่าที่เป็นตัวเลขถือเป็น DB)
  const mixedBars = new Set(['td', 'bd', 'kd', 'sd']);
  const parseBar = (v, def = 'DB') => { const m = /^(DB|RB)(\d+)$/.exec(String(v)); return m ? { fam: m[1], size: +m[2] } : { fam: def, size: Number(v) } };
  function barSizeOptions(key, current) {
    const base = barFields[key], mixed = mixedBars.has(key), p = parseBar(current, base);
    const code = mixed ? p.fam + p.size : String(p.size);
    const known = Object.hasOwn(barMass[p.fam] || {}, p.size) && (mixed || p.fam === base);
    const opt = (fam, size) => { const val = mixed ? fam + size : String(size); return `<option value="${val}"${val === code ? ' selected' : ''}>${fam}${size}</option>` };
    let html = (mixed ? ['DB', 'RB'] : [base]).map(fam => { const o = Object.keys(barMass[fam]).map(s => opt(fam, s)).join(''); return mixed ? `<optgroup label="${fam === 'DB' ? 'DB เหล็กข้ออ้อย' : 'RB เหล็กกลม'}">${o}</optgroup>` : o }).join('');
    if (!known) {
      const valid = Number.isInteger(p.size) && p.size > 0;
      html = (valid ? `<option value="${code}" selected>${mixed ? p.fam : base}${p.size} · ค่าเดิม</option>` : '<option value="" selected disabled>เลือกขนาดเหล็ก</option>') + html;
    }
    return html;
  }
  const barDia = k => parseBar(bv(k)).size;
  const barCode = k => { const p = parseBar(bv(k)); return p.fam + p.size };
  const BF = [["g", "ข้อมูลคาน"], ["name", "ชื่อคาน", "B1", "text"], ["ref", "เลขที่แบบ / ตำแหน่ง", "", "text"], ["type", "ประเภทคาน", "B", [["GB", "GB คานคอดิน"], ["B", "B คานชั้นบน"], ["RB", "RB คานหลังคา"]]], ["b", "กว้าง (ม.)", .2], ["h", "ลึก (ม.)", .4], ["W", "W หน้าตัดเสา 1 ด้าน (ม.)", .2], ["C", "C ระยะหุ้มเหล็ก (ม.)", .03], ["fl", "เกณฑ์ไม้แบบตามจำนวนชั้นอาคาร", "custom", [["custom", "กำหนดเอง"], ["1", "อาคาร 1 ชั้น · 80%"], ["2", "อาคาร 2 ชั้น · 70%"], ["3", "อาคาร 3 ชั้น · 60%"], ["4", "อาคาร 4 ชั้นขึ้นไป · 50%"]]], ["pct", "ร้อยละการใช้ไม้แบบ (%)", 60],
  ["g", "เหล็กหลักและการจัดชั้น"], ["tn", "เหล็กหลักบนรวม (เส้น)", 3], ["td", "ขนาดเหล็กบน", 16], ["tn2", "แบ่งไปชั้นในด้านบน (เส้น)", 0], ["bn", "เหล็กหลักล่างรวม (เส้น)", 3], ["bd", "ขนาดเหล็กล่าง", 16], ["bn2", "แบ่งไปชั้นในด้านล่าง (เส้น)", 0], ["layerGap", "ระยะช่องว่างระหว่างชั้น (ม.)", .025],
  ["g", "เหล็กคอม้าและเหล็กเสริมพิเศษ"], ["kn", "เหล็กคอม้า (เส้น)", 0], ["kd", "ขนาดเหล็กคอม้า", 16], ["sn", "เหล็กเสริมพิเศษ (เส้น)", 2], ["sd", "ขนาดเหล็กพิเศษ", 12],
  ["sm", "ตำแหน่งเหล็กเสริมพิเศษ", "book", [["book", "ริมและกลางช่วงตามมาตรฐาน"], ["mid", "กลางคานด้านล่างตามสัดส่วน L"]]], ["sf", "สัดส่วนช่วง L (0.75 = 3/4L)", .75], ["sh", "ระยะงอเหล็กพิเศษกลางคานต่อปลาย (ม.)", 0],
  ["g", "เหล็กปลอก"], ["zd", "ขนาดปลอก RB (มม.)", 6], ["zs", "ระยะเรียงปลอก (ม.)", .2], ["zh", "ขางอต่อปลาย H (ม.)", .07], ["zf", "รูปปลอก", "plain", [["plain", "ปลอกปิด"], ["hooks", "ปลอกปิดมีขางอ"]]]];
  const BPH = { name: 'เช่น B1', ref: 'เช่น แบบ S-03 แกน A-B' };
  function beamFormField([key, label, initial, kind]) {
    if (key === 'g') return `<div class="gh">${label}</div>`;
    const id = `b_${key}`;
    const family = barFields[key];
    let control;
    if (family) control = `<select id="${id}">${barSizeOptions(key, initial)}</select>`;
    else if (Array.isArray(kind)) control = `<select id="${id}">${kind.map(([value, name]) => `<option value="${value}"${value === initial ? ' selected' : ''}>${name}</option>`).join('')}</select>`;
    else control = `<input id="${id}" type="${kind || 'number'}" ${kind ? '' : 'min="0" step="any"'} value="${initial}"${BPH[key] ? ` placeholder="${BPH[key]}"` : ''}>`;
    return `<div><label for="${id}">${label}</label>${control}</div>`;
  }
  let SRC = null; const BD = {}; BF.forEach(x => { if (x[0] !== "g") BD[x[0]] = x[2] });
  const bv = k => SRC ? (SRC[k] !== undefined ? SRC[k] : BD[k]) : $("b_" + k).value;
  const newBeamId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  const firstBeam = () => ({ id: newBeamId(), v: {}, sp: [{ L: 3.5, n: 13 }, { L: 3, n: 3 }], example: '' });
  const savedBeams = Array.isArray(S.beams) ? S.beams.filter(beam => beam && typeof beam.id === 'string' && beam.v && Array.isArray(beam.sp) && beam.sp.every(span => span && Number.isFinite(span.L) && Number.isFinite(span.n))) : [];
  let BM = savedBeams.length ? savedBeams : [firstBeam()];
  let cur = Math.max(0, BM.findIndex(beam => beam.id === S.activeBeam)), SP = BM[cur].sp;
  function saveBeams() {
    S.beams = BM; S.activeBeam = BM[cur].id;
    $("beam-sync-note").textContent = persist() ? "บันทึกร่างคานแล้ว · แก้คานแล้วส่งอีกครั้งเพื่ออัปเดตปริมาณใน BOQ" : "เบราว์เซอร์บันทึกร่างคานไม่ได้";
  }
  function setForm(v) {
    for (const key in BD) {
      const field = $('b_' + key), value = v[key] ?? BD[key];
      if (barFields[key]) field.innerHTML = barSizeOptions(key, value);
      else field.value = value;
    }
  }
  const drawTabs = () => { $("btabs").innerHTML = BM.map((b, i) => `<button data-t="${i}"${i === cur ? ' class="primary"' : ""}>${esc(b.v.name || BD.name)}</button>`).join("") + `<button data-t="new">+ เพิ่มคาน</button>` + (BM.length > 1 ? `<button class="del" data-t="del">ลบคานนี้</button>` : "") };
  function go() {
    const draft = BM[cur];
    setForm(draft.v); SP = draft.sp;
    activePreviewSpan = 0;
    $("bex").value = '';
    $("bref").textContent = EX[draft.example]?.ref || '';
    drawTabs(); drawSpans(); showBeam();
  }
  function beamOf(i) { SRC = BM[i].v; SP = BM[i].sp; try { return beam() } finally { SRC = null; SP = BM[cur].sp } }
  function agg() {
    if (BM.length < 2) return ""; const T = {}; let L = 0; BM.forEach((b, i) => { const r = beamOf(i); L += r.len; r.I.forEach(x => { (T[x[0]] = T[x[0]] || { q: 0, u: x[2] }).q += x[1] }) });
    return `<h2 style="font-size:1rem;margin:14px 0 4px">รวมทุกคาน (${BM.length} แบบ ยาวรวม ${f(L)} ม.)</h2><table><tbody>${Object.keys(T).map(k => `<tr><td>${k}</td><td class="n">${f(T[k].q)} ${T[k].u}</td></tr>`).join("")}</tbody></table>`
  }
  function drawSpans() { $("spans").innerHTML = SP.map((s, i) => `<div class="sprow"><div><label>ความยาวช่วง L (ม.)</label><input data-i="${i}" data-k="L" type="number" min="0" step="any" value="${s.L}"></div><div><label>จำนวนช่วง</label><input data-i="${i}" data-k="n" type="number" min="0" step="1" value="${s.n}"></div><button class="del" data-i="${i}" aria-label="ลบช่วงคาน">ลบ</button></div>`).join("") }
  function beam() {
    const g = k => num(bv(k)), b = g("b"), h = g("h"), W = g("W"), C = g("C"), ty = bv("type");
    const exact = value => String(Number(value.toPrecision(12)));
    const bars = new Map(), I = [];
    const len = SP.reduce((total, { L, n }) => total + L * n, 0);
    const add = (name, qty, unit, steps, hint = '') => I.push([name, qty, unit, 0, 0, hint, steps]);
    for (const [i, { L, n }] of SP.entries()) {
      if (!L || !n) continue;
      const addBar = (code, title, cut, count, formula) => {
        if (count <= 0) return;
        const length = cut * count * n;
        const group = bars.get(code) || { length: 0, steps: [] };
        group.length += length;
        group.steps.push(`ช่วงแถว ${i + 1} · ${title} · ${formula} = ${f(cut)} ม. ต่อชุด · ${f(cut)} × ${count} ชุด × ${n} ช่วง = ${f(length)} ม.`);
        bars.set(code, group);
      };
      for (const [count, size, title] of [['tn', 'td', 'เหล็กหลักบน'], ['bn', 'bd', 'เหล็กหลักล่าง']]) {
        const H = hk(barDia(size));
        addBar(barCode(size), title, Math.max(0, r2(L + W - 2 * C + 2 * H)), g(count), `${exact(L)} + ${W} − 2 × ${C} + 2 × ${H}`);
      }
      if (g('kn') > 0) {
        const B = Math.max(0, h - 2 * C), H = hk(barDia('kd')), diagonal = r2(B * Math.SQRT2);
        addBar(barCode('kd'), 'เหล็กคอม้า', Math.max(0, r2(L - 2 * B + W - 2 * C + 2 * H + 2 * diagonal)), g('kn'), `${exact(L)} − 2 × ${exact(B)} + ${W} − 2 × ${C} + 2 × ${H} + 2 × ${diagonal} (ขาคอม้า B = ${h} − 2 × ${C}; ระยะเฉียง = B × √2 ปัด 2 ตำแหน่ง)`);
      }
      if (g('sn') > 0) {
        if (bv('sm') === 'mid') {
          const fraction = g('sf'), hook = g('sh');
          addBar(barCode('sd'), 'เหล็กเสริมพิเศษกลางคานด้านล่าง', Math.max(0, r2(L * fraction + 2 * hook)), g('sn'), `${exact(L)} × ${exact(fraction)} + 2 × ${exact(hook)}`);
        } else {
          const H = hk(barDia('sd')), rim = Math.max(0, r2((L / 4 + W / 2 - C + 2 * H) * 2)), mid = Math.max(0, r2(2 * L / 3));
          addBar(barCode('sd'), 'เหล็กเสริมพิเศษ', Math.max(0, r2(rim + mid + 2 * H)), g('sn'), `ริมสองด้าน 2 × (${exact(L)} ÷ 4 + ${W} ÷ 2 − ${C} + 2 × ${H}) = ${f(rim)} · กลางช่วง ${f(mid)} จาก 2 × ${exact(L)} ÷ 3 · รวม ${f(rim)} + ${f(mid)} + 2 × ${H}`);
        }
      }
      if (g('zs') > 0) {
        const spacing = g('zs'), hook = g('zh'), count = Math.ceil(L / spacing + 1 - 1e-9);
        addBar('RB' + g('zd'), 'เหล็กปลอก', Math.max(0, r2((h + b) * 2 - 8 * C + 2 * hook)), count, `2 × (${h} + ${b}) − 8 × ${C} + 2 × ${hook} (จำนวนปลอกต่อช่วงปัดขึ้นจาก ${exact(L)} ÷ ${spacing} + 1)`);
      }
    }
    const lengths = SP.map(({ L, n }) => `${exact(L)} × ${n}`).join(' + ') || '0';
    const lengthStep = `ความยาวคานรวม = ${lengths} = ${exact(len)} ม. (L วัดศูนย์กลางเสาถึงศูนย์กลางเสา)`;
    const area = ty === 'GB' ? 2 * h * len : (b + 2 * h) * len;
    const areaStep = `พื้นที่ไม้แบบคาน = ${ty === 'GB' ? `2 × ${h}` : `(${b} + 2 × ${h})`} × ${exact(len)} = ${exact(area)} ตร.ม.`;
    add('คอนกรีตคาน', b * h * len, 'ลบ.ม.', [lengthStep, `กว้าง × ลึก × ยาวรวม = ${b} × ${h} × ${exact(len)} = ${exact(b * h * len)} ลบ.ม.`]);
    add('ไม้แบบคาน', area, 'ตร.ม.', [lengthStep, areaStep]);
    add('ไม้คร่าวยึดไม้แบบ', area * g('pct') / 100 * .3, 'ลบ.ฟ.', [areaStep, `${exact(area)} × (${g('pct')} ÷ 100) × 0.30 = ${exact(area * g('pct') / 100 * .3)} ลบ.ฟ.`]);
    if (ty !== 'GB') add('ไม้ค้ำยันไม้แบบ', Math.ceil(len - 1e-9), 'ต้น', [lengthStep, `คิด 1 ต้นต่อ 1 ม. แล้วปัดขึ้น = ${Math.ceil(len - 1e-9)} ต้น`]);
    add('ตะปู', area * .25, 'กก.', [areaStep, `${exact(area)} × 0.25 กก./ตร.ม. = ${exact(area * .25)} กก.`]);
    const weights = [];
    for (const [key, { length, steps }] of bars) {
      if (length <= 0) continue;
      const mass = wt(key), weight = length * mass;
      weights.push([key, weight]);
      add('เหล็ก ' + key, weight, 'กก.', [...steps, `รวม ${f(length)} ม. × ${exact(mass)} กก./ม. = ${exact(weight)} กก. ก่อนปัดเศษ`], f(length) + ' ม.');
    }
    const steel = weights.reduce((sum, [, weight]) => sum + weight, 0);
    const weightList = weights.map(([key, weight]) => `${key} ${exact(weight)}`).join(' + ') || '0';
    add('ลวดผูกเหล็ก', steel * .03, 'กก.', [`น้ำหนักเหล็กก่อนปัดเศษ: ${weightList} = ${exact(steel)} กก.`, `ลวดผูกเหล็ก = ${exact(steel)} × 0.03 = ${exact(steel * .03)} กก. ก่อนปัดเศษ`], 'เหล็กรวม × 0.03');
    return { I, len };
  }
  function showBeam() {
    fig(); const r = beam();
    $("bres").innerHTML = `<table><tbody>${r.I.map(x => `<tr><td>${x[0]}${x[5] ? ` <span class="sub" style="font-size:.82rem">(${x[5]})</span>` : ""}</td><td class="n">${f(x[1])} ${x[2]}</td></tr>`).join("")}
  <tr><td><b>ความยาวคานรวม</b></td><td class="n"><b>${f(r.len)} ม.</b></td></tr></tbody></table>` + agg();
    saveBeams();
  }
  function prepareBeamRows(indices) {
    const previous = new Map(S.rows.filter(row => row.source).map(row => [JSON.stringify([row.source.beamId, row.source.item]), row]));
    const draftIds = new Set(BM.map(draft => draft.id));
    const orphanCodes = new Set(S.rows.filter(row => row.source && !draftIds.has(row.source.beamId)).map(row => row.source.code));
    const allNames = BM.map(draft => String(draft.v.name ?? BD.name).trim().toUpperCase());
    const replacements = new Map();
    for (const index of indices) {
      const draft = BM[index], v = { ...BD, ...draft.v }, code = String(v.name).trim();
      if (!code) throw new Error('กรอกรหัสคานก่อนส่งเข้า BOQ');
      if (allNames.filter(name => name === code.toUpperCase()).length > 1) throw new Error(`รหัสคาน ${code} ซ้ำกัน กรุณาแก้รหัสก่อนส่ง`);
      if (orphanCodes.has(code.toUpperCase())) throw new Error(`BOQ มีคาน ${code} จากร่างที่ลบแล้ว กรุณาตรวจรายการเดิมก่อนส่งคานรหัสนี้`);
      const b = Number(v.b), h = Number(v.h), c = Number(v.C);
      if (!(b > 0 && h > 0 && c >= 0 && 2 * c < Math.min(b, h))) throw new Error(`ตรวจสอบหน้าตัดและระยะหุ้มของคาน ${code}`);
      if (!draft.sp.length || draft.sp.some(({ L, n }) => !(L > 0 && Number.isInteger(n) && n > 0))) throw new Error(`คาน ${code} ต้องมีความยาวและจำนวนช่วงครบทุกแถว`);
      const numeric = BF.filter(([, , , kind]) => !kind).map(([key]) => key).filter(key => key !== 'g');
      if (numeric.some(key => v[key] === '' || !Number.isFinite(Number(v[key])) || Number(v[key]) < 0) || Number(v.pct) > 100 || ['tn', 'bn', 'kn', 'sn'].some(key => !Number.isInteger(Number(v[key])))) throw new Error(`ตรวจสอบตัวเลขของคาน ${code}`);
      if ([['tn2', 'tn'], ['bn2', 'bn']].some(([inner, total]) => !Number.isInteger(Number(v[inner])) || Number(v[inner]) > 0 && Number(v[inner]) >= Number(v[total]))) throw new Error(`คาน ${code} ต้องแบ่งเหล็กชั้นในน้อยกว่าจำนวนเหล็กหลักรวม`);
      if (v.sm === 'mid' && Number(v.sn) > 0 && !(Number(v.sf) > 0 && Number(v.sf) <= 1)) throw new Error(`สัดส่วนเหล็กเสริมกลางคาน ${code} ต้องมากกว่า 0 และไม่เกิน 1`);
      if ([['tn', 'td'], ['bn', 'bd'], ['kn', 'kd'], ['sn', 'sd'], ['zs', 'zd']].some(([count, size]) => Number(v[count]) > 0 && !(Number.isInteger(size === 'zd' ? Number(v[size]) : parseBar(v[size]).size) && (size === 'zd' ? Number(v[size]) : parseBar(v[size]).size) > 0))) throw new Error(`ตรวจสอบขนาดเหล็กของคาน ${code}`);
      const calculation = beamOf(index);
      if (calculation.I.some(([, qty]) => !Number.isFinite(qty) || qty < 0) || !calculation.I.some(([, qty]) => r2(qty) > 0)) throw new Error(`ปริมาณงานคาน ${code} อยู่นอกช่วงที่คำนวณได้`);
      const drawing = String(v.ref).trim() || 'ยังไม่ระบุเลขที่แบบ';
      const context = `คาน ${code} (${v.type}) · ${drawing} · หน้าตัด ${b} × ${h} ม.`;
      for (const [item, qty, unit, material, labor, , steps] of calculation.I) {
        if (r2(qty) <= 0) continue;
        const key = JSON.stringify([draft.id, item]);
        const old = previous.get(key);
        const defaultName = `${item} ${code} (${b}×${h} ม.)`;
        const name = old && old.name !== old.source.defaultName ? old.name : defaultName;
        replacements.set(key, { id: old?.id ?? nextUid(), cat: 'งานคาน', name, unit, qty: r2(qty), mat: old?.mat ?? material, lab: old?.lab ?? labor, source: { beamId: draft.id, code: code.toUpperCase(), item, defaultName, context, steps } });
      }
    }
    return replacements;
  }
  function syncBeams(indices) {
    let replacements;
    try { replacements = prepareBeamRows(indices) } catch (error) { say(error.message); return; }
    const scope = new Set(indices.map(index => BM[index].id));
    const keyOf = row => JSON.stringify([row.source.beamId, row.source.item]);
    const obsolete = S.rows.filter(row => scope.has(row.source?.beamId) && !replacements.has(keyOf(row)));
    if (obsolete.some(row => row.mat || row.lab) && !confirm('ผลถอดใหม่มีรายการที่กรอกราคาไว้และจะถูกนำออกจาก BOQ ต้องการอัปเดตหรือไม่?')) return;
    const rows = [];
    let updated = 0;
    for (const row of S.rows) {
      if (!scope.has(row.source?.beamId)) { rows.push(row); continue; }
      const key = keyOf(row);
      if (replacements.has(key)) { rows.push(replacements.get(key)); replacements.delete(key); updated++; }
    }
    const added = replacements.size;
    S.rows = [...rows, ...replacements.values()];
    render();
    say(`บันทึก ${indices.length} คาน · เพิ่ม ${added} รายการ · อัปเดต ${updated} รายการ${obsolete.length ? ` · นำออก ${obsolete.length} รายการ` : ''}`);
  }
  let HLF = "", activePreviewSpan = 0;
  function crossSectionGeometry(b, h, cover, link, top, bottom, details = {}) {
    const problems = [];
    if (![b, h].every(value => Number.isFinite(value) && value > 0)) return { problems: ['กรอกความกว้างและความลึกของคานมากกว่า 0 เพื่อแสดงหน้าตัด'] };
    const scale = Math.min(138 / b, 150 / h), width = b * scale, height = h * scale;
    const section = { scale, width, height, x: 93 - width / 2, y: 22 + (150 - height) / 2, problems, top: [], bottom: [], special: [] };
    if (!link.active && !top.count && !bottom.count && !details.special?.count) return section;
    if (!Number.isFinite(cover) || cover < 0 || 2 * cover >= Math.min(b, h)) {
      problems.push('ตรวจสอบระยะหุ้ม C เพื่อแสดงเหล็กในหน้าตัด');
      return section;
    }
    const linkDiameter = link.active ? link.diameter / 1000 : 0;
    if (link.active) {
      if (!Number.isFinite(linkDiameter) || linkDiameter <= 0 || 2 * (cover + linkDiameter) >= Math.min(b, h)) {
        problems.push('ระยะหุ้มและขนาดปลอกที่กรอกไม่พอสำหรับวาดปลอกภายในหน้าตัด');
        return section;
      }
      const inset = (cover + linkDiameter / 2) * scale;
      const linkWidth = width - 2 * inset, linkHeight = height - 2 * inset, stroke = linkDiameter * scale;
      section.link = { x: section.x + inset, y: section.y + inset, width: linkWidth, height: linkHeight, stroke, corner: Math.min(stroke, linkWidth / 8, linkHeight / 8) };
    }
    const innerInset = cover + linkDiameter;
    const tolerance = 1e-9;
    const row = (bar, atTop, depth, title) => {
      if (!bar.count) return [];
      if (!Number.isInteger(bar.count) || bar.count < 0 || bar.count > 100) { problems.push(`ตรวจสอบจำนวน${title}ที่ต้องการแสดงในแถวเดียว`); return []; }
      const diameter = bar.diameter / 1000;
      if (!Number.isFinite(diameter) || diameter <= 0) { problems.push(`กรอกขนาด${title}ให้ถูกต้อง`); return []; }
      if (bar.count * diameter > b - 2 * innerInset + tolerance || depth + diameter > h - innerInset + tolerance) { problems.push(`${title} ${bar.count} เส้นจัดในแถวเดียวตามค่าที่กรอกแล้ววงเหล็กซ้อนกันหรือชนขอบ`); return []; }
      const start = innerInset + diameter / 2;
      const pitch = bar.count > 1 ? (b - 2 * start) / (bar.count - 1) : 0;
      const centre = depth + diameter / 2;
      const y = section.y + (atTop ? centre : h - centre) * scale;
      return Array.from({ length: bar.count }, (_, i) => ({
        x: section.x + (bar.count === 1 ? b / 2 : start + i * pitch) * scale, y, r: diameter * scale / 2
      }));
    };
    const rowsFor = (bar, atTop, inner, special) => {
      const label = atTop ? 'เหล็กบน' : 'เหล็กล่าง';
      if (!Number.isInteger(inner) || inner < 0 || inner > 0 && inner >= bar.count) { problems.push(`${label}ต้องแบ่งเหล็กชั้นในน้อยกว่าจำนวนเหล็กหลักรวม`); return { main: [], extra: [] }; }
      const gap = details.gap ?? 0;
      const parts = [{ ...bar, count: bar.count - inner, title: label }];
      if (inner > 0) parts.push({ ...bar, count: inner, title: `${label}ชั้นใน` });
      if (special?.count > 0) parts.push({ ...special, title: 'เหล็กเสริมพิเศษกลางคาน', extra: true });
      if (parts.filter(part => part.count > 0).length > 1 && (!Number.isFinite(gap) || gap < 0)) { problems.push('ตรวจสอบระยะช่องว่างระหว่างชั้น'); return { main: [], extra: [] }; }
      const main = [], extra = [];
      let depth = innerInset;
      for (const part of parts) {
        if (!part.count) continue;
        (part.extra ? extra : main).push(...row(part, atTop, depth, part.title));
        depth += Math.max(0, part.diameter / 1000) + gap;
      }
      return { main, extra };
    };
    section.top = rowsFor(top, true, details.topInner ?? 0).main;
    const lower = rowsFor(bottom, false, details.bottomInner ?? 0, details.special);
    section.bottom = lower.main; section.special = lower.extra;
    const topEdge = Math.max(-Infinity, ...section.top.map(bar => bar.y + bar.r));
    const bottomEdge = Math.min(Infinity, ...[...section.bottom, ...section.special].map(bar => bar.y - bar.r));
    if (bottomEdge - topEdge + scale * tolerance < 0) {
      problems.push('ชั้นเหล็กบนและเหล็กล่างซ้อนกันตามความลึกและระยะหุ้มที่กรอก');
      section.top = []; section.bottom = []; section.special = [];
    }
    return section;
  }
  function stirrupHookSegments(section, hookLength) {
    const link = section.link;
    if (!link || !Number.isFinite(hookLength) || hookLength <= 0) return [];
    const bars = [...section.top, ...section.bottom, ...section.special];
    const full = Math.min(hookLength * section.scale / Math.SQRT2, link.width * .24, link.height * .24);
    const minimumOffset = link.corner + link.stroke;
    const segments = [];
    for (const edge of ['top', 'left']) {
      const along = edge === 'top' ? link.width : link.height;
      const maximumOffset = along * .45;
      if (maximumOffset < minimumOffset) continue;
      let segment;
      for (const factor of [1, .75, .5, .3]) {
        const leg = full * factor;
        for (let step = 0; step <= 20; step++) {
          const offset = minimumOffset + (maximumOffset - minimumOffset) * step / 20;
          const x = link.x + (edge === 'top' ? offset : 0), y = link.y + (edge === 'left' ? offset : 0);
          const intersects = bars.some(bar => {
            const alongLine = Math.max(0, Math.min(leg, (bar.x - x + bar.y - y) / 2));
            return Math.hypot(bar.x - x - alongLine, bar.y - y - alongLine) < bar.r + link.stroke / 2;
          });
          if (!intersects) { segment = { x, y, leg }; break; }
        }
        if (segment) break;
      }
      if (segment) segments.push(segment);
    }
    return segments;
  }
  let BISO = { yaw: 34, pitch: 22, conc: true };
  function beamIsoSvg() {
    const spanIndex = Math.min(activePreviewSpan, Math.max(0, SP.length - 1));
    const g = k => num(bv(k));
    const b = Math.max(g("b"), 0.10), h = Math.max(g("h"), 0.15), L = Math.max(num(SP[spanIndex]?.L), 0.8), W = Math.max(g("W"), 0.12);
    const C = Math.min(Math.max(g("C"), 0.015), Math.min(b, h) * 0.28);
    const Lvis = Math.min(L, Math.max(h * 3.8, 1.8)), Wvis = Math.min(Math.max(W, 0.16), Lvis * 0.18);
    const hx = Lvis / 2, hy = b / 2, zCol0 = -h * 0.22, zCol1 = h * 1.25;
    const yr = BISO.yaw * Math.PI / 180, pr = BISO.pitch * Math.PI / 180, cy = Math.cos(yr), sy = Math.sin(yr), cp = Math.cos(pr), sp = Math.sin(pr);
    const rot = (x, y, z) => { const x1 = x * cy - y * sy, y1 = x * sy + y * cy; return { x: x1, y: -z * cp - y1 * sp, d: -y1 * cp + z * sp }; };
    const V = [-cp * sy, -cp * cy, sp];
    const fitPts = [];
    for (const x of [-hx - Wvis, hx + Wvis]) for (const y of [-hy, hy]) for (const z of [zCol0, 0, h, zCol1]) fitPts.push(rot(x, y, z));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of fitPts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const VW = 460, VH = 300, sc = Math.min((VW - 126) / Math.max(x1 - x0, 0.2), (VH - 78) / Math.max(y1 - y0, 0.2));
    const ox = VW / 2 - (x0 + x1) / 2 * sc, oy = VH / 2 - (y0 + y1) / 2 * sc + 4;
    const P = (x, y, z) => { const p = rot(x, y, z); return { x: +(ox + p.x * sc).toFixed(1), y: +(oy + p.y * sc).toFixed(1), d: p.d }; };
    const quadFace = (p0, p1, p2, p3, top = false) => {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p1[0], vy = p2[1] - p1[1], vz = p2[2] - p1[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, q = [P(...p0), P(...p1), P(...p2), P(...p3)];
      return { pts: q, front: nx * V[0] + ny * V[1] + nz * V[2] > 0, depth: (q[0].d + q[1].d + q[2].d + q[3].d) / 4, top };
    };
    const boxFaces = (ax, bx, ay, by, az, bz) => [
      quadFace([ax, ay, az], [ax, by, az], [bx, by, az], [bx, ay, az], false),
      quadFace([ax, ay, bz], [bx, ay, bz], [bx, by, bz], [ax, by, bz], true),
      quadFace([ax, ay, az], [bx, ay, az], [bx, ay, bz], [ax, ay, bz], false),
      quadFace([bx, by, az], [ax, by, az], [ax, by, bz], [bx, by, bz], false),
      quadFace([ax, by, az], [ax, ay, az], [ax, ay, bz], [ax, by, bz], false),
      quadFace([bx, ay, az], [bx, by, az], [bx, by, bz], [bx, ay, bz], false)
    ];
    let back = '', front = '', barsSvg = '';
    if (BISO.conc) {
      const bHL = ['b', 'h', 'L'].includes(HLF), bStr = bHL ? '#f59e0b' : 'var(--muted)';
      for (const f of boxFaces(-hx, hx, -hy, hy, 0, h)) {
        const ps = f.pts.map(p => `${p.x},${p.y}`).join(' ');
        if (!f.front) back += `<polygon points="${ps}" fill="rgba(148,163,184,.05)" stroke="${bStr}" stroke-width=".9" stroke-dasharray="3 3"/>`;
        else front += `<polygon points="${ps}" fill="${f.top ? 'rgba(56,189,248,.07)' : 'rgba(148,163,184,.09)'}" stroke="${bStr}" stroke-width="${bHL ? 2.1 : 1.25}"/>`;
      }
      const colHL = HLF === 'W', cStr = colHL ? '#f59e0b' : 'var(--muted)';
      for (const f of [...boxFaces(-hx - Wvis, -hx, -hy * 1.12, hy * 1.12, zCol0, zCol1), ...boxFaces(hx, hx + Wvis, -hy * 1.12, hy * 1.12, zCol0, zCol1)]) {
        if (!f.front) continue;
        front += `<polygon points="${f.pts.map(p => `${p.x},${p.y}`).join(' ')}" fill="rgba(148,163,184,.06)" stroke="${cStr}" stroke-width="${colHL ? 1.8 : .95}" stroke-dasharray="3 2"/>`;
      }
    }
    const segs = [];
    const addPoly = (arr, kind) => { const p3 = arr.map(q => P(...q)); for (let i = 0; i < p3.length - 1; i++) segs.push({ a: p3[i], b: p3[i + 1], kind, d: (p3[i].d + p3[i + 1].d) / 2 }); };
    const yRows = (cnt, span) => { const c = Math.min(Math.round(cnt), 8); return c <= 0 ? [] : c === 1 ? [0] : Array.from({ length: c }, (_, i) => -span / 2 + span * i / (c - 1)); };
    const ysSpan = Math.max(0.04, b - 2 * C - 0.015), xEnd = hx + Wvis * 0.62, hkZ = Math.min(Math.max(h * 0.35, 0.08), h - 2 * C);
    const lGap = Math.min(Math.max(g('layerGap') || 0.025, 0.02), Math.max(0.02, (h - 2 * C) * 0.28));
    const tn = Math.round(g('tn')), tn2 = Math.min(Math.round(g('tn2')), Math.max(0, tn - 1));
    const bn = Math.round(g('bn')), bn2 = Math.min(Math.round(g('bn2')), Math.max(0, bn - 1));
    for (const y of yRows(tn - tn2, ysSpan)) addPoly([[-xEnd, y, h - C - hkZ], [-xEnd, y, h - C], [xEnd, y, h - C], [xEnd, y, h - C - hkZ]], 'top');
    for (const y of yRows(tn2, ysSpan * 0.72)) addPoly([[-xEnd, y, h - C - lGap - hkZ * 0.7], [-xEnd, y, h - C - lGap], [xEnd, y, h - C - lGap], [xEnd, y, h - C - lGap - hkZ * 0.7]], 'top');
    for (const y of yRows(bn - bn2, ysSpan)) addPoly([[-xEnd, y, C + hkZ], [-xEnd, y, C], [xEnd, y, C], [xEnd, y, C + hkZ]], 'bot');
    for (const y of yRows(bn2, ysSpan * 0.72)) addPoly([[-xEnd, y, C + lGap + hkZ * 0.7], [-xEnd, y, C + lGap], [xEnd, y, C + lGap], [xEnd, y, C + lGap + hkZ * 0.7]], 'bot');
    const zs = g('zs');
    if (zs > 0 && g('zd') > 0) {
      const nSt = Math.max(5, Math.min(Math.ceil(L / zs) + 1, 16)), sy = Math.max(0.03, hy - C), z0 = C, z1 = Math.max(C + 0.04, h - C);
      for (let i = 0; i < nSt; i++) {
        const x = -hx + 0.04 + (Lvis - 0.08) * i / (nSt - 1);
        addPoly([[x, -sy, z0], [x, sy, z0], [x, sy, z1], [x, -sy, z1], [x, -sy, z0]], 'tie');
      }
    }
    const kn = Math.round(g('kn'));
    if (kn > 0) {
      const xC = Lvis * 0.27, xTop = Lvis * 0.42, zb = C + 0.012, zt = Math.max(zb + 0.04, h - C - 0.012);
      for (const y of yRows(Math.min(kn, 4), ysSpan * 0.65)) {
        addPoly([[-xEnd + 0.02, y, zt - hkZ * 0.5], [-xEnd + 0.02, y, zt], [-xTop, y, zt], [-xC, y, zb], [xC, y, zb], [xTop, y, zt], [xEnd - 0.02, y, zt], [xEnd - 0.02, y, zt - hkZ * 0.5]], 'bent');
      }
    }
    const sn = Math.round(g('sn'));
    if (sn > 0) {
      const frac = Math.min(Math.max(g('sf') || 0.75, 0.15), 1.0), zb = C + 0.018, zt = Math.max(zb + 0.04, h - C - 0.018);
      for (const y of yRows(Math.min(sn, 4), ysSpan * 0.52)) {
        if (bv('sm') === 'mid') addPoly([[-hx * frac, y, zb], [hx * frac, y, zb]], 'sp');
        else {
          addPoly([[-xEnd + 0.03, y, zt], [-hx * 0.5, y, zt]], 'sp');
          addPoly([[hx * 0.5, y, zt], [xEnd - 0.03, y, zt]], 'sp');
          addPoly([[-hx * 0.68, y, zb], [hx * 0.68, y, zb]], 'sp');
        }
      }
    }
    segs.sort((a, b) => a.d - b.d);
    const topHL = ['tn', 'td', 'tn2', 'layerGap', 'C'].includes(HLF), botHL = ['bn', 'bd', 'bn2', 'layerGap', 'C'].includes(HLF);
    const tieHL = ['zd', 'zs', 'zh', 'zf'].includes(HLF), bentHL = ['kn', 'kd'].includes(HLF), spHL = ['sn', 'sd', 'sm', 'sf', 'sh'].includes(HLF);
    for (const s of segs) {
      const isHL = (s.kind === 'top' && topHL) || (s.kind === 'bot' && botHL) || (s.kind === 'tie' && tieHL) || (s.kind === 'bent' && bentHL) || (s.kind === 'sp' && spHL);
      const col = isHL ? '#f59e0b' : s.kind === 'tie' ? '#10b981' : s.kind === 'bent' ? '#ef4444' : s.kind === 'sp' ? '#f59e0b' : '#0ea5e9';
      const w = isHL ? 3.1 : s.kind === 'tie' ? 1.5 : 2.3;
      barsSvg += `<line x1="${s.a.x}" y1="${s.a.y}" x2="${s.b.x}" y2="${s.b.y}" stroke="var(--surface-2)" stroke-width="${w + 1.6}" stroke-linecap="round"/><line x1="${s.a.x}" y1="${s.a.y}" x2="${s.b.x}" y2="${s.b.y}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
    }
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const e1 = [P(-hx, -hy, 0), P(hx, -hy, 0)], e2 = [P(-hx, hy, 0), P(hx, hy, 0)];
    const fE = (e1[0].y + e1[1].y) >= (e2[0].y + e2[1].y) ? e1 : e2;
    const lx = (fE[0].x + fE[1].x) / 2, ly = (fE[0].y + fE[1].y) / 2;
    const vx = lx - ox, vy = ly - oy, vl = Math.hypot(vx, vy) || 1;
    const label = `${bv('name') || 'B1'} · ${b.toFixed(2)}×${h.toFixed(2)} ม. · ช่วง ${spanIndex + 1} (L=${L.toFixed(2)} ม.)`;
    const dims = `<text x="12" y="18" font-weight="700" fill="#0ea5e9">${esc(label)}</text>`
      + `<text x="${clamp(lx + vx / vl * 16, 62, VW - 62).toFixed(1)}" y="${clamp(ly + vy / vl * 16, 36, VH - 8).toFixed(1)}" text-anchor="middle" class="${HLF === 'L' ? 'on' : ''}">L = ${L.toFixed(2)} ม.</text>`
      + `<text x="${clamp(P(-hx, 0, h / 2).x - 16, 66, VW - 66).toFixed(1)}" y="${clamp(P(-hx, 0, h / 2).y, 36, VH - 10).toFixed(1)}" text-anchor="end" class="${HLF === 'b' || HLF === 'h' ? 'on' : ''}">${b.toFixed(2)}×${h.toFixed(2)}</text>`;
    return `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="ภาพ 3 มิติ ไอโซเมทริกคาน">${back}${barsSvg}${front}${dims}</svg>`;
  }
  const beamIsoCard = () => `<div class="sfig" data-fig="iso"><div class="sfig-title">รูปที่ 1: ภาพ 3 มิติ (ไอโซเมทริก) การเสริมเหล็กคาน</div><p class="sfig-sub">ลากบนรูปเพื่อหมุนดู 360° หรือกดปุ่มมุมมอง · แสดงเหล็กหลัก เหล็กปลอก เหล็กคอม้า และเหล็กเสริมพิเศษ</p><div class="iso-bar"><button type="button" data-biso="reset">ไอโซเมทริก</button><button type="button" data-biso="rot">หมุน +45°</button><button type="button" data-biso="top">มุมสูง</button><button type="button" data-biso="side">มุมข้าง</button><button type="button" data-biso="conc">${BISO.conc ? 'ซ่อนเนื้อคอนกรีต' : 'แสดงเนื้อคอนกรีต'}</button></div><div class="iso-stage" data-biso-stage="1">${beamIsoSvg()}</div><div class="sfig-legend"><span><b style="background:#0ea5e9"></b>เหล็กหลักบน/ล่าง</span><span><b style="background:#10b981"></b>เหล็กปลอก</span><span><b style="background:#f59e0b"></b>เสริมพิเศษ / กำลังกรอก</span><span><b style="background:#ef4444"></b>เหล็กคอม้า</span></div></div>`;
  function bIsoUpdate() {
    const s = beamIsoSvg(), lbl = BISO.conc ? 'ซ่อนเนื้อคอนกรีต' : 'แสดงเนื้อคอนกรีต';
    document.querySelectorAll('#beam-preview [data-biso-stage], #preview-dialog[data-mode="beam"] [data-biso-stage]').forEach(el => { el.innerHTML = s; });
    document.querySelectorAll('#beam-preview [data-biso="conc"], #preview-dialog[data-mode="beam"] [data-biso="conc"]').forEach(b => { b.textContent = lbl; });
  }
  function fig() {
    const spanIndex = Math.min(activePreviewSpan, Math.max(0, SP.length - 1));
    const g = k => num(bv(k)), b = g("b"), h = g("h"), L = num(SP[spanIndex]?.L), zs = g("zs") || .2, tn = g("tn"), bn = g("bn"), kn = g("kn"), sn = g("sn");
    let hit = false; const hz = g("zs") > 0 && g("zd") > 0;
    const P = (f, c) => { if (!c) return ""; const on = HLF && f.split(" ").includes(HLF); if (on) hit = true; return `<g data-f="${f}"${on ? ' class="on"' : ""}>${c}</g>` };
    const cover = bv("C") === '' ? NaN : Number(bv("C"));
    const centerSpecial = bv('sm') === 'mid', fraction = g('sf'), topInner = g('tn2'), bottomInner = g('bn2');
    const geometry = crossSectionGeometry(b, h, cover, { active: g("zs") > 0, diameter: g("zd") }, { count: tn, diameter: barDia("td") }, { count: bn, diameter: barDia("bd") }, { topInner, bottomInner, gap: bv('layerGap') === '' ? NaN : g('layerGap'), special: centerSpecial ? { count: sn, diameter: barDia('sd') } : null });
    const { x, y, width, height, link, problems } = geometry;
    const rect = (cls, box) => `<rect class="${cls}" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"${box.stroke ? ` rx="${box.corner}" style="--link-width:${box.stroke}"` : ''}/>`;
    const dots = (bars, extra = false) => bars.map(bar => `<circle class="${extra ? 'section-extra' : 'tb'} section-bar" cx="${bar.x}" cy="${bar.y}" r="${bar.r}"/>`).join("");
    const hooks = bv('zf') === 'hooks' ? stirrupHookSegments(geometry, g('zh')) : [];
    const hookSketch = hooks.map(({ x, y, leg }) => `<path class="st section-link section-hook" style="--link-width:${link.stroke}" d="M${x} ${y} l${leg} ${leg}"/>`).join('');
    const layers = (total, inner) => inner > 0 ? ` (${total - inner}+${inner} เส้น)` : '';
    const key = (fields, label, color = '') => `<li class="${color}${fields.split(' ').includes(HLF) ? ' on' : ''}">${label}</li>`;
    const section = width === undefined ? '' : P("b h", rect('ln section-outline', geometry))
      + (link ? P("zd zs zh zf C", rect('st section-link', link) + hookSketch) : "")
      + P("tn td tn2 layerGap C", dots(geometry.top)) + P("bn bd bn2 layerGap C", dots(geometry.bottom))
      + P("sn sd sm sf sh layerGap C", dots(geometry.special, true))
      + P('b', `<path class="section-dimension-line" d="M${x} ${y + height + 8}v8M${x + width} ${y + height + 8}v8M${x} ${y + height + 12}h${width}"/><text class="dim-t" x="${x + width / 2}" y="${y + height + 26}" text-anchor="middle">b = ${b.toFixed(2)}</text>`)
      + P('h', `<path class="section-dimension-line" d="M${x - 16} ${y}h8M${x - 16} ${y + height}h8M${x - 12} ${y}v${height}"/><text class="dim-t" transform="translate(${x - 17} ${y + height / 2}) rotate(-90)" text-anchor="middle">h = ${h.toFixed(2)}</text>`);
    const dimensions = key('b', `กว้าง b = ${b} ม.`) + key('h', `ลึก h = ${h} ม.`);
    const sectionKey = (tn > 0 ? key('tn td tn2', `เหล็กบน ${tn}-${barCode('td')}${layers(tn, topInner)}`, 'key-top') : '')
      + (bn > 0 ? key('bn bd bn2', `เหล็กล่าง ${bn}-${barCode('bd')}${layers(bn, bottomInner)}`, 'key-top') : '')
      + (hz ? key('zd zs zh zf', `ปลอก RB${g('zd')} @ ${zs} ม.`, 'key-links') : '')
      + (Number.isFinite(cover) ? key('C', `ระยะหุ้ม C = ${cover} ม.`) : '')
      + (centerSpecial && sn > 0 ? key('sn sd sm sf sh', `เสริมล่าง ${sn}-${barCode('sd')} · ${fraction === .75 ? '3/4' : fraction}L`, 'key-extra') : '');
    const sectionHit = hit;
    hit = false;
    const ex = 245, EW = 350;
    const ns = Math.max(2, Math.min(Math.ceil(L / zs) + 1, 36)), sl = Array.from({ length: ns }, (_, i) => { const x = ex + 6 + i * (EW - 12) / (ns - 1); return `<line class="st" x1="${x}" y1="76" x2="${x}" y2="134"/>` }).join("");
    const elevation = P("W", `<rect class="cn" x="${ex - 22}" y="40" width="22" height="130"/><rect class="cn" x="${ex + EW}" y="40" width="22" height="130"/><path class="section-dimension-line" d="M${ex - 22} 29v10M${ex} 29v10M${ex - 22} 34H${ex}"/><text class="dim-t" x="${ex - 11}" y="25" text-anchor="middle">W = ${g("W").toFixed(2)}</text>`)
      + P("L b h", `<rect class="ln" x="${ex}" y="70" width="${EW}" height="70"/>`)
      + (tn > 0 ? P("tn td", `<polyline class="tl" points="${ex + 6},100 ${ex + 6},84 ${ex + EW - 6},84 ${ex + EW - 6},100"/>`) : "")
      + (bn > 0 ? P("bn bd", `<polyline class="tl" points="${ex + 6},110 ${ex + 6},126 ${ex + EW - 6},126 ${ex + EW - 6},110"/>`) : "")
      + (hz ? P("zd zs zh", sl) : "")
      + (sn > 0 ? P("sn sd sm sf sh", centerSpecial ? fraction > 0 && fraction <= 1 ? `<line class="sp" x1="${ex + EW * (1 - fraction) / 2}" y1="118" x2="${ex + EW * (1 + fraction) / 2}" y2="118"/>` : '' : `<line class="sp" x1="${ex + 6}" y1="92" x2="${ex + EW / 4}" y2="92"/><line class="sp" x1="${ex + EW * 3 / 4}" y1="92" x2="${ex + EW - 6}" y2="92"/><line class="sp" x1="${ex + EW / 6}" y1="118" x2="${ex + EW * 5 / 6}" y2="118"/>`) : "")
      + (kn > 0 ? P("kn kd", `<polyline class="bu" points="${ex + EW * .2 - 44},84 ${ex + EW * .2},126"/><polyline class="bu" points="${ex + EW * .8 + 44},84 ${ex + EW * .8},126"/>`) : "")
      + P("L", `<path class="section-dimension-line" d="M${ex - 11} 174v20M${ex + EW + 11} 174v20M${ex - 11} 188H${ex + EW + 11}M${ex - 15} 192l8-8M${ex + EW + 7} 192l8-8"/><text class="dim-t" x="${ex + EW / 2}" y="182" text-anchor="middle">L = ${L.toFixed(2)} ม.</text>`);
    const notes = problems.length ? `<div class="section-notes" role="status">${problems.map(problem => `<p>${esc(problem)}</p>`).join("")}</div>` : '';
    $("fig-name").textContent = bv('name') || '';
    const sectionSvg = section ? `<svg viewBox="${x - 34} ${y - 8} ${width + 46} ${height + 38}" role="img" aria-label="รูปหน้าตัดคานตามสัดส่วน" class="section-image${sectionHit ? ' hl' : ''}">${section}</svg>` : '';
    const elevationKey = `<p class="elevation-key${HLF === 'L' ? ' on' : ''}"><strong>L = ศูนย์กลางเสาถึงศูนย์กลางเสา</strong>${tn > 0 || bn > 0 ? '<span class="key-top">เหล็กหลักบน/ล่าง</span>' : ''}${hz ? '<span class="key-links">เหล็กปลอก</span>' : ''}${sn > 0 ? '<span class="key-extra">เหล็กเสริมพิเศษ</span>' : ''}${kn > 0 ? '<span class="key-extra">เหล็กคอม้า</span>' : ''}</p>`;
    const markup = `${beamIsoCard()}<figure><figcaption>รูปหน้าตัด</figcaption>${sectionSvg ? `<div class="section-preview"><div class="section-drawing">${sectionSvg}</div><ul class="section-key">${sectionKey}</ul></div>` : ''}${notes}</figure><figure><figcaption>รูปด้านข้าง${SP.length ? ` · ช่วงแถว ${spanIndex + 1}` : ''}</figcaption>${elevationKey}<svg viewBox="208 12 424 186" role="img" aria-label="รูปด้านข้างคาน" class="elevation-image${hit ? ' hl' : ''}">${elevation}</svg></figure>`;
    $("fig").innerHTML = markup;
    if ($("preview-dialog").open && $("preview-dialog").dataset.mode === 'beam') $("preview-dialog-fig").innerHTML = markup;
  }
  const EX = {
    gb1: { v: { name: "GB1", type: "GB", b: .15, h: .4, W: .15, pct: 80, tn: 2, td: 12, bn: 3, bd: 12, kn: 0, sn: 0, zd: 6, zs: .15 }, sp: [{ L: 4, n: 4 }, { L: 3.5, n: 6 }], ref: "แบบมาตรฐาน GB1 (คานคอดิน · 0.15×0.40 ม.): คอนกรีต 2.22 ลบ.ม., ไม้แบบ 29.60 ตร.ม., ตะปู 7.40 กก., DB12 208.50 ม., RB6 262 ม. (ไม่มีไม้ค้ำยัน)" },
    gb2: { v: { name: "GB2", type: "GB", b: .2, h: .4, W: .2, pct: 80, tn: 2, td: 16, bn: 3, bd: 12, kn: 2, kd: 16, sn: 0, zd: 6, zs: .15 }, sp: [{ L: 1.5, n: 3 }], ref: "แบบมาตรฐาน GB2 (คานคอดิน มีเหล็กคอม้า · 0.20×0.40 ม.): คอนกรีต 0.36 ลบ.ม., ไม้แบบ 3.60 ตร.ม., DB12 18.18 ม., DB16 รวม 27.36 ม., RB6 36.30 ม." },
    b1: { v: {}, sp: [{ L: 3.5, n: 13 }, { L: 3, n: 3 }], ref: "แบบมาตรฐาน B1 (คานชั้นบน · 0.20×0.40 ม.): คอนกรีต 4.36 ลบ.ม., ไม้แบบ 54.50 ตร.ม., ไม้คร่าว 9.81 ลบ.ฟ., ไม้ค้ำยัน 55 ต้น, ตะปู 13.63 กก., DB16 388.44 ม., DB12 168.04 ม., RB6 324.50 ม." },
    detail1: { v: { name: 'ภาพ-1', ref: 'แบบขยาย 1', b: .20, h: .40, tn: 2, td: 12, bn: 2, bd: 16, sn: 2, sd: 16, sm: 'mid', sf: .75, sh: 0, zd: 6, zs: .15, zf: 'hooks' }, sp: [{ L: 3.5, n: 1 }], ref: 'แบบ 1 · บน 2-DB12 ล่าง 2-DB16 เสริมล่าง 2-DB16 กลางช่วง 3/4L ปลอก RB6 @ 0.15 ม. · ช่วงคาน 3.50 ม. (ปรับแก้ระยะตามแบบจริงได้)' },
    detail2: { v: { name: 'ภาพ-2', ref: 'แบบขยาย 2', b: .20, h: .45, tn: 5, td: 16, tn2: 2, bn: 5, bd: 16, bn2: 2, sn: 0, zd: 9, zs: .15, zf: 'hooks' }, sp: [{ L: 3.5, n: 1 }], ref: 'แบบ 2 · บนและล่างฝั่งละ 5-DB16 จัดชั้นละ 3+2 เส้น ปลอก RB9 @ 0.15 ม. · ช่วงคาน 3.50 ม. (ปรับแก้ระยะตามแบบจริงได้)' }
  };

  function init() {
    const stirrupStart = BF.findIndex(([key]) => key === 'zd');
    $("bform").innerHTML = BF.slice(0, stirrupStart - 1).map(beamFormField).join('') + `<fieldset class="stirrup-controls"><legend>เหล็กปลอก</legend><div class="stirrup-grid">${BF.slice(stirrupStart).map(beamFormField).join('')}</div><p class="sub">H คือความยาวขางอต่อปลายสำหรับถอดปริมาณ ตัวเลือกปลอกปิดมีขางอแสดงตำแหน่งขางอโดยสังเขปในรูปหน้าตัด</p><p class="sub">ขนาดและมวลระบุอ้างอิง <a href="https://service.tisi.go.th/fulltext/24_2559.pdf#page=14" target="_blank" rel="noopener noreferrer">มอก. 24-2559 (DB)</a> และ <a href="https://service.tisi.go.th/fulltext/20_2559.pdf#page=14" target="_blank" rel="noopener noreferrer">มอก. 20-2559 (RB)</a></p></fieldset>`;
    $("bform").addEventListener("input", e => { BM[cur].v[e.target.id.slice(2)] = e.target.value; if (e.target.id === "b_name") drawTabs(); showBeam() });
    $("bform").addEventListener("change", e => {
      const key = e.target.id.slice(2);
      if (key === 'type' || key === 'fl') {
        if (key === 'type') BM[cur].v.type = e.target.value;
        const t = BM[cur].v.type ?? BD.type, fl = BM[cur].v.fl ?? BD.fl;
        if (key === 'fl') BM[cur].v.fl = e.target.value;
        const fv = BM[cur].v.fl ?? BD.fl;
        if (t === 'GB') $("b_pct").value = 80;
        else if (FLOOR_PCT[fv]) $("b_pct").value = FLOOR_PCT[fv];
        else if (key === 'type') $("b_pct").value = 60;
        BM[cur].v.pct = $("b_pct").value;
      } else if (barFields[key]) {
        const value = e.target.value;
        BM[cur].v[key] = value;
        e.target.innerHTML = barSizeOptions(key, value);
        e.target.value = value;
      }
      showBeam();
    });
    $("spans").addEventListener("input", e => { const d = e.target.dataset; if (d.k === undefined) return; SP[+d.i][d.k] = num(e.target.value); showBeam() });
    $("spans").addEventListener("click", e => { if (e.target.classList.contains("del")) { SP.splice(+e.target.dataset.i, 1); drawSpans(); showBeam() } });
    $("bSpan").onclick = () => { SP.push({ L: 3, n: 1 }); drawSpans(); showBeam() };
    $("bAdd").onclick = () => syncBeams([cur]);
    $("bAll").onclick = () => syncBeams(BM.map((beam, index) => index));
    $("btabs").addEventListener("click", e => {
      const t = e.target.dataset.t; if (t === undefined) return;
      if (t === "new") {
        const c = JSON.parse(JSON.stringify(BM[cur]));
        const names = new Set(BM.map(beam => String(beam.v.name ?? BD.name).trim().toUpperCase()));
        let next = BM.length + 1; while (names.has('B' + next)) next++;
        c.id = newBeamId(); c.v.name = 'B' + next; c.v.ref = ''; c.example = ''; BM.push(c); cur = BM.length - 1;
      }
      else if (t === "del") {
        if (!confirm('ลบร่างคานนี้? รายการที่ส่งเข้า BOQ แล้วจะยังอยู่')) return;
        BM.splice(cur, 1); cur = Math.max(0, cur - 1);
      }
      else cur = +t;
      go()
    });
    $("bform").addEventListener("focusin", e => { HLF = (e.target.id || "").slice(2); fig() });
    $("bform").addEventListener("focusout", () => { HLF = ""; fig() });
    $("spans").addEventListener('focusin', e => {
      if (e.target.dataset.i === undefined) return;
      activePreviewSpan = Number(e.target.dataset.i);
      HLF = 'L'; fig();
    });
    $("spans").addEventListener('focusout', () => { HLF = ''; fig() });
    $("bex").addEventListener("change", e => {
      const val = e.target.value, x = EX[val]; if (!x) return;
      const base = String(x.v.name || BD.name).trim();
      const used = new Set(BM.map(b => String(b.v.name ?? BD.name).trim().toUpperCase()));
      let name = base, i = 2;
      while (used.has(name.toUpperCase())) name = `${base}-${i++}`;
      BM.push({ id: newBeamId(), v: { ...x.v, name }, sp: x.sp.map(q => ({ ...q })), example: val });
      cur = BM.length - 1;
      e.target.value = '';
      go();
      say(`เพิ่มแถบแบบมาตรฐานคาน ${name} แล้ว`);
    });
    $("bReset").onclick = () => {
      if (!confirm('รีเซ็ตข้อมูลงานคานทั้งหมดกลับเป็นค่าเริ่มต้น (คาน B1)? รายการในตาราง BOQ ด้านล่างจะไม่ถูกลบ')) return;
      BM = [firstBeam()]; cur = 0; SP = BM[0].sp;
      BISO = { yaw: 34, pitch: 22, conc: true };
      go();
      say('รีเซ็ตงานคานกลับเป็นค่าเริ่มต้นแล้ว');
    };
    {
      let bIsoDrag = null;
      const bIsoAct = b => {
        const a = b.dataset.biso; if (!a) return;
        if (a === 'reset') { BISO.yaw = 34; BISO.pitch = 22; }
        else if (a === 'rot') BISO.yaw = (BISO.yaw + 45) % 360;
        else if (a === 'top') { BISO.yaw = 30; BISO.pitch = 70; }
        else if (a === 'side') { BISO.yaw = 0; BISO.pitch = 8; }
        else if (a === 'conc') BISO.conc = !BISO.conc;
        bIsoUpdate();
      };
      for (const box of [$("beam-preview"), $("preview-dialog")]) {
        box.addEventListener('click', e => { if (box === $("preview-dialog") && box.dataset.mode !== 'beam') return; const b = e.target.closest('[data-biso]'); if (b) bIsoAct(b); });
        box.addEventListener('pointerdown', e => {
          if (box === $("preview-dialog") && box.dataset.mode !== 'beam') return;
          const st = e.target.closest('[data-biso-stage]'); if (!st) return;
          bIsoDrag = { st, id: e.pointerId, x: e.clientX, y: e.clientY, yaw: BISO.yaw, pitch: BISO.pitch };
          st.classList.add('dragging'); st.setPointerCapture?.(e.pointerId);
        });
        box.addEventListener('pointermove', e => {
          if (!bIsoDrag || e.pointerId !== bIsoDrag.id) return;
          BISO.yaw = bIsoDrag.yaw - (e.clientX - bIsoDrag.x) * 0.55;
          BISO.pitch = Math.max(5, Math.min(82, bIsoDrag.pitch + (e.clientY - bIsoDrag.y) * 0.45));
          bIsoUpdate();
        });
        const endDrag = e => { if (bIsoDrag && e.pointerId === bIsoDrag.id) { bIsoDrag.st.classList.remove('dragging'); bIsoDrag = null; } };
        box.addEventListener('pointerup', endDrag);
        box.addEventListener('pointercancel', endDrag);
      }
    }
    go();
  }

  CEP.boq.beam = {
    init,
    beam,
    beamOf,
    crossSectionGeometry,
    beamIsoSvg,
    showBeam,
    syncBeams
  };
})(window.CEP);
