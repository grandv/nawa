# NAWA — เว็บแอปดูละคร AI

เว็บแอปแบบ PWA (ติดตั้งลงมือถือได้) ไม่มีขั้นตอน build — ไฟล์ทั้งหมดขึ้นเว็บได้ตรงๆ

## ไฟล์สำคัญ

| ไฟล์ | ใช้ทำอะไร |
| --- | --- |
| `stories.json` | รายการเรื่องทั้งหมด — เพิ่ม/แก้เรื่องที่นี่ |
| `config.js` | ตั้งค่าความยาวตัวอย่าง, จำนวนโฆษณาต่อวัน, Firebase |
| `app.js` / `app.css` | ตัวแอป |
| `sw.js`, `manifest.webmanifest`, `icons/` | ทำให้ติดตั้งเป็นแอปได้ |
| `firestore.rules` | กฎความปลอดภัยของฐานข้อมูล Firebase |

## เพิ่มเรื่องใหม่

เพิ่มหนึ่งบรรทัดใน `stories.json`:

```json
{"id":"slug-ไม่ซ้ำ","title":"ชื่อเรื่อง","genre":"หมวด","minutes":40,"status":"done","official":true,
 "line":"เรื่องย่อหนึ่งประโยค","video":"https://.../playlist.m3u8","poster":"https://.../poster.jpg","hue":[330,20]}
```

- `video` ลิงก์ .mp4 หรือ .m3u8 (HLS) จากที่เก็บวิดีโอ ว่างไว้ได้ แอปจะแสดงปกแทน
- `poster` รูปปกแนวตั้ง 2:3 ว่างไว้ได้ แอปจะวาดปกให้จากสี `hue`
- `status`: `done` = จบแล้ว (ขึ้นหน้าแรก), `ongoing` = กำลังอัปเดต (ยังไม่แสดง)
- `featured: true` = ขึ้นเรื่องเด่นหน้าแรก

## ขึ้นเว็บด้วย GitHub Pages

1. push โฟลเดอร์นี้ขึ้น repo บน GitHub (branch `main`)
2. Settings → Pages → Source เลือก **GitHub Actions**
3. ทุกครั้งที่ push ระบบจะ deploy เองใน ~1 นาที
4. ใช้โดเมนของตัวเอง: Settings → Pages → Custom domain แล้วตั้ง DNS ตามที่ GitHub บอก

## เปิดระบบบัญชี (Firebase)

1. Firebase Console → สร้าง project → เพิ่ม Web app → คัดลอกค่า config มาใส่ `config.js`
2. Authentication → เปิด Google sign-in → Authorized domains ใส่โดเมนของเว็บ
3. Firestore → สร้างฐานข้อมูล → แท็บ Rules วางเนื้อหา `firestore.rules`

ถ้า `firebase: null` แอปทำงานแบบเก็บสิทธิ์ในเครื่องผู้ใช้ (โหมดทดลอง)

## ข้อจำกัดของเวอร์ชันนี้

- สิทธิ์ดูฟรีและโฆษณาตรวจที่เครื่องผู้ใช้ คนที่รู้เทคนิคโกงได้ — ก่อนเปิดเก็บเงินจริงต้องย้ายการตรวจสิทธิ์ไปฝั่งเซิร์ฟเวอร์ (Cloud Functions)
- โฆษณาเป็นแบบจำลอง ยังไม่ต่อเครือข่ายโฆษณา
- เหรียญ / สมาชิก / ชวนเพื่อนนับสิทธิ์ ยังไม่เปิด
