# สถาปัตยกรรมระบบ (Software Architecture)

เอกสารนี้อธิบายโครงสร้างโค้ดเดิม (Baseline `dc2d38d`), สถาปัตยกรรมแบบโมดูลเป้าหมาย (Modular Architecture), สัญญาข้อมูล (`localStorage`), และกลไก Routing เพื่อให้สามารถพัฒนาต่อเนื่องและย้อนกลับได้ทุกขั้นตอน

---

## 1. สถาปัตยกรรมเดิม (Baseline Single-File `index.html`)

ก่อนปรับโครงสร้าง ไฟล์ [index.html](file:///D:/boq-estimator/index.html) มีขนาด **4,760 บรรทัด (`325,979 bytes`)** รวมทั้ง CSS, HTML และ JavaScript ไว้ในไฟล์เดียว:

| ช่วงบรรทัด | ส่วนระบบ | รายละเอียด |
|---:|---|---|
| 12–2138 | **CSS (2 เลเยอร์)** | Base CSS (12–986) + Design Refresh CSS (987–2138) มี `@media print` 2 ตำแหน่ง (925, 2130) |
| 2141–2393 | **HTML** | `.hero`, `#nav`, `#beamCard`, `#soilCard`, `#footCard`, `#colCard`, ตาราง `#rows`, `.right-rail`, `#preview-dialog`, `#dev-dialog` |
| 2394–2454 | **Core BOQ & Storage** | `KEY="boq-estimator-v1"`, `S`, `persist()`, `save()`, `loadVals()`, `applyTheme()`, `render()`, `calc()`, `say()` |
| 2455–3076 | **งานคาน + 3D** | `HK`, `barMass`, `wt()`, `r2()`, `FLOOR_PCT`, `beam()`, `crossSectionGeometry()`, `beamIsoSvg()`, `fig()`, `syncBeams()` |
| 3077–3200 | **Nav + Dev Mode** | `IC`, `G`, `READY_CATS`, `DEV_KEY`, `DEV_HASH`, `drawNav()`, `drawSum()`, `toggleDevModal()` |
| 3201–3584 | **งานดิน + 2D + 3D** | `SOILMAT`, `r2s()`, `uniqSoilName()`, `cleanLegacyName()`, `soilCompute()`, `soilIsoSvg()`, `GFIG`/`FFIG`, `sFigUpdate()` |
| 3585–4336 | **งานฐานราก 6 รูปทรง + 3D** | `FOOT_HOOK`, `FOOT_BARS`, `TIE_BARS`, `triPts()`, `signedArea2D()`, `clipLinePoly()`, `footCompute()`, `footIsoSvg()`, `footPlanSvg()`, `syncFoots()` |
| 4337–4743 | **งานเสา + 2D + 3D** | `COL_TIE_HOOK`, `colCompute()`, `colBarCoords()`, `colIsoSvg()`, `colSecSvg()`, `syncCols()` |
| 4744–4757 | **Number Formatter** | `INT_FIELDS`, `fmt2()`, `MutationObserver` บน `document.body` |

### จุดผูกพันข้ามส่วน (Hidden Couplings) ที่ต้องจัดการระหว่างแยกไฟล์
1. **ฟังก์ชันและค่าคงที่ที่ใช้ร่วมกันข้ามหมวด:**
   - อยู่ในคาน แต่ถูกเรียกจากฐานราก/เสา: `wt()`, `r2()`, `FLOOR_PCT`
   - อยู่ในดิน แต่ถูกเรียกจากฐานราก/เสา: `r2s()`, `uniqSoilName()`, `cleanLegacyName()`, `LEG`
   - อยู่ในฐานราก แต่ถูกเรียกจากเสา: `FOOT_HOOK`, `FOOT_BARS`, `TIE_BARS`, `signedArea2D()`
   - **แนวทางแก้:** ย้ายทั้งหมดไปอยู่ส่วนกลางที่โหลดก่อนโมดูล ได้แก่ `js/core/namespace.js`, `js/drawings/geometry.js` และ `js/modules/boq/boq.constants.js`
2. **โค้ดฉายภาพ 3D Isometric ซ้ำกัน 4 ชุด:** `beamIsoSvg`, `soilIsoSvg`, `footIsoSvg`, `colIsoSvg` → สกัดแกนหมุน/ฉายภาพ 3 มิติและการลากหมุน Pointer Drag เป็น Utility กลาง `js/drawings/iso3d.js`
3. **Input ข้อมูลโครงการใน `.hero`:** `#pname`, `#area`, `#theme` ถูกอ้างอิงตรงใน `save()`, `calc()`, `loadVals()`, `applyTheme()` → แยก State การเก็บค่าไว้ที่ `storage.js` และผูก Null-safe กับหน้า `ข้อมูลโครงการ` และ Topbar theme switcher
4. **`fmt2` (`MutationObserver`):** เดิมจับ `<input type="number">` ทั้งหน้า `document.body` → จำกัดขอบเขตให้ทำงานเฉพาะภายใน `#view-boq` เพื่อไม่กระทบอินพุตจำนวนเต็มในหน้า Dashboard / Settings

---

## 2. สถาปัตยกรรมแบบโมดูลเป้าหมาย (Target Modular Architecture)

### โครงสร้างโฟลเดอร์
```text
D:\boq-estimator\
├── index.html                        # App Shell (โหลด CSS, Config, Core, Layout, Modules ตามลำดับ)
├── .nojekyll                         # คงไว้สำหรับ GitHub Pages
├── serve.py                          # Dev Live-Reload Server (ตรวจไฟล์ .html/.css/.js/.json แบบ recursive)
├── docs/                             # เอกสารโครงการภาษาไทย 6 ไฟล์
├── assets/
│   └── blueprint-bg.svg              # ลายเส้นสถาปัตยกรรม-โครงสร้าง-เครน (3–6% opacity)
├── css/
│   ├── tokens.css                    # Design Tokens (Dark Enterprise + Light Mode)
│   ├── base.css                      # Reset, Typography, Form Controls, Buttons, Modals, Toast
│   ├── layout.css                    # Topbar (60px), Sidebar (60/280px), Blueprint Layer, Responsive
│   ├── dashboard.css                 # Dashboard 70:30, Greeting, Metric Cards, Favorites, Recent
│   ├── boq.css                       # Styles ของโมดูล BOQ, Tables, 2D/3D Previews, Right Rail
│   └── print.css                     # @media print (ซ่อน App Shell, คงฟอร์แมตเอกสาร BOQ เดิม)
├── config/
│   ├── platform.config.js            # ค่าตั้งต้นแพลตฟอร์ม, ชื่อแพลตฟอร์มเริ่มต้น, ประกาศ
│   └── navigation.config.js          # โครงสร้างเมนู 3 ระดับ (เพิ่มโมดูลใหม่ได้จากไฟล์นี้)
├── js/
│   ├── core/
│   │   ├── namespace.js              # window.CEP + Helpers ($, f, esc, num, r2, r2s, say)
│   │   ├── storage.js                # LocalStorage boq-estimator-v1 (เดิม) + ce-platform-v1 (แพลตฟอร์ม)
│   │   ├── theme.js                  # ระบบสลับธีม Dark Enterprise / Light / Auto
│   │   ├── dev-mode.js               # โหมดผู้พัฒนา (DEV_HASH, sessionStorage, Ctrl+Shift+D)
│   │   ├── router.js                 # Route Controller + บันทึกประวัติล่าสุด + Guard เมนู WIP
│   │   └── icons.js                  # คลัง Outline SVG Icons (20–22px, ไม่ใช้ Emoji)
│   ├── layout/
│   │   ├── topbar.js                 # Fixed Topbar, Command Search (Ctrl+K), Quick Actions
│   │   └── sidebar.js                # Collapsible Sidebar 3 ระดับ, Tooltip, Badges, Lock/Unlock
│   ├── drawings/
│   │   ├── geometry.js               # triPts, triInset, polyPerim, signedArea2D, clipLinePoly
│   │   └── iso3d.js                  # Shared 3D Isometric Projection + Pointer-Drag Handler
│   ├── modules/
│   │   ├── dashboard/
│   │   │   └── dashboard.js          # หน้าหลัก 70:30, เวลาไทยเรียลไทม์, โปรด, ล่าสุด, Empty States
│   │   └── boq/
│   │       ├── boq.constants.js      # PRESETS, barMass, FLOOR_PCT, HK, SOILMAT, HOOK tables
│   │       ├── boq.core.js           # Project Info, ตาราง BOQ, สรุปราคา, CSV, Print, fmt2
│   │       ├── soil.module.js        # งานดิน (คำนวณ + 2D + 3D + Reset + Sync)
│   │       ├── footing.module.js     # งานฐานราก 6 รูปทรง (คำนวณ + 2D + 3D + Reset + Sync)
│   │       ├── column.module.js      # งานเสา (คำนวณ + 2D + 3D + Reset + Sync)
│   │       └── beam.module.js        # งานคาน (คำนวณ + 2D + 3D + Reset + Sync)
│   └── app.js                        # Bootstrap: โหลด Config, Render Shell, Bind Global Events
└── tests/
    ├── baseline_snapshot.json        # ผลคำนวณมาตรฐานเดิมทุกหมวด
    └── verify_platform.py            # สคริปต์ตรวจไวยากรณ์ โครงสร้าง และ Regression
```

### รูปแบบการโหลด JavaScript: Classic Deferred Scripts + `window.CEP`
- ใช้ `<script defer src="./...">` เรียงตามลำดับ Dependency (`config` → `core` → `drawings` → `layout` → `modules` → `app.js`)
- **เหตุผล:**
  1. ทำงานได้ครบทั้ง GitHub Pages (`https://peedataor-afk.github.io/boq-estimator/`), `serve.py`, และเปิดไฟล์ออฟไลน์ (`file://` ซึ่ง ES Module `type="module"` จะถูกเบราว์เซอร์บล็อก CORS)
  2. ไม่ต้องใช้ Node.js, Vite, Webpack หรือ Framework
  3. ใช้ Relative Paths (`./css/...`, `./js/...`) ทั้งหมดจึงรองรับ Subpath บน GitHub Pages 100%

---

## 3. สัญญาข้อมูล (Data Storage Schema)

| Storage Key | ประเภท | ข้อมูลที่เก็บ | นโยบายความเข้ากันได้ |
|---|---|---|---|
| `boq-estimator-v1` | `localStorage` | `rows`, `vals` (`pname`, `area`, `ovh`, `cont`, `vat`, `theme`), `beams`, `activeBeam`, `soil`, `footings`, `columns` | **ห้ามเปลี่ยนโครงสร้างเดิม 100%** ข้อมูลนักศึกษาเดิมต้องเปิดใช้ต่อได้ทันที |
| `ce-platform-v1` | `localStorage` | `platformName`, `userLabel`, `sidebarCollapsed`, `expandedMenus`, `favorites`, `recent`, `activeRoute`, `themeDefaultMigrated`, `workspaceSplit` | เก็บสถานะแพลตฟอร์มใหม่และสัดส่วน Workspace แยกต่างหาก ไม่ปนกับข้อมูล BOQ |
| `boq-dev-mode` | `sessionStorage` | `'1'` เมื่อปลดล็อกโหมดผู้พัฒนา (ตรวจ Hash ฝั่งไคลเอนต์ใน `dev-mode.js`) | ปิดแท็บแล้วล็อกกลับอัตโนมัติ ใช้เฉพาะการทดสอบ/ดู Preview ฝั่ง UI เท่านั้น แยกขาดจากระบบ Auth จริงในอนาคต |

---

## 4. สัญญาการเพิ่มเมนู 3 ระดับ (`config/navigation.config.js`)

แต่ละโหนดเมนูรองรับโครงสร้างเดียวกัน ทำให้เพิ่มโมดูลใหม่ได้ไม่จำกัด:
```js
{
  id: 'boq-structural-footing',
  label: 'งานฐานราก',
  icon: 'footing',       // ชื่อไอคอนจาก js/core/icons.js
  color: 'amber',        // กลุ่มสีไอคอน: blue | cyan | emerald | amber | violet | rose | teal | slate
  status: 'ready',       // 'ready' | 'wip' (ขึ้นป้าย "รอการอัปเดต" และล็อกเมื่อ !DEV)
  route: 'boq/footing',  // route เป้าหมายเมื่อคลิก
  searchable: true,      // แสดงใน Ctrl+K Search
  children: []           // รองรับซ้อนได้สูงสุด 3 ระดับ
}
```

### กฎการทำงานของ Router, Hash Routing & Guard
1. รองรับ **Hash-Based Routing (`#/<route>`)** และเหตุการณ์ `hashchange` (เช่น `#/dashboard`, `#/boq`, `#/boq/soil`, `#/boq/footing`) เพื่อรองรับ Browser Back/Forward และ Refresh บน GitHub Pages ได้สมบูรณ์
2. การกำหนด Route ใน `config/navigation.config.js` แยกชัดเจน (`boq` สำหรับ BOQ Dashboard ระดับที่ 2, `boq-structural` เป็น Group Accordion โดยไม่แย่ง Route `boq/soil` ทำให้ Breadcrumb แสดง `หน้าหลัก > ประมาณราคาก่อสร้าง > งานโครงสร้าง > งานดิน` ตรงกันทุกจุด)
1. หากโหนดมี `status === 'wip'` และ `!DEV` → Sidebar แสดงไอคอนแม่กุญแจพร้อม `aria-disabled="true"` + `data-locked="1"` และ Tooltip `"อยู่ระหว่างการพัฒนา"` เมื่อ Hover/Focus/Touch; Router ปฏิเสธการเปิดทั้งจาก UI และจากการพิมพ์ URL `#/<wip>` โดยตรง
2. เวอร์ชันแพลตฟอร์มกำหนดจากศูนย์กลางที่ `CEP.config.platform.version` (`2.0.0`) และแสดงผลตรงกันทั้ง Dashboard หลักและหน้าตั้งค่าระบบ (`#/settings`)
4. หาก `DEV === true` (ปลดล็อกโหมดผู้พัฒนา) → คลิกเข้าดู/ทดสอบหน้า WIP หรือแท็บในเมนู `"หมวดเพิ่มเติม"` ได้ และเมื่อล็อกกลับ (`!DEV`) ขณะอยู่ในหน้า `wip` ระบบจะเด้งกลับหน้า `dashboard` อัตโนมัติ
5. แถบ `#boqSplitter` และ `#boqResetSplitBtn` จัดสัดส่วนพื้นที่ทำงานฝั่งซ้าย/ขวา (`38%–70%`) พร้อม `resetPreviewViewport()` รีเซ็ตตำแหน่งรูปประกอบเมื่อเปลี่ยนหมวดงาน และบันทึกสัดส่วนใน `ce-platform-v1.workspaceSplit` โดยไม่รบกวน `boq-estimator-v1`

---

## 5. กลยุทธ์ย้ายโค้ดและย้อนกลับ (Incremental Migration & Rollback)

- ทำทีละเฟส (`1.1` → `1.8`) และรัน `tests/verify_platform.py` เทียบ `baseline_snapshot.json` ทุกเฟส
- ไม่ลบโค้ดคำนวณเดิมจนกว่าจะย้ายและตรวจสอบในโมดูลใหม่ผ่าน 100%
- ยังไม่ `git commit` หรือ `git push` จนกว่าผู้ใช้จะตรวจสอบและอนุญาต (สามารถย้อนกลับเฉพาะไฟล์ด้วย `git checkout -- <file>` ได้ตลอดเวลา)
