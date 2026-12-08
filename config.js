// ตั้งค่า NAWA — แก้ไฟล์นี้ไฟล์เดียวพอ
window.NAWA_CONFIG = {
  // ความยาวตัวอย่างฟรี (วินาที)
  trailerSeconds: 180,
  // ปลดเพิ่มด้วยโฆษณาได้กี่เรื่องต่อวัน
  adUnlocksPerDay: 1,
  // ปลดแล้วดูซ้ำได้กี่ชั่วโมง
  unlockHours: 24,

  // Firebase: เว้น null ไว้ = โหมดเดโม (เก็บสิทธิ์ในเครื่องผู้ใช้)
  // ใส่ค่าจาก Firebase Console > Project settings > Your apps > Web app
  firebase: null
  // firebase: {
  //   apiKey: "...",
  //   authDomain: "....firebaseapp.com",
  //   projectId: "...",
  //   appId: "..."
  // }
};
