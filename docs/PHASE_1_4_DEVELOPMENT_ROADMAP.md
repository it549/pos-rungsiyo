# Phase 1.4 — Development Roadmap (เรียงตามความพึ่งพา)

> สถานะ: **แผนเท่านั้น** — ยังไม่เริ่มพัฒนาใด ๆ; ต้องรอคำสั่งเริ่ม Phase ถัดไปจากผู้ใช้
> อ้างอิง: DR (Decision Register), WC (Warehouse Contract — Proposed), DBD, TA
> ขนาดงานเป็น **ระดับสัมพัทธ์ (S/M/L/XL)** ไม่ใช่ประมาณเวลา — ไม่มีหลักฐานความเร็วทีม (UNKNOWN); ไม่ให้กำหนดวันที่

## 0. หลักการ
1. **Gate ก่อนโค้ด:** แต่ละ Stage มี Entry Criteria (ข้อตัดสินใจที่ต้องปิด) — ถ้ายังไม่ปิด ห้ามเริ่มส่วนที่พึ่งพา
2. **Warehouse เป็นเส้นทางวิกฤต:** พัฒนาด้วย **Mock Warehouse** ตามสเปกที่ Warehouse Team รีวิวแล้วเท่านั้น (WC §8) แล้วสลับเป็นของจริงเมื่อพร้อม
3. **Hardware ทดสอบเร็ว:** ทดสอบฮาร์ดแวร์จริง (Spike) ขนานกับ Foundation เพราะผลกระทบถึงสถาปัตยกรรม (Print Agent / ไทย)
4. **ไม่ลบฟีเจอร์เกินที่อนุมัติ:** Cleanup ทำเฉพาะ Verifactu, Hub Sync, Indian GST (C-16); อย่างอื่น = PENDING (P-11)
5. **ความถูกต้องก่อนความเร็ว:** เงิน/สต็อก/idempotency มี test ก่อน UI

## 1. Gating Decisions (ต้องปิดก่อนแต่ละ Stage)

| Gate | ต้องการการตัดสินใจ | ผู้ตอบ | ปิดก่อน Stage |
|---|---|---|---|
| G-A | ยืนยัน Foundation: Postgres + Decimal + แนวทาง migration ใหม่ (greenfield, ไม่ import SQLite) | POS Dev + Business Owner | S1 |
| G-B | VAT: กฎปัดเศษ/ลำดับส่วนลด-VAT/scale (D-01, D-02) | Accounting | S4 (S1 ได้ด้วย scale ชั่วคราว) |
| G-C | Warehouse contract ตกลงร่วม (reserve/confirm/release/reverse/sync/idempotency/auth) | Warehouse Team | S2 (Mock ได้ก่อน; ของจริงก่อน UAT) |
| G-D | ความเป็นเจ้าของราคา/หน่วย/ราคาหลายระดับ (P-01..P-03) | Business Owner + Warehouse | S3/S4 |
| G-E | Payment: รายละเอียดโอนเงิน/อ้างอิง/ตรวจสลิป (D-06) | Business Owner + Accounting | S5 |
| G-F | เลขบิล/ใบกำกับภาษีเต็มรูป/ใบลดหนี้ (P-04, P-05, D-08) | Accounting | S5 |
| G-G | รุ่น เครื่องพิมพ์/สแกนเนอร์ + ผลทดสอบ Spike (§7 TA) | IT/Infra + POS Dev | S6 |
| G-H | PO/Goods Receiving ความเป็นเจ้าของ (D-05) | Business Owner + Warehouse | S7 |
| G-I | Roles/สิทธิ์ + audit retention (P-07, P-08) | Business Owner | S1 (seed) / S9 |
| G-J | ที่ตั้ง Warehouse (LAN/Cloud) + SLA (U-02) | Warehouse Team + IT | S2 (ผลกระทบ policy) |
| G-K | Docker Desktop license / ตัวเลือกรัน container บน Windows (P-12); ลบ updater/cloudflared (P-11) | IT + Business Owner | S10 |

## 2. ลำดับ Stage และความพึ่งพา

```
S0 Spikes (ขนาน) ─┬─ Hardware Spike (scanner/printer/Thai/drawer/Chrome↔Agent)
                  ├─ Contract Review กับ Warehouse
                  └─ Accounting Workshop (VAT/rounding/เลขบิล)
S1 Database Foundation ─► S2 Warehouse Integration ─► S3 Product/Barcode ─► S4 Pricing/VAT ─► S5 Checkout/Payment ─► S6 Receipt/Printing
                                                                                      │                        │
                                                                S7 Supplier/PO ◄──────┘ (หลัง S2,S3)           ▼
                                                                S8 Serial/Warranty (หลัง S5)             S9 Audit/Reporting ─► S10 Deployment/Hardening ─► UAT/Pilot
```

### S0 — Spikes & การเตรียม (ขนาน; ไม่ใช่ feature) — **Must**
| งาน | ผลลัพธ์ |
|---|---|
| Hardware Spike ตาม TA §7 (T-S*, T-P*, T-A*) บนอุปกรณ์จริง | ตัดสิน: เส้นทางพิมพ์ (spooler RAW/libusb/driver), ไทยแบบ code page vs raster, Agent ↔ Chrome, ผลกระทบ keyboard layout |
| Contract Review กับ Warehouse (WC §7 checklist) | contract v0.1 ที่ตกลง + Mock spec |
| Accounting Workshop | ตอบ D-01/D-02/P-04/P-05/P-xx, ตัวอย่างบิลจริง 10–20 ชุด (golden data) |
| รวบรวม UNKNOWN: ปริมาณสินค้า/ยอดขาย, รุ่นอุปกรณ์, UPS, ที่ตั้ง Warehouse | อัปเดต DR |
| ทำให้ test harness ใช้ได้บน Windows (ปัญหา 1.2b) — ถ้าเริ่มพัฒนา | CI ที่เชื่อถือได้ |
Exit: ผล Spike เอกสาร + contract draft + กฎบัญชีสำหรับ S4

### S1 — Database Foundation — **Must** (ขนาด L)
Entry: G-A, (G-I seed)
- PostgreSQL ใน Docker Compose (service เพิ่ม — ต้องอนุมัติ/ไม่อยู่ใน Phase 1.4), Prisma เปลี่ยน provider/adapter, baseline migration ใหม่ (DBD §3), `Float → Decimal` ทุกโมเดล, ปรับ `round2`/`pricing.js` ให้ใช้ Decimal library (เช่น decimal.js — เลือกตอน implement)
- roles/permissions, payment_methods, document_sequences, terminals, audit_logs, idempotency_records, warehouse_integration_logs, warehouse_outbox, sync tables (โครงสร้าง; ยังไม่มี logic)
- ปรับ test harness สำหรับ Postgres (Testcontainers/compose) + แก้ portability
- **Out:** ไม่ import SQLite (C-18)
Exit: migrate ผ่าน, ชุดทดสอบเดิมที่ยังเกี่ยวข้องผ่านบน Postgres, constraint tests (DBD §4)
ความเสี่ยง: Float→Decimal กระทบ ~204 จุด `round2` / 12 ไฟล์ — ต้อง regression ด้วย golden data

### S2 — Warehouse Integration — **Must** (ขนาด XL; เส้นทางวิกฤต)
Entry: G-C (contract), G-J; Mock ได้ก่อนของจริง
- Warehouse Adapter (auth, timeout/retry/backoff, idempotency key, circuit breaker, health), integration log
- **Mock Warehouse** เลียนแบบ: atomic reserve, expiry, idempotent replay, delayed/lost response, 5xx, 409 ทุกชนิด
- Reservation service + state machine ของ `sales.stock_state`, Outbox worker, Recovery worker, Reconcile job (daily), หน้า Health/Status
- Concurrency tests (S5 ใน WC), chaos tests (kill ระหว่างขั้น), tests สถานการณ์ WC §6 ทั้งหมด
Exit: ทุก scenario WC §6 มี test อัตโนมัติผ่านกับ Mock; contract-conformance test พร้อมรันกับ Warehouse จริง
ความเสี่ยง: Warehouse ไม่รองรับ reservation/idempotency ถาวร → ต้องออกแบบใหม่ (**CRITICAL — ตัดสินให้เร็วสุด**)

### S3 — Product / Barcode (Product Cache) — **Must** (ขนาด M)
Entry: S1, S2 (adapter), G-D (บางส่วน)
- Sync worker (full + incremental + nightly reconcile, tombstones, cursor), `products` cache + `product_barcodes`, `sync_status`, stale indicator (D-10)
- Barcode lookup path: cache → Warehouse fallback (WC 3.2); ปิด/ปรับ UI สร้าง-แก้ไขสินค้าเดิมและการแก้สต็อก (ProductModal/`routes/products.js`/stock adjust) — ต้องเลิกเขียน stock ใน POS
- บาร์โค้ดภายใน: ตามผลตัดสิน D-04 (ถ้า Warehouse ออก → ปิด `generateEan13` ฝั่ง client)
- ค้นหาสินค้าไทย (pg_trgm), ทดสอบ collation
Exit: sync ครบกับ Mock ที่มีข้อมูลตัวอย่างจำนวนมาก (ขนาดจริง UNKNOWN), lookup < เป้าหมาย (วัดจริง), ไม่มีเส้นทางเขียน `cached_stock_qty` นอก sync

### S4 — Pricing / VAT — **Must** (ขนาด L)
Entry: G-B, G-D, S1
- Pricing engine ใหม่ (Decimal) รองรับ **Inclusive และ Exclusive 7%**, ส่วนลดระดับบรรทัด/บิล, ลำดับก่อน/หลัง VAT ตามที่บัญชีกำหนด, กฎปัดเศษ, golden tests จากบิลจริง
- ลบการซ้ำซ้อน frontend/backend: backend เป็นผู้ชี้ขาด, frontend preview + test เทียบ
- Price override (สิทธิ์ + step-up + เพดาน + audit) (D-03), `price_adjustments`, `sale_discounts`
- ถอด GST อินเดีย (CGST/SGST/IGST) **เฉพาะที่ได้รับอนุมัติแล้ว** (C-16) หลังตรวจ dependency (ใช้ใน `pricing.js` ร่วมหรือไม่ — ยังไม่ยืนยัน)
Exit: ผลลัพธ์ตรงกับ golden data ที่บัญชีลงนาม; property tests (Σ line = total)

### S5 — Checkout / Payment — **Must** (ขนาด XL)
Entry: S2, S3, S4, G-E, G-F
- Checkout flow ตาม TA §3 (T1–T4), `sale_uuid` idempotency, สถานะ PENDING/CONFIRMED/FAILED/CANCELLED
- Payments: CASH (รับ/ทอน), BANK_TRANSFER (อ้างอิง), append-only + REFUND (D-06)
- Cancel/void/return (D-08) พร้อมอนุมัติและ audit; หน้า Reconciliation; invoice number จาก `document_sequences`
- เปลี่ยน `routes/returns.js`, ส่วน stock ใน checkout ให้ผ่าน Warehouse (ไม่เขียน `Product.stock`)
Exit: ทุกกรณีใน TA §3.2/§4 ผ่านกับ Mock; ไม่มีเส้นทางคิดเงินซ้ำ; ไม่มี UI "ขายสำเร็จ" เมื่อยังไม่ CONFIRMED

### S6 — Receipt / Printing — **Must** (ขนาด L)
Entry: S5, G-G (ผล Spike)
- Local Print Agent (Windows service) + pairing/auth, สถานะเครื่องพิมพ์, คิวพิมพ์/retry, reprint (COPY), ลิ้นชักเงิน
- Receipt template สั้น (ไทย) ตามวิธีที่ Spike เลือก (code page หรือ raster); ปรับ `escposReceipt` / ปิดการเขียน USB ฝั่ง server ใน target; ฟอนต์ไทยสำหรับ PDF (ถ้ายังใช้)
- ตัด Verifactu QR จาก receipt/pdf **เมื่อ cleanup** (ต้องไม่ลบ shared utilities ที่ไม่ใช่ Verifactu — ยังไม่ยืนยันความเป็นเจ้าของ `qr.js`)
Exit: ทดสอบบนเครื่องพิมพ์จริงทุก client ผ่านชุด T-P / T-A; สถานะ "รองรับไทย" ประกาศได้เฉพาะหลังผ่าน

### S7 — Supplier / Purchase Order — **Should** (ขนาด M)
Entry: G-H, S2, S3
- คง Supplier/PO; ตัดการเพิ่ม `Product.stock` ตอน receive; ผูกผลรับของจาก Warehouse (`goods_receipt_refs`, `received_qty`); เปลี่ยนสถานะ PO ตามผล
- หากเลือกให้ PO อยู่ที่ Warehouse ทั้งหมด → ลดเหลือหน้าดูอย่างเดียว/ถอดออกเมื่ออนุมัติ
Exit: รับของไม่เพิ่ม stock ใน POS; ยอดรับตรงกับ Warehouse

### S8 — Serial / Warranty — **Should** (ขนาด M)
Entry: S5 (+ ตัดสิน serial ownership กับ Warehouse)
- เก็บ serial ตอนขายผ่านบิล CONFIRMED เท่านั้น, ค้นหา serial, warranty period, claim (SerialEvent CLAIM) คงของเดิม; ส่ง serial ให้ Warehouse ถ้าต้องการ (WC 3.5)
- Test: serial ซ้ำ/คืน/ยกเลิกบิล

### S9 — Audit / Reporting — **Should** (ขนาด M)
Entry: S5
- audit_logs ทุก action ที่กำหนด (override, discount, void/refund, reconcile, role change, login fail), หน้า viewer + export, append-only enforcement, retention job (P-08)
- รายงาน: ยอดขายรายวัน/กะ/ช่องทางชำระ/พนักงาน, ใบเสร็จย้อนหลัง/ค้นหา, รายงาน reconcile, ส่วนลด/override ที่ผิดปกติ; **รายการและรูปแบบรายงาน = PENDING Business Owner/Accounting**
- รายงานสต็อกอยู่ที่ Warehouse (ไม่ใช่ POS) — ยืนยันกับผู้ใช้

### S10 — Deployment / Hardening — **Must** (ขนาด M)
Entry: G-K
- Compose สำหรับ target (frontend, backend, postgres, ตัวเลือก caddy); ลบ updater/cloudflared/USB mount **เมื่ออนุมัติ**; secrets, health checks, restart policy, logging มีโครงสร้าง + request id
- Backup อัตโนมัติ + restore drill; คู่มือ Windows (power plan, firewall, auto start, UPS); ชื่อ DNS ภายใน; แผนย้ายสู่ Company Server
- UAT + Pilot (1 เครื่อง → 2–5 เครื่อง), Runbook เหตุการณ์ (Warehouse ล่ม, UNKNOWN ค้าง, เครื่องพิมพ์เสีย)

### Cleanup (อนุมัติแล้ว 3 รายการ — C-16) — **Must (ก่อน S4/S6 ที่ได้รับผลกระทบ)** (ขนาด M)
- Verifactu: routes/lib/tests/UI/schema/`shop` fields, imports ใน receipt/pdf (ตรวจ `lib/verifactu/qr.js` ว่ามี non-Verifactu usage หรือไม่ก่อน)
- Hub Sync: ตรวจ dependency ก่อนลบ (ผลต่อ External API/MCP/Franchisor?)
- Indian GST: CGST/SGST/IGST/HSN ใน schema/pricing/UI/region helper
- ขั้นตอน: ทำรายการ dependency → แยก commit ต่อ module → รัน tests ก่อน/หลัง → **ห้ามลบ shared utilities**; รายการอื่นที่ไม่อยู่ในสามรายการ ต้องขออนุมัติใหม่ (P-11)

## 3. MoSCoW สรุป

| ระดับ | รายการ |
|---|---|
| **Must Have** (ขายจริงไม่ได้ถ้าไม่มี) | S0 spikes · S1 Postgres+Decimal+โครงสร้าง · S2 Warehouse adapter/reservation/recovery · S3 Product Cache+barcode+sync · S4 VAT incl/excl + ส่วนลด + override ที่ควบคุมสิทธิ์ · S5 Checkout+Payment(CASH/BANK_TRANSFER)+cancel/refund พื้นฐาน · S6 Local Print Agent + ใบเสร็จไทยสั้น + ลิ้นชัก · Audit ขั้นต่ำสำหรับ override/discount/void/refund · Backup/restore · Cleanup 3 รายการ · UAT |
| **Should Have** | S7 Supplier/PO ผูก Warehouse receiving · S8 Serial/Warranty (คงของเดิมให้ทำงานบนสถาปัตยกรรมใหม่) · S9 รายงาน/Audit viewer/retention · หน้า Reconciliation ที่สมบูรณ์ · structured logging + health dashboard · แยก roles ละเอียด · ใบกำกับภาษีเต็มรูป (ถ้าธุรกิจต้องการ — P-05) |
| **Could Have** | ราคาหลายระดับ (ขายส่ง/ปลีก — P-02) · หลายหน่วยนับ (P-03) · เครดิต/ค้างชำระ (P-06) · ชำระหลายวิธี/แยกจ่าย (UI) · Webhook push จาก Warehouse · ยืนยันสลิปโอนอัตโนมัติ · Customer-facing display · โหมดออฟไลน์เต็มรูป (**ไม่อยู่ในขอบเขตตาม Policy A**) · HTTPS ภายใน LAN เต็มรูป · พอร์ทัลลูกค้า/ออนไลน์ออเดอร์ (ตัดสินคงหรือไม่ — P-11) |
| **Won't (ตอนนี้)** | Offline sale queue (C-06) · การเข้า DB ของ Warehouse ตรง (C-02) · การย้ายข้อมูล SQLite (C-18) |

> หมายเหตุ: "ราคาขายส่ง" เป็นบริบทธุรกิจ (ปลีก/ส่ง) — หากเป็นข้อกำหนดจริงให้ยกเป็น **Must** ของ S4 (P-02 รอ Business Owner)

## 4. Critical Path & ความเสี่ยงที่ต้องจัดการก่อนเขียนโค้ด

| # | ความเสี่ยง | ระดับ | การจัดการก่อน/ระหว่าง |
|---|---|---|---|
| R1 | Warehouse ไม่มี/ไม่ยอมทำ reservation + persistent idempotency | CRITICAL | Contract Review (S0) ก่อนเขียน S2; มีแผนสำรอง (ให้ POS ถือ reservation เอง — **ห้ามทำก่อนตกลง**) |
| R2 | กฎ VAT/ปัดเศษ/เลขบิลไม่ชัด → ทำซ้ำ/ผิดกฎหมาย | CRITICAL | Accounting Workshop (S0), Golden data, ห้ามกำหนดเอง |
| R3 | ไทยบนเครื่องพิมพ์ ESC/POS + Chrome↔Agent ทำไม่ได้ตามคาด | HIGH | Hardware Spike ก่อน S6; ตัวเลือกสำรอง window.print()/raster |
| R4 | Float→Decimal ทำให้เงินคลาดเคลื่อนทั้งระบบ | HIGH | Golden/property tests, ทำใน S1/S4 ก่อน feature ใหม่ |
| R5 | Laptop เป็น SPOF (sleep/อัปเดต/ไฟดับ/ดิสก์) | HIGH | IT มาตรการ §6.2 TA, backup/restore drill |
| R6 | Warehouse อยู่นอก LAN → Internet ล่ม = ขายไม่ได้ | HIGH | ยืนยันที่ตั้ง (U-02) ก่อนสรุป SLA/ลูกค้าคาดหวัง |
| R7 | เงินรับแล้วแต่ confirm ไม่สำเร็จ (ผลเสียต่อลูกค้า) | HIGH | State machine + outbox + Reconcile UI + นโยบายคืนเงิน (P-xx) |
| R8 | Cleanup ลบโค้ดร่วมโดยพลาด (เช่น `qr.js`, region/pricing) | MEDIUM | แยก commit, tests, ตรวจ imports |
| R9 | Test harness ไม่เสถียรบน Windows | MEDIUM | แก้ใน S1 |
| R10 | Lint เสีย (TS7 ↔ typescript-eslint) / CI ไม่รัน lint | LOW | ตัดสินวิธีแก้ภายหลัง |
| R11 | Updater + docker.sock + token ค่าเริ่มต้น | MEDIUM (security) | ปิดก่อนใช้งานจริง (P-11) |
| R12 | Docker Desktop licensing | MEDIUM | P-12 |
| R13 | `Order`/reservation ภายในของเดิมชนกับ Warehouse reservation | MEDIUM | ตัดสิน P-11 ก่อนแตะ `lib/orders.js` |
| R14 | ข้อมูลสินค้า/ปริมาณใหญ่กว่าที่คาด → sync ช้า | MEDIUM | U-04, ทดสอบ load |

## 5. Definition of Ready / Done (ร่าง)
- **Ready:** gate ของ Stage ปิดแล้วและบันทึกใน DR; มี acceptance tests ระบุ
- **Done:** tests (unit/integration/concurrency/chaos ตามที่เกี่ยวข้อง) ผ่านใน CI; ไม่มีเส้นทางที่ละเมิดกฎเหล็ก (ไม่ขายสำเร็จก่อน CONFIRMED / ไม่เขียน stock ใน POS / ไม่มี float เงิน); เอกสาร DR/WC อัปเดต; audit ที่เกี่ยวข้องครบ
- **ห้ามประกาศ** "รองรับไทยบนเครื่องพิมพ์" / "ใช้ออฟไลน์ได้" / "เข้ากับ Warehouse" จนกว่าผ่านการทดสอบจริงที่เกี่ยวข้อง

## 6. ลำดับที่แนะนำสั้น ๆ
1. S0 ขนานกัน (Hardware Spike + Contract Review + Accounting Workshop) — **เริ่มก่อนเขียนฟีเจอร์**
2. S1 → S2 (กับ Mock) → S3 → S4 → S5 → S6
3. Cleanup 3 รายการแทรกก่อน S4 และ S6 ตามบริเวณที่แตะ
4. S7/S8/S9 หลัง S5; S10 ตลอดทาง และ UAT/Pilot ท้ายสุด
