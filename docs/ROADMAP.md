# แผนการพัฒนาแพลตฟอร์ม (Roadmap)

---

## ระยะที่ 1: วางโครงสร้างแพลตฟอร์มหลักและปรับปรุง UX/UI (เสร็จสมบูรณ์)

| Phase | รายละเอียดงาน | สถานะ | เกณฑ์ผ่าน (Exit Criteria) |
|---|---|---|---|
| **Phase 1.1** | ตรวจสอบ Source Code ปัจจุบัน และจัดทำเอกสารโครงการภาษาไทยใน `docs/` ครบ 6 ไฟล์ | **เสร็จสิ้น** | มีเอกสาร 6 ไฟล์ครบถ้วน, `index.html` เดิมไม่ถูกแก้ไข |
| **Phase 1.2** | สร้าง `tests/baseline_snapshot.json` และสคริปต์ `tests/verify_platform.py` บันทึกผลคำนวณมาตรฐานเดิมทั้ง 4 หมวด | **เสร็จสิ้น** | สคริปต์รันผ่าน 100% บน Baseline ปัจจุบัน (`dc2d38d`) |
| **Phase 1.3** | แยกไฟล์จาก `index.html` แบบค่อยเป็นค่อยไป (`css/`, `config/`, `js/core/`, `js/drawings/`, `js/modules/boq/`) โดยคง UI เดิมไว้ก่อน | **เสร็จสิ้น** | แยก 4 CSS + 2 Config + 13 JS, `verify_platform.py` ผ่าน 100% (9/9 hashes `[EXACT MATCH]`) |
| **Phase 1.4** | พัฒนา App Shell ใหม่ (`Topbar 60px`, `Collapsible Sidebar 60/280px`, เมนู 3 ระดับ, `Ctrl+K`, ล็อก WIP + โหมดผู้พัฒนา, Blueprint BG, Outline SVG Icons) | **เสร็จสิ้น** | `verify_platform.py --strict-ui` ผ่านครบ 8/8 ด่าน (9/9 `[EXACT MATCH]`, 0 Emoji) |
| **Phase 1.5** | พัฒนา **Dashboard หลัก (`70:30`)** แสดงชื่อแพลตฟอร์มแก้ไขได้ (`ช่างหัวใจฟู`), คำทักทาย+เวลาไทย, ข้อมูล BOQ จริง, รายการโปรด, ประวัติล่าสุด, ประกาศ, Empty States | **เสร็จสิ้น** | ข้อมูลจริง 100%, ไม่มีตัวเลขปลอม, `--strict-ui` ผ่านครบ 8/8 |
| **Phase 1.6** | นำระบบ BOQ เดิมทั้งหมด (ข้อมูลโครงการ + ดิน + ฐานราก + เสา + คาน + ตาราง BOQ + สรุปราคา) เข้าสู่แพลตฟอร์มและ Router | **เสร็จสิ้น** | ซิงก์ Sidebar/Breadcrumb 2 ทาง, พับ Project Bar, ไร้ Gradient ฉูดฉาด, `--strict-ui` 8/8 |
| **Phase 1.7** | ปรับปรุง Responsive Design (Desktop / Tablet / Mobile Drawer), Dark/Light Contrast, Animation `250ms`, Print PDF (`css/print.css`) | **เสร็จสิ้น** | Responsive 3 ระดับ, Print PDF คุมโทนหมึกดำบนขาวทั้ง Dark/Light, `--strict-ui` 8/8 |
| **Phase 1.8** | ทดสอบ Regression เต็มรูปแบบทั้งหมด + อัปเดต `CHANGELOG.md` + รอคำสั่ง Commit/Push จากผู้ใช้ | **เสร็จสิ้น** | `verify_platform.py --strict-ui` ผ่าน 9/9 ด่าน 100%, เสิร์ฟครบ 28 URLs (`HTTP 200`), ตรวจครบทั้งผู้ใช้ทั่วไปและผู้พัฒนา |
| **Phase 1.9** | ปรับปรุง UX/UI, Sidebar แสดงชื่อครบ, ลด Nav ซ้ำซ้อน (`46px`), BOQ Dashboard ระดับ 2, Hash Routing, Split Workspace, Contrast SVG และ Browser E2E | **เสร็จสิ้น** | `verify_platform.py --strict-ui` ผ่าน 10/10 ด่าน (`9/9 [EXACT MATCH]`), Browser E2E ผ่าน 29 รายการ (7 จอ, 4 Zoom, Print PDF, 0 Errors) |
| **Phase 1.10** | ตรวจสอบความปลอดภัย/ความเข้ากันได้ GitHub Pages (`/boq-estimator/`), สำรอง ZIP, ปรับจูน UX สุดท้าย, ทดสอบ E2E 26 ขั้นตอนเทียบสูตรอิสระ และเตรียม Release v2.0.0 | **เสร็จสิ้น** | ZIP Backup สมบูรณ์, Subpath `/boq-estimator/` 28/28 `HTTP 200`, E2E 26 ขั้นตอนตรงผลคำนวณอิสระ 100%, `verify_platform.py --strict-ui` 10/10 |

---

## แผนระยะยาวหลังจบ Phase 1 (ยังไม่ดำเนินการในขณะนี้)

- **ระยะที่ 2 — ต่อยอดโมดูลถอดปริมาณที่รอการอัปเดต:**
  - งานโครงสร้าง: `งานพื้น`, `งานบันได`, `งานเหล็กเสริม (กรมบัญชีกลาง)`, `งานหลังคา`
  - งานสถาปัตยกรรม และ งานระบบ
- **ระยะที่ 3 — รองรับงานภาครัฐและเอกชนเต็มรูปแบบ:**
  - สลับโหมด **ภาครัฐ (ปร.4 / ปร.5 / ปร.6 + Factor F)** ↔ **เอกชน (ใบเสนอราคา)**
  - จัดการโครงการ (`โครงการของฉัน`: บันทึก/เปิดไฟล์ `.json`, คัดลอกโครงการ, ส่งออก Excel `.xlsx`)
- **ระยะที่ 4 — ระบบวางแผนงานก่อสร้าง (`Construction Planning`):**
  - WBS, Gantt Chart / Bar Chart, CPM (Critical Path Method), S-Curve, Cash Flow
- **ระยะที่ 5 — ระบบวิศวกรรม ปลั๊กอิน คลังความรู้ และสมาชิก:**
  - วิเคราะห์โครงสร้าง (Beam / Truss / Frame), เครื่องมือคำนวณ (คอนกรีต / สำรวจ / ทั่วไป)
  - ปลั๊กอิน SketchUp / Revit / AutoCAD, วิดีโอการเรียนรู้, ห้องสมุด E-Book, ศูนย์ดาวน์โหลด
  - ระบบสมาชิกและระบบจัดการสำหรับผู้รับเหมา/องค์กร (นักศึกษาใช้งานฟรีตลอด)
