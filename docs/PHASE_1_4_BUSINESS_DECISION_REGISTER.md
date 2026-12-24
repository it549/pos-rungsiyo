# Phase 1.4 — Business Decision Register

วันที่: 2026-12-22 · เอกสารนี้เป็น **การวิเคราะห์และข้อเสนอ** ไม่มีการแก้ code/schema/compose
อ้างอิง: `PROJECT_CONTEXT.md` (PC), `docs/PHASE_1_2_BASELINE_REPORT.md` (B12), `docs/PHASE_1_2B_FULL_BASELINE_REPORT.md` (B12b), `docs/PHASE_1_3_ARCHITECTURE_GAP_ASSESSMENT.md` (G13)
เอกสารคู่กัน: `PHASE_1_4_WAREHOUSE_API_CONTRACT.md` (WAC), `PHASE_1_4_DATABASE_DESIGN.md` (DBD), `PHASE_1_4_TARGET_ARCHITECTURE.md` (TA), `PHASE_1_4_DEVELOPMENT_ROADMAP.md` (RM)

## สถานะที่ใช้
| สถานะ | ความหมาย |
|---|---|
| **CONFIRMED** | ผู้มีอำนาจตัดสินใจยืนยันแล้ว (จากคำสั่งของผู้ใช้ใน Phase 1.1 / 1.4 หรือ Decision เดิม) |
| **PROPOSED** | ข้อเสนอของเอกสารนี้ — ยังไม่ได้รับการอนุมัติ ห้ามถือเป็นข้อกำหนด |
| **PENDING DECISION** | ต้องมีคำตอบจากบุคคล/ทีมที่ระบุก่อนออกแบบหรือเขียน code ส่วนนั้น (ผมไม่ตัดสินแทน) |
| **UNKNOWN** | ไม่มีข้อมูลหรือหลักฐาน ห้ามสมมติ |

**ผู้รับผิดชอบ** ระบุเป็นบทบาท (ไม่ทราบชื่อบุคคล): *Accounting* = ฝ่ายบัญชี/ภาษี · *Warehouse Team* = ทีมพัฒนา/ดูแล Warehouse · *Business Owner* = เจ้าของธุรกิจ/ผู้จัดการร้าน · *IT/Infra* = ผู้ดูแลเครื่อง/เครือข่าย · *POS Dev* = ทีม POS

---

## 1. CONFIRMED Decisions

| ID | เรื่อง | การตัดสินใจ | ที่มา |
|---|---|---|---|
| C-01 | Stack | คง Next.js, Express.js, Prisma, PostgreSQL, Docker Compose; ไม่เปลี่ยนหากไม่มีเหตุผลทางเทคนิคชัดเจน | Phase 1.4 §3.1 |
| C-02 | Warehouse เป็นเจ้าของ | Master Product, Barcode, Stock Quantity, Stock Movement, Stock Reservation, Goods Receiving | Phase 1.4 §3.2 |
| C-03 | POS เป็นเจ้าของ | Sales, Sale Items, Payments, Users/Permissions, Audit Logs, Product Cache, PO/Supplier documents ที่จำเป็น | Phase 1.4 §3.2 |
| C-04 | ห้ามเข้าถึง Warehouse DB | POS เชื่อมผ่าน API เท่านั้น; ห้ามสร้าง stock balance ที่เป็นเจ้าของอีกชุด | Phase 1.1 §0.1, Phase 1.4 §3.2 |
| C-05 | Offline Sale = **Policy A: Block Sale** | ต้องเชื่อม Warehouse API ได้ก่อนยืนยันขาย; ห้ามใช้ Product Cache ยืนยันขายแทน Warehouse; ห้ามมี Offline Sale Queue | Phase 1.4 §3.3 |
| C-06 | ความพร้อมของระบบตามสถานการณ์ | Internet ภายนอกล่มแต่ Local Server + Warehouse API ใน LAN ปกติ → **ขายได้**; Warehouse API เข้าถึงไม่ได้ → **Block การยืนยันขาย**; Local Server ล่ม → **POS ใช้ไม่ได้** | Phase 1.4 §3.3 |
| C-07 | สถานะการขาย | ต้องแยก Draft, Pending, Confirmed, Failed, Cancelled ตามความเหมาะสม | Phase 1.4 §3.3 ข้อ 8 |
| C-08 | ป้องกันซ้ำ | ต้องป้องกัน Duplicate Transaction และ Duplicate Stock Deduction; ต้องจัดการ Timeout/Connection Error อย่างชัดเจน | Phase 1.4 §3.3 |
| C-09 | ราคาและภาษี | รองรับ VAT Inclusive, VAT Exclusive, VAT 7%, Decimal, ส่วนลด, ปรับราคาระหว่าง Checkout ตาม Permission | Phase 1.4 §3.4 |
| C-10 | กฎภาษี | ห้ามกำหนดกฎภาษีแทนฝ่ายบัญชี (วิธีปัดเศษ/ลำดับคำนวณ = PENDING) | Phase 1.4 §3.4 |
| C-11 | Hardware | Scanner USB Keyboard Wedge; Thermal USB ต่อ Client แต่ละเครื่อง; ESC/POS; Local Print Agent; ภาษาไทย; Cash Drawer ผ่าน Printer หาก hardware รองรับ | Phase 1.4 §3.5 |
| C-12 | Feature เดิม | Auth/Permission, Settlement, Checkout, Product Mgmt, Supplier, PO, Serial/IMEI, Warranty, ESC/POS builder — ประเมินเก็บรักษา; **ห้าม Remove โดยไม่มีการอนุมัติ** | Phase 1.4 §3.6 |
| C-13 | Product Cache | POS มี Product Cache ใน PostgreSQL + Sync Status + Last Synced At; ไม่เรียก Warehouse ทุกครั้งที่ค้นหา; POS ห้ามแก้ stock หลัก | Phase 1.1 §0.2 |
| C-14 | Decimal | เงินใช้ PostgreSQL NUMERIC / Prisma Decimal | Phase 1.1 §0.3 |
| C-15 | ภาษาไทย | ครบทั้ง UI, Backend, DB, ชื่อสินค้า/ลูกค้า, ใบเสร็จ, Thermal; ห้ามสรุปว่า printer รองรับไทยจนกว่าทดสอบเครื่องจริง | Phase 1.1 §0.4 |
| C-16 | ลบ feature (อนุมัติแล้ว 3 รายการ) | Verifactu, Hub Sync, Indian GST — ดำเนินการในงาน Cleanup ภายหลัง; ต้องตรวจ dependency ก่อน และห้ามลบ shared utility | Phase 1.1 §0.5, Phase 1.2 งาน §5 |
| C-17 | ข้อมูลเดิม | SQLite เดิมเป็นข้อมูลทดสอบ ไม่ต้อง migrate; **ต้องเก็บไฟล์ไว้ ห้ามลบ** | Phase 1.2 งาน §1–2 |
| C-18 | Supplier/PO/Serial/Warranty | เก็บ feature ไว้ก่อน | Phase 1.2 งาน §4 |
| C-19 | Scale | ใช้งานพร้อมกัน 2–5 เครื่อง/2–5 ผู้ใช้; Server เริ่มต้น Laptop Windows 11 (Ryzen AI 7 350, 24 GB, SSD); ย้าย Company Server ภายหลัง | G13 §3.7 (ข้อกำหนดบริษัท) |
| C-20 | ตัดระบบเสริมและชุดติดตั้ง (อนุมัติแล้ว) | `updater`/docker.sock, cloudflared, Windows Store/desktop, CasaOS, .deb — ดำเนินการในงาน Cleanup; ต้องตรวจ dependency ก่อน และห้ามลบ shared utility | T0 (คำตอบผู้ใช้ 2026-12-23) ข้อ 1; เดิมอยู่ใน P-11 |
| C-21 | ตัดฟีเจอร์ช่องทางขาย/เสริม (อนุมัติแล้ว) | External API/MCP, Orders/พอร์ทัลลูกค้า, Stripe/Square, UPI, FX, loyalty, WhatsApp, email reports, announcements, ภาษาสเปน, หน้า/โมดูล Integrations, customer PWA — เงื่อนไขเดียวกับ C-20 | T0 (คำตอบผู้ใช้ 2026-12-23) ข้อ 2 และคำยืนยันเพิ่มเติมเรื่อง Integrations/customer PWA; เดิมอยู่ใน P-11 |
| C-22 | License | ใช้ AGPL-3.0 ต่อ (ไม่ซื้อ commercial license); ให้ฝ่ายกฎหมายตรวจเรื่อง §13 และ attribution ก่อนใช้งานจริง | T0 (คำตอบผู้ใช้ 2026-12-23) ข้อ 3 |
| C-23 | ลำดับงาน | ทำ License/Cleanup/Branding/Compose (T1–T5) ก่อน S1.3; การลงมือแต่ละขั้นยังต้องขออนุมัติแยก | T0 (คำตอบผู้ใช้ 2026-12-23) ข้อ 4 |
| C-24 | ชื่อระบบและบริษัท | ชื่อระบบ **Rungsiyo POS**; ผู้ถือลิขสิทธิ์ส่วนที่เขียนเพิ่ม **บริษัท รังสิโย จำกัด** | คำตอบผู้ใช้ 2026-12-23 |
| C-25 | ผลของ T3 ต่อข้อมูลเดิม | migration `20261224010000_remove_t3_features` รวม `loyaltyDiscount` ของบิลเก่าเข้า `discountAmount` แล้วลบคอลัมน์/ตารางของแต้มสะสม ออเดอร์ API key และ integrations; การย้ายข้อมูล SQLite ใน S1.3 ต้องรวมส่วนลดแต้มแบบเดียวกัน และไม่ย้ายตารางที่ถูกลบ (ไฟล์ SQLite เดิมยังเก็บไว้ตาม C-17) | บันทึกจากการทำ T3 |
| C-26 | S1.3 ตารางโครงสร้าง | เพิ่มตารางใหม่ 12 ตารางตาม `docs/S1_3_TABLE_PROPOSAL.md` โดยไม่แก้คอลัมน์ตารางเดิมและไม่เปลี่ยนการทำงานของแอป | คำตอบผู้ใช้ 2026-12-24 |

> **หมายเหตุ:** C-05 ยุติความขัดแย้งที่ G13 §9.2 รายงานไว้ (Block-sale vs "ขายต่อได้เมื่อ Internet ล่ม") — ตีความว่า "ขายต่อได้เมื่อ Internet ล่ม" ใช้เมื่อ Warehouse API ยังเข้าถึงได้ใน LAN (C-06) ส่วนกรณี Warehouse เข้าถึงไม่ได้ = Block

---

## 2. Decision Proposals (10 หัวข้อที่ต้องสรุป)

### D-01 VAT Calculation
| | |
|---|---|
| สถานะ | **PROPOSED** (โครงสร้าง) / **PENDING DECISION** (กฎภาษีและการปัด) |
| หลักฐานปัจจุบัน | `backend/src/lib/pricing.js` เป็นโมเดล "ราคารวมภาษี" ถอดภาษีต่อบรรทัดด้วย `round2`; `Product.taxRate` ต่อสินค้า; `ShopSettings.gstEnabled/defaultTaxRate`; ไม่มีโหมด exclusive; FE `lib/quote.ts` เขียนซ้ำ ไม่มี unit test ของ `computeSale`/`quote` (G13 §7, B12b §9) |
| **ข้อเสนอ (โครงสร้าง ไม่ใช่กฎภาษี)** | (1) เก็บ `vat_mode` ∈ {INCLUSIVE, EXCLUSIVE} **ต่อสินค้า** พร้อมค่าเริ่มต้นระดับร้าน; (2) เก็บ `vat_rate` ต่อสินค้า (ค่าเริ่มต้น 7%) และต่อบรรทัดในบิลเป็น snapshot; (3) คำนวณด้วย Decimal ที่เดียวบน backend; (4) แสดงผลลัพธ์แยก `taxable_amount`, `vat_amount`, `line_total` ต่อบรรทัด; (5) พารามิเตอร์ที่ต้องตั้งค่าได้ ไม่ฮาร์ดโค้ด: `rounding_scope` และ `rounding_method` (ดูด้านล่าง) |
| ตัวอย่างเชิงคณิตศาสตร์ (ไม่ใช่คำแนะนำภาษี) | Inclusive: ราคา 107.00 → ฐาน 100.00 + VAT 7.00 = 107.00 · Exclusive: ราคา 100.00 → VAT 7.00 → รวม 107.00 |
| **PENDING — Accounting ต้องตอบ** | (a) ปัดเศษ **ต่อบรรทัด** หรือ **ต่อบิล** (ผลต่างได้เป็นสตางค์) (b) วิธีปัด (half-up / half-even / ตัดทิ้ง) และทศนิยมที่เก็บ (2? 4?) (c) บิลเดียวมีสินค้า inclusive และ exclusive ปนกันได้หรือไม่ (d) มีสินค้า VAT 0% / ยกเว้นภาษี / ไม่มี VAT หรือไม่ (e) รูปแบบเอกสาร: ใบเสร็จอย่างย่อ / ใบกำกับภาษีเต็มรูป / ต้องมีเลขผู้เสียภาษี/สาขา (f) ข้อกำหนดการพิมพ์ตัวเลขบนใบเสร็จ |
| ข้อมูลที่ต้องขอ | ตัวอย่างบิลจริง 5–10 ใบ (รวมส่วนลด/ปนอัตราภาษี) พร้อมยอดที่บัญชีถือว่าถูกต้อง เพื่อใช้เป็น golden test |
| ผู้รับผิดชอบ | Accounting (กฎ); POS Dev (โครงสร้าง) |

### D-02 Discount Rules
| | |
|---|---|
| สถานะ | **PROPOSED** / **PENDING DECISION** |
| หลักฐาน | ส่วนลดสินค้า (standing) + ส่วนลดบิล % หรือจำนวนเงิน หักจาก subtotal "รวมภาษี" แล้ว prorate ต่อบรรทัด; เพดานต่อ user `maxDiscountPercent`, permission `discount` ([READ] `pricing.js`, `middleware/auth.js`; [RUN] api "permissions…" ผ่าน) |
| ข้อเสนอ | (1) ประเภท: line discount (% / จำนวน), order discount (% / จำนวน); (2) บันทึกส่วนลดเป็นรายการแยก (`sale_discount`) พร้อมเหตุผล+ผู้อนุมัติ; (3) **กระจายส่วนลดบิลลงบรรทัดด้วยวิธีที่ผลรวมตรงเป๊ะ** (ไม่มีเศษหาย — ปัจจุบันปัดทีละบรรทัดและไม่เห็นการกระจายเศษ [READ, NOT VERIFIED]); (4) ส่วนลดเกินเพดานของ role ต้องมีผู้อนุมัติที่มีสิทธิ์; (5) ห้ามส่วนลดทำให้ยอดติดลบ |
| **PENDING — Accounting** | ส่วนลด "ก่อน VAT" (ลดฐานภาษี) หรือ "หลัง VAT" (ลดยอดรวม) — ตั้งเป็นพารามิเตอร์ `discount_basis`; ต้องกำหนดว่าสินค้า inclusive/exclusive ใช้กฎเดียวกันหรือไม่ |
| **PENDING — Business Owner** | เพดานส่วนลดต่อ role, ต้องอนุมัติเมื่อเกินเท่าไร, ส่วนลดตามปริมาณ/ลูกค้าส่ง |
| ผู้รับผิดชอบ | Accounting + Business Owner |

### D-03 Price Override Permission
| | |
|---|---|
| สถานะ | **PROPOSED** (กลไก) / **PENDING DECISION** (ตัวเลข) |
| หลักฐาน | **ไม่พบ** การปรับราคาต่อบรรทัดใน code (`checkoutSchema` ไม่รับราคา; ราคามาจาก `Product.sellingPrice`) (G13 §4) |
| ข้อเสนอ | permission ใหม่ `price.override` (ปรับราคาต่อบรรทัด) แยกจาก `discount`; Server เป็นผู้ตรวจ: ผู้ขอมีสิทธิ์, ราคาใหม่อยู่ในช่วงที่ role อนุญาต (% ต่ำ/สูงกว่าราคาตั้ง), **ต้องระบุเหตุผล (reason code + ข้อความ)**, บันทึก `price_adjustment` + `audit_log` ทุกครั้ง; เกินเพดาน → ต้องผู้อนุมัติ (supervisor) ยืนยันด้วยรหัสผ่านเดิม (ใช้กลไก step-up `requirePasswordConfirm` ที่มีอยู่แล้ว) |
| **PENDING — Business Owner** | role ใดปรับได้, ช่วงที่ปรับได้, ต่ำกว่าต้นทุนได้หรือไม่ (ต้นทุนมาจากไหน — ดู U-05), ปรับขึ้นได้หรือไม่ |
| ข้อสังเกต | ราคาที่ปรับมีผลต่อ VAT/ส่วนลด — ต้องผ่านเครื่องคำนวณเดียวกัน (D-01) |
| ผู้รับผิดชอบ | Business Owner |

### D-04 Internal Barcode Ownership
| | |
|---|---|
| สถานะ | **PROPOSED** / **PENDING DECISION (Warehouse Team)** |
| หลักฐาน | ปัจจุบัน `ProductModal.tsx:172` เรียก `generateEan13` ฝั่ง client ตรวจชนกับรายการที่โหลดมาเท่านั้น; unique อยู่ที่ DB (`Product.barcode @unique`); POS พิมพ์ label ได้ (`lib/labels.js`) ([READ]) |
| ข้อเสนอ | เนื่องจาก **Warehouse เป็นเจ้าของ Barcode (C-02)** → **Warehouse เป็นผู้ออก internal barcode** ผ่าน API (`WAC §Barcode Allocation`); POS ทำหน้าที่ขอ/แสดง/พิมพ์ label เท่านั้น; barcode ภายในควรมี prefix/รูปแบบที่แยกจากของผู้ผลิตได้ (กำหนดโดย Warehouse); ปิดการสร้างบาร์โค้ดฝั่ง client เมื่อสินค้าเป็น cache |
| **PENDING — Warehouse Team** | Warehouse จะรับบทออกเลขหรือไม่, รูปแบบ (EAN-13 prefix 20–29 สำหรับใช้ภายใน ฯลฯ — ให้ทีมตัดสิน), หนึ่งสินค้ามีได้หลาย barcode หรือไม่, การพิมพ์ label ทำที่ไหน |
| ถ้า Warehouse ไม่รับ | ทางเลือกสำรอง: POS ได้ช่วงเลขสำรอง (range) จาก Warehouse และออกเองจาก sequence ในฐานข้อมูล (ไม่ใช่ฝั่ง client) — ต้องให้ Warehouse ยืนยันไม่ชนกัน |
| ผู้รับผิดชอบ | Warehouse Team |

### D-05 PO Ownership และ Receiving Flow
| | |
|---|---|
| สถานะ | **PROPOSED** / **PENDING DECISION (Warehouse Team + Business Owner)** |
| หลักฐาน | `routes/purchasing.js` `/orders/:id/receive` เพิ่ม `Product.stock` และต้นทุนใน POS ตรง ([READ]; [RUN] test "PO receive updates stock + cost" ผ่าน) — ขัดกับ C-02/C-04; Decision C-03 ให้ POS เก็บ "PO/Supplier documents ที่จำเป็น" และ C-02 ให้ Warehouse เป็นเจ้าของ Goods Receiving |
| ข้อเสนอ | **ตัวเลือก 1 (แนะนำ ถ้า Warehouse ไม่มี PO):** POS เก็บ Supplier + PO เป็นเอกสาร (สร้าง/พิมพ์ PDF/ติดตามสถานะ); **Goods Receiving ทำที่ Warehouse เท่านั้น**; POS ปุ่ม "รับของ" เปลี่ยนเป็น "ดูผลการรับของ" โดยดึงสถานะ/จำนวนที่รับจาก Warehouse (อ้างเลข PO); **POS ไม่เพิ่ม `Product.stock` ใดๆ** · **ตัวเลือก 2:** PO อยู่ที่ Warehouse ทั้งหมด POS ซ่อนเมนู — เลือกเมื่อ Warehouse มีโมดูลจัดซื้อแล้ว |
| **PENDING — Warehouse Team** | Warehouse มี concept PO/ใบสั่งซื้อหรือไม่; รับ PO number จาก POS ได้ไหม; endpoint ส่งสถานะรับของกลับ; ต้นทุน (cost) ใครเป็นเจ้าของ |
| **PENDING — Business Owner** | ใครเป็นผู้สร้าง PO (ร้าน หรือ คลัง) |
| ผลต่อ reorder | `GET /api/purchasing/reorder` ใช้ `Product.stock` + raw SQL ([READ]) — ต้องใช้ข้อมูลจาก Warehouse หรือย้ายไป Warehouse |
| ผู้รับผิดชอบ | Warehouse Team, Business Owner |

### D-06 Payment Rules
| | |
|---|---|
| สถานะ | **PROPOSED** / **PENDING DECISION** |
| หลักฐาน | ปัจจุบัน `paymentMethod` ∈ CASH/UPI/CARD วิธีเดียวต่อบิล บน Invoice; ไม่มี Transfer, ไม่มี Payment table; `settlement.js` pooled tender/change/due [RUN 4/4]; ลูกหนี้ (`dueAmount`) มีอยู่ |
| ข้อเสนอ | (1) ตาราง `payment_method` (CASH, BANK_TRANSFER) + `payment` 1:N ต่อ sale (UI ใช้ 1 วิธีก่อน; โครงรองรับหลายวิธี); (2) CASH: บันทึก tendered/change, เปิดลิ้นชักเฉพาะ CASH; (3) BANK_TRANSFER: ต้องมีเลขอ้างอิง/เวลาโอน (ฟิลด์บังคับตามตั้งค่า), ยอดโอนต้อง = ยอดที่ต้องชำระ (ไม่มีทอน), ผู้รับเงินยืนยันด้วยตนเอง (ไม่มีการเชื่อมธนาคาร); (4) ไม่ยืนยันขายจนกว่ายอดชำระครบ (`sum(payment) ≥ payable`); (5) ชำระซ้ำถูกกันด้วย `payment_uuid` unique; (6) การคืนเงินเป็นรายการ `kind = REFUND` ไม่แก้ของเดิม |
| **PENDING — Business Owner/Accounting** | ต้องรองรับ **ค้างชำระ/เครดิต (ลูกค้าค้าส่ง)** หรือไม่ (ปัจจุบันระบบมี `Customer.totalDue`); ต้องแนบสลิป/ตรวจกับ statement ไหม; ชำระมัดจำ/แบ่งชำระ; ต้องแยกบัญชีธนาคารปลายทาง? |
| ตัดออกจากขอบเขตรอบแรก (PROPOSED) | UPI, Stripe/Square, FX, loyalty (ไม่อยู่ใน requirement; รอ approval ตาม C-12) |
| ผู้รับผิดชอบ | Business Owner, Accounting |

### D-07 Stock Reservation
| | |
|---|---|
| สถานะ | **PROPOSED** / **PENDING DECISION (Warehouse Team)** |
| หลักฐาน | Warehouse เป็นเจ้าของ Reservation (C-02); POS เดิมมี reservation ภายใน DB เฉพาะ Orders (`lib/orders.js`) ใช้เป็นแนวคิดเท่านั้น |
| ข้อเสนอ | (1) **จองเมื่อกด "ชำระเงิน" (เริ่ม checkout)** ไม่ใช่ตอนเพิ่มลงตะกร้า (ลดการล็อกสต็อกค้าง); (2) การจองเป็น all-or-nothing ต่อบิล; (3) อายุการจอง (TTL) กำหนดโดย Warehouse พร้อมคืน `expires_at`; เสนอค่าเริ่มต้น 15 นาที (ปรับได้) และให้ POS ขอต่ออายุได้ (โอนเงินอาจใช้เวลา); (4) ตะกร้าเปลี่ยนหลังจอง → release แล้วจองใหม่ (หรือ amend ถ้า Warehouse รองรับ); (5) หมดอายุ → ยืนยันไม่ได้ ต้องจองใหม่; (6) ทุกคำสั่งมี idempotency key; (7) ตรวจ availability แบบไม่ผูกพันตอนเพิ่มสินค้าเพื่อ UX ได้ (จาก cache หรือ API) แต่ **ไม่ใช้ยืนยันขาย** (C-05) |
| **PENDING — Warehouse Team** | Warehouse รองรับ reservation จริงหรือไม่ (ดู U-01), TTL, กฎการจองข้ามหลายคลัง/ล็อต, ต้องจองต่อคลัง/สาขาใด |
| ผู้รับผิดชอบ | Warehouse Team |

### D-08 Sales Cancellation / Refund
| | |
|---|---|
| สถานะ | **PROPOSED** / **PENDING DECISION** |
| หลักฐาน | ปัจจุบันมี "คืนสินค้า" (`routes/returns.js`, ต้องยืนยันรหัสผ่าน) **ไม่มี void/ยกเลิกบิล** (PC §5); คืนสินค้าเพิ่ม `Product.stock` ตรง |
| ข้อเสนอ | แยก 3 กรณี: **(ก) ยกเลิกก่อนยืนยัน** (cart/PENDING) → release การจอง, สถานะ `CANCELLED`, ไม่มีเงินเข้า หรือถ้ารับเงินไปแล้วต้องคืนเงินและบันทึก; **(ข) ยกเลิกทั้งบิลหลัง CONFIRMED** (void) → ต้องสิทธิ์พิเศษ + เหตุผล + (อาจ) ภายในวัน/กะเดียวกัน → Warehouse reverse ทั้งบิล, บันทึก REFUND, บิลเดิมไม่ถูกลบ (สถานะ `CANCELLED` + อ้างเอกสารยกเลิก); **(ค) คืนบางรายการ** (return) → Warehouse รับสินค้าคืนตามรายการ, REFUND ตามจริง, อ้างบรรทัดเดิม ห้ามเกินจำนวนที่ขาย (ปัจจุบันมี logic นี้แล้ว: ผลรวม `ReturnItem`) |
| **PENDING — Accounting** | การยกเลิกบิลที่ออกเลขใบกำกับแล้ว ต้องออกใบลดหนี้/เอกสารอะไร, ห้ามนำเลขบิลเดิมกลับมาใช้ |
| **PENDING — Business Owner** | ระยะเวลาที่ยกเลิก/คืนได้, ผู้มีสิทธิ์, สภาพสินค้าที่คืนเข้าสต็อกได้ (Warehouse ต้องรู้: ปกติ/ชำรุด) |
| **PENDING — Warehouse Team** | endpoint reverse/return และสถานะสินค้าคืน |
| ผู้รับผิดชอบ | Accounting, Business Owner, Warehouse Team |

### D-09 Warehouse API Failure
| | |
|---|---|
| สถานะ | **CONFIRMED (นโยบาย) + PROPOSED (รายละเอียดการจัดการ)** |
| ข้อตกลง | C-05/C-06: ไม่ยืนยันขายถ้าติดต่อ Warehouse ไม่ได้; ห้ามใช้ cache ยืนยันขาย; ห้ามคิวขายทีหลัง |
| ข้อเสนอรายละเอียด | (1) POS ตรวจสุขภาพ Warehouse เป็นระยะ (health ping) และแสดงแถบสถานะบนหน้า POS; (2) **ค้นหา/เพิ่มลงตะกร้าจาก cache ได้ต่อเมื่อ Warehouse ล่ม** (เป็นการเตรียมตะกร้า ไม่ใช่การขาย) แต่ปุ่มยืนยัน/ชำระถูกปิดพร้อมข้อความ "ไม่สามารถติดต่อ Warehouse ได้"; (3) timeout/retry ตาม WAC; (4) ผลลัพธ์ที่ "ไม่ทราบ" (response หาย) ไม่ถือว่าล้มเหลว — ต้องสอบถามสถานะด้วย idempotency/external ref ก่อนสรุป (WAC §Failure Scenarios); (5) กรณีรับเงินแล้วแต่ confirm ไม่สำเร็จ → ไม่ออกใบเสร็จสุดท้าย, เข้าสถานะรอกู้คืน (TA §Recovery); (6) การพิมพ์/อื่น ๆ ที่ไม่เกี่ยวกับ Warehouse ไม่ถูกบล็อก |
| **PENDING — Business Owner** | ข้อความ/ขั้นตอนที่ผู้ใช้เห็น, ใครมีสิทธิ์แก้สถานะที่ค้าง, มี "มือ" สำรอง (ใบเสร็จกระดาษชั่วคราว) หรือไม่ — **ไม่ใช่ offline queue** |
| ผู้รับผิดชอบ | POS Dev + Business Owner |

### D-10 Product Cache Refresh
| | |
|---|---|
| สถานะ | **PROPOSED** / **PENDING DECISION (Warehouse Team)** |
| ข้อเสนอ | (1) Full sync ครั้งแรก; (2) Incremental sync ทุก N วินาที (เสนอ 60 วินาที) ด้วย `updated_since`/cursor ที่ Warehouse ให้; (3) Reconcile เต็มรอบดึก (กันข้อมูลหลุด/ลบ); (4) ถ้า Warehouse รองรับ push (webhook) ให้ใช้เป็นตัวช่วย ไม่แทน polling; (5) เก็บ `last_synced_at`, `sync_status` ต่อแถว + สถานะรวม; (6) cache เก่ากว่าเกณฑ์ → เตือนบนหน้า POS (เสนอ >10 นาที) **แต่ไม่ใช่เหตุให้ block การขาย** เพราะสต็อก/ราคาที่ชี้ขาดตรวจที่ Warehouse ตอนจอง; (7) สินค้าที่ถูกลบ/ปิดที่ Warehouse → ติดธง `DELETED_UPSTREAM` ห้ามขาย; (8) ตัวป้องกันราคาเก่า: คำขอจองส่ง `catalog_version` ของสินค้าที่ POS เห็น ถ้าไม่ตรง Warehouse ตอบ `PRODUCT_CHANGED` ให้ POS refresh ก่อน |
| **PENDING — Warehouse Team** | รูปแบบ cursor/ETag, รองรับ deleted tombstone หรือไม่, rate limit, จำนวนสินค้าทั้งหมด (ขนาด full sync) — **UNKNOWN** |
| ผู้รับผิดชอบ | Warehouse Team |

---

## 3. PENDING DECISIONS เพิ่มเติม (พบระหว่างออกแบบ)

| ID | เรื่อง | คำถาม | ผู้รับผิดชอบ | ผลหากไม่ตอบ |
|---|---|---|---|---|
| P-01 | **ใครเป็นเจ้าของราคาขาย** | ราคาขาย/ราคาส่งอยู่ที่ Warehouse (master) หรือ POS? | Warehouse Team + Business Owner | กำหนดฟิลด์ใน cache/สัญญา API ไม่ได้ |
| P-02 | **ราคาปลีก/ราคาส่ง (price tier)** | ธุรกิจมีทั้งค้าปลีกและค้าส่ง (จากงานต้น) — ต้องมีราคาหลายระดับ/ตามจำนวน/ตามกลุ่มลูกค้าหรือไม่; ปัจจุบันไม่มีใน code | Business Owner | ออกแบบ `price_list` ไม่ได้ (เว้นจุดขยายไว้เท่านั้น) |
| P-03 | **หน่วยนับหลายระดับ** | ชิ้น/แพ็ค/ลัง (unit conversion) ต้องมีหรือไม่; ปัจจุบันมีแค่ `Product.unit` สตริงเดียว | Warehouse Team + Business Owner | สัญญา quantity/UOM ไม่ชัด |
| P-04 | **เลขที่บิล** | รูปแบบ, ต้องไม่มีช่องว่าง (gap-free)?, รีเซ็ตรายปี?, แยกตามเครื่อง/สาขา? ปัจจุบัน `INV-YYYY-nnnnn` จาก `count()+1` | Accounting | เลขเป้าหมายและจุดออกเลข (ตอน CONFIRMED) ยังเปลี่ยนได้ |
| P-05 | **ลูกค้าและเอกสารภาษี** | ต้องเก็บเลขผู้เสียภาษี/ชื่อนิติบุคคล/สาขาของลูกค้า? ใบกำกับภาษีเต็มรูปออกเมื่อไร | Accounting | |
| P-06 | **ลูกหนี้/เครดิต** | คงฟีเจอร์ลูกหนี้ (`totalDue`) หรือไม่ | Business Owner | |
| P-07 | **Role ที่ต้องมี** | นอกเหนือจาก admin/cashier: supervisor, คลัง, บัญชี? สิทธิ์ละเอียด (ดูต้นทุน, void, price override, รายงาน) | Business Owner | |
| P-08 | **ระยะเวลาเก็บ Audit/Log** | retention, ใครอ่านได้ | Business Owner / IT | |
| P-09 | **นโยบาย Admin Override** | ผู้ดูแลแก้สถานะบิลที่ค้าง (UNKNOWN outcome) ได้หรือไม่ ภายใต้เงื่อนไขอะไร | Business Owner + Accounting | |
| P-10 | **เกณฑ์ Cache เก่า / ค่า TTL / timeout** | ตัวเลขใน WAC เป็นค่าตั้งต้นที่เสนอ | Warehouse Team + POS Dev | ใช้ค่าตั้งต้นที่เสนอ |
| P-11 | **ขอบเขต REMOVE เพิ่มเติม** | ตัดสินครบแล้ว 2026-12-23 → C-20, C-21 | Business Owner | ปิดแล้ว |
| P-12 | **Docker Desktop licensing** | บริษัทใช้ Docker Desktop บน Windows ได้ตามเงื่อนไขหรือไม่ (หรือใช้ Docker Engine ใน WSL2) | IT/Infra | เลือกวิธีรัน Docker ไม่ได้ |

---

## 4. UNKNOWN Dependencies

| ID | สิ่งที่ไม่ทราบ | ทำไมสำคัญ | ผู้ตอบ | วิธีได้ข้อมูล |
|---|---|---|---|---|
| U-01 | **Warehouse มี API อยู่จริงหรือไม่ / ขั้นตอนพัฒนา** (ยังพัฒนาอยู่ — Phase 1.1 §0.1) และรองรับ reservation/confirm/idempotency ได้ไหม | Contract ใน WAC เป็น **Proposed Contract** ทั้งหมด | Warehouse Team | ส่ง WAC ให้ทีมรีวิว |
| U-02 | ที่ตั้ง/เครือข่ายของ Warehouse API (เครื่องเดียวกับ POS? ใน LAN? Cloud?) | ผูกกับ C-06 (ถ้าอยู่นอก LAN การล่มของ Internet = Warehouse ไม่พร้อม = Block) | IT/Infra + Warehouse Team | |
| U-03 | วิธีพิสูจน์ตัวตนที่ Warehouse รองรับ (API key / OAuth / mTLS) | WAC §Authentication | Warehouse Team | |
| U-04 | ขนาดข้อมูล: จำนวนสินค้า, จำนวนบิลต่อวัน, ช่วงเวลาเร่งด่วน | ออกแบบ sync/timeout/index | Business Owner | |
| U-05 | ต้นทุน (cost) ใครเป็นเจ้าของ และ POS ต้องใช้คำนวณกำไรหรือไม่ | `InvoiceItem.costPrice` snapshot, รายงานกำไร, price override ต่ำกว่าทุน | Warehouse Team + Business Owner | |
| U-06 | รุ่น Thermal Printer / Scanner / Cash Drawer ที่ใช้จริง และ Chrome เวอร์ชัน | Thai encoding, Agent, PNA — TA §Hardware | IT/Infra | |
| U-07 | ความสามารถ Thai code page ของ printer; ผลการ raster | **ห้ามสรุปจนกว่าทดสอบจริง** (C-15) | IT/Infra | hardware lab |
| U-08 | Chrome Private Network Access พฤติกรรมเมื่อหน้าเว็บจาก LAN IP เรียก `127.0.0.1` | ผลต่อสถาปัตยกรรม Local Print Agent | POS Dev | prototype |
| U-09 | ผลทดสอบ backend เต็มชุดบน Linux/PostgreSQL | B12b: 7 test BLOCKED; baseline บน Linux ยังไม่มี | POS Dev | ต้องรันบน Linux (ต้องขออนุญาตติดตั้ง/ใช้ environment) |
| U-10 | ความสัมพันธ์ `develop` (`ee51191`) กับ `fac750c` | B12b §1 พบว่า develop ไม่ใช่ fac750c | POS Dev | |
| U-11 | SQLite เดิมใน volume `nodedr-pos_data` มีอะไร | C-17: ต้องเก็บไว้ — ยังไม่ได้สำรอง/ตรวจ (ห้ามแตะ volume จนกว่าอนุญาต) | IT/Infra | |

---

## 5. สรุปสำหรับผู้ตัดสินใจ — "ใครต้องตอบอะไร"

| ผู้รับผิดชอบ | หัวข้อที่ต้องตอบ | เร่งด่วน (บล็อกการออกแบบ/เขียน code) |
|---|---|---|
| **Accounting** | D-01 (ปัด/ลำดับ/โหมด/ประเภทเอกสาร), D-02 (ส่วนลดก่อน/หลัง VAT), D-08 (ยกเลิก/ใบลดหนี้), P-04 (เลขบิล), P-05 | **สูง** — บล็อก Pricing/VAT และเลขบิล |
| **Warehouse Team** | U-01..U-03, D-04, D-05, D-07, D-10, P-01, P-03, U-05 + รีวิว WAC | **สูง** — บล็อก Integration |
| **Business Owner** | D-03, D-06, D-08, D-09, P-02, P-06, P-07, P-11 | กลาง |
| **IT/Infra** | U-02, U-06, U-11, P-12, runbook เครื่อง server | กลาง |
| **POS Dev** | U-08 (prototype), U-09, U-10 | ก่อนเริ่ม implementation |
