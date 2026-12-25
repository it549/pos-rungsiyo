# รัน Rungsiyo POS ด้วย Docker

ชุดนี้มี PostgreSQL, backend และ frontend แยกจาก `docker-compose.yml` เดิมทั้งหมด
(ชื่อ project `rungsiyo-pos`, volume ใหม่) และไม่แตะ volume `nodedr-pos_data`

คำสั่งทั้งหมดรันจากโฟลเดอร์หลักของโปรเจกต์

## ติดตั้งครั้งแรก

1. คัดลอก `docker/company/.env.example` เป็น `docker/company/.env` แล้วตั้ง `POSTGRES_PASSWORD`
   (ตัวอักษรและตัวเลขเท่านั้น ห้ามเปลี่ยนค่าใน `.env` หลังติดตั้งแล้ว ฐานข้อมูลจะยังใช้รหัสเดิม)
2. Build และเปิดระบบ

   ```
   docker compose -f docker/company/docker-compose.yml up -d --build
   ```

3. เปิด `http://localhost:1995` บนเครื่องนี้ แล้ว**สร้างบัญชีผู้ดูแลทันที**
4. ถ้าต้องใช้จากเครื่องอื่นในร้าน ตั้ง `BIND_ADDRESS=0.0.0.0` และ `FRONTEND_ORIGIN=http://<IP เครื่องนี้>:1995`
   แล้วรันคำสั่งข้อ 2 อีกครั้ง

## ใช้งานประจำ

```
docker compose -f docker/company/docker-compose.yml ps
docker compose -f docker/company/docker-compose.yml logs -f backend
docker compose -f docker/company/docker-compose.yml stop
```

## อัปเดต

สำรองข้อมูลก่อน แล้ว `git pull` และรันคำสั่งข้อ 2 อีกครั้ง backend จะปรับฐานข้อมูลเองตอนเริ่ม

## สำรองข้อมูล

ต้องสำรองสองส่วน คือฐานข้อมูล และไฟล์ (รูปสินค้า ลายเซ็น กุญแจ session)

```
docker compose -f docker/company/docker-compose.yml exec db pg_dump -U pos_app -Fc -f /tmp/pos.dump pos
docker compose -f docker/company/docker-compose.yml cp db:/tmp/pos.dump ./pos.dump
docker compose -f docker/company/docker-compose.yml cp backend:/app/data ./pos-app-data
```

เก็บไฟล์สำรองไว้นอกโฟลเดอร์โปรเจกต์และนอกเครื่องนี้

## กล้องมือถือ (HTTPS)

ตั้ง `COOKIE_SECURE=true`, `TRUST_PROXY_HOPS=2`, `FRONTEND_ORIGIN=https://<IP>` แล้วเพิ่ม `--profile https`

## เครื่องพิมพ์ใบเสร็จ

พิมพ์ผ่าน QZ Tray บนเครื่องแคชเชียร์ ดู [docs/QZ_TRAY.md](../../docs/QZ_TRAY.md)

## ห้าม

`down -v` จะลบฐานข้อมูลและไฟล์ของระบบนี้ทั้งหมด
