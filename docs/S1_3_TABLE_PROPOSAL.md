# S1.3 — ข้อเสนอโครงสร้างตาราง 

> สถานะ: อนุมัติแล้ว (C-26) และสร้างใน migration `20261228000000_s1_3_foundation`
> อ้างอิง: `PHASE_1_4_DATABASE_DESIGN.md` §3 · คำตัดสิน C-23, C-14, C-17

## ขอบเขต
เพิ่มตารางใหม่ 12 ตาราง ด้วย migration เดียว **ไม่แก้คอลัมน์ตารางเดิม ไม่เปลี่ยนการทำงานของแอป** (ยังไม่มีโค้ดเรียกใช้ตารางเหล่านี้)

ข้อกำหนดร่วม: PK เป็น `Int autoincrement` ให้เข้ากับตารางเดิม · เวลาเป็น `timestamptz` · สถานะเป็น `text` + `CHECK` · ไม่มีคอลัมน์เงินในรอบนี้

## 1. สิทธิ์และบทบาท
| ตาราง | คอลัมน์ | ข้อบังคับ |
|---|---|---|
| `roles` | id, code, name, created_at | UQ code |
| `permissions` | id, code, name | UQ code |
| `role_permissions` | role_id, permission_id | PK คู่ · ลบ role/permission แล้วลบแถวตาม |
| `user_roles` | user_id, role_id | PK คู่ · FK → `User` |

Seed: บทบาท `admin`, `cashier` และสิทธิ์ 6 ตัวที่ใช้อยู่ (`discount`, `returns`, `reports`, `inventory`, `customers`, `purchasing`)
ระบบยังอ่านสิทธิ์จาก `User.role` / `User.permissions` เหมือนเดิม การย้ายมาใช้ตารางใหม่เป็นงานถัดไป

## 2. Audit log
| ตาราง | คอลัมน์ | ข้อบังคับ |
|---|---|---|
| `audit_logs` | id (bigint), occurred_at, actor_user_id?, actor_name, terminal_id?, action, entity_type, entity_id, before (jsonb)?, after (jsonb)?, reason?, request_id?, ip? | trigger ห้าม UPDATE/DELETE · index (entity_type, entity_id), (actor_user_id, occurred_at), (action, occurred_at) |

`actor_user_id` ไม่ทำ FK เพื่อให้ประวัติอยู่ครบแม้ลบผู้ใช้ (เก็บ `actor_name` ไว้ด้วย) · ห้ามเก็บรหัสผ่านหรือ token ใน before/after

## 3. การชำระเงิน เลขเอกสาร และเครื่องขาย
| ตาราง | คอลัมน์ | ข้อบังคับ |
|---|---|---|
| `payment_methods` | id, code, name, is_active, requires_reference, opens_cash_drawer, sort_order | UQ code |
| `document_sequences` | name (PK), prefix, next_value (bigint), reset_policy, updated_at | CK next_value > 0 |
| `terminals` | id, name, print_agent_id?, is_active, last_seen_at? | UQ name |

Seed: `CASH`, `CARD` (เท่าที่ระบบรับอยู่) ไม่ seed เลขเอกสารและเครื่องขาย
เลขบิลยังใช้วิธีเดิม (`count()+1`) จนกว่าฝ่ายบัญชีกำหนดรูปแบบ (P-04)

## 4. เตรียมเชื่อม Warehouse
| ตาราง | คอลัมน์ | ข้อบังคับ |
|---|---|---|
| `idempotency_records` | id, scope, key, request_hash, state, response_status?, response_body?, locked_until?, expires_at, created_at | UQ (scope, key) · CK state ∈ IN_PROGRESS, COMPLETED |
| `warehouse_integration_logs` | id (bigint), request_id, operation, invoice_id?, idempotency_key?, endpoint, http_method, request_hash?, request_body?, response_status?, response_body?, error_code?, outcome?, duration_ms?, attempt, created_at | FK → `Invoice` · CK outcome ∈ SUCCESS, BUSINESS_ERROR, TIMEOUT, NETWORK_ERROR, UNKNOWN |
| `sync_state` | resource (PK), cursor?, last_success_at?, last_error?, catalog_version? | — |
| `sync_runs` | id, resource, mode, status, started_at, finished_at?, items_upserted, items_deleted, error? | CK mode ∈ FULL, INCREMENTAL, RECONCILE |

`operation` ไม่ใส่ CHECK เพราะสัญญา API กับ Warehouse ยังเป็นฉบับเสนอ

## ยังไม่ทำในรอบนี้
| รายการ | รอ |
|---|---|
| `payments` (แบ่งจ่าย/คืนเงิน) | กฎการเงินและการปรับตาราง `Invoice` |
| `product_barcodes` | ใครเป็นผู้ออกบาร์โค้ด |
| `price_adjustments`, `sale_discounts` | กฎส่วนลดและ VAT จากฝ่ายบัญชี |
| `warehouse_outbox` | สัญญา API กับ Warehouse |
| `goods_receipt_refs` | ใครเป็นเจ้าของใบสั่งซื้อ/การรับของ |
| เปลี่ยน Float → Decimal | กฎปัดเศษ (C-10) ทำเป็นงานแยก |

## การตรวจเมื่อทำจริง
- migration บนฐานข้อมูลเปล่าและฐานที่มีข้อมูล แล้ว `prisma migrate diff` ต้องว่าง
- เทสต์ข้อบังคับ: unique, CHECK, และ audit log แก้/ลบไม่ได้
- เทสต์เดิมทั้งหมดต้องผ่าน

## ข้อจำกัด
trigger กันแก้ audit log ไม่กันผู้ที่เป็นเจ้าของฐานข้อมูล (ปิด trigger ได้) ถ้าต้องกันถึงระดับนั้นต้องแยกบัญชีฐานข้อมูลของแอปออกจากบัญชีที่รัน migration
