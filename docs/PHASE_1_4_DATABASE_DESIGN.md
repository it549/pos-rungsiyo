# Phase 1.4 — Target Database Design (PostgreSQL) — Logical + Preliminary Physical

> สถานะ: **DESIGN เท่านั้น** — ไม่มี schema.prisma / migration / SQL ที่ถูกรันหรือแก้ใน Phase นี้
> ข้อมูลที่ไม่มีหลักฐานทำเครื่องหมาย **PENDING / UNKNOWN** (อ้าง Decision Register = DR, Warehouse Contract = WC, Target Architecture = TA)
> อ้างอิงของเดิม: `backend/prisma/schema.prisma` (Float 57 ฟิลด์/19 โมเดล — Phase 1.1 §13), `lib/checkout.js`, `lib/pricing.js`

## 0. หลักการออกแบบ
1. **POS DB เป็นเจ้าของ:** ผู้ใช้/สิทธิ์, การขาย, การชำระเงิน, ใบเสร็จ, ส่วนลด/การปรับราคา, Audit, Integration log, Idempotency (C-02)
2. **Warehouse เป็นเจ้าของ:** สินค้า master, สต็อก, reservation, การรับของ — POS เก็บเพียง **Product Cache** (C-04)
3. **Product Cache ≠ Stock Master:** ตารางสินค้าใน POS เก็บ `cached_stock_qty` + `cached_stock_as_of` (advisory) — **ห้ามมีโค้ดใด ๆ ใน POS เขียนค่านี้นอกจาก sync job** และห้ามใช้ตัดสินขาย (C-05). ชื่อคอลัมน์ต้องสื่อว่าเป็นสำเนา (ไม่ใช้ `stock` เฉย ๆ เหมือน `Product.stock` เดิม)
4. **เงินเป็น `numeric` เสมอ** (ไม่มี float) — C-14
5. **เก็บของเดิมที่จำเป็น:** ชื่อ model เดิม `Invoice`/`InvoiceItem` คงไว้เป็น Sale/SaleItem เชิงตรรกะ (ลดความเสี่ยง migrate โค้ด); `Supplier`, `PurchaseOrder`(+Item), `SerialUnit`, `SerialEvent` (ใช้เป็น Warranty/Claim), `Customer`, `Store/Shop settings` คงไว้ (C-18)
6. **ข้อมูล SQLite เดิมเป็นข้อมูลทดสอบ ไม่ย้ายเข้า PostgreSQL** (C-17); ไฟล์เดิมต้องไม่ถูกลบ
7. **ไม่ถือ DB transaction ข้ามการเรียก HTTP** (TA §Transaction Boundaries)

## 1. Convention
| หัวข้อ | ข้อเสนอ | สถานะ |
|---|---|---|
| PK | `id uuid` (default `gen_random_uuid()`), เฉพาะตารางอ้างอิงขนาดเล็ก (role, payment_method) ใช้ `smallint` ก็ได้ | PROPOSED |
| เวลา | `timestamptz` (UTC); `created_at`, `updated_at` ทุกตาราง | PROPOSED |
| เงิน (รวมบรรทัด/บิล/ชำระ) | `numeric(14,2)` | PROPOSED — scale ขั้นสุดท้ายรอ **C-10** (ฝ่ายบัญชีเป็นผู้กำหนดกฎ/วิธีปัดเศษ; เลขที่บิลดู P-04) |
| ราคาต่อหน่วย/ต้นทุน | `numeric(14,4)` | PROPOSED |
| จำนวน | `numeric(18,3)` | PROPOSED (P-03 หน่วยนับ) |
| อัตราภาษี/เปอร์เซ็นต์ | `numeric(7,4)` | PROPOSED |
| Enum | `text` + `CHECK` (หรือ PG enum) — เลือก CHECK เพื่อแก้ภายหลังง่ายกว่า | PROPOSED |
| Soft delete | เฉพาะ master (`is_active`); เอกสารขาย/ชำระ/audit **ห้ามลบ** | PROPOSED |
| Rounding | กฎปัดเศษ (ต่อบรรทัด vs ท้ายบิล, half-up) **ไม่ตัดสินที่นี่** — รอฝ่ายบัญชี (D-01/P-04); ระบบต้องเก็บทั้งค่า net/vat/gross ต่อบรรทัดและต่อบิล เพื่อให้ผลรวมตรวจสอบได้ | PENDING Accounting |
| Prisma | ใช้ `Decimal` (→ `numeric`), `@db.Uuid`, `@db.Timestamptz(6)` — **ยังไม่เขียน** | — |

---

## 2. ภาพรวมตาราง (Logical Model)

```
 users ─< user_roles >─ roles ─< role_permissions >─ permissions
   │
   ├─< sales >─< sale_items >─< sale_item_serials >── serial_units ─< serial_events (CLAIM = warranty)
   │      │            │
   │      │            └─< price_adjustments (override/discount ต่อบรรทัด)
   │      ├─< sale_discounts (ส่วนลดระดับบิล)
   │      ├─< payments >── payment_methods
   │      ├─ idempotency_records (client key)
   │      ├─< warehouse_integration_logs
   │      └─< warehouse_outbox (คำสั่ง confirm/release/reverse ที่รอส่ง)
   │
 products (CACHE) ─< product_barcodes
   ├── sync_runs / sync_state
   └── serial_units, warranty_terms
 suppliers ─< purchase_orders ─< purchase_order_items ─< (goods_receipt_refs จาก Warehouse)
 customers ─< sales
 audit_logs (append-only)         document_sequences (เลขเอกสาร)
```

---

## 3. รายละเอียดตาราง (Preliminary Physical)

> เครื่องหมาย: **PK** primary key · **FK** foreign key · **UQ** unique · **IX** index · **CK** check
> คอลัมน์ audit มาตรฐาน `created_at`, `updated_at` ไม่ระบุซ้ำในทุกตาราง

### 3.1 Users / Roles / Permissions
อ้างอิงเดิม: `User` (role admin/cashier/franchisor, `permissions` เป็น comma-string, `maxDiscountPercent`, `tokenVersion`, bcrypt) — middleware `auth.js`, `perm.ts`

| ตาราง | คอลัมน์สำคัญ | Key/Constraint |
|---|---|---|
| `users` | `id`, `username`, `display_name`, `password_hash` (bcrypt), `token_version int`, `is_active bool`, `max_discount_percent numeric(7,4)`, `max_price_override_percent numeric(7,4) NULL` (ใหม่; เพดานตาม D-03), `last_login_at` | PK id · UQ `lower(username)` · IX `is_active` |
| `roles` | `id`, `code` (ADMIN/MANAGER?/CASHIER/…), `name` | PK · UQ `code` — รายชื่อบทบาทจริง **PENDING (P-07)** |
| `permissions` | `id`, `code` (เช่น `sale.create`, `price.override`, `discount.apply`, `sale.void`, `refund.approve`, `inventory.view`, `purchasing.manage`, `report.view`, `settings.manage`, `reconcile.resolve`) | PK · UQ `code` |
| `role_permissions` | `role_id`, `permission_id` | PK (role_id, permission_id) · FK ทั้งสอง `ON DELETE CASCADE` |
| `user_roles` | `user_id`, `role_id` | PK (user_id, role_id) · FK |

หมายเหตุ: แทนที่ comma-string ด้วยตารางสิทธิ์ (Gap G-auth, 1.3). Session = JWT cookie เดิม (30 วัน + `token_version`) คงไว้; **ค่าอายุ session จริงสำหรับหน้าร้าน PENDING** (ไม่มีรหัสใน DR — OQ-02). Step-up `requirePasswordConfirm` คงไว้ใช้กับ override/void/refund. `franchisor` role ของเดิม **PENDING ว่าจะคงหรือไม่ (P-11)** — ห้ามลบก่อนอนุมัติ

### 3.2 Products (Cache) และ Product Barcodes
| ตาราง | คอลัมน์ | Key/Constraint |
|---|---|---|
| `products` (เดิมชื่อ `Product`) | `id uuid` (คงเป็น FK เป้าหมายของ `invoice_items` เดิม), `warehouse_product_id text NOT NULL`, `sku text`, `name`, `category`, `unit`, `price numeric(14,4)` (**สำเนาจาก Warehouse** หรือ POS-owned ตาม P-01), `vat_mode text CK(INCLUSIVE/EXCLUSIVE)`, `vat_rate numeric(7,4)`, `cost numeric(14,4) NULL` (เฉพาะถ้า Warehouse ส่ง — U-05), `track_serial bool`, `warranty_months int`, `is_active bool`, **`cached_stock_qty numeric(18,3) NULL`**, **`cached_stock_as_of timestamptz NULL`**, **`sync_status text CK(SYNCED/STALE/ERROR/DELETED_UPSTREAM/LOCAL_ONLY)`**, `last_synced_at`, `source_version text` (catalog_version/ETag), `source_updated_at` | PK id · **UQ `warehouse_product_id`** · UQ `sku` (partial: NOT NULL) · IX `lower(name)` (trigram `pg_trgm` สำหรับค้นหาไทย — ดู §6) · IX `sync_status` · IX `last_synced_at` |
| `product_barcodes` | `id`, `product_id FK`, `code text`, `kind text CK(MANUFACTURER/INTERNAL/OTHER)`, `is_primary bool`, `source text CK(WAREHOUSE/POS_LEGACY)` | PK · FK `product_id` · **UQ `code`** (ทั้งระบบ) · IX `product_id` · UQ partial (product_id) WHERE is_primary |
- **ย้ายจากของเดิม:** `Product.barcode` (unique, 1 ต่อสินค้า) → แยกเป็น `product_barcodes` (หลายบาร์โค้ดต่อสินค้า); รหัส EAN-13 ภายในที่ POS สร้างเอง (`generateEan13`, `ProductModal.tsx:172`) ต้องหยุดเมื่อ Warehouse เป็นผู้ออก (D-04) — **PENDING**
- **ห้ามโค้ดขายอ่านค่า `cached_stock_qty` เพื่อตัดสิน** — เป็นแค่ข้อมูลแสดงผล; ตัวตัดสินคือ reservation (WC §3.4)
- Product ที่หายจาก Warehouse (tombstone) → `sync_status=DELETED_UPSTREAM`, `is_active=false`, **ไม่ลบแถว** เพราะ `sale_items` ผูกอยู่
- ฟิลด์ที่ POS ไม่ควรแก้ได้: ทุกคอลัมน์ที่ sync มา (UI แก้ไขสินค้าเดิม — `ProductModal`/`routes/products.js` — ต้องถูกปิดหรือส่งต่อไป Warehouse; **PENDING**)

### 3.3 Sales / Sale Items
อ้างอิงเดิม: `Invoice`, `InvoiceItem` (`checkout.js performCheckoutOnce`, เลข `INV-YYYY-nnnnn` จาก `count()+1` — `checkout.js:87`)

**`sales`** (= `Invoice` เดิม + คอลัมน์ใหม่)
| คอลัมน์ | ชนิด | หมายเหตุ |
|---|---|---|
| `id` | uuid PK | |
| `sale_uuid` | uuid NOT NULL **UQ** | client สร้างตอนเริ่ม checkout — idempotency ของ POS (WC S6) |
| `invoice_number` | text NULL **UQ (partial NOT NULL)** | ออกเมื่อ `status=CONFIRMED` เท่านั้น จาก `document_sequences` — บิลที่ล้มเหลวไม่ทำให้เลขขาด (P-04: ต้องการ gap-free หรือไม่ — รอบัญชี) |
| `status` | text CK(`DRAFT`,`PENDING`,`CONFIRMED`,`FAILED`,`CANCELLED`) | C-07 |
| `stock_state` | text CK(`NONE`,`RESERVING`,`RESERVED`,`CONFIRMING`,`CONFIRMED`,`RELEASING`,`RELEASED`,`REVERSING`,`REVERSED`,`UNKNOWN`) | WC §6 |
| `failure_reason` | text NULL | เช่น `INSUFFICIENT_STOCK`, `FAILED_AFTER_PAYMENT`, `EXPIRED` |
| `warehouse_reservation_id` | text NULL | |
| `reservation_attempt` | int default 1 | |
| `reservation_expires_at` | timestamptz NULL | ค่าของ Warehouse |
| `catalog_version_at_reserve` | text NULL | |
| `terminal_id` | text/uuid FK `terminals` (ถ้ามี) | เครื่อง POS (2–5 เครื่อง) |
| `cashier_id` | uuid FK `users` NOT NULL | |
| `customer_id` | uuid FK `customers` NULL | |
| `vat_mode` | text CK(INCLUSIVE/EXCLUSIVE) | snapshot ระดับบิล |
| `subtotal_net`, `discount_total`, `vat_total`, `total_gross`, `rounding_adjustment` | numeric(14,2) | snapshot เพื่อตรวจสอบ |
| `amount_paid`, `change_due` | numeric(14,2) | ผลรวมจาก `payments` (cache; ค่าจริงอยู่ `payments`) |
| `price_rules_version` | text | เวอร์ชันของกฎคำนวณ ณ ตอนขาย (เผื่อกฎเปลี่ยน) |
| `confirmed_at`, `cancelled_at` | timestamptz NULL | |
| `version` | int default 0 | optimistic lock (กัน 2 เครื่องแก้พร้อมกัน) |
| `notes` | text | |

- Index: IX `(status, created_at)`; IX `(stock_state)` WHERE `stock_state IN ('RESERVING','CONFIRMING','RELEASING','REVERSING','UNKNOWN')` (partial — ใช้กับ recovery job); IX `(cashier_id, created_at)`; IX `(customer_id)`; IX `(created_at)`; IX `warehouse_reservation_id`
- CK ตัวอย่าง: `status='CONFIRMED' → invoice_number IS NOT NULL AND stock_state='CONFIRMED'` (บังคับกฎ "ห้ามแสดงว่าขายแล้วถ้า Warehouse ยังไม่ยืนยัน")

**`sale_items`** (= `InvoiceItem` เดิม)
| คอลัมน์ | ชนิด |
|---|---|
| `id` PK, `sale_id` FK→sales `ON DELETE RESTRICT`, `line_no int` | UQ `(sale_id, line_no)` |
| `product_id` FK→products (RESTRICT), `warehouse_product_id` text, `sku_snapshot`, `name_snapshot`, `barcode_scanned` | snapshot ป้องกันข้อมูลเปลี่ยนภายหลัง |
| `quantity numeric(18,3)` CK>0, `unit_price_list numeric(14,4)`, `unit_price_final numeric(14,4)` | list = ราคาตั้ง, final = หลัง override |
| `vat_rate numeric(7,4)`, `line_net`, `line_discount`, `line_vat`, `line_gross` numeric(14,2) | |
| `returned_quantity numeric(18,3) default 0` CK(≤quantity) | |
- IX `sale_id`, IX `product_id`

**`sale_item_serials`**: `sale_item_id FK`, `serial_unit_id FK`; PK(sale_item_id, serial_unit_id) — แทนการเก็บ serial เป็น array เดิม (ตรวจ mapping กับ `SerialUnit` เดิมตอน implement)

### 3.4 Payments / Payment Methods
ของเดิม: ไม่มีตาราง Payment — `Invoice.paymentMethod` enum CASH/UPI/CARD เพียงช่องเดียว, ไม่มี split payment (G-pay)

| ตาราง | คอลัมน์ | Key/Constraint |
|---|---|---|
| `payment_methods` | `id`, `code` (`CASH`,`BANK_TRANSFER`, ภายหลัง `CARD`, `QR`…), `name`, `is_active`, `requires_reference bool`, `opens_cash_drawer bool` | PK · UQ `code` |
| `payments` | `id uuid`, `sale_id FK` (RESTRICT), `method_id FK`, `kind text CK(PAYMENT/REFUND)`, `amount numeric(14,2) CK>0`, `tendered numeric(14,2) NULL` (เงินสดที่รับ), `change_given numeric(14,2) NULL`, `reference text NULL` (เลขอ้างอิงโอน), `status text CK(RECORDED/VOIDED)`, `paid_at`, `recorded_by FK users`, `payment_uuid uuid UQ` (idempotency ของการบันทึกชำระ), `refund_of_payment_id FK NULL`, `approved_by FK users NULL` | PK · FK · UQ `payment_uuid` · IX `sale_id` · IX `(method_id, paid_at)` · IX `reference` WHERE NOT NULL (ค้นสลิปโอนซ้ำ) |
- **Append-only:** แถวชำระที่บันทึกแล้วไม่แก้จำนวน; ย้อนด้วยแถว `kind=REFUND` เท่านั้น (D-06, WC S3/S4)
- การตรวจยอดโอน (verification) กับธนาคาร — **UNKNOWN/PENDING** (ไม่มีหลักฐานระบบเดิม; ต้องกำหนดขั้นตอนมือหรืออัตโนมัติกับ Business Owner/บัญชี)
- เงื่อนไข: `Σ payments(PAYMENT) − Σ REFUND ≥ total_gross` ก่อนอนุญาตเรียก confirm (ตรวจใน app + transaction)

### 3.5 Price Adjustments / Discounts
| ตาราง | คอลัมน์ | หมายเหตุ |
|---|---|---|
| `price_adjustments` | `id`, `sale_item_id FK`, `type CK(PRICE_OVERRIDE, LINE_DISCOUNT_PCT, LINE_DISCOUNT_AMT)`, `original_unit_price`, `new_unit_price`, `percent numeric(7,4) NULL`, `amount numeric(14,2) NULL`, `reason_code`, `reason_text`, `applied_by FK users`, `approved_by FK users NULL`, `applied_at` | IX `sale_item_id`, IX `(applied_by, applied_at)` — ของเดิม **ไม่มี price override** (checkoutSchema ไม่รับราคา, G-price) |
| `sale_discounts` | `id`, `sale_id FK`, `type CK(PCT/AMT)`, `value`, `amount_applied numeric(14,2)`, `applied_by`, `approved_by NULL`, `reason` | ส่วนลดระดับบิล (ของเดิม `pricing.js` เก็บเป็นเปอร์เซ็นต์/จำนวนและกระจายต่อบรรทัด) |
- ลำดับ ส่วนลดก่อน/หลัง VAT และกฎกระจายส่วนลด = **PENDING Accounting (D-01/D-02)** — ตารางนี้เก็บทั้งค่าที่ผู้ใช้กรอกและผลลัพธ์ที่ใช้จริง
- ทุกแถวต้องมีแถว `audit_logs` คู่กัน (หรือถือ `price_adjustments` เป็น audit ในตัวและ trigger insert)

### 3.6 Suppliers / Purchase Orders (คงของเดิม)
ของเดิม: `Supplier`, `PurchaseOrder`, `PurchaseOrderItem`; `/orders/:id/receive` เพิ่ม `Product.stock` โดยตรง (`routes/purchasing.js`) — **ต้องเปลี่ยน** (C-03/D-05)

| ตาราง | การเปลี่ยนแปลง |
|---|---|
| `suppliers` | คงเดิม; แปลง Float→numeric (ถ้ามีเงิน), เพิ่ม `warehouse_supplier_ref NULL` (PENDING ถ้า Warehouse มี master ผู้ขาย — ยังไม่มีรหัสใน DR, ตรวจในงาน S0.2) |
| `purchase_orders` | คงเดิม; เพิ่ม `po_number UQ`, `status CK(DRAFT,SENT,PARTIALLY_RECEIVED,RECEIVED,CLOSED,CANCELLED)`, `warehouse_po_ref NULL` |
| `purchase_order_items` | `ordered_qty numeric(18,3)`, `unit_cost numeric(14,4)`, **`received_qty numeric(18,3)` (อัปเดตจากข้อมูลที่ Warehouse รายงานเท่านั้น)**, `warehouse_product_id` |
| `goods_receipt_refs` (ใหม่) | `id`, `po_id FK`, `warehouse_receipt_id UQ`, `received_at`, `payload jsonb` — บันทึกอ้างอิงการรับของจาก Warehouse (ถ้า D-05 ตัวเลือก 1 ได้รับอนุมัติ) |
- **POS จะไม่เพิ่ม `cached_stock_qty` เมื่อรับของ** — ค่านั้นเปลี่ยนจาก sync เท่านั้น
- ใครเป็นเจ้าของ PO (ตัวเลือก 1/2/3 ของ D-05) = **PENDING Business Owner + Warehouse Team** — ตารางนี้ออกแบบรองรับตัวเลือก 1 และปรับได้

### 3.7 Serial Numbers / Warranties (คงของเดิม)
ของเดิม: `SerialUnit` (status SOLD/RETURNED; บันทึกเฉพาะตอนขาย), `SerialEvent` (type `CLAIM` ใช้เป็นการเคลมประกัน), `routes/warranty.js`

| ตาราง | คอลัมน์/หมายเหตุ |
|---|---|
| `serial_units` | `id`, `product_id FK`, `serial_no text`, `status CK(SOLD,RETURNED,…)`, `sale_item_id FK NULL`, `sold_at`, `warranty_start`, `warranty_end` · **UQ `(product_id, serial_no)`** · IX `serial_no` (ค้นด้วยหมายเลข) — ค่าสถานะก่อนขาย (IN_STOCK) อยู่ที่ Warehouse (**UNKNOWN**: Warehouse จัดการ serial/IMEI หรือไม่) |
| `serial_events` | `id`, `serial_unit_id FK`, `type CK(SOLD,RETURNED,CLAIM,…)`, `note`, `created_by FK`, `created_at` · IX `serial_unit_id` — ใช้ `type=CLAIM` เป็นการเคลม (ไม่มีตาราง claim แยกในของเดิม; หากต้องติดตามสถานะเคลมละเอียด เช่น ส่งซ่อม/เสร็จ = **PENDING ความต้องการธุรกิจ**) |
| `warranty_terms` (ถ้าจำเป็น) | `product_id`, `months` — ตอนนี้เป็น field ใน Product; อาจไม่ต้องแยก |

### 3.8 Audit Logs
ของเดิม: **ไม่มี AuditLog** (G-audit); มี `SerialEvent` และ `StockMovement`(?) บางส่วน (ยืนยันก่อน implement)

**`audit_logs`** (append-only)
| คอลัมน์ | ชนิด |
|---|---|
| `id bigint identity` PK | |
| `occurred_at timestamptz` | |
| `actor_user_id FK NULL`, `actor_username text`, `terminal_id` | |
| `action text` (เช่น `PRICE_OVERRIDE`, `DISCOUNT_APPLIED`, `SALE_CONFIRMED`, `SALE_CANCELLED`, `REFUND`, `LOGIN_FAILED`, `PERMISSION_CHANGED`, `RECONCILE_RESOLVED`) | |
| `entity_type text`, `entity_id text` | |
| `before jsonb`, `after jsonb`, `reason text`, `request_id uuid`, `ip inet` | |
- IX `(entity_type, entity_id)`, IX `(actor_user_id, occurred_at)`, IX `(action, occurred_at)`, IX `occurred_at` (BRIN เมื่อโตมาก)
- **บังคับ append-only:** `REVOKE UPDATE, DELETE` จาก role ของแอป + trigger ปฏิเสธ UPDATE/DELETE; **ระยะเวลาเก็บ (retention) = PENDING (P-08)**; ห้ามเก็บรหัสผ่าน/ token ใน before/after
- รายการ action ที่ต้องบันทึก = เสนอตาม D-03/D-08/D-09 (override, ส่วนลด, void/refund, manual reconcile, เปลี่ยนสิทธิ์, login ล้มเหลว) — รายการสุดท้าย **PENDING Business Owner**

### 3.9 Warehouse Integration Logs / Outbox / Sync
**`warehouse_integration_logs`** (บันทึกทุกการเรียก — ใช้ตรวจสอบ/แก้ข้อพิพาท)
| คอลัมน์ | ชนิด |
|---|---|
| `id bigint identity` PK, `created_at`, `request_id uuid`, `operation text` (`RESERVE`,`CONFIRM`,`RELEASE`,`REVERSE`,`RETURN`,`LOOKUP`,`AVAILABILITY`,`SYNC`,`HEALTH`) | |
| `sale_id FK NULL`, `idempotency_key text`, `endpoint`, `http_method`, `request_hash text`, `request_body jsonb NULL` (ตัดข้อมูลส่วนบุคคล), `response_status int NULL`, `response_body jsonb NULL`, `error_code text NULL`, `outcome text CK(SUCCESS,BUSINESS_ERROR,TIMEOUT,NETWORK_ERROR,UNKNOWN)`, `duration_ms int`, `attempt int` | |
- **เขียนบันทึก "ตั้งใจจะส่ง" (outcome=NULL) ก่อนส่ง แล้วอัปเดตผล** (หรือ insert สองแถว) — ใช้ใน recovery (WC S2); IX `(sale_id, created_at)`, IX `idempotency_key`, IX `(outcome, created_at)` WHERE outcome IN (TIMEOUT, UNKNOWN); retention PENDING

**`warehouse_outbox`** (คำสั่งที่ต้องส่งซ้ำอย่างปลอดภัย: confirm/release/reverse/return **เท่านั้น**; ไม่ใช่คิวขายออฟไลน์ — C-06)
`id`, `sale_id FK`, `operation`, `idempotency_key UQ`, `payload jsonb`, `status CK(PENDING,IN_FLIGHT,DONE,DEAD)`, `attempts int`, `next_attempt_at`, `last_error`, `created_at`, `done_at` · IX `(status, next_attempt_at)` · ผู้ประมวลผลหยิบด้วย `SELECT … FOR UPDATE SKIP LOCKED` · `DEAD` = ต้องการคนตัดสิน (แสดงในหน้า Reconcile)

**`sync_state`** (แถวเดียวต่อ resource): `resource text PK` (`products`,`stock`), `cursor text`, `last_success_at`, `last_error`, `catalog_version`; **`sync_runs`**: `id`, `resource`, `started_at`, `finished_at`, `mode CK(FULL,INCREMENTAL,RECONCILE)`, `items_upserted`, `items_deleted`, `status`, `error`

### 3.10 Idempotency Records
ของเดิม: idempotency ของ stock PATCH เป็น in-memory cache (`routes/external.js`) และ `(apiKeyId, externalRef)` unique สำหรับบิล API — ไม่เพียงพอสำหรับ POS

**`idempotency_records`** (สำหรับ endpoint ของ POS เอง เช่น POST /sales/confirm, POST /payments)
`id`, `scope text` (เช่น `sale.confirm`, `payment.record`), `key text`, `request_hash text`, `response_status int NULL`, `response_body jsonb NULL`, `state CK(IN_PROGRESS,COMPLETED)`, `locked_until timestamptz NULL`, `created_at`, `expires_at`
- **UQ `(scope, key)`**; IX `expires_at` (job ลบหลัง ≥ 7 วัน — PENDING)
- กลไก: INSERT … ON CONFLICT DO NOTHING; ถ้ามีอยู่และ `request_hash` ต่าง → 422; ถ้า IN_PROGRESS → 409; COMPLETED → คืนผลเดิม
- หมายเหตุ: ใน `sales` มี `UQ(sale_uuid)` เป็นกันซ้ำชั้นแรกอยู่แล้ว; ตารางนี้ครอบคลุม endpoint อื่น (ชำระเงิน, refund, ปุ่มยืนยัน)

### 3.11 ตารางสนับสนุน
| ตาราง | หมายเหตุ |
|---|---|
| `document_sequences` | `name text PK` (เช่น `invoice:2026`), `next_value bigint`, `prefix`, `reset_policy` — ออกเลขด้วย `UPDATE … RETURNING` ใน transaction ที่ commit การ confirm (แทน `count()+1` ที่ race ได้ — `checkout.js:87`); รูปแบบเลข/ปีงบ/ภาษีไทย **PENDING Accounting (P-04)** |
| `customers` | คงเดิม; ฟิลด์ใบกำกับภาษีเต็มรูป (เลขผู้เสียภาษี 13 หลัก, สาขา) **PENDING (P-05)** |
| `terminals` | `id`, `name`, `print_agent_id`, `last_seen_at`, `is_active` — ใหม่ (2–5 เครื่อง, ผูก Local Print Agent) |
| `shop_settings` | คงเดิม (ตัดฟิลด์ Verifactu/Hub/GST อินเดียเมื่อลบได้ — C-16 เฉพาะ 3 รายการที่อนุมัติ) |
| `print_jobs` (ทางเลือก) | บันทึกงานพิมพ์ใบเสร็จ/reprint เพื่อ audit (`reprint_count` — ใบเสร็จซ้ำต้องมีเครื่องหมาย "COPY") — PENDING |

---

## 4. Constraints สำคัญที่ DB ต้องบังคับ (ไม่ฝากไว้ที่ app อย่างเดียว)
1. `UQ(sales.sale_uuid)` — กันบิลซ้ำ
2. `UQ(sales.invoice_number)` (partial) — ไม่ซ้ำ และมีเฉพาะ CONFIRMED
3. `CK(status='CONFIRMED' → stock_state='CONFIRMED' AND invoice_number NOT NULL)`
4. `UQ(product_barcodes.code)`; `UQ(products.warehouse_product_id)`
5. `payments.amount > 0`; `kind=REFUND → refund_of_payment_id NOT NULL`
6. `sale_items.quantity > 0`, `returned_quantity ≤ quantity`
7. `UQ(warehouse_outbox.idempotency_key)`
8. `audit_logs` — ห้าม UPDATE/DELETE (trigger + สิทธิ์)
9. FK ของเอกสารขาย/ชำระใช้ `ON DELETE RESTRICT` (ห้ามลบเอกสารทางการเงิน)
10. `numeric` ไม่มีค่า NaN และ CHECK ไม่ให้ติดลบตามความหมาย

## 5. Transaction Boundaries (ระดับ DB)
> ห้ามถือ transaction ระหว่างเรียก Warehouse HTTP; ใช้ "บันทึกเจตนา → เรียก → บันทึกผล" ตามลำดับ

| Tx | ขอบเขต | เนื้อหา (อะตอมมิก) | Isolation / การล็อก |
|---|---|---|---|
| **T0** Cart (ฝั่ง client/ฉบับร่าง) | DRAFT ไม่จำเป็นต้องอยู่ใน DB จนกดชำระเงิน | — | — |
| **T1** Begin checkout | INSERT `sales`(status=PENDING, stock_state=RESERVING) + `sale_items` + `price_adjustments` + `sale_discounts` + `idempotency_records` + `warehouse_integration_logs`(intent) + `audit_logs`(PRICE_OVERRIDE ฯลฯ) | `READ COMMITTED`; `UQ(sale_uuid)` ดัก duplicate | |
| *(HTTP)* | `POST /reservations` (นอก tx) | | |
| **T2** Record reservation | UPDATE `sales` (`stock_state=RESERVED`, reservation_id, expires_at, `version+1`) + UPDATE log (outcome) | `SELECT … FOR UPDATE` บนแถว sale หรือ `WHERE version = :v` | |
| **T3** Record payment | INSERT `payments` (UQ payment_uuid) + UPDATE `sales.amount_paid` + audit | ตรวจ `stock_state=RESERVED` และยังไม่หมดอายุ | |
| **T3b** Mark confirming | UPDATE `sales.stock_state=CONFIRMING` + INSERT `warehouse_outbox`(confirm) — **tx เดียว** (กันกรณีรับเงินแล้วไม่มีคำสั่งค้าง) | | |
| *(HTTP)* | `POST /reservations/{id}/confirm` | | |
| **T4** Finalize | UPDATE `sales` (`status=CONFIRMED`, `stock_state=CONFIRMED`, `invoice_number` จาก `document_sequences`, `confirmed_at`) + UPDATE outbox=DONE + UPDATE log + INSERT `audit_logs`(SALE_CONFIRMED) + `serial_units/events` (SOLD) | **ทั้งหมดใน tx เดียว**; ถ้าล้มเหลว → outbox/recovery ทำซ้ำ (idempotent ด้วย `WHERE status<>'CONFIRMED'`) | |
| **T5** Cancel pre-confirm | UPDATE `sales`(`status=CANCELLED`, `stock_state=RELEASING`) + INSERT outbox(release) → หลัง HTTP สำเร็จ: `RELEASED` | | |
| **T6** Refund / Void post-confirm | INSERT `payments(kind=REFUND)` + outbox(reverse/return) + audit; ตัดสถานะเมื่อ Warehouse ยืนยัน | ต้องมี `approved_by` | |
| **Sync page** | 1 หน้า = 1 tx (upsert products + barcodes) แล้วอัปเดต `sync_state.cursor` ใน tx เดียวกัน | | |
| **Recovery** | แต่ละ sale ประมวลผลใน tx แยก, ล็อกด้วย `FOR UPDATE SKIP LOCKED` | | |

เหตุผลของ T3b: หากเงินถูกบันทึกแล้วแอปตายก่อนส่ง confirm จะมี outbox รออยู่เสมอ → recovery ส่งต่อด้วย key เดิม (WC S3)

## 6. Index / Performance หมายเหตุ
- ค้นหาสินค้าไทย: ต้องมี `pg_trgm` + GIN บน `lower(name)`/`sku`; การเรียงตัวอักษรไทย (collation) — **ต้องทดสอบจริง** (UNKNOWN; ICU collation `th-TH` ใน Docker image ที่เลือก)
- สแกนบาร์โค้ด: lookup ด้วย `UQ(code)` = index ตรง; ต้องเร็ว < 50 ms ในเครื่องโลคอล (เป้าหมายเสนอ — ยังไม่ได้วัด)
- ขนาดข้อมูล: จำนวนสินค้า/ยอดขายต่อวัน **UNKNOWN (U-04)**; โดยสเกล 2–5 เครื่อง (C-19) ไม่ต้องแบ่งพาร์ทิชันในช่วงแรก (audit/log พิจารณา partition รายเดือนภายหลัง)
- Connection pool: Prisma 7 + driver adapter สำหรับ PostgreSQL (`@prisma/adapter-pg`) — ต้องตรวจสอบเวอร์ชันที่รองรับตอน implement (ไม่ยืนยันในเอกสารนี้)

## 7. การเปลี่ยนแปลงจาก Schema เดิม (สรุป)
| เดิม (SQLite/Prisma) | ใหม่ | ประเภท |
|---|---|---|
| `Float` 57 ฟิลด์ | `Decimal`/`numeric` | MODIFY (ทั้งระบบ, รวม `round2` ~204 จุดใน 12 ไฟล์ — ต้องเขียนใหม่ไม่ใช่แค่เปลี่ยนชนิด) |
| `Product.stock` เขียนได้จาก checkout/return/PO/external | `cached_stock_qty` อ่านอย่างเดียว (sync) | MODIFY |
| `Product.barcode` | `product_barcodes` | ADD |
| `User.permissions` comma-string | `roles/permissions` | MODIFY/ADD |
| `Invoice.paymentMethod` enum | `payments`, `payment_methods` | ADD |
| ไม่มี AuditLog | `audit_logs` | ADD |
| เลขบิล `count()+1` | `document_sequences` + assign ตอน CONFIRMED | MODIFY |
| idempotency in-memory | `idempotency_records` + `warehouse_outbox` + logs | ADD |
| Verifactu/Hub Sync/Indian GST ตาราง/ฟิลด์ | ลบ **หลังตรวจ dependency** (อนุมัติแล้ว C-16) | REMOVE (ภายหลัง) |
| `Order`/`lib/orders.js` reservation ภายใน (ออนไลน์/พอร์ทัลลูกค้า?) | **PENDING** ว่าจะคงหรือไม่ — อาจชนกับ reservation ของ Warehouse | UNKNOWN |
| SQLite WAL, `@prisma/adapter-better-sqlite3` | PostgreSQL | MODIFY |

## 8. Migration Strategy (ข้อเสนอ — ยังไม่ทำ)
1. สร้าง DB ใหม่ใน PostgreSQL แบบ greenfield; **ไม่ import ข้อมูล SQLite** (C-17); ไฟล์ SQLite/volume `nodedr-pos_data` คงไว้
2. Prisma migration ชุดใหม่ (baseline ใหม่) แทนที่จะแปลง migration เดิม (ของเดิมเป็น SQLite dialect) — ต้องตัดสินกับทีมก่อน
3. Seed: roles/permissions/payment_methods/document_sequences/terminals; **ไม่ seed สินค้า** (มาจาก sync)
4. ทดสอบ: Testcontainers หรือ Postgres ใน Docker Compose สำหรับ integration tests (ชุดทดสอบเดิม spawn SQLite ชั่วคราว — `test/helpers.js` — ต้องปรับ; ปัญหา Windows portability ที่พบใน 1.2b ต้องแก้ด้วยในงาน Foundation)

## 9. สิ่งที่ยัง PENDING / UNKNOWN ที่กระทบ DB
| ประเด็น | ผู้ตอบ | ผลกระทบ |
|---|---|---|
| scale ทศนิยม/กฎปัดเศษ/ลำดับส่วนลด-VAT | Accounting | `numeric` precision, คอลัมน์ rounding |
| เลขบิล gap-free / รูปแบบ / ใบกำกับภาษีเต็มรูป | Accounting | `document_sequences`, `customers`, ตารางเอกสารภาษี |
| ใครเป็นเจ้าของราคา/ราคาหลายระดับ/หน่วยนับ | Business Owner + Warehouse | `products`, `price_tiers`, `product_units` (ยังไม่ออกแบบ) |
| บทบาทและสิทธิ์จริง | Business Owner | seed ของ `roles/permissions` |
| retention ของ audit/log | Business Owner/Accounting | partition, job ลบ |
| serial/IMEI จัดการที่ไหน | Warehouse | `serial_units` สถานะก่อนขาย |
| PO/รับของ ผู้เป็นเจ้าของ | Business Owner + Warehouse | §3.6 |
| ขนาดข้อมูล | Business Owner | index/partition |
| จะคง `Order`/ออนไลน์/พอร์ทัลลูกค้าไว้หรือไม่ | Business Owner | ตาราง `orders*` |
