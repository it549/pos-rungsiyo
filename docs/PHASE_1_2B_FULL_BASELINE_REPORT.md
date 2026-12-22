# Phase 1.2b — Full Baseline Report

วันที่: 2026-12-21 · อ้างอิง `docs/PHASE_1_2_BASELINE_REPORT.md`
สถานะ: **PASS** รันจริงและผ่าน · **FAIL** รันจริงและพบข้อผิดพลาดจาก Source/Dependency ของ repo · **BLOCKED** ทดสอบไม่ได้จาก Environment · **NOT TESTED** ไม่ได้ทดสอบ

> **สรุปสั้น**
> - **Frontend:** test 38/38 **PASS**, build (รวม TypeScript) **PASS**, lint **FAIL** (toolchain ใน lockfile ของ repo ใช้ร่วมกันไม่ได้ — ไม่ใช่ปัญหา Windows)
> - **Backend:** บน Windows ตามสภาพจริง **52 test ผ่าน** ส่วนที่เหลือล้มด้วยสาเหตุเดียว คือ test harness เรียก `node_modules/.bin/prisma` ซึ่งบน Windows เป็น shell script ไม่ใช่ JS. เมื่อจำลอง layout แบบ Linux (ดู §3.2) **ผ่าน 97 จาก 104 test**; อีก 7 test **BLOCKED** เพราะ teardown ของ harness ล้มบน Windows (EPERM) จนไม่เห็นผล assertion
> - **ไม่พบบั๊กของ Source Code ที่ยืนยันได้ด้วยหลักฐานรอบนี้**
> - ไม่แก้ source/config, ไม่ commit, ไม่แตะ Docker volume

---

## 1. Environment และ Commit ที่ทดสอบ

| รายการ | ค่า |
|---|---|
| Commit ที่ทดสอบ | `fac750c` (ตรวจแล้ว: ไฟล์ที่ track ใน worktree ตรงกับ `git ls-tree fac750c` ทุกไฟล์ และ `git status` สะอาดหลังทดสอบ) |
| วิธี | `git worktree add --detach ../nodedr-pos-wt-1_2b fac750c` → `D:\develop\nodedr-pos-wt-1_2b` (detached HEAD) |
| ⚠️ ความไม่ตรงกับที่ระบุในงาน | งานระบุ "`fac750c` บน branch `develop`" แต่ตอนนี้ **`develop` อยู่ที่ `ee51191`** ("feat: check structure project and database assessment") และ working tree หลักอยู่บน branch **`feature/phase-1-baseline`** (ที่ `fac750c`) — ผมทดสอบ `fac750c` ตามที่ระบุ commit |
| OS / Node / npm | Windows 11 (10.0.26300) · Node v24.18.0 · npm 11.16.0 |
| Visual Studio / MSVC | ไม่มี (มีผลต่อการ build native module) |
| WSL | มี Ubuntu แต่ **ไม่มี node/gcc** — ไม่ได้ใช้ |
| Docker | ไม่ได้ใช้คำสั่ง compose ใด ๆ; ใช้เฉพาะ `docker ps` / `docker volume ls` (read-only) ตอนตรวจปิดงาน |

## 2. Dependencies ที่ติดตั้งและผลการติดตั้ง

| ขั้นตอน | ผล | หมายเหตุ |
|---|---|---|
| `frontend: npm ci` | **PASS** — 429 packages, 16 วินาที | มี warning `ERESOLVE overriding peer dependency` (eslint-plugin-import ↔ eslint 10) และ deprecated `@types/jsbarcode` |
| `backend: npm ci` (ปกติ) | **FAIL (environment)** — exit 1 | install script ของ `better-sqlite3@13.2.0` (`prebuild-install \|\| node-gyp rebuild`) ตกไป `node-gyp rebuild` แล้วล้มเพราะ **ไม่พบ Visual Studio** (`gyp ERR! find VS …`) ไม่ใช่ปัญหา source |
| `backend: npm ci --ignore-scripts` | **PASS** — 341 packages | เป็นการเบี่ยงเบนจากคำสั่งที่ระบุ (ดูด้านล่าง) |
| `backend: npx prisma generate` | **PASS** — Prisma Client v7.10.1 | |
| native: `better-sqlite3@13.2.0` (top-level) | โหลดได้และสร้าง DB ในหน่วยความจำได้ (SQLite 3.54.1) — ไม่ต้อง build เพราะแพ็กเกจแถม prebuilds | |
| native: `better-sqlite3@12.11.1` (ซ้อนใน `@prisma/adapter-better-sqlite3`) | ไม่มี binding หลัง `--ignore-scripts` → รัน `prebuild-install` ของแพ็กเกจนี้ตัวเดียว (script ตัวเดียวกับที่ `npm ci` จะรัน) → **ดาวน์โหลด prebuilt สำเร็จ** | |
| `usb` | โหลดได้ | |

**การเบี่ยงเบนที่ต้องแจ้ง:** (1) ใช้ `npm ci --ignore-scripts` แทน `npm ci` เพราะแบบปกติล้ม; (2) รัน install script ของ `better-sqlite3@12.11.1` ด้วยมือ 1 ตัว; ทั้งสองเป็นการติดตั้งตาม package-lock ไม่มีแพ็กเกจนอก lockfile; ไม่ได้ติดตั้ง Visual Studio หรือ node ใน WSL

## 3. ผล Backend Test

คำสั่งตาม CI: `node --test --test-concurrency=1 "test/*.test.js"` — **ใช้ผลรวมไม่ได้**: การรันรวมค้าง (ไม่ตอบ >10 นาที) ที่กลุ่ม `update`/`verifactu.*` เพราะ helper ล้มแล้วทิ้ง process ค้าง ผมจึงหยุดและรัน **ทีละไฟล์** (`node --test test/<file>.test.js` พร้อม `timeout`) ทุกครั้งโดยไม่ตั้ง `DATABASE_URL` (harness ตั้งเองเป็นไฟล์ใน `%TEMP%\nodedr-test-*` ซึ่งตรวจจาก `helpers.js:22` แล้วว่าไม่ชี้ DB เดิม)

### 3.1 รอบ A — สภาพ Windows ตามจริง (ไม่ปรับอะไร)

| ไฟล์ | tests | pass | fail | สถานะ | สาเหตุ |
|---|---|---|---|---|---|
| format | 3 | 3 | 0 | PASS | |
| lookup | 9 | 9 | 0 | PASS | |
| region | 2 | 2 | 0 | PASS | |
| settlement | 4 | 4 | 0 | PASS | |
| stock | 4 | 4 | 0 | PASS | |
| zipGuard | 3 | 3 | 0 | PASS | |
| desktop.process | 3 | 3 | 0 | PASS | |
| verifactu.domain | 7 | 7 | 0 | PASS | |
| desktop.datastore | 16 | 15 | 1 | PASS 15 / BLOCKED 1 | เคส "fresh install … same schema as `prisma migrate deploy`" เรียก `.bin/prisma` |
| update | 6 | 2 | 4 | PASS 2 / BLOCKED 4 | helper (`.bin/prisma`); process ค้างจน timeout |
| api | 28 | 0 | 28 | **BLOCKED** | helper |
| sessions | 3 | 0 | 3 | **BLOCKED** | helper |
| deployment | 3 | 0 | 3 | **BLOCKED** | helper |
| verifactu.api | 10 | 0 | 10 | **BLOCKED** | helper |
| verifactu.service | 3 | 0 | (crash ตอนโหลด) | **BLOCKED** | helper |
| **รวม** | **104** | **52** | | | |

หลักฐานสาเหตุเดียวกันทุกกรณี: `Error: Command failed: node node_modules/.bin/prisma migrate deploy` → `SyntaxError: missing ) after argument list` ที่บรรทัด `basedir=$(dirname "$(echo "$0" | sed …` — ไฟล์ `node_modules/.bin/prisma` บน Windows เป็นสคริปต์ sh (npm สร้าง `.cmd`/`.ps1` คู่กัน) ขณะที่ `test/helpers.js:24` สั่ง `execFileSync(process.execPath, ['node_modules/.bin/prisma', …])` ซึ่งบน Linux (CI/Docker) เป็น symlink ไป JS
**จัดเป็นปัญหา Environment/ความพกพาของ test harness ไม่ใช่บั๊กของระบบ POS** (ไม่มี assertion ของ test ถูกรันเลย)

### 3.2 รอบ B — จำลอง layout แบบ Linux ใน worktree

ทำอย่างเดียว: แทนที่ `node_modules/.bin/prisma` (ไฟล์ที่ npm สร้าง ไม่ใช่ source/config; สำรองต้นฉบับไว้) ด้วยไฟล์ JS 2 บรรทัดที่ `require('../prisma/build/index.js')` — ตรวจแล้วว่า `prisma migrate deploy` ใช้งานได้บน DB ชั่วคราวนอก repo (apply ครบ 21 migrations) **นี่เป็นการปรับ environment ให้เทียบเท่า CI ไม่ได้แก้ source หรือ test** แต่ถือเป็นผลทดสอบคนละชุดกับรอบ A

| ไฟล์ | tests | pass | สถานะ | หมายเหตุ |
|---|---|---|---|---|
| api | 28 | **28** | **PASS** | + 1 error ระดับไฟล์ (after-hook, ดูด้านล่าง) |
| verifactu.api | 10 | **10** | **PASS** | + 1 error ระดับไฟล์ |
| verifactu.service | 3 | **3** | **PASS** | + 1 error ระดับไฟล์ |
| sessions | 3 | **3** | **PASS** | + 1 error ระดับไฟล์ |
| desktop.datastore | 16 | **16** | **PASS** | |
| desktop.process | 3 | 3 | PASS | |
| verifactu.domain | 7 | 7 | PASS | |
| update | 6 | 2 | PASS 2 / **BLOCKED 4** | |
| deployment | 3 | 0 | **BLOCKED 3** | |
| (pure tests 6 ไฟล์ ตามรอบ A) | 25 | 25 | PASS | |
| **รวม** | **104** | **97** | **7 BLOCKED** | |

**ทำไม 7 test เป็น BLOCKED ไม่ใช่ FAIL/PASS:** error เดียวที่รายงานคือ `EPERM: Permission denied … rm '%TEMP%\nodedr-test-…'` — `helpers.js` `stop()` สั่ง `child.kill()` แล้ว `fs.rmSync(dir)` ทันที ขณะที่ process ลูกยังถือไฟล์ SQLite (Windows ล็อกไฟล์) การโยน error ใน `finally`/teardown **อาจบังผล assertion จริง** จึงสรุปไม่ได้ว่าผ่านหรือไม่ — ไม่ใช่หลักฐานบั๊กของระบบ ส่วน error ระดับไฟล์ 4 รายการ (api, sessions, verifactu.api, verifactu.service) เป็นสาเหตุเดียวกัน แต่ test รายตัวใต้ไฟล์เหล่านั้น**ผ่านแล้วทั้งหมด**

**เทียบกับ CI:** CI รันบน Linux (`.github/workflows/ci.yml`) — ผมไม่ได้รันบน Linux จึง **ยืนยันไม่ได้ว่า CI ผ่านหรือไม่** แต่ผลรอบ B ชี้ว่าไม่พบเหตุที่ test จะล้มจาก logic

## 4. ผล Frontend Test

`npm test` → **PASS** 38/38 (`scanDetector` 27, `settle` 8, `format-perm` 2, `region` 1) · exit 0

ไม่มี test ระดับ component/E2E และไม่มี test ของ `quote.ts` (คำนวณราคาฝั่ง client)

## 5. ผล Lint

`npm run lint` (`eslint`) → **FAIL** exit 2

```
TypeError: Cannot read properties of undefined (reading 'Cjs')
  at …\@typescript-eslint\typescript-estree\dist\create-program\shared.js
```
หลักฐานสาเหตุ: `typescript@7.0.2` ที่ติดตั้ง (ตาม `package.json` `^7.0.2`) ไม่เปิด API ให้ plugin — `require('typescript')` คืนแค่ 2 key และไม่มี `ModuleKind`/`Extension` ขณะที่ `@typescript-eslint/typescript-estree@8.63.0` (ผ่าน `eslint-config-next`) เรียก `ts.Extension.Cjs` → **lint ใช้งานไม่ได้ด้วย dependency ชุดที่ lockfile ล็อกไว้ ไม่เกี่ยวกับ Windows** (จัดเป็น FAIL ระดับ dependency/config ของ repo ไม่ใช่ bug ใน business code) และ **CI ไม่รัน lint** (`ci.yml` มีแค่ `npm test` กับ `npm run build`) จึงไม่ถูกจับ

## 6. ผล Build

`npm run build` (`next build`, Next.js 16.5.3 Turbopack) → **PASS** exit 0
- Compiled successfully; **Running TypeScript ผ่าน** (~1 วินาที); สร้างหน้า 23/23; ไม่มี warning ใน log
- ได้ routes ครบ (pos, sales, inventory, customers, orders, purchasing, reports, settings, team, warranty, branches, display, ฯลฯ)
- นี่คือการตรวจ type check เพียงอย่างเดียวที่ repo มี (ไม่มี script `tsc` แยก)
- Backend ไม่มี build/lint/type-check (JavaScript ล้วน)

## 7. Bug ที่ยืนยันได้

**ไม่พบบั๊กของ Source Code ที่ยืนยันด้วยการรัน** — ทุก test ที่ได้ผลจริงผ่าน

ข้อบกพร่องของ repo (ไม่ใช่ logic ธุรกิจ) ที่ยืนยันได้:

| # | รายการ | ประเภท | หลักฐาน |
|---|---|---|---|
| 1 | `npm run lint` ใช้ไม่ได้ (typescript 7 ↔ typescript-eslint 8.63) | FAIL (dependency) | §5 |
| 2 | CI ไม่รัน lint จึงไม่เห็นข้อ 1 | ช่องว่างของ CI | `ci.yml` |
| 3 | Test harness ไม่พกพาบน Windows (`.bin/prisma` ฮาร์ดโค้ด, teardown ลบไฟล์ทันทีหลัง kill) — นักพัฒนาบน Windows รัน `npm test` ไม่ได้ | ความพกพา/ DX | §3 |
| 4 | `npm test` ไม่ใส่ `--test-concurrency=1` เหมือน CI | ความไม่สอดคล้อง | `package.json` vs `ci.yml` (ผลต่อความเสถียรยังไม่ยืนยัน) |

## 8. ปัญหาจาก Environment

1. ไม่มี MSVC → `npm ci` ปกติของ backend ล้ม (ต้อง `--ignore-scripts` + prebuild มือ)
2. `.bin/prisma` เป็น sh shim บน Windows → test ที่ spawn server ทั้งหมดล้ม (รอบ A)
3. Windows file lock → teardown `EPERM` (รอบ B) ทำให้ 7 test สรุปไม่ได้
4. Process ค้างหลัง helper ล้ม (update, verifactu.*) ทำให้การรันรวมไม่จบ
5. WSL ไม่มี node/gcc — ใช้ทดสอบบน Linux ไม่ได้โดยไม่ติดตั้งเพิ่ม

## 9. เปรียบเทียบกับ Phase 1.2

| ประเด็น | Phase 1.2 | Phase 1.2b |
|---|---|---|
| Frontend test | pass 38 (รันไฟล์ทีละไฟล์ ไม่มี install) | **38/38 PASS** ด้วย `npm test` จริง |
| Backend pure test | 18 pass (ไม่มี install) | 25 pass (ครบ 6 ไฟล์ — `stock` ผ่านได้เพราะมี Prisma แล้ว) |
| `stock`, `zipGuard` | FAIL (ไม่มี module) → BLOCKED | **PASS** (4/4, 3/3) ยืนยันว่าล้มเพราะ environment |
| API / checkout / permissions / purchasing / serial / orders / reports | NOT TESTED / BLOCKED | **PASS 28/28** (รอบ B) |
| Verifactu (api/domain/service) | BLOCKED | **PASS 20/20** (domain 7, api 10, service 3) |
| Desktop datastore/process | BLOCKED | **PASS 19/19** (รอบ B) |
| Lint | BLOCKED | **FAIL** (ใหม่: พบสาเหตุจาก dependency) |
| Build / type check | BLOCKED | **PASS** |
| การคาดการณ์ว่า "ไม่มี unit test ของ `pricing.js`/`quote.ts`" | — | ยังเป็นจริง (ไม่มีไฟล์ test ตรง ๆ; `pricing` ถูกทดสอบผ่าน API test เท่านั้น) |
| ความเสี่ยงที่เคยระบุว่า "backend test ผูก SQLite" | — | ยืนยัน: harness ใช้ SQLite ชั่วคราว + `prisma migrate deploy` |

## 10. สรุป Feature ที่พร้อมสำหรับการพัฒนาต่อ

ระดับความมั่นใจ = มี automated test ที่ **ผ่านจริงในรอบนี้** (รอบ B สำหรับ API) — ไม่ใช่การยืนยันกับฮาร์ดแวร์หรือ production

| Feature | หลักฐาน (test ที่ผ่าน) | หมายเหตุ |
|---|---|---|
| Auth / session / สิทธิ์ / เพดานส่วนลด | api: "permissions…", sessions 3/3, api "security: …" | ใช้เป็นฐาน Phase 2 ได้ |
| Checkout, ปริมาณทศนิยม, กะ (shift), idempotency บิล API, การขายพร้อมกัน | api: "fractional quantities", "shifts", "security: concurrent …", "audit fixes" | **สังเกต:** test เหล่านี้รันบน SQLite — พฤติกรรม concurrency บน PostgreSQL ต้องทดสอบใหม่ |
| Settlement (ทอน/ลูกหนี้) | settlement 4/4 + frontend settle 8/8 | |
| Scanner keyboard wedge | frontend scanDetector 27/27 | |
| สินค้า / รูป / lookup / นำเข้าจำนวนมาก | api "product photo", "bulk import"; lookup 9/9 | |
| Supplier / PO / รับของ | api "purchasing: suppliers, reorder suggestion, PO receive updates stock + cost" | ยังคงไว้ตาม decision; รับของแก้ `Product.stock` ใน POS โดยตรง |
| Serial / IMEI / Warranty | api "IMEI / serial: …", "PDFs … with serials" | ปิดโดยดีฟอลต์ |
| PDF ใบเสร็จ / A4 | api "PDFs: receipt and A4…", "A4 PDF: signature block…" | ยังเป็นฟอนต์ Helvetica (ไม่มีไทย) |
| Returns / refund | ครอบคลุมบางส่วนใน api serial-return test | ไม่มี test เฉพาะ `returns` โดยตรง |
| Payments: UPI/FX/หลายสกุล, card-terminal ผูกบิลเดียว | api "UPI uri, FX …"; deployment "card-terminal" (BLOCKED) | ตัวหลังยังสรุปไม่ได้ |
| Frontend build | `next build` PASS | |
| Desktop datastore (จะถูกตัดตามแผน) | 19/19 | ไม่ใช่ feature เป้าหมาย |
| Verifactu / Hub sync (จะถูกลบ) | verifactu 20/20, api "branch <-> hub sync", "security: franchisor…" | ผ่านแล้ว = ใช้เป็น baseline เทียบเมื่อลบ: **จำนวน test ที่หายต้องตรงกับ feature ที่ลบเท่านั้น** (verifactu 20 + hub/franchisor 2 ใน api) |

## 11. รายการที่ต้องทดสอบเพิ่มเติม

1. **รัน backend test บน Linux/CI จริง** (หรือ WSL/Docker ที่มี node 24) เพื่อได้ผลที่ไม่มี EPERM — โดยเฉพาะ `deployment` 3 และ `update` 4 ที่ยัง BLOCKED, และยืนยันว่าชุดเต็มผ่านด้วย `--test-concurrency=1`
2. แยกว่า 7 test ที่ BLOCKED ผ่านหรือไม่ (ไม่ใช่การแก้ harness — อาจรันบน Linux)
3. **ตัวคำนวณราคา**: ไม่มี unit test ของ `pricing.js` / `quote.ts` และไม่มี VAT แบบ exclusive — ต้องสร้าง characterization test ก่อนแตะ Decimal/VAT (ตามข้อกำหนดข้อ 3)
4. **Flow ที่ยังไม่มีใน test เลย:** void บิล, hold บิล, split payment, ราคาส่ง/override ราคา (ไม่มีใน code ด้วย — PROJECT_CONTEXT §5)
5. **ฮาร์ดแวร์:** USB printer, cash drawer, ภาษาไทยบน ESC/POS (ปัจจุบันตัดเป็น `?`), scanner จริง, ตาชั่ง — ต้องทดสอบด้วยอุปกรณ์
6. **Browser/UI จริงบน Chrome:** ไม่มี E2E; ไม่ได้เปิด UI ในรอบนี้ (NOT TESTED)
7. **Docker stack จาก source:** ไม่ได้ build/up (ห้าม); image ที่รันอยู่เป็นของต้นทาง
8. แก้/ตัดสินใจเรื่อง `npm run lint` (typescript 7 ↔ typescript-eslint) ก่อนใช้ lint เป็นเกณฑ์ใน CI ของบริษัท
9. ยืนยัน/ล้างผลต่อ branch: ตรวจว่า `develop` (`ee51191`) มีความต่างจาก `fac750c` เฉพาะเอกสารหรือไม่ (ไม่ได้ตรวจ)

---

## ภาคผนวก — การตรวจความปลอดภัยเมื่อจบงาน

| ข้อกำหนด | ผลที่ตรวจ |
|---|---|
| Working tree หลักไม่เปลี่ยน | `git status --short` = มีเฉพาะไฟล์รายงานใหม่ `docs/PHASE_1_2_BASELINE_REPORT.md` (จาก Phase ก่อน) และรายงานนี้; branch ยังเป็น `feature/phase-1-baseline` ที่ `fac750c` |
| ไม่แก้ source | worktree: `git status --short` = 0 รายการ, `git diff --stat` ว่าง, รายการไฟล์ที่ track = `git ls-tree fac750c` ทุกไฟล์ (สิ่งที่เปลี่ยนมีเฉพาะ `node_modules/`, `.next/` ที่ถูก ignore และ `node_modules/.bin/prisma` ตาม §3.2) |
| ไม่ commit/push, ไม่แตะ `develop` | ไม่ได้ทำ; worktree เป็น detached HEAD; `git worktree add` เพิ่มข้อมูลใน `.git/worktrees/` ของ repo หลัก (ผลข้างเคียงที่หลีกเลี่ยงไม่ได้) |
| ไม่แตะ SQLite เดิม / volume `nodedr-pos_data` | ไม่ได้เปิดหรือ mount; ตรวจปิดงาน: volume ยังอยู่ และ container 3 ตัวยัง Up 7 ชม. (ไม่ถูก restart); ไม่มีการเรียก `docker compose up/down/build` |
| DB ที่ test ใช้ | ไฟล์ SQLite ชั่วคราวใน `%TEMP%` (`nodedr-test-*`, `nodedr-ds-*`, `nodedr-proc-*`, `nodedr-vf-*`) และ DB ชั่วคราวสำหรับตรวจ shim — ลบแล้วหลังทดสอบ (0 รายการเหลือ); ไม่มีการชี้ `DATABASE_URL` ไป DB เดิม |
| migration | `prisma migrate deploy` ถูกรันโดย harness/การตรวจ shim **เฉพาะบนไฟล์ SQLite ชั่วคราว** (ไม่ใช่ DB เดิม) |
| ไม่ติดตั้งนอก lockfile | ใช่ — เฉพาะ `npm ci` ตาม lockfile (+ `--ignore-scripts` และ prebuild ของ better-sqlite3@12.11.1 ตามที่ระบุใน §2) |

**Worktree ที่สร้างไว้:** `D:\develop\nodedr-pos-wt-1_2b` (ยังอยู่เพื่อใช้ซ้ำ; ถ้าไม่ต้องการ: `git worktree remove --force ../nodedr-pos-wt-1_2b`)
