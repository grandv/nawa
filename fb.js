// เชื่อม Firebase (ใช้ร่วมกันทั้งแอปและหลังบ้าน)
export const fb = { on: false, ready: false, user: null, api: null };

export async function initFirebase(cfg, onUser) {
  if (!cfg) { fb.ready = true; onUser && onUser(null); return fb; }
  try {
    const base = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const [app, auth, fs] = await Promise.all([
      import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
    const a = app.initializeApp(cfg);
    fb.api = { ...auth, ...fs, auth: auth.getAuth(a), db: fs.getFirestore(a) };
    fb.on = true;
    await new Promise(res => auth.onAuthStateChanged(fb.api.auth, u => { fb.user = u; fb.ready = true; onUser && onUser(u); res(); }));
  } catch (e) {
    console.warn('เชื่อม Firebase ไม่สำเร็จ', e);
    fb.ready = true; onUser && onUser(null);
  }
  return fb;
}

export async function signIn() {
  if (!fb.on) return false;
  const p = new fb.api.GoogleAuthProvider();
  try { await fb.api.signInWithPopup(fb.api.auth, p); return true; }
  catch (e) {
    if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment') {
      await fb.api.signInWithRedirect(fb.api.auth, p); return true;
    }
    return false;
  }
}
export async function signOut() { if (fb.on) await fb.api.signOut(fb.api.auth); }

// อ่านรายการเรื่อง: จาก Firestore ถ้าเชื่อมแล้ว ไม่งั้นจาก stories.json
export async function loadStories({ includeDrafts = false } = {}) {
  if (fb.on) {
    try {
      const snap = await fb.api.getDocs(fb.api.collection(fb.api.db, 'stories'));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (list.length) return list.filter(s => includeDrafts || s.published !== false).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    } catch (e) { console.warn('อ่านเรื่องจาก Firestore ไม่ได้ ใช้ stories.json', e); }
  }
  const r = await fetch('stories.json', { cache: 'no-cache' });
  return (await r.json()).filter(s => includeDrafts || s.published !== false);
}
