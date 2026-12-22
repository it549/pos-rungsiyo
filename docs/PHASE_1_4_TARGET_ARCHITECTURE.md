# Phase 1.4 — Target Architecture, Sales Transaction Flow, Deployment & Hardware Test Plan

> สถานะ: **DESIGN เท่านั้น** — ไม่มีการ implement/แก้ source/schema/compose ใน Phase นี้
> อ้างอิง: Decision Register (DR: C-xx/D-xx/P-xx/U-xx), Warehouse Contract (WC, **Proposed**), Database Design (DBD), Phase 1.3 Gap Assessment (G-xx)
> สิ่งที่ไม่มีหลักฐาน = **PENDING / UNKNOWN / NOT TESTED**

---

## 1. Component Architecture

```
┌──────────── Client PC (2–5 เครื่อง) ────────────┐        ┌────────── POS Server (Windows 11, Docker Compose) ──────────┐
│ Chrome (Browser POS, React/Next.js)             │  LAN   │ frontend (Next.js :1994)                                     │
│  ├─ USB keyboard-wedge scanner  (พิมพ์เป็นคีย์) │◄──────►│ backend  (Express :4000, Prisma)                             │
│  └─ ปุ่มพิมพ์ → HTTP localhost                  │        │   ├─ Sales/Checkout service (state machine)                  │
│ Local Print Agent (Windows service)             │        │   ├─ Warehouse Adapter (client+circuit breaker+outbox)       │
│  └─ USB thermal printer (ESC/POS) + cash drawer │        │   ├─ Sync worker / Recovery worker / Reconcile job           │
└─────────────────────────────────────────────────┘        │ postgres (volume, backup job)                                │
                                                           └───────────────┬──────────────────────────────────────────────┘
                                                                           │ HTTPS/LAN (Warehouse API เท่านั้น; ห้ามต่อ DB ตรง — C-02)
                                                                           ▼
                                                                 Warehouse API (ทีมอื่น, DB แยก)
```

| Component | หน้าที่ | สถานะเทียบกับ repo เดิม |
|---|---|---|
| Browser POS (React) | สแกน, ตะกร้า, ชำระเงิน, แสดงสถานะ Warehouse/ซิงก์, ส่งคำสั่งพิมพ์ | KEEP + MODIFY (คำนวณฝั่ง client เป็น **preview เท่านั้น**; backend เป็นผู้ชี้ขาด — G pricing) |
| Backend API | Auth, สิทธิ์, คำนวณราคา/VAT (single source of truth), Sale state machine, บันทึกชำระ, Audit | KEEP + MODIFY (`checkout.js`, `pricing.js` เขียนใหม่ด้วย Decimal) |
| **Warehouse Adapter** | HTTP client, auth, timeout/retry, idempotency key, circuit breaker, health, logging | ADD (ยังไม่มี) |
| **Outbox/Recovery worker** | ส่ง confirm/release/reverse ซ้ำ, สอบถามสถานะ reservation ที่ไม่ทราบผล | ADD |
| **Sync worker** | full + incremental + reconcile Product Cache | ADD |
| **Local Print Agent** | รับงานพิมพ์จาก Chrome ผ่าน localhost, เขียน USB, สั่งลิ้นชัก | ADD (ของเดิมเขียน USB ที่ฝั่ง server — ใช้ไม่ได้กับเครื่องพิมพ์ติดเครื่อง client) |
| PostgreSQL | ข้อมูลของ POS | MODIFY (SQLite → PostgreSQL) |
| Reverse proxy (Caddy) | TLS/ชื่อโฮสต์ภายใน (ทางเลือก) | KEEP (optional profile) |
| Updater/cloudflared | — | REMOVE candidate — **ต้องอนุมัติก่อน (P-11)** เพราะ updater เข้าถึง `docker.sock` + token ค่าเริ่มต้น `nodedr-pos-updater` (ความเสี่ยงความปลอดภัย) |

**Fixed:** Warehouse เป็นเจ้าของสินค้า/สต็อก/reservation (C-02); POS Product Cache เป็นสำเนา (DBD §0).

---

## 2. Sale State Model

`sales.status` (C-07): `DRAFT → PENDING → CONFIRMED` · `FAILED` · `CANCELLED`
`sales.stock_state`: `NONE → RESERVING → RESERVED → CONFIRMING → CONFIRMED` · `RELEASING → RELEASED` · `REVERSING → REVERSED` · `UNKNOWN`

| status | stock_state ที่เป็นไปได้ | หมายถึง | ใบเสร็จ |
|---|---|---|---|
| DRAFT | NONE | ตะกร้า (อาจอยู่ฝั่ง client ยังไม่เข้า DB) | ไม่มี |
| PENDING | RESERVING, RESERVED, CONFIRMING, UNKNOWN | กำลังดำเนินการ / รอ Warehouse | **ห้ามพิมพ์ใบเสร็จขายสำเร็จ** (พิมพ์ได้เฉพาะ "ใบรับเงินชั่วคราว/ใบสั่งซื้อ" หากธุรกิจต้องการ — PENDING) |
| CONFIRMED | CONFIRMED | Warehouse ยืนยันตัดสต็อกแล้ว + บันทึกชำระแล้ว | ใบเสร็จฉบับจริง |
| FAILED | NONE/RELEASED/…(+`failure_reason`) | จบโดยไม่สำเร็จ (สต็อกไม่พอ, จองไม่ได้, `FAILED_AFTER_PAYMENT` ฯลฯ) | ไม่มี |
| CANCELLED | RELEASED / REVERSED | ยกเลิกก่อนหรือหลังยืนยัน | — |

**กฎเหล็ก (บังคับทั้ง UI, API, DB CHECK):** POS **ห้ามแสดงสถานะ "ขายสำเร็จ"/พิมพ์ใบเสร็จฉบับจริง** ขณะ `stock_state ≠ CONFIRMED` (C-05, DBD §4 ข้อ 3)

---

## 3. Sales Transaction Flow (ขั้นตอน 1–13)

| # | ขั้นตอน | ทำที่ | พึ่ง Warehouse? | หมายเหตุ / ความล้มเหลว |
|---|---|---|---|---|
| 1 | **Scan** | Browser (`ScanDetector`/`useBarcodeScanner`, เดิมผ่าน 27 tests) | ไม่ | ทดสอบกับสแกนเนอร์จริง (§7) |
| 2 | **Product Lookup** | Backend → Product Cache (`product_barcodes.code`) | ไม่ (cache) | ไม่พบ → `GET /barcodes/{code}` (WC 3.2) ถ้า Warehouse ไม่พร้อม: แสดง "ไม่พบ (ตรวจสอบกับ Warehouse ไม่ได้ขณะนี้)" |
| 3 | **Add to Cart** | Browser/Backend | ไม่ | ตะกร้ายังไม่ล็อกสต็อก; แสดงสต็อกสำเนา + เวลาซิงก์ (advisory); stale > 10 นาทีเตือน ไม่บล็อก (D-10) |
| 4 | **Check Price** | Backend (กฎ VAT/ราคา) | ไม่ | ราคาจาก cache; ถ้า `source_version` เปลี่ยนที่ขั้นจอง → `PRODUCT_CHANGED` |
| 5 | **Price Override** | Backend + สิทธิ์ `price.override` + step-up | ไม่ | บันทึก `price_adjustments` + audit; เกินเพดาน → ต้องผู้อนุมัติ (D-03, P-09) |
| 6 | **Discount** | Backend + สิทธิ์ `discount.apply` + `max_discount_percent` | ไม่ | ลำดับก่อน/หลัง VAT = PENDING Accounting (D-01/D-02) |
| 7 | **Stock Availability** | Backend → WC 3.3 | ใช่ (non-binding) | เป็นการเตือนล่วงหน้าเท่านั้น ใช้ข้ามได้ถ้า Warehouse ช้า (ไม่ถือเป็นการยืนยัน) |
| 8 | **Stock Reservation** | Backend → WC 3.4 (จากปุ่ม "ชำระเงิน") | **ใช่ (บังคับ)** | T1 บันทึกเจตนาก่อน → HTTP → T2. ล้มเหลว: `INSUFFICIENT_STOCK` → กลับตะกร้า; ผลไม่ทราบ → `UNKNOWN` + resolver (WC S1). Warehouse ไม่พร้อม → **บล็อกการชำระเงิน** (C-05) |
| 9 | **Payment** | Backend: บันทึก `payments` (CASH / BANK_TRANSFER) | ไม่ | ก่อนรับ: ตรวจ `expires_at` เหลือพอ, ไม่พอ → extend/จองใหม่ (WC S4). เงินสด: เปิดลิ้นชัก (ถ้ามี) เมื่อบันทึกชำระ |
| 10 | **Confirm Sale** | Backend → WC 3.5 | **ใช่ (บังคับ)** | T3b (stock_state=CONFIRMING + outbox) ก่อนส่ง; ล้มเหลว → outbox retry key เดิม (WC S3) |
| 11 | **Warehouse Stock Deduction** | **Warehouse** (ฝั่ง Warehouse เท่านั้น) | ใช่ | POS ไม่แก้สต็อกเอง; ผลสำเร็จ = `CONFIRMED` |
| 12 | **Save Transaction (Finalize)** | Backend T4 (tx เดียว) | — | `status=CONFIRMED`, ออก `invoice_number`, ปิด outbox, audit, serial SOLD |
| 13 | **Print Receipt** | Browser → Local Print Agent | ไม่ | เฉพาะ CONFIRMED; พิมพ์ล้มเหลว **ไม่กระทบสถานะขาย** (reprint ได้ — ใบซ้ำต้องมีเครื่องหมาย COPY, audit) |

### 3.1 Sequence (ปกติ)
```
Cashier        Browser           Backend/DB                 Warehouse             Print Agent
  scan ───────► lookup ─────────► cache(DB)
  add/override/discount ────────► คำนวณ (Decimal) + audit
  [ชำระเงิน] ───────────────────► T1 sale=PENDING,RESERVING (commit)
                                  ├────── POST /reservations (key reserve:uuid:1) ─────►
                                  │◄───── 201 ACTIVE, expires_at ──────────────────────
                                  T2 RESERVED
  รับเงิน ──────────────────────► T3 payments (+เปิดลิ้นชัก)
                                  T3b CONFIRMING + outbox(confirm) (commit)
                                  ├────── POST /reservations/{id}/confirm (key confirm:uuid) ─►
                                  │◄───── 200 CONFIRMED ────────────────────────────────────
                                  T4 CONFIRMED + invoice_no + audit (commit)
  ◄── "ขายสำเร็จ" ◄───────────────┤
                         พิมพ์ ───────────────────────────────────────────────────► ESC/POS
```

### 3.2 กรณีล้มเหลวหลัก (ผูกกับ WC §6)
| ขั้น | เหตุการณ์ | ผลต่อเงิน | การจัดการ |
|---|---|---|---|
| 8 | สต็อกไม่พอ | ยังไม่รับเงิน | `FAILED`/กลับตะกร้า, แสดง available |
| 8 | Response จองหาย | ยังไม่รับเงิน | retry key เดิม → query `external_ref` → ใช้/ปล่อย (S1) |
| 8 | Warehouse ปิด | ยังไม่รับเงิน | บล็อกชำระ; ตะกร้าคงอยู่; แสดงสถานะ + ปุ่มลองใหม่ |
| 9 | ลูกค้าเปลี่ยนใจ/ยกเลิกก่อนจ่าย | ไม่มี | release (outbox), sale=CANCELLED |
| 9→10 | จองหมดอายุก่อน confirm | **รับเงินแล้ว** | confirm + `allow_reacquire`; ไม่ได้ → `FAILED_AFTER_PAYMENT` → Refund flow (§4) |
| 10 | Confirm response หาย | **รับเงินแล้ว** | retry/query; sale ค้าง PENDING ไม่พิมพ์ฉบับจริง; ห้ามคิดเงินซ้ำ (§4) |
| 10 | Warehouse ปิดนาน | **รับเงินแล้ว** | outbox retry ต่อเนื่อง + แจ้งเตือนผู้ดูแล; เกินเกณฑ์เวลา (PENDING) → ขั้นตอนตัดสินด้วยคน |
| 12 | DB ล้มหลัง Warehouse confirm | **รับเงินแล้ว** | recovery: query reservation = CONFIRMED → T4 ซ้ำ (idempotent) |
| 13 | เครื่องพิมพ์ไม่ตอบ | — | ขายถือว่าสำเร็จ; ปุ่ม Reprint; แจ้งสถานะเครื่องพิมพ์ |

---

## 4. Failure Recovery & Reconciliation (รับเงินแล้วแต่ Warehouse Confirm ไม่สำเร็จ)

**หลักการ:** "ไม่เก็บเงินลูกค้าซ้ำ" และ "ไม่ปล่อยสต็อกที่อาจถูกตัดไปแล้ว"
1. **เงินที่บันทึกแล้วเป็น append-only** — การกด "ขายอีกครั้ง" สำหรับตะกร้าเดิมต้องผูกกับ `sale_uuid` เดิม (กด 2 ครั้งไม่สร้างบิลใหม่ — DBD UQ sale_uuid). UI แสดงบิลค้าง "รอยืนยันกับคลัง — รับเงินแล้ว X บาท" ห้ามเปิดชำระรอบสอง
2. **Retry อัตโนมัติ** ด้วย key `confirm:{sale_uuid}` (WC §2) — Warehouse ตอบผลเดิมถ้าทำไปแล้ว
3. **ก่อนสรุปว่าล้มเหลว ต้องสอบถามสถานะจริง** (`GET /reservations/{id}`): CONFIRMED → จบ (T4); EXPIRED/RELEASED → จัดการตามด้านล่าง; ติดต่อไม่ได้ → คงสถานะรอ
4. **ตารางตัดสินใจ**
   | สถานะ reservation ที่ Warehouse | การดำเนินการ |
   |---|---|
   | CONFIRMED | ปิดบิล (T4) พิมพ์ใบเสร็จ |
   | ACTIVE | ส่ง confirm อีกครั้ง |
   | EXPIRED + สต็อกพอ | confirm ด้วย `allow_reacquire` (ถ้ามี) หรือจองใหม่แล้ว confirm |
   | EXPIRED/RELEASED + สต็อกไม่พอ | `FAILED_AFTER_PAYMENT` → **คืนเงิน** ผ่านแถว `payments(kind=REFUND)` โดยผู้มีสิทธิ์อนุมัติ + audit (หรือขอให้ลูกค้ารอสินค้า — นโยบายธุรกิจ PENDING) |
   | ไม่พบ (404) | ถือว่า Warehouse ไม่เคยตัดสต็อก → จัดการเหมือน EXPIRED |
5. **หน้า Reconciliation (สำหรับผู้มีสิทธิ์ `reconcile.resolve`)**: รายการ sale ที่ `stock_state IN (UNKNOWN, CONFIRMING)` เกินเกณฑ์, outbox `DEAD`, reservation กำพร้า, sale ที่ `payments` มีแต่ไม่ CONFIRMED; ปุ่ม: ลองใหม่ / สอบถามสถานะ / คืนเงิน (ต้อง step-up) / บันทึกหมายเหตุ — ทุกการกระทำลง `audit_logs`
6. **Reconcile รายวัน (job):** เทียบ (ก) sale CONFIRMED ฝั่ง POS ↔ reservation CONFIRMED ฝั่ง Warehouse (ข) reservation ACTIVE ที่ POS ไม่รู้จัก → release (ค) sale PENDING ค้างข้ามวัน → รายงาน; ผลลัพธ์เป็นรายงานให้คนอนุมัติแก้ **ไม่แก้เงียบ ๆ**
7. **ป้องกันคิดเงินซ้ำ:** ไม่มีเส้นทางโค้ดที่สร้าง `payments` ซ้ำกับ `sale_uuid` เดิมเว้นแต่ `payment_uuid` ใหม่ + ผู้ใช้ยืนยัน + sale ยัง `RESERVED` เท่านั้น; ตรวจ `Σ payments ≥ total` ก่อนอนุญาตส่ง confirm
8. **POS crash:** ตอนเริ่ม backend รัน recovery ทันที (WC S2)

### 4.1 การยกเลิก/คืนเงินหลังขายสำเร็จ (D-08)
| กรณี | ขั้นตอน (ข้อเสนอ) |
|---|---|
| ยกเลิกก่อน confirm | release → `CANCELLED`; ถ้ารับเงินแล้ว → REFUND |
| Void หลัง confirm (ทั้งบิล) | อนุมัติ+step-up → `reverse` ที่ Warehouse → REFUND → `CANCELLED`; ใบลดหนี้/ยกเลิกบิลตามกฎภาษี **PENDING Accounting** |
| คืนบางรายการ | `returns` → `sale_items.returned_quantity`, REFUND บางส่วน, Warehouse รับคืนตามสภาพ |

---

## 5. Network / Failure Domains (C-05, C-06 — Policy A)

| สถานการณ์ | ผลต่อการขาย | พฤติกรรม |
|---|---|---|
| **Internet ล่ม** แต่ LAN + Local Server + Warehouse ทำงาน | **ขายได้ปกติ** | ไม่มีขั้นตอนใดต้องใช้ Internet (ตรวจ: ไม่มี CDN/ฟอนต์/โทเค็นภายนอกในหน้า POS — **ต้องทดสอบจริง**; อัปเดต/updater/cloudflared ใช้ไม่ได้ชั่วคราว) |
| **LAN ล่ม** (client ต่อ server ไม่ได้) | เครื่องนั้นขายไม่ได้ | แสดงข้อความ "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ POS"; ไม่มีโหมด offline (ไม่มีขายออฟไลน์ — C-06); Local Print Agent พิมพ์ซ้ำได้เมื่อกลับมา |
| **Local Server ล่ม/ปิด/Sleep** | ทุกเครื่องขายไม่ได้ | จุดล้มเหลวเดียว (SPOF); ลดความเสี่ยง: ปิด Sleep/Hibernate, UPS, auto-start Docker, health page, สำรองข้อมูล — ดู §6 |
| **Warehouse API ล่ม/ติดต่อไม่ได้** | **บล็อกการยืนยันขาย** (C-05) | ค้น/ใส่ตะกร้าจาก cache ได้ (D-09, PROPOSED); ปุ่ม "ชำระเงิน/ยืนยัน" ปิด + แสดงสถานะ; บิลที่รับเงินแล้วแต่ confirm ไม่สำเร็จ → §4 |
| **Warehouse ช้า** (timeout) | ผลไม่ทราบ | UNKNOWN-outcome flow; ไม่เก็บเงินจนกว่าจองสำเร็จ |
| **Warehouse ใช้ Internet/Cloud** (ที่ตั้งยังไม่รู้ — U-02) | ถ้าอยู่นอก LAN การล่มของ Internet = Warehouse ไม่พร้อม → **ขายไม่ได้ตามนโยบาย A** | ต้องยืนยันตำแหน่ง Warehouse API ก่อนสรุปผลกระทบ — **UNKNOWN (สำคัญ)** |
| **PostgreSQL ล่ม** | ขายไม่ได้ | health + restart policy; ไม่เรียก Warehouse ถ้าบันทึกเจตนาไม่ได้ |

> ห้ามสรุปว่า "ออฟไลน์ใช้ได้" — ระบบยอมให้ขายต่อเมื่อ Internet ล่ม **เฉพาะ** กรณี Warehouse ยังเข้าถึงได้ผ่าน LAN (C-06)

---

## 6. Deployment Architecture

### 6.1 Topology (ปัจจุบัน — Windows 11 Laptop เป็น Local Server)
- เครื่อง: Windows 11, Ryzen AI 7 350, RAM 24 GB, SSD (ข้อมูลจากผู้ใช้); 2–5 client/user (C-19) — **ภาระน่าจะเบามาก (ยังไม่วัด)**
- Docker Compose (Docker Desktop + WSL2 หรือ Docker Engine): services `frontend`, `backend`, `postgres`, (ตัวเลือก `caddy`); **ไม่มี** `updater` / `cloudflared` / mount `/dev/bus/usb` ใน target (ต้องได้รับอนุมัติก่อนลบ — P-11)
- Client: Chrome เข้า `http://<ชื่อโฮสต์เซิร์ฟเวอร์>:1994` (ใช้ **ชื่อ DNS/hosts คงที่** แทน IP เพื่อให้ย้ายเซิร์ฟเวอร์ภายหลังง่าย; ตั้ง DHCP reservation/IP คงที่)
- ย้ายไป Company Server ภายหลัง: ใช้ `docker-compose` + `pg_dump/restore`; ตัวแปรปรับเฉพาะ `.env` (URL Warehouse, secrets); Print Agent ไม่ต้องย้าย

### 6.2 ความเสี่ยง Laptop เป็นเซิร์ฟเวอร์ (ต้องมีมาตรการ)
| ความเสี่ยง | มาตรการเสนอ | สถานะ |
|---|---|---|
| Sleep/Hibernate/ปิดฝา | ตั้ง power plan ไม่ sleep, ไม่ลดพลังเมื่อปิดฝา | ต้องตั้ง/ยืนยันกับ IT |
| Windows Update รีบูต | active hours / ตั้งนโยบาย; แผนแจ้งเตือน | IT/Infra |
| ไฟดับ | UPS | IT/Infra — **UNKNOWN** ว่ามีหรือไม่ |
| ดิสก์เสีย/ข้อมูลหาย | `pg_dump` อัตโนมัติรายวัน + ก๊อปไปเครื่องอื่น/ NAS; ทดสอบ restore | IT/Infra |
| Docker Desktop ไม่ขึ้นหลังรีบูต | Auto start + restart: unless-stopped; health check | ทดสอบจริง |
| Docker Desktop licensing (องค์กรขนาดใหญ่) | ตรวจกับ IT/Legal | **P-12** |
| Firewall/Network profile (Public vs Private) | เปิดเฉพาะพอร์ต 1994 สำหรับ LAN | ทดสอบจริง |
| ผู้ใช้เครื่องเซิร์ฟเวอร์ปิดโดยไม่ตั้งใจ | เครื่องแยกใช้เป็นเซิร์ฟเวอร์เท่านั้น/ล็อกหน้าจอ | IT |
| SPOF | แผนกู้คืน (restore + เปิด compose) เป้าหมายเวลาที่ยอมรับได้ **PENDING Business Owner** | — |

### 6.3 ความปลอดภัย (ข้อเสนอ)
- secrets (JWT secret, Warehouse token, DB password) ผ่าน env/Docker secrets ไม่ commit; ห้ามใช้ค่าเริ่มต้นเดิม (เช่น updater token)
- DB ไม่ publish พอร์ตออกนอก compose network; backend expose ภายในเท่านั้น (ของเดิม expose 4000 ภายใน — ตรงอยู่แล้ว)
- HTTPS ใน LAN: ตัดสินใจภายหลัง (Caddy ภายใน) — PENDING; หมายเหตุ Chrome ↔ Print Agent localhost เกี่ยวกับ secure-context (§7)
- Login rate limit ของเดิมมี (ตรวจเพิ่มเติมตอน implement)

### 6.4 Observability
- ปัจจุบัน: `console.*` 41 จุด ไม่มี request id; เสนอ: structured log + `X-Request-Id` ส่งผ่านไป Warehouse; หน้า Health (DB, Warehouse, sync age, outbox depth, printer agent last_seen); แจ้งเตือนเมื่อ outbox/UNKNOWN ค้าง

---

## 7. Hardware Integration Test Plan

**หลักการ:** ห้ามอ้างว่ารองรับจนกว่าจะทดสอบบนอุปกรณ์จริง (C-11, C-12). ตารางด้านล่างแยก **ต้องทดสอบจริง (MUST-TEST-REAL)** กับ **รู้จากโค้ด/เอกสาร** กับ **UNKNOWN**

### 7.1 สิ่งที่ "รู้จากหลักฐานใน repo" (ไม่ใช่ผลทดสอบฮาร์ดแวร์)
| หลักฐาน | ข้อสรุป |
|---|---|
| `scanDetector`/`useBarcodeScanner` มี unit tests 27 ผ่าน (Phase 1.2b) | ตรรกะตรวจจับการสแกนแบบ keyboard-wedge ผ่านการทดสอบจำลอง — **ไม่ใช่ผลกับสแกนเนอร์จริง** |
| `escposReceipt.js`: กว้าง 42/32 คอลัมน์, `ESC t 0` (CP437), `toPrinterText` แทนอักขระ non-ASCII ด้วย `?` | **ไทยพิมพ์ไม่ได้ในเส้นทาง ESC/POS เดิม** (ยืนยันจากโค้ด) |
| `escposUsb.js` เขียนที่ฝั่ง server (`/dev/usb/lp*` / libusb) | **ใช้ไม่ได้** กับเครื่องพิมพ์ที่เสียบเครื่อง client บน Windows → ต้องมี Print Agent |
| PDF ใช้ pdfkit Helvetica | ไม่รองรับไทย |
| HTML + `window.print()` ผ่าน iframe (`frontend/lib/print.ts`) | พิมพ์ผ่านไดรเวอร์ Windows ได้ในทางทฤษฎี (ไทยขึ้นกับฟอนต์/ไดรเวอร์) — **NOT TESTED** กับเครื่องพิมพ์จริง |
| `DRAWER_KICK = ESC p 0 0x19 0xfa` เมื่อ `shop.cashDrawer && CASH` | มีคำสั่งเปิดลิ้นชักในโค้ด — **NOT TESTED** ว่าลิ้นชัก/พินของเครื่องพิมพ์ตอบสนอง |

### 7.2 ข้อมูลที่ต้องรวบรวมก่อนทดสอบ (UNKNOWN ทั้งหมดตอนนี้)
- ยี่ห้อ/รุ่นเครื่องพิมพ์ความร้อน (ขนาด 58/80 มม.), อินเทอร์เฟซ (USB class: Printer / Vendor-specific), ไดรเวอร์ Windows, รองรับ ESC/POS เต็มหรือไม่, code page ไทย (CP874/TIS-620/CP… ตามคู่มือ), รองรับ raster `GS v 0`, คำสั่งตัดกระดาษ, ขั้วต่อลิ้นชัก (RJ11/RJ12) และแรงดัน/พัลส์
- ยี่ห้อ/รุ่นสแกนเนอร์ USB, โหมด (HID keyboard), suffix (Enter/Tab), ตั้งค่าได้ (โปรแกรมด้วยบาร์โค้ดคอนฟิก), สัญลักษณ์ที่ใช้ (EAN-13/Code128)
- Windows keyboard layout/IME ที่ใช้ (Thai Kedmanee) — มีผลต่อตัวอักษรที่สแกนเนอร์ส่ง (§7.3 T-S4)

### 7.3 แผนทดสอบ

**A. สแกนเนอร์ (USB keyboard-wedge)** — MUST-TEST-REAL
| ID | การทดสอบ | เกณฑ์ผ่าน |
|---|---|---|
| T-S1 | สแกน EAN-13 ที่ช่องค้นหา/หน้า POS บน Chrome | ได้ตัวเลขครบ 13 หลัก + Enter, ตะกร้าเพิ่มบรรทัดถูก |
| T-S2 | สแกนต่อเนื่อง 100 ครั้ง/ความเร็วสูง | ไม่ตกหล่น/ไม่ซ้ำ; `ScanDetector` แยกการพิมพ์มือกับสแกนได้ |
| T-S3 | บาร์โค้ดภายในของร้าน (Code128/EAN-13 prefix) + อักขระ alphanumeric | อ่านถูก |
| T-S4 | **Layout แป้นพิมพ์ไทย (Kedmanee) เปิดอยู่ขณะสแกน** | ตัวเลข/ตัวอักษรไม่เพี้ยน (ความเสี่ยงที่รู้: wedge ส่ง scan code ตาม layout) — ผลที่ได้กำหนดว่าต้องบังคับ EN layout หรือตั้งสแกนเนอร์ |
| T-S5 | โฟกัสหลุด (สแกนขณะ dialog เปิด/ช่อง input อื่น) | ไม่เกิดการ checkout/ลบโดยไม่ตั้งใจ |
| T-S6 | หลาย client สแกนพร้อมกัน | ไม่ข้ามเครื่อง |
| T-S7 | บาร์โค้ดเสีย/ไม่พบ | แสดงข้อความ; ไม่ค้าง |

**B. เครื่องพิมพ์ + Local Print Agent** — MUST-TEST-REAL
| ID | การทดสอบ | เกณฑ์ผ่าน |
|---|---|---|
| T-P1 | ตรวจ Windows เห็นเครื่องพิมพ์ (Device Manager / Printers) และไดรเวอร์ | ระบุ class/driver |
| T-P2 | เส้นทางเขียน: (ก) Windows spooler RAW, (ข) WinUSB/libusb, (ค) ผ่านไดรเวอร์ Windows (GDI) — เปรียบเทียบความเสถียร | เลือก 1 เส้นทางหลัก (UNKNOWN จนทดสอบ) |
| T-P3 | พิมพ์ ASCII ESC/POS ธรรมดา | ถูกต้อง/ตัดกระดาษ |
| T-P4 | **ไทย (วิธี 1: code page ไทยของเครื่องพิมพ์)** — ตรวจสระ/วรรณยุกต์ซ้อน, ความกว้างคอลัมน์ | อ่านถูก (หรือสรุปว่าไม่รองรับ) |
| T-P5 | **ไทย (วิธี 2: raster `GS v 0` เรนเดอร์เป็นภาพ)** | อ่านถูก, วัดความเร็ว/ขนาดข้อมูล/ความคมชัดใบเสร็จยาว 20 บรรทัด |
| T-P6 | ใบเสร็จสั้น (เป้าหมายผู้ใช้): ชื่อสินค้าไทยยาวตัดบรรทัดอย่างไร, ตัวเลขชิดขวา, ยอดรวม, VAT, QR (ถ้ามี) | พอดีหน้ากว้าง |
| T-P7 | ลิ้นชักเงิน: คำสั่ง `ESC p` พิน 0/1 ค่าพัลส์ต่าง ๆ | ลิ้นชักเด้ง เฉพาะจ่ายเงินสด |
| T-P8 | หลาย client พิมพ์พร้อมกัน (แต่ละตัวมีเครื่องของตัวเอง) | ไม่ปนกัน |
| T-P9 | กระดาษหมด/ฝาเปิด/ออฟไลน์/ถอด USB กลางงาน | Agent รายงานสถานะ (DLE EOT ถ้ารองรับ) / ไม่ทำให้การขายล้ม |
| T-P10 | Reprint, ใบ COPY | ถูกต้อง |

**C. Chrome ↔ Local Print Agent** — MUST-TEST-REAL (ความเสี่ยงสถาปัตยกรรม)
| ID | การทดสอบ | หมายเหตุ |
|---|---|---|
| T-A1 | หน้าเว็บจาก `http://<server>:1994` (หรือ https) เรียก `http://127.0.0.1:<port>` | ตรวจ Chrome **Private Network Access / Mixed Content** (หน้า https → http localhost; หน้า http LAN → localhost) และ CORS preflight (`Access-Control-Allow-Private-Network`) — พฤติกรรมเวอร์ชัน Chrome ที่ใช้จริง = **UNKNOWN ต้องทดสอบ** |
| T-A2 | การยืนยันตัว Agent (pairing token/Origin allow-list) — กันเว็บอื่นสั่งพิมพ์/เปิดลิ้นชัก | ต้องไม่ถูกเรียกจากเว็บไซต์อื่น |
| T-A3 | Agent เป็น Windows service, เริ่มอัตโนมัติ, ทำงานขณะ lock screen / ผู้ใช้สลับ | ทดสอบรีบูต |
| T-A4 | อัปเดตเวอร์ชัน Agent (กระบวนการ, ไม่มี updater ผ่าน docker.sock) | PENDING |
| T-A5 | Agent ล่ม/ไม่ตอบ → UI แสดงสถานะ, ขายต่อได้, พิมพ์ภายหลัง | |
| T-A6 | ทางเลือกสำรอง: พิมพ์ผ่านไดรเวอร์ Windows ด้วย `window.print()` (HTML 80 มม.) ถ้า Agent มีปัญหา | เปรียบเทียบคุณภาพไทย |
| T-A7 | รูปแบบการสื่อสาร: HTTP localhost vs WebSocket vs Native Messaging/Custom protocol | เลือกหลังทดสอบ T-A1 |

**D. เครือข่าย/ระบบ** — MUST-TEST-REAL
| ID | การทดสอบ |
|---|---|
| T-N1 | ตัด Internet (ถอดสาย WAN) แล้วขายบน LAN — ตรวจไม่มี request ภายนอกค้าง (DevTools offline), ฟอนต์/สคริปต์ถูก bundle |
| T-N2 | ปิด Warehouse mock → ปุ่มยืนยันถูกบล็อก, ตะกร้ายังเปิด |
| T-N3 | ถอด LAN ของ client → ข้อความถูกต้อง, ไม่มีขายค้าง |
| T-N4 | รีบูต/ไฟดับเซิร์ฟเวอร์กลางธุรกรรม (ทุกขั้น 8–12) → recovery ถูกต้อง ไม่ขายซ้ำ/ไม่คิดเงินซ้ำ |
| T-N5 | Sleep/Hibernate ของ Laptop → พฤติกรรม, การตั้ง power plan |
| T-N6 | 5 client ขายพร้อมกันสินค้าเดียวกัน (กับ Mock ที่จำลอง atomic reserve; ภายหลังกับ Warehouse จริง) |
| T-N7 | PostgreSQL restart/ restore จาก backup |

### 7.4 ข้อสรุปสถานะ
| รายการ | สถานะ |
|---|---|
| สแกนเนอร์ keyboard-wedge ทำงานกับ Thai layout | **NOT TESTED / UNKNOWN** |
| พิมพ์ไทยบน ESC/POS (code page ไทย) | **NOT TESTED / UNKNOWN** (เส้นทางเดิมพิมพ์ไทยไม่ได้ — ยืนยันจากโค้ด) |
| พิมพ์ไทยแบบ raster | **NOT TESTED** (ยังไม่มีในโค้ด) |
| ลิ้นชักเงิน | **NOT TESTED** |
| Chrome ↔ Local Print Agent | **NOT TESTED** (ยังไม่มี Agent) |
| Internet ล่มแต่ขายได้ | **NOT TESTED** (ขึ้นกับตำแหน่ง Warehouse) |
| รุ่นเครื่องพิมพ์/สแกนเนอร์ | **UNKNOWN** (ต้องข้อมูลจากผู้ใช้/IT) |

---

## 8. ข้อกำหนดข้ามส่วน (Cross-cutting)
1. **Single source of truth ของการคำนวณ = backend** (Decimal). Frontend คำนวณซ้ำเพื่อแสดงผลได้ แต่ต้องมี golden tests ร่วมกัน (ของเดิม `quote.ts` ซ้ำกับ `pricing.js` ไม่มีชุดทดสอบข้าม — G pricing)
2. **Thai:** UTF-8 ทั้งเส้นทาง; DB collation/ค้นหา; ฟอนต์ใบเสร็จ/PDF (pdfkit Helvetica ใช้ไม่ได้ — ต้องฝังฟอนต์ไทย); หน้าจอไทย (i18n ของเดิม: ตรวจก่อน)
3. **Security:** สิทธิ์ตามบทบาท (DBD §3.1), step-up สำหรับ override/void/refund/reconcile, audit ทุกการกระทำสำคัญ, secrets นอก repo
4. **Test strategy:** unit (pricing golden), integration (Postgres + Mock Warehouse เลียนแบบความล้มเหลว), concurrency (S5), chaos (kill process ระหว่าง T-step), hardware (§7). ปรับ test harness ให้พกพา Windows (ปัญหา `helpers.js` + EPERM ใน Phase 1.2b)
5. **Feature ที่ถูกกระทบจากสถาปัตยกรรมใหม่ (ห้ามลบจนกว่าอนุมัติ — C-16):** ออเดอร์ออนไลน์/พอร์ทัลลูกค้า/Hub Sync(อนุมัติลบแล้ว)/External API & MCP/Franchisor role — การคงหรือลบ = PENDING (P-11)
