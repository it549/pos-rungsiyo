# Phase 1.2 — Baseline Testing and System Verification

วันที่ตรวจ: 2026-12-21 · commit `fac750c` · branch `develop`
สถานะที่ใช้: **PASS** = รันจริงและผ่าน · **FAIL** = รันจริงและไม่ผ่าน · **NOT TESTED** = ไม่ได้รัน (ประเมินจากการอ่าน code เท่านั้น) · **BLOCKED** = รันไม่ได้เพราะข้อจำกัดของงานนี้

> **สรุปสั้น:** repo นี้ **ยังไม่มี `node_modules`** ทั้ง backend และ frontend และงานนี้ห้ามติดตั้ง package → Build / Type check / Lint และ test ส่วนใหญ่ (รวม API test ทั้งหมด) เป็น **BLOCKED** ที่รันได้จริงคือ test แบบ pure ที่ไม่พึ่ง package ภายนอก (ผ่านทั้งหมด) ไม่มี flow ธุรกิจใดถูกทดสอบแบบ end-to-end ในรอบนี้ จึง **ไม่สรุปว่า flow ใดผ่าน**

> **หมายเหตุเอกสารอ้างอิง:** งานระบุให้อ่าน `docs/PHASE_1_1_DATABASE_ASSESSMENT.md` — **ไฟล์นี้ไม่มีอยู่จริง** ผล Phase 1.1 ถูกเขียนไว้เป็น §13 ของ `PROJECT_CONTEXT.md` แทน (ใช้เป็นอ้างอิงในรอบนี้)

---

## 1. Environment Summary

| รายการ | ผลที่ตรวจ | คำสั่ง |
|---|---|---|
| OS | Windows 11 (Git Bash / PowerShell) | — |
| Node / npm | v24.18.0 / 11.16.0 (ตรงกับ `node:24` ใน `backend/Dockerfile` และ CI) | `node -v; npm -v` |
| `backend/node_modules` | **ไม่มี** | `ls backend/node_modules` (ว่าง) |
| `frontend/node_modules` | **ไม่มี** | `ls frontend/node_modules` (ว่าง) |
| `express` resolve ได้หรือไม่ | ไม่ได้ | `node -e "require.resolve('express')"` |
| Docker | Docker 29.10.2 / Docker Desktop, daemon ทำงาน | `docker --version; docker info` |
| Compose file ถูกต้องตามไวยากรณ์ | PASS (exit 0) | `docker compose config --quiet` |
| SQLite ใน working tree | **ไม่พบไฟล์ `*.db`** ใน repo (`backend/data/` มีแค่ `.gitkeep`) | `find . -name "*.db"` |
| SQLite เดิมที่ผู้ใช้อ้างถึง | น่าจะอยู่ใน Docker volume `nodedr-pos_data` → mount ที่ `/app/data` ของ container backend (rw) — **ผมไม่ได้เปิดหรืออ่านไฟล์ในนั้น จึงยังไม่ยืนยันว่าเป็นไฟล์ SQLite หรือมีข้อมูลอะไร** | `docker inspect nodedr-pos-backend` (mounts) |
| Stack ที่กำลังรันอยู่ | `nodedr-pos-frontend`, `-backend`, `-updater` Up ~6 ชม.; compose project `nodedr-pos` ชี้ไปที่ `d:\develop\nodedr-pos\docker-compose.yml` | `docker ps`, `docker compose ls` |
| Image ที่รัน | `ghcr.io/raktim94/nodedr-pos-{backend,frontend}:latest` สร้างเมื่อ 2026-12-19 — **เป็น image สำเร็จรูปของผู้พัฒนาต้นทาง ไม่ได้ build จาก working tree นี้** (version `1.7.0` ตรงกับ `backend/package.json` แต่ตรงกันไม่ได้พิสูจน์ว่า source เหมือนกัน) | `docker image inspect` |

**ข้อควรระวังด้านความปลอดภัยที่พบ:** มี stack ที่ **รันอยู่และมีข้อมูลใน volume** — คำสั่ง `docker compose down -v`, `docker volume rm`, หรือ `docker compose up --build` ที่ทำให้ volume ถูกสร้างใหม่ อาจกระทบข้อมูลอ้างอิงเดิม ต้องระวังในงานถัดไป

---

## 2. Available Test Commands

| ที่ | คำสั่งที่มีจริง | หลักฐาน | สถานะรอบนี้ |
|---|---|---|---|
| Backend test | `npm test` = `node --test test/*.test.js` | `backend/package.json` | **BLOCKED** (ส่วนใหญ่) — ดู §4 |
| Backend build / lint / typecheck | **ไม่มี** script (JS ล้วน ไม่มี ESLint/tsc) | `backend/package.json` | ไม่มีให้รัน |
| Backend อื่น | `prisma:generate`, `prisma:migrate` (`migrate deploy`), `prisma:migrate:dev`, `start`, `dev` | เดียวกัน | **ไม่รัน** (migration/DB ต้องห้าม) |
| Frontend test | `npm test` = `node --test "test/*.test.ts"` | `frontend/package.json` | PASS บางส่วน (ดู §4) |
| Frontend lint | `npm run lint` = `eslint` | เดียวกัน | **BLOCKED** (ไม่มี eslint) |
| Frontend build | `npm run build` = `next build` | เดียวกัน | **BLOCKED** |
| Frontend type check | **ไม่มี script แยก** (tsc ทำงานภายใน `next build`) | เดียวกัน | **BLOCKED** |
| CI | backend: `npm ci` → `npx prisma generate` → `node --test --test-concurrency=1 "test/*.test.js"`; frontend: `npm ci` → `npm test` → `npm run build` | `.github/workflows/ci.yml` | ใช้เป็นแนวทางรันรอบหน้า |
| CI อื่น | `build-windows-store.yml` (รัน `desktop.*` test + build MSIX), `docker-publish.yml`, `deb*.yml` | `.github/workflows/` | ไม่เกี่ยวกับรอบนี้ |

ข้อสังเกต: CI รัน backend test ด้วย **`--test-concurrency=1`** แต่ `npm test` ไม่ใส่ flag นี้ (ผลต่อความเสถียรของ test ที่ใช้ port/ไฟล์ — ยังไม่ยืนยัน)

---

## 3. Build / Type Check / Lint Results

| รายการ | ผล | เหตุผล |
|---|---|---|
| Backend build / lint / type check | **N/A** | ไม่มีใน project |
| `prisma generate` | **BLOCKED** | ไม่มี `prisma` ใน node_modules (และห้ามติดตั้ง) — เป็นขั้นตอนที่ CI ต้องรันก่อน test |
| Frontend `eslint` | **BLOCKED** | ไม่มี node_modules |
| Frontend `tsc` / `next build` | **BLOCKED** | ไม่มี node_modules |
| ไวยากรณ์ `docker-compose.yml` | **PASS** | `docker compose config --quiet` exit 0 |

ไม่มีข้อมูลว่า code ปัจจุบัน build ผ่านหรือไม่ — ต้องรันหลังได้รับอนุญาตให้ `npm ci`

---

## 4. Automated Test Results

รันด้วยตัวแปร `DATABASE_URL`/`NODEDR_DATA_DIR` ชี้ไป **โฟลเดอร์ชั่วคราว** (ไม่แตะ `backend/data` หรือ volume) — test ที่รันเป็นแบบ pure ไม่เปิด DB

### รันแล้ว

| ไฟล์ | tests | ผล |
|---|---|---|
| `backend/test/format.test.js` | 3 | **PASS** 3/3 |
| `backend/test/region.test.js` | 2 | **PASS** 2/2 |
| `backend/test/settlement.test.js` | 4 | **PASS** 4/4 |
| `backend/test/lookup.test.js` | 9 | **PASS** 9/9 |
| `frontend/test/scanDetector.test.ts` | 27 | **PASS** 27/27 |
| `frontend/test/settle.test.ts` | 8 | **PASS** 8/8 |
| `frontend/test/format-perm.test.ts` | 2 | **PASS** 2/2 |
| `frontend/test/region.test.ts` | 1 | **PASS** 1/1 |
| `backend/test/stock.test.js` | (1 suite) | **FAIL — สาเหตุจาก environment:** `Cannot find module '@prisma/client'` (ไม่ใช่บั๊กของ code; ไฟล์ import prisma ผ่าน `./settings`) |
| `backend/test/zipGuard.test.js` | (1 suite) | **FAIL — สาเหตุจาก environment:** `Cannot find module 'fflate'` |

รวมที่ผ่านจริง: **56 test case** (backend 18 + frontend 38) จาก 8 ไฟล์ · fail เพราะขาด package: 2 ไฟล์ · `stock.test.js` และ `zipGuard.test.js` ควรนับเป็น **BLOCKED** มากกว่า FAIL เชิง code

### ไม่ได้รัน (BLOCKED — ต้องมี node_modules และ/หรือ prisma/DB ชั่วคราว)

| ไฟล์ | จำนวน test (นับจาก `test(`/`it(`) | ต้องการ |
|---|---|---|
| `backend/test/api.test.js` | 28 | spawn backend จริง + SQLite ชั่วคราวผ่าน `helpers.js` (อ่านจาก comment ใน header ว่า "throwaway SQLite file") |
| `backend/test/sessions.test.js` | 3 | helpers.js |
| `backend/test/update.test.js` | 6 | helpers.js |
| `backend/test/deployment.test.js` | 3 | `better-sqlite3` + helpers.js |
| `backend/test/verifactu.api.test.js` | 10 | `better-sqlite3`, `node-forge` |
| `backend/test/verifactu.domain.test.js` | 7 | `node-forge` |
| `backend/test/verifactu.service.test.js` | 3 | `node-forge`, prisma |
| `backend/test/desktop.datastore.test.js` | 16 | `better-sqlite3`, `fflate` |
| `backend/test/desktop.process.test.js` | 3 | — |

**ตัวเลข "tests ที่ไม่ได้รัน" (79 ใน backend) นับจาก grep ชื่อ test ไม่ใช่จากการรัน** — อาจคลาดเคลื่อน (เช่น test ที่สร้างแบบ loop)

ไม่มี test ของ frontend ระดับ component/E2E — มีแค่ 4 ไฟล์ข้างต้น (logic ล้วน)

---

## 5. Sales and Payment Status

> ทุกรายการ **NOT TESTED / BLOCKED** ในแง่ runtime — ด้านล่างคือ "ความครอบคลุมของ test ที่มีอยู่" และ "สิ่งที่อ่านเจอใน code" เท่านั้น ไม่ใช่ผลผ่าน

| Flow | สถานะ | หลักฐานจาก code / test (ยังไม่ได้รัน) |
|---|---|---|
| Login / Authentication | **NOT TESTED** (ส่วนที่ทดสอบได้โดยไม่เขียนข้อมูล: ดูด้านล่าง) | `middleware/auth.js`, `routes/auth.js`; test: `sessions.test.js` (3), `api.test.js` "permissions…", "security: …" |
| สแกน/ค้นหาสินค้า | ส่วน scanner detection = **PASS (unit)**; การเรียก API จริง = **NOT TESTED** | `frontend/test/scanDetector.test.ts` 27/27 ผ่าน; endpoint `GET /api/products/scan/:code` ยังไม่ได้ยิง |
| คำนวณราคา/ส่วนลด/ภาษี (`pricing.js`) | **NOT TESTED** โดยตรง — **ไม่พบ unit test ของ `computeSale`** (`pricing.js` ไม่ถูก require ใน test ใด ๆ ยกเว้นผ่าน API test) | grep `test/*.js` ไม่พบ `pricing` |
| คำนวณฝั่ง client (`lib/quote.ts`) | **NOT TESTED** — ไม่พบ test ไฟล์ `quote` ใน `frontend/test/` | `ls frontend/test` |
| Checkout / บันทึกการขาย | **NOT TESTED / BLOCKED** | test ที่เกี่ยวข้อง: "fractional quantities", "audit fixes: repeated lines…", "security: concurrent … bills" ใน `api.test.js` |
| การชำระเงิน — ทอน/ค้างชำระ (settlement) | logic ใน `settlement.js` = **PASS (unit 4/4)**; การรับชำระใน checkout จริง = **NOT TESTED** | `settlement.test.js`; ฝั่ง client `settle.test.ts` 8/8 |
| UPI / FX / หลายสกุลเงิน | **NOT TESTED** | `api.test.js` "UPI uri, FX rates + multi-currency sale" |
| Card terminal (Stripe/Square) | **NOT TESTED** — ต้องใช้บัญชี/เครื่องจริง; docs/ROADMAP.md ระบุเองว่า "Needs hardware/account" | `docs/ROADMAP.md` |
| คืนสินค้า / ลูกหนี้ / store credit | **NOT TESTED** | test ใน `api.test.js` (IMEI return) เท่านั้นที่เห็น; ไม่พบ test เฉพาะ `returns` ตรง ๆ |
| ประวัติการขาย | **NOT TESTED** | — |
| ชำระหลายวิธีต่อบิล / void / hold | **ไม่มีใน code** (ยืนยันไว้ใน `PROJECT_CONTEXT.md` §5) | — |

**การตรวจบน stack ที่รันอยู่ (read-only, ไม่ได้ login, ไม่เขียนข้อมูล):**

| ตรวจ | ผล | คำสั่ง |
|---|---|---|
| Backend health ผ่าน proxy | **PASS** `{"status":"ok","version":"1.7.0"}` | `curl localhost:1994/api/health` |
| Auth status | **PASS** `{"onboarded":true}` (มีผู้ใช้อยู่แล้ว) | `curl localhost:1994/api/auth/status` |
| Endpoint ที่ต้อง login ปฏิเสธเมื่อไม่ login | **PASS** `GET /api/products` → 401 | `curl -w %{http_code}` |
| หน้า login โหลด | **PASS** HTTP 200 | `curl /login` |

> ข้อมูลข้างต้นมาจาก **image สำเร็จรูป ไม่ใช่ source ใน working tree** — ใช้ยืนยันได้แค่ว่าสภาพแวดล้อมรันอยู่ ไม่ใช่ว่า code ในเครื่องนี้ทำงานได้ ผมไม่ได้พยายาม login หรือสร้างผู้ใช้ (ไม่มี credential และการ register/login ตัวแรกจะเขียนข้อมูลลง volume)

---

## 6. Inventory and Product Status

| รายการ | สถานะ | หมายเหตุ |
|---|---|---|
| CRUD สินค้า / บาร์โค้ด / SKU | **NOT TESTED** | `routes/products.js`; test ใน `api.test.js` "product photo…", "security: API keys only reach SKU-linked products" |
| ค้นหาสินค้าตามชื่อ/บาร์โค้ด | **NOT TESTED** | ใช้ `contains` (พฤติกรรม case-insensitive ของ SQLite ที่จะเปลี่ยนบน PostgreSQL — ดู PROJECT_CONTEXT §9) |
| Bulk import CSV/XLSX | **NOT TESTED** | `api.test.js` "bulk import…" |
| ปรับสต็อก / ตัดสต็อกตอนขาย / สต็อกติดลบ | ตรรกะ `lacksStock` = **BLOCKED** (`stock.test.js` ต้องมี prisma); ที่เหลือ **NOT TESTED** | — |
| Product lookup ออนไลน์ + รูป | **PASS (unit 9/9)** เฉพาะ logic ใน `lookup.test.js` ไม่ได้เรียกเครือข่ายจริงตามที่ตรวจ (ไม่ได้อ่านรายละเอียดว่า mock อะไร — **ยังไม่ยืนยัน**) | — |
| Label / ZPL | **NOT TESTED** | `api.test.js` (รวมใน test UPI/ZPL) |

---

## 7. Supplier / PO / Serial / Warranty Status

ตามข้อกำหนดข้อ 4 ต้องคง feature เหล่านี้ไว้ก่อน — ตรวจเฉพาะว่ายัง **ถูกใช้งานและผูกกับส่วนอื่นอย่างไร**

| Feature | สถานะ | หลักฐาน |
|---|---|---|
| Supplier CRUD | **NOT TESTED** | `routes/purchasing.js` (`GET/POST/PUT/DELETE /suppliers`); `Supplier` model; `Product.supplierId` |
| Reorder suggestion | **NOT TESTED** | `GET /api/purchasing/reorder` ใช้ **raw SQL** (`purchasing.js:66`) |
| Purchase Order (สร้าง/สถานะ/PDF/รับของ) | **NOT TESTED** | `POST /orders`, `/orders/:id/pdf`, `/orders/:id/receive` — **รับของจะเพิ่ม `Product.stock` ใน POS โดยตรง** (ตาม test "PO receive updates stock + cost") ซึ่งขัดกับ decision ที่ว่า Warehouse เป็นเจ้าของสต็อก (§0.2) — ต้องตัดสินใจภายหลัง ไม่แก้ในรอบนี้ |
| Serial / IMEI | **NOT TESTED** | ปิดโดยค่าเริ่มต้น (`ShopSettings.serialTracking` default false, ต้องเปิดใน Settings → Features); `Product.trackSerial`; `SerialUnit`/`SerialEvent`; เช็คใน `checkout.js:208`; test "IMEI / serial: off by default, captured only at sale…" |
| Warranty (ค้นด้วย serial / เคลม) | **NOT TESTED** | `routes/warranty.js` (`GET /:serial`, `POST /:serial/claim`, `GET /`), `Product.warrantyMonths`, `SerialUnit.warrantyEndsAt` |
| ความผูกพันกับส่วนที่จะ cleanup | พบว่า `sync.js` อ้าง `trackSerial` (ข้ามสินค้า serial ตอน sync) และ `verifactu.api.test.js` ผูกกับ `escposReceipt` — ต้องระวังเมื่อลบ Hub/Verifactu ว่าไม่กระทบ serial/PO | `sync.js:79`, `test/verifactu.api.test.js` |

---

## 8. Receipt and Printer Status

| รายการ | สถานะ | หลักฐาน |
|---|---|---|
| Receipt HTML (`/api/print/:id/receipt`) | **NOT TESTED** | `lib/receipt.js` |
| Receipt PDF / A4 | **NOT TESTED / BLOCKED** | `api.test.js` "PDFs: receipt and A4 with serials", "A4 PDF: signature block…" (ต้องมี pdfkit) |
| ESC/POS bytes (`buildReceiptEscPos`) | **NOT TESTED** | มี test อ้างถึงใน `verifactu.api.test.js` เท่านั้น (จะถูกลบเมื่อ cleanup Verifactu → **จะไม่มี test ของ ESC/POS เหลือ** หากไม่เขียนใหม่) |
| USB print ผ่าน server (`/usb`) | **NOT TESTED** — ต้องมี printer จริงต่อกับเครื่อง server; อีกทั้งใน container ต้องมี `/dev/usb` (compose mount `/dev/bus/usb` อยู่ แต่บน Docker Desktop/WSL เป็น bind จาก VM ของ Docker ไม่ใช่ USB ของ Windows โดยตรง — **ยังไม่ยืนยัน**) | `routes/print.js`, `lib/escposUsb.js`, `docker inspect` (mount `/dev/bus/usb`) |
| Cash drawer / label printer | **NOT TESTED** (ต้องใช้ฮาร์ดแวร์) | `docs/ROADMAP.md` ระบุ "Needs hardware" |
| ภาษาไทยบนใบเสร็จ ESC/POS | **ยืนยันจาก code ว่าใช้ไม่ได้ปัจจุบัน** (อักขระนอก ASCII → `?`: `escposReceipt.js` `toPrinterText`) — ไม่ได้ทดสอบกับ printer จริง | อ่านจาก code ไม่ใช่ผลรัน |
| ภาษาไทยบน PDF | **ยืนยันจาก code**: `pdf.js` ใช้ฟอนต์ Helvetica มาตรฐาน | `grep font lib/pdf.js` |
| `window.print()` ผ่าน iframe | **NOT TESTED** — ต้องใช้ Chrome + printer | `frontend/lib/print.ts` |

---

## 9. Existing Bugs and Technical Risks (พบก่อนแก้ไข)

> แยก "ยืนยันแล้ว" ออกจาก "ความเสี่ยงที่ยังไม่ยืนยัน" — **ไม่พบบั๊กที่ยืนยันด้วยการรันจริง** ในรอบนี้ (เพราะรัน test ธุรกิจไม่ได้)

**ยืนยันแล้ว (จากการรันหรืออ่านตรง ๆ)**
1. ไม่มี `node_modules` ทั้งสองฝั่ง → ยังไม่ทราบสถานะ build / lint / type check / API test ของ code ปัจจุบัน
2. `docs/PHASE_1_1_DATABASE_ASSESSMENT.md` ที่อ้างถึงไม่มีอยู่จริง (ผลอยู่ใน `PROJECT_CONTEXT.md` §13)
3. ไม่พบไฟล์ SQLite ใน working tree — ไฟล์ "เดิม" ต้องอยู่ใน Docker volume `nodedr-pos_data` (ยังไม่ได้เปิดดู) → ยังไม่มีสำเนาอ้างอิงนอก volume ตามข้อกำหนดข้อ 2 "ต้องเก็บไว้" — **ควรสำรองสำเนา (copy ออก ไม่ลบต้นฉบับ) ก่อนงานที่แตะ compose/volume**
4. Stack ที่รันอยู่เป็น image ของต้นทาง ไม่ตรงกับ working tree (ที่อาจถูกแก้ภายหลัง) — ผลทดสอบบน stack นี้ไม่ใช่หลักฐานของ code ใน repo
5. ไม่พบ unit test ของ `pricing.js` (`computeSale`) และ `frontend/lib/quote.ts` ทั้งที่เป็นแกนของการคำนวณเงิน และ **logic ซ้ำสองที่** — เสี่ยงมากเมื่อต้องเปลี่ยนเป็น Decimal และเพิ่ม VAT inclusive/exclusive (ข้อกำหนดข้อ 3)
6. `pricing.js` รองรับเฉพาะโมเดล "ราคารวมภาษี (inclusive)" — ไม่พบโหมด "แยกภาษี (exclusive)" ที่โครงการต้องการ (อ่านจาก code: ไม่มีตัวเลือกใน `computeSale`) → ต้องพัฒนาเพิ่ม
7. ไม่มีบิลที่ idempotent จาก browser (`checkoutSchema` ไม่มี client idempotency key) — ความเสี่ยงบิลซ้ำเมื่อ retry **ยังไม่ได้พิสูจน์ด้วยการรัน**
8. `GET /api/products` ฯลฯ ต้อง login (401 ถูกต้อง) — ไม่ใช่บั๊ก; ระบุไว้เพื่อบันทึกว่าได้ตรวจแล้ว

**ความเสี่ยงที่ยังไม่ยืนยัน**
- `npm test` ไม่ใส่ `--test-concurrency=1` แต่ CI ใส่ — test ที่ spawn server แบบขนานอาจไม่เสถียรเมื่อรันในเครื่อง (ยังไม่ทดสอบ)
- Test ฝั่ง backend ผูก SQLite (`better-sqlite3`, `helpers.js`) — จะต้องปรับเมื่อย้าย PostgreSQL
- Test ของ Verifactu/Hub จำนวนมาก (≈20 ใน 28+ ของไฟล์เฉพาะ + test case ใน `api.test.js`) จะหายไปตอน cleanup → ต้องแน่ใจว่า coverage ของ checkout/ESC/POS ไม่ลดลงโดยไม่รู้ตัว
- Docker: compose มี `device_cgroup_rules` และ mount `/dev/bus/usb`, `updater` ใช้ `/var/run/docker.sock` — ยังมีอยู่ในระบบที่รัน

---

## 10. Recommended Next Steps

ต้องขออนุญาต/ตัดสินใจก่อน (ผมไม่ทำเอง):

1. **อนุญาตให้ `npm ci` + `npx prisma generate`** ใน working tree (หรือในโฟลเดอร์ copy แยก เช่น `git worktree` ที่อื่น เพื่อไม่ปนกับ repo) แล้วรัน baseline เต็ม: `backend: node --test --test-concurrency=1 "test/*.test.js"`, `frontend: npm test`, `npm run lint`, `npm run build` — บันทึกผลเป็น Phase 1.2b
2. **สำรองข้อมูลอ้างอิงก่อนแตะ Docker:** copy ไฟล์ SQLite ออกจาก volume `nodedr-pos_data` ไปที่โฟลเดอร์สำรอง (อ่านอย่างเดียว) และยืนยันว่าเป็นไฟล์ SQLite จริง — ต้องการอนุญาตชัดเจน เพราะเป็นการอ่านข้อมูลใน volume
3. ตัดสินใจว่าจะ **ทดสอบกับ stack ที่รันอยู่หรือ build จาก source** — ถ้าต้องการยืนยัน flow จริง (login → ขาย → พิมพ์) ควรสร้าง stack ทดสอบแยก (compose project/volume/port อื่น) ไม่ใช้ volume เดิม — **ต้องให้ผมแก้/สร้างไฟล์ override ซึ่งงานนี้ห้ามแก้ compose**
4. **เขียน characterization test ก่อนเปลี่ยนเป็น Decimal/VAT:** ครอบ `computeSale` (inclusive/exclusive, ส่วนลด, prorate, ปัดเศษ) และ `quote.ts` ให้ตรงกัน — ไม่มีเลยตอนนี้ (§9 ข้อ 5)
5. จัดทำ checklist ทดสอบมือสำหรับ flow ที่ต้องใช้ฮาร์ดแวร์: scanner, USB printer, cash drawer, ภาษาไทยบน printer จริง (ต้องรู้รุ่นเครื่องพิมพ์ — ค้างจาก PROJECT_CONTEXT §13.5 ข้อ 8)
6. ก่อน Cleanup (Verifactu / Hub / GST): ทำ baseline test ให้ผ่านก่อน แล้วค่อยลบเป็นขั้นและเทียบจำนวน test ก่อน/หลัง

---

## ภาคผนวก — คำสั่งที่ใช้ในรอบนี้ (ทั้งหมดเป็น read-only หรือใช้ temp dir)

```
node -v; npm -v; docker --version; docker info
docker ps; docker ps -a; docker volume ls; docker compose ls; docker compose config --quiet
docker inspect nodedr-pos-backend (mounts); docker image inspect (created)
curl localhost:1994/api/health | /api/auth/status | /api/products | /login     # GET เท่านั้น
find . -name "*.db"; ls backend/node_modules frontend/node_modules
cd backend && DATABASE_URL=file:<tmp>/none.db NODEDR_DATA_DIR=<tmp> node --test test/{format,region,settlement,stock,lookup,zipGuard}.test.js
cd frontend && node --test test/{scanDetector,settle,format-perm,region}.test.ts
```
ไม่ได้ใช้: `npm install/ci`, `prisma *`, `docker compose up/down/build`, คำสั่งที่ login/register/เขียน DB, หรือเปิดไฟล์ใน volume `nodedr-pos_data`
