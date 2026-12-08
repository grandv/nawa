// ตั้งค่า NAWA — แก้ไฟล์นี้ไฟล์เดียวพอ
window.NAWA_CONFIG = {
  // ประเภทเนื้อหา — เพิ่มหมวดใหม่ได้ที่นี่
  //   id: รหัส (ห้ามซ้ำ)  label: ชื่อที่โชว์  kind: series = เรื่องเดียวจบ, audio = ฟังเป็นตอน, video = ดูเป็นตอน
  //   free: true = ดูฟรีไม่นับสิทธิ์รายวัน
  types: [
    { id: 'series',  label: 'ซีรีส์',          kind: 'series', free: false },
    { id: 'podcast', label: 'พอดแคสต์เสียง',   kind: 'audio',  free: true },
    { id: 'vodcast', label: 'พอดแคสต์วิดีโอ',  kind: 'video',  free: true }
    // ตัวอย่างหมวดเพิ่ม: { id: 'docu', label: 'สารคดีสั้น', kind: 'video', free: true }
  ],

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
