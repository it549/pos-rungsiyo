# Phase 1.3 — Architecture Gap Assessment

วันที่: 2026-12-22 · Analysis only — ไม่มีการแก้ source, schema, compose, ไม่รัน migration, ไม่ติดตั้ง package, ไม่ commit
Commit ที่วิเคราะห์: `fac750c` (branch `feature/phase-1-baseline`)

**หลักฐาน 3 ระดับที่ใช้ในเอกสารนี้**
- **[RUN]** ยืนยันด้วยการรันจริงใน Phase 1.2b (เช่น test ที่ผ่าน, build ผ่าน)
- **[READ]** อ่านจาก Source Code โดยตรง แต่ไม่ได้รันพิสูจน์
- **[UNKNOWN] / [NOT VERIFIED]** ไม่มีหลักฐานจาก code หรือยังไม่ได้ทดสอบ — ห้ามถือเป็นข้อเท็จจริง

---

## 1. Executive Summary

**ข้อสรุป:** NodeDR POS เป็นฐานที่ใช้ต่อได้ — ตรรกะ checkout, auth/permission, กะ, scanner, ใบเสร็จ และ test ชุดใหญ่ผ่านจริงใน Phase 1.2b (97/104 test หลังจำลองสภาพแวดล้อม Linux; 7 ที่เหลือสรุปไม่ได้เพราะ Windows) จึง **ไม่แนะนำให้เขียนใหม่** และ **ไม่ต้องเปลี่ยน stack** (Node/Express/Prisma/Next.js/PostgreSQL/Docker Compose ตรงเป้าหมายทั้งหมด ยกเว้น DB ที่ต้องเปลี่ยนจาก SQLite)

**แต่ระบบเดิมถูกออกแบบเป็น "POS ที่เป็นเจ้าของสต็อกเอง" ในร้านเดี่ยว** ขณะที่บริษัทต้องการ "POS ที่เป็นลูกข่ายของ Warehouse" — นี่คือช่องว่างเชิงสถาปัตยกรรมที่ใหญ่ที่สุด และกระทบ checkout, product, PO, return, report พร้อมกัน

**ประเด็นสำคัญ 8 ข้อ**

| # | ประเด็น | ระดับ |
|---|---|---|
| 1 | **ข้อกำหนดขัดกันเอง:** Decision §0.2 ระบุ "Warehouse ไม่พร้อม → Block การขาย" แต่ Requirement §3.7 ต้องการ "Internet ล่มแล้วขายต่อได้ + Sync ภายหลัง" — ต้องให้ผู้มีอำนาจตัดสินใจ (ดู §9) ผมไม่ตัดสินแทน | CRITICAL (เป็น decision ไม่ใช่ code) |
| 2 | การเงินใช้ `Float` + `round2` (57 ช่อง, ~204 จุดคำนวณ) และ **ไม่มี VAT แบบ exclusive** — pricing เป็นโมเดล "ราคารวมภาษี" ล้วน; logic ซ้ำสองที่ (`backend/src/lib/pricing.js` ↔ `frontend/lib/quote.ts`) และ **ไม่มี unit test ของทั้งสอง** | CRITICAL |
| 3 | สต็อกคือคอลัมน์เดียว `Product.stock` ที่ checkout/PO/คืนสินค้า/API เขียนตรง — ไม่มี ledger, ไม่มีการจอง, ไม่มี outbox; ต้องเปลี่ยนเป็น "cache + reserve/commit ผ่าน Warehouse API" | CRITICAL |
| 4 | **PO ปัจจุบันเพิ่ม `Product.stock` ใน POS โดยตรง** ([READ] `routes/purchasing.js` `/orders/:id/receive`; [RUN] test "PO receive updates stock + cost" ผ่าน) → ขัด Architecture ใหม่ ต้องเปลี่ยน | HIGH |
| 5 | ไม่มี: ปรับราคาระหว่างขาย, Bank Transfer, Audit Log, void/hold บิล, client idempotency key — ต้องเพิ่ม | HIGH |
| 6 | USB printer ปัจจุบันเขียนจาก **server** (`escposUsb.js`) ใช้ไม่ได้กับสถาปัตยกรรม "printer ต่อกับ Client"; ESC/POS ตัดอักษรไทยทิ้งเป็น `?` ([READ] `toPrinterText`) | HIGH |
| 7 | Offline: **ไม่มี offline-capable client** — service worker (`frontend/public/sw.js`) มีเฉพาะหน้า customer portal และไม่แคช `/api/*` ([READ]) → "Local server ล่ม" = ขายไม่ได้โดยสถาปัตยกรรมปัจจุบัน | HIGH |
| 8 | Deployment: ต้องเพิ่ม PostgreSQL, ตัด `updater`(docker.sock)/cloudflared/USB mount, และวางแผนความทนทานของ **Laptop Windows 11 เป็น Server** (sleep, อัปเดต, backup) | MEDIUM–HIGH |

**สิ่งที่ควรรักษาไว้:** แกน checkout แบบ transaction, settlement (`settlement.js` + `settle.ts`), scanner wedge detector, auth/permission/step-up password, shifts, Supplier/PO/Serial/Warranty (ปรับวิธีทำงาน), ESC/POS builder เป็นฐาน, bulk import, test harness เดิม (ปรับ)

---

## 2. Current Architecture Overview

```
Browser (Chrome) ──► Next.js 16 :3000 (publish :1994) ──rewrite /api,/mcp──► Express 5 :4000 ──Prisma 7──► SQLite (volume nodedr-pos_data)
                                                                     │
                                                                     ├─ USB printer: เขียนตรงจาก backend (/dev/usb/lp*, libusb)
                                                                     ├─ updater (docker.sock) · caddy/cloudflared (optional profiles)
                                                                     └─ webhook/MCP/External API (storefront)
```
[READ] `docker-compose.yml`, `frontend/next.config.ts`, `backend/src/server.js`

| ชั้น | เทคโนโลยี | หลักฐาน |
|---|---|---|
| Frontend | Next.js 16.5.3 App Router, React 19, TS, Tailwind 4, TanStack Query; cart เป็น `useState` ใน `pos/page.tsx` | [RUN] build ผ่าน |
| Backend | Express 5, JavaScript CommonJS, zod 4; route → lib (business logic) | [READ] |
| ORM/DB | Prisma 7 + `better-sqlite3` adapter; 26 model; migration 21 ไฟล์ (SQLite) | [READ]; migration ใช้ได้บน SQLite ชั่วคราว [RUN] |
| Auth | JWT HS256 ใน cookie httpOnly 30 วัน, `tokenVersion`, bcrypt | [READ] `middleware/auth.js`; [RUN] sessions 3/3, api permissions ผ่าน |
| Tests | `node:test`; harness spawn server จริง + SQLite ชั่วคราว | [RUN] |

---

## 3. Current Feature Assessment (17 module)

| # | Module | สถานะปัจจุบัน | หลักฐาน | ประเมิน |
|---|---|---|---|---|
| 1 | Frontend architecture | โครงดี; `pos/page.tsx` 895 บรรทัด, state ~25 ตัวในไฟล์เดียว; i18n en/es เท่านั้น (ไม่มีไทย) | [READ] | MODIFY |
| 2 | Backend architecture | ชั้น route/lib ชัด; checkout ใช้ร่วมกัน POS/External/MCP ([READ] `checkout.js` header) → แก้จุดเดียวได้ผลทุกทาง แต่ก็กระทบทุกทาง | [READ] | KEEP/MODIFY |
| 3 | API structure | REST `/api/*` + `/api/external` (API key) + `/mcp`; ไม่มี OpenAPI; ไม่มี versioning | [READ] | KEEP (ตัด external/mcp ที่ไม่ใช้) |
| 4 | Auth/Authz | admin/cashier/franchisor + permission 7 ตัว (string คั่น comma) + เพดานส่วนลดต่อ user + step-up password | [READ]+[RUN] | KEEP แกน / MODIFY permission |
| 5 | DB schema/ORM | SQLite, Float, `String` แทน enum, ไม่มี Audit/Payment table | [READ] | MODIFY (ย้าย PG + Decimal) |
| 6 | Product mgmt | CRUD, รูป, bulk import CSV/XLSX, lookup ออนไลน์; เขียน `Product` โดยตรง | [RUN] product photo, bulk import, lookup 9/9 | MODIFY (กลายเป็น cache) |
| 7 | Barcode | `barcode` @unique บังคับ, `sku` optional; scan endpoint ค้น barcode แล้ว sku; **มีตัวสร้างบาร์โค้ดภายใน EAN-13 ฝั่ง client** (`ProductModal.tsx:172` `generateEan13`) ตรวจชนกับ list ที่โหลดมาเท่านั้น | [READ] | KEEP/MODIFY |
| 8 | Pricing/VAT | inclusive อย่างเดียว; GST อินเดีย (CGST/SGST); ส่วนลดบิลหักจากยอดรวมภาษีแล้ว prorate | [READ] `pricing.js` | MODIFY หนัก |
| 9 | Cart/Checkout | cart ใน memory (รีเฟรชแล้วหาย); checkout transaction ครบ (ส่วนลด, คืนสินค้า, ลูกหนี้, serial) | [READ]+[RUN] | KEEP แกน / MODIFY |
| 10 | Payment/Settlement | `paymentMethod` ∈ CASH/UPI/CARD วิธีเดียวต่อบิล; `settlement.js` pooled tender/change/due | [RUN] settlement 4/4, settle 8/8 | KEEP settlement / MODIFY payment |
| 11 | Receipt/ESC-POS | 3 renderer (HTML/PDF/ESC-POS); ESC/POS เขียน server-side, ASCII เท่านั้น | [READ] | MODIFY หนัก |
| 12 | Supplier/PO | CRUD + reorder (raw SQL) + PO PDF + receive | [RUN] "purchasing…" ผ่าน | KEEP/MODIFY (ปรับ receive) |
| 13 | Serial/IMEI/Warranty | บันทึกตอน **ขาย** เท่านั้น ไม่ลงทะเบียนล่วงหน้า; ปิดเป็นค่าเริ่มต้น | [RUN] "IMEI/serial…" ผ่าน | KEEP |
| 14 | Stock mgmt | คอลัมน์เดียว; `allowNegativeStock`; ไม่มี ledger/ผู้ปรับ/เหตุผล | [READ] `stock.js` | MODIFY/REPLACE |
| 15 | Docker/Deploy | 3 service + profiles; image อ้าง registry ต้นทาง; USB mount; `updater` ใช้ docker.sock | [READ] | MODIFY |
| 16 | Logging/Errors | `console.*` 41 จุด, ไม่มี request id/structured log/audit; error handler ตอบ 500 กลาง | [READ] `server.js:139-142` | MODIFY |
| 17 | Testing | 104 backend + 38 frontend test; harness ผูก SQLite และไม่พกพาบน Windows; ไม่มี test `pricing`/`quote`/ESC-POS (นอก verifactu) | [RUN] | MODIFY |

---

## 4. Architecture Gap Analysis

| Requirement | Current Implementation | Gap | Class | Recommendation |
|---|---|---|---|---|
| **3.1** ขายหน้าร้าน + ค้นด้วย Barcode ทันที | `useBarcodeScanner` + `GET /products/scan/:code` (DB ตรง) [READ]; scanDetector 27/27 [RUN] | ค้นจาก `Product` ใน DB ตัวเอง — ใช้ได้ถ้า `Product` เป็น cache ที่ sync แล้ว | KEEP | คงโค้ด; เปลี่ยนที่มาข้อมูลเป็น cache |
| 3.1 สินค้าไม่มี barcode ผู้ผลิต → barcode ภายใน | มี `generateEan13` ฝั่ง client; unique ที่ DB ([READ]) | ถ้า Warehouse เป็น Product Master การออกบาร์โค้ดต้องผ่าน Warehouse (ไม่งั้นชนข้ามระบบ); client-side ไม่กันการสร้างพร้อมกัน; ไม่มีเลขรันที่ server | MODIFY | ย้ายการออกบาร์โค้ดภายในไปให้ Warehouse เป็นผู้ออก (หรือกำหนด prefix ช่วงเลขต่อระบบ) — **ต้องตกลงกับทีม Warehouse**; POS พิมพ์ label ต่อ (มี ZPL/EPL, jsbarcode อยู่แล้ว) |
| 3.1 เพิ่ม/ปรับจำนวน/ลบในตะกร้า | `setQuantity`, ปรับทศนิยม 3 ตำแหน่ง [READ] | เช็คสต็อกฝั่ง client จาก `product.stock` ใน cache | KEEP | เปลี่ยนเป็น "คำเตือนจาก cache" ไม่ใช่ตัวตัดสิน |
| 3.1 **ปรับราคาขายระหว่างขายตามสิทธิ์** | **ไม่พบ**: `checkoutSchema` ไม่รับราคา; server คำนวณจาก `sellingPrice` เสมอ ([READ] `checkout.js:14-60`) | ไม่มีทั้ง UI, field, permission, audit | **ADD** | เพิ่ม line-level price override (server ตรวจสิทธิ์ใหม่ เช่น `price_override` + เพดาน/ราคาต่ำสุด/บังคับเหตุผล + Audit); ใช้รูปแบบ `maxDiscountPercent` เป็นต้นแบบ |
| 3.1 ส่วนลด | ส่วนลดสินค้า + ส่วนลดบิล (% / จำนวน) + เพดานต่อ user [RUN] permissions | จุดที่ระบุ "ก่อน/หลัง VAT" ยังไม่มี | MODIFY | ดู §7 |
| 3.1 ออกใบเสร็จ / ค้นประวัติการขาย | `GET /invoices?q=` (เลขบิล/ชื่อ/เบอร์), summary, CSV [READ] | ค้นด้วย `contains` (PG ต้อง `mode: insensitive`) ; ไม่มีการพิมพ์ซ้ำที่บันทึก | KEEP/MODIFY | เพิ่มการนับ/ล็อกการพิมพ์ซ้ำ (Audit) |
| **3.2** VAT inclusive | มี (โมเดลเดียวของระบบ) [READ] `pricing.js` | ผูก GST อินเดีย (CGST/SGST แสดงผล) | MODIFY | เก็บกลไก "ถอดภาษีจากยอดรวม" ใช้กับ VAT ไทย |
| 3.2 **VAT exclusive** | **ไม่พบ** | ต้องมีโหมดบวกภาษีบนราคา | **ADD** | เพิ่ม `vatMode` (ระดับสินค้า หรือร้าน — ต้องตัดสิน) |
| 3.2 VAT 7% | `Product.taxRate`, `ShopSettings.defaultTaxRate` ใช้เป็นเปอร์เซ็นต์ทั่วไป [READ] | ชื่อ/ข้อความเป็น GST; ไม่มีหมวดภาษี 0%/ยกเว้น | MODIFY | คง `taxRate` ต่อสินค้า (ใช้ได้กับ 7%/0%) เพิ่มหมวด "ยกเว้นภาษี" ถ้าธุรกิจต้องการ [UNKNOWN] |
| 3.2 Decimal | `Float`+`round2` ทั้งระบบ | ทั้ง schema, `pricing/checkout/settlement/reports`, types FE | MODIFY | §7 |
| 3.2 FE/BE ตรงกัน | สองไฟล์เขียนซ้ำ มี comment กำกับว่าต้องตรงกัน; **ไม่มี test เทียบ** | เสี่ยงยอดไม่ตรง | MODIFY | §7: แหล่งคำนวณเดียว + test เทียบ |
| 3.2 ส่วนลดก่อน/หลัง VAT | ส่วนลดบิลหักจากยอด "รวมภาษี" แล้ว prorate ต่อบรรทัด ([READ]) | ไม่มีตัวเลือก; กฎต้องมาจากฝ่ายบัญชี | MODIFY | **ต้องมี requirement จากบัญชี** — ไม่สมมติ |
| **3.3** POS DB เก็บ transaction/ผู้ใช้/สิทธิ์/ประวัติ | มีครบ ยกเว้น Payment/Audit | ไม่มี `Payment`, `AuditLog` | MODIFY/ADD | §5 |
| 3.3 Warehouse เป็นเจ้าของสินค้า/สต็อก | POS เป็นเจ้าของทั้งหมด | **ช่องว่างหลัก** | MODIFY/ADD | §6 |
| 3.3 ตรวจสต็อกก่อนขาย | ตรวจกับ `Product.stock` ใน transaction ของตัวเอง [READ] `loadSaleLines` | ต้องตรวจ/จองกับ Warehouse | MODIFY | reserve→commit §6 |
| 3.3 ส่งรายการขายไป Warehouse / ตัดสต็อก | ไม่มี (มีแค่ outbound webhook ไปร้านค้าออนไลน์) [READ] `webhooks.js` | ไม่มี outbox/ retry | **ADD** | Outbox pattern §6 |
| 3.3 Warehouse เชื่อมไม่ได้ | ไม่มี concept | ไม่มี | **ADD** | §9 (รอ decision) |
| 3.3 กันข้อมูลซ้ำตอน sync | idempotency เฉพาะบิลจาก API (`apiKeyId+externalRef`) และ `/external/.../stock` ใช้ **cache ใน memory** ([READ] `idempotencyCache`) — หายเมื่อ restart | ไม่ทนทาน; บิลจาก browser ไม่มี key | **ADD** | idempotency key ถาวรใน DB |
| 3.3 ความสอดคล้องข้ามสองระบบ | ไม่มี (ทุกอย่างอยู่ใน DB เดียว) | ต้องออกแบบ saga/outbox | **ADD** | §6 |
| **3.4** Supplier | CRUD ใน POS DB | Warehouse อาจเป็นเจ้าของ [UNKNOWN] | KEEP (ชั่วคราว) | คงไว้ตาม decision; ตัดสิน owner ภายหลัง |
| 3.4 PO | `receive` เพิ่ม `Product.stock` + อัปเดตต้นทุน | ขัดกับ Warehouse เป็นเจ้าของสต็อก | MODIFY | §6.4 |
| 3.4 Serial/IMEI | บันทึกตอนขาย, ผูก `InvoiceItem` [RUN] | ไม่ขัด (เป็นข้อมูลธุรกรรมขาย) | KEEP | คงใน POS; `trackSerial` มาจากข้อมูลสินค้า |
| 3.4 Warranty | `SerialUnit.warrantyEndsAt`, claim [READ] | — | KEEP | |
| 3.4 Product mgmt | CRUD เต็มใน POS | สร้าง/แก้สินค้าต้องไม่ทำใน POS ถ้า Warehouse เป็น master | MODIFY | ปิดเป็น read-only หรือส่งต่อ Warehouse |
| **3.5** Cash | CASH ✔ + ทอน [RUN] | — | KEEP | |
| 3.5 **Bank Transfer** | **ไม่พบ** (enum: CASH/UPI/CARD) | ไม่มีชนิดและไม่มีเลขอ้างอิงโอน | **ADD** | เพิ่ม `TRANSFER` + reference/ผู้โอน/เวลา |
| 3.5 บันทึกประเภท/ตรวจยอด | `paymentMethod`, `amountPaid`, `changeDue` บน Invoice | วิธีเดียวต่อบิล; ไม่มี Payment table | MODIFY | ตาราง `Payment` (แยกจาก Invoice) |
| 3.5 หลายรูปแบบอนาคต | ไม่รองรับ | settlement มี "pool" ของเงินสดเดียว | ADD (ออกแบบ schema ตอนนี้) | แยก Payment 1:N แต่ UI ใช้วิธีเดียวก่อน |
| **3.6** Thermal ESC/POS ผ่าน USB ที่ Client | ESC/POS builder ✔ แต่เขียนจาก server | ผิดทิศทาง | MODIFY | Local Print Agent §8 |
| 3.6 ภาษาไทย | ตัดเป็น `?`; PDF ใช้ Helvetica | ไม่มี | **ADD** | §8 (ต้องทดสอบเครื่องจริง) |
| 3.6 ใบเสร็จขนาดสั้น | มี 58/80mm (`usbPrinterWidth`) [READ]; **ไม่พบโหมด compact** | [NOT VERIFIED] | ADD | โหมดย่อ (ตัดบรรทัดร้านค้า/footer) |
| 3.6 Scanner USB wedge ต่อเนื่อง | ตรวจจับตามความเร็ว; เก็บ burst ต่อเนื่อง, กัน Enter ซ้ำ [RUN 27/27] | ไม่ได้ทดสอบกับเครื่องจริง | KEEP | ทดสอบกับรุ่นจริง |
| 3.6 Cash drawer ผ่าน printer | `ESC p 0 0x19 0xfa` ต่อท้ายใบเสร็จเมื่อ CASH; `POST /print/drawer` [READ] | ขึ้นกับ printer + สายและต้องผ่าน Agent; transfer ไม่ควรเปิด | KEEP/MODIFY | ส่ง bytes ผ่าน Agent; **ไม่ได้ทดสอบฮาร์ดแวร์** |
| **3.7** เปิดผ่าน Browser, Client ไม่ติดตั้ง backend/DB | ใช่ (Next proxy origin เดียว) | ต้องเปิดพอร์ต LAN/Firewall; Agent ต้องติดตั้งที่ Client (ขัดข้อกำหนด "ไม่ต้องติดตั้ง"? — Agent เป็นข้อยกเว้นเฉพาะ printer) | KEEP | บันทึกว่า Agent คือซอฟต์แวร์ฝั่ง Client เพียงตัวเดียว |
| 3.7 2–5 เครื่อง/ผู้ใช้ | SQLite WAL รองรับได้ระดับนี้ [READ pragmas] ; PG เกินพอ | — | KEEP | |
| 3.7 Docker Compose / Win11 laptop | compose มีอยู่ | ต้องปรับ (§9) | MODIFY | |
| 3.7 Internet ล่ม ขายต่อได้ | ไม่มี offline client; backend ไม่ต้องพึ่ง internet ยกเว้น lookup/FX/webhook/อัปเดต | ขึ้นกับที่ตั้งของ Warehouse [UNKNOWN] | **ADD / DECISION** | §9 |

---

## 5. Database Architecture Assessment

**ตอนนี้:** DB เดียว SQLite; `Product` เป็นเจ้าของสินค้า+สต็อก; FK `Product` ← `InvoiceItem`, `ReturnItem`, `SerialUnit`, `PurchaseOrderItem` ([READ] schema)

**ข้อเสนอ: คงตาราง `Product` เป็น Product Cache** (ไม่ตัด FK, ไม่แก้ `InvoiceItem` ทั้งชุด) — เป็นทางที่กระทบน้อยที่สุดและตรงกับ Decision §0.2

| เรื่อง | ประเมิน | ข้อเสนอ (ยังไม่ใช่ design สุดท้าย) |
|---|---|---|
| PostgreSQL | ใช้ Prisma ต่อได้; raw SQL 8 จุด (`reports.js` ×6, `sync.js`, `purchasing.js`) ต้องเขียนใหม่; `contains` ต้อง `mode:'insensitive'`; migration เดิม 21 ไฟล์ทิ้งแล้ว baseline ใหม่ได้ (ข้อมูลเดิมเป็นข้อมูลทดสอบ) | baseline ใหม่หลัง schema นิ่ง; **ห้ามแตะไฟล์ SQLite เดิม** |
| Decimal | 57 ฟิลด์ Float ใน 19 model แบ่ง 4 ชนิด (เงิน, %, ปริมาณ, อัตราแลกเปลี่ยน) | ใช้ NUMERIC คนละ scale ตามชนิด; ตัดสิน scale กับฝ่ายบัญชี |
| Product Cache fields | ไม่มีฟิลด์ที่ผูกกับ Warehouse | เพิ่ม key อ้าง Warehouse (ชนิดขึ้นกับ contract), `syncStatus`, `lastSyncedAt`, เวอร์ชัน/ETag ต้นทาง; `stock` เปลี่ยนความหมายเป็น "สำเนาล่าสุด (advisory)" |
| ตารางใหม่ที่เห็นว่าจำเป็น | — | `Payment` (1:N ต่อ Invoice), `AuditLog`, `StockReservation` (ต่อบิลที่อ้าง id ของ Warehouse), `OutboxEvent` (ส่ง commit/คืนไป Warehouse), `SyncRun`/cursor, ตัวนับเลขบิล (sequence) |
| `Invoice` | ขาด: client idempotency key (unique), terminal/counter id, cashier **FK** (ตอนนี้เป็น string `cashierName`), สถานะ (DRAFT/RESERVED/COMPLETED/VOID), ผู้/เหตุผล void | MODIFY |
| เลขบิล | `count()+1` ใน transaction ([READ] `checkout.js:87`); SQLite serialize writer ซ่อนปัญหา; บน PG หากพร้อมกันจะชน `invoiceNumber @unique` (ล้มแบบ error ไม่ใช่เลขซ้ำเงียบ) | sequence/ตัวนับ; ต้องการกฎเลขบิลของบริษัท [UNKNOWN] |
| ID ตัวเลข autoincrement | ใช้ต่อได้ | — |
| `String` แทน enum 23 จุด | ไม่ใช่ blocker | ค่อยพิจารณาเมื่อทำ Payment/Invoice status |
| ไทยใน DB | PG UTF-8 รองรับ; ยังไม่มีสคริปต์สร้าง DB/กำหนด collation; การค้นคำไทยแบบ substring ได้ แต่ไม่มีตัดคำ | กำหนด encoding/collation ตอนสร้าง DB; ทดสอบ |
| Warehouse DB | **ไม่มีหลักฐานว่าเชื่อมได้/ไม่ได้ และ Warehouse ยังไม่มีสเปก** | ห้ามเชื่อม DB ตรง (ตาม Decision §0.1) |
| Backup/Restore | ไม่มีใน repo (มีเฉพาะ desktop edition backup zip) | เพิ่ม `pg_dump` ตามรอบ + ทดสอบกู้คืน |

---

## 6. Warehouse Integration Assessment

### 6.1 ทางเลือกการเชื่อมต่อ

| ทางเลือก | อธิบาย | ข้อดี | ข้อเสีย | ประเมิน |
|---|---|---|---|---|
| **A. POS Backend เรียก Warehouse API โดยตรง** (adapter module เดียวใน backend) | `lib/warehouse/*` + Mock | เรียบง่าย ใช้ stack เดิม; อยู่ transaction ของ POS | ผูกความพร้อมของ POS กับ Warehouse; ต้องทำ outbox/retry เอง | **แนะนำเป็นทางเลือกแรก** |
| B. Integration Service แยก (container ที่ 3) | POS ↔ Integration ↔ Warehouse | ทดแทน/ท่อเปลี่ยนได้ง่าย; ซ่อนความต่างของ Warehouse | ชิ้นส่วนเพิ่ม, deploy/monitor เพิ่ม สำหรับ 2–5 เครื่อง | พิจารณาเมื่อมีหลายระบบปลายทาง |
| C. เชื่อมฐานข้อมูล Warehouse ตรง | อ่าน/เขียน DB | — | **ห้ามตาม Decision §0.1**; ผูก schema; ข้าม business rule ของ Warehouse | **ปฏิเสธ** (ไม่ได้ตรวจความเป็นไปได้เชิงเทคนิคเพราะไม่มีข้อมูล Warehouse DB — [UNKNOWN]) |

### 6.2 ความสามารถที่ POS ต้องการจาก Warehouse (ระดับ capability — **ไม่ใช่ API contract**)
1. ดึงสินค้า/บาร์โค้ด/ราคา/หน่วย/ภาษี (เต็มครั้งแรก + เฉพาะที่เปลี่ยนตั้งแต่ cursor)
2. ตรวจสต็อกคงเหลือ **ณ ขณะขาย**
3. **จอง** สต็อกสำหรับบิล (อ้าง idempotency key) → **ยืนยันตัด** หรือ **ปล่อยจอง**
4. รับคืนสินค้า/คืนสต็อก
5. (ถ้าเลือกให้ Warehouse ออกบาร์โค้ดภายใน) ลงทะเบียนสินค้าใหม่
6. (ถ้า PO อยู่ใน POS) แจ้งรับสินค้าเข้า
ทั้งหมดนี้ต้องออกแบบ contract ร่วมกับทีม Warehouse ผมไม่กำหนด endpoint/schema ใน Phase นี้

### 6.3 Sales Transaction Flow ที่เสนอ (ตาม Decision §0.2)
```
กด "ยืนยันการขาย"
 1) POS: สร้าง Invoice สถานะ PENDING + idempotency key (UUID ถาวรใน DB)
 2) POS→Warehouse: reserve(key, lines)        ← ล้มเหลว/ไม่พร้อม ⇒ Block (ไม่มีบิล) [ตาม §0.2]
 3) POS: บันทึก Payment + คำนวณ settlement   → Invoice = COMPLETED (transaction เดียวใน PG)
 4) POS: เขียน OutboxEvent(commit)           (อยู่ใน transaction เดียวกับข้อ 3)
 5) Worker: ส่ง commit → Warehouse (retry, idempotent, backoff); สำเร็จ ⇒ ปิด event
 6) ชำระไม่สำเร็จ/ยกเลิกก่อน COMPLETED ⇒ release(key)  (ถ้า release พลาด → Warehouse reservation หมดอายุเอง — ต้องตกลงใน contract)
```
- **ช่วงเสี่ยง:** ระหว่างข้อ 2 กับ 3 (จองแล้วแต่ POS ล้ม) และข้อ 4–5 (ขายแล้วแต่ commit ค้าง) → ต้องมีงาน reconcile + สถานะ `RESERVED_ORPHAN` ให้ผู้ดูแลเห็น
- **ที่มีอยู่แล้วใช้เป็นต้นแบบได้:** แนวคิด "reservation" ใน `lib/orders.js` ([READ]: availability = stock − reserved) และการกันซ้ำด้วย conditional update ใน hand-over ([RUN] "concurrent hand-over bills and takes stock exactly once" ผ่าน) — แต่เป็น reservation ภายใน DB เดียว ไม่ใช่ข้ามระบบ

### 6.4 ผลต่อ PO / Product / Return
| Feature | ปัญหา | ตัวเลือก (ต้องตัดสิน) |
|---|---|---|
| **PO receive** (`routes/purchasing.js` `/orders/:id/receive`) | เพิ่ม `Product.stock` ตรง | **(1)** คงเอกสาร Supplier/PO ใน POS แต่ `receive` เรียก "goods receipt" ไป Warehouse แล้วรอ sync stock กลับ — **แนะนำ** ถ้าผู้ใช้ยังทำ PO ที่หน้าร้าน; **(2)** ย้าย PO ไป Warehouse ทั้งหมด (POS ซ่อนเมนู) — ถ้า Warehouse มีโมดูลจัดซื้อ; **(3)** คงพฤติกรรมเดิม — ขัด Architecture ใหม่ |
| ต้นทุน (`purchasePrice`/`InvoiceItem.costPrice`) | PO receive อัปเดตต้นทุนใน POS | ต้นทุนควรมาจาก Warehouse (cache) — [UNKNOWN] ว่า Warehouse จัดการต้นทุนหรือไม่ |
| Product CRUD/Import/`PATCH external stock` | เขียน `Product.stock` ตรง | ปิด/read-only |
| Return (`routes/returns.js`, `collectReturns`) | increment stock ตรง | ส่ง "คืนสต็อก" ผ่าน outbox |
| Serial | สถานะ SOLD/RETURNED อยู่ใน POS | KEEP; ส่งข้อมูล serial ไป Warehouse เฉพาะถ้าต้องการ [UNKNOWN] |
| Reorder suggestion (`/purchasing/reorder`, `reorderPoint`) | คำนวณจาก `Product.stock` ใน POS | ใช้ข้อมูลจาก Warehouse หรือย้ายไป Warehouse |

### 6.5 การกันซ้ำและ Sync สินค้า
- Sale: unique constraint ที่ idempotency key; Outbox event id; `reserve/commit/release` ต้องรับ key (ข้อกำหนดของ contract)
- Product sync: incremental ตาม cursor + reconcile เต็มเป็นระยะ; ตัวชี้ `lastSyncedAt` ต่อแถวและรวม; ถ้า cache เก่าเกินเกณฑ์ → เตือนที่หน้า POS (ราคา/สต็อกอาจเก่า) — เกณฑ์ต้องตัดสิน
- **ราคาในบิล:** ต้องกำหนดว่าราคา ณ เวลาขายมาจาก cache หรือจาก Warehouse ตอน reserve (ต่างกันได้) — เสนอให้ reserve คืนราคา/ยืนยันราคาเพื่อกันราคาเก่า [ต้องตกลง contract]

---

## 7. Financial Logic Assessment

| รายการ | ผลตรวจ |
|---|---|
| ชนิดข้อมูล | `Float` ทั้งหมด; `round2` = `Math.round((n+EPSILON)*100)/100` ([READ] `pricing.js`) — ไม่ใช่ decimal จริง [READ] |
| จุดคำนวณ | `pricing.js` (12 ไฟล์ใช้ `round2`: `checkout, orders, pricing, reports, settlement, sync, routes/{customers,hub,invoices,purchasing,returns,shifts}`) + ฝั่ง client `quote.ts`, `settle.ts` |
| ลำดับการคำนวณ | ราคาสินค้า(หลังส่วนลดประจำสินค้า) × จำนวน = base รวมภาษี → ส่วนลดบิลหักจาก subtotal รวมภาษี → prorate ต่อบรรทัดด้วย `round2(discount × share)` → ถอด VAT จาก `discountedBase` ต่อบรรทัด → loyalty → total |
| **ข้อสังเกตที่ยังไม่ได้พิสูจน์ด้วย test** | prorate ต่อบรรทัดปัดทีละบรรทัด ไม่เห็นการจัดสรรเศษส่วนต่างที่เหลือ → ผลรวม `InvoiceItem.total` อาจต่างจาก `Invoice.totalAmount` เป็นหลักสตางค์ [READ, **NOT VERIFIED**]; ต้องเขียน characterization test ก่อนแก้ |
| FE ↔ BE | ซ้ำกัน 2 ที่ ต้องแก้พร้อมกัน; ฝั่ง client เป็น preview เท่านั้น เซิร์ฟเวอร์เป็นผู้ชี้ขาด ([READ] "all money computed server-side") — **ดีอยู่แล้ว**: ยอดจริงไม่ขึ้นกับ client |
| Test | `settlement.js` 4 + `settle.ts` 8 ผ่าน [RUN]; **ไม่พบ unit test ของ `computeSale`/`quote`** ทดสอบทางอ้อมผ่าน API test เท่านั้น |
| VAT exclusive | ไม่มี |
| ส่วนลดก่อน/หลัง VAT | ไม่มีตัวเลือก; ปัจจุบัน "หลังรวมภาษีแล้ว prorate" |

**ข้อเสนอแนวทาง (ยังไม่ลงมือ)**
1. **ทำ Spec ราคา/VAT ร่วมกับฝ่ายบัญชีก่อนเขียนโค้ด:** inclusive/exclusive ระดับสินค้าหรือร้าน, ส่วนลดลดฐานภาษีหรือไม่, ปัดเศษต่อบรรทัดหรือต่อบิล, วิธีปัด, VAT 0%/ยกเว้น, รูปแบบใบกำกับ/ใบเสร็จ — **ผมไม่ตัดสินกฎภาษีให้ ต้องยืนยันกับผู้เชี่ยวชาญ**
2. **เขียน characterization test ของ `computeSale`/`quote` กับพฤติกรรมปัจจุบันก่อน** (ใช้เป็น regression เมื่อเปลี่ยน Decimal)
3. **แหล่งคำนวณเดียว:** ตัวเลือก — (ก) ให้ backend เป็นผู้คำนวณและมี endpoint "quote" ที่หน้า POS เรียกทุกครั้งที่ตะกร้าเปลี่ยน (ผลตรงเสมอ, ใช้ได้ดีบน LAN, แต่ต้องมีเครือข่ายทุกครั้งที่แก้ตะกร้า); (ข) โมดูลคำนวณร่วมที่ทั้ง FE/BE import (ต้องเลือกรูปแบบแพ็กเกจ JS/TS ร่วม — repo ปัจจุบันไม่มี workspace ร่วม); (ค) คงสองฝั่ง + test เปรียบเทียบด้วยชุดข้อมูลเดียวกัน (ถูกที่สุดแต่เสี่ยงที่สุด) — **แนะนำ (ก) หรือ (ข)**
4. **Decimal:** ใช้ NUMERIC ใน PG + Prisma Decimal ฝั่ง backend; ห้ามแปลงเป็น `number` ระหว่างคำนวณ; JSON ส่งเป็น string; ฝั่ง FE ต้องใช้ไลบรารีทศนิยม หรือให้ server เป็นผู้คำนวณ (ทางเลือก (ก) จึงลดงาน FE) — ยังไม่ได้ติดตั้ง/เลือกไลบรารี

---

## 8. Receipt และ Hardware Assessment

### 8.1 Receipt
| รายการ | สถานะ |
|---|---|
| HTML receipt (`receipt.js`) | ใช้ได้, ฟอนต์ระบบรองรับไทยได้ [UNKNOWN: ไม่ได้ทดสอบ] ; พิมพ์ผ่าน `window.print()` ด้วย iframe ซ่อน (`frontend/lib/print.ts`) — **ทำงานบนเครื่อง Client อยู่แล้ว** แต่เปิดกล่องโต้ตอบ OS (ช้า; ไม่ใช่ ESC/POS) |
| PDF (`pdf.js`, `pdfInvoice.js`) | ฟอนต์ Helvetica → ไม่มีไทย; ต้องฝังฟอนต์ไทย (ถ้าใช้ PDF เป็นใบกำกับ) |
| ESC/POS (`escposReceipt.js`) | fixed-width 42/32 คอลัมน์; `toPrinterText` แปลงทุกอย่างนอก ASCII เป็น `?` → **ไทยไม่ได้**; `ESC t 0` (CP437); ตัดกระดาษ `GS V 0`; QR ของ Verifactu ผูกในไฟล์ (จะถูกถอด) |
| ใบเสร็จขนาดสั้น | ไม่พบโหมด compact [NOT VERIFIED] |
| พิมพ์ซ้ำ | ไม่มีบันทึก |

### 8.2 สถาปัตยกรรมการพิมพ์ที่ต้องเปลี่ยน
ตอนนี้: Browser → `POST /print/:id/usb` → **backend เขียน USB เอง** (`escposUsb.js`: `/dev/usb/lp*` หรือ libusb) — ใช้ได้เฉพาะเมื่อ printer เสียบกับเครื่อง server

เสนอ: **Backend สร้าง bytes (หรือ raster) → Browser → Local Print Agent (127.0.0.1 บน Client) → USB printer**
- แยก `buildReceiptEscPos()` ให้คืน bytes ผ่าน endpoint ใหม่ (ไม่เขียน USB ใน backend)
- Agent เป็นซอฟต์แวร์ฝั่ง Client **เพียงตัวเดียว** (ข้อยกเว้นของข้อกำหนด "ไม่ติดตั้งบน Client")
- การตั้งค่า printer/ความกว้างเป็น **ต่อ Client** (ตอนนี้เป็นค่าเดียวใน `ShopSettings`)
- **ความเสี่ยงที่ยังไม่ยืนยัน (ต้อง prototype กับ Chrome จริง):** Private Network Access/CORS preflight เมื่อหน้าเว็บมาจาก LAN IP แล้วเรียก loopback; mixed content ถ้าใช้ HTTPS; การจับคู่/ยืนยันตัว Agent (กันเว็บอื่นสั่งพิมพ์); การติดตั้ง/อัปเดต Agent บน 2–5 เครื่อง
- ทางเลือกอื่น (ยังไม่ประเมินลึก): WebUSB (ต้องแทน driver ของ Windows ด้วย WinUSB ต่อเครื่อง — [NOT VERIFIED]), พิมพ์ผ่าน driver Windows + `window.print()` (ง่ายสุด แต่ไม่ได้ ESC/POS และ drawer ไม่ทำงานในตัว)

### 8.3 ภาษาไทยบน Thermal
| วิธี | ข้อดี | ข้อเสีย/ความเสี่ยง | สถานะ |
|---|---|---|---|
| **Native Thai code page** (เลือก code page ด้วย `ESC t n` + ส่ง bytes TIS-620/CP874) | เร็ว, ไฟล์เล็ก | **ขึ้นกับรุ่น**: ต้องมีฟอนต์/code page ไทยใน firmware; การซ้อนสระ/วรรณยุกต์ขึ้นกับเครื่อง; เลขหน้า code page ต่างกันตามยี่ห้อ | **NOT TESTED** |
| **Raster** (เรนเดอร์ใบเสร็จเป็น bitmap แล้วส่ง `GS v 0`) | ไม่ขึ้นกับ code page, ใช้ฟอนต์ไทยของเราเอง, หน้าตาเหมือน HTML | ช้ากว่า/ใช้ข้อมูลมากกว่า; ต้องมีตัวเรนเดอร์ (ฝั่ง Agent หรือ backend); ความคมชัดขึ้นกับ dpi | **NOT TESTED** |
- **ห้ามสรุปว่า printer รองรับไทย** จนกว่าจะทดสอบ — ต้องมี: รุ่นเครื่องพิมพ์จริง, ชุดข้อความทดสอบ (สระลอย/วรรณยุกต์ซ้อน/ตัวเลขไทย), ผลถ่ายรูป

### 8.4 Barcode Scanner / Cash Drawer
- Scanner: **KEEP** — ตรรกะอยู่ใน `scanDetector.ts` (บริสุทธิ์, 27 test ผ่าน [RUN]); ความเสี่ยงอยู่ที่ฮาร์ดแวร์จริง (suffix, ความเร็ว) — ต้องทดสอบกับรุ่นที่ซื้อ
- Cash drawer: kick `ESC p 0 25 250` ต่อท้ายใบเสร็จเมื่อ `paymentMethod === 'CASH'` และเปิดตั้งค่า ([READ] `escposReceipt.js:236`); ต้องผ่านเครื่องพิมพ์ที่มีพอร์ต RJ11 และผ่าน Agent; **ไม่ได้ทดสอบฮาร์ดแวร์**; กรณีโอนเงินไม่ควรเปิด (มีเงื่อนไข CASH อยู่แล้ว)

---

## 9. Deployment และ Offline Assessment

### 9.1 Deployment (Laptop Windows 11, Ryzen AI 7 350, 24 GB, SSD)
- **ขนาดเครื่อง:** Node + Next + PostgreSQL สำหรับ 2–5 ผู้ใช้ เบาเกินกำลังเครื่องนี้มาก [ประเมิน ไม่ได้วัด]
- **Docker บน Windows 11:** ต้องใช้ Docker Desktop (WSL2) หรือ Docker Engine ใน WSL2; Docker Desktop เป็น **ซอฟต์แวร์ที่มีเงื่อนไขการอนุญาตเชิงพาณิชย์** — ต้องตรวจนโยบายบริษัท [NOT VERIFIED]
- **ปัญหาเฉพาะ "Laptop เป็น Server"** (ไม่ใช่ปัญหาของ code แต่ต้องวางแผน): sleep/hibernate/ปิดฝา, Windows Update รีบูต, แบตเตอรี่/ไฟดับ (ควรมี UPS), IP คงที่/ชื่อเครื่อง, Firewall ให้ LAN เข้า 1994, Docker Desktop ต้องเริ่มอัตโนมัติ, เป็น single point of failure, ดิสก์เสีย → ต้อง backup นอกเครื่อง
- **สิ่งที่ต้องเปลี่ยนใน compose** (รายการอย่างเดียว ไม่แก้): เพิ่ม `postgres` (volume, healthcheck, secrets), ปรับ `DATABASE_URL`, ตัด `/dev/bus/usb` + `device_cgroup_rules`, ตัด `updater` (docker.sock = สิทธิ์ root + token ตายตัว), ตัด/ปิด `cloudflared*`, เปลี่ยน image จาก `ghcr.io/raktim94/*` เป็น build/registry ของบริษัท, `COOKIE_SECURE`/`FRONTEND_ORIGIN` ให้ตรง URL ภายใน, `TRUST_PROXY_HOPS` ให้ตรง
- **ย้ายไป Company Server ภายหลัง:** ออกแบบให้ config ผ่าน env/secret, ข้อมูลอยู่ใน volume/PG ที่ dump-restore ได้, ไม่ผูก path ของ Windows → **ทำได้ถ้ายึดหลัก 12-factor**; ไม่มี blocker ที่พบใน code

### 9.2 Offline — แยกสองสถานการณ์ (ห้ามสรุปว่าขายได้ทันที)

| สถานการณ์ | พฤติกรรมปัจจุบัน | ผลต่อการขาย | สิ่งที่ต้องรู้/ตัดสิน |
|---|---|---|---|
| **A. Internet ภายนอกล่ม, Local Server+LAN ปกติ** | backend ไม่ต้องพึ่ง internet ในเส้นทางขาย (ที่ใช้เน็ต: product lookup ออนไลน์, FX, webhook ออก, อัปเดต, email) [READ]; แต่ **ที่ตั้งของ Warehouse ไม่ทราบ [UNKNOWN]** | ถ้า Warehouse อยู่ใน LAN/เครื่องเดียวกัน → ขายได้ตามปกติ (ไม่ใช่ปัญหา); ถ้า Warehouse อยู่บน cloud/ที่ไกล → reserve ไม่ได้ → **ชน Decision §0.2 (Block)** | ต้องตอบ: Warehouse อยู่ที่ไหน? |
| **B. Local Server/เครือข่ายภายในใช้ไม่ได้** | ไม่มี offline client (cart ใน memory; service worker แคชเฉพาะหน้า portal; `/api/*` ไม่แคช) [READ] | **ขายไม่ได้** | ทางเลือก: (1) ยอมรับ + มาตรการลดความเสี่ยง (UPS, เครื่องสำรอง/restore, ใบเสร็จมือชั่วคราว, นำเข้าภายหลัง); (2) Offline-first client (IndexedDB + คิว + เลขบิลชั่วคราว) — **งานใหญ่ มีความเสี่ยงบิลซ้ำ/สต็อกเกิน/เลขบิล** ไม่แนะนำรอบแรก |

**ตัวเลือกนโยบายเมื่อ Warehouse ไม่พร้อม (ต้องให้เจ้าของระบบ/ธุรกิจเลือก — ผมไม่เลือกแทน)**
| ตัวเลือก | อธิบาย | ความเสี่ยง |
|---|---|---|
| **P1 Block** (ตาม Decision §0.2 ปัจจุบัน) | ไม่ขายถ้าจองไม่ได้ | ร้านหยุดขายเมื่อ Warehouse/เน็ตล่ม — **ขัด Requirement 3.7** |
| **P2 Degraded sale** | ขายได้จาก cache + ติดธง "ยังไม่จอง" + เข้า outbox ส่งเมื่อกลับมา (Warehouse ยืนยันภายหลัง/ปฏิเสธ→ต้องจัดการบิลที่ขาย oversell) | oversell, ต้องมีขั้นตอน reconcile/ปรับยอด, ต้องจำกัดด้วยสิทธิ์/เพดานจำนวน/รายการ |
| P3 ผสม | อนุญาต P2 เฉพาะสินค้า/ปริมาณที่ cache แสดงว่ามีพอ และเฉพาะเมื่อ admin เปิดโหมด | ซับซ้อนกลาง |
> หมายเหตุ: Decision §0.2 และ Requirement §3.7 ขัดกัน — ต้องแก้ข้อใดข้อหนึ่งอย่างเป็นทางการก่อนออกแบบ Phase 1.4

---

## 10. Risk Assessment

| ระดับ | ความเสี่ยง | ด้าน | เหตุผล / หลักฐาน | การลด |
|---|---|---|---|---|
| **CRITICAL** | ยอดเงินผิดจาก Float / ปัดเศษ / FE≠BE | Financial | Float 57 ช่อง, round2 ซ้ำ; ไม่มี test `pricing`/`quote`; ไม่มี VAT exclusive | characterization test → Decimal → แหล่งคำนวณเดียว |
| **CRITICAL** | ข้อกำหนด Offline ขัดกับ Block-sale | Deployment/Process | §9.2 | ตัดสินนโยบายก่อนออกแบบ |
| **CRITICAL** | สต็อกไม่ตรงระหว่าง POS–Warehouse / ขายเกิน | Stock Sync | Warehouse spec ยังไม่มี; ไม่มี reserve/commit/outbox | reserve→commit + outbox + reconcile + Mock |
| **HIGH** | บิลซ้ำ / การกดซ้ำ / retry | Duplicate | บิลจาก browser ไม่มี idempotency key; idempotency ของ stock API อยู่ใน memory | key ถาวร + unique + outbox id |
| **HIGH** | ชำระเงินไม่สอดคล้อง | Payment | วิธีเดียวต่อบิล, ไม่มี Payment table, ไม่มี transfer, `paymentRef` unique เฉพาะ card | Payment table + reference + test |
| **HIGH** | เลขบิลชน/กฎเลขบิล | DB Integrity | `count()+1`; SQLite บังเอิญปลอดภัย | sequence; ทดสอบ concurrent บน PG |
| **HIGH** | การย้าย PG แล้วพฤติกรรมเปลี่ยน (search, raw SQL, concurrency, ชนิดผลรวม) | DB | §5 | test suite บน PG (ปรับ harness) |
| **HIGH** | ไม่มี Audit Log (ราคา/ส่วนลด/void/สิทธิ์) | Authn/Fraud | ไม่พบ model | ADD ก่อน go-live |
| **HIGH** | การพิมพ์: Agent/Chrome PNA ยังไม่ยืนยัน; ไทยยังไม่ทดสอบ | Receipt | §8 | prototype + ทดสอบเครื่องจริง ตั้งแต่ต้น |
| **HIGH** | Laptop server ล่ม/ข้อมูลหาย | Data Loss/Offline | single node, ไม่มี backup ใน repo | `pg_dump` ตามรอบ + restore test + UPS |
| **MEDIUM** | ลบ Verifactu/Hub/GST พันกับ code ใช้ร่วม | Maintainability | Verifactu hook ใน checkout/returns/external/print/receipt; `verifactu/qr.js` ถูก 4 ไฟล์ import | ลบเป็นขั้น, เทียบจำนวน test ก่อน/หลัง |
| **MEDIUM** | Authentication: session 30 วัน, register ครั้งแรกเปิด, `updater` token ตายตัว, rate-limit ตาม IP ผ่าน proxy hops | Auth | [READ] | ปรับอายุ/ปิด register/ตัด updater/ตั้ง hops |
| **MEDIUM** | Decimal ทำให้ API JSON เปลี่ยนชนิด (string) | Compat | Prisma Decimal | กำหนดรูปแบบ DTO ชัด |
| **MEDIUM** | Test harness ไม่พกพา Windows + ผูก SQLite | Testing | [RUN] §3 ของ 1.2b | ย้ายการรัน test ไป Linux/Docker; ปรับ harness ภายหลัง |
| **MEDIUM** | Lint ใช้ไม่ได้ (typescript 7 ↔ typescript-eslint) | Quality | [RUN] | ตัดสินใจเรื่อง TS/ESLint |
| **LOW** | i18n ไทย, UI ใหญ่ (`pos/page.tsx`) | Maintainability | — | refactor ระหว่างทาง |
| **LOW** | Docker Desktop licensing | Compliance | [NOT VERIFIED] | ตรวจนโยบาย |

---

## 11. Target Architecture Proposal

**หลักการ:** คง stack เดิม (Next.js + Express + Prisma) เปลี่ยน DB เป็น PostgreSQL, ทำให้ `Product` เป็น cache, เพิ่ม Warehouse adapter + outbox, แยกการพิมพ์ไปที่ Local Print Agent, คง Docker Compose

```
 Client PC ×2–5 (Chrome)                                   Server (Laptop Win11 → Company Server)
 ┌───────────────────────────┐   HTTP (LAN)   ┌───────────────────────────────────────────────────┐
 │ POS UI (Next.js)          │──────────────► │ frontend (Next.js :1994)                          │
 │  • scanner = keyboard     │                │   └─ proxy /api ─► backend (Express)              │
 │  • cart / quote           │                │        ├─ auth, permission, audit                  │
 │ Local Print Agent         │◄─ bytes/raster─│        ├─ pricing/VAT (Decimal) — แหล่งเดียว         │
 │  127.0.0.1 → USB printer  │   (ผ่าน browser)│        ├─ checkout (idempotent) + settlement + payment│
 │  (+ cash drawer pulse)    │                │        ├─ warehouse adapter (reserve/commit/release)│
 └───────────────────────────┘                │        ├─ product sync job → Product Cache          │
                                              │        └─ outbox worker → Warehouse API            │
                                              │  postgres (POS DB: sales, payments, users, audit)  │
                                              └───────────────▲───────────────────────────────────┘
                                                              │ REST (contract ร่วมกัน / Mock ระหว่างพัฒนา)
                                                    Warehouse system (DB แยก — POS ไม่เข้าถึงตรง)
```

| ส่วน | Architecture เดิม | ข้อเสนอ | เปลี่ยนอะไร |
|---|---|---|---|
| Frontend/Backend | Next + Express | **คงเดิม** | แยก `pos/page.tsx` เป็น module; เพิ่มหน้าทั่วไปที่ต้องใช้ |
| POS DB | SQLite | PostgreSQL + Decimal | baseline migration ใหม่ |
| Product/Stock | POS เป็นเจ้าของ | `Product` = cache + sync status; stock advisory | ปิด write path |
| Sales flow | transaction เดียว | PENDING→reserve→COMPLETED→outbox commit | เพิ่ม state, reservation, outbox |
| Payment | 1 วิธี/บิล บน Invoice | `Payment` 1:N (UI ใช้ 1 วิธีก่อน), + TRANSFER | ตารางใหม่ |
| Pricing | Float inclusive | Decimal, inclusive+exclusive, แหล่งเดียว | เขียนโมดูลใหม่ + test |
| Receipt | HTML/PDF/ESC-POS(server USB) | Server สร้าง bytes/raster → Agent พิมพ์; HTML เป็น fallback | endpoint ใหม่ + Agent |
| Barcode | wedge detector | **คงเดิม**; บาร์โค้ดภายในออกโดย Warehouse (รอตกลง) | — |
| Offline | ไม่มี | ขึ้นกับนโยบาย §9.2 | ตัดสินก่อน |
| Auth | JWT cookie + permission | คง + permission ใหม่ (price_override, void, …) + Audit | ปรับ |
| Deployment | 3 service + options | frontend, backend, postgres (+ caddy ถ้าต้องการ HTTPS) | ตัด updater/cloudflared/USB |

**ทางเลือกอื่นที่พิจารณาแล้ว:** (ก) Integration Service แยก — เก็บไว้ถ้าจะมีระบบปลายทางหลายตัว; (ข) Offline-first PWA — ไม่แนะนำรอบแรก; (ค) Product ไม่เก็บ cache (ตัด FK) — ปฏิเสธเพราะกระทบ schema ทั้งชุดโดยไม่มีประโยชน์เพิ่ม

---

## 12. KEEP / MODIFY / ADD / REMOVE Summary

### KEEP
| รายการ | ไฟล์ | เหตุผล |
|---|---|---|
| Scanner wedge detector | `frontend/lib/scanDetector.ts`, `hooks/useBarcodeScanner.ts` | ตรงข้อกำหนด, test ผ่าน |
| Settlement (tender/ทอน/ลูกหนี้) | `backend/src/lib/settlement.js`, `frontend/lib/settle.ts` | ตรรกะดี, test ผ่านทั้งสองฝั่ง (ต้องแปลงเป็น Decimal ภายหลัง) |
| Auth แกน, step-up password, `tokenVersion`, rate-limit | `middleware/auth.js`, `routes/auth.js` | [RUN] ผ่าน |
| Shifts | `routes/shifts.js` | ตรงงานหน้าร้าน |
| Serial / Warranty | `lib/serials.js`, `routes/warranty.js`, `SerialUnit` | บันทึกตอนขาย ไม่ขัด Warehouse |
| Supplier (ชั่วคราว) | `routes/purchasing.js` | ตาม decision |
| Bulk import (ใช้กับลูกค้า/ข้อมูลที่ POS เป็นเจ้าของ) | `lib/bulkImport.js` | ใช้ซ้ำได้ |
| ESC/POS builder (เป็นฐาน), drawer kick | `lib/escposReceipt.js` | แยกออกจาก USB writer |
| Label/Barcode printing | `lib/labels.js`, `BarcodeLabelModal` | จำเป็นกับบาร์โค้ดภายใน |
| Checkout แกน transaction/คืนสินค้า/ลูกหนี้ | `lib/checkout.js`, `routes/returns.js` | [RUN] ผ่าน |
| Reports/dashboard พื้นฐาน | `lib/reports.js` | หลังแก้ SQL |
| Test infrastructure (แนวคิด) | `backend/test/*` | ปรับ harness |

### MODIFY
`Product` → cache; checkout (reserve/commit/outbox/idempotency); `pricing.js`+`quote.ts` (Decimal, VAT inclusive/exclusive, แหล่งเดียว); `Invoice`/Payment model; PO `receive`; `routes/products.js` write paths; `escposReceipt.js`+`print.js`+`print.ts` (Agent, ไทย); permission model; logging; compose/Dockerfile; `ShopSettings` (ล้าง GST/UPI/sync/vf fields, เพิ่ม VAT config); test harness; i18n (+ไทย); เลขบิล; ค้นหา (`mode: insensitive`); raw SQL ในรายงาน

### ADD
Warehouse adapter + Mock + product sync job + outbox/reconcile; `Payment`, `AuditLog`, `StockReservation`, `OutboxEvent`; idempotency key ถาวร; line-level price override + permission; Bank Transfer; VAT exclusive; void/ hold บิล; Local Print Agent + หน้าตั้งค่า printer ต่อ Client; ภาษาไทย (UI/receipt/PDF); compact receipt; backup/restore PG; terminal id/cashier FK; characterization tests; Warehouse-issued internal barcode flow

### REMOVE (ข้อเสนอ — ไม่ได้ลบในงานนี้)
| ที่ตัดสินใจแล้ว (§0.5) | รายละเอียด |
|---|---|
| Verifactu | `lib/verifactu/*`, `routes/verifactu.js`, hook ใน checkout/returns/external/print/receipt, `VerifactuRecord`, ฟิลด์ `vf*`, test 20 รายการ (แก้ `sessions`/`region` test ไม่ใช่ลบ) |
| Hub Sync | `lib/sync.js`, `routes/hub.js`, `Branch*`/`Transfer*`/`AppliedTransfer`, role `franchisor`, UI branches/SyncTab |
| GST อินเดีย | `TaxCode`/`PinCode`/`IfscCode`, `hsn`/`gstin`/`panNumber`, GSTR-1/UPI/`masters.js`; **ห้ามลบ `taxRate/taxAmount`** |

| ข้อเสนอเพิ่ม (**ต้องขออนุมัติ — ไม่อยู่ในรายการ §0.5**) | เหตุผล |
|---|---|
| `updater`, `cloudflared*`, USB mount/`escposUsb.js`+`usb` package (หลัง Agent) | ความเสี่ยงความปลอดภัย / ไม่ตรงสถาปัตยกรรม |
| Windows Store/desktop edition (`backend/src/desktop`, `packaging/*`, `desktop.*` test), CasaOS, `.deb` | ไม่ใช้ใน deployment เป้าหมาย |
| External API + MCP + Integrations/webhook ร้านค้า + Orders (click&collect) | ไม่มีใน requirement; พันกับ stock reservation ภายใน (ต้องตัดสินใจพร้อม Warehouse) |
| Stripe/Square terminal, UPI, multi-currency/FX, loyalty (ถ้าไม่ใช้), customer PWA `/me`, WhatsApp share, announcements, email reports, es locale | ไม่อยู่ในความต้องการ [ต้องยืนยันรายตัว] |

---

## 13. Development Priority

| ระดับ | งาน | Depends on |
|---|---|---|
| **Must Have** | M1 ตัดสินใจนโยบาย Offline/Block + ที่ตั้ง Warehouse (decision) | — |
| | M2 Spec ราคา/VAT/ส่วนลด/ปัดเศษ (กับฝ่ายบัญชี) | — |
| | M3 Characterization tests ของ pricing/quote | — |
| | M4 PostgreSQL + Decimal + baseline migration + แก้ raw SQL/search | M2 (scale), M3 |
| | M5 Warehouse contract (ร่วมกับทีม Warehouse) + Mock | M1 |
| | M6 Product Cache + sync + ปิด write path | M4, M5 |
| | M7 Checkout: idempotency key, reserve/commit/release, outbox, reconcile, เลขบิล sequence | M4, M5, M6 |
| | M8 Pricing/VAT ใหม่ (inclusive+exclusive) FE=BE | M2, M3, M4 |
| | M9 Payment table + Cash + Bank Transfer | M4, M7 |
| | M10 Audit Log + permission ใหม่ (price override/void) + line price override | M4 |
| | M11 Receipt via Local Print Agent + ไทย (ทดสอบเครื่องจริง) + drawer | M7 (บิลพร้อมพิมพ์) แต่ **prototype Agent/PNA ให้เร็ว** |
| | M12 Deployment: compose ใหม่ (postgres), ตัด updater/USB, backup/restore, ความทนทาน Laptop | M4 |
| | M13 Cleanup Verifactu/Hub/GST (ทำก่อน M7/M8 เพื่อลดพื้นที่แก้) | baseline test ผ่านบน Linux |
| | M14 PO `receive` ผ่าน Warehouse (ตามตัวเลือก §6.4) | M5, M6 |
| **Should Have** | ภาษาไทย UI (`th.ts`), compact receipt, void/hold บิล, ปรับ logging (structured + request id), ย้าย test ไป Linux CI + harness รองรับ PG, ค้นหาประวัติขายเสริม, ปรับ `pos/page.tsx` ให้แยก module |
| **Could Have** | Degraded/offline sale (ถ้าเลือก P2/P3), Integration Service แยก, multi-payment UI, customer display (มีแล้ว), รายงานเพิ่ม, offline-first client |
| **Not Required (เสนอ)** | External API/MCP, storefront, Hub Sync, Verifactu, GST/UPI/IFSC/PIN, Windows Store/CasaOS/deb, updater/cloudflared, FX/Stripe/Square |

**ลำดับที่แนะนำ:** M1/M2/M5(ร่าง) ขนานกัน (เป็นงานตัดสินใจ/เอกสาร) → M3 → M13 (cleanup บน baseline ที่เขียวบน Linux) → M4 → M6/M8/M10 → M7/M9 → M11 (prototype Agent ตั้งแต่ต้น) → M14 → M12

---

## 14. Recommendations for Phase 1.4

1. **Decision Workshop & ADR** (เอกสาร ไม่แก้ code): เคลียร์ 6 ข้อที่ขวางการออกแบบ —
   (ก) นโยบาย Warehouse ไม่พร้อม (P1/P2/P3) และ Warehouse อยู่ที่ไหน
   (ข) กฎราคา/VAT/ส่วนลด/ปัดเศษ (ต้องมีผู้รับผิดชอบด้านบัญชี)
   (ค) ใครออกบาร์โค้ดภายใน
   (ง) PO อยู่ที่ไหน (POS/Warehouse) และ cost ใครเป็นเจ้าของ
   (จ) Payment: ต้องบันทึกเลขอ้างอิงโอน? ต้องพิมพ์ใบกำกับภาษีเต็มรูป?
   (ฉ) รายการ REMOVE เพิ่มเติม (§12) อนุมัติ/ปฏิเสธรายตัว
2. **Warehouse Integration Design Doc:** ร่าง capability list (§6.2) ส่งให้ทีม Warehouse เพื่อทำ contract ร่วม + กำหนด Mock; ยังไม่สร้างสเปกฝ่ายเดียว
3. **PostgreSQL Schema Delta Design** (แยกเอกสารจาก §5): ตาราง Payment/Audit/Reservation/Outbox/Cache, ชนิด NUMERIC และ scale (รออนุมัติ), แผน baseline migration — ยังไม่รัน migration
4. **Hardware Lab Plan:** รุ่น printer/scanner/drawer จริง, ชุดทดสอบไทย (native vs raster), prototype Local Print Agent + Chrome PNA ตั้งแต่ต้น
5. **Test Environment:** กำหนดวิธีรัน backend test บน Linux/WSL/Docker ให้ได้ผลเต็ม (ปิด 7 BLOCKED ใน 1.2b) ก่อนเริ่ม cleanup — ต้องขออนุญาตติดตั้งเครื่องมือ
6. **Characterization Test Plan** ของ pricing/quote/settlement (ระบุเคสก่อนเขียน)
7. **Laptop-as-Server Runbook** (power/sleep/auto-start/firewall/backup) — เอกสาร
8. หลังจากนั้นจึงอนุญาตให้เริ่ม Cleanup (M13) เป็นขั้นเล็ก ๆ ที่เทียบจำนวน test

---

## ภาคผนวก — สิ่งที่ไม่ได้ตรวจ (ความโปร่งใส)
- ไม่ได้อ่านรายละเอียดทุกไฟล์: `reports.js`, `customers.js`, `pdf*.js`, `orders` UI, `ProductModal` ทั้งไฟล์, `frontend/lib/barcode.ts` (รู้เพียงว่ามี `generateEan13` ถูกเรียกใน `ProductModal.tsx`)
- ไม่ได้ทดสอบบน Linux/PostgreSQL, ไม่ได้ทดสอบ UI/Browser/ฮาร์ดแวร์ใด ๆ
- ไม่มีข้อมูลเกี่ยวกับ Warehouse (ที่ตั้ง, API, ระบบ, ความเป็นเจ้าของต้นทุน) — ทุกข้อที่พึ่งข้อมูลนี้ระบุเป็น [UNKNOWN]
- ข้อสังเกตเรื่องกฎภาษี/บัญชี/ลิขสิทธิ์ Docker Desktop **ไม่ใช่คำแนะนำทางกฎหมาย/บัญชี**
