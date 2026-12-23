# POS Current Project Status Report

วันที่ตรวจ: 2026-12-22 · ประเภท: **READ-ONLY AUDIT** (ไม่แก้ source/schema/migration/Docker/env, ไม่ติดตั้ง package, ไม่รัน migration/test ใหม่, ไม่ commit/push/เปลี่ยน branch)

**ระดับหลักฐาน** — `[GIT]` คำสั่ง git ที่รันรอบนี้ · `[READ]` อ่านโค้ดรอบนี้หรือรอบก่อนในโปรเจกต์นี้ · `[GREP]` ค้นข้อความรอบนี้ · `[RUN-PRIOR]` ผลการรันจาก `docs/PHASE_1_2B_FULL_BASELINE_REPORT.md` (commit `fac750c`; **ไม่ได้รันซ้ำรอบนี้**) · `[DOC]` เอกสารของโปรเจกต์
**ข้อจำกัด:** ไม่ได้เปิด UI รันจริงรอบนี้ สถานะ "IMPLEMENTED" ของ Frontend มาจากการพบ implementation ในโค้ด (ไม่ใช่แค่ชื่อไฟล์) แต่ไม่ใช่การยืนยันว่า UI ทำงานถูกต้อง

---

> **อัปเดต 2026-12-23 (หลังรายงานฉบับตรวจ 2026-12-22):** เนื้อหาด้านล่างเป็นภาพ ณ 2026-12-22 ยกเว้นจุดที่แก้แล้วตามนี้
> - S1.1 (PostgreSQL environment) **เสร็จและ commit แล้ว** (`11f5dec`, ไฟล์ใน `docker/postgres/` แยกจาก `docker-compose.yml` เดิม ใช้ volume ใหม่ `nodedr-pos-pg_pos_pg_data`) — §9, §11 (B4, B5) และ §12–§13 ที่เสนอ S1.1 เป็นงานถัดไป **ล้าสมัยแล้ว**
> - เอกสาร Phase 1 ทั้ง 10 ไฟล์ commit แล้ว (`73e51ad`); `develop` merge S1.1 แล้วและ push ขึ้น `origin/develop` ที่ `6b9847a`; base branch คือ `develop` ดังนั้น B5 ตัดสินแล้ว
> - ข้อความใน §2 ที่ว่า `PROJECT_CONTEXT.md` บน `develop` เป็น "ฉบับเก่า" **ไม่ถูกต้อง**: เนื้อหาเหมือนกับ working tree ทุกบรรทัด ต่างกันเฉพาะ padding ของตาราง Markdown (ตรวจแล้วหลังตัด whitespace diff = 0)
> - ลบ worktree/branch ของ S1.1 และงานเอกสารแล้ว เหลือ worktree 1.2b

## 1. Executive Summary

1. **โค้ดในโปรเจกต์คือ NodeDR POS ต้นฉบับ (v1.7.0) ทั้งหมด — ยังไม่มีการพัฒนาโค้ดเฉพาะของบริษัทแม้แต่บรรทัดเดียว** `[GIT]` commit `fac750c` ("initial project setup based on NodeDR POS") ต่อจากประวัติ upstream; ไฟล์ที่เพิ่มเข้ามาหลังจากนั้นเป็น **เอกสารเท่านั้น** (10 ไฟล์ untracked + `PROJECT_CONTEXT.md` ใน commit `ee51191` บน `develop` เฉพาะเครื่อง)
2. **งานที่ทำไปแล้วคือ "การวิเคราะห์และวางแผน"**: Audit → Architecture Decisions → Baseline (1.2/1.2b) → Gap Assessment (1.3) → Decision Register / Warehouse Contract (Proposed) / Database Design / Target Architecture / Roadmap (1.4) → S0 Checklist (54 รายการ, ทั้งหมด `NOT_STARTED`)
3. **ระบบเดิมใช้งานเป็น POS เดี่ยวได้** (ขาย, สแกน, สต็อกในตัว, คืนสินค้า, PO, Serial/Warranty, พิมพ์ใบเสร็จ) แต่ **ยังไม่ตรงสถาปัตยกรรมที่ตกลงไว้ในประเด็นหลัก**: ไม่มี Warehouse integration/reservation/product cache, ยังเป็น SQLite + `Float` 57 ฟิลด์ (ไม่มี Decimal), ไม่มี VAT แบบ exclusive, ไม่มี price override, ไม่มี BANK_TRANSFER, ไม่มี Audit Log, ไม่มี Local Print Agent และ **ไม่มีภาษาไทยเลย** (locale มีแค่ en/es; ไม่พบอักขระไทยในโค้ด)
4. **ผลทดสอบล่าสุดที่มี (`fac750c`, Phase 1.2b):** frontend test 38/38 ผ่าน, build ผ่าน, **lint ล้ม** (TS7 ↔ typescript-eslint); backend 97/104 ผ่านเมื่อจำลอง layout แบบ Linux, 7 BLOCKED (teardown EPERM บน Windows) — ไม่พบ source bug ที่ยืนยันได้ (ไม่ได้รันซ้ำรอบนี้)
5. **ไม่มีงานที่ถูก block ด้วย S0 สำหรับการเตรียมสภาพแวดล้อม PostgreSQL (S1.1)** แต่ยังต้องการ **การอนุมัติจากคุณ** (แก้ compose/ตัดสิน base branch) — ข้อเสนอรอบนี้อยู่ใน §13

---

## 2. Repository & Git Status `[GIT]`

| รายการ | ค่า |
|---|---|
| Current branch | `feature/phase-1-baseline` |
| Latest commit (HEAD) | `fac750c` chore: initial project setup based on NodeDR POS |
| Commit ก่อนหน้า | `afd266f` (upstream: Next.js 16.5.3, React 19.3.1) → `c365164` Windows Store edition … |
| Branch ภายในเครื่อง | `develop` @ `ee51191` (**ahead origin/develop 1 commit**), `feature/phase-1-baseline` @ `fac750c`, `main` @ `fac750c` (= origin/main) |
| Remote | `origin` (`origin/main`, `origin/develop` @ `fac750c`), `upstream` (NodeDR ต้นฉบับ: `upstream/master` @ `afd266f`, `upstream/main` @ `a0e2039`, branch dependabot หลายสาย) |
| Tracked files แก้ไขค้างอยู่ | **ไม่มี** (`git diff --stat` ว่าง) |
| Untracked | `PROJECT_CONTEXT.md`, `docs/PHASE_1_2_BASELINE_REPORT.md`, `docs/PHASE_1_2B_FULL_BASELINE_REPORT.md`, `docs/PHASE_1_3_ARCHITECTURE_GAP_ASSESSMENT.md`, `docs/PHASE_1_4_{BUSINESS_DECISION_REGISTER,DATABASE_DESIGN,DEVELOPMENT_ROADMAP,TARGET_ARCHITECTURE,WAREHOUSE_API_CONTRACT}.md`, `docs/S0_PREPARATION_CHECKLIST.md` (+ รายงานฉบับนี้เมื่อสร้าง) |
| Git worktree | มี `D:/develop/nodedr-pos-wt-1_2b` (detached @ `fac750c`) จาก Phase 1.2b — ยังไม่ได้ลบ (ลบได้ด้วย `git worktree remove` เมื่อคุณอนุญาต) |
| Stash | ไม่มี |
| `node_modules` | **ไม่มี** ใน working tree หลัก (ทั้ง backend/frontend) — ติดตั้งอยู่ใน worktree 1.2b เท่านั้น |
| Docker (read-only `docker ps`) | `nodedr-pos-{frontend,backend,updater}` Up 6 ชั่วโมง — เป็น image ต้นฉบับ upstream ไม่ได้ build จาก checkout นี้ (ตามที่บันทึกใน Phase 1.2) |

**ข้อสังเกตด้าน Git (ต้องให้ผู้ใช้ตัดสิน — ไม่ได้แก้ไข):**
- `develop` (เครื่อง) = `fac750c` + `ee51191` ซึ่งเพิ่ม `PROJECT_CONTEXT.md` (414 บรรทัด, มี §0 Architecture Decisions และ §13 DB assessment อยู่แล้ว); ไฟล์ใน working tree **มีเนื้อหาเหมือนกัน** และต่างกันเฉพาะ padding ของตาราง Markdown (แก้ไขจากรายงานฉบับแรกที่เขียนว่า "ฉบับเก่า/ต่างกัน" — ไม่ถูกต้อง) ดังนั้นเนื้อหา `PROJECT_CONTEXT.md` ไม่สูญหาย; ส่วน Business Decisions ที่อนุมัติ (C-01..C-19) อยู่ใน `docs/PHASE_1_4_BUSINESS_DECISION_REGISTER.md` ไม่ใช่ใน `PROJECT_CONTEXT.md`
- งานทั้งหมดตั้งแต่ Phase 1.2 อยู่ในสถานะ untracked (เสี่ยงสูญหายหากลบ working tree)
- `develop` ไม่ใช่ `fac750c` ตามที่เคยระบุในงานก่อนหน้า (U-10 ใน Decision Register)

### โครงสร้าง Repository `[GIT/READ]`
`backend/` (Express 5, Prisma, `src/{routes,lib,middleware,mcp,desktop}`, `prisma/`, `test/`) · `frontend/` (Next.js App Router, `app/`, `components/`, `hooks/`, `lib/`, `test/`) · `updater/` · `packaging/` · `casaos/` · `docs/` (API.md, CUSTOM_STORE.md, ROADMAP.md ของ upstream + เอกสารโครงการของเรา) · `docker-compose.yml`, `Caddyfile`, `install.sh`, `prompts/`, `.github/workflows/` (ci, docker-publish, deb, build-windows-store ฯลฯ)

---

## 3. Existing Architecture `[READ][DOC]`

| ชั้น | สภาพปัจจุบัน | เป้าหมายที่ตกลง | ช่องว่าง |
|---|---|---|---|
| Frontend | Next.js 16.5.3 App Router + React 19 + TS + Tailwind 4 + TanStack Query, standalone | React/TS | ตรง |
| Backend | Express 5, **JavaScript CommonJS**, zod 4 | Node/Express | ตรง (ไม่ใช่ TS) |
| ORM/DB | Prisma 7.10 + `adapter-better-sqlite3`, **SQLite** (WAL) `provider = "sqlite"` | PostgreSQL | **ยังไม่เริ่ม** |
| Auth | JWT HS256 cookie `nodedr_session`, bcrypt, role `admin`/`cashier`/`franchisor`, permissions เป็น comma-string, `tokenVersion` | Role/Permission ตาราง | ต้องแก้ |
| Deploy | Docker Compose: backend + frontend + updater (+caddy/cloudflared profile); มี Windows Store/deb/CasaOS packaging | Compose: frontend/backend/postgres + Local Print Agent | ต้องปรับ |
| Printing | HTML (`window.print`), PDF (pdfkit Helvetica), ESC/POS ฝั่ง **server** (`escposUsb.js`) | Local Print Agent ต่อ Client | ต้องสร้างใหม่ |
| Integration | External REST `/api/external` + MCP `/mcp` + webhooks (ให้ระบบอื่นเรียก POS) | POS เรียก Warehouse | **ทิศทางตรงกันข้าม — ไม่มี outbound Warehouse adapter** |

API ทั้งหมด ~138 handler ใน `backend/src/routes/*` (GET 77, POST 40, PUT 13, DELETE 5, PATCH 3) `[GREP]` ติดตั้งผ่าน `app.use('/api/…')` ใน `backend/src/server.js:97-124` ได้แก่ auth, settings, update, products, customers, invoices, returns, print, masters, api-keys, external, warranty, signatures, public, shifts, payments, reports, email-reports, purchasing, orders, hub, sync, integrations, webhooks, announcements, display, verifactu

---

## 4. Existing Features

ทุกข้อด้านล่างคือ **ฟีเจอร์ที่มีอยู่จากต้นฉบับ** (ไม่ใช่งานของเรา)

**Frontend (`frontend/app/(app)/…`)** `[READ: ขนาดไฟล์/สัญลักษณ์]`
- `dashboard` (162 บรรทัด), `pos` (895), `sales` (317), `inventory` (282), `purchasing` (265), `warranty` (95), `customers` (251), `orders` (256), `branches` (178), `reports` (168), `team` (133), `settings` (595 + แท็บ Email/Features/Integrations/Invoice/Online/Payments/ReferenceData/Sync/Updates/Users/Verifactu), `login`, `onboarding`, `display` (จอลูกค้า), `me/[token]` (พอร์ทัลลูกค้า)
- POS screen: ใช้ `useBarcodeScanner`, ตะกร้าเป็น state ใน `pos/page.tsx`, ถามซีเรียลเมื่อสินค้ามี `trackSerial`, ชำระ CASH/UPI/CARD, `POST /invoices`, auto-print, เปิดลิ้นชัก (ตามค่า `shop.cashDrawer`)
- Components: ProductModal (สร้าง EAN-13 ฝั่ง client), BarcodeLabelModal, CameraScannerModal, ReturnPanel, StockAdjustModal, BulkImportPanel, ReceiptActions/ReceiptHero, pos/{SerialPrompt,UpiQr,TerminalCharge,SignaturePad,ShareActions}
- State: TanStack Query hooks ใน `frontend/hooks/*`, `lib/api.ts`; i18n `lib/i18n.ts` โหลด **en + es เท่านั้น**
- คำนวณราคาฝั่ง client ซ้ำ `lib/quote.ts` (ซ้ำกับ `backend/src/lib/pricing.js`)

**Backend** `[READ]` — checkout (`lib/checkout.js` 527 บรรทัด, `checkoutSchema` รับ productId/quantity/serials; **ไม่รับราคา**; `paymentMethod` enum `CASH|UPI|CARD`), pricing (`lib/pricing.js`, inclusive-only), settlement (`lib/settlement.js`), stock (`lib/stock.js`), products (CRUD + `/barcode/:barcode` + `/scan/:code` + import CSV/XLSX + low-stock), invoices (list จำกัด 300 รายการ ค้นด้วยเลขบิล/ชื่อ/เบอร์ลูกค้า, summary, analytics, export.csv), returns, print (receipt/pdf/usb/drawer/label), purchasing (suppliers, PO, reorder, receive), warranty (ค้น/เคลมตามซีเรียล), shifts, payments (UPI, FX, Stripe/Square terminal), reports, orders/hub/integrations/verifactu/announcements (ฟีเจอร์เสริมของ upstream)

---

## 5. Feature Status Matrix

สถานะ: **IMPLEMENTED** มีโค้ดทำงานจริง · **PARTIAL** มีบางส่วน/ไม่ตรงข้อกำหนดของเรา · **NOT_IMPLEMENTED** ไม่พบ · **UNKNOWN** หลักฐานไม่พอ
"Overall" คือเทียบกับ **ข้อกำหนดของโครงการเรา** (Decision Register/Target Architecture) ไม่ใช่เทียบกับต้นฉบับ — "IMPLEMENTED(upstream)" = ใช้ได้แบบต้นฉบับ แต่ยังไม่ตรงข้อกำหนด

| Feature | Frontend | Backend | Database | Test | Overall (เทียบข้อกำหนดเรา) | หลักฐาน |
|---|---|---|---|---|---|---|
| Dashboard | IMPLEMENTED | IMPLEMENTED (`/invoices/summary`, `/analytics`) | IMPLEMENTED | PARTIAL (api test) `[RUN-PRIOR]` | IMPLEMENTED (upstream) | `app/(app)/dashboard/page.tsx`; `routes/invoices.js:53,83` |
| Product Management | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED (`Product`) | PARTIAL (api test) | **PARTIAL** — เป็น **master ใน POS** ขัด C-02/C-13 | `components/ProductModal.tsx`; `routes/products.js:208-258`; `schema.prisma:121` |
| Barcode (สแกน/ค้น) | IMPLEMENTED (`useBarcodeScanner`, CameraScanner) | IMPLEMENTED (`/barcode/:b`, `/scan/:code`) | PARTIAL — `Product.barcode` unique **1 ต่อสินค้า** | PASS unit 27 (scanDetector) + lookup 9 `[RUN-PRIOR]` | **PARTIAL** (ไม่มีตาราง barcode หลายรหัส; ยังไม่ทดสอบ scanner จริง) | `hooks/useBarcodeScanner.ts`; `routes/products.js:164,198` |
| Internal barcode (สร้าง) | IMPLEMENTED (`generateEan13` ฝั่ง client) | NOT_IMPLEMENTED (ไม่มี allocation ฝั่ง server) | PARTIAL | NOT_IMPLEMENTED | **PARTIAL** — ขัด D-04 (Warehouse เป็นผู้ออก) | `ProductModal.tsx:172` |
| POS / Sales screen | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL (api) | IMPLEMENTED (upstream) | `app/(app)/pos/page.tsx` (895); `lib/checkout.js` |
| Cart | IMPLEMENTED (state ใน page) | — (ไม่มี cart ฝั่ง server) | — | NOT_IMPLEMENTED (ไม่มี test UI) | IMPLEMENTED (upstream) | `pos/page.tsx:60-140` |
| Price check / VAT | IMPLEMENTED (`lib/quote.ts`) | IMPLEMENTED (`pricing.js` inclusive-only) | PARTIAL (`taxRate` Float) | **NOT_IMPLEMENTED** (ไม่มี unit test `computeSale`/`quote`) | **PARTIAL** — ไม่มี VAT exclusive; Float | `lib/pricing.js`; `schema.prisma:41-44` |
| Price override | NOT_IMPLEMENTED | NOT_IMPLEMENTED (`checkoutSchema` ไม่รับราคา) | NOT_IMPLEMENTED | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | `lib/checkout.js:16-38` |
| Discount | IMPLEMENTED | IMPLEMENTED (บิล % / จำนวน; เพดาน `maxDiscountPercent`) | IMPLEMENTED | PARTIAL | **PARTIAL** — ไม่มี approval/เหตุผล/ตารางส่วนลด | `checkout.js:31-33`; `User.maxDiscountPercent` |
| Payment — CASH | IMPLEMENTED | IMPLEMENTED (`settlement.js`) | PARTIAL (ไม่มีตาราง Payment) | PASS settlement 4 `[RUN-PRIOR]` | **PARTIAL** | `lib/settlement.js`; `Invoice.paymentMethod` |
| Payment — BANK_TRANSFER | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** (มี UPI/CARD ที่เกินข้อกำหนด) | `checkoutSchema` enum |
| Payment — หลายวิธี/Payment table | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | schema ไม่มี Payment |
| Receipt (HTML/PDF/ESC-POS) | IMPLEMENTED (`ReceiptActions`, `lib/print.ts`) | IMPLEMENTED (`receipt.js`, `escposReceipt.js`, `pdf*.js`) | — | PASS `format` 3 | **PARTIAL** — **ไทยพิมพ์ไม่ได้** (`?`/Helvetica), เขียน USB ฝั่ง server | `lib/escposReceipt.js`; `escposUsb.js` |
| Cash drawer | IMPLEMENTED (flag + `/print/drawer`) | IMPLEMENTED (`ESC p`) | IMPLEMENTED (`cashDrawer`) | NOT_IMPLEMENTED | **PARTIAL / UNKNOWN** (ไม่เคยทดสอบกับฮาร์ดแวร์) | `routes/print.js:93` |
| Local Print Agent | NOT_IMPLEMENTED | NOT_IMPLEMENTED | — | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | ไม่พบใน repo |
| Sales History | IMPLEMENTED (ค้น, ดูบิล) | IMPLEMENTED (limit 300, ค้นจำกัด 3 ฟิลด์, export.csv) | IMPLEMENTED | PARTIAL | **PARTIAL** — ไม่มีกรองวัน/สถานะ/พนักงาน/ช่องทางชำระ | `sales/page.tsx`; `invoices.js:43-50` |
| Returns (คืนสินค้า) | IMPLEMENTED (`ReturnPanel`) | IMPLEMENTED (ยืนยันรหัสผ่าน) | IMPLEMENTED | PARTIAL | **PARTIAL** — เพิ่ม `Product.stock` ตรง; ไม่มี void/cancel บิล | `routes/returns.js` |
| Void / Cancel / Hold bill | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | PROJECT_CONTEXT §5 |
| Inventory (stock ใน POS) | IMPLEMENTED (`inventory`, StockAdjustModal) | IMPLEMENTED (`Product.stock`) | IMPLEMENTED | PASS `stock` 4 | **PARTIAL (ขัดข้อกำหนด)** — POS เขียนสต็อกเอง ขัด C-02/C-04 | `lib/stock.js`; `checkout.js moveStock` |
| **Warehouse integration** | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | `grep -i warehouse` ใน src/prisma/compose = 0 รายการ `[GREP]` |
| Stock Reservation / Confirm / Outbox / Recovery | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | (`lib/orders.js` มี reservation ภายในของ Orders เท่านั้น) |
| Product Cache / Sync ไป Warehouse | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | `SyncTab`/`useSyncStatus` เป็น **Hub Sync ของต้นฉบับ** (ไม่เกี่ยว Warehouse) |
| User Management | IMPLEMENTED (`team`, `UsersPanel`) | IMPLEMENTED (`/auth/users`) | IMPLEMENTED (`User`) | PASS api/sessions `[RUN-PRIOR]` | **PARTIAL** — role แค่ admin/cashier/franchisor; permissions comma-string | `routes/auth.js:144-180`; `middleware/auth.js` |
| Auth / session | IMPLEMENTED | IMPLEMENTED (JWT cookie, rate limit, tokenVersion) | IMPLEMENTED | PASS sessions 3, api | IMPLEMENTED (upstream) | `routes/auth.js:91`; `middleware/auth.js` |
| Roles/Permissions ตามข้อกำหนด (supervisor ฯลฯ) | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | Decision P-07 รอตัดสิน |
| Settings | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED (`ShopSettings`) | PARTIAL | IMPLEMENTED (upstream) | `settings/page.tsx`; `routes/settings.js` |
| Supplier / PO | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PASS (api: PO receive) | **PARTIAL** — receive เพิ่ม `Product.stock` ตรง | `routes/purchasing.js:148` |
| Serial / IMEI / Warranty | IMPLEMENTED | IMPLEMENTED (เคลม = `SerialEvent type CLAIM`) | IMPLEMENTED | PARTIAL | IMPLEMENTED (upstream) | `lib/serials.js`, `routes/warranty.js`; `SerialUnit/SerialEvent` |
| Shifts / ลิ้นชัก | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | — | IMPLEMENTED (upstream) | `routes/shifts.js` |
| Reports | IMPLEMENTED | IMPLEMENTED | — | PARTIAL | IMPLEMENTED (upstream) — รายงานสต็อก/ต้นทุนต้องทบทวนเมื่อสต็อกอยู่ที่ Warehouse | `reports/page.tsx` |
| **Audit log** | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED (ไม่มี `AuditLog`) | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | `grep AuditLog` = 0 |
| **Idempotency (client)** | NOT_IMPLEMENTED | PARTIAL (เฉพาะ `(apiKeyId, externalRef)`; cache ใน memory ที่ `/external/.../stock`) | PARTIAL | NOT_IMPLEMENTED | **PARTIAL** (ไม่พอสำหรับ POS) | `routes/external.js` |
| Invoice numbering | — | PARTIAL (`INV-YYYY-nnnnn` จาก `count()+1`) | — | NOT_IMPLEMENTED | **PARTIAL** — race ได้, ไม่ gap-free | `checkout.js:87` |
| Decimal / PostgreSQL | — | NOT_IMPLEMENTED (`Float` 57, `Decimal` 0; provider sqlite) | NOT_IMPLEMENTED | — | **NOT_IMPLEMENTED** | `schema.prisma` `[GREP]` |
| ภาษาไทย (UI/Backend/ใบเสร็จ) | NOT_IMPLEMENTED (locale en/es เท่านั้น; ไม่มีอักขระไทยในโค้ด) | NOT_IMPLEMENTED (ESC/POS แทนด้วย `?`) | UNKNOWN (SQLite เก็บ UTF-8 ได้ แต่ collation/ค้นหาไทยไม่ได้ตรวจ) | NOT_IMPLEMENTED | **NOT_IMPLEMENTED** | `frontend/lib/locales/{en,es}.ts` |
| External API / MCP / Webhooks | IMPLEMENTED (settings) | IMPLEMENTED | IMPLEMENTED (`ApiKey`, `Integration`) | PASS api | IMPLEMENTED (upstream) — คง/ลบรอ P-11 | `routes/external.js`, `src/mcp/` |
| Verifactu / Hub Sync / GST อินเดีย (**อนุมัติให้ลบ C-16**) | IMPLEMENTED (ยังอยู่) | IMPLEMENTED (ยังอยู่) | IMPLEMENTED | PASS verifactu 20 | ยัง **ไม่ได้ลบ** | `routes/{verifactu,hub}.js`, `lib/verifactu/`, `VerifactuRecord`, `Branch*`, `Transfer*` |
| Deployment (Postgres/Print Agent/prod hardening) | — | — | — | — | **NOT_IMPLEMENTED** | `docker-compose.yml` ยังเป็นของต้นฉบับ |

---

## 6. Database Status `[READ][GREP]`

- **Engine:** SQLite (WAL) ผ่าน `@prisma/adapter-better-sqlite3`; `schema.prisma` `provider = "sqlite"`
- **Models (31):** User, ShopSettings, Product, SerialUnit, SerialEvent, Customer, CustomerDuePayment, Invoice, InvoiceItem, Return, ReturnItem, ApiKey, TaxCode, PinCode, IfscCode, Supplier, PurchaseOrder, PurchaseOrderItem, Shift, ShiftMovement, Announcement, Order, OrderItem, Integration, Branch, BranchStock, BranchDay, Transfer, TransferItem, AppliedTransfer, VerifactuRecord — **ไม่มี**: Payment, PaymentMethod, AuditLog, Role/Permission, ProductBarcode, PriceAdjustment, Warehouse*/Outbox/Idempotency/Sync tables
- **Migrations:** 21 โฟลเดอร์ (`20260711174823_init` … `20261122000100_invoice_payment_ref_unique`) + `migration_lock.toml` เป็น SQLite dialect ทั้งหมด (ใช้เป็น baseline ของ Postgres ไม่ได้ตรง ๆ ตาม DBD §8)
- **Money types:** `Float` 57 ฟิลด์ / `Decimal` 0; `round2` ~204 ครั้งใน 12 ไฟล์ backend `[READ ก่อนหน้า]`
- **ข้อมูลเดิม:** SQLite อยู่ใน Docker volume `nodedr-pos_data` (ไม่ได้เปิด/สำรอง — ตามข้อห้าม); `backend/data/` ใน working tree ไม่มีไฟล์ DB
- **PostgreSQL:** ยังไม่มี service, driver adapter, หรือ migration ใด ๆ; เอกสารออกแบบอยู่ที่ `docs/PHASE_1_4_DATABASE_DESIGN.md`
- สถานะการออกแบบ: DBD เป็น **ข้อเสนอที่ยังไม่ได้รับอนุมัติ** (OQ-07 ใน S0 checklist)

---

## 7. Testing Status (อ้างผลเดิม — ไม่ได้รันซ้ำรอบนี้)

ที่มา `[RUN-PRIOR]` Phase 1.2/1.2b บน commit `fac750c`, Windows 11, Node 24.18.0

| ชุดทดสอบ | ผล | หมายเหตุ |
|---|---|---|
| Frontend `npm test` | **PASS 38/38** (scanDetector 27, settle 8, format-perm 2, region 1) | ไม่มี test ของ component/หน้า POS/pricing(`quote.ts`) |
| Frontend `npm run build` | **PASS** (Next 16.5.3 Turbopack, TS ผ่าน, 23 หน้า) | |
| Frontend `npm run lint` | **FAIL** — `typescript@7.0.2` ↔ `typescript-eslint` ใช้ร่วมกันไม่ได้ | ปัญหา dependency ของ repo; CI ไม่รัน lint |
| Backend `npm ci` | FAIL บน Windows (better-sqlite3 ไม่มี MSVC → ต้อง `--ignore-scripts`) | ปัญหา environment |
| Backend test บน Windows ตามสภาพ | 52/104 ผ่าน; ที่เหลือล้มเพราะ harness เรียก `.bin/prisma` (shell script) | harness ไม่ portable |
| Backend test (จำลอง layout Linux ใน worktree) | **97/104 ผ่าน** (api 28, verifactu.api 10, verifactu.service 3, sessions 3, desktop 19, verifactu.domain 7, + pure tests) | 7 **BLOCKED** (deployment 3, update 4: teardown EPERM) |
| ทดสอบอื่น | **ไม่มี** E2E, ไม่มีทดสอบ UI, ไม่มีทดสอบกับ PostgreSQL, ไม่มีทดสอบฮาร์ดแวร์, ไม่มี concurrency test | NOT TESTED |
| CI (`.github/workflows/ci.yml`) | backend: `npm ci` → `prisma generate` → `node --test --test-concurrency=1`; frontend: `npm ci` → `npm test` → `npm run build` | ไม่มี lint |

**ยังไม่ได้ทดสอบ (NOT TESTED / UNKNOWN):** Thai บนเครื่องพิมพ์จริง, scanner จริง, cash drawer จริง, Chrome↔Print Agent, Docker build จาก checkout นี้, backend บน Linux/PostgreSQL (DR U-09)
**ผลทดสอบเก่านี้ไม่ใช่การยืนยันว่าตรงข้อกำหนดโครงการ** — เป็นการยืนยันว่าต้นฉบับยังทำงานตามเดิม

---

## 8. Completed Work (งานที่เสร็จจริงในโครงการนี้)

| งาน | ผลลัพธ์ | สถานะ |
|---|---|---|
| Audit ระบบเดิม | `PROJECT_CONTEXT.md` | เสร็จ (เอกสาร, untracked) |
| Architecture Decisions + DB Assessment | `PROJECT_CONTEXT.md` §0, §13 | เสร็จ (เอกสาร) |
| Phase 1.2 / 1.2b Baseline | `docs/PHASE_1_2_BASELINE_REPORT.md`, `…_1_2B_FULL_BASELINE_REPORT.md` | เสร็จ (มีผลรันจริง) |
| Phase 1.3 Gap Assessment | `docs/PHASE_1_3_ARCHITECTURE_GAP_ASSESSMENT.md` | เสร็จ |
| Phase 1.4 (5 เอกสาร) | Decision Register, Warehouse Contract (**Proposed**), DB Design, Target Architecture, Roadmap | เสร็จ — **ยังรอการอนุมัติจากผู้ใช้** |
| S0 Checklist | `docs/S0_PREPARATION_CHECKLIST.md` (54 รายการ; 0 COMPLETED) | เสร็จ (เอกสาร) |
| **โค้ด/Schema/Docker ที่พัฒนาโดยเรา** | **ไม่มี** | — |

---

## 9. Incomplete Work

- S0 ทั้ง 54 รายการยัง `NOT_STARTED` — ยังไม่ได้ส่ง Proposed Contract ให้ทีม Warehouse, ยังไม่ได้ขอบิลตัวอย่างจากบัญชี, ยังไม่ทราบรุ่นอุปกรณ์
- เอกสารมีความไม่สอดคล้องภายในที่รอแก้ (OQ-01..03 ใน S0 checklist: รหัสอ้างอิง C-17/C-18, P-09, ตัวยึด `U-xx`)
- ~~ไฟล์งานทั้งหมดยัง untracked และ `PROJECT_CONTEXT.md` ฉบับล่าสุดยังไม่ได้ commit~~ (แก้แล้ว 2026-12-23: เอกสาร 10 ไฟล์ commit ที่ `73e51ad`; `PROJECT_CONTEXT.md` อยู่ใน `develop` อยู่แล้วที่ `ee51191`)
- Cleanup 3 รายการที่อนุมัติ (Verifactu, Hub Sync, GST อินเดีย — C-16) **ยังไม่ได้ทำ**
- Worktree 1.2b ยังไม่ถูกลบ

---

## 10. Missing Features (เทียบข้อกำหนดที่ยืนยันแล้ว)

| กลุ่ม | ขาด | อ้างอิงการตัดสินใจ |
|---|---|---|
| Warehouse | Adapter (auth/timeout/retry/idempotency/circuit breaker), reservation → confirm/release/reverse, outbox + recovery + reconcile, product cache + sync, availability, หน้า status | C-02, C-04, C-05, C-06, C-08, C-13 |
| ข้อมูล | PostgreSQL, Decimal, ตารางใหม่ (payments, barcodes, audit, roles, integration logs, idempotency, document_sequences) | C-01, C-14, DBD |
| ราคา/ภาษี | VAT exclusive, กฎส่วนลดก่อน/หลัง VAT, กฎปัดเศษที่บัญชีรับรอง, price override พร้อมสิทธิ์/เหตุผล/audit, golden tests | C-09, C-10 |
| การชำระ | BANK_TRANSFER, Payment table, REFUND, void/cancel, สถานะ Draft/Pending/Confirmed/Failed/Cancelled | C-07, D-06, D-08 |
| การพิมพ์ | Local Print Agent, ไทยบนเครื่องพิมพ์ (code page/raster), ทดสอบฮาร์ดแวร์ | C-11, C-15 |
| ภาษาไทย | locale ไทย (UI), ฟอนต์ไทย (PDF/ใบเสร็จ), การค้นหาไทยใน DB | C-15 |
| สิทธิ์/Audit | Roles/Permissions ตามธุรกิจ, Audit log, retention | P-07, P-08 |
| Ops | Postgres service ใน compose, backup/restore, ปิด updater/cloudflared (รออนุมัติ P-11), Windows hardening | TA §6 |
| คุณภาพ | test ราคา/VAT, concurrency, chaos, integration กับ Mock Warehouse, harness ที่ portable บน Windows | RM |

---

## 11. Known Blockers

| # | Blocker | ผลกระทบ | ผู้ตัดสิน |
|---|---|---|---|
| B1 | Warehouse ยืนยันไม่ได้ว่ามี reservation/idempotency ถาวร/ค้นหาด้วย external_ref (DR U-01) — contract เป็น Proposed | S2, S5 (CRITICAL) | Warehouse Team |
| B2 | กฎ VAT/ลำดับส่วนลด/ปัดเศษ/เลขบิล/เอกสารภาษียังไม่ได้รับจากฝ่ายบัญชี | S4, S5 (CRITICAL); scale ของ numeric ใน S1 | Accounting |
| B3 | ไม่ทราบรุ่นเครื่องพิมพ์/สแกนเนอร์/ลิ้นชัก; ไม่เคยทดสอบไทย/Agent | S6 (HIGH) | IT/Infra |
| B4 | ยังไม่มีการอนุมัติ Database Design/Roadmap (G-A) และ **การแก้ `docker-compose.yml`** เพื่อเพิ่ม PostgreSQL ถูกห้ามมาตลอดทุก Phase | S1.1 | ผู้ใช้ |
| B5 | ไม่ได้ตัดสิน base branch (`develop` ahead 1 / `feature/phase-1-baseline` / `main` = `fac750c`) และงานทั้งหมดยัง untracked | S1 ทุกขั้น | ผู้ใช้ |
| B6 | `npm run lint` ใช้ไม่ได้ (TS7 ↔ typescript-eslint); backend ติดตั้งบน Windows ต้อง `--ignore-scripts`; test harness ไม่ portable | คุณภาพ/CI | POS Dev |
| B7 | Docker Desktop license (P-12), นโยบายเก็บ SQLite/volume เดิม (U-11) | S1.1, S10 | IT/Infra |
| B8 | ฟีเจอร์ที่ยังไม่อนุมัติให้ลบ (updater+docker.sock+token ค่าเริ่มต้น, cloudflared, External API/MCP ฯลฯ — P-11) | S10, Cleanup | Business Owner |

---

## 12. Recommended Development Roadmap (ปรับตามสถานะจริง + Strategy A)

ยึด `docs/PHASE_1_4_DEVELOPMENT_ROADMAP.md` เป็นหลัก ไม่เปลี่ยน Business Decision; ข้อเสนอ **ลำดับการลงมือ** ดังนี้

| ลำดับ | งาน | ทำได้เลยหรือไม่ | Dependency |
|---|---|---|---|
| 0 | **Housekeeping Git**: ตัดสิน base branch + commit เอกสาร (ต้องมีคำสั่งคุณ) | ต้องอนุมัติ | — |
| 0‖ | **S0 คู่ขนาน (ไม่ใช่โค้ด)**: ส่ง WC ให้ Warehouse (S0.2-17), ขอบิลตัวอย่าง+นัดบัญชี (S0.3-09/01..04), ขอรุ่นอุปกรณ์ (S0.4-10), Docker license/volume (S0.4-09/16) | ทันที | ผู้ใช้ประสานบุคคลภายนอก |
| 1 | **S1.1 PostgreSQL Environment** *(เสร็จแล้ว 2026-12-22)* | ได้เมื่ออนุมัติ B4/B5 | S0.4-09, S0.4-16 ควรตอบก่อน |
| 2 | S1 ต่อ: Prisma→PostgreSQL, Decimal, harness ที่ portable, roles/seed ชั่วคราว | หลัง S1.1 | S0.3-03 (scale) หรือยอมรับค่าชั่วคราว |
| 3 | S2 Warehouse Adapter + **Mock** + reservation/outbox/recovery + tests failure scenario | หลัง S1; ใช้ Mock ได้ก่อนของจริง | ร่าง contract ที่ลงมติเบื้องต้น |
| 4 | Cleanup 3 รายการที่อนุมัติ (C-16) — แยก commit ต่อ module | ขนานกับ 2–3 ได้ (ต้องสั่งแยก) | ตรวจ dependency ก่อน (`lib/verifactu/qr.js` ฯลฯ) |
| 5 | S3 Product Cache/Barcode | หลัง S2 โครง | S0.2-04/05/13/18 |
| 6 | S4 Pricing/VAT | โครง+golden harness ทำได้ก่อน; กฎรอบัญชี | S0.3 |
| 7 | S5 Checkout/Payment, S6 Receipt/Print (Agent+ไทย), S7–S9, S10, UAT | ตาม RM | S0.1, S0.3, S0.4 |

---

## 13. Recommended Next Task (ณ 2026-12-22 — **S1.1 เสร็จแล้ว** ดูหมายเหตุอัปเดตด้านบน; ส่วนนี้เก็บไว้เป็นบันทึกข้อเสนอเดิม)

### Task: **S1.1 — เตรียมสภาพแวดล้อม PostgreSQL แบบแยกจากระบบเดิม (ยังไม่เปลี่ยน app code)**
> (คำนิยามนี้เป็น **ข้อเสนอ** เพราะ Roadmap ไม่ได้แบ่ง S1 เป็น S1.1 — OQ-06)

**เหตุผล**
1. เป็นฐานของทุก Stage ถัดไป (S1→S10) และ **ไม่ต้องรอ** S0.1–S0.3 (Strategy A)
2. ความเสี่ยงต่ำ: ไม่แตะ logic ธุรกิจ ไม่แตะ SQLite/volume เดิม
3. ใช้เวลานัดหมายกับบุคคลภายนอกเป็นช่วงที่ S0 รอคำตอบพอดี

**ไฟล์/Module ที่เกี่ยวข้อง** (ตรวจสอบก่อน — ยังไม่แก้): `docker-compose.yml`, `.env.example`, `backend/prisma/schema.prisma` (provider), `backend/prisma.config.js`, `backend/src/lib/prisma.js` (adapter), `backend/package.json`; เสนอ **ไฟล์ใหม่แยก** (เช่น compose override สำหรับ dev) แทนการแก้ `docker-compose.yml` เดิม เพื่อลดผลกระทบ — **ต้องให้คุณตัดสิน**

**Dependency ที่ต้องมีก่อน (Gate)**
- (a) คุณอนุมัติให้เริ่มและกำหนด base branch (B4/B5, OQ-06/07/09)
- (b) ตอบ S0.4-09 Docker Desktop license และ S0.4-16 นโยบายห้ามแตะ volume เดิม
- (c) ยืนยันว่า S1.1 ครอบคลุมเฉพาะ "สภาพแวดล้อม Postgres" ไม่รวมแปลง schema/Decimal

**Acceptance Criteria (เสนอ)**
1. มี PostgreSQL instance สำหรับพัฒนาที่เริ่ม/หยุดได้ด้วยคำสั่งที่บันทึกไว้ **โดยไม่แก้/ไม่ลบ** SQLite, volume `nodedr-pos_data`, หรือ container ที่รันอยู่ (ตรวจด้วย `docker volume ls`/`docker ps` ก่อน-หลังตรงกัน)
2. ข้อมูล Postgres อยู่ใน volume ใหม่ที่ตั้งชื่อแยกชัดเจน; ไม่มี secret/รหัสผ่านถูก commit (ใช้ env ที่ไม่ track)
3. การเชื่อมต่อทดสอบได้จาก backend dev environment (เช่น ping/`SELECT 1`) บันทึกผลเป็นหลักฐาน
4. `docker compose config` ผ่านทั้งไฟล์เดิมและไฟล์ใหม่; ไฟล์ compose เดิมไม่เปลี่ยน (หรือการเปลี่ยนอยู่ในขอบเขตที่คุณอนุมัติ)
5. ไม่มีการเปลี่ยน source/schema/migration ของ app; test ชุดเดิมของ frontend ยังผ่าน 38/38 (ถ้ารันซ้ำ)
6. มีเอกสารขั้นตอน (วิธีเริ่ม/หยุด/รีเซ็ต **เฉพาะ DB ใหม่**/สำรอง) และบันทึกข้อจำกัด (เช่น Windows/WSL2)
7. ได้รับการตรวจรับจากผู้ใช้ก่อนเริ่มงานถัดไป (Prisma→Postgres)

### งานคู่ขนานที่ทำได้โดยไม่ต้องเขียนโค้ด (แนะนำเริ่มพร้อมกัน)
S0.2-17 (ส่ง Proposed Contract) · S0.3-09 (ขอบิลตัวอย่าง) · S0.4-10 (รุ่นอุปกรณ์) · S0.4-09/16

### ทางเลือกอื่นที่ผมพิจารณาแต่ไม่เลือกเป็นอันดับแรก
- **เริ่ม Warehouse Adapter/Mock ทันที** — ติด Gate G-C (ยังไม่มีร่าง contract ที่ลงมติ) และควรทำหลัง Postgres
- **Pricing/VAT** — ติดกฎบัญชี (B2)
- **Cleanup 3 รายการ** — ทำคู่ขนานได้แต่ต้องตรวจ dependency ละเอียด; ควรทำเมื่อมี branch ที่ตกลงแล้ว

---

*รายงานนี้เป็นการตรวจสอบแบบอ่านอย่างเดียว: ไม่ได้แก้ source/schema/migration/Docker/environment, ไม่ได้ติดตั้ง package, ไม่ได้รัน migration หรือชุดทดสอบ, ไม่ได้แก้ branch/commit/push และไม่ได้แก้เอกสารเดิม*
