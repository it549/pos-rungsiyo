# Rungsiyo POS

ระบบขายหน้าร้านและสต็อกสินค้าของ บริษัท รังสิโย จำกัด

> **อยู่ระหว่างพัฒนา** ติดตั้งด้วย Docker ตาม [`docker/company/README.md`](docker/company/README.md)
> ส่วน `docker-compose.yml`, `install.sh` และ `scripts/` ที่โฟลเดอร์หลักเป็นของโปรเจกต์ต้นทาง ห้ามใช้ deploy

## โครงสร้าง

| โฟลเดอร์ | เนื้อหา |
|---|---|
| `frontend/` | Next.js |
| `backend/` | Express + Prisma |
| `docker/postgres/` | PostgreSQL สำหรับพัฒนา ([วิธีใช้](docker/postgres/README.md)) |
| `docs/` | เอกสารออกแบบและบันทึกการตัดสินใจ |

## รันสำหรับพัฒนา

1. เปิด PostgreSQL ตาม [`docker/postgres/README.md`](docker/postgres/README.md)
2. Backend (port 4000): ตั้งค่า `DATABASE_URL` แล้วรันใน `backend/`

   ```
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```

3. Frontend (port 1994): รันใน `frontend/`

   ```
   npm install
   npm run dev
   ```

เทสต์ backend ต้องตั้ง `TEST_DATABASE_ADMIN_URL` (role ที่สร้างและลบฐานข้อมูลได้) และ `DATABASE_URL`

## License

Rungsiyo POS แก้ไขมาจาก [NodeDR POS](https://github.com/Raktim94/nodedr-pos) และใช้สัญญา AGPL-3.0
ดู [`NOTICE.md`](NOTICE.md) และ [`LICENSE`](LICENSE)
