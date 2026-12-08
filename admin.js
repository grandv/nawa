// NAWA หลังบ้าน
import { fb, initFirebase, signIn, signOut, loadStories } from './fb.js';
const CFG = Object.assign({ adminEmails: [], upload: { provider: null }, firebase: null,
  types: [{ id: 'series', label: 'ซีรีส์', kind: 'series', free: false }] }, window.NAWA_CONFIG || {});
const TYPES = CFG.types;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GENRES = {
  series: ['รักโรแมนติก', 'ดราม่า', 'ผีไทย', 'BL', 'GL', 'ย้อนยุค', 'แฟนตาซี', 'สืบสวน', 'ตลก'],
  audio: ['เบื้องหลัง', 'ความรัก', 'เล่าเรื่องผี', 'ธุรกิจ', 'สุขภาพ', 'ไลฟ์สไตล์', 'สัมภาษณ์'],
  video: ['สอนทำ', 'เบื้องหลัง', 'สัมภาษณ์', 'รีวิว', 'สารคดี', 'ไลฟ์สไตล์']
};
const LOCAL = 'nawa-admin-stories';
const size = b => b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : (b / 1e6).toFixed(1) + ' MB';
const slug = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const typeOf = s => TYPES.find(t => t.id === (s.type || 'series')) || TYPES[0];
const isShow = s => typeOf(s).kind !== 'series';

let stories = [], cur = null, files = {}, confirmDel = false, filter = 'all';

function toast(t) { $$('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.style.bottom = '24px'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2800); }
const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL) || 'null'); } catch (e) { return null; } };
const writeLocal = () => { try { localStorage.setItem(LOCAL, JSON.stringify(stories)); } catch (e) { toast('บันทึกในเบราว์เซอร์ไม่ได้'); } };
const art = s => s.poster ? `<img src="${esc(s.poster)}" alt="" style="width:100%;height:100%;object-fit:cover">`
  : `<div style="position:absolute;inset:0;background:radial-gradient(120% 80% at 20% 10%,hsl(${+s.hue?.[0] || 330} 70% 42%),transparent 60%),#120F18"></div>`;
const clearFiles = () => { Object.values(files).forEach(f => f && URL.revokeObjectURL(f.url)); files = {}; };

/* ---------- เข้าระบบ ---------- */
async function checkAdmin(u) {
  if (!fb.on) return true;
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
${CFG.upload.provider ? '' : `<div class="banner" style="background:#1E2433;color:#BFD3F5">ยังไม่ได้ตั้งปลายทางเก็บไฟล์ ปุ่มอัปโหลดจะบันทึกไฟล์ไว้เป็น "รออัปโหลด" หรือวางลิงก์ไฟล์เองได้</div>`}
<div class="row wrap" style="margin-top:16px">${TYPES.map(t => `<button class="btn main sm" data-new="${esc(t.id)}" style="flex:none">+ ${esc(t.label)}</button>`).join('')}<button class="btn ghost sm" data-act="export">ส่งออก stories.json</button></div>
<div class="cols"><section><div class="seg" role="tablist" aria-label="กรองประเภท" style="margin:0 0 10px">${[{ id: 'all', label: 'ทั้งหมด' }, ...TYPES].map(t => `<button role="tab" data-filter="${esc(t.id)}" aria-selected="${t.id === filter}">${esc(t.label)} ${t.id === 'all' ? stories.length : stories.filter(s => (s.type || 'series') === t.id).length}</button>`).join('')}</div><div class="list" id="list"></div></section><section id="editor"></section></div>`;
  drawList(); drawEditor();
}
function drawList() {
  const list = stories.filter(s => filter === 'all' || (s.type || 'series') === filter);
  $('#list').innerHTML = list.length ? list.map(s => {
    const show = isShow(s), pend = s.pending && Object.keys(s.pending).length;
    return `<button class="item" data-pick="${esc(s.id)}" aria-current="${cur?.id === s.id}"><div class="thumb" style="${show ? 'height:44px' : ''}">${art(s)}</div><div><b>${esc(s.title || '(ไม่มีชื่อ)')}</b><span>${esc(typeOf(s).label)} · ${esc(s.genre || '-')} · ${show ? (s.episodes || []).length + ' ตอน' : (+s.minutes || 0) + ' นาที'}${pend ? ' · <span class="pend">มีไฟล์รออัปโหลด</span>' : ''}</span></div><span class="st ${s.published !== false ? 'pub' : 'draft'}">${s.published !== false ? 'เผยแพร่' : 'ฉบับร่าง'}</span></button>`;
  }).join('') : `<div class="empty">ยังไม่มีรายการ กดปุ่ม + ด้านบนเพื่อเพิ่ม</div>`;
}

/* ช่องเลือกไฟล์ + ปุ่มอัปโหลด ใช้ซ้ำทั้งวิดีโอ ปก และไฟล์ของแต่ละตอน */
function picker(key, label, hint, accept, url, kind) {
  const f = files[key], pend = cur?.pending?.[key];
  const isVid = kind === 'video', isAud = kind === 'audio';
  const pv = f ? (isVid ? `<video src="${f.url}" muted></video>` : isAud ? '♪' : `<img src="${f.url}" alt="">`)
    : url && kind === 'image' ? `<img src="${esc(url)}" alt="">` : isVid ? 'วิดีโอ' : isAud ? 'เสียง' : 'ปก';
  const meta = f ? `<b>${esc(f.file.name)}</b><span>${size(f.file.size)} · ยังไม่ได้อัปโหลด</span>`
    : pend ? `<b>${esc(pend)}</b><span class="pend">รออัปโหลด (ยังไม่มีปลายทาง)</span>`
    : url ? `<b>มีไฟล์แล้ว</b><span style="overflow-wrap:anywhere">${esc(url)}</span>` : `<b>${label}</b><span>${hint}</span>`;
  return `<div class="drop ${f || url ? 'has' : ''}"><div class="pv" style="${isAud ? 'height:64px' : ''}">${pv}</div><div class="meta">${meta}</div>
<div style="display:flex;flex-direction:column;gap:6px"><label class="btn ghost sm" style="cursor:pointer">เลือกไฟล์<input type="file" accept="${accept}" data-file="${esc(key)}" data-kind="${kind}" hidden></label>
<button type="button" class="btn main sm" data-upload="${esc(key)}" ${f ? '' : 'disabled'}>อัปโหลด</button></div></div>`;
}
const check = (id, on, label) => `<label class="row" style="gap:8px;font-size:15px"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} style="width:20px;height:20px"> ${label}</label>`;

function drawEditor() {
  const el = $('#editor');
  if (!cur) { el.innerHTML = `<div class="empty" style="margin-top:34px">เลือกรายการทางซ้ายเพื่อแก้ไข หรือกดปุ่ม + เพื่อเพิ่มใหม่</div>`; return; }
  const s = cur, t = typeOf(s), show = isShow(s), isNew = !stories.some(x => x.id === s.id);
  const mediaKind = t.kind === 'audio' ? 'audio' : 'video';
  const episodes = s.episodes || [];
  el.innerHTML = `<h2 style="font-size:18px;margin-bottom:10px">${isNew ? 'เพิ่ม' : 'แก้ไข'}${esc(t.label)}</h2>
<form class="ed" id="ed">
<div class="g2"><label class="f">ประเภท<select class="t" id="type">${TYPES.map(x => `<option value="${esc(x.id)}" ${x.id === t.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>
<label class="f">รหัส (ใช้ในลิงก์)<input class="t" id="sid" value="${esc(s.id)}" ${isNew ? '' : 'readonly'} pattern="[a-z0-9-]+"></label></div>
<label class="f">${show ? 'ชื่อรายการ' : 'ชื่อเรื่อง'} *<input class="t" id="title" required value="${esc(s.title)}"></label>
<div class="g2"><label class="f">หมวดย่อย<input class="t" id="genre" list="glist" value="${esc(s.genre)}"><datalist id="glist">${(GENRES[t.kind] || []).map(g => `<option value="${esc(g)}">`).join('')}</datalist></label>
${show ? `<label class="f">ผู้จัด / พิธีกร<input class="t" id="host" value="${esc(s.host)}"></label>`
  : `<label class="f">ความยาว (นาที)<input class="t" id="minutes" type="number" min="1" max="300" inputmode="numeric" value="${+s.minutes || ''}"></label>`}</div>
<label class="f">${show ? 'คำอธิบายรายการ' : 'เรื่องย่อ'} (1–2 ประโยค)<textarea class="t" id="line">${esc(s.line)}</textarea></label>
${show ? '' : `<label class="f">สถานะเรื่อง<select class="t" id="status"><option value="done" ${s.status !== 'ongoing' ? 'selected' : ''}>จบแล้ว</option><option value="ongoing" ${s.status === 'ongoing' ? 'selected' : ''}>กำลังอัปเดต</option></select></label>`}
<h3 style="font-size:16px;margin-top:4px">ภาพปก</h3>
${picker('poster', 'ภาพปก', show ? 'JPG/PNG สี่เหลี่ยมจัตุรัส 1:1' : 'JPG/PNG แนวตั้ง 2:3', 'image/*', s.poster, 'image')}
<label class="f">หรือวางลิงก์ภาพปก<input class="t" id="poster" value="${esc(s.poster)}" placeholder="https://"></label>
${show ? `<h3 style="font-size:16px;margin-top:4px">ตอนทั้งหมด (${episodes.length})</h3>
<div id="eps" class="list">${episodes.map((e, i) => `<div class="panel ep-row" data-i="${i}">
<div class="row" style="justify-content:space-between"><b>ตอนที่ ${i + 1}</b><button type="button" class="btn ghost sm" data-delep="${i}">ลบตอน</button></div>
<div class="g2"><label class="f">ชื่อตอน<input class="t ep-title" value="${esc(e.title)}"></label><label class="f">ความยาว (นาที)<input class="t ep-min" type="number" min="1" inputmode="numeric" value="${+e.minutes || ''}"></label></div>
${picker('ep-' + i, mediaKind === 'audio' ? 'ไฟล์เสียง' : 'ไฟล์วิดีโอ', mediaKind === 'audio' ? 'MP3 / M4A' : 'MP4 แนวนอน 16:9', mediaKind + '/*', e.media, mediaKind)}
<label class="f">หรือวางลิงก์ไฟล์<input class="t ep-media" value="${esc(e.media)}" placeholder="https://"></label></div>`).join('')}</div>
<button type="button" class="btn ghost" data-act="addep">+ เพิ่มตอนใหม่</button>`
  : `<h3 style="font-size:16px;margin-top:4px">วิดีโอ</h3>
${picker('video', 'วิดีโอเรื่องเต็ม', 'MP4 แนวตั้ง 9:16', 'video/*', s.video, 'video')}
<label class="f">หรือวางลิงก์วิดีโอ (.mp4 / .m3u8)<input class="t" id="video" value="${esc(s.video)}" placeholder="https://"></label>`}
<div class="row wrap">${check('published', s.published !== false, 'เผยแพร่บนหน้าเว็บ')}${check('featured', s.featured, 'เด่นหน้าแรก')}${check('official', s.official !== false, 'NAWA Official')}</div>
<div class="row wrap"><button class="btn main" type="submit" style="flex:1">บันทึก</button>${isNew ? '' : `<button class="btn ghost" type="button" data-act="delete">${confirmDel ? 'กดอีกครั้งเพื่อลบ' : 'ลบ'}</button>`}</div>
</form>`;
}

/* ---------- อ่านฟอร์ม + บันทึก ---------- */
function readForm() {
  const v = id => ($('#' + id)?.value || '').trim();
  const type = v('type') || cur.type || 'series';
  const out = { ...cur, type, id: (v('sid') || slug()).toLowerCase().replace(/[^a-z0-9-]/g, '-'), title: v('title'), genre: v('genre'), line: v('line'),
    poster: v('poster'), published: $('#published').checked, featured: $('#featured').checked, official: $('#official').checked,
    hue: cur.hue || [Math.floor(Math.random() * 360), Math.floor(Math.random() * 360)], updatedAt: Date.now() };
  if ($('#host')) out.host = v('host');
  if ($('#minutes')) out.minutes = +v('minutes') || 0;
  if ($('#status')) out.status = v('status');
  if ($('#video')) out.video = v('video');
  if ($('#eps')) out.episodes = $$('.ep-row').map(r => ({ title: r.querySelector('.ep-title').value.trim(), minutes: +r.querySelector('.ep-min').value || 0, media: r.querySelector('.ep-media').value.trim() }));
  return out;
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
function uploadFile(key) {
  const f = files[key]; if (!f) return;
  if (!CFG.upload.provider) {
    cur = { ...readForm(), pending: { ...(cur.pending || {}), [key]: f.file.name } };
    URL.revokeObjectURL(f.url); delete files[key];
    toast('ยังไม่ได้ตั้งปลายทางเก็บไฟล์ — บันทึกเป็น "รออัปโหลด" แล้ว อย่าลืมกดบันทึก');
    drawEditor(); return;
  }
  toast('ปลายทาง ' + CFG.upload.provider + ' ยังไม่ได้เขียนตัวเชื่อม');
}
// ลบตอนแล้วต้องเลื่อนไฟล์/สถานะรออัปโหลดของตอนถัดไปตาม
function shiftEpKeys(obj, from) {
  const out = {};
  for (const [k, val] of Object.entries(obj || {})) {
    const m = /^ep-(\d+)$/.exec(k);
    if (!m) { out[k] = val; continue; }
    const n = +m[1];
    if (n < from) out[k] = val; else if (n > from) out['ep-' + (n - 1)] = val; else if (val?.url) URL.revokeObjectURL(val.url);
  }
  return out;
}

/* ---------- เหตุการณ์ ---------- */
document.addEventListener('change', e => {
  if (e.target.id === 'type') { cur = { ...readForm(), type: e.target.value }; if (isShow(cur) && !cur.episodes) cur.episodes = [{ title: 'EP1', minutes: '', media: '' }]; drawEditor(); return; }
  const k = e.target.dataset.file; if (!k || !e.target.files[0]) return;
  const file = e.target.files[0], kind = e.target.dataset.kind;
  if (kind === 'image' && !file.type.startsWith('image/')) return toast('เลือกไฟล์รูปเท่านั้น');
  if (kind === 'video' && !file.type.startsWith('video/')) return toast('เลือกไฟล์วิดีโอเท่านั้น');
  if (kind === 'audio' && !file.type.startsWith('audio/')) return toast('เลือกไฟล์เสียงเท่านั้น');
  cur = readForm();
  if (files[k]) URL.revokeObjectURL(files[k].url);
  files[k] = { file, url: URL.createObjectURL(file) };
  drawEditor();
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'ed') return; e.preventDefault();
  const s = readForm();
  if (!s.title) return toast('ใส่ชื่อก่อน');
  const isNew = !stories.some(x => x.id === cur.id);
  if (isNew && stories.some(x => x.id === s.id)) return toast('รหัสนี้มีแล้ว เปลี่ยนรหัสใหม่');
  if (isShow(s) && !(s.episodes || []).some(ep => ep.title)) return toast('เพิ่มอย่างน้อย 1 ตอน');
  try { await persist(s); cur = s; confirmDel = false; shell(); toast('บันทึกแล้ว'); }
  catch (x) { toast('บันทึกไม่สำเร็จ: ' + (x.code || 'ลองอีกครั้ง')); }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act],[data-pick],[data-upload],[data-new],[data-filter],[data-delep]'); if (!t) return;
  const a = t.dataset.act;
  if (t.dataset.pick) { cur = stories.find(s => s.id === t.dataset.pick); clearFiles(); confirmDel = false; drawList(); drawEditor(); }
  else if (t.dataset.filter) { filter = t.dataset.filter; shell(); }
  else if (t.dataset.upload) uploadFile(t.dataset.upload);
  else if (t.dataset.new) {
    const type = t.dataset.new, show = (TYPES.find(x => x.id === type) || {}).kind !== 'series';
    cur = { id: slug(), type, title: '', genre: '', line: '', poster: '', published: false, official: true,
      ...(show ? { host: '', status: 'ongoing', episodes: [{ title: 'EP1', minutes: '', media: '' }] } : { minutes: '', status: 'done', video: '' }) };
    clearFiles(); drawList(); drawEditor(); $('#title').focus();
  }
  else if (a === 'addep') { cur = readForm(); cur.episodes = [...(cur.episodes || []), { title: 'EP' + ((cur.episodes || []).length + 1), minutes: '', media: '' }]; drawEditor(); $$('.ep-title').pop()?.focus(); }
  else if (t.dataset.delep !== undefined) {
    const i = +t.dataset.delep; cur = readForm();
    cur.episodes = cur.episodes.filter((_, j) => j !== i);
    files = shiftEpKeys(files, i); cur.pending = shiftEpKeys(cur.pending, i);
    drawEditor();
  }
  else if (a === 'delete') {
    if (!confirmDel) { confirmDel = true; drawEditor(); return; }
    try { if (fb.on) await fb.api.deleteDoc(fb.api.doc(fb.api.db, 'stories', cur.id)); stories = stories.filter(s => s.id !== cur.id); if (!fb.on) writeLocal(); cur = null; confirmDel = false; shell(); toast('ลบแล้ว'); }
    catch (x) { toast('ลบไม่สำเร็จ'); }
  }
  else if (a === 'export') {
    const out = stories.map(({ updatedAt, pending, ...s }) => s);
    const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'stories.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  else if (a === 'signin') { if (!(await signIn())) toast('เข้าสู่ระบบไม่สำเร็จ'); }
  else if (a === 'signout') { await signOut(); }
});

/* ---------- เริ่ม ---------- */
async function start(u) {
  if (fb.on && !u) return gate('เข้าสู่ระบบด้วยบัญชี Google ของทีมงาน', `<button class="btn main" data-act="signin">เข้าสู่ระบบด้วย Google</button>`);
  if (!(await checkAdmin(u))) return gate(`บัญชี ${esc(u?.email || '')} ไม่มีสิทธิ์เข้าหลังบ้าน`, `<button class="btn ghost" data-act="signout">ใช้บัญชีอื่น</button>`);
  try { stories = (!fb.on && readLocal()) || await loadStories({ includeDrafts: true }); }
  catch (e) { stories = []; toast('โหลดรายการไม่สำเร็จ'); }
  shell();
}
initFirebase(CFG.firebase, u => { if (fb.ready) start(u); });
