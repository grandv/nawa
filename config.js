// ตั้งค่า NAWA — แก้ไฟล์นี้ไฟล์เดียวพอ
window.NAWA_CONFIG = {
  // ความยาวตัวอย่างฟรี (วินาที)
  trailerSeconds: 180,
  // ปลดเพิ่มด้วยโฆษณาได้กี่เรื่องต่อวัน
  adUnlocksPerDay: 1,
  // ปลดแล้วดูซ้ำได้กี่ชั่วโมง
  unlockHours: 24,

  // Firebase (ระบบล็อกอิน + ฐานข้อมูล): เว้น null = ยังไม่เชื่อมต่อ
  // ใส่ค่าจาก Firebase Console > Project settings > Your apps > Web app
  firebase: null,
  // firebase: {
  //   apiKey: "...",
  //   authDomain: "....firebaseapp.com",
  //   projectId: "...",
  //   storageBucket: "....appspot.com",
  //   appId: "..."
  // },

  // อีเมลผู้ดูแลที่เข้าหลังบ้านได้ (ต้องเพิ่มใน Firestore > admins ด้วย ดู README)
  adminEmails: [],

  // ปลายทางอัปโหลดไฟล์วิดีโอ/ปก: ยังไม่ตั้ง = ปุ่มอัปโหลดจะบันทึกไว้เป็น "รออัปโหลด"
  // ตัวเลือกที่รองรับภายหลัง: "firebase-storage", "bunny-stream"
  upload: { provider: null }
};
