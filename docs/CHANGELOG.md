# บันทึกการเปลี่ยนแปลงโครงการ (Changelog)

บันทึกการเปลี่ยนแปลงทั้งหมดของโครงการ **ช่างหัวใจฟู — Construction Engineering Platform (`D:\boq-estimator`)**

---

## [2.0.0] — 2026-12-18 (Phase 1.1–1.10 Release Readiness)

### Phase 1.10 — Final Testing, Version Control & Release Preparation (2026-12-18)
- **สำรองโปรเจกต์นอก Repository:** สร้างไฟล์ `D:\boq-estimator-backups\changhuajaifu-v2.0.0-20261218-1257.zip` (ครอบคลุม `38 ไฟล์`, `184,347 bytes`, ตรวจสอบ `testzip()` สมบูรณ์ และไม่รวม `.git`/แคช/รหัสผ่าน)
- **ปรับจูน UX/UI และแสดงเวอร์ชันจากศูนย์กลาง (`dashboard.js`, `router.js`, `css/dashboard.css`, `css/boq.css`):**
  - ลบข้อความ `"กำลังพัฒนา"` ที่ซ้ำกันใน `collectWipModules` (เปลี่ยนข้อความรองเป็นการระบุ `"โมดูลหลักของแพลตฟอร์ม"`) และหัวข้อส่วนโมดูลที่กำลังพัฒนา
  - แสดงเวอร์ชัน **`v2.0.0`** จากแหล่งกลาง `CEP.config.platform.version` ทั้งบนการ์ดสถานะระบบใน Dashboard และหน้า `ตั้งค่าระบบ` พร้อมกำหนด `overflow-wrap: anywhere` สำหรับตัวเลขมูลค่าสูง
  - ซ่อน `#boqResetSplitBtn` อัตโนมัติบนหน้าจอ Tablet/Mobile ที่ไม่มี Split Panel (`<= 1023px` และเมื่อ Sidebar กางที่ `<= 1220px`)
- **ตรวจสอบความปลอดภัย GitHub Pages และความถูกต้องก่อนเผยแพร่ (`tests/verify_platform.py`, Subpath Simulation):**
  - ลบรหัสทดสอบแบบ Plaintext ออกจาก `tests/verify_platform.py` เหลือเฉพาะการตรวจ Format & Non-secret FNV-1a Self-Test และเพิ่ม Check 10e ตรวจสอบ SemVer กับการไม่ฝัง Local Path/Host (`D:\`, `C:\`, `file:///`, `127.0.0.1`, `localhost`) ในโค้ด Production
  - จำลองการเปิดผ่าน Subdirectory **`/boq-estimator/`** แบบบังคับ Case-Sensitive Path บน Linux: ทั้ง **28/28 Assets** ตอบกลับ `HTTP 200` (0 404, 0 Console Errors) รองรับ Direct Hash URL `#/boq/footing` และการบล็อก `#/planning`
  - ทดสอบ End-to-End **26 ขั้นตอน** (`โครงการทดสอบระบบ Phase 1.10`, พื้นที่ `150 ตร.ม.`) ครบทั้ง 4 หมวด → กรอกราคาวัสดุ/แรง → ตรวจผลคำนวณทุกแถวและสรุปราคา (`รวม 1,018,576.89 บาท`, `6,790.51 บาท/ตร.ม.`) เทียบสูตรอิสระตรงกัน **100%** → CSV (`29` บรรทัด) / Print PDF (`234,476 B`) / Reload Persistence / แก้ไขส่ง BOQ ซ้ำไม่เกิดรายการซ้ำ / รีเซ็ต 4 หมวด / Browser Back-Forward / Dark & Light Mode
- **กำหนดมาตรฐาน Semantic Versioning (`docs/DEVELOPMENT_RULES.md`):** เพิ่มข้อกำหนด `MAJOR.MINOR.PATCH` และแยก Developer Mode ฝั่งไคลเอนต์ออกจาก Authentication ฝั่งเซิร์ฟเวอร์ในอนาคตอย่างชัดเจน
- **ผลการตรวจสอบสุดท้าย:** `python tests/verify_platform.py --strict-ui` ผ่านครบ **10/10 ด่าน** (`ALL_PLATFORM_CHECKS_PASSED`)

### Phase 1.9 — ปรับปรุง UX/UI, Hash Routing, BOQ Dashboard ระดับ 2 และทดสอบ Browser E2E (2026-12-18)
- **สำรองโค้ด Local Snapshot นอก Repository:** สำรองไฟล์ทั้งหมดใน Working Tree (`38 ไฟล์`) ก่อนแก้ไข โดยคง `HEAD` (`dc2d38d`) และไม่แตะ `origin/main`
- **ปรับปรุง Sidebar แสดงชื่อภาษาไทยครบถ้วน (`js/layout/sidebar.js`, `css/layout.css`):**
  - นำป้ายข้อความ `"รอการอัปเดต"` ออกจาก Sidebar เพื่อเพิ่มพื้นที่ให้ชื่อเมนูเต็ม (รองรับการตัดบรรทัด 2 บรรทัดโดยไม่ถูกตัด `...` และไม่เพิ่มความกว้างเกิน `280px`)
  - คงไอคอนกุญแจและระบบล็อกเดิม พร้อมใช้ `aria-disabled="true"` + `data-locked="1"` ให้แสดง Tooltip `"อยู่ระหว่างการพัฒนา"` รองรับทั้ง Mouse Hover, Keyboard Focus และ Touch Tap
- **ลดการนำทางซ้ำซ้อนและแยก Dashboard 2 ระดับ (`config/navigation.config.js`, `js/modules/boq/boq.core.js`, `js/modules/dashboard/dashboard.js`, `css/boq.css`, `index.html`):**
  - แยก **Level 1 Main Platform Dashboard (`#/dashboard`)** ออกจาก **Level 2 BOQ Dashboard (`#/boq`, `#boqDashboard`)** ที่แสดงโครงการ พื้นที่ใช้สอย KPI BOQ จริง ค่าวัสดุ/แรง ยอดรวม ราคา/ตร.ม. (ป้องกันการหารด้วยศูนย์) รายการที่ยังไม่กรอกราคา และหมวดงานทั้งหมด
  - เปลี่ยนการ์ดหมวดงานขนาดใหญ่ภายในหน้าคำนวณเป็น **Compact Navigation Tabs** ความสูง `~46px` พร้อมปุ่ม `"ภาพรวม"` และเมนู Dropdown `"หมวดเพิ่มเติม"` เพื่อเพิ่มพื้นที่ทำงานและรูปประกอบ
- **ปรับภาษาสำหรับผู้ใช้ทั่วไป (`dashboard.js`, `boq.core.js`, `topbar.js`, `dev-mode.js`, `router.js`, `index.html`):**
  - เปลี่ยนข้อความเทคนิค `"ข้อมูลจริงจาก LocalStorage"` → `"ข้อมูลโครงการปัจจุบัน"`, `"LocalStorage"` (ข้อความแสดงผล) → `"บันทึกไว้ในอุปกรณ์นี้"`, `"ตั้งค่าระบบแพลตฟอร์ม"` → `"ตั้งค่าระบบ"`, `"ตาราง BOQ และส่งออก"` → `"ตารางประมาณราคา (BOQ)"`, และ `"รอการอัปเดต"` → `"กำลังพัฒนา"`
- **แก้ไข Breadcrumb & Hash-Based Routing (`js/core/router.js`, `config/navigation.config.js`):**
  - เพิ่ม Node `ภาพรวมประมาณราคา` (`route: 'boq'`) และถอด Route ซ้ำออกจาก `งานโครงสร้าง` ทำให้ Breadcrumb ของงานดินแสดง `หน้าหลัก > ประมาณราคาก่อสร้าง > งานโครงสร้าง > งานดิน` ตรงกันทุกตำแหน่ง
  - เพิ่ม `#/<route>` Hash Routing (`hashchange`), รองรับ Browser Back/Forward, คงสถานะเมื่อ Refresh บน GitHub Pages และบล็อกการเข้าถึง Route WIP ผ่าน URL โดยตรงเมื่อยังไม่เปิดโหมดผู้พัฒนา
- **ปรับปรุงพื้นที่ทำงานวิศวกรรม ความคมชัด และ Typography (`index.html`, `boq.core.js`, `css/tokens.css`, `css/boq.css`, `css/dashboard.css`, `css/print.css`):**
  - เพิ่มแถบแบ่งสัดส่วนแบบลากปรับได้ (`#boqSplitter`) + ปุ่ม `"คืนสัดส่วน"` (`#boqResetSplitBtn`) บันทึกใน `ce-platform-v1.workspaceSplit` พร้อมรีเซ็ตตำแหน่งมุมมองรูปประกอบ (`resetPreviewViewport()`) เมื่อเปลี่ยนหมวดงาน
  - เพิ่ม Token `--svg-blue` (`#60A5FA` / `#1D4ED8`), `--svg-cyan` (`#38BDF8` / `#0369A1`), `--svg-ink` พร้อม Stroke Halo บนตัวเลข SVG และปรับฟอนต์ไทยให้สม่ำเสมอ อ่านง่าย ไม่ตัดวรรณยุกต์ทั้งหน้าต่างปกติและ Responsive/Mobile + เพิ่ม `<link rel="icon">` SVG ป้องกัน Console 404
- **ผลการทดสอบจริงล่าสุด:**
  - **Regression Suite (`python tests/verify_platform.py --strict-ui`):** ผ่านครบ **10/10 ด่าน** (`Check 1–10`, `9/9 [EXACT MATCH]`, `22 Golden Master Cases`, 0 Emoji, 0 CSS Gradients)
  - **Real Chrome Headless E2E (แยก Profile ทดสอบ):** ผ่านครบ **29/29 รายการตรวจสอบ** (`T1–T18` ฟีเจอร์หลักรวม Splitter 3D Drag CSV Export และ `Page.printToPDF`, หน้าจอ **7 ขนาด** `1920×1080` ถึง `390×844`, Zoom **4 ระดับ** `100%–200%`, **0 Console Errors**, **0 JS Exceptions**)

### Phase 1.8 — ทดสอบ Regression เต็มรูปแบบและปิดระยะที่ 1 (2026-12-18)
- **ปรับเวอร์ชันแพลตฟอร์ม (`config/platform.config.js`):**
  - อัปเดต `CEP.config.platform.version` จาก `'2.0.0-phase1.3'` เป็น `'2.0.0'` เพื่อปิดระยะที่ 1 ของแพลตฟอร์ม **ช่างหัวใจฟู — Construction Engineering Platform**
- **ขยายชุดทดสอบอัตโนมัติเป็น 9 ด่าน (`tests/verify_platform.py`):**
  - เพิ่ม **Check 9 (`check_platform_integration`)** ตรวจสอบความสมบูรณ์เชิงบูรณาการทั้งแพลตฟอร์ม:
    1. **Icon Integrity:** ไอคอนที่เรียกผ่าน `CEP.icons.svg(...)` และใน `navigation.config.js` / `dashboard.js` ครบตรงกับคลังไอคอน `PATHS` (62 ไอคอน)
    2. **DOM `$("id")` Resolution:** ตรวจการอ้างอิง DOM ID (183 IDs) ข้าม `index.html` และสคริปต์ทั้งหมด รวมถึงฟอร์มคานแบบ Dynamic (`b_<key>` จาก `BF`)
    3. **Script Load-Order Audit:** ตรวจลำดับ `<script defer>` ทั้ง 20 ไฟล์ไม่ให้เกิดการ Destructure Namespace ก่อนส่งออก
    4. **Navigation Tree & WIP Lock Audit:** ตรวจเมนูหลักครบ 13 หมวด, Route พร้อมใช้งาน (`ready`), และสถานะล็อกหมวดรออัปเดต (`wip`) สำหรับโหมดผู้ใช้ทั่วไป/ผู้พัฒนา
    5. **Blueprint & Print PDF Audit:** ตรวจความสมดุลแท็กของ `assets/blueprint-bg.svg`, ตรวจ Zero CSS Flashy Gradients ใน CSS ทั้ง 6 ไฟล์, และตรวจกฎ Print Dark-Mode-Safe (`css/print.css`)
- **อัปเดตเอกสารปิด Phase 1 (`docs/ROADMAP.md`, `docs/CHANGELOG.md`):**
  - บันทึกสถานะระยะที่ 1 เสร็จสมบูรณ์และรอการตรวจสอบจากผู้ใช้ก่อนสั่ง Commit / Push ขึ้น GitHub Pages
- **ผลการตรวจสอบสุดท้าย:** `python tests/verify_platform.py --strict-ui` ผ่านครบ **9/9 ด่าน** (`ALL_PLATFORM_CHECKS_PASSED`: `26 external local assets`, `9/9 [EXACT MATCH]`, `22 Golden Master Cases`, 0 Emoji, 62 SVG icons, 183 DOM IDs, 13 nav groups, 0 gradients) และเสิร์ฟครบทั้ง **28 URLs (`HTTP 200`)** บน `http://127.0.0.1:8000`

### Phase 1.7 — ปรับปรุง Responsive Design, Contrast, Motion 250ms และ Print PDF (2026-12-18)
- **พิมพ์เอกสาร PDF สะอาดทั้ง Dark และ Light Mode (`css/print.css`):**
  - รีเซ็ต Design Tokens ภายใน `@media print` เป็นพื้นขาว-หมึกดำโดยเฉพาะ เพื่อป้องกันรายงาน PDF เป็นพื้นมืดเมื่อสั่งพิมพ์ขณะใช้งาน Dark Mode, แสดงข้อมูลโครงการเสมอ, ป้องกันตาราง/กล่องสรุปราคาขาดครึ่งหน้า, และซ่อน App Shell ทั้งหมด
- **Contrast & Accessibility (`css/base.css`, `css/dashboard.css`, `css/boq.css`):**
  - ปรับ `<select><option>` ให้เข้ากับ Dark Enterprise ไม่กระพริบสีขาว, เพิ่ม `@media (prefers-reduced-motion: reduce)`, ปรับความคมชัดของ `.dash-notice-card` ใน Light Mode (`#B45309` ระดับ WCAG AA) และปรับ `::placeholder` ทั้งสองธีมให้อ่านสบายตา
- **Responsive Breakpoints & Motion `250ms` (`css/boq.css`, `css/layout.css`, `js/layout/sidebar.js`):**
  - เพิ่ม Breakpoint `max-width: 1180px` เมื่อ Sidebar ขยายและขยาย `960px` เพื่อไม่ให้แบบ 2D/3D และฟอร์มคำนวณถูกบีบแคบบน Laptop/Tablet, เพิ่ม `-webkit-overflow-scrolling: touch` สำหรับตารางบนมือถือ, จัดระยะ Topbar `< 480px` และตัดข้อความ `#boqProjectChip` ไม่ให้ล้นจอ 360px
  - เพิ่ม Keyframe Transition `cepViewIn` (`250ms ease`) เมื่อเปลี่ยนมุมมอง, ปิด Mobile Drawer ด้วยปุ่ม `Esc` และรีเซ็ต Drawer อัตโนมัติเมื่อขยายหน้าจอ
- **ผลการตรวจสอบ:** `python tests/verify_platform.py --strict-ui` ผ่านครบ 8/8 ด่าน (`9/9 [EXACT MATCH]`, `22 Golden Master Cases`, 0 Emoji) และเสิร์ฟครบทั้ง 28 URLs (`HTTP 200`) ที่ `http://127.0.0.1:8000`

### Phase 1.6 — นำระบบ BOQ เดิมเข้าสู่แพลตฟอร์มและซิงก์ Router เต็มรูปแบบ (2026-12-18)
- **ซิงก์การนำทาง 2 ทิศทาง (Two-Way Router ↔ BOQ Sync):**
  - เพิ่ม `CEP.router.syncRoute()` ใน `js/core/router.js` และผูกกับ `tabToRoute()` / `openRoute()` ใน `js/modules/boq/boq.core.js` — กดแท็บ `#nav` ภายใน BOQ แล้ว Sidebar 3 ระดับ, Topbar, Breadcrumb และประวัติ `recent` อัปเดตตรงกันอัตโนมัติโดยไม่เกิด Recursion
- **แถบ Breadcrumb & ย่อ/ขยายข้อมูลโครงการ (`#boqBreadcrumbBar`, `#boqProjectBar`):**
  - เพิ่ม Breadcrumb นำทางคลิกได้ (`หน้าหลัก › ประมาณราคาก่อสร้าง › งานโครงสร้าง › ...`) พร้อมปุ่ม **ข้อมูลโครงการ** (ย่อ `#boqProjectBar` บนหน้าคำนวณแต่ยังคง `#pname`/`#area`/`#theme` ใน DOM และแสดงอัตโนมัติตอนพิมพ์ PDF), ปุ่มปักหมุด **รายการโปรด** ประจำหมวด, และปุ่ม **พิมพ์ PDF**
- **ปรับ Flat Dark Enterprise CSS (`css/boq.css`, `css/layout.css`, `css/print.css`):**
  - ลบ `.hero*` Legacy CSS ที่ไม่ใช้แล้ว และเปลี่ยน Gradient ฉูดฉาดบน `button.primary`, `.tile.on`, `.grand` เป็นโทนสี Enterprise Flat (`--bg-topbar #25333B` / `--primary #2563EB`) ที่คมชัดทั้ง Dark และ Light Mode
- **ผลการตรวจสอบ:** `python tests/verify_platform.py --strict-ui` ผ่านครบ 8/8 ด่าน (`9/9 [EXACT MATCH]`, `22 Golden Master Cases`, 0 Emoji) และเสิร์ฟครบทั้ง 28 URLs (`HTTP 200`) ที่ `http://127.0.0.1:8000`

### Phase 1.5 — พัฒนา Dashboard หลักแบบ 70:30 (2026-12-18)
- **สร้างโมดูล Dashboard (`css/dashboard.css`, `js/modules/dashboard/dashboard.js`) ตามภาพอ้างอิง (`70:30`):**
  - **ส่วนหัว Typographic (ไม่มี Hero Gradient):** ชื่อแพลตฟอร์ม **`ช่างหัวใจฟู`** แก้ไขได้แบบ Inline (บันทึกใน `ce-platform-v1.platformName` พร้อมอัปเดต Title), ข้อความทักทายตามช่วงเวลา (+ ชื่อผู้ใช้งานแบบกรอกเองได้ ไม่สร้างชื่อปลอม) และวันที่/เวลาไทยเรียลไทม์
  - **ภาพรวมโครงการ (4 การ์ด KPI):** แสดงข้อมูลจริงจาก `boq-estimator-v1` (ชื่อโครงการ/พื้นที่, จำนวนรายการ BOQ + สัดส่วนวัสดุ/แรง, ยอดประมาณการรวม + เฉลี่ยต่อ ตร.ม., จำนวนร่างคำนวณทั้งหมด 4 หมวด)
  - **เครื่องมือที่พร้อมใช้งาน + ตัวกรอง Pills:** การ์ดทางลัด 8 เครื่องมือพร้อมปุ่มกรอง (`ทั้งหมด` / `งานโครงสร้าง` / `BOQ และราคา` / `ระบบ`), ตัวเลขสถานะจริงรายหมวด และปุ่มดาวปักหมุดรายการโปรด
  - **โมดูลที่กำลังพัฒนา:** ดึงรายการ `wip` จริงจาก `navigation.config.js` แสดงสถานะ `รอการอัปเดต` + ล็อกเมนูที่ยังไม่เปิดใช้งาน (ปลดล็อกได้เมื่อเข้าโหมดผู้พัฒนา)
  - **คอลัมน์ขวา 30%:** การ์ดประกาศและข่าวสาร (โทนสี Amber พร้อม Empty State จริง), การ์ดรายการโปรดพร้อมโหมด `จัดลำดับ/แก้ไข` (เลื่อนขึ้น/ลง/ลบ), แถบ `ใช้ล่าสุด` แบบไอคอน + ปุ่ม `ล้าง`, และการ์ดสถานะระบบ
- **เพิ่มไอคอน SVG:** เพิ่ม `star-filled`, `arrow-up`, `arrow-down`, `trash`, `sliders` ใน `js/core/icons.js`
- **ผลการตรวจสอบ:** `python tests/verify_platform.py --strict-ui` ผ่านครบ 8/8 ด่าน (`26 external local assets`, `9/9 [EXACT MATCH]`, `22 Golden Master Cases`, 0 Emoji) และเสิร์ฟครบทั้ง 28 URLs (`HTTP 200`) ที่ `http://127.0.0.1:8000`

### Phase 1.4 — พัฒนา App Shell โฉมใหม่ Modern Dark Enterprise (2026-12-18)
- **ระบบสีและโครงสร้างหน้าจอใหม่ (Modern Dark Enterprise Dashboard):**
  - ปรับ `css/tokens.css`, `css/base.css`, `css/boq.css`, `css/print.css` และเพิ่ม `css/layout.css` ตาม Spec สี Dark Enterprise (`#1E1F22`, `#181D23`, `#25333B`, `#272728`, `#323337`, `#414348`, `#F1F1F1`, `#B0B3B8`, `#2563EB`) เป็นค่าเริ่มต้น พร้อมคงระบบสลับธีม Light / Dark / Auto และจัดหน้า Print PDF ให้ซ่อน App Shell อัตโนมัติ
  - เพิ่มลายเส้นพื้นหลังวิศวกรรม `assets/blueprint-bg.svg` (โครงสร้างอาคาร + ฐานราก + ทาวเวอร์เครน) ที่ความโปร่งใส 4.5–5.5%
  - สร้างคลังไอคอน Outline SVG `js/core/icons.js` และลบ Emoji (`🔒`, `🔓`, `⚠`, `ℹ`, `↺`) ออกจาก UI ทั้งระบบ 100%
- **Topbar, Collapsible Sidebar 3 ระดับ และ Router:**
  - `js/layout/topbar.js` — Topbar ตรึงบน `60px` (`#25333B`) พร้อมปุ่มสลับ Sidebar, ช่องค้นหา **`Ctrl+K` Command Search Palette** (`#cmd-dialog`), ป้ายตัวเลขรายการ BOQ สด, ปุ่มสรุปราคา, โหมดผู้พัฒนา (`#devBtn`), และปุ่มสลับธีม
  - `js/layout/sidebar.js` — Sidebar พับ/ขยาย `60px` ↔ `280px` (`250ms ease`) แสดงเมนู 3 ระดับ 13 หมวดหลักจาก `config/navigation.config.js` พร้อม Container ไอคอนแยกสี, Accordion, ป้าย `รอการอัปเดต` + ล็อกเมนูที่ยังไม่เสร็จ, Tooltip ตอนพับเก็บ และ Drawer บนมือถือ
  - `js/core/router.js` — ระบบเปลี่ยนเส้นทางระหว่าง Dashboard Shell, โมดูล BOQ (`boq/*`), รายการโปรด, ตั้งค่าระบบ, และหน้าผู้พัฒนา พร้อมบันทึกประวัติล่าสุดใน `ce-platform-v1` และ Guard ป้องกันการเข้าหน้า WIP เมื่อยังไม่ปลดล็อก
- **ผลการตรวจสอบ:** `python tests/verify_platform.py --strict-ui` ผ่านครบ 8/8 ด่าน (`24 external local assets`, `9/9 [EXACT MATCH]`, `22 Golden Master Cases`, 0 Emoji) และเสิร์ฟครบทั้ง 26 URLs (`HTTP 200`) ที่ `http://127.0.0.1:8000`

### Phase 1.3 — แยกโครงสร้างไฟล์แบบ Modular (2026-12-18)
- **ปรับโครงสร้างไฟล์จาก Single-File `index.html` (4,760 บรรทัด → 287 บรรทัด)** โดยใช้ Classic Deferred Scripts (`<script defer src="./...">`) และ Namespace กลาง `window.CEP` เพื่อความเข้ากันได้ทั้ง `serve.py`, GitHub Pages และ `file://`:
  - **CSS (4 ไฟล์):** `css/tokens.css`, `css/base.css`, `css/boq.css`, `css/print.css` (รักษาลำดับ Cascade และ `@media print` เดิม 100%)
  - **Configuration (2 ไฟล์):** `config/platform.config.js` (ตั้งชื่อแพลตฟอร์มเริ่มต้น `ช่างหัวใจฟู`), `config/navigation.config.js` (เมนู 3 ระดับ 13 หมวดหลัก)
  - **Core & Drawings (6 ไฟล์):** `js/core/namespace.js`, `js/core/storage.js` (คง `boq-estimator-v1` + `nextUid()`), `js/core/theme.js`, `js/core/dev-mode.js`, `js/drawings/geometry.js`, `js/drawings/iso3d.js`
  - **BOQ Modules & Bootstrap (7 ไฟล์):** `js/modules/boq/boq.constants.js`, `js/modules/boq/boq.core.js`, `js/modules/boq/beam.module.js`, `js/modules/boq/soil.module.js`, `js/modules/boq/footing.module.js`, `js/modules/boq/column.module.js`, `js/app.js`
- **ผลการตรวจสอบ:**
  - `python tests/verify_platform.py`: ผ่าน 100% (`ALL_PLATFORM_CHECKS_PASSED` — ตรวจครบ 19 local assets, 14 ค่าคงที่, 22 Golden Master Cases, และ 9 Function Hashes `[EXACT MATCH]`)
  - ตรวจการเสิร์ฟผ่าน `serve.py` (`http://127.0.0.1:8000`): ทั้ง 20 URLs (HTML + 4 CSS + 15 JS) ตอบกลับ `HTTP 200` ด้วย MIME Type ถูกต้อง
  - *(หมายเหตุ: ตัวเชื่อมต่อ `chrome_devtools` MCP ไม่พร้อมใช้งานในเซสชันนี้ จึงยังไม่ได้คลิกทดสอบหน้าเว็บผ่าน Chrome อัตโนมัติ และยังไม่มีการ Commit/Push)*

### Phase 1.2 — วางระบบทดสอบและบันทึก Baseline ผลคำนวณ (2026-12-18)
- **เพิ่มชุดทดสอบมาตรฐาน (`tests/`):**
  - `tests/baseline_snapshot.json` — บันทึกผลคำนวณมาตรฐาน 22 ชุดทดสอบ (งานดิน 5 ชุด, งานฐานราก 6 รูปทรง/8 ชุด, งานเสา 4 ชุด, งานคาน 5 ชุด + ตารางสรุปราคา BOQ) พร้อมค่าคงที่ 14 รายการ (`FLOOR_PCT`, `barMass`, `HK`, `SOILMAT`, `FOOT_HOOK`, `TIE_HOOK`, `COL_TIE_HOOK`, `KEY`, `DEV_HASH`) และ Function Hashes 9 ฟังก์ชันบน Baseline `dc2d38d`
  - `tests/verify_platform.py` — สคริปต์ตรวจสอบ Regression อัตโนมัติ 8 ด่านด้วย Python Standard Library รองรับทั้ง Single-file `index.html` และสถาปัตยกรรม Modular ในอนาคต (`--generate-baseline`, `--strict-ui`) ครอบคลุมการตรวจโครงสร้าง CSS/JS/SVG, DOM IDs 56 รายการ, ค่าคงที่, สูตรคำนวณ, 22 Golden Master + เรขาคณิต 2D/3D และ `cleanLegacyName()`
- **ผลการตรวจ:** รัน `python tests/verify_platform.py` ผ่านครบทุกด่าน (`ALL_PLATFORM_CHECKS_PASSED`)
- *(หมายเหตุ: `index.html`, `.nojekyll`, `serve.py` และ `.git/info/exclude` ไม่ถูกแก้ไข และยังไม่มีการ Commit/Push)*

### Phase 1.1 — ตรวจสอบระบบและจัดทำเอกสารโครงการ (2026-12-18)
- **ตรวจสอบ Baseline:** ตรวจสอบ Source Code ของ `index.html` (4,760 บรรทัด), Git History (`f523cec`..`dc2d38d`), และโครงสร้างสภาพแวดล้อม (`serve.py`, `.nojekyll`, `.git/info/exclude`)
- **เพิ่มโฟลเดอร์ `docs/` (6 ไฟล์ภาษาไทย):**
  - `docs/PROJECT_VISION.md` — วิสัยทัศน์แพลตฟอร์ม, ชื่อเริ่มต้น `ช่างหัวใจฟู`, และแผนที่ 15 โมดูล
  - `docs/ARCHITECTURE.md` — โครงสร้างเดิม, แผนแยกไฟล์แบบ Modular (`window.CEP`), Schema `localStorage`, และความเสี่ยง
  - `docs/DESIGN_SYSTEM.md` — ระบบสี Dark Enterprise Dashboard, Layout `60px` / `280px`, `70:30`, ข้อห้าม Emoji
  - `docs/DEVELOPMENT_RULES.md` — กฎข้อบังคับ 18 ข้อ และตารางค่าคงที่วิศวกรรมที่ล็อกไว้
  - `docs/ROADMAP.md` — แผนการดำเนินงาน Phase 1.1–1.8 และระยะยาว
  - `docs/CHANGELOG.md` — ประวัติการเปลี่ยนแปลงตาม Git History
- *(หมายเหตุ: ยังไม่มีการแก้ไข `index.html` หรือ Commit/Push ใน Phase 1.1)*

---

## ประวัติเวอร์ชันที่ผ่านมา (Verified Git History)

### `[dc2d38d]` — 2026-12-13
**Add column calculator, 3D viewers for beam and soil, and clean labels**
- เพิ่มหมวด **งานเสา ค.ส.ล.** (`#colCard`, `#col-preview`): เสาตอม่อ ($A + B/3 + H$), เสาแต่ละชั้น ($A - 2C + 2H$), หน้าตัดสี่เหลี่ยมและเสากลม ($\varnothing$), แบบ 2D, ภาพ 3D ไอโซเมทริกหมุน 360°, ระบบแจ้งเตือน (`#cwarn`), และปุ่มรีเซ็ต
- เพิ่มภาพ **3D ไอโซเมทริกหมุนได้ 360°** ให้กับหมวด **งานคาน** (`beamIsoSvg`) และ **งานดิน** (`soilIsoSvg` แบบสลับ 2 โหมด หลุมขุด/พื้นที่ถม)
- ลบคำอ้างอิงตำรา/ตัวอย่างออกจากหน้าเว็บ ปรับเป็นแบบมาตรฐาน พร้อม `cleanLegacyName()` ล้างป้ายเดิมที่ค้างใน `localStorage`

### `[5fe9897]` — 2026-12-12
**Add WIP badges, lock unfinished tabs, and add Developer Mode**
- ติดป้ายสีเทา **`รอการอัปเดต`** ให้กลุ่มและหมวดที่ยังไม่เปิดใช้งาน พร้อมล็อกไม่ให้ผู้ใช้ทั่วไปคลิกเข้าดูได้
- เพิ่ม **โหมดผู้พัฒนา** (`#devBtn`, `#dev-dialog`, `Ctrl+Shift+D`, `sessionStorage['boq-dev-mode']`) สำหรับปลดล็อกทดสอบหมวดที่ยังไม่เสร็จ

### `[b9ac553]` — 2026-12-12
**Add footing calculator (Ch. 4), 6 Thai shapes, 3D viewer, geometry fixes, and reset buttons**
- เพิ่มหมวด **งานฐานราก ค.ส.ล.** (`#footCard`, `#foot-preview`) รองรับ 6 รูปทรงนิยมในไทย (สี่เหลี่ยม, สามเหลี่ยมตัดมุม, หัวลาด, ร่วม 2 เสา, ตีนเป็ด, วงกลม) พร้อมภาพ 3D หมุน 360°, รูปตัด 2D และแปลน 2D
- แก้ไขบั๊กเรขาคณิต 3D/2D (winding ของสามเหลี่ยม, การตัดปลายเหล็ก 3 ทิศทาง, ผิวซ้อนฐานหัวลาด, ป้าย 3D หลุดขอบ)
- เพิ่มกล่องแจ้งเตือนขนาดผิดปกติ (`#swarn`, `#fwarn`) และปุ่ม **รีเซ็ตค่าเริ่มต้น** ในงานคาน งานดิน และงานฐานราก

### `[f523cec]` — 2026-12-12
**Initial upload: BOQ estimator (beam + earthwork)**
- เผยแพร่เว็บแอปเริ่มต้น `index.html` (2,878 บรรทัด) และ `.nojekyll` ขึ้น GitHub Pages พร้อมระบบ BOQ, สรุปราคา, ข้อมูลโครงการ, งานคาน, งานดิน, รูป 2D และระบบ `localStorage`
