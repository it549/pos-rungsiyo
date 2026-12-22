# Phase 1.4 — Warehouse Integration: **Proposed** API Contract (Specification)

> ## ⚠️ สถานะเอกสาร: PROPOSED CONTRACT — ไม่ใช่ API ที่มีอยู่จริง
> Warehouse ยังอยู่ระหว่างพัฒนา และ **ไม่มีสเปก/Endpoint/Schema ที่ยืนยัน** (Decision Register U-01, Phase 1.1 §0.1)
> เอกสารนี้เป็นข้อเสนอให้ **ส่งทีม Warehouse รีวิว/แก้ไข** — ทุก endpoint ชื่อ field รหัสข้อผิดพลาด และตัวเลขเวลาที่ระบุ เป็น "ค่าที่เสนอ" ห้ามนำไป implement ก่อนที่ทีม Warehouse ตอบรับ
> ไม่มีการ implement ใดๆ ใน Phase นี้ (ตามข้อจำกัด §12)

อ้างอิง: Decision Register (DR) `PHASE_1_4_BUSINESS_DECISION_REGISTER.md` · Target Architecture (TA) · Database Design (DBD)
Decisions ที่เป็นฐาน: C-02/C-04 (Warehouse เป็นเจ้าของสินค้า/สต็อก/reservation/receiving; POS ไม่เข้า DB ตรง), C-05/C-06 (Block Sale), C-08 (กันซ้ำ)

---

## 1. Design Principles
1. **POS ไม่คำนวณสต็อกเอง** — Warehouse เป็นผู้ชี้ขาด availability; ค่าใน Product Cache เป็นแค่ข้อมูลประกอบ
2. **ทุกคำสั่งที่เปลี่ยนสถานะ (reserve/confirm/release/reverse/return) idempotent** — ส่งซ้ำได้ปลอดภัยและต้องได้ผลเดิม
3. **ทุกการจอง ผูกกับ `external_ref` = `sale_uuid` ของ POS** — ใช้สอบถามผลเมื่อ response หาย
4. **State-based idempotency ซ้อนกับ Idempotency-Key** — คำสั่งซ้ำบน state ปลายทางเดิมให้ 200 (no-op) ไม่ใช่ error
5. **Warehouse เป็นผู้ถือเวลาหมดอายุของ reservation** (`expires_at`) — POS ห้ามใช้นาฬิกาตัวเองตัดสินว่า "หมดอายุ"
6. **ปริมาณ/เงินเป็นสตริงทศนิยม** (เช่น `"2.500"`) ห้ามใช้ JSON number เพื่อหลีกเลี่ยง floating point (C-14)
7. Warehouse ไม่ต้องรู้เรื่องการชำระเงินหรือ VAT ของ POS นอกจากข้อมูลอ้างอิงที่จำเป็น

## 2. Conventions (ใช้ร่วมทุก endpoint)

| หัวข้อ | ข้อเสนอ |
|---|---|
| Base URL | `https://<warehouse-host>/v1` (host/โปรโตคอลใน LAN = **UNKNOWN**, U-02) |
| Format | JSON UTF-8 (รองรับไทย); เวลาเป็น ISO-8601 UTC (`2026-12-22T08:30:00Z`) |
| **Authentication** | `Authorization: Bearer <service-token>` — token ระดับ "POS client" หนึ่งชุดต่อติดตั้ง (หมุนเวียนได้); ทางเลือก: mTLS/HMAC — **PENDING Warehouse Team (U-03)**. Token เก็บเป็น secret ใน env ของ backend POS **ห้ามส่งไปเบราว์เซอร์** |
| Tracing | `X-Request-Id: <uuid>` (POS สร้างต่อคำขอ, Warehouse ส่งกลับ/บันทึก), `X-POS-Terminal: <terminal_id>` (ไม่ใช่ข้อมูลยืนยันตัว) |
| **Idempotency** | Header `Idempotency-Key: <string ≤ 128>` **บังคับ** บน POST ที่เปลี่ยนสถานะ. กฎ: key เดิม+body เดิม → ตอบผลเดิม (HTTP เดิม พร้อม `Idempotent-Replayed: true`); key เดิม+body ต่างกัน → `422 IDEMPOTENCY_KEY_REUSED`; key เดิมกำลังประมวลผลอยู่ → `409 IDEMPOTENCY_IN_PROGRESS` (client รอแล้ว retry); Warehouse เก็บ key อย่างน้อย **7 วัน** (PENDING) |
| รูปแบบ key ของ POS | `reserve:{sale_uuid}:{attempt}` · `confirm:{sale_uuid}` · `release:{sale_uuid}:{attempt}` · `reverse:{sale_uuid}` · `return:{return_uuid}` — ใช้ UUID ถาวรที่เก็บใน DB ของ POS **ก่อน** ส่งคำขอ (DBD: `idempotency_record`, `warehouse_integration_log`) |
| Error body | `{ "error": { "code": "INSUFFICIENT_STOCK", "message": "…", "retryable": false, "details": {…}, "request_id": "…" } }` |
| Pagination | cursor-based: `?cursor=<opaque>&limit=<1..500>` → `{ items:[…], next_cursor, has_more }` |
| Versioning | path `/v1`; field ใหม่ต้องไม่ทำให้ client เดิมพัง |
| จำนวน | `quantity` เป็นสตริง scale ≤ 3 (PENDING P-03 หากมีหน่วยนับหลายระดับ) |

### Timeout / Retry มาตรฐาน (ค่าเสนอ — PENDING P-10)

| ประเภท | Connect | Read (ทั้งคำขอ) | Retry | Backoff |
|---|---|---|---|---|
| GET (lookup/availability/sync) | 2 s | 5 s (sync 30 s) | 2 ครั้ง | 300 ms → 900 ms + jitter ±30% |
| POST reserve | 2 s | 5 s | 2 ครั้ง (key เดิม) แล้วสอบถามสถานะ (§6) | 500 ms → 1.5 s |
| POST confirm | 2 s | 10 s | key เดิม ซ้ำได้ใน background จนกว่าจะสำเร็จ/ผู้ดูแลตัดสิน | 1 s → 2 s → 5 s → 15 s → 30 s → 60 s (คงที่ 60 s) |
| POST release / reverse / return | 2 s | 10 s | เหมือน confirm | เหมือน confirm |
| Health | 1 s | 2 s | ไม่ retry (poll ทุก 10 s) | — |
- **Retry เฉพาะ**: timeout, connection error, `429` (เคารพ `Retry-After`), `502/503/504`, `409 IDEMPOTENCY_IN_PROGRESS`. **ห้าม retry** `4xx` อื่นๆ (ผลคงเดิม)
- **ห้ามสร้าง key ใหม่เพื่อ retry คำสั่งเดิม** — ต้องใช้ key เดิมเสมอ (ยกเว้นการจองรอบใหม่หลังหมดอายุ → `attempt` เพิ่ม)
- Circuit breaker ที่ POS: ล้มเหลวติดกัน ≥ 3 ครั้ง ใน 30 วินาที → ถือว่า Warehouse "ไม่พร้อม" (ปุ่มยืนยันขายถูกปิด C-05) จนกว่า health ผ่านต่อเนื่อง 2 ครั้ง

### Reservation State Machine (ข้อเสนอ)
```
        create                 confirm                 reverse (full)
(none) ───────► ACTIVE ───────────────► CONFIRMED ───────────────────► REVERSED
                  │  \                      │
                  │   \ expires_at          └─ return (partial) ──► CONFIRMED (มี returned_quantity)
          release │    ▼
                  ▼  EXPIRED
              RELEASED
```
| คำสั่ง | บน state | ผล |
|---|---|---|
| confirm | ACTIVE | → CONFIRMED (ตัดสต็อกจริง, สร้าง stock movement ประเภทขาย) |
| confirm | CONFIRMED | 200 no-op (ข้อมูลเดิม) |
| confirm | EXPIRED | 409 `RESERVATION_EXPIRED` (หรือจองใหม่อัตโนมัติถ้าส่ง `allow_reacquire:true` และสต็อกพอ) |
| confirm | RELEASED / REVERSED | 409 `INVALID_STATE` |
| release | ACTIVE | → RELEASED |
| release | RELEASED / EXPIRED | 200 no-op |
| release | CONFIRMED | 409 `INVALID_STATE` (ต้อง reverse) |
| reverse | CONFIRMED | → REVERSED (คืนสต็อก) |
| reverse | REVERSED | 200 no-op |
| reverse | ACTIVE | 409 `INVALID_STATE` (ให้ release) |

---

## 3. Endpoints

### 3.1 Product Lookup
| | |
|---|---|
| Method / Endpoint | `GET /v1/products/{warehouse_product_id}` และ `GET /v1/products?q=&barcode=&limit=&cursor=` |
| จุดประสงค์ | ดึงรายละเอียดสินค้า (ใช้ตอน refresh แถวเดียว หรือค้นเมื่อ cache ไม่มี). การค้นหาปกติใช้ **Product Cache ใน POS** (C-13) ไม่เรียกทุกครั้ง |
| Request | query: `q` (ชื่อ/รหัส), `limit` (≤ 50) |
| Response 200 | ```{ "id":"P-1001", "sku":"SKU-1", "name":"สายชาร์จ USB-C", "category":"อุปกรณ์เสริม", "unit":"PCS", "barcodes":[{"code":"8851234567890","kind":"MANUFACTURER","is_primary":true}], "price":{"amount":"107.00","currency":"THB","vat_mode":"INCLUSIVE","vat_rate":"7.0000"}, "track_serial":false, "warranty_months":0, "is_active":true, "catalog_version":"17", "updated_at":"…" }``` |
| Error | 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 404 `PRODUCT_NOT_FOUND`, 429, 503 `WAREHOUSE_UNAVAILABLE` |
| Auth | Bearer |
| Idempotency | ไม่จำเป็น (GET, safe) |
| Timeout/Retry | GET มาตรฐาน |
| **PENDING** | ฟิลด์ `price`/`vat_*`/`cost` ใครเป็นเจ้าของ (P-01, U-05); หน่วยนับหลายระดับ (P-03); ราคาหลายระดับ (P-02) — ถ้า Warehouse ไม่เป็นเจ้าของราคา ให้ตัด object `price` ออกและ POS ถือราคาเอง |

### 3.2 Barcode Lookup
| | |
|---|---|
| Method / Endpoint | `GET /v1/barcodes/{code}` |
| จุดประสงค์ | เมื่อสแกนแล้ว **ไม่พบใน cache** (สินค้าใหม่/ cache ยังไม่ sync) ให้ถาม Warehouse ก่อนฟ้องว่าไม่พบ |
| Response 200 | ออบเจกต์สินค้าเหมือน 3.1 + `matched_barcode` |
| Error | 404 `BARCODE_NOT_FOUND`, 409 `BARCODE_AMBIGUOUS` (barcode ผูกหลายสินค้า — ควรไม่เกิด; ขอให้ Warehouse รับประกัน unique), 429, 503 |
| Idempotency | ไม่จำเป็น |
| หมายเหตุ | POS ต้องใส่สินค้าที่ได้ลง cache ทันที (upsert) แต่ **ไม่ถือว่าเป็นการยืนยันขาย** |

### 3.3 Stock Availability (non-binding)
| | |
|---|---|
| Method / Endpoint | `POST /v1/stock/availability` (batch; ใช้ POST เพราะรายการยาว — ไม่เปลี่ยนสถานะ) |
| Request | ```{ "lines":[ {"warehouse_product_id":"P-1001","quantity":"2.000"} ] }``` |
| Response 200 | ```{ "as_of":"…", "lines":[ {"warehouse_product_id":"P-1001","requested":"2.000","available":"5.000","sufficient":true} ] }``` |
| Error | 400 `VALIDATION_ERROR`, 404 `PRODUCT_NOT_FOUND` (รายบรรทัดใน details), 429, 503 |
| Idempotency | ไม่จำเป็น (read-only) |
| **คำเตือน** | ผลเป็นข้อมูลชั่วคราว **ห้ามใช้ยืนยันขาย** — การยืนยันต้องผ่าน Reservation เท่านั้น (C-05) |
| `available` | = on-hand − reserved ที่ Warehouse นิยาม (PENDING; ระบุคลัง/สาขาหากมีหลายแห่ง) |

### 3.4 Stock Reservation
**3.4.1 Create** — `POST /v1/reservations`
| | |
|---|---|
| Headers | `Idempotency-Key: reserve:{sale_uuid}:{attempt}` (บังคับ) |
| Request | ```{ "external_ref":"<sale_uuid>", "attempt":1, "terminal":"POS-01", "ttl_seconds":900, "lines":[ {"line_no":1,"warehouse_product_id":"P-1001","quantity":"2.000","catalog_version":"17"} ] }``` |
| Response 201 | ```{ "reservation_id":"R-9001", "external_ref":"<sale_uuid>", "attempt":1, "status":"ACTIVE", "expires_at":"2026-12-22T08:45:00Z", "lines":[ {"line_no":1,"warehouse_product_id":"P-1001","reserved_quantity":"2.000","unit_price_snapshot":{…optional}} ] }``` |
| Replay | key เดิม → 201/200 เดิม + `Idempotent-Replayed: true` |
| Errors | 400 `VALIDATION_ERROR` · 404 `PRODUCT_NOT_FOUND` (details ระบุบรรทัด) · **409 `INSUFFICIENT_STOCK`** (details: รายบรรทัด `available_quantity`; **ไม่จองบางส่วน — all-or-nothing**) · 409 `PRODUCT_CHANGED` (`catalog_version` ไม่ตรง; details ส่งเวอร์ชันล่าสุด) · 409 `PRODUCT_INACTIVE` · 409 `DUPLICATE_EXTERNAL_REF` (external_ref+attempt เดิมที่ body ต่าง) · 422 `IDEMPOTENCY_KEY_REUSED` · 429 · 503 `WAREHOUSE_UNAVAILABLE` |
| Timeout/Retry | read 5 s; retry 2 ครั้งด้วย key เดิม; ยังไม่รู้ผล → §6 S1 |
| `ttl_seconds` | POS ขอ; Warehouse อาจกำหนดเพดานและตอบ `expires_at` จริง (เสนอค่าเริ่มต้น 900 s — D-07) |

**3.4.2 Get** — `GET /v1/reservations/{reservation_id}` และ `GET /v1/reservations?external_ref=<uuid>[&attempt=n]` (สำหรับสอบถามเมื่อ response หาย) · Response: ออบเจกต์เดียวกับ 3.4.1 + `status` · 404 `RESERVATION_NOT_FOUND` (หมายถึง "ยังไม่เคยสร้าง" เมื่อค้นด้วย external_ref — ต้องรับประกัน read-after-write ว่าการสร้างที่เสร็จแล้วค้นพบได้ทันที)

**3.4.3 Extend** — `POST /v1/reservations/{id}/extend` · `Idempotency-Key: extend:{sale_uuid}:{n}` · body `{ "ttl_seconds": 600 }` · 200 `expires_at` ใหม่ · 409 `RESERVATION_EXPIRED` / `INVALID_STATE` · ใช้เมื่อรอโอนเงิน/ลูกค้าตัดสินใจ (D-07) — **PENDING Warehouse Team ว่าจะรองรับหรือไม่**

**3.4.4 List (สำหรับ reconcile)** — `GET /v1/reservations?status=ACTIVE&created_before=<ts>&client=<pos>&cursor=` → ใช้หา "reservation กำพร้า" ที่ POS ไม่รู้จัก

### 3.5 Confirm Sale
| | |
|---|---|
| Method / Endpoint | `POST /v1/reservations/{reservation_id}/confirm` |
| Headers | `Idempotency-Key: confirm:{sale_uuid}` |
| จุดประสงค์ | ตัดสต็อกจริงจากการจองที่ ACTIVE (C-02: Warehouse เป็นผู้ตัด) — เรียกหลัง POS บันทึกชำระเงินครบแล้ว |
| Request | ```{ "sale_uuid":"…", "confirmed_at":"…", "terminal":"POS-01", "cashier_ref":"u-12", "document_no":null, "allow_reacquire":true, "lines":[ {"line_no":1,"warehouse_product_id":"P-1001","quantity":"2.000","serials":["IMEI…"]} ] }``` (`lines` ใช้ตรวจว่าตรงกับที่จอง; ห้ามเพิ่ม/เพิ่มจำนวนเกินที่จอง) |
| Response 200 | ```{ "reservation_id":"R-9001", "status":"CONFIRMED", "confirmed_at":"…", "stock_movement_ids":["M-5001"], "lines":[…] }``` |
| Errors | 404 `RESERVATION_NOT_FOUND` · 409 `RESERVATION_EXPIRED` · 409 `INSUFFICIENT_STOCK` (กรณี `allow_reacquire` แล้วสต็อกไม่พอ) · 409 `INVALID_STATE` (RELEASED/REVERSED) · 409 `LINES_MISMATCH` · 422 `IDEMPOTENCY_KEY_REUSED` · 429 · 503 |
| `allow_reacquire` | ถ้า EXPIRED ให้ Warehouse พยายามจองใหม่แบบอะตอมมิกแล้ว confirm ในคำสั่งเดียว (ลดกรณี "รับเงินแล้วแต่ของหมดอายุ") — **PENDING Warehouse Team** |
| `document_no` | เลขบิลของ POS ถ้ามีตอนนั้น; เสนอ POS ออกเลข **หลัง** confirm สำเร็จ (P-04) จึงเป็น `null` ได้; ถ้าต้องการให้ Warehouse เก็บเลขบิล ต้องมีคำสั่งเสริม `PATCH /v1/reservations/{id}` (PENDING) |
| Timeout/Retry | read 10 s; retry ใน background ด้วย key เดิมจนกว่าจะรู้ผล (§6 S3) |
| Serial/IMEI | ส่งหมายเลขที่ขายให้ Warehouse เฉพาะเมื่อ Warehouse ต้องการ (UNKNOWN) — ถ้าไม่ต้อง ให้ตัดฟิลด์ |

### 3.6 Release Reservation
| | |
|---|---|
| Method / Endpoint | `POST /v1/reservations/{reservation_id}/release` |
| Headers | `Idempotency-Key: release:{sale_uuid}:{attempt}` |
| Request | `{ "reason":"CUSTOMER_CANCELLED|CART_CHANGED|PAYMENT_FAILED|TIMEOUT|OTHER", "note":"…" }` |
| Response 200 | `{ "status":"RELEASED" }` |
| Errors | 404 `RESERVATION_NOT_FOUND` (ถือว่าสำเร็จในมุม POS: ไม่มีอะไรให้ปล่อย) · 409 `INVALID_STATE` (CONFIRMED → ต้อง reverse) · 429 · 503 |
| หมายเหตุ | ถ้า release ล้มเหลวเงียบ ๆ Warehouse ต้องปล่อยเองเมื่อ `expires_at` (ความปลอดภัยชั้นสุดท้าย) |

### 3.7 Sales Cancellation (หลัง Confirm) และ Return
**3.7.1 Reverse (ยกเลิกทั้งบิล)** — `POST /v1/reservations/{id}/reverse` · `Idempotency-Key: reverse:{sale_uuid}` · body `{ "reason":"…", "approved_by":"u-3", "restock_condition":"RESELLABLE" }` · 200 `{ "status":"REVERSED", "stock_movement_ids":[…] }` · Errors: 409 `INVALID_STATE` (ยัง ACTIVE → release; หรือถูกคืนบางส่วนแล้ว → เสนอ `ALREADY_PARTIALLY_RETURNED`), 404, 429, 503
**3.7.2 Return (คืนบางรายการ)** — `POST /v1/reservations/{id}/returns` · `Idempotency-Key: return:{return_uuid}` · body `{ "return_uuid":"…", "lines":[ {"line_no":1,"quantity":"1.000","condition":"RESELLABLE|DAMAGED","reason":"…"} ] }` · 201 `{ "return_id":"RT-1", "lines":[…] }` · Errors: 409 `RETURN_EXCEEDS_SOLD`, 409 `INVALID_STATE`, 404, 429, 503
- **PENDING:** รหัสสภาพสินค้า/การนำกลับเข้าสต็อก (Warehouse Team), ระยะเวลาที่ยกเลิก/คืนได้ (Business Owner), เอกสารภาษีที่ต้องออก (Accounting) — DR D-08

### 3.8 Stock / Product Synchronization
| | |
|---|---|
| Method / Endpoint | `GET /v1/sync/products?cursor=&limit=` (สินค้า+barcode+ราคา+ธง) และ `GET /v1/sync/stock?cursor=&limit=` (สำเนาจำนวนคงเหลือ — **advisory**) |
| Request | `cursor` ว่าง = เริ่มต้นทั้งหมด (full sync); มิฉะนั้นต่อจาก `next_cursor` |
| Response 200 | ```{ "items":[ {…product…, "deleted":false} , {"id":"P-77","deleted":true} ], "next_cursor":"c-abc", "has_more":true, "server_time":"…" }``` — แถว `deleted:true` เป็น tombstone (ต้องมี หรือมี `GET /sync/deleted`) |
| ข้อกำหนด | ลำดับคงที่ (stable ordering) และ cursor ต้องไม่ข้ามรายการเมื่อมีการอัปเดตระหว่างอ่านหน้า; ผลซ้ำ (ส่ง cursor เดิมซ้ำ) ได้ผลเดิม |
| ฝั่ง POS | upsert หน้าละ 1 transaction แล้ว **ค่อยเลื่อน cursor** (ถ้าล้มกลางทาง = อ่านหน้าเดิมซ้ำได้ ไม่เสียหาย เพราะ upsert idempotent); บันทึก `sync_run` (DBD) |
| Errors | 400 `INVALID_CURSOR` (→ POS ทำ full sync ใหม่), 429, 503 |
| Idempotency | ไม่จำเป็น |
| Push (ทางเลือก) | Webhook `product.updated` (HMAC) เป็นตัวเสริมลดความหน่วง — **PENDING Warehouse Team**; ห้ามพึ่ง push อย่างเดียว |
| ข้อควรระวัง | `stock` ที่ sync มา **ไม่ใช่ master** และไม่ใช้ยืนยันขาย (C-05); ในโมเดลข้อมูลต้องตั้งชื่อให้เห็นว่าเป็นสำเนา (DBD `cached_stock_qty`, `cached_stock_as_of`) |

### 3.9 Health
`GET /v1/health` → `{ "status":"ok", "version":"…", "time":"…" }`; ใช้โดย POS poll ทุก 10 วินาที (แสดงสถานะ + circuit breaker). ไม่ต้อง auth ก็ได้หากอยู่ใน LAN (PENDING)

### 3.10 Endpoints ที่ **เงื่อนไข** ตาม Decision (ส่งให้ Warehouse พิจารณา)
| Endpoint | เงื่อนไข | สรุป |
|---|---|---|
| `POST /v1/barcodes/internal` (DR D-04) | ถ้า Warehouse เป็นผู้ออกบาร์โค้ดภายใน | Request `{ "warehouse_product_id":"P-…" }` + `Idempotency-Key: barcode:{product}:{request_uuid}` → 201 `{ "code":"2000000012345","kind":"INTERNAL" }`; Errors: 409 `PRODUCT_HAS_INTERNAL_BARCODE` (คืนของเดิม), 404 |
| `POST /v1/products` (สร้างสินค้าใหม่) | ถ้า POS ต้องสร้างสินค้า (ตอนนี้ POS มี UI สร้างสินค้า — จะถูกปิดเมื่อเป็น cache) | **PENDING** (ควรสร้างที่ Warehouse โดยตรง ไม่ผ่าน POS) |
| `POST /v1/purchase-orders`, `GET /v1/goods-receipts?po_ref=` (DR D-05) | ถ้า PO อยู่ใน POS แต่รับของที่ Warehouse | ส่งเอกสาร PO (อ้างเลข) ให้ Warehouse; อ่านผลการรับของกลับ — **PENDING ทั้งหมด** |

---

## 4. Error Code Catalogue (ข้อเสนอ)

| HTTP | `code` | retryable | ความหมาย / POS ต้องทำ |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | ไม่ | รูปแบบผิด — บั๊กของ POS; log + แจ้งผู้ดูแล |
| 401 | `UNAUTHENTICATED` | ไม่ | token ผิด/หมดอายุ — แจ้งผู้ดูแล, บล็อกขาย |
| 403 | `FORBIDDEN` | ไม่ | token ไม่มีสิทธิ์ |
| 404 | `PRODUCT_NOT_FOUND` / `BARCODE_NOT_FOUND` / `RESERVATION_NOT_FOUND` | ไม่ | ตามชื่อ (ความหมายของ RESERVATION_NOT_FOUND ตอน query ด้วย external_ref = ยังไม่เคยสร้าง) |
| 409 | `INSUFFICIENT_STOCK` | ไม่ | สต็อกไม่พอ — แสดง `available` รายบรรทัดให้แก้ตะกร้า |
| 409 | `PRODUCT_CHANGED` | ไม่ (หลัง refresh) | ราคา/ข้อมูลสินค้าเปลี่ยน — refresh สินค้าแล้วคำนวณใหม่ให้ผู้ใช้ยืนยัน |
| 409 | `PRODUCT_INACTIVE` | ไม่ | สินค้าถูกปิด/ลบ |
| 409 | `RESERVATION_EXPIRED` | ไม่ | ต้องจองใหม่ (§6 S4) |
| 409 | `INVALID_STATE` | ไม่ | state machine ไม่อนุญาต — สอบถามสถานะจริงแล้วจัดสถานะ POS ให้ตรง |
| 409 | `LINES_MISMATCH` | ไม่ | บั๊ก/ตะกร้าเปลี่ยนหลังจอง |
| 409 | `RETURN_EXCEEDS_SOLD` | ไม่ | คืนเกินจำนวนที่ขาย |
| 409 | `IDEMPOTENCY_IN_PROGRESS` | **ใช่** | รอแล้ว retry key เดิม |
| 422 | `IDEMPOTENCY_KEY_REUSED` | ไม่ | key เดิม body ต่าง — บั๊ก POS |
| 429 | `RATE_LIMITED` | **ใช่** | เคารพ `Retry-After` |
| 500 | `INTERNAL_ERROR` | **ใช่ (จำกัด)** | ผลไม่ทราบ → ถือเป็น UNKNOWN outcome (§6) |
| 502/503/504 | `WAREHOUSE_UNAVAILABLE` | **ใช่** | ผลไม่ทราบสำหรับ POST → UNKNOWN outcome; GET → retry |
| (client) | timeout/connection error | **ใช่** | ผลไม่ทราบ → UNKNOWN outcome |

---

## 5. ตารางสรุป Endpoint

| # | Endpoint | Method | Idempotency-Key | Read timeout | Retry |
|---|---|---|---|---|---|
| 3.1 | `/v1/products/{id}`, `/v1/products` | GET | – | 5 s | 2 |
| 3.2 | `/v1/barcodes/{code}` | GET | – | 5 s | 2 |
| 3.3 | `/v1/stock/availability` | POST (read-only) | – | 5 s | 2 |
| 3.4 | `/v1/reservations` | POST | `reserve:{sale}:{attempt}` | 5 s | 2 → สอบถาม |
| 3.4 | `/v1/reservations/{id}` / `?external_ref=` | GET | – | 5 s | 2 |
| 3.4 | `/v1/reservations/{id}/extend` | POST | `extend:{sale}:{n}` | 5 s | 2 |
| 3.5 | `/v1/reservations/{id}/confirm` | POST | `confirm:{sale}` | 10 s | background จนรู้ผล |
| 3.6 | `/v1/reservations/{id}/release` | POST | `release:{sale}:{attempt}` | 10 s | background |
| 3.7 | `/v1/reservations/{id}/reverse` | POST | `reverse:{sale}` | 10 s | background |
| 3.7 | `/v1/reservations/{id}/returns` | POST | `return:{return_uuid}` | 10 s | background |
| 3.8 | `/v1/sync/products`, `/v1/sync/stock` | GET | – | 30 s | 2 |
| 3.9 | `/v1/health` | GET | – | 2 s | – |

---

## 6. Failure Scenario Analysis

สัญลักษณ์: `sale.stock_state` = สถานะฝั่ง POS ของการจอง/ตัดสต็อก (DBD): `NONE, RESERVING, RESERVED, CONFIRMING, CONFIRMED, RELEASING, RELEASED, UNKNOWN`

### S1 — Warehouse รับคำขอแล้วแต่ Response หาย (reserve)
- **อาการ:** POS timeout/connection reset หลังส่ง `POST /reservations`
- **ความเสี่ยง:** ถ้า POS ถือว่าล้มเหลวแล้วจองใหม่ → จองซ้ำ (สต็อกถูกล็อก 2 เท่า) หรือ ขาย 2 ครั้ง
- **การจัดการ:** (1) sale อยู่ `stock_state = RESERVING` พร้อมบันทึก `warehouse_integration_log` (key+request hash) **ก่อนส่ง**; (2) retry ด้วย **key เดิม** ≤ 2 ครั้ง; (3) ถ้ายังไม่ทราบผล → `GET /reservations?external_ref=…&attempt=…`: พบ → ใช้ต่อ (`RESERVED`); 404 → ยืนยันว่าไม่เคยสร้าง → ส่ง key เดิมใหม่ได้ปลอดภัยหรือคืนสถานะ `FAILED`; (4) ยังติดต่อไม่ได้ → `UNKNOWN`: UI ปิดการยืนยัน, resolver background ลองต่อ, ไม่มีการจองรอบใหม่ด้วย key ใหม่
- **ผล:** ไม่มีการจองซ้ำ; สต็อกที่ค้างหมดอายุเองตาม TTL

### S2 — Reservation สำเร็จแต่ POS ไม่ทราบผล (รวมกรณี POS/เครื่อง crash)
- **การจัดการ:** Recovery job ตอน backend เริ่ม และทุก 30 วินาที: ค้นหา sale ที่ `stock_state IN (RESERVING, UNKNOWN)` → สอบถามด้วย `external_ref`; ผล ACTIVE → ผูก `reservation_id` แล้วให้ cashier ดำเนินการต่อ/ยกเลิกได้ · EXPIRED/ไม่พบ → ปิด sale เป็น `FAILED` หรือเปิดให้จองใหม่
- **กำพร้าฝั่ง Warehouse:** reservation ที่ไม่มี sale ใน POS (POS ล่มก่อนบันทึกตาม §2) → หมดอายุเอง; งาน reconcile (รายวัน) เรียก `GET /reservations?status=ACTIVE&created_before=` เทียบกับ DB — ถ้าพบที่ POS ไม่รู้จัก → `release` + บันทึก incident
- **ลำดับสำคัญ:** POS ต้อง **commit บันทึกเจตนา (sale + idempotency + log) ก่อนส่ง HTTP** เสมอ (DBD §Transaction Boundaries)

### S3 — Confirm Sale สำเร็จแต่ POS ไม่ได้รับ Response
- **ความเสี่ยงสูงสุด:** เงินรับแล้ว Warehouse ตัดสต็อกแล้ว แต่ POS ไม่รู้
- **การจัดการ:** (1) `stock_state = CONFIRMING`, `payment` ถูกบันทึกแล้วและ **ไม่แก้**; (2) retry key `confirm:{sale}` (คืนผลเดิมถ้า Warehouse ทำสำเร็จแล้ว); (3) ไม่สำเร็จ → `GET /reservations/{id}` ถ้า `CONFIRMED` → ปิดการขายฝั่ง POS (ออกเลขบิล, `status = CONFIRMED`, พิมพ์); (4) ถ้ายังไม่ทราบ: sale ค้าง `PENDING/CONFIRMING`; **ไม่พิมพ์ใบเสร็จสุดท้าย, ไม่ให้ตะกร้าใหม่ซ้ำรายการนี้**, แสดงในรายการ "รอยืนยัน" ให้ผู้ดูแลเห็น; background retry ต่อไปเรื่อย ๆ; เกินเกณฑ์เวลา (ค่าเสนอ 5 นาที) แจ้งเตือน
- **ห้าม:** ยกเลิกบิลหรือคืนเงินจนกว่าจะรู้สถานะจริงของ reservation (ถ้า CONFIRMED แล้วต้อง `reverse` ไม่ใช่ `release`)

### S4 — Reservation หมดอายุ
- **ก่อนชำระ:** ตรวจ `expires_at` (ของ Warehouse) ก่อนเริ่มรับเงิน; ใกล้หมด (< 60 s) → `extend`; ไม่ได้ → จองใหม่ (`attempt+1`) ก่อนรับเงิน
- **หลังรับเงินแล้ว (กรณีโอนช้า):** confirm ได้ `RESERVATION_EXPIRED` → ส่ง confirm ใหม่ด้วย `allow_reacquire:true` (ถ้า Warehouse รองรับ) → สต็อกยังพอ = สำเร็จ; ไม่พอ (`INSUFFICIENT_STOCK`) → sale = `FAILED` สาเหตุ `FAILED_AFTER_PAYMENT` → เข้า **Refund/Reconciliation flow** (TA §Recovery): ผู้มีสิทธิ์คืนเงินตามรายการ `REFUND` (ไม่ลบ payment เดิม), หรือเสนอสินค้าที่เหลือ/รอของ — เป็นกระบวนการธุรกิจ (PENDING Business Owner)
- **ลดความเสี่ยง:** TTL ยาวพอสำหรับโอนเงิน; แสดงตัวนับเวลาให้พนักงาน

### S5 — ขายจาก POS หลายเครื่องพร้อมกัน
- **การจัดการ:** Warehouse ต้องจอง **อะตอมมิก** (available = on-hand − reserved; `UPDATE … WHERE available ≥ n`) — ผู้แพ้ได้ `409 INSUFFICIENT_STOCK` + `available`; POS ไม่คำนวณเอง (C-02); ไม่มีการจองบางส่วน
- **ทดสอบที่ต้องมี:** 2–5 client จองสินค้าเดียวกันพร้อมกัน, ผลรวมการจองสำเร็จ ≤ สต็อก (ต้องใช้ Mock ที่เลียนแบบพฤติกรรมนี้ และทดสอบกับ Warehouse จริงเมื่อพร้อม)

### S6 — กดซ้ำ / ส่งคำขอซ้ำจากเบราว์เซอร์
- POS endpoint ยืนยันขายรับ `sale_uuid` (client สร้างตอนเริ่ม checkout); `UNIQUE(sale_uuid)`; คำขอที่สองคืนผลของ sale เดิมโดยไม่สร้างใหม่ (DBD `idempotency_record`)

### S7 — Release/Reverse/Return response หาย
- ใช้ key เดิม retry ใน background; state-based idempotency ทำให้ซ้ำปลอดภัย; POS เปลี่ยนสถานะภายในเมื่อ Warehouse ยืนยันเท่านั้น (`RELEASING`→`RELEASED`)

### S8 — เงื่อนไขอื่นที่ต้องครอบคลุม
| กรณี | การจัดการที่เสนอ |
|---|---|
| ราคา/ข้อมูลสินค้าเปลี่ยนระหว่างตะกร้า | `409 PRODUCT_CHANGED` → refresh, แสดงราคาใหม่ให้พนักงานยืนยัน |
| สินค้าถูกลบ/ปิดที่ Warehouse | `409 PRODUCT_INACTIVE`; POS ติดธง `DELETED_UPSTREAM` |
| นาฬิกาเครื่อง POS กับ Warehouse เบี่ยง | ใช้ `expires_at` จาก Warehouse เท่านั้น; log เวลา server_time เทียบ |
| Warehouse restart กลางคำสั่ง | idempotency ต้องเก็บถาวร (ไม่ใช่ memory) — **เงื่อนไขที่ POS ต้องขอจาก Warehouse** (ระบบเดิมของ POS ทำผิดข้อนี้: `idempotencyCache` ใน memory ที่ `routes/external.js`, G13 §4) |
| Sync หน้าครึ่งทาง | ไม่เลื่อน cursor จนกว่า transaction upsert สำเร็จ |
| Unknown เกินเวลา | แจ้งผู้ดูแล; การแก้ไขด้วยมือต้องมี audit และผ่านนโยบาย P-09 |

---

## 7. ข้อกำหนดที่ต้องขอจากทีม Warehouse (Checklist)

| # | ข้อ | หมายเหตุ |
|---|---|---|
| 1 | ยืนยันว่า Warehouse จะมี reservation (จอง/ยืนยัน/ปล่อย/หมดอายุ) หรือเสนอแนวทางแทน | หัวใจของ C-05 |
| 2 | ความสามารถ idempotency แบบ **ถาวร** + `external_ref` unique | S1–S3 |
| 3 | การจองแบบ all-or-nothing, อะตอมมิก, ไม่ oversell (หรือกำหนดกติกา) | S5 |
| 4 | รูปแบบ cursor/tombstone สำหรับ sync + rate limit + จำนวนสินค้าทั้งหมด | D-10, U-04 |
| 5 | `allow_reacquire`, `extend`, TTL สูงสุด | D-07, S4 |
| 6 | Authentication ที่รองรับ | U-03 |
| 7 | ความเป็นเจ้าของราคา/ต้นทุน/VAT/หลายราคา/หลายหน่วย | P-01..P-03, U-05 |
| 8 | การออกบาร์โค้ดภายใน | D-04 |
| 9 | PO / Goods Receiving ฝั่ง Warehouse | D-05 |
| 10 | Reverse/Return + สภาพสินค้า | D-08 |
| 11 | Webhook (ถ้ามี) | D-10 |
| 12 | Sandbox/Mock server สำหรับทดสอบร่วมกัน + SLA/ความพร้อมใช้งาน | RM |
| 13 | ที่ตั้ง/เครือข่ายของ Warehouse API (LAN?) | U-02 |

## 8. ข้อเสนอเรื่อง Mock Warehouse (ยังไม่ implement)
ระหว่างที่ Warehouse ยังไม่พร้อม ให้ทำ Mock ตามสเปกนี้ **หลังได้รับการรีวิวจากทีม Warehouse** เท่านั้น เพื่อไม่ให้ POS ผูกกับ contract ที่ Warehouse ไม่ยอมรับ; Mock ต้องเลียนแบบความล้มเหลว (timeout, response หาย, หมดอายุ, 409) เพื่อทดสอบ §6 ทั้งหมด
