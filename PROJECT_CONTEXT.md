# PROJECT_CONTEXT.md — NodeDR POS Audit

> ผลการตรวจสอบ (read-only) ณ commit `fac750c` branch `develop` — วันที่ 2026-12-21
> ทุกข้อมีหลักฐานจากไฟล์ที่ระบุ ส่วนที่ไม่พบใน Code จะเขียนว่า **"ไม่พบ"** หรือ **"ยังไม่ยืนยัน"**
> ยังไม่ได้รันระบบ ไม่ได้รัน test และไม่ได้ติดตั้ง package ใด ๆ
> **อัปเดต 2026-12-21:** เพิ่ม §0 Architecture Decisions (ยืนยันแล้ว) และ §13 Phase 1.1 Database Assessment — หัวข้ออื่นที่ขัดกับ §0 ถูกแก้ให้สอดคล้องแล้ว (ทำเครื่องหมาย ✅ ตัดสินใจแล้ว)

---

## 0. Architecture Decisions (ยืนยันแล้ว — เอกสารนี้ยึดตามข้อนี้เป็นหลัก)

1. **Warehouse API**: Warehouse ยังพัฒนาอยู่และพัฒนาควบคู่กับ POS; POS เชื่อมผ่าน API เท่านั้น ห้ามแตะ Warehouse DB; **ยังไม่มี API spec ที่ยืนยัน** → ห้ามสมมติ contract; ระหว่างพัฒนาออกแบบ contract ร่วมกัน + ใช้ Mock API
2. **Product Cache ใน PostgreSQL**: Product Master/Stock หลักเป็นของ Warehouse; POS เก็บ cache เพื่อค้นหา SKU/Barcode เร็ว ไม่เรียก API ทุกครั้ง; ต้องมี Sync Status + Last Synced At; POS ห้ามแก้ stock หลัก; **ก่อนยืนยันขายต้องตรวจ+จองสต็อกผ่าน Warehouse API; ถ้า API ไม่พร้อม → Block การยืนยันขาย**
3. **ข้อมูลการเงิน**: Float → Decimal (PostgreSQL NUMERIC / Prisma Decimal); เลี่ยง JS floating point กับเงิน; ตรวจ precision/scale
4. **ภาษาไทยครบทุกชั้น**: UI, Backend, DB, ชื่อสินค้า/ลูกค้า, ใบเสร็จ, Thermal Printer (ESC/POS: ศึกษาทั้ง native Thai code page และ raster) — **ห้ามสรุปว่าเครื่องพิมพ์รองรับไทยจนกว่าจะทดสอบกับเครื่องจริง**
5. **ลบ feature**: Verifactu, Hub Sync, GST อินเดีย (รวมการคำนวณ) — ก่อนลบต้องตรวจ dependency/import/relation/route/UI/test; ห้ามลบ shared utility ที่ feature อื่นใช้

> รอบนี้ (Phase 1.1) เป็นการประเมินเท่านั้น: ไม่แก้ source/schema, ไม่รัน migration, ไม่ติดตั้ง package, ไม่แตะ Docker, ไม่สร้าง Warehouse API spec

---

## 1. Current Architecture

| ชั้น | ปัจจุบัน | เป้าหมาย | ช่องว่าง |
|---|---|---|---|
| Frontend | **Next.js 16.5.3** (App Router) + React 19 + TypeScript + Tailwind 4 + TanStack Query 5, `output: "standalone"` | React / TypeScript | ตรงเป้าหมาย (Next.js คือ React) |
| Backend | **Express 5**, **JavaScript (CommonJS)**, zod 4 สำหรับ validation | Node.js / Express | ตรงเป้าหมาย แต่ **ไม่ใช่ TypeScript** |
| Database | **SQLite** (`provider = "sqlite"`) ผ่าน `better-sqlite3` driver adapter | PostgreSQL | ต้องเปลี่ยน |
| ORM | **Prisma 7.10** (`@prisma/adapter-better-sqlite3`) | Prisma | ตรงเป้าหมาย ต้องเปลี่ยน adapter |
| API | REST `/api/*` (cookie session) + `/api/external` (API key) + MCP `/mcp` | REST | ตรงเป้าหมาย |
| Deploy | Docker Compose: backend, frontend, updater (+ profiles https / cloudflare) | Docker Compose | ต้องปรับ (ดูหัวข้อ 11 ข้อ Deployment) |
| Print | ESC/POS ผ่าน USB **ฝั่ง server** + HTML/PDF ผ่าน `window.print()` | USB ที่เครื่อง Client ผ่าน Local Print Agent | ต้องเพิ่ม Agent |
| Scanner | USB Keyboard Wedge (ตรวจจับจากความเร็วการพิมพ์) + กล้อง (zxing) | USB Keyboard Wedge | **ตรงเป้าหมายแล้ว** |

**การไหลของ request:** Browser → Next.js (:3000, publish :1994) → `rewrites()` proxy `/api/*` และ `/mcp` → Express (:4000, ไม่ publish ออกนอก network) → Prisma → SQLite ไฟล์ใน volume `data`
เบราว์เซอร์คุยกับ origin เดียว (ไม่มี CORS / cookie เป็น first-party) — `frontend/next.config.ts`

**จุดเริ่มต้น**
- Backend: `backend/src/server.js` (187 บรรทัด — mount route, helmet, cors, rate-limit, `app.listen`); `startSync`, `startScheduler`, `startSubmitter` ถูกเรียกจากไฟล์นี้
- Frontend: `frontend/app/layout.tsx` → `providers.tsx`; หน้า POS = `frontend/app/(app)/pos/page.tsx`
- Container backend รัน `prisma migrate deploy && node src/server.js` (`backend/Dockerfile`)

**State management (Frontend):** ไม่มี Redux/Zustand — ใช้ TanStack Query (server state, key รวมใน `lib/queryKeys.ts`) + `useState` ภายในหน้า POS (cart, ลูกค้า, ส่วนลด, วิธีชำระ ฯลฯ ราว 25 state ใน `pos/page.tsx`) + React Context เฉพาะ i18n/theme/toast

**Feature ที่เกินความต้องการ (ยังไม่ได้ระบุว่าบริษัทต้องการหรือไม่):** multi-branch hub sync, Verifactu (สเปน), GST/UPI (อินเดีย), WooCommerce/Shopify webhooks, MCP server, Windows Store/MSIX packaging, CasaOS, Cloudflare tunnel, auto-updater ผ่าน docker.sock, loyalty, warranty/IMEI, i18n en/es

---

## 2. Project Structure

```
nodedr-pos/
├─ backend/
│  ├─ prisma/schema.prisma (623 บรรทัด) + migrations/ (21 รายการ, SQLite SQL)
│  ├─ prisma.config.js
│  ├─ src/
│  │  ├─ server.js              entry, mount routes, middleware
│  │  ├─ routes/                28 ไฟล์ (invoices, products, customers, print, shifts, returns, external, auth ...)
│  │  ├─ lib/                   logic หลัก (checkout, pricing, stock, escposReceipt, escposUsb, receipt, reports ...)
│  │  │   └─ verifactu/         การปฏิบัติตามกฎหมายสเปน (ไม่เกี่ยวกับธุรกิจนี้)
│  │  ├─ middleware/            auth.js (JWT cookie + role/permission), apiKeyAuth.js
│  │  ├─ mcp/                   MCP server (http + stdio)
│  │  └─ desktop/               datastore.js, migrate.js ฯลฯ — สำหรับ Windows Store edition (SQLite)
│  └─ test/                     node:test 17 ไฟล์ (api.test.js 621 บรรทัด ฯลฯ)
├─ frontend/
│  ├─ app/(app)/                pos, sales, inventory, customers, orders, purchasing, reports, settings/*, team, branches, warranty, dashboard
│  ├─ app/{login,onboarding,display,me/[token]}
│  ├─ components/               AppShell, AuthGate, ProductModal, ReturnPanel, StockAdjustModal, CameraScannerModal, pos/*, ui/*
│  ├─ hooks/                    useAuth, useBarcodeScanner, useProducts, useInvoices ...
│  └─ lib/                      api.ts (fetch wrapper), quote.ts (คำนวณราคาฝั่ง client), scanDetector.ts, print.ts, perm.ts, types.ts, locales/{en,es}.ts
├─ updater/server.js            service ที่ใช้ docker.sock อัปเดต container
├─ packaging/{windows-store,deb,tray}   ไม่เกี่ยวข้อง
├─ casaos/, scripts/, install.sh, Caddyfile
├─ docs/{API,CUSTOM_STORE,ROADMAP,SCANNER,SECURITY-AUDIT,...}.md
└─ docker-compose.yml, .env.example
```

ขนาดโดยประมาณ: backend `src` ~84 ไฟล์, frontend ~100 ไฟล์ (ราว 29k บรรทัดรวม locale ที่ซ้ำกัน 2×1,397 บรรทัด)

---

## 3. Database Models

SQLite เดียว ไม่มี enum จริง — ค่าสถานะ/บทบาทเป็น `String` ทั้งหมด (`role`, `paymentMethod`, `status` ฯลฯ) และ **เงินทุกช่องเป็น `Float`** (57 ช่องใน schema; ไม่มี `Decimal`)

### กลุ่มที่เกี่ยวข้องกับ POS โดยตรง

| กลุ่ม | Model | หมายเหตุสำคัญ |
|---|---|---|
| ผู้ใช้ | `User` | `role` (admin/cashier/franchisor), `permissions` (string คั่น comma), `maxDiscountPercent`, `tokenVersion` (บังคับ logout ทุกอุปกรณ์) |
| สินค้า | `Product` | `barcode` @unique (จำเป็น), `sku` @unique (optional), `sellingPrice`, `purchasePrice`, `taxRate`, `discountType/Value`, `stock` Float, `trackSerial`, `reorderPoint`, `supplierId` |
| สต็อก | **ไม่มีตาราง** — สต็อกคือ `Product.stock` (คอลัมน์เดียว) | ไม่มี StockMovement/ledger; ไม่มีประวัติการปรับสต็อก (ยกเว้น `SerialEvent` สำหรับ IMEI) |
| การขาย | `Invoice` | `invoiceNumber` @unique, ยอดทั้งหมด, `paymentMethod` (CASH/UPI/CARD), `amountPaid`, `changeDue`, `dueAmount`, `source` (POS/API), `externalRef`+`apiKeyId` (idempotency), `shiftId`, `cashierName` (**เก็บเป็น string ไม่ใช่ FK**), `paymentRef` @unique |
| | `InvoiceItem` | snapshot `name/price/costPrice/taxRate/total` ณ เวลาขาย |
| คืนสินค้า | `Return`, `ReturnItem` | จำกัดจำนวนคืนต่อ invoice item |
| ลูกค้า | `Customer` | `phone` @unique (จำเป็น), `totalDue` (ลูกหนี้), `creditBalance`, `loyaltyPoints`, `cardUid` |
| | `CustomerDuePayment` | ประวัติการชำระหนี้ |
| การชำระเงิน | **ไม่มีตาราง Payment แยก** — การชำระเงินเป็นคอลัมน์บน `Invoice` (วิธีเดียวต่อบิล, ไม่รองรับ split payment) | ถ้าต้องการชำระหลายวิธี/โอน/เช็ค/เครดิตเทอมค้าส่ง ต้องออกแบบใหม่ |
| กะ/ลิ้นชัก | `Shift`, `ShiftMovement` | เปิด/ปิดกะ, เงินทอน, pay in/out |
| ตั้งค่า | `ShopSettings` | ร้านเดียว/แถวเดียว (singleton) — ภาษี, ใบเสร็จ, printer, loyalty |
| การเชื่อมต่อ | `ApiKey`, `Integration`, `Order`, `OrderItem` | API key เก็บเฉพาะ SHA-256 hash |
| จัดซื้อ | `Supplier`, `PurchaseOrder`, `PurchaseOrderItem` | |
| Serial | `SerialUnit`, `SerialEvent` | IMEI/serial บันทึกตอนขาย |
| Multi-branch | `Branch`, `BranchStock`, `BranchDay`, `Transfer`, `TransferItem`, `AppliedTransfer` | ไม่เกี่ยวข้อง |
| อื่น ๆ | `TaxCode`, `PinCode`, `IfscCode`, `Announcement`, `VerifactuRecord` | ไม่เกี่ยวข้อง |

### สิ่งที่ **ไม่พบ**
- **Audit Log** — ไม่มี model; คำว่า "audit trail" ใน schema เป็นแค่คอมเมนต์อธิบายตาราง history เฉพาะกิจ (`CustomerDuePayment`, `ReturnItem`)
- **ตาราง Payment / Receipt แยก** — ใบเสร็จคือการ render จาก `Invoice` ทุกครั้ง ไม่มีการเก็บ receipt number / จำนวนครั้งที่พิมพ์ / พิมพ์ซ้ำ
- **Warehouse / Location / Price tier (ราคาปลีก-ส่ง)/ Unit conversion (หน่วยนับหลายระดับ เช่น ชิ้น-แพ็ค-ลัง)** — `Product.unit` เป็นแค่ string เดียว
- **Cashier FK** — `Invoice.cashierName` เป็น string ไม่ผูก `User.id`

### ผลกระทบต่อเป้าหมาย "POS Database ไม่เก็บสินค้า/สต็อกหลัก"
`InvoiceItem.productId` เป็น FK บังคับไปที่ `Product` และ `Product` มี FK ไปยัง `SerialUnit`, `ReturnItem`, `PurchaseOrderItem` ✅ **ตัดสินใจแล้ว (§0.2): ใช้ `Product` เป็น local cache** — FK ที่มีอยู่คงไว้ได้ แต่ความหมายของ `Product` เปลี่ยนเป็น "สำเนาจาก Warehouse" (ต้องเพิ่ม key อ้าง Warehouse, sync status, lastSyncedAt — ดู §13); `stock` ใน cache ใช้แสดง/กรองเท่านั้น ไม่ใช่ตัวตัดสินว่าขายได้ (ต้องจองผ่าน Warehouse API)

---

## 4. API Overview

Backend mount ใน `backend/src/server.js:97-124`. Auth ปกติ = cookie `nodedr_session` (httpOnly JWT HS256, อายุ 30 วัน)

| Prefix | ไฟล์ | หน้าที่ |
|---|---|---|
| `/api/auth` | routes/auth.js | status, register (ครั้งแรก), login, logout, me, change-password, CRUD users |
| `/api/products` | routes/products.js | list, `/barcode/:b`, `/scan/:code`, `/low-stock`, `/lookup` (ออนไลน์), import CSV/XLSX, POST/PUT/DELETE |
| `/api/invoices` | routes/invoices.js | `POST /` (checkout), list/search, summary, analytics, export.csv, `/:id` |
| `/api/returns` | routes/returns.js | คืนสินค้า (ต้องยืนยันรหัสผ่าน) |
| `/api/print` | routes/print.js | `/:id/receipt` (HTML), `/:id/pdf`, `/:id/usb` (ESC/POS), `/drawer`, `/label`, `/diagnostics`, `/test` |
| `/api/customers`, `/api/shifts`, `/api/payments`, `/api/reports`, `/api/purchasing`, `/api/settings`, `/api/masters`, `/api/orders` | — | ตามชื่อ |
| `/api/external/*` | routes/external.js | **API key (`nk_live_…`) + scope**: products:read, stock:write, bills:write/read, orders:write, warranty:read |
| `/mcp` | mcp/http.js | MCP สำหรับ AI agent (ขอบเขตเดียวกับ external) |
| `/api/hub`, `/api/sync`, `/api/verifactu`, `/api/update`, `/api/display`, `/api/public`, `/api/webhooks` | — | ไม่เกี่ยวข้องกับเป้าหมายนี้ |

รูปแบบ: validation ด้วย zod ใน route/lib → business logic ใน `lib/*` → error เป็น `{ error, code?, details? }`
Rate limit: global + login แยก (per-IP และ per-account) + external 120/นาที
ไม่มี OpenAPI spec (ยืนยันใน `AGENTS.md`/`AI_INTEGRATION_PROMPT.md`) — มี `docs/API.md`

---

## 5. Existing Sales Flow

| ขั้นตอน | สถานะ | หลักฐาน |
|---|---|---|
| ค้นหา / สแกน | ✅ | `hooks/useBarcodeScanner.ts` + `lib/scanDetector.ts` ดักที่ `window keydown` (capture phase): แยกการสแกนจากการพิมพ์ด้วยความเร็ว (avg ≤45ms/ตัว, ต่อท้ายด้วย Enter/Tab) → `GET /api/products/scan/:code` (ค้น `barcode` แล้วค้น `sku`) นอกจากนี้มีค้นด้วยชื่อ/บาร์โค้ด/หมวด (`GET /products?q=`, ใช้ `contains`), กล้องมือถือ (`CameraScannerModal`, zxing) |
| เพิ่มลงตะกร้า | ✅ | `pos/page.tsx` — cart เป็น `useState<CartItem[]>` เก็บใน memory เท่านั้น (**รีเฟรชหน้าแล้วหาย; ไม่พบ hold/park bill**) เช็ค stock ฝั่ง client ก่อนเพิ่ม (ยกเว้นเปิด `allowNegativeStock`) |
| ปรับจำนวน | ✅ | `setQuantity()` รองรับทศนิยม (3 ตำแหน่ง) |
| ปรับราคา | ⚠️ **ไม่พบ** | ไม่พบการ override ราคาต่อบรรทัดใน POS; ราคามาจาก `Product.sellingPrice` (+ส่วนลดประจำสินค้า) เท่านั้น server คำนวณราคาเองจาก DB ไม่รับราคาจาก client (`checkoutSchema` ไม่มี field price) → **ไม่รองรับราคาค้างส่ง/ต่อรอง/price tier** |
| ส่วนลด | ✅ | ส่วนลดต่อสินค้า (standing), ส่วนลดทั้งบิล % หรือ จำนวนเงิน, ตรวจเพดานต่อ user (`maxDiscountPercent`, `assertDiscountAllowed`) |
| คำนวณยอด | ✅ แต่ผูกกับ GST อินเดีย | `backend/src/lib/pricing.js` (`computeSale`) — **ราคาขายคือ MRP รวมภาษี** แล้วถอด GST ออกเพื่อแสดง CGST/SGST; ฝั่ง client มี `lib/quote.ts` คำนวณซ้ำเพื่อ preview (**logic ซ้ำ 2 ที่ ต้องแก้พร้อมกัน**); ยอดจริงใช้ฝั่ง server |
| รับชำระ | ⚠️ จำกัด | `paymentMethod` = CASH / UPI / CARD ได้ **วิธีเดียวต่อบิล**, `amountPaid`, `changeDue`; ชำระไม่ครบ → `dueAmount` ไปเป็นลูกหนี้ลูกค้า (`Customer.totalDue`); มี UPI QR, Stripe/Square terminal (ยังไม่ยืนยันกับ hardware ตาม `docs/ROADMAP.md`) |
| บันทึกการขาย | ✅ | `lib/checkout.js` `performCheckoutOnce()` ใน `prisma.$transaction`: โหลดสินค้า+ตรวจสต็อก → serial → ลูกค้า → `computeSale` → ตรวจสิทธิ์ส่วนลด → คืนสินค้าในบิลเดียวกัน → สร้าง `Invoice`+`InvoiceItem` → `moveStock` (decrement/increment) → อัปเดตยอดลูกค้า; เลขบิลมาจาก `tx.invoice.count()` (`nextInvoiceNumber`, line 87) |
| ประวัติการขาย | ✅ | `GET /api/invoices` (ค้นเลขบิล/ชื่อ/เบอร์), `/summary`, `/analytics`, `/export.csv`; หน้า `(app)/sales/page.tsx` |

**ข้อสังเกตเชิงเทคนิค**
- Idempotency มีเฉพาะบิลจาก API (`apiKeyId+externalRef`) — บิลจาก POS (browser) **ไม่มี idempotency key**; ถ้ากดซ้ำตอน timeout (client timeout 20s ใน `lib/api.ts`) อาจเกิดบิลซ้ำ (ยังไม่ยืนยันโดยการทดสอบ)
- การตัดสต็อกเกิดใน DB ของ POS เอง (`Product.stock`) — **ไม่มี concept การจองหรือส่งไป Warehouse**

---

## 6. Existing Inventory Flow

- **สินค้า**: CRUD ผ่าน `routes/products.js` (สิทธิ์ `inventory`), UI `inventory/page.tsx` + `ProductModal.tsx`, นำเข้า CSV/XLSX แบบ dry-run → commit (`lib/bulkImport.js`), รูปสินค้าเก็บเป็นไฟล์ใน `data/product-images/`
- **Barcode**: มี, `Product.barcode` จำเป็นและ unique; สร้าง/พิมพ์ label (`BarcodeCanvas`/jsbarcode, `routes/print.js /label` ออก ZPL/EPL)
- **SKU**: มี แต่ **optional** (`sku String? @unique`) — ใช้ลิงก์กับระบบภายนอกเท่านั้น; สินค้าไม่มี SKU จะ "มองไม่เห็น" ใน External API
- **ปรับสต็อก**: `PUT /products/:id` ส่ง `{stock}` (ค่า absolute, `StockAdjustModal.tsx`), `PATCH /api/external/products/:sku/stock` (`{delta}` หรือ `{set}` + idempotencyKey), รับของจาก PO, ตัดตอนขาย/คืน — **ทุกวิธีเขียนทับคอลัมน์เดียว ไม่มี movement history / เหตุผลการปรับ / ผู้ปรับ**
- **ปรับราคา**: แก้ `sellingPrice` ที่สินค้า (สิทธิ์ `inventory`) — **ไม่มีประวัติราคา**
- **สต็อกติดลบ**: ควบคุมด้วย `ShopSettings.allowNegativeStock` (`lib/stock.js`)
- **แจ้ง stock ออกภายนอก**: `lib/webhooks.js notifyStockChange()` ยิง webhook (HMAC) ไปยัง integration ที่ผูก SKU

### จุดที่ต้องเปลี่ยนเพื่อเชื่อม Warehouse API ภายนอก
| จุด | ไฟล์ | สิ่งที่ต้องทำ |
|---|---|---|
| ค้นหา/สแกนสินค้า | `routes/products.js` (`/scan/:code`, `GET /`, `/barcode/:b`) | เปลี่ยนจาก `prisma.product.find*` เป็น Warehouse client (หรืออ่าน cache) |
| โหลดสินค้า+ตรวจสต็อกตอนขาย | `lib/checkout.js` `loadSaleLines()` (line 178), `lib/stock.js` | ขอราคา/สต็อกจาก Warehouse; ตัดสินใจ "ใครคือ source of truth ของสต็อก" |
| ตัดสต็อก | `lib/checkout.js` `moveStock()` (line 313) | ส่งคำสั่งตัด/จองไป Warehouse แทน `product.update` — **ข้ามระบบ ไม่อยู่ใน DB transaction เดียวกัน** ต้องออกแบบ idempotency/compensation |
| คืนสินค้า | `lib/checkout.js collectReturns`, `routes/returns.js` | คืนสต็อกกลับ Warehouse |
| ปรับสต็อก/ราคา/CRUD สินค้า | `routes/products.js` (POST/PUT/DELETE/import), `ProductModal`, `StockAdjustModal`, `BulkImportPanel` | ถ้าสินค้าเป็นของ Warehouse → ปิด/ซ่อนฟังก์ชันเหล่านี้ใน POS |
| จัดซื้อ/Supplier/Reorder | `routes/purchasing.js`, หน้า purchasing | น่าจะเป็นของ Warehouse (ยังไม่ยืนยันกับผู้ใช้) |
| รายงานที่ใช้ `Product`/`costPrice` | `lib/reports.js` | มี raw SQL join `InvoiceItem`↔`Product`; ใช้ snapshot ใน `InvoiceItem` ได้ส่วนหนึ่ง |

---

## 7. Existing Printer Flow

มี **3 ทางที่ไม่เกี่ยวข้องกัน**:

1. **เบราว์เซอร์/HTML** — `GET /api/print/:id/receipt` สร้าง HTML (`lib/receipt.js`) → `frontend/lib/print.ts openReceiptPrint()` โหลดใส่ iframe ซ่อนแล้วเรียก `window.print()` ใช้ printer driver ของ OS บนเครื่อง Client — **ทำงานบนเครื่อง Client อยู่แล้ว**
2. **PDF** — `GET /api/print/:id/pdf` (pdfkit; layout receipt หรือ A4 invoice, `lib/pdf.js`, `pdfInvoice.js`)
3. **USB ESC/POS ตรง** — `POST /api/print/:id/usb` → `buildReceiptEscPos()` (`lib/escposReceipt.js`, รองรับ 58/80mm, เก็บ `usbPrinterWidth` ใน settings) → `sendRaw()` (`lib/escposUsb.js`) เขียนไป `/dev/usb/lp*` (usblp) หรือ libusb (`usb` npm) **จาก process ของ backend** — ใช้ได้เฉพาะเมื่อ printer เสียบกับ **เครื่อง server** (compose mount `/dev/bus/usb` + cgroup rules) ใช้ไม่ได้เมื่อ server อยู่คนละเครื่องกับ Client
   - มี cash drawer kick (`POST /print/drawer`), label ZPL/EPL
   - **Thermal printer: รองรับ (ESC/POS)** — protocol = raw ESC/POS bytes; รหัสภาษา: `toPrinterText()` ใน escposReceipt.js — **ตรวจแล้ว: code ปัจจุบันแปลงทุกตัวอักษรนอก ASCII เป็น `?` (ไม่รองรับไทย)** ส่วนความสามารถของเครื่องพิมพ์จริง **ยังไม่ได้ทดสอบ** (ดู §13.4)

### จุดที่ต้องปรับเพื่อรองรับ USB Printer ผ่าน Local Print Agent
- **ใช้ส่วนที่มีอยู่ซ้ำได้**: `buildReceiptEscPos()` ผลิต `Buffer` ESC/POS ที่ไม่ผูกกับฮาร์ดแวร์ — แยกออกมาได้
- **เพิ่ม endpoint**: ให้ backend คืน ESC/POS bytes (เช่น base64) แทน `sendRaw()` เช่น `GET /api/print/:id/escpos`
- **เพิ่ม Local Print Agent** (โปรเจกต์ใหม่ รันบนเครื่อง Client, listen `127.0.0.1`) รับ bytes แล้วส่งไป USB printer (Windows spooler RAW / libusb)
- **ฝั่ง Frontend**: `pos/page.tsx` ราว line 276-295 (auto-print) และ `components/ReceiptActions.tsx` — เปลี่ยน `api.post('/print/:id/usb')` เป็น "ดึง bytes → `fetch('http://127.0.0.1:<port>/print')`"
- **ข้อจำกัดเบราว์เซอร์ที่ต้องแก้**: หน้าเว็บบน `https://` เรียก `http://127.0.0.1` ได้ (localhost ถือเป็น potentially trustworthy) แต่ Chrome มี Private Network Access/CORS preflight → Agent ต้องตอบ CORS + `Access-Control-Allow-Private-Network` และควรมี token/pairing กันเว็บอื่นสั่งพิมพ์ ต้องทดสอบกับ Chrome เวอร์ชันที่ใช้จริง **(ยังไม่ยืนยัน)**
- **ตั้งค่าเครื่องพิมพ์ต่อ Client**: ปัจจุบัน `autoPrintMethod`/`usbPrinterWidth` อยู่ใน `ShopSettings` (ค่าเดียวทั้งร้าน) — หลาย counter/หลายเครื่องพิมพ์ต้องย้ายเป็น per-client (localStorage) หรือ per-terminal
- ควรลบ/ปิด `usb` npm package และ `device_cgroup_rules`/`/dev/bus/usb` mount ออกจาก compose เมื่อไม่ใช้ server-side USB

---

## 8. Features ที่นำกลับมาใช้ได้

| Feature | ไฟล์หลัก | เหตุผล |
|---|---|---|
| Keyboard-wedge scanner detection | `frontend/lib/scanDetector.ts`, `hooks/useBarcodeScanner.ts` (+ test) | ตรงกับ requirement; ทดสอบแล้วในโปรเจกต์ |
| โครง POS UI (cart, ค้นหา, ลูกค้า, ชำระเงิน) | `pos/page.tsx`, `lib/quote.ts` | ใช้เป็นฐานได้ แต่ไฟล์ใหญ่ (895 บรรทัด) ควรแยก |
| Checkout แบบ transaction + คืนสินค้า + ลูกหนี้ | `lib/checkout.js`, `routes/returns.js` | แกนธุรกิจที่ผ่านการออกแบบมาดี (แต่ต้องแก้ส่วนสต็อก) |
| Auth: JWT httpOnly cookie, bcrypt, rate-limit, `tokenVersion`, password re-confirm สำหรับ action เสี่ยง | `middleware/auth.js`, `routes/auth.js` | ใช้ต่อได้ |
| Role + permission + เพดานส่วนลด | `auth.js` (`PERMISSIONS`), `frontend/lib/perm.ts`, `settings/UsersPanel.tsx` | ใช้ต่อได้ (ดูหัวข้อ 9 เรื่องปรับ) |
| Shift / ลิ้นชัก / pay in-out | `routes/shifts.js` | เหมาะกับการเงินหน้าร้าน |
| ESC/POS builder (58/80mm), drawer kick | `lib/escposReceipt.js` | ใช้เป็นฐานสร้าง bytes ให้ Print Agent |
| ใบเสร็จ HTML/PDF, ใบกำกับ A4 | `lib/receipt.js`, `lib/pdf*.js` | ใช้เป็น fallback |
| Reports / dashboard / export CSV | `lib/reports.js`, `routes/reports.js`, `ReportsCharts` | ใช้ได้หลังแก้ SQL |
| Bulk import CSV/XLSX + dry-run | `lib/bulkImport.js` | ใช้กับ master data ลูกค้า/ราคา ได้ |
| i18n framework | `lib/i18n.ts`, `locales/` | **ไม่มีภาษาไทย** — ต้องเพิ่ม `th.ts` (ไม่ใช่ rewrite) |
| External API + API key + webhook HMAC | `routes/external.js`, `lib/apiKey.js`, `lib/webhooks.js` | ใช้เป็นต้นแบบรูปแบบ client/key ได้ |
| Test suite (node:test) | `backend/test/*` | ฐาน regression — แต่ผูกกับ SQLite (ดู helpers.js) |

---

## 9. Features ที่ต้องแก้ไข

| # | หัวข้อ | รายละเอียด | ไฟล์ |
|---|---|---|---|
| 1 | **SQLite → PostgreSQL** | เปลี่ยน `provider`, ใช้ `@prisma/adapter-pg`, ลบ PRAGMA/WAL, เขียน migration ใหม่ทั้งชุด (migration เดิม 21 ไฟล์เป็น SQLite SQL — แนะนำสร้าง baseline ใหม่จาก schema เพราะ DB ยังว่าง) | `schema.prisma`, `prisma.config.js`, `lib/prisma.js`, `migrations/` |
| 2 | **Raw SQL 8 จุด** | ใช้ชื่อคอลัมน์/ฟังก์ชันแบบ SQLite (เช่น `SELECT i.createdAt ... FROM InvoiceItem`) — PostgreSQL ต้อง quote ชื่อ camelCase และต่าง dialect ของวันที่/ aggregate | `lib/reports.js` (6 จุด), `lib/sync.js:47`, `routes/purchasing.js:66` |
| 3 | ✅ **ชนิดเงิน `Float` → `Decimal`** (ตัดสินใจแล้ว; รายละเอียด §13.2) | ปัจจุบันใช้ Float + `round2()` ในโค้ด เสี่ยงปัดเศษผิดสะสมเมื่อเป็นค้าส่ง/ยอดใหญ่; ผลกระทบครอบคลุม pricing/checkout/reports/frontend types | `schema.prisma`, `lib/pricing.js`, `lib/checkout.js` |
| 4 | **ค้นหาแบบ case-insensitive** | Prisma `contains` บน SQLite ไม่แยกตัวพิมพ์เล็กใหญ่ (สำหรับ ASCII) แต่บน PostgreSQL แยก → ต้องใส่ `mode: 'insensitive'` (หรือ index `pg_trgm`) | `routes/products.js:118`, `customers.js:23`, `invoices.js:46`, `external.js:67` |
| 5 | ✅ **Products/Stock: Product Cache + จองสต็อกผ่าน Warehouse API, Block เมื่อ API ล่ม** (§0.2) | ดูหัวข้อ 6 และ §13.1 | `checkout.js`, `products.js`, `stock.js`, `returns.js` |
| 6 | ✅ **ภาษี: ลบ GST อินเดีย** (§0.5) แต่ **คอลัมน์ `taxRate/taxAmount` เป็นโครงสร้างภาษีทั่วไปที่ต้องคงไว้ใช้กับ VAT** — ดู §13.3 | pricing ผูกกับ GST อินเดีย (ราคา MRP รวมภาษี, CGST/SGST, HSN, GSTIN, PAN, UPI, IFSC/PIN) — ต้องปรับเป็น VAT ไทย (7%, รวม/แยก VAT, เลขผู้เสียภาษี 13 หลัก) และต้อง**คงโมดูลคำนวณฝั่ง client กับ server ให้ตรงกัน** | `lib/pricing.js`, `frontend/lib/quote.ts`, `ShopSettings`, `receipt.js` |
| 7 | **เลขที่บิล** | `count()+1` ใน transaction — เสี่ยงซ้ำเมื่อ concurrent บน PostgreSQL (SQLite ที่ serialize writer ซ่อนปัญหานี้อยู่) → ใช้ sequence/ตารางตัวนับ | `lib/checkout.js:87` |
| 8 | **Concurrency ของสต็อก** | โค้ดอ่านสต็อกแล้วเช็คใน transaction แล้วค่อย decrement — บน PostgreSQL (READ COMMITTED) ต้องใช้ `UPDATE ... WHERE stock >= n` หรือ row lock | `checkout.js` `loadSaleLines`/`moveStock` |
| 9 | **Role/Permission** | มี admin / cashier + permission 7 ตัว แต่ **permission เป็น string คั่น comma** และ role เป็น string; ไม่มีสิทธิ์ละเอียดระดับ void bill / ดูราคาทุน / ราคาส่ง / ปิดกะ; ควรทำ role→permission mapping ที่ชัดเจน (ยกระดับโดยไม่ rewrite) | `middleware/auth.js`, `schema.prisma User`, `frontend/lib/perm.ts` |
| 10 | **Session/Auth สำหรับใช้ภายในองค์กร** | JWT 30 วัน, secret ถูกสร้างเองและเก็บเป็นไฟล์ (`data/.jwt-secret`); เปิดให้ `register` ผู้ใช้แรกผ่านหน้า onboarding (`/api/auth/register`); `COOKIE_SECURE=false` เป็นค่าเริ่มต้น | `routes/auth.js`, `lib/secret.js`, `.env.example` |
| 11 | **UI ภาษา** | locale มีแค่ en/es → เพิ่มไทย; `lib/enumLabels.ts` | `frontend/lib/locales/` |
| 12 | **Docker Compose** | ดูหัวข้อ Deployment ด้านล่าง | `docker-compose.yml` |
| 13 | **Printing** | ดูหัวข้อ 7 | — |

### Deployment — สิ่งที่ต้องเปลี่ยน
- **Services ปัจจุบัน**: `backend`, `frontend`, `updater` (รันตลอด), `caddy` (profile `https`), `cloudflared-quick`/`cloudflared` (profiles)
- **ต้องเพิ่ม**: service `postgres` (+ volume, healthcheck, `depends_on: condition: service_healthy`), `DATABASE_URL=postgresql://...` จาก `.env` (ปัจจุบัน hard-code `file:/app/data/pos.db`), ลบ volume `/dev/bus/usb` + `device_cgroup_rules`
- **ต้องลบ/ปิดเพื่อความปลอดภัย**: `updater` (mount `/var/run/docker.sock` = สิทธิ์ root บน host; token เริ่มต้นเป็นค่าตายตัว `nodedr-pos-updater`), `cloudflared*` ถ้าไม่ต้องการเปิดออก internet
- **Image**: compose อ้าง `ghcr.io/raktim94/nodedr-pos-*` (ของผู้พัฒนาเดิม) → เปลี่ยนเป็น build จาก source/registry ของบริษัท
- **Browser ภายในบริษัท**: `FRONTEND_ORIGIN` ต้องเป็น URL ที่ผู้ใช้เปิดจริง (backend ใช้ใน CORS); `COOKIE_SECURE=true` + reverse proxy HTTPS (Caddy `tls internal` มีให้แล้ว หรือใช้ cert ของบริษัท); ต้องเปิดพอร์ตบน LAN; `TRUST_PROXY_HOPS` ต้องตรงกับจำนวน proxy จริง (กระทบ rate-limit รายเครื่อง)
- **Backup**: ปัจจุบันไม่มี — ต้องเพิ่ม `pg_dump` ตามรอบ
- Dockerfile backend: ลบ `python3 make g++ eudev-dev libusb-dev` และ `better-sqlite3`/`usb` เมื่อเลิกใช้

---

## 10. Features ที่ต้องพัฒนาเพิ่ม

1. **Warehouse API client** (backend module เดียว) + **Mock Warehouse API** สำหรับ dev/test + **Product sync job** + กลไกจอง/ยืนยัน/ปล่อยสต็อก — contract ต้องออกแบบร่วมกับทีม Warehouse (**ยังไม่มี spec; เอกสารนี้ไม่กำหนด endpoint/schema**) นโยบายเมื่อ API ล่ม = Block การยืนยันขาย (§0.2) จึงไม่ต้องทำ offline queue สำหรับการขาย
2. **Local Print Agent** (โปรเจกต์ใหม่ รันบนเครื่อง Client) + endpoint คืน ESC/POS bytes + หน้าตั้งค่าเครื่องพิมพ์ต่อ Client + pairing/token
3. **Audit Log** (model + middleware): login/logout, void/คืนสินค้า, ส่วนลด, ปรับราคา/สต็อก, เปลี่ยนสิทธิ์, พิมพ์ซ้ำใบเสร็จ — **ไม่พบของเดิมเลย**
4. **ราคาขายปลีก/ขายส่ง** (price tier ต่อสินค้าหรือต่อกลุ่มลูกค้า, ราคาตามจำนวน) และ **override ราคาต่อบรรทัดพร้อมสิทธิ์/เหตุผล** — ไม่พบของเดิม
5. **ชำระเงินหลายวิธีต่อบิล (split payment) + ตาราง `Payment`** (เงินสด/โอน/บัตร/เช็ค/เครดิตเทอม) — ปัจจุบันวิธีเดียวต่อบิล
6. **ลูกค้าค้าส่ง**: เครดิตเทอม/วงเงิน/ใบแจ้งหนี้ (มี `totalDue` + `CustomerDuePayment` เป็นฐานได้), ชื่อบริษัท/เลขผู้เสียภาษี/สาขา, ใบกำกับภาษีเต็มรูป (ปัจจุบันมีใบ A4 แบบอินเดีย)
7. **VAT ไทย + ใบกำกับภาษี/ใบเสร็จรับเงิน** ตามข้อกำหนด (ยังไม่ได้ตรวจกฎหมาย/ข้อกำหนดของบริษัท — ต้องรับ requirement จากฝ่ายบัญชี)
8. **Void / ยกเลิกบิล** (ปัจจุบันมีแต่ "คืนสินค้า" — **ไม่พบ void invoice**), **hold / park bill** (cart หายเมื่อรีเฟรช)
9. **Idempotency key สำหรับ checkout จาก browser** (กันบิลซ้ำเมื่อ retry)
10. **ภาษาไทย** + ฟอนต์/codepage ใบเสร็จไทย (ต้องทดสอบกับเครื่องพิมพ์จริง)
11. **Backup/Restore PostgreSQL**, health check, logging แบบมีโครงสร้าง
12. **ความสัมพันธ์ Cashier→User (FK)** และ terminal/counter id บนบิล
13. (ถ้าต้องการ) role ใหม่ เช่น "คลัง", "บัญชี", "ผู้จัดการสาขา"

---

## 11. Technical Risks

| ระดับ | ความเสี่ยง | รายละเอียด |
|---|---|---|
| 🔴 สูง | **สต็อกอยู่นอกระบบ POS** | การตัด/คืนสต็อกข้ามระบบไม่อยู่ใน DB transaction เดียวกัน → ขายแล้วตัดไม่สำเร็จ/ตัดซ้ำ; ต้องออกแบบ idempotency + outbox/reconcile ก่อนเขียนโค้ด |
| 🟠 กลาง | **Product Cache ล้าสมัย / ถูกแก้ใน POS** | ตัดสินใจ cache แล้ว (§0.2) — ความเสี่ยงคือ cache ราคา/สต็อกไม่ตรง Warehouse และฟังก์ชันแก้สินค้าใน POS ที่ยังเขียนลง `Product` ได้; ต้องปิด write path เหล่านั้นและกำหนดว่าราคาขายใช้ค่าจาก cache หรือจาก Warehouse ตอนจอง |
| 🔴 สูง | **Warehouse API ยังไม่มี spec** | ต้อง Block การขายเมื่อ API ไม่พร้อม → ความพร้อมของ Warehouse กลายเป็น availability ของหน้าร้านโดยตรง; ต้องตกลง SLA, timeout, idempotency key, การปล่อยการจองที่ค้าง (reservation expiry) กับทีม Warehouse |
| 🔴 สูง | **Float → Decimal กระทบทั้ง stack** | ตัดสินใจแล้ว (§0.3) แต่ Prisma Decimal คืน object (Decimal.js) ที่ serialize เป็น string ใน JSON → ชนิดฝั่ง frontend (`lib/types.ts`, `quote.ts`) และ `round2` 12 ไฟล์ backend ต้องแก้พร้อมกัน ดู §13.2 |
| 🟠 กลาง | **การลบ feature พันกับ code ที่ใช้ร่วม** | Verifactu ถูกเรียกใน checkout/returns/external/print/receipt; ภาษี GST ปนอยู่ใน pricing และ receipt/PDF ดู §13.3 — ลบแบบเป็นขั้นและมี test คุม |
| 🟠 กลาง | **Raw SQL / พฤติกรรม SQLite ที่ซ่อนอยู่** | 8 จุด raw SQL + `contains` case-insensitive + การ serialize writer ของ SQLite ที่ทำให้ `count()+1` และการเช็คสต็อกดูปลอดภัยอยู่ |
| 🟠 กลาง | **Local Print Agent กับ Chrome** | CORS / Private Network Access / mixed content / การจับคู่ Agent กับเว็บ — ต้องทำ prototype ก่อน; และแต่ละเครื่อง Client ต้องติดตั้ง Agent + ไดรเวอร์ |
| 🟠 กลาง | **Codebase กว้างเกินความต้องการ** | feature จำนวนมากที่ไม่ใช้ (Verifactu, hub sync, GST อินเดีย ฯลฯ) เพิ่มภาระ maintenance/test และเพิ่ม attack surface; ต้องตัดสินใจว่าจะ "ปิดใช้" หรือ "ลบ" (ลบ = diff ใหญ่, ปิด = โค้ดตายค้าง) |
| 🟠 กลาง | **`updater` + docker.sock** | ให้สิทธิ์ root บน host และ token เริ่มต้นตายตัว — ไม่ควรเปิดในระบบองค์กร |
| 🟠 กลาง | **Frontend ไฟล์ใหญ่/state รวม** | `pos/page.tsx` 895 บรรทัด, logic คำนวณซ้ำใน `quote.ts` กับ `pricing.js` — แก้แล้วเสี่ยงยอดไม่ตรงกัน |
| 🟡 ต่ำ-กลาง | **License: AGPL-3.0 (+ มี COMMERCIAL-LICENSE.md)** | ใช้ภายในบริษัทมักไม่ติดปัญหา แต่ถ้าให้ผู้ใช้ภายนอกเข้าถึงระบบผ่านเครือข่าย ต้องเปิดซอร์สส่วนที่แก้ไข — **ควรให้ฝ่ายกฎหมายตรวจสอบ** (ผมไม่ได้ให้คำแนะนำทางกฎหมาย) |
| 🟡 ต่ำ-กลาง | **Next.js 16 / Prisma 7 / TS 7 / ESLint 10 เป็นเวอร์ชันใหม่** | `frontend/CLAUDE.md` เตือนว่า Next.js เวอร์ชันนี้มี breaking change ให้อ่าน `node_modules/next/dist/docs/` ก่อนเขียนโค้ด; ยังไม่ได้ install จึงยังไม่ได้ตรวจ |
| 🟡 ต่ำ-กลาง | **Test ผูกกับ SQLite** | `backend/test/helpers.js` / `desktop.*` — ต้องปรับให้รันกับ PostgreSQL (test DB) ; ยังไม่ได้รัน test จึงไม่ทราบสถานะปัจจุบัน |
| 🟡 ต่ำ | **Hardware ที่ docs ระบุเองว่า "ยังไม่ทดสอบกับอุปกรณ์จริง"** | cash drawer, label printer, Stripe/Square terminal, ตาชั่ง (`docs/ROADMAP.md`) |
| ℹ️ | **ไม่ได้ตรวจ** | ความสอดคล้องของ UI ทุกหน้า, ประสิทธิภาพ, การจัดการอักษรไทยในใบเสร็จ, ผล `npm audit`, สถานะ CI |

---

## 12. Recommended Development Roadmap

**Phase 0 — ตัดสินใจก่อนเริ่ม (ไม่มีโค้ด)**
- ✅ ตัดสินใจแล้ว: Product Cache, Warehouse เป็นเจ้าของสต็อก, Block ขายเมื่อ API ล่ม, Decimal, ลบ Verifactu/Hub/GST อินเดีย, ภาษาไทย
- ⏳ ยังค้าง: **API contract กับ Warehouse** (ออกแบบร่วมกัน; ใช้ Mock ไปก่อน) — ดูคำถามเปิดใน §13.5
- รับ requirement ภาษี (VAT/ใบกำกับภาษี), ราคาปลีก/ส่ง, ชำระเงิน, role ที่ต้องการ
- รัน baseline: install + `npm test` ที่ branch ใหม่ เพื่อรู้สถานะเริ่มต้น

**Phase 1 — ฐานข้อมูล PostgreSQL + Docker**
- schema → `postgresql`, adapter `pg`, baseline migration ใหม่, แก้ raw SQL 8 จุด, `mode: 'insensitive'`
- ตัดสินใจเรื่อง `Decimal` ทำพร้อมกันตอนนี้ (ถูกที่สุด)
- compose: เพิ่ม `postgres`, ลบ updater/cloudflared/USB mount, ตั้ง env, HTTPS ภายใน, backup
- แก้เลขบิลเป็น sequence, แก้ test helper ให้รันกับ PostgreSQL

**Phase 2 — Auth / Role / Audit Log**
- map role→permission, เพิ่ม permission ที่ขาด, cashier FK + terminal id
- Audit Log model + hook ที่ checkout/return/discount/user/setting
- ปิด `register` สาธารณะ หลังสร้าง admin คนแรก, ปรับอายุ session

**Phase 3 — Warehouse integration**
- `lib/warehouse/*` client เดียว (timeout/retry/circuit breaker), แก้ `loadSaleLines`, `moveStock`, `returns`, `/products/*`
- outbox + reconcile สำหรับตัดสต็อก, ซ่อนเมนูจัดการสินค้า/สต็อกใน UI
- ทดสอบด้วย mock Warehouse server

**Phase 4 — Sales flow สำหรับปลีก/ส่ง**
- price tier + override ราคาพร้อมสิทธิ์, split payment + `Payment` table, ลูกค้าค้าส่ง/เครดิตเทอม, void bill, hold bill, idempotency key
- VAT ไทย + แก้ `pricing.js` และ `quote.ts` พร้อมกัน + test คู่กัน

**Phase 5 — Receipt & Local Print Agent**
- prototype Agent + ทดสอบ Chrome (PNA/CORS) ตั้งแต่ต้นของ phase นี้
- endpoint ESC/POS bytes, หน้า config ต่อ Client, รองรับภาษาไทยบนเครื่องพิมพ์จริง, ใบกำกับภาษี

**Phase 6 — Thai UI, Reports, Hardening**
- `th.ts`, รายงานตามที่บัญชีต้องการ, ทดสอบโหลด (concurrent checkout), security review, ลบโค้ดตาย, เอกสาร deploy/backup/runbook

---

## 13. Phase 1.1 — Database Assessment (ตาม Architecture Decisions §0)

> ประเมินจาก `schema.prisma`, `lib/*`, `routes/*` ด้วยการอ่านและ grep ระดับ keyword — **รายการ dependency ด้านล่างเป็น "จุดที่ต้องตรวจ" ไม่ใช่รายการแก้ไขที่ยืนยันแล้ว** ต้องไล่ import จริงก่อนลบ ยังไม่ได้รัน test/ติดตั้ง package

### 13.1 Product Cache (ผลต่อ schema)
สิ่งที่ `Product` มีแล้ว: `barcode` @unique, `sku` @unique (nullable), ชื่อ/หมวด/หน่วย/ราคา/stock, `updatedAt`
สิ่งที่ **ไม่พบ / ต้องเพิ่ม (ข้อเสนอเพื่อพิจารณา — ยังไม่ได้ออกแบบจริง)**
- key อ้างสินค้าใน Warehouse (ชนิดข้อมูลขึ้นกับ contract ที่ยังไม่มี) และ unique constraint
- `syncStatus`, `lastSyncedAt` (ตาม §0.2), อาจรวม error ล่าสุด/เวอร์ชันข้อมูลต้นทาง
- ตาราง/บันทึกการ sync (run log) และ **การจองสต็อก** ต่อบิล (reservation id จาก Warehouse + สถานะ) — ต้องผูก `Invoice` เพื่อ reconcile และ idempotency
- `sku` ปัจจุบัน optional → ถ้า Warehouse ถือว่า SKU เป็นกุญแจหลัก ควรเป็น required (รอยืนยัน)
- ฟิลด์ที่ POS เป็นเจ้าของเอง (ถ้ามี) ต้องแยกจากฟิลด์ที่ sync ทับ — ยังไม่ได้กำหนดว่ามีหรือไม่ (เช่น ราคาขายส่ง, ส่วนลดประจำสินค้า `discountType/Value`)
- ฟิลด์ที่เกี่ยวกับ stock/จัดซื้อใน POS ที่จะขัดกับ "Warehouse เป็นเจ้าของ": `Product.stock`, `reorderPoint`, `supplierId`, `PurchaseOrder*`, `Supplier`, `SerialUnit` — ต้องตัดสินว่าย้ายไป Warehouse/ตัดออก/คงไว้
- Write path ที่ต้องปิดหรือเปลี่ยนเป็น read-only: `routes/products.js` (POST/PUT/DELETE/import), `moveStock()` ใน `checkout.js`, `PATCH /external/products/:sku/stock`, `lib/bulkImport.js`

### 13.2 Float → Decimal
- ฟิลด์ `Float` ใน schema **57 ช่อง / 19 model** (Invoice 15, Product 6, InvoiceItem 6, Shift 4 ฯลฯ) แบ่งเป็น: จำนวนเงิน, **อัตรา (%)** (`taxRate`, `discountValue`, `maxDiscountPercent`, `pointsPerUnit`, `pointValue`), **ปริมาณ** (`quantity`, `stock`, `receivedQty` — ทศนิยมสำหรับของชั่ง), และ **อัตราแลกเปลี่ยน** (`payRate`) — สี่กลุ่มนี้ต้องการ precision/scale **ต่างกัน** จึงไม่ควรใช้ NUMERIC ขนาดเดียวทั้งหมด
- **ข้อเสนอเพื่อพิจารณา (ยังไม่ยืนยัน — ต้องให้ฝ่ายบัญชี/เจ้าของระบบตัดสิน):** เงิน `NUMERIC(14,2)` หรือสูงกว่า, ราคาต่อหน่วย/ต้นทุนอาจต้อง 4 ตำแหน่ง (ถ้ามีราคาส่งตามน้ำหนัก/ปริมาณ), ปริมาณ `NUMERIC(14,3)`, อัตรา % `NUMERIC(7,4)`, อัตราแลกเปลี่ยน — ถ้าเลิกขายหลายสกุลเงินก็ตัดออกได้
- **ต้องกำหนดกฎการปัดเศษ** ก่อนแก้โค้ด: ปัดต่อบรรทัดหรือต่อบิล, วิธีปัด (half-up?), การกระจายส่วนลดทั้งบิลลงแต่ละบรรทัด (ปัจจุบัน `computeSale` ใช้ `round2` ต่อบรรทัด + หาร prorate), ผลต่างจาก rounding ไปอยู่บรรทัดใด — ปัจจุบันไม่มีเอกสารกฎนี้นอกจากคอมเมนต์ใน `pricing.js`
- **ผลกระทบ code:** `round2`/`Math.round`/`toFixed`/`Number()` ราว **204 จุด** ใน `backend/src` โดย `round2` อยู่ใน 12 ไฟล์ (`checkout`, `orders`, `pricing`, `reports`, `settlement`, `sync`, `routes/{customers,hub,invoices,purchasing,returns,shifts}`); Prisma Decimal คืน `Decimal` object → `JSON.stringify` เป็น string → `frontend/lib/types.ts` (ชนิด `number`), `lib/quote.ts` (คำนวณซ้ำฝั่ง client), `lib/settle.ts` ต้องปรับพร้อมกัน; ต้องเลือกไลบรารี decimal ฝั่ง frontend (**ยังไม่ได้เลือก/ไม่ได้ติดตั้ง**); `Customer.totalDue/creditBalance` ที่ใช้ `increment/decrement` ของ Prisma ใช้กับ Decimal ได้แต่ต้องทดสอบ
- **Raw SQL 8 จุด** (`reports.js` ×6, `sync.js:47`, `purchasing.js:66`) — aggregate บน NUMERIC คืนชนิดต่างจาก SQLite (Decimal/string) ต้องแปลงอย่างชัดเจน; `sync.js` จะถูกลบพร้อม Hub Sync
- **ข้อมูลเดิม:** DB ปัจจุบันเป็น SQLite — ไม่ทราบว่ามีข้อมูลจริงที่ต้อง migrate หรือไม่ (ยังไม่ยืนยัน; ถ้าเป็นระบบใหม่ใช้ baseline migration ใหม่ได้เลย)

### 13.3 ผลของการลบ feature (จุดที่ต้องตรวจ dependency)

**Verifactu** — ผูกลึกกับ flow ขาย/คืน/พิมพ์
- Code ล้วน: `lib/verifactu/*` (aeat, domain, service), `routes/verifactu.js`, `lib/region.js` (บางส่วน), `frontend/(app)/settings/VerifactuTab.tsx`, `frontend/lib/region.ts`
- **Hook เข้า flow หลัก (ต้องถอดอย่างระวัง):** `checkout.js:308,492` (`recordReturn`/`recordSale` ใน transaction), `routes/returns.js:116`, `routes/external.js:202` (`withQr`), `server.js:35,124` (`startSubmitter`, mount), และอ้างถึงใน `print.js`, `public.js`, `receipt.js`, `pdf.js`, `pdfInvoice.js`, `escposReceipt.js` (ข้อความ/QR/ภาษา)
- **DB:** model `VerifactuRecord` (`@@map("verifactu_records")`; `invoiceId Int?` เป็นแค่คอลัมน์+index **ไม่มี `@relation`** ตามที่อ่าน จึงลบ model ได้โดยไม่ต้องแก้ relation ของ `Invoice`) และฟิลด์ที่ขึ้นต้น `vf` ใน schema อีก 11 บรรทัด (ใน `ShopSettings`) ; env `VERIFACTU_*` ใน `docker-compose.yml`
- **Test:** `verifactu.{api,domain,service}.test.js` ลบได้ทั้งไฟล์; **`sessions.test.js` และ `region.test.js` มีการอ้างถึง** → แก้ ไม่ใช่ลบ
- **ระวัง:** `region.js` มีฟังก์ชันที่ใช้กับ feature อื่น (`supportsUpi`, `withCountryPrefix`) — ห้ามลบทั้งไฟล์โดยไม่ตรวจ

**Hub Sync (multi-branch / franchise)**
- Code ล้วน: `lib/sync.js`, `routes/hub.js`, `frontend/(app)/branches/page.tsx`, `settings/SyncTab.tsx`, `hooks/useSyncStatus.ts`
- **DB:** `Branch`, `BranchStock`, `BranchDay`, `Transfer`, `TransferItem`, `AppliedTransfer`; ฟิลด์ `sync*` ใน `ShopSettings` (4–5 ช่อง); role `franchisor` ใน `User.role`
- **Hook:** `server.js` (`startSync`, mount `/api/hub`, `/api/sync`), `middleware/auth.js` (ตรวจ `franchisor` อ่านอย่างเดียวจำกัดที่ `/api/hub` + `hasPerm`), `routes/auth.js`, `frontend/lib/perm.ts` (`isFranchisor`), `AppShell`, `dashboard/page.tsx`, `team/page.tsx`, `lib/enumLabels.ts`, `lib/types.ts`, `lib/queryKeys.ts`
- grep ยังพบคำว่า hub/branch/sync ในไฟล์ที่น่าจะ **ไม่เกี่ยวข้อง** (`apiKey.js`, `update.js`, `escposUsb.js`, `productLookup.js`, `masters.js`, `statuses.js`) — เป็นการจับคำทั่วไป ต้องไล่ดูจริง (`statuses.js` น่าจะมี TRANSFER_STATUS ที่ถูก `sync.js` ใช้)
- **Test:** ส่วนที่เกี่ยวข้องอยู่ใน `api.test.js` (ไฟล์ใหญ่ร่วมกับ feature อื่น — ต้องตัดเฉพาะ test case)

**Indian GST** — **ซับซ้อนที่สุด เพราะปนกับโครงสร้างภาษีทั่วไป**
- ไฟล์ที่พบคำที่เกี่ยวข้อง (gst/hsn/cgst/sgst/pan/ifsc/pincode/upi) มี **ราว 30 ไฟล์ backend และ 60+ ไฟล์ frontend** (ผล keyword รวมถึงคำที่ไม่เกี่ยว เช่น `upi`/`pan` ที่อาจติดในคำอื่น — ตัวเลขนี้เกินจริง)
- **ฟิลด์ที่เป็น "India-specific" (เป็นผู้ต้องลบ/เปลี่ยน):** `ShopSettings.gstNumber/panNumber/pincode/upiId`, `Product.hsn`, `Customer.gstin`, `Invoice.customerGstin`, `Supplier.gstin`, model `TaxCode` (HSN/SAC, `gstRate`), `PinCode`, `IfscCode`, `routes/masters.js` + `ReferenceDataTab`, `lib/upi.js`, `UpiQr`, `routes/payments.js` (UPI)
- **ฟิลด์ที่เป็น "โครงสร้างภาษีทั่วไป" (ไม่ควรลบ — ใช้กับ VAT ไทยต่อได้):** `Product.taxRate`, `InvoiceItem.taxRate/taxAmount`, `Invoice.taxAmount`, `ShopSettings.gstEnabled/defaultTaxRate` (ชื่อ `gst*` ควร rename เป็นกลาง) → **"ลบ GST อินเดีย" ≠ "ลบภาษี"** — ต้องคงการคำนวณภาษีและเปลี่ยนเป็นกฎ VAT ไทย (ยังไม่มี requirement ที่ยืนยัน: อัตรา, ราคารวม/แยก VAT, รูปแบบใบกำกับ)
- **`pricing.js` ถูกออกแบบเป็น "ราคา MRP รวมภาษี แล้วถอด GST" และมีเอกสารกฎหมายอินเดียในคอมเมนต์** — การคำนวณถอดภาษีออกจากราคารวมเป็นกลไกที่ใช้กับ VAT ไทยแบบราคารวม VAT ได้ แต่ต้องยืนยันว่าบริษัทใช้ราคารวมหรือแยก VAT
- UPI (QR ชำระเงินอินเดีย), `INR`/`Rs.` default, `HSN/SAC` อยู่ในกลุ่มอินเดียแต่ **ไม่ได้ระบุชัดในรายการลบของ §0.5** → ต้องถามยืนยัน (§13.5)
- `reports.js`/`GSTR-1 export` (ใน ROADMAP) น่าจะเป็นส่วนหนึ่งที่ต้องถอด — ยังไม่ได้เปิดอ่านรายละเอียด
- **Frontend:** `settings/page.tsx`, `FeaturesTab`, `ProductModal`, `inventory`, `customers`, `receipt` (`ReceiptHero`), `quote.ts` ต้องตรวจทุกที่ที่แสดง/กรอก GST

**ลำดับที่แนะนำสำหรับการลบ (เพื่อให้แต่ละขั้น build/test ผ่านได้):** (1) ตั้ง baseline test ก่อนแตะ → (2) Hub Sync (แยกตัวมากที่สุด) → (3) Verifactu (ถอด 3 hook แล้วลบ module) → (4) GST/UPI/masters (ทำร่วมกับการออกแบบ VAT ไทย ไม่ใช่ลบอย่างเดียว) — ทุกขั้นเป็น commit แยก; ลบ migration เดิมได้หลังตัดสินใจ baseline (§13.4)

### 13.4 PostgreSQL / Prisma
- ใช้ adapter `@prisma/adapter-pg` แทน `better-sqlite3` (**ยังไม่ได้ติดตั้ง**); ลบ PRAGMA ใน `lib/prisma.js`; `prisma.config.js` ใช้ URL แบบ postgres
- Migration เดิม 21 ไฟล์เป็น SQLite — **ข้อเสนอ:** ทิ้งแล้วสร้าง baseline ใหม่หลัง schema สุดท้ายนิ่ง (ถ้าไม่มีข้อมูลจริงต้องย้าย); `backend/src/desktop/*` (SQLite datastore ของ Windows Store) และ `packaging/windows-store` ไม่ใช้งาน → ต้องตัดสินใจลบ/แยก ไม่เช่นนั้น test `desktop.*` จะพัง
- ID ทั้ง 26 ตัวเป็น `Int autoincrement` — ใช้ต่อบน PostgreSQL ได้; เลขบิล `count()+1` (`checkout.js:87`) ต้องเปลี่ยนเป็น sequence/ตัวนับ (ยังไม่ได้ตรวจกฎเลขที่บิล/การรีเซ็ตรายปีของบริษัท)
- `String` ที่ทำหน้าที่ enum 23 จุด (role, paymentMethod, status ฯลฯ) — เปลี่ยนเป็น Prisma enum หรือ CHECK ได้ แต่ **ไม่ใช่ความจำเป็นของการย้าย**; permissions เป็น comma string
- **⚠️ ผลตรวจที่ขัดกับ §0.4 โดยตรง (อ่านจาก code ไม่ใช่การเดา):** (1) `escposReceipt.js` `toPrinterText()` ตัดทุกตัวอักษรนอก ASCII ทิ้ง (`replace(/[^\x20-\x7e]/g,'?')`) → **ปัจจุบันข้อความไทยบนใบเสร็จ ESC/POS จะกลายเป็น `?` ทั้งหมด** ไม่มีการเลือก code page/แปลง TIS-620/CP874 และไม่มี raster path; (2) `lib/pdf.js` ใช้ฟอนต์ Helvetica มาตรฐาน (ไม่มีไทย) → PDF ใบเสร็จ/ใบกำกับต้องฝังฟอนต์ไทย; (3) `lib/verifactu/qr.js` ถูก import โดย `escposReceipt.js`, `pdf.js`, `pdfInvoice.js`, `receipt.js` — ใช้วาด QR บนใบเสร็จ; ที่เห็น (escposReceipt.js:215) เป็น QR ของ Verifactu แต่ **ยังไม่ได้ยืนยันว่าทุกจุดเป็น Verifactu เท่านั้น** — ถ้าต้องการ QR อื่น (เช่น PromptPay) ให้แยกเป็น shared util ก่อนลบโฟลเดอร์ `lib/verifactu/`
- **ภาษาไทยใน DB (§0.4):** PostgreSQL รองรับ UTF-8 อยู่แล้ว — ต้องกำหนด encoding `UTF8` และ collation ตอนสร้าง DB (ยังไม่มีสคริปต์สร้าง DB ใน repo); การเรียงลำดับ/ค้นหาภาษาไทยต้องทดสอบ (`mode: 'insensitive'` ไม่เกี่ยวกับไทย แต่การค้นแบบ `contains` กับคำไทยที่ไม่มีเว้นวรรคทำงานเป็น substring ได้; การค้นแบบ fuzzy/ตัดคำไม่รองรับ — ยังไม่ได้ทดสอบ); ฟอนต์ PDF (`pdfkit`) ปัจจุบัน **ยังไม่ได้ตรวจว่ามีฟอนต์ไทยหรือไม่** → PDF/ใบเสร็จไทยต้องฝังฟอนต์
- Test: `backend/test/helpers.js` ต้องใช้ DB ทดสอบ PostgreSQL (ยังไม่ได้อ่านรายละเอียดว่าสร้าง DB อย่างไร)

### 13.5 คำถามเปิด (ต้องให้ผู้ตัดสินใจตอบก่อน Phase 1.2)
1. **UPI, HSN/SAC, PIN/IFSC master, สกุลเงิน INR/Rs.** รวมอยู่ในการลบ "Indian GST" หรือไม่ (ผมถือว่าใช่ แต่ไม่ได้ระบุ)
2. **ภาษี:** VAT 7% ราคารวมหรือแยก VAT? ต้องออกใบกำกับภาษีเต็มรูป/อย่างย่อ? (ต้องการ requirement จากบัญชี)
3. **precision/scale และกฎปัดเศษ** (§13.2) — ใครอนุมัติ
4. **มีข้อมูลจริงใน DB เดิมที่ต้อง migrate หรือไม่** (กำหนดว่าใช้ baseline ใหม่ได้ไหม)
5. **ขอบเขตสิ่งที่ POS ยังเป็นเจ้าของ:** Supplier/PO/reorder, SerialUnit/IMEI-warranty, ส่วนลดประจำสินค้า, ราคา tier — ย้ายไป Warehouse หรือคงใน POS
6. **Desktop/Windows Store/CasaOS/`updater`/Cloudflare/`packaging/*`** ลบหรือไม่ (นอกรายการ §0.5 แต่ขัดกับ deployment เป้าหมาย; ยังไม่ได้สั่งลบ)
7. **Warehouse API contract** — ใครเป็นเจ้าของ contract, เมื่อไรจะมี draft; ก่อนหน้านั้นใช้ Mock ที่ผมจะ **ไม่กำหนด** schema เอง จนกว่าจะมี draft ที่ตกลงร่วมกัน
8. **รุ่นเครื่องพิมพ์จริงและ Chrome ที่ใช้** (สำหรับทดสอบ Thai code page vs raster — ดู §7 ของเอกสารนี้; ยังไม่มีผลทดสอบ)

### 13.6 สรุปสถานะต่อ Phase 1.2 (ยังไม่เริ่ม)
Decisions §0 สอดคล้องกับ roadmap เดิมโดยไม่ต้องเปลี่ยนลำดับ Phase แต่ **ลำดับงานย่อยใน Phase 1 ควรเป็น:** baseline test → ลบ Hub Sync → ลบ Verifactu → ตัดสินใจ precision/ปัดเศษ → ย้าย PostgreSQL + Decimal พร้อมกัน → (GST→VAT ทำร่วมกับ Phase 4) เพราะการแก้ Decimal กับการลบ feature ที่แตะ `pricing/checkout` ซ้ำกันควรลดจำนวนรอบการแก้

---

## ภาคผนวก — ไฟล์สำคัญที่ควรเปิดอ่านในแต่ละ Phase

| Phase | ไฟล์ที่ควรเปิด |
|---|---|
| **0** | `PROJECT_CONTEXT.md`, `docs/API.md`, `docs/ROADMAP.md`, `LICENSE`/`COMMERCIAL-LICENSE.md`, `backend/package.json`, `frontend/package.json`, `frontend/CLAUDE.md` + `node_modules/next/dist/docs/` (หลัง install) |
| **1** | `backend/prisma/schema.prisma`, `backend/prisma.config.js`, `backend/src/lib/prisma.js`, `backend/src/lib/reports.js`, `backend/src/lib/sync.js` (line ~47), `backend/src/routes/purchasing.js` (line ~66), `backend/src/lib/checkout.js` (line 87 `nextInvoiceNumber`), `backend/test/helpers.js`, `backend/Dockerfile`, `docker-compose.yml`, `.env.example`, `backend/.env.example`, `Caddyfile`, `backend/src/server.js`, `backend/src/lib/{sync,region,upi}.js`, `backend/src/lib/verifactu/*`, `backend/src/routes/{hub,verifactu,masters,payments}.js`, `backend/src/desktop/*`, `backend/test/{sessions,region,verifactu.*}.test.js`, `frontend/lib/{types,quote,region}.ts` |
| **2** | `backend/src/middleware/auth.js`, `backend/src/routes/auth.js`, `backend/src/lib/secret.js`, `frontend/lib/perm.ts`, `frontend/lib/types.ts`, `frontend/hooks/useAuth.ts`, `frontend/components/AuthGate.tsx`, `frontend/app/(app)/settings/UsersPanel.tsx`, `frontend/app/onboarding/page.tsx` |
| **3** | `backend/src/lib/checkout.js`, `backend/src/lib/stock.js`, `backend/src/routes/products.js`, `backend/src/routes/returns.js`, `backend/src/routes/external.js` + `lib/webhooks.js` (เป็นตัวอย่างรูปแบบ), `backend/src/lib/productLookup.js`, `frontend/hooks/useProducts.ts`, `frontend/components/ProductModal.tsx`, `StockAdjustModal.tsx`, `BulkImportPanel.tsx`, `frontend/app/(app)/inventory/page.tsx` |
| **4** | `backend/src/lib/pricing.js`, `backend/src/lib/checkout.js`, `backend/src/lib/settlement.js`, `backend/src/routes/invoices.js`, `backend/src/routes/customers.js`, `backend/src/routes/shifts.js`, `frontend/lib/quote.ts`, `frontend/lib/settle.ts`, `frontend/app/(app)/pos/page.tsx`, `frontend/components/ReturnPanel.tsx`, `SettleDueModal.tsx`, `frontend/hooks/useBarcodeScanner.ts`, `frontend/lib/scanDetector.ts`, `frontend/app/(app)/sales/page.tsx` |
| **5** | `backend/src/routes/print.js`, `backend/src/lib/escposReceipt.js`, `backend/src/lib/escposUsb.js`, `backend/src/lib/receipt.js`, `backend/src/lib/pdf.js`, `backend/src/lib/pdfInvoice.js`, `frontend/lib/print.ts`, `frontend/components/ReceiptActions.tsx`, `ReceiptHero.tsx`, `frontend/app/(app)/settings/InvoiceTab.tsx`, `pos/page.tsx` (line ~270-300), `packaging/tray/` (เป็นตัวอย่างโปรแกรมเล็ก ๆ บนเครื่อง client — ยังไม่ได้อ่านรายละเอียด) |
| **6** | `frontend/lib/locales/en.ts` (โครง key), `frontend/lib/i18n.ts`, `frontend/components/I18nProvider.tsx`, `frontend/lib/enumLabels.ts`, `backend/src/lib/reports.js`, `frontend/app/(app)/reports/page.tsx`, `backend/test/api.test.js`, `docs/SECURITY-AUDIT.md` |
