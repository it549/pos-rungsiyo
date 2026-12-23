# S0 Preparation Checklist

> เอกสารนี้เป็น **Checklist ติดตามงาน S0 เท่านั้น** — ไม่ใช่ผลการทดสอบ ไม่เปลี่ยนแปลง Business Decision ใด ๆ
> ที่มา: `PROJECT_CONTEXT.md` §0, `docs/PHASE_1_4_BUSINESS_DECISION_REGISTER.md` (DR), `PHASE_1_4_TARGET_ARCHITECTURE.md` (TA), `PHASE_1_4_DATABASE_DESIGN.md` (DBD), `PHASE_1_4_WAREHOUSE_API_CONTRACT.md` (WC), `PHASE_1_4_DEVELOPMENT_ROADMAP.md` (RM)
> วันที่จัดทำ: 2026-12-22 · Strategy: **A** (พัฒนาส่วนที่พร้อมคู่ขนานกับการรวบรวมข้อมูลภายนอก — ดู §5)

## 0. กติกาของเอกสาร

### 0.1 สถานะ
`NOT_STARTED` · `IN_PROGRESS` · `WAITING_EXTERNAL` · `BLOCKED` · `COMPLETED` · `NOT_APPLICABLE`

- **COMPLETED ใช้ได้ก็ต่อเมื่อมีหลักฐานแนบในช่อง Evidence** (ไฟล์/ลิงก์/บันทึกการประชุมที่ผู้มีอำนาจรับรอง) — เอกสารนี้ตั้งทุกรายการเป็น `NOT_STARTED` เพราะยังไม่มีการดำเนินการและไม่มีหลักฐาน
- รายการที่ได้คำตอบจากบุคคลภายนอกแล้ว ต้องให้ **ผู้มีอำนาจตัดสินใจ (ผู้ใช้/เจ้าของธุรกิจ)** อนุมัติก่อนย้ายสถานะใน Decision Register จาก PENDING → CONFIRMED; เอกสารนี้ไม่เปลี่ยนสถานะของ DR เอง

### 0.2 ผู้รับผิดชอบ (ระบุเป็นบทบาท — ไม่ทราบชื่อบุคคล)
`Accounting` ฝ่ายบัญชี/ภาษี · `Warehouse Team` · `Business Owner` เจ้าของธุรกิจ/ผู้จัดการร้าน · `IT/Infra` · `POS Dev`
(ชื่อบุคคลที่รับผิดชอบจริง = **UNKNOWN** — ต้องให้ผู้ใช้ระบุก่อนเริ่มงาน)

### 0.3 ข้อควรระวังหลัก (จากเอกสารต้นทาง)
1. WC เป็น **Proposed Contract** — ห้ามถือว่าทีม Warehouse ยืนยันแล้ว (DR U-01)
2. **ห้ามสรุปว่ารองรับพิมพ์ไทยจนกว่าทดสอบเครื่องจริง** (C-15, PROJECT_CONTEXT §0 ข้อ 4)
3. **ห้ามกำหนดกฎภาษี/บัญชีแทนฝ่ายบัญชี** (C-10)
4. ข้อเสนอใน DR (D-xx) เป็น PROPOSED — ใช้เป็นหัวข้อหารือ ไม่ใช่คำตอบ
5. Test ID (`T-S*`, `T-P*`, `T-A*`, `T-N*`) อ้างอิงจาก TA §7.3

### 0.4 รูปแบบรายการ
ทุกรายการมีช่อง: ID · Task · Description · Owner · Dependency · Status · Required Information · Acceptance Criteria · Evidence · Notes
และมีช่องเฉพาะหมวด (S0.1: วิธีทดสอบ · S0.2: คำถาม/เหตุผล · S0.3: ประเด็น/ผู้อนุมัติ/ผลสรุปที่ต้องบันทึก)

---

## 1. Open Questions จากการตรวจเอกสาร (รายงาน — ไม่ได้แก้ไขเอกสารต้นทาง)

| OQ | พบที่ | รายละเอียด | ผู้ที่ควรตัดสิน/แก้ |
|---|---|---|---|
| OQ-01 | DBD §0 ข้อ 5, 6; DBD §8; RM S1 "Out", MoSCoW "Won't" | อ้างรหัส Decision ผิดเลข: DR กำหนด **C-17 = SQLite เดิมเป็นข้อมูลทดสอบ/ไม่ migrate**, **C-18 = เก็บ Supplier/PO/Serial/Warranty** แต่เอกสารเหล่านั้นอ้าง "C-18" สำหรับ SQLite และ "C-17, C-18" สำหรับฟีเจอร์ที่เก็บ — **แก้แล้ว 2026-12-23:** DBD §0 ข้อ 5 → C-18, ข้อ 6 → C-17, DBD §8 → C-17, RM S1 "Out" และ MoSCoW "Won't" → C-17 (เนื้อหาเดิมไม่เปลี่ยน แก้เฉพาะหมายเลขอ้างอิง) | POS Dev — **ปิดแล้ว** |
| OQ-02 | DBD §3.1, TA §3 ขั้นตอน 5, WC §6 S8 | อ้าง **P-09** เป็น "เพดาน price override / อายุ session" แต่ DR P-09 = *นโยบาย Admin Override แก้สถานะบิลค้าง*; เพดาน override อยู่ที่ **D-03**; อายุ session ไม่มีรหัสใน DR — **แก้แล้ว 2026-12-23:** DBD §3.1 (คอลัมน์ `max_price_override_percent`) และ TA §3 ขั้นตอน 5 → D-03; DBD §3.1 หมายเหตุอายุ session → "ไม่มีรหัสใน DR — OQ-02". **WC §6 S8 ตรวจแล้วใช้ P-09 ถูกต้อง** (การแก้ไขด้วยมือของผลลัพธ์ UNKNOWN) จึง *ไม่แก้* — ข้อสังเกตเดิมในส่วน WC คลาดเคลื่อน. **ยังเปิด:** อายุ session ยังไม่มีรหัสใน DR (ผู้ใช้ตัดสินว่าจะเพิ่มเป็นรายการ P-/U- ใหม่หรือไม่) | POS Dev + Business Owner — **ปิดบางส่วน** |
| OQ-03 | DBD §0/§1/§3.6 | ใช้ตัวยึดที่ไม่ใช่รหัสจริง: `P-Accounting`, `U-xx` — **แก้แล้ว 2026-12-23:** `P-Accounting` → C-10 (กฎ/วิธีปัดเศษเป็นของฝ่ายบัญชี; เลขที่บิลดู P-04) ; `U-xx` (Warehouse มี master ผู้ขายหรือไม่) → ระบุว่า "ยังไม่มีรหัสใน DR, ตรวจในงาน S0.2". **ยังเปิด:** ถ้าต้องการติดตามคำถามผู้ขายใน DR ต้องเพิ่มรายการ U- ใหม่ (ยังไม่ได้แก้ DR) | POS Dev — **ปิดบางส่วน** |
| OQ-04 | DR D-07 vs DR P-10 vs คำสั่ง S0.4 | **เจ้าของการตัดสิน Reservation TTL ไม่ตรงกัน**: D-07 ให้ Warehouse กำหนด TTL; P-10 ให้ Warehouse+POS Dev; คำสั่งงานนี้จัดเป็นหัวข้อ Business Owner/IT → รายการ S0.4-05 และ S0.2-07 แยกส่วน: *ความต้องการทางธุรกิจ (ลูกค้าโอนเงินนานแค่ไหน)* = Business Owner; *ความเป็นไปได้/เพดาน* = Warehouse Team. **ผู้ใช้ควรยืนยันการแบ่งนี้** | ผู้ใช้ |
| OQ-05 | DR D-08 vs คำสั่ง S0.3/S0.4 | "Refund กรณีรับเงินแล้วแต่ Warehouse Confirm ไม่สำเร็จ" ปรากฏทั้งใน S0.3 (Accounting) และ S0.4 (Business Owner) — แยกเป็น: *การปฏิบัติทางบัญชี/เอกสาร* (S0.3-08, S0.3-07) กับ *นโยบายธุรกิจ/ผู้อนุมัติ* (S0.4-07) | ผู้ใช้ยืนยัน |
| OQ-06 | RM §2 (S1) | RM **ไม่แบ่ง S1 เป็น S1.1, S1.2…** แต่คำสั่งงานอ้าง "S1.1 PostgreSQL Environment" — ยังไม่มีนิยามที่ตกลงของ S1.1; §5.2 ด้านล่างสมมติเพียงว่า S1.1 = การเตรียมสภาพแวดล้อม PostgreSQL ตามชื่อ | ผู้ใช้ |
| OQ-07 | RM Gate G-A | RM กำหนด G-A "ยืนยัน Foundation (Postgres + Decimal + greenfield migration)" ก่อน S1 — **ยังไม่มีบันทึกว่าผู้ใช้อนุมัติ DBD แล้ว**; DBD/WC/TA/RM ยังเป็นเอกสารเสนอที่รอผู้ใช้ตรวจ | ผู้ใช้ |
| OQ-08 | DBD §1 vs S0.3-03 | DBD เสนอ `numeric(14,2)`/`(14,4)` เป็น **PROPOSED** แต่ scale/กฎปัดเศษรอบัญชี — ถ้าบัญชีกำหนดต่างไป การแก้ภายหลังต้องทำ migration; ต้องตัดสินว่า S1 จะ (ก) รอคำตอบ scale หรือ (ข) เริ่มด้วยค่าชั่วคราวและยอมรับความเสี่ยงนั้น | ผู้ใช้ + Accounting |
| OQ-09 | RM S1/S10 | S1.1 ต้องเพิ่ม service PostgreSQL ใน Docker Compose = **แก้ไฟล์ compose** ซึ่งเป็นข้อห้ามของ Phase ที่ผ่านมาและของงานนี้ — ต้องมีการอนุมัติให้แก้ compose ก่อนเริ่ม S1.1 | ผู้ใช้ |
| OQ-10 | DR C-11/U-06 vs TA §7 | ยังไม่มีรุ่นอุปกรณ์ → ทุกรายการ S0.1 ต้องรอ S0.4-10 (ข้อมูลรุ่น) และตัวอุปกรณ์จริง; ระบุไม่ได้ว่า Spike เริ่มได้เมื่อไร | IT/Infra |
| OQ-11 | TA §7 T-A1 | Spike Chrome↔Agent ต้องมีโปรแกรมทดสอบฝั่ง Agent; **การสร้าง prototype (แม้ทิ้งหลังใช้) เป็นงานเขียนโค้ด** ซึ่งงานนี้ไม่ได้อนุญาต — ต้องขออนุมัติแยก หรือกำหนดว่าใช้เครื่องมือสำเร็จรูป | ผู้ใช้ |
| OQ-12 | DR C-13 vs WC §3.3 | C-13: ไม่เรียก Warehouse ทุกครั้งที่ค้นหา; WC §3.3 เสนอ availability API (non-binding) — ความถี่ที่ยอมรับได้ต้องให้ Warehouse ยืนยัน (S0.2-06) | Warehouse Team |
| OQ-13 | DR P-11 | รายการลบเพิ่มเติม (updater, cloudflared, External API/MCP ฯลฯ) **ยังไม่อนุมัติ** แต่ TA §1/§6 และ RM S10 วางแผนเอา updater/cloudflared ออกจาก target — ต้องได้อนุมัติ (S0.4-11) ก่อนถือเป็นแผน | Business Owner |
| OQ-14 | DR U-09/U-10/U-11 | baseline บน Linux/PostgreSQL ยังไม่มี; ความสัมพันธ์ `develop`(`ee51191`) กับ `fac750c` ยังไม่เคลียร์; ไม่ได้ตรวจเนื้อหา SQLite ใน volume — มีผลต่อการเลือก base branch ของ S1 (นอกขอบเขต S0 แต่เป็น pre-condition ของ S1.1) | POS Dev / IT/Infra |

---

## 2. S0.1 Hardware Spike

> **ข้อกำหนดร่วม:** ผลทุกข้อต้องมาจากอุปกรณ์จริงของร้าน (ไม่ใช่การจำลอง) · ห้ามสรุปรองรับไทยก่อนผ่าน S0.1-06 · เก็บรุ่น/เฟิร์มแวร์/เวอร์ชัน Windows/Chrome ทุกครั้งที่บันทึกผล
> **Owner ร่วมของหมวด:** IT/Infra (อุปกรณ์/Windows/ไดรเวอร์) + POS Dev (ออกแบบ/ตีความผลทดสอบ)
> ข้อมูลที่ "พร้อมแล้ว": ชุดกรณีทดสอบ T-S/T-P/T-A ใน TA §7.3 และข้อเท็จจริงจากโค้ดเดิมใน TA §7.1 · ข้อมูลที่ "ยังไม่มี": รุ่นอุปกรณ์/ตัวเครื่อง (OQ-10)

### S0.1-01 เตรียม Test Bench และบันทึกข้อมูลอุปกรณ์
| Field | รายละเอียด |
|---|---|
| Task | เตรียม Client PC ทดสอบและรวบรวมข้อมูลอุปกรณ์จริง |
| Description | ตั้ง Client PC (Windows 11 + Chrome) ที่เสียบ scanner/printer/drawer จริง และบันทึก spec ของแต่ละชิ้นก่อนเริ่มทดสอบข้ออื่น |
| วิธีทดสอบ | ตรวจ Device Manager / Printers & scanners / `chrome://version`; ถ่ายภาพป้ายรุ่น; อ่านคู่มือ (code page, ESC/POS command set, ขั้วต่อลิ้นชัก) |
| Owner | IT/Infra |
| Dependency | S0.4-10 (ข้อมูลรุ่น) ; ตัวอุปกรณ์จริงพร้อมใช้ |
| Status | NOT_STARTED |
| Required Information | รุ่น/ยี่ห้อ/เฟิร์มแวร์ของ scanner, printer (58/80 มม.), cash drawer (ขั้ว RJ11/RJ12, แรงดัน); USB class/ไดรเวอร์; เวอร์ชัน Windows/Chrome; keyboard layout/IME ที่ใช้จริง; คู่มือผู้ผลิต; Thai code page ที่ผู้ผลิตระบุ (DR U-06, U-07) |
| Acceptance Criteria | มีตารางข้อมูลอุปกรณ์ครบทุกชิ้นที่ใช้จริงต่อ 1 Client; ทุกค่าที่ไม่ทราบมีเครื่องหมาย UNKNOWN พร้อมผู้ตามข้อมูล |
| Evidence | ตารางอุปกรณ์ + ภาพถ่าย + ภาพ Device Manager + ไฟล์คู่มือ/เวอร์ชัน |
| Notes | พร้อมเริ่มเมื่อมีตัวเครื่อง; ปัจจุบัน **ไม่ทราบรุ่น** (DR U-06) |

### S0.1-02 Barcode Scanner แบบ USB Keyboard Wedge
| Field | รายละเอียด |
|---|---|
| Task | ทดสอบ scanner กับหน้า POS บน Chrome |
| Description | ครอบคลุม T-S1..T-S5, T-S7: สแกน EAN-13 / Code128 / บาร์โค้ดภายในร้าน, สแกนต่อเนื่อง/ความเร็วสูง, suffix Enter/Tab, **ผลของ Thai keyboard layout (Kedmanee) ขณะสแกน**, โฟกัสหลุด/ dialog เปิด, บาร์โค้ดเสีย |
| วิธีทดสอบ | (1) เปิดหน้าทดสอบ/ช่องค้นหา เทียบสตริงที่ได้กับบาร์โค้ดจริง 3 สัญลักษณ์ × ≥ 20 รายการ; (2) สแกนต่อเนื่อง 100 ครั้ง นับตกหล่น/ซ้ำ; (3) ทำซ้ำเมื่อ layout = EN และ = TH; (4) พิมพ์มือสลับสแกนเพื่อทดสอบ `ScanDetector`; (5) สแกนขณะ dialog/ช่องอื่นโฟกัส |
| Owner | IT/Infra (อุปกรณ์) + POS Dev (ตีความ/ScanDetector) |
| Dependency | S0.1-01 |
| Status | NOT_STARTED |
| Required Information | scanner จริง ≥ 1 เครื่อง; ตัวอย่างสินค้า/บาร์โค้ดจริงของร้าน (รวมแบบที่มีตัวอักษร); วิธีตั้งค่า scanner (suffix/mode) จากคู่มือ |
| Acceptance Criteria | อ่านครบถูกต้อง 100% ในชุดตัวอย่างภายใต้ layout ที่ระบุว่าใช้งานได้; ผลของ Thai layout ถูกบันทึกชัดเจน (ใช้ได้/ต้องบังคับ EN/ต้องตั้ง scanner); ไม่มี action ที่ไม่ตั้งใจเมื่อโฟกัสหลุด |
| Evidence | ตารางผลต่อบาร์โค้ด; บันทึกวิดีโอ/ภาพหน้าจอ; สรุปผล T-S1..S5,S7 |
| Notes | ผ่านการทดสอบหน่วย `scanDetector` แล้ว 27 tests (B12b) แต่ **ไม่ใช่หลักฐานกับ scanner จริง** (TA §7.1) |

### S0.1-03 Thermal Printer ต่อ USB กับ Client PC: การตรวจพบ/ไดรเวอร์/เส้นทางเขียน
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันว่า Windows เห็นเครื่องพิมพ์ และคัดเลือกเส้นทางส่งข้อมูลไปเครื่องพิมพ์ |
| Description | T-P1, T-P2: เทียบ (ก) Windows spooler แบบ RAW, (ข) WinUSB/libusb ตรง, (ค) ไดรเวอร์ Windows (GDI) ว่าเส้นทางไหนเสถียรกับเครื่องจริง |
| วิธีทดสอบ | ส่ง job ทดสอบ ASCII ขนาดเล็ก ผ่านแต่ละเส้นทาง; ถอด/เสียบ USB; รีบูต; พิมพ์ต่อเนื่อง 50 job; จดอัตราสำเร็จ/ความหน่วง |
| Owner | IT/Infra + POS Dev |
| Dependency | S0.1-01 |
| Status | NOT_STARTED |
| Required Information | printer จริง + ไดรเวอร์ที่ผู้ผลิตให้; สิทธิ์ติดตั้งไดรเวอร์บน Client PC; เครื่องมือส่ง raw bytes (ที่ได้รับอนุมัติ) |
| Acceptance Criteria | ระบุได้ว่าเส้นทางใดใช้เป็นหลัก พร้อมข้อจำกัด; ผลซ้ำได้ ≥ 50 job ไม่หลุด; มีเหตุผลบันทึกว่าเส้นทางอื่นใช้ไม่ได้/ด้อยกว่าอย่างไร |
| Evidence | ตารางเปรียบเทียบเส้นทาง; ใบเสร็จตัวอย่างถ่ายภาพ; log |
| Notes | ข้อเท็จจริงจากโค้ดเดิม: `escposUsb.js` เขียน USB ฝั่ง server (`/dev/usb/lp*`/libusb) จึง **ใช้กับเครื่องพิมพ์ที่ต่อ Client PC ไม่ได้** (TA §7.1) |

### S0.1-04 Chrome ↔ Local Print Agent
| Field | รายละเอียด |
|---|---|
| Task | ทดสอบการสื่อสารจากหน้า POS ใน Chrome ไปยัง Local Print Agent |
| Description | T-A1..T-A7: หน้า POS จาก `http://<server>:1994` เรียก `http://127.0.0.1:<port>` — ตรวจ Chrome Private Network Access / Mixed Content / CORS preflight (`Access-Control-Allow-Private-Network`), การยืนยันตัว Agent (pairing token/Origin allow-list), Agent เป็น Windows service/เริ่มอัตโนมัติ, ทางเลือก protocol (HTTP localhost / WebSocket / custom protocol / native messaging), ทางสำรอง `window.print()` |
| วิธีทดสอบ | ใช้ Agent ทดสอบอย่างง่าย + หน้าเว็บทดสอบที่เสิร์ฟจากเครื่อง server ในเวอร์ชัน Chrome จริง; ตรวจ DevTools (Network/Console); ลองเรียกจาก Origin อื่น (ต้องถูกปฏิเสธ); รีบูต/lock screen; ปิด Agent ระหว่างใช้งาน |
| Owner | POS Dev (ออกแบบ/วิเคราะห์) + IT/Infra (Windows service/ไฟร์วอลล์) |
| Dependency | S0.1-01, S0.1-03 (เส้นทางเขียน); **OQ-11** (อนุมัติให้สร้าง prototype หรือกำหนดเครื่องมือสำเร็จรูป) |
| Status | NOT_STARTED |
| Required Information | Chrome เวอร์ชันจริง; รูปแบบ URL ที่ client ใช้เข้า POS (http/https, ชื่อโฮสต์); นโยบาย Chrome ที่องค์กรตั้ง (ถ้ามี) |
| Acceptance Criteria | เลือก protocol ได้ 1 แบบที่ใช้ได้จริงกับ Chrome ที่ใช้งาน; ไม่มี Origin อื่นสั่งพิมพ์/เปิดลิ้นชักได้; Agent กลับมาทำงานเองหลังรีบูต; ทางสำรองผ่านเกณฑ์ที่ตกลง |
| Evidence | ภาพ DevTools; ตารางผล T-A1..A7; เวอร์ชัน Chrome/Windows |
| Notes | พฤติกรรม PNA ของ Chrome เวอร์ชันที่ใช้ = **UNKNOWN** (DR U-08); เป็นความเสี่ยง HIGH (RM R3) |

### S0.1-05 พิมพ์ใบเสร็จ ESC/POS (ภาษาอังกฤษ/ตัวเลข)
| Field | รายละเอียด |
|---|---|
| Task | ทดสอบเนื้อหาใบเสร็จพื้นฐานด้วย ESC/POS |
| Description | T-P3, T-P6, T-P10: ความกว้างคอลัมน์ 58/80 มม., จัดชิดขวาตัวเลข, ยอดรวม/VAT, QR (ถ้ามี), ใบเสร็จสั้น, reprint/COPY, ตัดกระดาษท้ายใบ |
| วิธีทดสอบ | ส่งใบเสร็จตัวอย่าง (ใช้ชุดข้อมูลจำลองที่ไม่ใช่ข้อมูลจริงของลูกค้า) ผ่านเส้นทางที่เลือกใน S0.1-03; วัดความกว้างคอลัมน์จริง |
| Owner | POS Dev + IT/Infra |
| Dependency | S0.1-03 |
| Status | NOT_STARTED |
| Required Information | แบบใบเสร็จสั้นที่ธุรกิจต้องการ (ต้องการข้อมูลบนใบเสร็จอะไรบ้าง — ต่อเนื่องกับ S0.3-05); ขนาดกระดาษจริง |
| Acceptance Criteria | ใบเสร็จตัวอย่างอ่านได้ ตัวเลขตรงคอลัมน์ ไม่ตัดผิดตำแหน่ง ขนาดสั้นตามที่ตกลง |
| Evidence | ภาพถ่ายใบเสร็จ; ไฟล์ byte stream ที่ส่ง |
| Notes | โค้ดเดิมใช้ 42/32 คอลัมน์ และ `ESC t 0` (CP437) (TA §7.1) — ค่าจริงของเครื่องรุ่นนี้ยังไม่ทราบ |

### S0.1-06 พิมพ์ภาษาไทยบนเครื่องพิมพ์จริง
| Field | รายละเอียด |
|---|---|
| Task | ตัดสินวิธีพิมพ์ภาษาไทย: code page ของเครื่องพิมพ์ vs raster vs ไดรเวอร์ Windows |
| Description | T-P4, T-P5, T-A6: ทดสอบสระ/วรรณยุกต์ซ้อน, ชื่อสินค้าไทยยาว (ตัดบรรทัด), ตัวเลขไทย/อารบิก, ความคมชัด, ความเร็วใบเสร็จ 20 บรรทัด, ขนาดข้อมูล |
| วิธีทดสอบ | ชุดข้อความทดสอบภาษาไทยมาตรฐาน (ชื่อสินค้าจริงของร้าน ≥ 20 รายการรวมชื่อยาวและมีวรรณยุกต์ซ้อน) พิมพ์ทั้ง 3 วิธี เทียบผล |
| Owner | POS Dev + IT/Infra |
| Dependency | S0.1-03; S0.1-01 (code page ที่รองรับ) |
| Status | NOT_STARTED |
| Required Information | ตารางรองรับ code page ของเครื่องพิมพ์ (จากคู่มือ); ตัวอย่างชื่อสินค้าไทยจริง; ฟอนต์ไทยสำหรับ raster |
| Acceptance Criteria | อย่างน้อย 1 วิธีพิมพ์ชุดทดสอบได้ถูกต้องครบทุกอักขระ อ่านได้ชัด ในเวลาที่ยอมรับได้ (เกณฑ์เวลา = **PENDING Business Owner**); บันทึกวิธีที่ **ไม่ผ่าน** พร้อมสาเหตุ |
| Evidence | ภาพถ่ายใบเสร็จทุกวิธี; ตารางผล; รุ่น/เฟิร์มแวร์ |
| Notes | **ห้ามสรุป "รองรับไทย" จนกว่ารายการนี้ COMPLETED พร้อมหลักฐาน.** ปัจจุบันเส้นทาง ESC/POS เดิมพิมพ์ไทยไม่ได้ (`toPrinterText` แทนด้วย `?`); PDF เดิมใช้ Helvetica (TA §7.1) |

### S0.1-07 การตัดกระดาษ
| Field | รายละเอียด |
|---|---|
| Task | ทดสอบคำสั่งตัดกระดาษ |
| Description | ตรวจรองรับ full/partial cut, ระยะป้อนกระดาษก่อนตัดไม่ให้ตัดทับข้อความ |
| วิธีทดสอบ | ส่งคำสั่งตัดหลังใบเสร็จตัวอย่าง 10 ใบ; ถ้าเครื่องไม่มีตัวตัด ให้บันทึกเป็น NOT_APPLICABLE |
| Owner | IT/Infra + POS Dev |
| Dependency | S0.1-03 |
| Status | NOT_STARTED |
| Required Information | เครื่องมีตัวตัดอัตโนมัติหรือไม่ (UNKNOWN); คำสั่งตัดที่รุ่นนี้รองรับ |
| Acceptance Criteria | ตัดทุกใบโดยไม่ทับเนื้อหา หรือบันทึกว่าไม่รองรับ (NOT_APPLICABLE พร้อมหลักฐาน = ข้อมูลรุ่นจากคู่มือ) |
| Evidence | วิดีโอ/ภาพ; ผลทดสอบ 10 ใบ |
| Notes | — |

### S0.1-08 การเปิด Cash Drawer
| Field | รายละเอียด |
|---|---|
| Task | ทดสอบสั่งเปิดลิ้นชักเงินผ่านเครื่องพิมพ์ |
| Description | T-P7: ลองพิน 0/1 และค่า pulse ต่าง ๆ; ตรวจให้เปิดเฉพาะการชำระเงินสด; ทดสอบกรณีไม่มีลิ้นชักต่อ |
| วิธีทดสอบ | ส่งคำสั่ง drawer kick (โค้ดเดิมใช้ `ESC p 0 0x19 0xfa`) หลายค่า สังเกตการเด้ง; ทดสอบหลายครั้งต่อเนื่อง |
| Owner | IT/Infra + POS Dev |
| Dependency | S0.1-03; ต้องมีลิ้นชักที่เสียบกับเครื่องพิมพ์ (ถ้าไม่มี → NOT_APPLICABLE) |
| Status | NOT_STARTED |
| Required Information | รุ่นลิ้นชัก, แรงดัน (12V/24V), ขั้วต่อ, ต่อกับพอร์ตลิ้นชักของเครื่องพิมพ์ |
| Acceptance Criteria | ลิ้นชักเปิดได้เสถียรด้วยค่าที่ระบุ ≥ 20/20 ครั้ง; ไม่เปิดเมื่อไม่ได้สั่ง |
| Evidence | วิดีโอ; ตารางค่าพิน/พัลส์ที่ใช้ได้ |
| Notes | โค้ดเดิมมีคำสั่งนี้แต่ **NOT TESTED** กับฮาร์ดแวร์จริง (TA §7.1) |

### S0.1-09 Printer Offline / Print Error
| Field | รายละเอียด |
|---|---|
| Task | ทดสอบพฤติกรรมเมื่อเครื่องพิมพ์ผิดปกติ |
| Description | T-P9, T-A5: กระดาษหมด, ฝาเปิด, ปิดเครื่อง/ถอด USB กลางงาน, Agent ล่ม; การรายงานสถานะ (DLE EOT ถ้ารองรับ); UI ไม่ทำให้การขายล้ม; reprint ภายหลัง; งานพิมพ์ค้างคิว |
| วิธีทดสอบ | จำลองแต่ละอาการระหว่างพิมพ์; บันทึกสิ่งที่ Windows/Agent รายงานและเวลาตรวจพบ; ตรวจว่า job หาย/ซ้ำหรือไม่ |
| Owner | POS Dev + IT/Infra |
| Dependency | S0.1-03, S0.1-04 |
| Status | NOT_STARTED |
| Required Information | ความสามารถรายงานสถานะของเครื่องพิมพ์ (จากคู่มือ); นโยบายธุรกิจเมื่อพิมพ์ไม่ได้ (เช่น ใช้ใบเสร็จกระดาษสำรอง? — ต่อเนื่อง DR D-09, **PENDING Business Owner**) |
| Acceptance Criteria | ทุกอาการมีผลลัพธ์ที่บันทึกแล้ว: ตรวจพบ/ไม่พบ, ข้อความที่ผู้ใช้เห็น, job ไม่หาย/ไม่ซ้ำโดยไม่รู้ตัว; การขายที่ CONFIRMED แล้วไม่ถูกกระทบ (ตาม TA §3.2 ขั้น 13) |
| Evidence | ตารางอาการ→ผล; log |
| Notes | ชี้วัดว่าต้องมีคิว/สถานะเครื่องพิมพ์ใน Agent หรือไม่ |

### S0.1-10 หลาย Client ใช้งานพร้อมกัน (Scanner + Printer)
| Field | รายละเอียด |
|---|---|
| Task | ทดสอบ 2–5 Client พร้อมกัน |
| Description | T-S6, T-P8: สแกนและพิมพ์พร้อมกันหลายเครื่อง ไม่ข้ามเครื่อง ไม่ปนใบเสร็จ |
| วิธีทดสอบ | ≥ 2 Client (เป้าหมาย 5 ถ้ามีอุปกรณ์) สแกน/พิมพ์พร้อมกันตามสคริปต์ |
| Owner | IT/Infra + POS Dev |
| Dependency | S0.1-02..S0.1-04; มี Client PC และเครื่องพิมพ์หลายชุด |
| Status | NOT_STARTED |
| Required Information | จำนวน Client/เครื่องพิมพ์ที่จะใช้งานจริง (C-19: 2–5) |
| Acceptance Criteria | ไม่มีการข้าม/ปนข้อมูลระหว่างเครื่อง; ไม่มี job ใบเสร็จไปผิดเครื่องพิมพ์ |
| Evidence | บันทึกการทดสอบ; ภาพใบเสร็จ |
| Notes | อาจทำได้เพียงบางส่วนเมื่ออุปกรณ์ไม่ครบ — ให้บันทึกขอบเขตที่ทดสอบจริง |

### S0.1-11 สรุปผล Hardware Spike และข้อเสนอทางเลือก
| Field | รายละเอียด |
|---|---|
| Task | รายงานสรุปและเสนอการตัดสินใจ (Gate G-G) |
| Description | สรุป: เส้นทางพิมพ์หลัก, วิธีพิมพ์ไทย, วิธี Chrome↔Agent, ผลต่อ keyboard layout, ผลลัพธ์ที่ไม่ผ่าน, ความเสี่ยงคงเหลือ, ผลต่อสถาปัตยกรรม Agent (TA §1) |
| วิธีทดสอบ | ทบทวนหลักฐานจาก S0.1-01..10 |
| Owner | POS Dev (เขียน) → ผู้ใช้/Business Owner (อนุมัติ) |
| Dependency | S0.1-02..S0.1-10 |
| Status | NOT_STARTED |
| Required Information | หลักฐานทุกข้อ |
| Acceptance Criteria | รายงานอ้างอิงหลักฐานทุกข้อสรุป; ทุกข้อที่ไม่ได้ทดสอบระบุ NOT TESTED; มีผู้อนุมัติ |
| Evidence | ไฟล์รายงาน + บันทึกการอนุมัติ |
| Notes | ปลดล็อก Gate G-G (RM) สำหรับ S6; ไม่บล็อก S1–S5 |

---

## 3. S0.2 Warehouse Contract Review

> **Owner ร่วมของหมวด:** Warehouse Team (ตอบ) + POS Dev (นำเสนอ/บันทึก)
> **ข้อมูลที่ "พร้อมแล้ว":** WC (Proposed Contract) ครบ 8 operation + การวิเคราะห์ 5 สถานการณ์ล้มเหลว + checklist 13 ข้อ (WC §7) ใช้เป็นเอกสารนำเสนอได้ทันที · **สิ่งที่ยังไม่มี:** คำตอบใด ๆ จากทีม Warehouse (DR U-01)
> ทุกรายการ: Status เริ่มต้น `NOT_STARTED`; เมื่อส่งเอกสารแล้ว → `WAITING_EXTERNAL`; **`COMPLETED` = มีคำตอบเป็นลายลักษณ์อักษรที่ทีม Warehouse รับรอง (ไม่ใช่การเดาของ POS)**
> สถานะการยืนยัน (ช่อง "การยืนยัน") ใช้ค่า: `ยังไม่ถาม` / `ถามแล้ว-รอคำตอบ` / `ยืนยันแล้ว` / `ปฏิเสธ-ต้องออกแบบใหม่`

รูปแบบแต่ละรายการ: ID · Task · **คำถาม** · **คำตอบ/ข้อมูลที่ต้องได้** · **เหตุผล** · Owner · Dependency · Status/การยืนยัน · Acceptance Criteria · Evidence · Notes

### S0.2-01 ที่ตั้งของ Warehouse API: LAN หรือ Cloud
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันที่ตั้ง/เครือข่ายของ Warehouse API |
| คำถาม | Warehouse API ทำงานที่ใด (เครื่องเดียวกับ POS / เซิร์ฟเวอร์ใน LAN / Cloud)? ต้องผ่าน Internet หรือไม่? มี VPN/ไฟร์วอลล์ใดคั่น? SLA/เวลาให้บริการ? |
| ข้อมูลที่ต้องได้ | Host/เครือข่าย, ช่วงเวลาให้บริการ, ความพร้อมใช้งานเป้าหมาย, เวลาแฝงโดยประมาณ |
| เหตุผล | กำหนดผลของนโยบาย A: ถ้าอยู่นอก LAN การล่มของ Internet = Warehouse ไม่พร้อม = ขายไม่ได้ (C-06, DR U-02) |
| Owner | Warehouse Team + IT/Infra |
| Dependency | — |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Required Information | ข้างต้น |
| Acceptance Criteria | ระบุเป็นลายลักษณ์อักษรที่ตั้ง/โครงสร้างเครือข่าย + ผู้รับรอง |
| Evidence | อีเมล/เอกสารจาก Warehouse Team |
| Notes | ผลกระทบสูง; ควรถามเป็นข้อแรก (Blocker ต่อการประเมิน TA §5) |

### S0.2-02 API Endpoint และ API Specification
| Field | รายละเอียด |
|---|---|
| Task | ขอ/ตกลงสเปก API จริง |
| คำถาม | Warehouse มีสเปก (OpenAPI/เอกสาร) หรือไม่? รูปแบบ base URL/version/format? จะใช้ WC ฉบับ Proposed เป็นฐานร่วมกันหรือไม่? มีส่วนใดที่ขัดกับสถาปัตยกรรมของ Warehouse? |
| ข้อมูลที่ต้องได้ | เอกสารสเปก หรือการลงมติให้ใช้ WC v0.x เป็นฐาน พร้อมรายการแก้ไข |
| เหตุผล | ห้ามสมมติ contract (PROJECT_CONTEXT §0 ข้อ 1) |
| Owner | Warehouse Team (+ POS Dev ส่ง WC) |
| Dependency | ส่ง WC ให้ทีม (ทำได้ทันที) |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | มีเอกสารสเปกหรือ WC ฉบับที่ทีม Warehouse ลงนาม/ยืนยัน พร้อมหมายเลขเวอร์ชัน |
| Evidence | ไฟล์สเปก/WC ที่ผ่านรีวิว + บันทึกการประชุม |
| Notes | **ห้ามถือ WC เป็น API ที่มีอยู่จริง** |

### S0.2-03 Authentication และ Authorization
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันวิธีพิสูจน์ตัวตนและขอบเขตสิทธิ์ |
| คำถาม | รองรับ API key / OAuth / mTLS / HMAC? token ต่อ POS instance หรือต่อ terminal? หมุนเวียนอย่างไร? scope ต่อ operation? อายุ token? ผู้ใช้ POS ต้องส่งต่อ (user identity) หรือไม่? |
| ข้อมูลที่ต้องได้ | วิธี, ขั้นตอนขอ credential, scope, นโยบาย rotation, วิธีเก็บ secret |
| เหตุผล | WC §2; DR U-03; credential ต้องอยู่ฝั่ง backend ห้ามส่งเบราว์เซอร์ |
| Owner | Warehouse Team |
| Dependency | S0.2-02 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | เอกสารวิธียืนยันตัวตน + ขั้นตอนขอ/หมุน credential สำหรับ sandbox และ production |
| Evidence | เอกสาร/อีเมล |
| Notes | ห้ามนำ credential ใดเข้า repo |

### S0.2-04 Product Lookup
| Field | รายละเอียด |
|---|---|
| Task | ยืนยัน API ค้นหา/ดึงรายละเอียดสินค้า |
| คำถาม | endpoint ดึงสินค้าเดี่ยว/ค้นหาด้วยชื่อ/SKU? ฟิลด์ที่คืน (ชื่อไทย, หมวด, หน่วย, ราคา, VAT, track_serial, warranty, active, `catalog_version`)? รองรับค้นหาภาษาไทย? ขนาดหน้า? |
| ข้อมูลที่ต้องได้ | schema สินค้า, ฟิลด์บังคับ/ไม่บังคับ, ชนิดข้อมูล (decimal เป็นสตริง?), กฎ `catalog_version` |
| เหตุผล | กำหนด Product Cache (DBD §3.2) และ lookup ที่ไม่ต้องเรียกทุกครั้ง (C-13) |
| Owner | Warehouse Team |
| Dependency | S0.2-02 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | schema สินค้าที่ตกลงร่วม + ตัวอย่างข้อมูลจริง ≥ 10 รายการ (รวมชื่อไทย) |
| Evidence | ไฟล์ schema/ตัวอย่าง |
| Notes | เชื่อมกับ S0.2-18 (ราคา/ต้นทุน/หน่วย) |

### S0.2-05 Barcode Ownership
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันผู้ออกและจัดการบาร์โค้ด (ผู้ผลิต/ภายใน) |
| คำถาม | Warehouse ออกบาร์โค้ดภายในหรือไม่ (D-04)? รูปแบบ/prefix? หนึ่งสินค้ามีหลายบาร์โค้ดได้หรือไม่? รับประกัน unique ทั้งระบบ? endpoint `GET barcode`? บาร์โค้ดชนกันจัดการอย่างไร? การพิมพ์ label ทำที่ไหน? |
| ข้อมูลที่ต้องได้ | ขอบเขตความเป็นเจ้าของ, รูปแบบ, endpoint, กฎ unique; ถ้า Warehouse ไม่รับ — ขอช่วงเลข (range) สำรอง |
| เหตุผล | C-02 ให้ Warehouse เป็นเจ้าของ Barcode; POS ต้องปิดการสร้างฝั่ง client (`generateEan13`) เมื่อสินค้าเป็น cache |
| Owner | Warehouse Team (+ Business Owner ด้านรูปแบบ label) |
| Dependency | S0.2-02 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | ข้อตกลงเป็นลายลักษณ์อักษรเรื่องผู้ออก/รูปแบบ/unique/endpoint |
| Evidence | เอกสาร/บันทึก |
| Notes | DR D-04 เป็น PROPOSED |

### S0.2-06 Stock Check (Availability, non-binding)
| Field | รายละเอียด |
|---|---|
| Task | ยืนยัน API ตรวจสต็อกแบบไม่ผูกพัน |
| คำถาม | มี endpoint batch availability หรือไม่? นิยาม `available` (= on-hand − reserved?) ต่อคลัง/สาขา? ความถี่เรียกที่ยอมรับ/rate limit? ความสดของข้อมูล? |
| ข้อมูลที่ต้องได้ | นิยาม available, หน่วยคลัง, rate limit, ความหน่วง |
| เหตุผล | ใช้เตือนล่วงหน้าเท่านั้น ห้ามใช้ยืนยันขาย (C-05); ต้องไม่ชนกับ C-13 (OQ-12) |
| Owner | Warehouse Team |
| Dependency | S0.2-02 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | นิยาม available + rate limit เป็นลายลักษณ์อักษร |
| Evidence | เอกสาร |
| Notes | — |

### S0.2-07 Stock Reservation
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันว่า Warehouse มี reservation และกติกา |
| คำถาม | Warehouse รองรับการจองสต็อก (สร้าง/ดู/ขยาย/หมดอายุ) หรือไม่? ผูก `external_ref` (sale_uuid)? TTL และเพดานสูงสุด? `extend`/`allow_reacquire`? จองได้กี่คลัง/ล็อต? ถ้าไม่มี Warehouse เสนอทางใดแทน? |
| ข้อมูลที่ต้องได้ | ใช่/ไม่ใช่ + สเปก reservation + TTL + ข้อจำกัด |
| เหตุผล | **หัวใจของ C-05 และ RM R1 (CRITICAL)** — ถ้าไม่มีต้องออกแบบใหม่ทั้งหมด (DR U-01, D-07) |
| Owner | Warehouse Team (ความเป็นไปได้/เพดาน TTL); Business Owner ให้ความต้องการเวลา TTL (S0.4-05) |
| Dependency | S0.2-02 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | คำตอบชัดเจนใช่/ไม่ + สเปกที่รับรองโดย Warehouse |
| Evidence | เอกสาร/บันทึกประชุม |
| Notes | **Blocker ต่อ S2, S5**; ห้ามออกแบบทางสำรอง (ให้ POS ถือ reservation เอง) ก่อนได้คำตอบ |

### S0.2-08 Atomic Reservation (all-or-nothing, ไม่ oversell)
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันความเป็น atomic และพฤติกรรมเมื่อมีการจองพร้อมกัน |
| คำถาม | จองหลายรายการในคำขอเดียวเป็น all-or-nothing หรือไม่? จองพร้อมกันจากหลาย POS เกินสต็อกได้หรือไม่ (ป้องกันด้วยกลไกใด)? ผลตอบกลับเมื่อไม่พอ (ระบุรายบรรทัดหรือไม่)? |
| ข้อมูลที่ต้องได้ | รับประกันเป็นลายลักษณ์อักษร + วิธีทดสอบ concurrency ที่ Warehouse ยอมรับ |
| เหตุผล | WC §6 S5 (หลาย POS ขายพร้อมกัน); C-08 |
| Owner | Warehouse Team |
| Dependency | S0.2-07 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | รับประกัน atomic เป็นลายลักษณ์อักษร; ตกลงเงื่อนไขทดสอบ T-N6 |
| Evidence | เอกสาร |
| Notes | — |

### S0.2-09 Confirm / Release / Reverse Reservation (และ Return)
| Field | รายละเอียด |
|---|---|
| Task | ยืนยัน lifecycle คำสั่งหลังจอง |
| คำถาม | มี confirm (ตัดสต็อกจริง), release, reverse (ยกเลิกทั้งบิลหลัง confirm), return บางรายการ? state machine จริง (ACTIVE/CONFIRMED/RELEASED/EXPIRED/REVERSED)? คำสั่งซ้ำบน state เดิมคืนอะไร? สภาพสินค้าคืน (ปกติ/ชำรุด)? ข้อมูลที่ต้องส่งใน confirm (serial? เลขบิล?) |
| ข้อมูลที่ต้องได้ | state machine + ตารางการเปลี่ยนสถานะ + รหัส error ของแต่ละกรณี |
| เหตุผล | WC §2 (state machine), §3.5–3.7; ต้องรองรับ D-08 |
| Owner | Warehouse Team |
| Dependency | S0.2-07 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | state machine และพฤติกรรม idempotent ที่ตกลงร่วม |
| Evidence | เอกสาร |
| Notes | เจ้าของการตัดสินใจฝั่งธุรกิจของ reverse/return = S0.4-13, S0.3-06/07 |

### S0.2-10 Persistent Idempotency
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันกลไก idempotency ที่ **คงอยู่ถาวร** |
| คำถาม | รองรับ `Idempotency-Key` บน POST ที่เปลี่ยนสถานะหรือไม่? เก็บ key นานเท่าไร (เสนอ ≥ 7 วัน)? เก็บถาวร (ไม่ใช่ memory) และอยู่รอดหลัง restart? key เดิม+body ต่าง → ตอบอย่างไร? key กำลังประมวลผล → ตอบอย่างไร? |
| ข้อมูลที่ต้องได้ | รับประกันเป็นลายลักษณ์อักษร + ระยะเวลาเก็บ + รหัสตอบ |
| เหตุผล | ป้องกัน duplicate stock deduction (C-08); WC §2, §6; ระบบเดิมของ POS ทำผิดข้อนี้ (cache ใน memory) |
| Owner | Warehouse Team |
| Dependency | S0.2-07 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | รับประกันถาวร + ระยะเวลา ตกลงแล้ว |
| Evidence | เอกสาร |
| Notes | **Blocker (RM R1)** |

### S0.2-11 การค้นหา Reservation หลัง Timeout / Lost Response
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันวิธีสอบถามสถานะเมื่อไม่ทราบผล |
| คำถาม | ค้นหา reservation ด้วย `external_ref` (+ attempt) ได้หรือไม่? read-after-write สอดคล้อง (สร้างสำเร็จแล้วค้นพบทันที)? ค้นรายการ ACTIVE ที่ POS ไม่รู้จักเพื่อ reconcile ได้หรือไม่ (list with filters)? 404 ความหมายว่าอะไร? |
| ข้อมูลที่ต้องได้ | endpoint + ความสอดคล้อง + filter ที่รองรับ |
| เหตุผล | WC §6 S1–S3: จัดการ response หายโดยไม่จองซ้ำ/คิดเงินซ้ำ |
| Owner | Warehouse Team |
| Dependency | S0.2-07, S0.2-10 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | ตกลง endpoint และรับประกัน consistency เป็นลายลักษณ์อักษร |
| Evidence | เอกสาร |
| Notes | **Blocker ต่อ S2 Recovery/Reconcile** |

### S0.2-12 Error Response และ Retry Policy
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันรูปแบบ error, รหัส, และนโยบาย timeout/retry |
| คำถาม | รูปแบบ error body? รหัส error ของ INSUFFICIENT_STOCK/PRODUCT_CHANGED/RESERVATION_EXPIRED/INVALID_STATE/RATE_LIMITED ฯลฯ? `retryable` flag? `Retry-After`? ค่า timeout ที่ Warehouse แนะนำ? rate limit? ความพร้อมให้ทดสอบความล้มเหลว? |
| ข้อมูลที่ต้องได้ | ตารางรหัส error + กฎ retry + ค่า timeout |
| เหตุผล | WC §2/§4 เป็นค่าเสนอ (DR P-10) |
| Owner | Warehouse Team + POS Dev |
| Dependency | S0.2-02 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | ตารางรหัส error และ timeout/retry ที่ตกลงร่วม |
| Evidence | เอกสาร |
| Notes | — |

### S0.2-13 Product Sync และ Sync Cursor
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันการ sync สินค้าเข้า Product Cache |
| คำถาม | รูปแบบ cursor/ETag/`updated_since`? deleted tombstone? ลำดับคงที่ไม่ข้ามรายการ? ขนาดหน้า? rate limit? จำนวนสินค้าทั้งหมด? รองรับ push/webhook? ความถี่ที่แนะนำ? `INVALID_CURSOR` ทำอย่างไร? |
| ข้อมูลที่ต้องได้ | สเปก sync + จำนวนสินค้า (ขนาด full sync) |
| เหตุผล | D-10; DR U-04; cache ต้องไม่ใช่ master (C-13) |
| Owner | Warehouse Team |
| Dependency | S0.2-04 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | สเปก sync + ตัวเลขขนาดข้อมูล |
| Evidence | เอกสาร |
| Notes | จำนวนสินค้า = UNKNOWN (DR U-04) |

### S0.2-14 Serial / IMEI Ownership
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันว่าใครจัดการ serial/IMEI |
| คำถาม | Warehouse เก็บ serial ตั้งแต่รับเข้าหรือไม่? POS ต้องส่ง serial ตอนขาย (confirm) หรือไม่? ตรวจ serial ซ้ำ/สถานะก่อนขายที่ไหน? คืน/เคลมประกันส่งต่ออย่างไร? |
| ข้อมูลที่ต้องได้ | ขอบเขตความรับผิดชอบ + ฟิลด์ใน confirm/return |
| เหตุผล | DBD §3.7 (สถานะก่อนขายเป็น UNKNOWN); C-18 เก็บ Serial/Warranty |
| Owner | Warehouse Team + Business Owner |
| Dependency | S0.2-09 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | บันทึกการแบ่งความเป็นเจ้าของ serial เป็นลายลักษณ์อักษร |
| Evidence | เอกสาร |
| Notes | กระทบ S8 |

### S0.2-15 PO และ Goods Receiving Integration
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันบทบาท PO/การรับของ |
| คำถาม | Warehouse มี concept PO หรือไม่? รับเลข PO จาก POS ได้หรือไม่? endpoint ส่งผลรับของกลับ (`goods_receipt`)? ต้นทุนใครเป็นเจ้าของ? ใครสร้าง PO? |
| ข้อมูลที่ต้องได้ | เลือกตัวเลือก 1/2 ตาม D-05 (หรือทางเลือกอื่น) + endpoint |
| เหตุผล | C-02 ให้ Warehouse เป็นเจ้าของ Goods Receiving; ปัจจุบัน PO receive ใน POS เพิ่ม stock ตรง (ขัดกับ C-02/C-04) |
| Owner | Warehouse Team + Business Owner |
| Dependency | S0.2-02 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | ตัดสินตัวเลือกและ endpoint เป็นลายลักษณ์อักษร |
| Evidence | เอกสาร |
| Notes | กระทบ S7; ไม่บล็อก S1–S5 |

### S0.2-16 Sandbox / Mock Environment
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันสภาพแวดล้อมทดสอบ |
| คำถาม | มี sandbox ที่เข้าถึงได้เมื่อไร? ข้อมูลตัวอย่าง? จำลองความล้มเหลวได้หรือไม่? ถ้าไม่มี — Warehouse Team ยอมรับ Mock ที่ POS Dev สร้างตามสเปกที่ตกลง (WC §8) หรือไม่? แผนวันพร้อมของ Warehouse จริง? |
| ข้อมูลที่ต้องได้ | URL/credential ทดสอบ หรือข้อตกลงให้ใช้ Mock + กำหนดการ |
| เหตุผล | RM: Warehouse เป็นเส้นทางวิกฤต; S2 พัฒนากับ Mock |
| Owner | Warehouse Team |
| Dependency | S0.2-02 (Mock ต้องอิงสเปกที่ตกลง) |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | มี sandbox หรือข้อตกลง Mock ที่ลงบันทึก |
| Evidence | บันทึก/อีเมล |
| Notes | — |

### S0.2-17 ส่งและรีวิว Proposed Contract (WC) ฉบับรวม + ลงมติเวอร์ชัน
| Field | รายละเอียด |
|---|---|
| Task | ส่ง WC ให้ทีม Warehouse, รวมผลรีวิว, ออกเวอร์ชัน contract ที่ตกลง |
| คำถาม | (รวมจาก S0.2-01..16) |
| ข้อมูลที่ต้องได้ | WC ฉบับที่ Warehouse ยืนยัน (เช่น v0.1-agreed) พร้อมรายการ delta จาก Proposed |
| เหตุผล | ปลดล็อก Gate G-C (RM) |
| Owner | POS Dev (ส่ง/รวม) + Warehouse Team (รับรอง) |
| Dependency | S0.2-01..16 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | เอกสารเวอร์ชันที่มีการยืนยันจาก Warehouse Team; รายการเปลี่ยนแปลงจาก WC เดิมชัดเจน |
| Evidence | ไฟล์เวอร์ชันที่ลงนาม + บันทึกประชุม |
| Notes | **การส่ง WC ให้ Warehouse ทำได้ทันที — งานแรกที่ควรเริ่ม** |

### S0.2-18 ความเป็นเจ้าของราคา / ต้นทุน / หน่วยนับ / VAT ใน Product Master *(เพิ่มจาก DR P-01, P-03, U-05)*
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันว่าข้อมูลการค้าอยู่ฝั่งใด |
| คำถาม | ราคาขาย (ปลีก/ส่ง) อยู่ที่ Warehouse หรือ POS? ต้นทุนส่งให้ POS หรือไม่? หน่วยนับหลายระดับ (ชิ้น/แพ็ค/ลัง)? VAT mode/rate ต่อสินค้าใครกำหนด? ราคาหลายระดับ? |
| ข้อมูลที่ต้องได้ | ตารางความเป็นเจ้าของฟิลด์ (Warehouse/POS) |
| เหตุผล | กำหนดสัญญา API และโครง cache; กระทบ Pricing/VAT (S4); ต้องจับคู่กับ S0.4-03 |
| Owner | Warehouse Team + Business Owner |
| Dependency | S0.2-04; S0.4-03 |
| Status / การยืนยัน | NOT_STARTED / ยังไม่ถาม |
| Acceptance Criteria | ตารางความเป็นเจ้าของฟิลด์ที่ทั้งสองฝ่ายรับรอง |
| Evidence | เอกสาร |
| Notes | หัวข้อนี้ **ไม่อยู่ในรายการของคำสั่งงาน** แต่ DR ระบุเป็น PENDING และกระทบ S3/S4 — ผู้ใช้อาจตัดออกได้ |

---

## 4. S0.3 Accounting Workshop

> **ผู้อนุมัติ (ทุกรายการ):** ฝ่ายบัญชี/ผู้มีอำนาจด้านภาษี (ชื่อ = UNKNOWN) · **POS Dev** เป็นผู้จัดวาระ/บันทึกเท่านั้น ไม่ตัดสินกติกา
> **ข้อกำหนด:** ห้ามกำหนดกติกาทางบัญชี/ภาษีแทนฝ่ายบัญชี (C-10) · ข้อความใน DR D-01/D-02/D-08 ที่เป็นข้อเสนอเชิงโครงสร้าง ใช้เป็นเพียงตัวช่วยตั้งคำถาม
> **ข้อมูลที่ "พร้อมแล้ว":** รายการคำถามจาก DR D-01(a)–(f), D-02, D-08, P-04, P-05 และตัวอย่างเชิงคณิตศาสตร์ (inclusive 107 → 100+7) · **ยังไม่มี:** คำตอบใด ๆ จากฝ่ายบัญชี; ตัวอย่างบิลจริง
> **ผลสรุปที่ต้องบันทึก:** เขียนเป็นเอกสารลงนาม/อีเมลยืนยันจากฝ่ายบัญชี แล้วให้ **ผู้ใช้ตัดสินใจอนุมัติ** การย้ายสถานะใน DR (PENDING → CONFIRMED)

### S0.3-01 VAT Inclusive / Exclusive
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันกติกา VAT 7% แบบรวม/แยก |
| ประเด็นที่ต้องหารือ | โหมดกำหนดต่อสินค้า/ต่อร้าน/ต่อบิล? บิลเดียวปน inclusive+exclusive ได้หรือไม่? มีสินค้า VAT 0%/ยกเว้นภาษี/ไม่มี VAT หรือไม่? ฐานภาษีและการแสดงบนใบเสร็จ? |
| คำถามที่ต้องได้รับคำตอบ | (a)–(d) ใน DR D-01 ตามข้างต้น |
| Owner | POS Dev (จัดวาระ) |
| ผู้อนุมัติ | Accounting |
| Dependency | S0.3-09 (ตัวอย่างบิล) เพื่อยืนยันด้วยตัวเลขจริง |
| Status | NOT_STARTED |
| Required Information | นโยบายภาษีของบริษัท (จดทะเบียน VAT? อัตรา 7% ใช้กับสินค้าทุกประเภทหรือไม่) |
| ผลสรุปที่ต้องบันทึก | ตารางกติกา VAT ที่ลงนาม + ตัวอย่างคำนวณ ≥ 5 กรณี |
| Acceptance Criteria | บัญชีลงนามกติกา; ระบุคำตอบครบทุกข้อย่อย; ไม่มีข้อที่ตอบ "ยังไม่ทราบ" |
| Evidence | เอกสารลงนาม/อีเมลยืนยัน |
| Notes | Blocker ต่อ S4 (RM Gate G-B); ถ้ายังไม่ตอบ S1 ใช้ scale ชั่วคราวและยอมรับความเสี่ยง (OQ-08) |

### S0.3-02 ลำดับการคำนวณ Discount และ VAT
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันส่วนลดก่อน/หลัง VAT |
| ประเด็นที่ต้องหารือ | ส่วนลดลดฐานภาษี (ก่อน VAT) หรือลดยอดรวม (หลัง VAT)? ส่วนลดระดับบรรทัดกับระดับบิลใช้กฎเดียวกันหรือไม่? สินค้า inclusive/exclusive ใช้กฎเดียวกันหรือไม่? การกระจายส่วนลดบิลลงบรรทัด (เศษ) |
| คำถามที่ต้องได้รับคำตอบ | `discount_basis` ที่ถูกต้อง + วิธีกระจายเศษ + ส่วนลดที่ทำให้ราคาต่ำกว่าต้นทุน/0 |
| Owner | POS Dev |
| ผู้อนุมัติ | Accounting (กฎภาษี); Business Owner (เพดานส่วนลด — S0.4-01/02) |
| Dependency | S0.3-01, S0.3-09 |
| Status | NOT_STARTED |
| Required Information | ตัวอย่างบิลมีส่วนลดจริง |
| ผลสรุปที่ต้องบันทึก | ลำดับคำนวณพร้อมตัวอย่างตัวเลข |
| Acceptance Criteria | ลงนามลำดับคำนวณ + ตัวอย่างที่ POS Dev ใช้เป็น golden test ได้ |
| Evidence | เอกสาร |
| Notes | อ้าง DR D-02; บล็อก S4 |

### S0.3-03 การปัดเศษระดับรายการและระดับเอกสาร
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันกติกาปัดเศษและทศนิยมที่เก็บ |
| ประเด็นที่ต้องหารือ | ปัดต่อบรรทัดหรือต่อบิล? half-up/half-even/ตัดทิ้ง? เก็บกี่ตำแหน่ง (2/4)? ผลรวมบรรทัดต้องเท่ายอดบิลหรือมี rounding adjustment? ปัดยอดเงินสด (สตางค์)? |
| คำถามที่ต้องได้รับคำตอบ | `rounding_scope`, `rounding_method`, scale ของราคา/ยอด |
| Owner | POS Dev |
| ผู้อนุมัติ | Accounting |
| Dependency | S0.3-01, S0.3-09 |
| Status | NOT_STARTED |
| Required Information | ตัวอย่างบิลที่ผลรวมต่างสตางค์ (ถ้าเคยพบ) |
| ผลสรุปที่ต้องบันทึก | กฎปัดเศษ + scale ที่ยืนยัน (ใช้กำหนดชนิด `numeric` ใน DBD) |
| Acceptance Criteria | ลงนามกฎ + ตัวอย่าง; DBD §1 ถูกอ้างอิงเพื่อยืนยัน scale (ผู้ใช้อนุมัติการแก้ DBD แยกต่างหาก) |
| Evidence | เอกสาร |
| Notes | กระทบชนิดข้อมูลเงิน (OQ-08); ผลต่างสตางค์ของระบบเดิมยังเป็น "NOT VERIFIED" ใน DR D-02 |

### S0.3-04 การกำหนดเลขที่เอกสารและข้อกำหนดเรื่องเลขข้าม
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันรูปแบบเลขที่บิลและกฎเลขข้าม |
| ประเด็นที่ต้องหารือ | รูปแบบ/prefix? ต้อง gap-free หรือไม่? รีเซ็ตรายปี/รายเดือน? แยกตามเครื่อง/สาขา? เลขของบิลที่ล้มเหลว/ยกเลิก/ปล่อยจอง? ใช้เลขซ้ำห้ามหรือไม่? |
| คำถามที่ต้องได้รับคำตอบ | P-04 ทั้งหมด + เลขของเอกสารอื่น (ใบลดหนี้ ฯลฯ) |
| Owner | POS Dev |
| ผู้อนุมัติ | Accounting |
| Dependency | — |
| Status | NOT_STARTED |
| Required Information | ตัวอย่างรูปแบบเลขที่บริษัทใช้อยู่ |
| ผลสรุปที่ต้องบันทึก | สเปกเลขที่เอกสาร (รูปแบบ, ลำดับ, เงื่อนไขข้าม) |
| Acceptance Criteria | ลงนามสเปก; ระบุว่า "ออกเลขตอน CONFIRMED" ยอมรับได้หรือไม่ (ข้อเสนอใน DBD §3.3 — ยังไม่ได้รับอนุมัติ) |
| Evidence | เอกสาร |
| Notes | ระบบเดิมใช้ `INV-YYYY-nnnnn` จาก `count()+1` (`checkout.js:87`) |

### S0.3-05 ใบกำกับภาษีเต็มรูปแบบ (และใบเสร็จย่อ/ข้อมูลลูกค้า)
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันประเภทเอกสารที่ต้องออกและข้อมูลที่ต้องมี |
| ประเด็นที่ต้องหารือ | ใบเสร็จอย่างย่อ vs ใบกำกับภาษีเต็มรูป: เมื่อใดต้องออก? ข้อมูลลูกค้า (เลขผู้เสียภาษี 13 หลัก, ชื่อนิติบุคคล, สาขา, ที่อยู่)? ข้อความบังคับบนเอกสาร? ฟอร์แมตกระดาษความร้อนเพียงพอหรือไม่? |
| คำถามที่ต้องได้รับคำตอบ | P-05, D-01(e),(f) |
| Owner | POS Dev |
| ผู้อนุมัติ | Accounting |
| Dependency | S0.3-01, S0.3-04 |
| Status | NOT_STARTED |
| Required Information | ตัวอย่างเอกสารปัจจุบัน |
| ผลสรุปที่ต้องบันทึก | รายการเอกสาร + ข้อมูลบังคับต่อชนิด |
| Acceptance Criteria | ลงนาม; ผล feed เข้า S0.1-05 (เนื้อหาใบเสร็จ) |
| Evidence | เอกสาร |
| Notes | กระทบโครง `customers` ใน DBD |

### S0.3-06 Credit Note (ใบลดหนี้) / การยกเลิกบิลที่ออกเลขแล้ว
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันเอกสารและเงื่อนไขเมื่อยกเลิก/คืนสินค้าหลังออกบิล |
| ประเด็นที่ต้องหารือ | void บิล vs ออกใบลดหนี้? ระยะเวลาที่ void ได้ (ภายในวัน/กะ/งวดภาษี)? ห้ามนำเลขเดิมกลับมาใช้? ลดหนี้บางรายการ? ผู้อนุมัติ |
| คำถามที่ต้องได้รับคำตอบ | D-08 ส่วน "PENDING — Accounting" |
| Owner | POS Dev |
| ผู้อนุมัติ | Accounting |
| Dependency | S0.3-04 |
| Status | NOT_STARTED |
| Required Information | ตัวอย่างกรณียกเลิก/คืนสินค้าที่ผ่านมา |
| ผลสรุปที่ต้องบันทึก | ตารางเงื่อนไข→เอกสาร→เลขที่ |
| Acceptance Criteria | ลงนาม |
| Evidence | เอกสาร |
| Notes | กระทบ S5 (cancel/return) |

### S0.3-07 Refund (การคืนเงิน)
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันการบันทึกบัญชี/เอกสารของการคืนเงิน |
| ประเด็นที่ต้องหารือ | คืนเงินสดและเงินโอนต่างกันอย่างไร? ต้องมีเอกสารอ้างอิงอะไร? คืนบางส่วน? ลำดับเวลา (คืนเงินก่อน/หลังออกใบลดหนี้)? การบันทึกเป็นรายการ `REFUND` ติดลบ (ข้อเสนอ DR D-06) ยอมรับได้หรือไม่ |
| คำถามที่ต้องได้รับคำตอบ | วิธีบันทึก refund ที่บัญชียอมรับ |
| Owner | POS Dev |
| ผู้อนุมัติ | Accounting |
| Dependency | S0.3-06 |
| Status | NOT_STARTED |
| Required Information | วิธีที่บัญชีใช้อยู่ |
| ผลสรุปที่ต้องบันทึก | ขั้นตอน/เอกสารคืนเงินที่รับรอง |
| Acceptance Criteria | ลงนาม |
| Evidence | เอกสาร |
| Notes | — |

### S0.3-08 รับชำระเงินแล้วแต่ Warehouse Confirm ไม่สำเร็จ (มุมมองบัญชี)
| Field | รายละเอียด |
|---|---|
| Task | ยืนยันการปฏิบัติทางบัญชีกับบิลที่ค้าง (รับเงินแล้ว/ยังไม่ confirm) และกรณีต้องคืนเงินเพราะสต็อกไม่พอ |
| ประเด็นที่ต้องหารือ | ระหว่างรอ บิลมีสถานะเอกสารใด (ยังไม่ออกเลข/ใบรับเงินชั่วคราว)? รับรู้รายได้เมื่อใด? ถ้าสุดท้ายคืนเงิน (`FAILED_AFTER_PAYMENT`) ต้องออกเอกสารใด? เกณฑ์เวลาที่ถือว่าค้างผิดปกติ? แก้ไขด้วยมือต้องมีหลักฐานอะไร |
| คำถามที่ต้องได้รับคำตอบ | กฎบัญชีสำหรับ flow ใน TA §4 |
| Owner | POS Dev |
| ผู้อนุมัติ | Accounting (ส่วนนโยบายธุรกิจ/ผู้อนุมัติ = S0.4-07, S0.4-13 → Business Owner) |
| Dependency | S0.3-04, S0.3-06, S0.3-07; ความเข้าใจ TA §4 |
| Status | NOT_STARTED |
| Required Information | TA §3.2/§4 เป็นเอกสารนำเสนอ |
| ผลสรุปที่ต้องบันทึก | ตารางสถานะ→การปฏิบัติทางบัญชี |
| Acceptance Criteria | ลงนาม; ไม่ขัดกับ S0.4-07 |
| Evidence | เอกสาร |
| Notes | OQ-05; เป็นกรณีเสี่ยงสูง (RM R7) |

### S0.3-09 รวบรวมตัวอย่างบิลจริง (Golden Data)
| Field | รายละเอียด |
|---|---|
| Task | ขอชุดบิลตัวอย่างพร้อมยอดที่บัญชีถือว่าถูกต้อง |
| ประเด็นที่ต้องหารือ | ขอบิล 5–10 ใบ (DR D-01) รวมส่วนลด/ปนอัตรา/ปนโหมด/คืนสินค้า/ยกเลิก; ข้อมูลที่ต้องปกปิด |
| คำถามที่ต้องได้รับคำตอบ | ใบใดเป็นตัวแทน, ยอดถูกต้องที่บัญชียืนยัน, มีเงื่อนไขพิเศษอะไร |
| Owner | POS Dev (ขอ) |
| ผู้อนุมัติ | Accounting (รับรองความถูกต้อง) |
| Dependency | — |
| Status | NOT_STARTED |
| Required Information | บิลจริง (ลบข้อมูลส่วนบุคคลก่อนนำเข้า repo); ไฟล์ในรูปแบบที่ใช้ทำ test ได้ |
| ผลสรุปที่ต้องบันทึก | ชุด golden data ที่ลงนาม (ตัวเลขอินพุต/เอาต์พุต) |
| Acceptance Criteria | ≥ 5 ชุดที่ครอบคลุมกรณีสำคัญ, ลงนามความถูกต้อง |
| Evidence | ไฟล์ตัวอย่าง + ลงนาม |
| Notes | **ขอได้ทันที — ไม่ต้องรอข้อมูลอื่น**; จำเป็นต่อ S4 |

---

## 5. S0.4 Business & IT Decisions

> **แยกผู้รับผิดชอบ:** `Business Owner` = ข้อ 01–07, 11–14 (เป็นหลัก) · `IT/Infra` = ข้อ 08–10, 15–16 · ร่วม = ระบุในแต่ละรายการ
> **ข้อมูลที่ "พร้อมแล้ว":** คำถามและตัวเลือกใน DR (D-02, D-03, D-06, D-08, D-09, P-02..P-09, P-11, P-12, U-04..U-06, U-11) · **ยังไม่มี:** คำตอบ
> **หลักการ:** DR ข้อ PROPOSED เป็นเพียงทางเลือกให้พิจารณา ไม่ใช่การตัดสินใจ

### S0.4-01 User Roles และ Permissions
| Field | รายละเอียด |
|---|---|
| Task | กำหนดบทบาทและสิทธิ์ |
| Description | บทบาทนอกเหนือ admin/cashier (supervisor, คลัง, บัญชี?); สิทธิ์ละเอียด: ดูต้นทุน, price override, ส่วนลด, void/refund, ดูรายงาน, reconcile, ตั้งค่า; ใครอนุมัติ; ชะตากรรมของ role `franchisor` ที่มีอยู่ |
| Owner | Business Owner |
| Dependency | — |
| Status | NOT_STARTED |
| Required Information | แผนผังองค์กรหน้าร้าน, จำนวนผู้ใช้แต่ละบทบาท (C-19: 2–5), รายการการกระทำที่ต้องควบคุม (ใช้ตารางสิทธิ์ใน DBD §3.1 เป็นร่างเริ่มต้น) |
| Acceptance Criteria | ตาราง Role × Permission ที่ Business Owner ลงนาม |
| Evidence | ตารางลงนาม |
| Notes | DR P-07; ใช้ seed ใน S1 (ใช้ admin/cashier เดิมชั่วคราวได้) |

### S0.4-02 Price Override Limit
| Field | รายละเอียด |
|---|---|
| Task | กำหนดเพดานการปรับราคา/ส่วนลด |
| Description | role ใดปรับราคาต่อบรรทัดได้; ช่วงที่ปรับ (ต่ำกว่า/สูงกว่าราคาตั้ง %); ต่ำกว่าต้นทุนได้หรือไม่; เกินเพดานต้องผู้อนุมัติ/step-up; เพดานส่วนลดต่อ role; เหตุผลบังคับ |
| Owner | Business Owner |
| Dependency | S0.4-01; S0.2-18 (ต้นทุน — DR U-05) |
| Status | NOT_STARTED |
| Required Information | นโยบายปัจจุบันของร้าน, ตัวเลขเพดาน |
| Acceptance Criteria | ตารางเพดานต่อ role ที่ลงนาม |
| Evidence | ตารางลงนาม |
| Notes | DR D-03, D-02 (ส่วน Business Owner); ใช้ผู้ปรับเกินเพดานกับ `requirePasswordConfirm` (มีอยู่แล้ว) |

### S0.4-03 Tiered Pricing (ราคาปลีก/ส่ง/หลายระดับ)
| Field | รายละเอียด |
|---|---|
| Task | ตัดสินว่าต้องมีราคาหลายระดับหรือไม่ |
| Description | ปลีก/ส่ง, ตามจำนวน, ตามกลุ่มลูกค้า, หน่วยนับหลายระดับ (P-03); ใครถือข้อมูล (จับคู่ S0.2-18) |
| Owner | Business Owner (+ Warehouse Team ผ่าน S0.2-18) |
| Dependency | S0.2-18 |
| Status | NOT_STARTED |
| Required Information | ตัวอย่างราคาจริงของสินค้า (ปลีก/ส่ง), กฎการเลือกระดับ |
| Acceptance Criteria | ตัดสิน "ต้องมี/ไม่ต้อง/ภายหลัง" เป็นลายลักษณ์อักษร; ถ้าต้องมี มีตารางกฎครบ |
| Evidence | บันทึกการตัดสิน |
| Notes | DR P-02/P-03; ถ้าต้องมี อาจยกเป็น Must ของ S4 (RM §3 หมายเหตุ) — **ผู้ใช้ตัดสิน** |

### S0.4-04 Credit Policy (ลูกหนี้/ค้างชำระ)
| Field | รายละเอียด |
|---|---|
| Task | ตัดสินว่ารองรับเครดิต/ค้างชำระหรือไม่ |
| Description | คงฟีเจอร์ลูกหนี้ (`Customer.totalDue`/`dueAmount`) หรือไม่; วงเงิน, ครบกำหนด, การชำระภายหลัง, ผลต่อเอกสารภาษี |
| Owner | Business Owner (+ Accounting สำหรับผลบัญชี) |
| Dependency | S0.3-05 |
| Status | NOT_STARTED |
| Required Information | รูปแบบลูกค้าเครดิตปัจจุบัน (ถ้ามี) |
| Acceptance Criteria | ตัดสินคง/ตัด/ภายหลัง + กฎถ้าคง |
| Evidence | บันทึกการตัดสิน |
| Notes | DR P-06, D-06; ห้ามลบฟีเจอร์เดิมโดยไม่มีการอนุมัติ (C-12) |

### S0.4-05 Reservation TTL (ความต้องการทางธุรกิจ)
| Field | รายละเอียด |
|---|---|
| Task | กำหนดระยะเวลาถือสต็อกที่ธุรกิจยอมรับ |
| Description | ลูกค้าโอนเงิน/ตัดสินใจนานสุดเท่าไร; ต้องต่ออายุได้หรือไม่; ระยะเตือนก่อนหมด; ผลต่อสินค้าที่ขายดี |
| Owner | Business Owner (ความต้องการ) · Warehouse Team (เพดาน/ความเป็นไปได้ ผ่าน S0.2-07) |
| Dependency | S0.2-07 |
| Status | NOT_STARTED |
| Required Information | เวลาโอนเงินจริงโดยทั่วไป, ช่วงเร่งด่วน |
| Acceptance Criteria | ตัวเลข TTL เริ่มต้น + ช่วงปรับ ที่ตกลงร่วมกับ Warehouse |
| Evidence | บันทึกตัดสินใจ |
| Notes | DR D-07 เสนอ 15 นาที (PROPOSED); OQ-04 — ผู้ใช้ยืนยันการแบ่งเจ้าของ |

### S0.4-06 Audit Log Retention
| Field | รายละเอียด |
|---|---|
| Task | กำหนดระยะเวลาเก็บและสิทธิ์อ่าน audit/log |
| Description | retention ของ audit, warehouse_integration_logs, idempotency, print jobs; ใครอ่านได้; การสำรอง; ข้อกำหนดตามกฎหมาย/บัญชี |
| Owner | Business Owner (+ IT/Infra ด้านพื้นที่จัดเก็บ; Accounting ด้านข้อกำหนดบังคับ) |
| Dependency | S0.4-01 |
| Status | NOT_STARTED |
| Required Information | ข้อกำหนดการเก็บเอกสารของบริษัท |
| Acceptance Criteria | ตารางประเภทข้อมูล → ระยะเวลาเก็บ → ผู้อ่าน |
| Evidence | ตารางลงนาม |
| Notes | DR P-08; ค่าเริ่มต้นชั่วคราวใช้ได้ใน S1 (ปรับได้ภายหลัง) |

### S0.4-07 Refund Policy: รับเงินแล้วแต่ Warehouse Confirm ล้มเหลว
| Field | รายละเอียด |
|---|---|
| Task | กำหนดนโยบายธุรกิจ |
| Description | เกณฑ์เวลาที่รอ confirm; ใครมีสิทธิ์คืนเงิน/ยืนยัน; เสนอทางเลือกแก่ลูกค้า (รอสินค้า/สินค้าอื่น/คืนเงิน); ขั้นตอนต่อหน้าลูกค้า; ใบรับเงินชั่วคราวใช้ได้หรือไม่ (ไม่ใช่ offline queue — DR D-09) |
| Owner | Business Owner |
| Dependency | S0.3-08 (มุมบัญชี); TA §4 |
| Status | NOT_STARTED |
| Required Information | ตัวอย่างสถานการณ์/ลำดับขั้นตอนที่ร้านต้องการ |
| Acceptance Criteria | ขั้นตอนลงนาม + ผู้มีสิทธิ์ + เกณฑ์เวลา |
| Evidence | เอกสารลงนาม |
| Notes | OQ-05; กระทบ S5 |

### S0.4-08 UPS และแนวทางป้องกัน Server ดับ
| Field | รายละเอียด |
|---|---|
| Task | กำหนดมาตรการ resilience ของ Laptop Server |
| Description | มี UPS หรือไม่; ตั้ง power plan ไม่ sleep/hibernate/ปิดฝา; Windows Update (active hours/รีบูต); auto-start Docker; แผนเมื่อไฟดับ; เป้าหมายเวลากู้คืนที่ยอมรับได้ (RTO) |
| Owner | IT/Infra (RTO/ความเสี่ยงที่ยอมรับ = Business Owner) |
| Dependency | — |
| Status | NOT_STARTED |
| Required Information | สภาพไฟฟ้า/UPS ปัจจุบัน (UNKNOWN), นโยบาย Windows Update ขององค์กร |
| Acceptance Criteria | รายการมาตรการ + ผู้ดำเนินการ + RTO ที่ตกลง |
| Evidence | เอกสารมาตรการ/ภาพ UPS |
| Notes | TA §6.2; RM R5 (HIGH — Laptop เป็น SPOF) |

### S0.4-09 Docker Desktop License
| Field | รายละเอียด |
|---|---|
| Task | ตรวจเงื่อนไขการใช้ Docker Desktop บน Windows |
| Description | บริษัทใช้ Docker Desktop ได้ตามเงื่อนไขหรือไม่ หรือใช้ Docker Engine ใน WSL2/ทางเลือกอื่น; ต้องการอนุมัติจากฝ่ายกฎหมาย/จัดซื้อ? |
| Owner | IT/Infra (+ ผู้มีอำนาจจัดซื้อ/กฎหมาย — UNKNOWN) |
| Dependency | — |
| Status | NOT_STARTED |
| Required Information | ขนาดองค์กร/รายได้ตามเงื่อนไข license ปัจจุบัน (ต้องตรวจเงื่อนไขจากผู้ผลิตโดยตรง — ไม่ยืนยันในเอกสารนี้) |
| Acceptance Criteria | ตัดสินวิธีรัน container บน Windows พร้อมหลักฐานการตรวจ license |
| Evidence | บันทึก/เอกสาร license |
| Notes | DR P-12; ปัจจุบันบนเครื่องพัฒนามี Docker รันอยู่แล้ว (Phase 1.2) แต่ไม่ใช่การยืนยัน license; **ควรตอบก่อน S1.1** |

### S0.4-10 ข้อมูลรุ่นอุปกรณ์ Printer / Scanner / Cash Drawer
| Field | รายละเอียด |
|---|---|
| Task | รวบรวมรุ่น/ข้อมูลอุปกรณ์ที่ใช้จริงหรือจะซื้อ |
| Description | ยี่ห้อ/รุ่น/ขนาดกระดาษ/อินเทอร์เฟซ/ไดรเวอร์/เฟิร์มแวร์/คู่มือ; ถ้ายังไม่ซื้อ: ใครเลือกและเกณฑ์ (ต้องรองรับ ESC/POS, ไทย, ตัดกระดาษ, ลิ้นชัก) |
| Owner | IT/Infra |
| Dependency | — |
| Status | NOT_STARTED |
| Required Information | ตารางอุปกรณ์ + จำนวนต่อ Client |
| Acceptance Criteria | ได้ข้อมูลครบสำหรับ S0.1-01 หรือระบุชัดเจนว่าอุปกรณ์ใดยังไม่มี |
| Evidence | ตารางอุปกรณ์ |
| Notes | DR U-06/U-07; **เป็น Blocker ของ S0.1 ทั้งหมด** (OQ-10) |

### S0.4-11 ขอบเขตการลบฟีเจอร์เพิ่มเติม (ยืนยันผล)
| Field | รายละเอียด |
|---|---|
| Task | ขออนุมัติ/ตัดสินรายการ REMOVE ที่ยังไม่ได้รับอนุมัติ |
| Description | updater (docker.sock, token ค่าเริ่มต้น), cloudflared, External API/MCP/Orders/Integrations, Stripe/Square, UPI, FX, loyalty, customer PWA/portal, WhatsApp, announcements, email reports, locale es, Windows Store/CasaOS/deb/desktop, role franchisor — คงหรือเอาออก |
| Owner | Business Owner |
| Dependency | S0.4-04 (บางรายการเกี่ยวกับ credit) |
| Status | NOT_STARTED |
| Required Information | รายการฟีเจอร์ใน G13 §12 + ผลกระทบ |
| Acceptance Criteria | ตารางฟีเจอร์ → คง/ลบ/ภายหลัง ที่ลงนาม |
| Evidence | ตารางลงนาม |
| Notes | DR P-11 / OQ-13; **ห้ามลบจนกว่าอนุมัติ** (C-12); 3 รายการที่อนุมัติแล้วคือ Verifactu, Hub Sync, GST อินเดีย (C-16) |

### S0.4-12 รายละเอียดการชำระเงิน (เงินสด/โอน)
| Field | รายละเอียด |
|---|---|
| Task | กำหนดกติกาการชำระเงิน |
| Description | บัญชีธนาคารปลายทาง (กี่บัญชี), ข้อมูลอ้างอิงที่ต้องกรอกเมื่อโอน, การตรวจยอดโอน (ด้วยมือ/แนบสลิป), มัดจำ/แบ่งชำระ/หลายวิธีในบิลเดียว, เงินทอน/ปัดยอดเงินสด |
| Owner | Business Owner (+ Accounting ด้านการตรวจสอบ) |
| Dependency | S0.3-03 (ปัดยอดเงินสด), S0.4-04 |
| Status | NOT_STARTED |
| Required Information | ขั้นตอนรับโอนในปัจจุบัน |
| Acceptance Criteria | กติกาลงนาม |
| Evidence | เอกสาร |
| Notes | DR D-06 *(เพิ่มจากคำสั่งงาน — ผู้ใช้ตัดออกได้)* |

### S0.4-13 อำนาจการยกเลิก/คืนสินค้า และการจัดการบิลค้าง
| Field | รายละเอียด |
|---|---|
| Task | กำหนดผู้มีอำนาจและขั้นตอน |
| Description | ระยะเวลายกเลิก/คืนได้; ผู้มีสิทธิ์; สภาพสินค้าที่คืนเข้าสต็อกได้; Admin Override แก้สถานะบิลค้าง (P-09) ภายใต้เงื่อนไขใด; ข้อความที่ผู้ใช้เห็นเมื่อ Warehouse ล่ม (D-09) |
| Owner | Business Owner |
| Dependency | S0.3-06, S0.3-08 |
| Status | NOT_STARTED |
| Required Information | นโยบายการคืนสินค้าปัจจุบัน |
| Acceptance Criteria | นโยบายลงนาม |
| Evidence | เอกสาร |
| Notes | DR D-08, D-09, P-09 *(เพิ่มจากคำสั่งงาน)* |

### S0.4-14 ขนาดข้อมูลและปริมาณการใช้งาน
| Field | รายละเอียด |
|---|---|
| Task | ประมาณจำนวนสินค้า/บิลต่อวัน/ช่วงเร่งด่วน |
| Description | ใช้กำหนดขนาด sync, index, timeout, การทดสอบโหลด |
| Owner | Business Owner (+ Warehouse Team ผ่าน S0.2-13) |
| Dependency | — |
| Status | NOT_STARTED |
| Required Information | จำนวน SKU, จำนวนบรรทัดต่อบิลเฉลี่ย/สูงสุด, บิลต่อวัน/ชั่วโมงเร่งด่วน, โตต่อปี |
| Acceptance Criteria | ตัวเลขประมาณการ + ผู้ให้ข้อมูล |
| Evidence | บันทึก |
| Notes | DR U-04 *(เพิ่มจากคำสั่งงาน)* |

### S0.4-15 ฐานปฏิบัติการของ Server (เครือข่าย/ไฟร์วอลล์/สำรองข้อมูล)
| Field | รายละเอียด |
|---|---|
| Task | กำหนดมาตรฐานเครื่อง Server |
| Description | IP คงที่/DHCP reservation และชื่อ DNS ภายใน (ย้ายเครื่องภายหลังง่าย); Network profile/ไฟร์วอลล์ (พอร์ต 1994); แผนสำรอง `pg_dump` รายวัน + ปลายทางสำรอง + ทดสอบ restore; เครื่อง Server แยกจากเครื่องใช้งาน?; แผนย้าย Company Server |
| Owner | IT/Infra |
| Dependency | S0.4-08 |
| Status | NOT_STARTED |
| Required Information | แผนผังเครือข่ายร้าน, ปลายทางสำรองที่มี |
| Acceptance Criteria | เอกสารมาตรฐาน + ผู้ดำเนินการ + กำหนดทดสอบ restore |
| Evidence | เอกสาร |
| Notes | TA §6; *(เพิ่มจากคำสั่งงาน)* |

### S0.4-16 การเก็บรักษา SQLite เดิม / Docker Volume `nodedr-pos_data`
| Field | รายละเอียด |
|---|---|
| Task | ตัดสินวิธีรักษาข้อมูลเดิมก่อนมีการเปลี่ยน environment |
| Description | C-17 กำหนดให้เก็บ SQLite เดิม (ข้อมูลทดสอบ ไม่ migrate) แต่ยังไม่เคยสำรอง/ตรวจ; ตัดสินว่าจะสำรองไฟล์เมื่อใด/ที่ไหน หรือปล่อยไว้ใน volume; ห้ามใช้ `docker compose down -v` |
| Owner | IT/Infra (อนุมัติโดยผู้ใช้) |
| Dependency | อนุมัติจากผู้ใช้ก่อนแตะ volume ใด ๆ |
| Status | NOT_STARTED |
| Required Information | ขนาด/ตำแหน่ง volume; ต้องการเก็บถาวรหรือไม่ |
| Acceptance Criteria | ตัดสินและบันทึกแนวทาง; ไม่มีการแตะ volume โดยไม่ได้รับอนุมัติ |
| Evidence | บันทึกตัดสินใจ |
| Notes | DR U-11, C-17; *(เพิ่มจากคำสั่งงาน)*; **ก่อน S1.1** |

---

## 6. Dependency และ Parallel Work (Strategy A)

### 6.1 สรุปจำนวนรายการและสถานะ
| หมวด | จำนวน | ในคำสั่งงาน | เพิ่มจาก DR | NOT_STARTED | อื่น ๆ |
|---|---|---|---|---|---|
| S0.1 Hardware Spike | 11 | 9 (01 และ 10–11 ช่วยโครงสร้าง) | — | 11 | 0 |
| S0.2 Warehouse Contract Review | 18 | 16 + 1 รวมสรุป (17) | 1 (S0.2-18) | 18 | 0 |
| S0.3 Accounting Workshop | 9 | 8 | 1 (S0.3-09 golden data; DR D-01) | 9 | 0 |
| S0.4 Business & IT Decisions | 16 | 10 | 6 (11–16) | 16 | 0 |
| **รวม** | **54** | | | **54** | **0 COMPLETED** |

(จำนวน 54 รวมรายการที่ผมเพิ่มจาก DR เพื่อให้สอดคล้อง Roadmap — ผู้ใช้เลือกตัดออกได้)

### 6.2 กลุ่มที่ทำคู่ขนานได้ทันที (ไม่ต้องรอกัน)
| กลุ่ม | รายการ | เริ่มได้เมื่อ |
|---|---|---|
| **A. ส่งเอกสาร/ขอข้อมูลภายนอก** | S0.2-17 (ส่ง WC), S0.2-01..16 (ถามพร้อมกันในเอกสารเดียว), S0.3-09 (ขอบิลตัวอย่าง), S0.3-01..08 (นัดประชุมบัญชี), S0.4-10 (ขอรุ่นอุปกรณ์), S0.4-09, S0.4-14, S0.4-16 | **ทันที** (ใช้เอกสารที่มี) |
| **B. งานภายใน IT** | S0.4-08, S0.4-15, S0.4-16 | ทันที |
| **C. Business Owner** | S0.4-01..07, 11–13 | ทันที (ควรทำเป็น workshop เดียวกัน) |
| **D. Hardware** | S0.1-01..11 | **เมื่อได้ S0.4-10 และตัวอุปกรณ์** (WAITING_EXTERNAL จนกว่าจะมี) |
| **E. Cleanup 3 รายการที่อนุมัติ (C-16)** | ไม่อยู่ใน S0 | ไม่มี dependency กับ S0 — แต่ **ไม่ได้อยู่ในงานนี้** ต้องขอคำสั่งแยก |

### 6.3 รายการที่ต้องรอใคร

| รอ | รายการ | กระทบ Stage |
|---|---|---|
| **Warehouse Team** | S0.2-01..18, S0.4-05 (ส่วนเพดาน), S0.4-03 (ผ่าน S0.2-18), S0.4-14 (ผ่าน S0.2-13) | S2, S3, S5, S7, S8 |
| **Accounting** | S0.3-01..09; S0.4-04/06/12 (ส่วนที่เกี่ยว) | S4, S5, S6 (เนื้อหาใบเสร็จ), S1 (scale เงิน) |
| **Business Owner** | S0.4-01..07, 11–14 | S1 (seed), S4, S5, S9 |
| **IT/Infra หรือ Hardware จริง** | S0.1-01..11, S0.4-08..10, 15, 16 | S6, S10, (S1.1: S0.4-09/16) |
| **POS Dev** (ภายใน) | S0.2-17 (เตรียม/ส่ง), S0.3 (จัดวาระ), S0.1-11 (สรุป) | ทุก Stage ที่อ้างผล |

### 6.4 Dependency ภายใน S0 (ลำดับที่ต้องมาก่อน)
```
S0.4-10 (รุ่นอุปกรณ์) ─► S0.1-01 ─► S0.1-02 / S0.1-03 ─► S0.1-04 ─► S0.1-05/06/07/08/09 ─► S0.1-10 ─► S0.1-11
S0.2-17 (ส่ง WC) ─► S0.2-02 ─► S0.2-03/04/12 ; S0.2-07 ─► S0.2-08/09/10 ─► S0.2-11 ; S0.2-04 ─► S0.2-13/18 ; ─► S0.2-16 ─► S0.2-17 (รวมผล)
S0.3-09 (บิลตัวอย่าง) ─► S0.3-01 ─► S0.3-02 ─► S0.3-03 ; S0.3-04 ─► S0.3-06 ─► S0.3-07 ─► S0.3-08 ─► S0.4-07 / S0.4-13
S0.2-18 + S0.4-03 ─► (ราคา/ต้นทุน) ─► S0.4-02
```

### 6.5 Blocker ต่อการพัฒนา S1–S10 (ตาม RM Gate)

| Stage | เริ่มได้เลยหรือไม่ (Strategy A) | ต้องได้จาก S0 ก่อน | ระดับ Blocker |
|---|---|---|---|
| **S1.1 PostgreSQL Environment** (OQ-06) | **เริ่มได้** เมื่อผู้ใช้อนุมัติ (OQ-07, OQ-09) | S0.4-09 (Docker license) และ S0.4-16 (นโยบาย volume) ควรตอบก่อน; **ไม่ต้องรอ** S0.1–S0.3 | ต้องการอนุมัติ ไม่ใช่ข้อมูล S0 |
| S1 Foundation (schema ทั่วไป, Decimal, roles seed) | เริ่มบางส่วนได้ | S0.3-03 (scale/ปัดเศษ — ไม่ตอบ = ใช้ค่าชั่วคราวและยอมรับความเสี่ยง OQ-08), S0.4-01 (roles; ใช้ admin/cashier ชั่วคราว), S0.4-06 (retention; ค่าชั่วคราว) | MEDIUM |
| S2 Warehouse Integration | **เริ่ม Mock ได้** เมื่อมีร่าง contract ที่ลงมติเบื้องต้น | S0.2-02, 03, 07–12 (ก่อนเขียน adapter); S0.2-16/17 (ก่อนต่อของจริง) | **CRITICAL** (S0.2-07/08/10/11, RM R1) |
| S3 Product/Barcode | เริ่มได้หลัง S2 โครง | S0.2-04, 05, 13, 18; S0.4-14 | HIGH |
| S4 Pricing/VAT | **เริ่มไม่ได้ส่วนกฎ** (ส่วนโครง Decimal/test harness เริ่มได้) | S0.3-01, 02, 03, 09; S0.2-18; S0.4-02, 03 | **CRITICAL** (RM R2) |
| S5 Checkout/Payment | บางส่วน (state machine เมื่อ S2 พร้อม) | S0.3-04..08; S0.4-04, 07, 12, 13; S0.2-09..11 | HIGH |
| S6 Receipt/Printing | **เริ่มไม่ได้ Agent จริง** | S0.1-03, 04, 06 (Thai), 11; S0.4-10; S0.3-05 | **HIGH** (RM R3) |
| S7 Supplier/PO | ไม่เริ่มก่อน | S0.2-15 | MEDIUM |
| S8 Serial/Warranty | ไม่เริ่มก่อน | S0.2-14 | MEDIUM |
| S9 Audit/Reporting | เริ่มโครง audit ได้ | S0.4-01, S0.4-06 | LOW–MEDIUM |
| S10 Deployment | บางส่วน | S0.4-08, 09, 11, 15, 16 | HIGH (RM R5) |

### 6.6 งานที่ควรเริ่ม "ก่อน" (ข้อเสนอแนะ — ผู้ใช้ตัดสินลำดับจริง)
ลำดับตามความเสี่ยง × เวลาที่ต้องรอคนอื่น (เริ่มทุกข้อขนานกันได้):
1. **S0.2-17 + S0.2-01..16** ส่ง WC ให้ทีม Warehouse (ข้อมูลพร้อมแล้ว) — ความเสี่ยง CRITICAL และต้องรอนาน
2. **S0.3-09** ขอบิลตัวอย่าง + นัดประชุมบัญชี **S0.3-01..04** — CRITICAL (R2) และใช้เวลานัดหมาย
3. **S0.4-10** ขอรุ่นอุปกรณ์ → ปลดล็อก Hardware Spike ทั้งหมด (OQ-10)
4. **S0.4-09, S0.4-16, (S0.4-15, S0.4-08)** ปิดเงื่อนไขของ S1.1 และความเสี่ยงเครื่อง Server
5. **S0.4-01, 02, 07, 13** (Business Owner workshop เดียว)
6. จากนั้น S0.1 เมื่ออุปกรณ์พร้อม

---

## 7. ตารางสรุปรายการทั้งหมด (สำหรับติดตาม)

| ID | งาน | Owner | Status | Blocker ต่อ |
|---|---|---|---|---|
| S0.1-01 | เตรียม Test Bench/ข้อมูลอุปกรณ์ | IT/Infra | NOT_STARTED | S0.1 ทั้งหมด |
| S0.1-02 | Scanner Keyboard Wedge | IT/Infra + POS Dev | NOT_STARTED | S3 (UX), S6 |
| S0.1-03 | Printer USB: ตรวจพบ/ไดรเวอร์/เส้นทางเขียน | IT/Infra + POS Dev | NOT_STARTED | S6 |
| S0.1-04 | Chrome ↔ Local Print Agent | POS Dev + IT/Infra | NOT_STARTED | S6 |
| S0.1-05 | พิมพ์ ESC/POS ใบเสร็จ | POS Dev + IT/Infra | NOT_STARTED | S6 |
| S0.1-06 | พิมพ์ภาษาไทยบนเครื่องจริง | POS Dev + IT/Infra | NOT_STARTED | S6 |
| S0.1-07 | ตัดกระดาษ | IT/Infra + POS Dev | NOT_STARTED | S6 |
| S0.1-08 | เปิด Cash Drawer | IT/Infra + POS Dev | NOT_STARTED | S6 |
| S0.1-09 | Printer Offline/Error | POS Dev + IT/Infra | NOT_STARTED | S6 |
| S0.1-10 | หลาย Client พร้อมกัน | IT/Infra + POS Dev | NOT_STARTED | S6, S10 |
| S0.1-11 | สรุปผล Hardware Spike | POS Dev → อนุมัติ | NOT_STARTED | Gate G-G |
| S0.2-01 | ที่ตั้ง Warehouse (LAN/Cloud) | Warehouse Team + IT/Infra | NOT_STARTED | S2 (policy A) |
| S0.2-02 | Endpoint/Spec | Warehouse Team | NOT_STARTED | S2 |
| S0.2-03 | Auth/Authz | Warehouse Team | NOT_STARTED | S2 |
| S0.2-04 | Product Lookup | Warehouse Team | NOT_STARTED | S3 |
| S0.2-05 | Barcode Ownership | Warehouse Team | NOT_STARTED | S3 |
| S0.2-06 | Stock Check | Warehouse Team | NOT_STARTED | S2/S3 |
| S0.2-07 | Stock Reservation | Warehouse Team | NOT_STARTED | **S2, S5 (CRITICAL)** |
| S0.2-08 | Atomic Reservation | Warehouse Team | NOT_STARTED | S2, S5 |
| S0.2-09 | Confirm/Release/Reverse | Warehouse Team | NOT_STARTED | S2, S5 |
| S0.2-10 | Persistent Idempotency | Warehouse Team | NOT_STARTED | **S2 (CRITICAL)** |
| S0.2-11 | Lookup Reservation หลัง Timeout | Warehouse Team | NOT_STARTED | S2 |
| S0.2-12 | Error/Retry Policy | Warehouse Team + POS Dev | NOT_STARTED | S2 |
| S0.2-13 | Product Sync/Cursor | Warehouse Team | NOT_STARTED | S3 |
| S0.2-14 | Serial/IMEI Ownership | Warehouse Team + Business Owner | NOT_STARTED | S8 |
| S0.2-15 | PO/Goods Receiving | Warehouse Team + Business Owner | NOT_STARTED | S7 |
| S0.2-16 | Sandbox/Mock | Warehouse Team | NOT_STARTED | S2 |
| S0.2-17 | ส่ง/รับรอง Contract ฉบับรวม | POS Dev + Warehouse Team | NOT_STARTED | Gate G-C |
| S0.2-18 | เจ้าของราคา/ต้นทุน/หน่วย/VAT | Warehouse Team + Business Owner | NOT_STARTED | S3, S4 |
| S0.3-01 | VAT Inclusive/Exclusive | Accounting | NOT_STARTED | S4 |
| S0.3-02 | ลำดับ Discount/VAT | Accounting | NOT_STARTED | S4 |
| S0.3-03 | การปัดเศษ | Accounting | NOT_STARTED | S1 (scale), S4 |
| S0.3-04 | เลขที่เอกสาร/เลขข้าม | Accounting | NOT_STARTED | S5 |
| S0.3-05 | ใบกำกับภาษีเต็มรูป | Accounting | NOT_STARTED | S5, S6 |
| S0.3-06 | Credit Note | Accounting | NOT_STARTED | S5 |
| S0.3-07 | Refund | Accounting | NOT_STARTED | S5 |
| S0.3-08 | จ่ายแล้วแต่ Confirm ไม่สำเร็จ (บัญชี) | Accounting | NOT_STARTED | S5 |
| S0.3-09 | ตัวอย่างบิล Golden Data | Accounting | NOT_STARTED | S4 |
| S0.4-01 | Roles/Permissions | Business Owner | NOT_STARTED | S1 seed, S9 |
| S0.4-02 | Price Override Limit | Business Owner | NOT_STARTED | S4 |
| S0.4-03 | Tiered Pricing | Business Owner | NOT_STARTED | S3, S4 |
| S0.4-04 | Credit Policy | Business Owner | NOT_STARTED | S5 |
| S0.4-05 | Reservation TTL | Business Owner (+Warehouse) | NOT_STARTED | S2, S5 |
| S0.4-06 | Audit Log Retention | Business Owner | NOT_STARTED | S9 |
| S0.4-07 | Refund Policy (Confirm ล้มเหลว) | Business Owner | NOT_STARTED | S5 |
| S0.4-08 | UPS/Server ดับ | IT/Infra | NOT_STARTED | S10 |
| S0.4-09 | Docker Desktop License | IT/Infra | NOT_STARTED | **S1.1**, S10 |
| S0.4-10 | รุ่นอุปกรณ์ | IT/Infra | NOT_STARTED | **S0.1 ทั้งหมด**, S6 |
| S0.4-11 | ขอบเขตลบฟีเจอร์เพิ่มเติม | Business Owner | NOT_STARTED | S10, Cleanup |
| S0.4-12 | รายละเอียดการชำระเงิน | Business Owner | NOT_STARTED | S5 |
| S0.4-13 | อำนาจยกเลิก/คืน/บิลค้าง | Business Owner | NOT_STARTED | S5, S9 |
| S0.4-14 | ขนาดข้อมูล/ปริมาณ | Business Owner | NOT_STARTED | S3 |
| S0.4-15 | ฐานปฏิบัติการ Server | IT/Infra | NOT_STARTED | S10 |
| S0.4-16 | SQLite เดิม/Docker Volume | IT/Infra | NOT_STARTED | **S1.1** |

---

## 8. ขอบเขตของเอกสารนี้
- เอกสารนี้สร้างจากการอ่านเอกสาร 6 ฉบับที่ระบุ เท่านั้น — ไม่ได้รัน/ทดสอบ/ติดต่อผู้ใดและไม่ได้ปรับ Decision Register
- ไม่ได้แก้ source, Prisma schema, migration, Docker/Compose, environment, ไม่ติดตั้ง package, ไม่สร้าง branch/commit/push, ไม่แตะ Docker volume
- ไม่ได้เริ่ม S1.1 หรือขั้นตอนใดของ S1
