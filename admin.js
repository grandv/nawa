// NAWA หลังบ้าน
import { fb, initFirebase, signIn, signOut, loadStories } from './fb.js';
const CFG = Object.assign({ adminEmails: [], upload: { provider: null }, firebase: null }, window.NAWA_CONFIG || {});
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GENRES = ['รักโรแมนติก', 'ดราม่า', 'ผีไทย', 'BL', 'GL', 'ย้อนยุค', 'แฟนตาซี', 'สืบสวน', 'ตลก'];
const LOCAL = 'nawa-admin-stories';
const size = b => b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : (b / 1e6).toFixed(1) + ' MB';
const slug = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

let stories = [], cur = null, files = { video: null, poster: null }, isAdmin = false, confirmDel = false;

function toast(t) { document.querySelectorAll('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.style.bottom = '24px'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2800); }
const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL) || 'null'); } catch (e) { return null; } };
const writeLocal = () => { try { localStorage.setItem(LOCAL, JSON.stringify(stories)); } catch (e) { toast('บันทึกในเบราว์เซอร์ไม่ได้'); } };

const art = s => s.poster ? `<img src="${esc(s.poster)}" alt="" style="width:100%;height:100%;object-fit:cover">`
  : `<div style="position:absolute;inset:0;background:radial-gradient(120% 80% at 20% 10%,hsl(${+s.hue?.[0] || 330} 70% 42%),transparent 60%),#120F18"></div>`;

/* ---------- เข้าระบบ ---------- */
async function checkAdmin(u) {
  if (!fb.on) return true;           // ยังไม่เชื่อม Firebase = โหมดทดลองในเครื่อง
  if (!u) return false;
  const email = (u.email || '').toLowerCase();
  if (CFG.adminEmails.map(e => e.toLowerCase()).includes(email)) return true;
  try { return (await fb.api.getDoc(fb.api.doc(fb.api.db, 'admins', email))).exists(); } catch (e) { return false; }
}
function gate(msg, btn) {
  $('#admin').innerHTML = `<div class="gate"><div class="logo" style="font:700 30px Prompt,sans-serif;letter-spacing:.12em">NAWA</div><h1 style="font-size:26px">หลังบ้าน</h1><p style="margin:0;color:var(--soft)">${msg}</p>${btn || ''}<a href="./" style="font-size:14px">กลับหน้าเว็บ</a></div>`;
}

/* ---------- หน้าหลัก ---------- */
function shell() {
  const who = fb.on ? `<span class="pill">${esc(fb.user?.email || '')}</span><button class="btn ghost sm" data-act="signout">ออกจากระบบ</button>` : '';
  $('#admin').innerHTML = `<header class="row wrap" style="justify-content:space-between"><div class="row"><a class="logo" href="./" style="text-decoration:none;color:var(--ink)">NAWA</a><span style="color:var(--soft)">หลังบ้าน</span></div><div class="row wrap">${who}</div></header>
${fb.on ? '' : `<div class="banner">โหมดทดลอง: ยังไม่ได้เชื่อม Firebase ข้อมูลที่แก้จะเก็บในเบราว์เซอร์นี้เท่านั้น — กด "ส่งออก stories.json" แล้วเอาไปแทนไฟล์ใน repo เพื่อขึ้นเว็บ</div>`}
${CFG.upload.provider ? '' : `<div class="banner" style="background:#1E2433;color:#BFD3F5">ยังไม่ได้ตั้งปลายทางเก็บไฟล์ ปุ่มอัปโหลดจะบันทึกไฟล์ไว้เป็น "รออัปโหลด" หรือวางลิงก์วิดีโอ/ปกเองได้</div>`}
<div class="row wrap" style="margin-top:16px"><button class="btn main sm" data-act="new" style="flex:none">+ เพิ่มเรื่องใหม่</button><button class="btn ghost sm" data-act="export">ส่งออก stories.json</button><span style="color:var(--soft);font-size:14px;margin-left:auto">${stories.length} เรื่อง · เผยแพร่ ${stories.filter(s => s.published !== false).length}</span></div>
<div class="cols"><section><h2 style="font-size:18px;margin-bottom:10px">เรื่องทั้งหมด</h2><div class="list" id="list"></div></section><section id="editor"></section></div>`;
  drawList(); drawEditor();
}
function drawList() {
  $('#list').innerHTML = stories.length ? stories.map(s => `<button class="item" data-pick="${esc(s.id)}" aria-current="${cur?.id === s.id}"><div class="thumb">${art(s)}</div><div><b>${esc(s.title || '(ไม่มีชื่อ)')}</b><span>${esc(s.genre || '-')} · ${+s.minutes || 0} นาที${s.pending ? ' · <span class="pend">มีไฟล์รออัปโหลด</span>' : ''}</span></div><span class="st ${s.published !== false ? 'pub' : 'draft'}">${s.published !== false ? 'เผยแพร่' : 'ฉบับร่าง'}</span></button>`).join('')
    : `<div class="empty">ยังไม่มีเรื่อง กด "+ เพิ่มเรื่องใหม่"</div>`;
}
function picker(kind, label, accept, url) {
  const f = files[kind], pend = cur?.pending?.[kind];
  const pv = f ? (kind === 'video' ? `<video src="${f.url}" muted></video>` : `<img src="${f.url}" alt="">`) : url && kind === 'poster' ? `<img src="${esc(url)}" alt="">` : kind === 'video' ? 'วิดีโอ' : 'ปก 2:3';
  const meta = f ? `<b>${esc(f.file.name)}</b><span>${size(f.file.size)} · ยังไม่ได้อัปโหลด</span>`
    : pend ? `<b>${esc(pend)}</b><span class="pend">รออัปโหลด (ยังไม่มีปลายทาง)</span>`
    : url ? `<b>มีไฟล์แล้ว</b><span style="overflow-wrap:anywhere">${esc(url)}</span>` : `<b>${label}</b><span>${kind === 'video' ? 'MP4 แนวตั้ง 9:16 เรื่องเต็ม' : 'JPG/PNG แนวตั้ง 2:3'}</span>`;
  return `<div class="drop ${f || url ? 'has' : ''}"><div class="pv">${pv}</div><div class="meta">${meta}</div>
<div style="display:flex;flex-direction:column;gap:6px"><label class="btn ghost sm" style="cursor:pointer">เลือกไฟล์<input type="file" accept="${accept}" data-file="${kind}" hidden></label>
<button type="button" class="btn main sm" style="flex:none" data-upload="${kind}" ${f ? '' : 'disabled'}>อัปโหลด</button></div></div>`;
}
function drawEditor() {
  const el = $('#editor');
  if (!cur) { el.innerHTML = `<div class="empty" style="margin-top:34px">เลือกเรื่องทางซ้ายเพื่อแก้ไข หรือเพิ่มเรื่องใหม่</div>`; return; }
  const s = cur, isNew = !stories.some(x => x.id === s.id);
  el.innerHTML = `<h2 style="font-size:18px;margin-bottom:10px">${isNew ? 'เพิ่มเรื่องใหม่' : 'แก้ไขเรื่อง'}</h2>
<form class="ed" id="ed">
<label class="f">ชื่อเรื่อง *<input class="t" id="title" required value="${esc(s.title)}"></label>
<div class="g2"><label class="f">หมวด<select class="t" id="genre">${[...new Set([...GENRES, s.genre].filter(Boolean))].map(g => `<option ${g === s.genre ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
<label class="f">ความยาว (นาที)<input class="t" id="minutes" type="number" min="1" max="300" inputmode="numeric" value="${+s.minutes || ''}"></label></div>
<label class="f">เรื่องย่อ (1–2 ประโยค)<textarea class="t" id="line">${esc(s.line)}</textarea></label>
<div class="g2"><label class="f">สถานะเรื่อง<select class="t" id="status"><option value="done" ${s.status !== 'ongoing' ? 'selected' : ''}>จบแล้ว</option><option value="ongoing" ${s.status === 'ongoing' ? 'selected' : ''}>กำลังอัปเดต</option></select></label>
<label class="f">รหัสเรื่อง (ใช้ในลิงก์)<input class="t" id="sid" value="${esc(s.id)}" ${isNew ? '' : 'readonly'} pattern="[a-z0-9-]+"></label></div>
<h3 style="font-size:16px;margin-top:4px">ไฟล์</h3>
${picker('video', 'วิดีโอเรื่องเต็ม', 'video/*', s.video)}
<label class="f">หรือวางลิงก์วิดีโอ (.mp4 / .m3u8)<input class="t" id="video" value="${esc(s.video)}" placeholder="https://"></label>
${picker('poster', 'ภาพปก', 'image/*', s.poster)}
<label class="f">หรือวางลิงก์ภาพปก<input class="t" id="poster" value="${esc(s.poster)}" placeholder="https://"></label>
<div class="row wrap"><label class="row" style="gap:8px;font-size:15px"><input type="checkbox" id="published" ${s.published !== false ? 'checked' : ''} style="width:20px;height:20px"> เผยแพร่บนหน้าเว็บ</label>
<label class="row" style="gap:8px;font-size:15px"><input type="checkbox" id="featured" ${s.featured ? 'checked' : ''} style="width:20px;height:20px"> เรื่องเด่นหน้าแรก</label>
<label class="row" style="gap:8px;font-size:15px"><input type="checkbox" id="official" ${s.official !== false ? 'checked' : ''} style="width:20px;height:20px"> NAWA Official</label></div>
<div class="row wrap"><button class="btn main" type="submit" style="flex:1">บันทึก</button>${isNew ? '' : `<button class="btn ghost" type="button" data-act="delete">${confirmDel ? 'กดอีกครั้งเพื่อลบ' : 'ลบเรื่อง'}</button>`}</div>
</form>`;
}

/* ---------- บันทึก ---------- */
function readForm() {
  const v = id => $('#' + id).value.trim();
  return { ...cur, id: (v('sid') || slug()).toLowerCase().replace(/[^a-z0-9-]/g, '-'), title: v('title'), genre: v('genre'), minutes: +v('minutes') || 0, line: v('line'), status: v('status'),
    video: v('video'), poster: v('poster'), published: $('#published').checked, featured: $('#featured').checked, official: $('#official').checked,
    hue: cur.hue || [Math.floor(Math.random() * 360), Math.floor(Math.random() * 360)], updatedAt: Date.now() };
}
async function persist(s) {
  if (s.featured) stories.forEach(x => { if (x.id !== s.id) x.featured = false; });
  const i = stories.findIndex(x => x.id === s.id);
  if (i >= 0) stories[i] = s; else stories.unshift(s);
  if (fb.on) {
    const clean = Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'id'));
    await fb.api.setDoc(fb.api.doc(fb.api.db, 'stories', s.id), clean);
    if (s.featured) for (const x of stories) if (x.id !== s.id && x.featured === false) await fb.api.setDoc(fb.api.doc(fb.api.db, 'stories', x.id), { featured: false }, { merge: true });
  } else writeLocal();
}
async function uploadFile(kind) {
  const f = files[kind]; if (!f) return;
  if (!CFG.upload.provider) {
    cur = { ...readForm(), pending: { ...(cur.pending || {}), [kind]: f.file.name } };
    URL.revokeObjectURL(f.url); files[kind] = null;
    toast('ยังไม่ได้ตั้งปลายทางเก็บไฟล์ — บันทึกไว้เป็น "รออัปโหลด" แล้ว อย่าลืมกดบันทึก');
    drawEditor(); return;
  }
  toast('ปลายทาง ' + CFG.upload.provider + ' ยังไม่ได้เขียนตัวเชื่อม');
}

/* ---------- เหตุการณ์ ---------- */
document.addEventListener('change', e => {
  const k = e.target.dataset.file; if (!k || !e.target.files[0]) return;
  if (files[k]) URL.revokeObjectURL(files[k].url);
  const file = e.target.files[0];
  if (k === 'video' && !file.type.startsWith('video/')) return toast('เลือกไฟล์วิดีโอเท่านั้น');
  if (k === 'poster' && !file.type.startsWith('image/')) return toast('เลือกไฟล์รูปเท่านั้น');
  cur = readForm(); files[k] = { file, url: URL.createObjectURL(file) }; drawEditor();
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'ed') return; e.preventDefault();
  const s = readForm();
  if (!s.title) return toast('ใส่ชื่อเรื่องก่อน');
  const isNew = !stories.some(x => x.id === cur.id);
  if (isNew && stories.some(x => x.id === s.id)) return toast('รหัสเรื่องนี้มีแล้ว เปลี่ยนรหัสใหม่');
  try { await persist(s); cur = s; confirmDel = false; shell(); toast('บันทึกแล้ว'); }
  catch (x) { toast('บันทึกไม่สำเร็จ: ' + (x.code || 'ลองอีกครั้ง')); }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act],[data-pick],[data-upload]'); if (!t) return;
  const a = t.dataset.act;
  if (t.dataset.pick) { cur = stories.find(s => s.id === t.dataset.pick); files = { video: null, poster: null }; confirmDel = false; drawList(); drawEditor(); }
  else if (t.dataset.upload) uploadFile(t.dataset.upload);
  else if (a === 'new') { cur = { id: slug(), title: '', genre: GENRES[0], minutes: '', line: '', status: 'done', video: '', poster: '', published: false, official: true }; files = { video: null, poster: null }; drawList(); drawEditor(); $('#title').focus(); }
  else if (a === 'delete') {
    if (!confirmDel) { confirmDel = true; drawEditor(); return; }
    try { if (fb.on) await fb.api.deleteDoc(fb.api.doc(fb.api.db, 'stories', cur.id)); stories = stories.filter(s => s.id !== cur.id); if (!fb.on) writeLocal(); cur = null; confirmDel = false; shell(); toast('ลบแล้ว'); }
    catch (x) { toast('ลบไม่สำเร็จ'); }
  }
  else if (a === 'export') {
    const out = stories.map(({ updatedAt, pending, ...s }) => s);
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'stories.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  else if (a === 'signin') { if (!(await signIn())) toast('เข้าสู่ระบบไม่สำเร็จ'); }
  else if (a === 'signout') { await signOut(); }
});

/* ---------- เริ่ม ---------- */
async function start(u) {
  if (fb.on && !u) return gate('เข้าสู่ระบบด้วยบัญชี Google ของทีมงาน', `<button class="btn main" data-act="signin">เข้าสู่ระบบด้วย Google</button>`);
  isAdmin = await checkAdmin(u);
  if (!isAdmin) return gate(`บัญชี ${esc(u?.email || '')} ไม่มีสิทธิ์เข้าหลังบ้าน`, `<button class="btn ghost" data-act="signout">ใช้บัญชีอื่น</button>`);
  try { stories = (!fb.on && readLocal()) || await loadStories({ includeDrafts: true }); }
  catch (e) { stories = []; toast('โหลดรายการเรื่องไม่สำเร็จ'); }
  shell();
}
initFirebase(CFG.firebase, u => { if (fb.ready) start(u); });
