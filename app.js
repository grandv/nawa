// NAWA web app
import { fb, initFirebase, signIn as fbSignIn, signOut as fbSignOut, loadStories } from './fb.js';
const CFG = Object.assign({ trailerSeconds: 180, adUnlocksPerDay: 1, unlockHours: 24, firebase: null,
  types: [{ id: 'series', label: 'ซีรีส์', kind: 'series', free: false }] }, window.NAWA_CONFIG || {});
const TYPES = CFG.types;
const typeOf = s => TYPES.find(t => t.id === (s.type || 'series')) || TYPES[0];
const isShow = s => typeOf(s).kind !== 'series';
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const fmt = x => Math.floor(x / 60) + ':' + String(Math.floor(x % 60)).padStart(2, '0');
const safeUrl = u => /^https:\/\//.test(u || '') || /^[\w./-]+$/.test(u || '') ? u : '';

let STORIES = [], genre = 'ทั้งหมด', ctype = 'all', fake = null, installEvt = null;

/* ---------- สถานะผู้ใช้: ในเครื่อง หรือ Firebase ---------- */
const blank = () => ({ day: '', free: 1, ads: 0, unlocked: {}, liked: {} });
let S = blank();
const readLocal = () => { try { return JSON.parse(localStorage.getItem('nawa') || '{}'); } catch (e) { return {}; } };
async function save() {
  try { localStorage.setItem('nawa', JSON.stringify(S)); } catch (e) {}
  if (fb.on && fb.user) {
    try { await fb.api.setDoc(fb.api.doc(fb.api.db, 'users', fb.user.uid), { ...S, updatedAt: Date.now() }, { merge: true }); }
    catch (e) { toast('บันทึกขึ้นบัญชีไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  }
}
function roll() { if (S.day !== today()) { S.day = today(); S.free = 1; S.ads = 0; save(); } }
const isOpen = id => { const t = S.unlocked[id]; return t && Date.now() - t < CFG.unlockHours * 3600000; };

async function onUser(u) {
  if (u && fb.on) {
    try {
      const snap = await fb.api.getDoc(fb.api.doc(fb.api.db, 'users', u.uid));
      S = Object.assign(blank(), snap.exists() ? snap.data() : readLocal());
      roll(); save();
    } catch (e) { toast('โหลดข้อมูลบัญชีไม่สำเร็จ'); }
  }
  if (STORIES.length) render();
}
async function signIn() { if (!(await fbSignIn())) toast('เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง'); }
async function signOut() { await fbSignOut(); S = Object.assign(blank(), readLocal()); render(); toast('ออกจากระบบแล้ว'); }
const needLogin = () => fb.on && !fb.user;

/* ---------- ภาพปก ---------- */
const art = (s, big) => s.poster && safeUrl(s.poster)
  ? `<div class="art"><img src="${esc(s.poster)}" alt="" style="width:100%;height:100%;object-fit:cover"></div>`
  : `<div class="art" aria-hidden="true" style="background:radial-gradient(120% 80% at 20% 10%,hsl(${+s.hue?.[0] || 330} 70% 42%),transparent 60%),radial-gradient(100% 90% at 90% 100%,hsl(${+s.hue?.[1] || 20} 75% 30%),transparent 65%),#120F18">
<svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMax slice" style="position:absolute;inset:0;width:100%;height:100%">
<circle cx="150" cy="${big ? 70 : 80}" r="34" fill="hsl(${+s.hue?.[0] || 330} 80% 70%)" opacity=".35"/>
<path d="M0 230 C50 200 90 250 140 215 S200 220 200 220 V300 H0Z" fill="#0E0D12" opacity=".75"/>
<path d="M0 260 C60 240 120 280 200 250 V300 H0Z" fill="#0E0D12"/></svg>
${big ? '' : `<div style="position:absolute;left:10px;right:10px;bottom:10px;font:700 15px/1.2 Prompt,sans-serif;color:#F3EFE8">${esc(s.title)}</div>`}</div>`;
const eps = s => Array.isArray(s.episodes) ? s.episodes : [];
const tagsOf = s => isShow(s)
  ? `<span class="tag">${esc(typeOf(s).label)}</span><span class="tag">${esc(s.genre)} · ${eps(s).length} ตอน</span>${typeOf(s).free ? '<span class="tag done">ฟรี</span>' : ''}`
  : `<span class="tag ${s.status === 'done' ? 'done' : 'ongo'}">${s.status === 'done' ? 'จบในเรื่อง' : 'กำลังอัปเดต'}</span><span class="tag">${esc(s.genre)} · ${+s.minutes || 0} นาที</span>`;
const heart = on => `<svg class="ic" viewBox="0 0 24 24" style="fill:${on ? 'var(--coral)' : 'none'}" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>`;
const route = s => (isShow(s) ? 'show-' : 'story-') + s.id;
const kindIcon = k => k === 'audio' ? '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zM17 14h3v6h-3z"/>' : '<path d="M4 6h16v12H4zM10 9l5 3-5 3z"/>';
const card = s => `<button class="card ${isShow(s) ? 'sq' : ''}" data-go="${esc(route(s))}">${art(s)}<b>${esc(s.title)}</b><small>${isShow(s)
  ? `<svg class="ic" viewBox="0 0 24 24" style="width:13px;height:13px;vertical-align:-2px" aria-hidden="true">${kindIcon(typeOf(s).kind)}</svg> ${esc(s.host || typeOf(s).label)} · ${eps(s).length} ตอน`
  : `${esc(s.genre)} · ${+s.minutes || 0} นาที${isOpen(s.id) ? ' · ปลดแล้ว' : ''}`}</small></button>`;
const head = (right = '') => `<header><button class="logo" data-go="home">NAWA</button>${right}</header>`;

/* ---------- หน้าจอ ---------- */
function ticket() {
  const n = S.free;
  return `<section class="ticket"><div class="ring ${n ? '' : 'off'}">${n}</div><div><b>${n ? 'สิทธิ์ดูฟรีวันนี้ เหลือ 1 เรื่อง' : 'ใช้สิทธิ์ฟรีวันนี้แล้ว'}</b><span>${n ? 'ดูตัวอย่างได้ทุกเรื่อง ไม่เสียสิทธิ์' : 'ได้สิทธิ์ใหม่หลังเที่ยงคืน · ดูโฆษณาปลดเพิ่มได้'}</span></div></section>`;
}
const visible = s => isShow(s) ? eps(s).length > 0 : s.status === 'done';
const ofType = id => STORIES.filter(s => (s.type || 'series') === id && visible(s));
const shelfTitle = t => t.kind === 'series' ? 'ซีรีส์ลงจบแล้ว ดูรวดเดียว' : t.label;
function seg() {
  const used = TYPES.filter(t => ofType(t.id).length);
  if (used.length < 2) return '';
  return `<div class="seg" role="tablist" aria-label="ประเภท">${[{ id: 'all', label: 'ทั้งหมด' }, ...used].map(t => `<button role="tab" data-type="${esc(t.id)}" aria-selected="${t.id === ctype}">${esc(t.label)}</button>`).join('')}</div>`;
}
function hero(f) {
  const show = isShow(f);
  return `<section class="hero">${art(f, true)}<div class="over"><div class="tags">${tagsOf(f)}${f.official ? '<span class="tag">NAWA Official</span>' : ''}</div>
<h1>${esc(f.title)}</h1><p>${esc(f.line)}</p>
<div class="btns"><button class="btn main" data-go="${esc(route(f))}"><svg class="ic" viewBox="0 0 24 24" style="fill:currentColor;stroke:none" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>${show ? (typeOf(f).kind === 'audio' ? 'ฟังเลย' : 'ดูเลย') : 'ดูตัวอย่างฟรี'}</button>
<button class="btn ghost" data-like="${esc(f.id)}" aria-pressed="${!!S.liked[f.id]}" aria-label="ถูกใจ">${heart(S.liked[f.id])}</button></div></div></section>`;
}
function home() {
  if (!STORIES.some(visible)) return head() + `<div class="empty" style="margin-top:20px">ยังไม่มีเนื้อหาในระบบ</div>`;
  const top = head(`<button class="pill" data-sheet="coins" style="color:var(--gold)"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5h4.5a2 2 0 0 1 0 4H9"/></svg>เหรียญ เร็วๆ นี้</button>`) + seg();
  if (ctype === 'all') {
    const f = STORIES.find(s => s.featured && visible(s)) || STORIES.find(visible);
    const shelves = TYPES.map(t => ({ t, list: ofType(t.id) })).filter(x => x.list.length).map(({ t, list }) =>
      `<section class="shelf"><div class="shelf-h"><h2>${esc(shelfTitle(t))}</h2><button class="more" data-type="${esc(t.id)}">ดูทั้งหมด ${list.length}</button></div><div class="grid ${t.kind !== 'series' ? 'sqg' : ''}">${list.slice(0, 6).map(card).join('')}</div></section>`).join('');
    return top + ticket() + hero(f) + shelves +
      `<div class="note"><svg class="ic" viewBox="0 0 24 24" style="stroke:var(--coral);flex:none" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>ซีรีส์ทุกเรื่องบน NAWA มีตอนจบ ดูได้วันละ 1 เรื่องฟรี ดูตัวอย่าง 3 นาทีแรกได้ทุกเรื่อง${TYPES.some(t => t.free) ? ' · ' + TYPES.filter(t => t.free).map(t => t.label).join(' และ ') + 'ฟังและดูฟรี' : ''}</div>`;
  }
  const t = TYPES.find(x => x.id === ctype) || TYPES[0], all = ofType(t.id);
  const genres = ['ทั้งหมด', ...new Set(all.map(s => s.genre).filter(Boolean))];
  const list = all.filter(s => genre === 'ทั้งหมด' || s.genre === genre);
  return top + (t.free ? '' : ticket()) +
    `<div class="chips" role="group" aria-label="หมวดย่อย">${genres.map(g => `<button class="chip" data-genre="${esc(g)}" aria-pressed="${g === genre}">${esc(g)}</button>`).join('')}</div>
<section class="shelf"><div class="shelf-h"><h2>${esc(shelfTitle(t))}</h2><span>${list.length} รายการ</span></div>
${list.length ? `<div class="grid ${t.kind !== 'series' ? 'sqg' : ''}">${list.map(card).join('')}</div>` : `<div class="empty">ยังไม่มีในหมวดนี้</div>`}</section>`;
}

/* ---------- พอดแคสต์ ---------- */
function show(id) {
  const s = STORIES.find(x => x.id === id); if (!s) return home();
  const t = typeOf(s), list = eps(s), video = t.kind === 'video';
  const vi = NOW.id === id && NOW.video ? NOW.i : 0;
  return head(`<span class="pill">${esc(t.label)}${t.free ? ' · ฟรี' : ''}</span>`) +
    (video ? `<div class="player wide">${art(s, true)}<video id="vp" playsinline preload="metadata" hidden></video><button class="play" id="vplay" data-ep="${esc(id)}|${vi}" aria-label="เล่นตอนนี้"><svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg></button><div class="badge" id="vtitle">${esc(list[vi]?.title || '')}</div></div>` : '') +
    `<section class="showhead">${video ? '' : `<div class="cover">${art(s, true)}</div>`}<div class="info" style="margin-top:${video ? 18 : 0}px"><div class="tags">${tagsOf(s)}</div><h1>${esc(s.title)}</h1>
<p style="color:var(--soft)">โดย ${esc(s.host || 'NAWA')}</p><p>${esc(s.line)}</p>
<div class="row"><button class="btn main" data-ep="${esc(id)}|0" style="flex:1"><svg class="ic" viewBox="0 0 24 24" style="fill:currentColor;stroke:none" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>${video ? 'ดูตอนแรก' : 'ฟังตอนแรก'}</button>
<button class="btn ghost" data-like="${esc(id)}" aria-pressed="${!!S.liked[id]}" aria-label="ติดตาม">${heart(S.liked[id])}</button>
<button class="btn ghost" data-share="${esc(id)}" aria-label="แชร์"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7h16v-7M12 3v12M7 8l5-5 5 5"/></svg></button></div></div></section>
<section class="shelf"><div class="shelf-h"><h2>ทุกตอน</h2><span>${list.length} ตอน</span></div>
<ol class="eps">${list.map((e, i) => { const on = NOW.id === id && NOW.i === i; return `<li><button class="ep ${on ? 'on' : ''}" data-ep="${esc(id)}|${i}"><span class="n">${on && NOW.playing ? '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>' : i + 1}</span><span class="t"><b>${esc(e.title)}</b><small>${+e.minutes || 0} นาที${e.media ? '' : ' · เร็วๆ นี้'}</small></span></button></li>`; }).join('')}</ol></section>`;
}
// เครื่องเล่นเสียง: อยู่นอกหน้า จึงเล่นต่อได้แม้เปลี่ยนหน้า
const AUDIO = new Audio(); AUDIO.preload = 'metadata';
const NOW = { id: null, i: 0, playing: false, video: false, t: 0, total: 0, sim: null };
function epOf(id, i) { const s = STORIES.find(x => x.id === id); return s ? { s, e: eps(s)[i] } : null; }
function playEp(id, i) {
  const r = epOf(id, i); if (!r?.e) return;
  const video = typeOf(r.s).kind === 'video';
  stopAll();
  Object.assign(NOW, { id, i, video, playing: true, t: 0, total: (+r.e.minutes || 1) * 60 });
  const src = safeUrl(r.e.media);
  if (video) {
    if ((location.hash || '').slice(1) !== 'show-' + id) { go('show-' + id); }
    requestAnimationFrame(() => {
      const v = $('#vp'); if (!v) return;
      $('#vtitle').textContent = r.e.title; $('#vplay').hidden = true;
      if (src) { v.hidden = false; attachSource(v, src).then(() => v.play()).catch(() => toast('เล่นวิดีโอไม่ได้')); v.controls = true; }
      else { toast('ตอนนี้กำลังมา · จำลองการเล่น'); simulate(); }
    });
  } else {
    if (src) { AUDIO.src = src; AUDIO.play().catch(() => { NOW.playing = false; toast('เล่นเสียงไม่ได้'); mini(); }); }
    else { toast('ตอนนี้กำลังมา · จำลองการเล่น'); simulate(); }
  }
  mini(); refreshEps();
}
function simulate() { clearInterval(NOW.sim); NOW.sim = setInterval(() => { if (!NOW.playing) return; NOW.t = Math.min(NOW.total, NOW.t + 20); if (NOW.t >= NOW.total) { NOW.playing = false; clearInterval(NOW.sim); } mini(); }, 500); }
function stopAll() { AUDIO.pause(); clearInterval(NOW.sim); const v = $('#vp'); if (v) v.pause(); }
function togglePlay() {
  if (!NOW.id) return;
  NOW.playing = !NOW.playing;
  if (AUDIO.src) NOW.playing ? AUDIO.play().catch(() => {}) : AUDIO.pause();
  mini(); refreshEps();
}
function mini() {
  const el = $('#mini'), r = NOW.id && !NOW.video ? epOf(NOW.id, NOW.i) : null;
  document.body.classList.toggle('has-mini', !!r);
  if (!r) { el.hidden = true; return; }
  el.hidden = false;
  const cur = AUDIO.src ? AUDIO.currentTime : NOW.t, total = AUDIO.src && AUDIO.duration ? AUDIO.duration : NOW.total;
  el.innerHTML = `<button class="mcover" data-go="show-${esc(NOW.id)}" aria-label="เปิดหน้ารายการ">${art(r.s, true)}</button>
<button class="mtext" data-go="show-${esc(NOW.id)}"><b>${esc(r.e.title)}</b><small>${esc(r.s.title)} · ${fmt(cur)} / ${fmt(total)}</small></button>
<button class="mbtn" data-act="toggle" aria-label="${NOW.playing ? 'หยุดชั่วคราว' : 'เล่น'}"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${NOW.playing ? '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>' : '<path d="M7 4v16l13-8z"/>'}</svg></button>
<button class="mbtn" data-act="mclose" aria-label="ปิดเครื่องเล่น"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
<i class="mbar" style="width:${total ? Math.min(100, cur / total * 100) : 0}%"></i>`;
}
function refreshEps() { if ((location.hash || '').startsWith('#show-')) { const y = scrollY; render(); scrollTo(0, y); } }
AUDIO.addEventListener('timeupdate', mini);
AUDIO.addEventListener('ended', () => { const r = epOf(NOW.id, NOW.i + 1); if (r?.e) playEp(NOW.id, NOW.i + 1); else { NOW.playing = false; mini(); } });
function story(id) {
  const s = STORIES.find(x => x.id === id); if (!s) return home();
  const open = isOpen(id), v = safeUrl(s.video);
  return head(`<span class="pill">${open ? 'ปลดล็อกแล้ว' : S.free ? 'เหลือสิทธิ์ฟรี 1' : 'สิทธิ์ฟรีหมด'}</span>`) +
    `<div class="player">${v ? `<video id="vid" playsinline preload="metadata"></video>` : art(s, true)}
<div class="badge">${open ? 'ดูเต็มเรื่อง' : 'ตัวอย่างฟรี · ไม่เสียสิทธิ์'}</div>
<button class="play" id="play" aria-label="เล่น"><svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg></button>
<div class="prog"><div><span id="cur">0:00</span><span>${open ? (+s.minutes || 0) + ':00' : 'ตัวอย่าง ' + fmt(CFG.trailerSeconds)}</span></div><div class="bar"><i id="fill"></i></div></div></div>
<section class="info"><div class="tags">${tagsOf(s)}</div><h1>${esc(s.title)}</h1><p>${esc(s.line)}</p>
<div class="row"><button class="btn ghost" data-like="${esc(s.id)}" aria-pressed="${!!S.liked[s.id]}" style="flex:1">${heart(S.liked[s.id])}${S.liked[s.id] ? 'ถูกใจแล้ว' : 'ถูกใจ'}</button>
<button class="btn ghost" data-share="${esc(s.id)}" style="flex:1"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7h16v-7M12 3v12M7 8l5-5 5 5"/></svg>ชวนเพื่อนดู</button></div>
${open ? '' : S.free ? `<button class="btn main" data-use="${esc(s.id)}" style="width:100%;flex:none">ดูเต็มเรื่อง · ใช้สิทธิ์ฟรีวันนี้</button>` : `<button class="btn light" data-sheet="unlock-${esc(s.id)}">สิทธิ์วันนี้หมดแล้ว · ปลดล็อกเรื่องนี้</button>`}
<p class="small">สิทธิ์ถูกนับเมื่อกดดูเต็มเรื่อง · ปลดแล้วดูซ้ำได้ ${CFG.unlockHours} ชั่วโมง</p></section>
<section class="shelf"><div class="shelf-h"><h2>เรื่องที่คล้ายกัน</h2></div><div class="grid">${STORIES.filter(x => x.id !== id && !isShow(x) && visible(x)).slice(0, 3).map(card).join('')}</div></section>`;
}
function library() {
  const mine = STORIES.filter(s => !isShow(s) && isOpen(s.id)), liked = STORIES.filter(s => S.liked[s.id]);
  return head() + `<section class="shelf"><div class="shelf-h"><h2>ปลดล็อกแล้ว</h2><span>ดูซ้ำได้ ${CFG.unlockHours} ชม.</span></div>${mine.length ? `<div class="grid">${mine.map(card).join('')}</div>` : `<div class="empty">ยังไม่ได้ปลดเรื่องไหน<br><button class="btn main" data-go="home" style="margin-top:14px">เลือกเรื่องดู</button></div>`}</section>
<section class="shelf"><div class="shelf-h"><h2>ถูกใจและติดตาม</h2></div>${liked.length ? `<div class="grid">${liked.map(card).join('')}</div>` : `<div class="empty">กดหัวใจที่ซีรีส์หรือพอดแคสต์ไหนก็ได้ จะมาอยู่ตรงนี้</div>`}</section>`;
}
function me() {
  const ios = /iphone|ipad/i.test(navigator.userAgent) && !navigator.standalone;
  const acct = !fb.on ? `<div class="panel"><b>เข้าสู่ระบบ</b><span style="color:var(--soft);font-size:14px">ระบบบัญชียังไม่เปิดใช้ ตอนนี้สิทธิ์ดูฟรีและเรื่องที่ปลดถูกเก็บในเครื่องนี้</span><button class="btn ghost" disabled style="opacity:.55">เข้าสู่ระบบด้วย Google (เร็วๆ นี้)</button></div>`
    : fb.user ? `<div class="panel"><b>${esc(fb.user.displayName || 'บัญชีของฉัน')}</b><span style="color:var(--soft);font-size:14px">${esc(fb.user.email || '')}</span><button class="btn ghost" data-act="signout">ออกจากระบบ</button></div>`
    : `<div class="panel"><b>เข้าสู่ระบบ</b><span style="color:var(--soft);font-size:14px">เก็บเรื่องที่ปลดและถูกใจไว้ใช้ได้ทุกเครื่อง</span><button class="btn main" data-act="signin">เข้าสู่ระบบด้วย Google</button></div>`;
  return head() + `<section class="info"><h1>บัญชี</h1>${acct}
<div class="panel"><b>ติดตั้ง NAWA บนมือถือ</b>${installEvt ? `<button class="btn main" data-act="install">ติดตั้งแอป</button>` : `<span style="color:var(--soft);font-size:14px">${ios ? 'iPhone: กดปุ่มแชร์ใน Safari แล้วเลือก "เพิ่มไปยังหน้าจอโฮม"' : 'เปิดเมนูของเบราว์เซอร์ แล้วเลือก "ติดตั้งแอป" หรือ "เพิ่มลงหน้าจอหลัก"'}</span>`}</div>
<div class="panel"><b>เกี่ยวกับ NAWA</b><span style="color:var(--soft);font-size:14px">บ้านของละคร AI ภาษาไทย ทุกเรื่องลงจบในเรื่อง ดูฟรีวันละ 1 เรื่อง เร็วๆ นี้เปิดให้ครีเอเตอร์ลงเรื่องของตัวเองและรับส่วนแบ่งรายได้</span></div>
<p class="small"><a href="admin.html">สำหรับทีมงาน NAWA</a></p></section>`;
}

/* ---------- แผ่นล่าง ---------- */
const sheet = (label, inner, closable = true) => `<div class="scrim" ${closable ? 'data-close' : ''}><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grab"></div>${inner}</div></div>`;
const opt = (attr, color, icon, title, sub, price, dis) => `<button class="opt" ${attr} ${dis ? 'disabled' : ''}><div class="sq" style="color:${color}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg></div><div><b>${title}</b><span>${sub}</span></div><em style="color:${color}">${price}</em></button>`;
function unlockSheet(id) {
  const s = STORIES.find(x => x.id === id); if (!s) return '';
  const canAd = S.ads < CFG.adUnlocksPerDay;
  return sheet('ปลดล็อกเรื่อง', `<h2 style="font-size:22px">สิทธิ์ดูฟรีวันนี้ใช้แล้ว</h2><p style="margin:0;color:var(--soft);font-size:14px">พรุ่งนี้ได้ใหม่ 1 เรื่อง หรือปลดล็อก "${esc(s.title)}" ตอนนี้</p>
${opt(`data-ad="${esc(id)}"`, 'var(--mint)', 'M4 6h16v12H4zM10 9l5 3-5 3z', 'ดูโฆษณาสั้น', canAd ? 'ปลดได้อีก 1 เรื่องต่อวัน' : 'ใช้ครบแล้ววันนี้', 'ฟรี', !canAd)}
${opt(`data-share="${esc(id)}"`, 'var(--ink)', 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c.8-3 3.2-5 6-5s5.2 2 6 5M17 8v6M14 11h6', 'ชวนเพื่อนมาดู', 'เพื่อนเปิดลิงก์ ได้ +1 เรื่องทั้งคู่ (เร็วๆ นี้)', 'ฟรี')}
${opt('', 'var(--gold)', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9 9.5h4.5a2 2 0 0 1 0 4H9', 'ใช้เหรียญ', 'ปลดเรื่องนี้ ดูซ้ำได้ตลอด', 'เร็วๆ นี้', true)}
${opt('', 'var(--coral)', 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z', 'สมาชิก NAWA+', 'ดูไม่จำกัด ไม่มีโฆษณา', 'เร็วๆ นี้', true)}
<button class="btn ghost" data-close>ไว้พรุ่งนี้</button>`);
}

/* ---------- เครื่องเล่น ---------- */
async function attachSource(v, src) {
  if (/\.m3u8(\?|$)/.test(src) && !v.canPlayType('application/vnd.apple.mpegurl')) {
    if (!window.Hls) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
    const h = new window.Hls(); h.loadSource(src); h.attachMedia(v);
  } else v.src = src;
}
function wirePlayer(id) {
  const s = STORIES.find(x => x.id === id); if (!s) return;
  const btn = $('#play'), v = $('#vid'), fill = $('#fill'), cur = $('#cur');
  const total = () => isOpen(id) ? (+s.minutes || 1) * 60 : CFG.trailerSeconds;
  if (!btn) return;
  if (v) {
    attachSource(v, s.video).catch(() => toast('โหลดวิดีโอไม่สำเร็จ'));
    v.addEventListener('timeupdate', () => {
      cur.textContent = fmt(v.currentTime); fill.style.width = Math.min(100, v.currentTime / total() * 100) + '%';
      if (!isOpen(id) && v.currentTime >= CFG.trailerSeconds) { v.pause(); v.currentTime = CFG.trailerSeconds; btn.hidden = false; toast('ตัวอย่างจบแล้ว กดดูเต็มเรื่องเพื่อดูต่อ'); }
    });
    btn.onclick = () => { v.play().then(() => { btn.hidden = true; }).catch(() => toast('เล่นวิดีโอไม่ได้')); };
    v.onclick = () => { v.pause(); btn.hidden = false; };
  } else {
    btn.onclick = () => {
      toast('วิดีโอเรื่องนี้กำลังมา · นี่คือการจำลองการเล่น'); btn.hidden = true; let t = 0; clearInterval(fake);
      fake = setInterval(() => { t += 6; cur.textContent = fmt(t); fill.style.width = Math.min(100, t / total() * 100) + '%'; if (t >= total()) { clearInterval(fake); btn.hidden = false; } }, 100);
    };
  }
}

/* ---------- ทั่วไป ---------- */
function toast(t) { document.querySelectorAll('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
function render() {
  clearInterval(fake); roll();
  const r = (location.hash || '#home').slice(1), app = $('#app');
  let tab = 'home';
  if (r.startsWith('story-')) { app.innerHTML = story(r.slice(6)); wirePlayer(r.slice(6)); }
  else if (r.startsWith('show-')) { app.innerHTML = show(r.slice(5)); }
  else if (r === 'library') { app.innerHTML = library(); tab = 'library'; }
  else if (r === 'me') { app.innerHTML = me(); tab = 'me'; }
  else app.innerHTML = home();
  document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.go === tab ? 'page' : 'false'));
}
const go = r => { $('#layer').innerHTML = ''; if (location.hash === '#' + r) render(); else location.hash = r; scrollTo(0, 0); };
const unlock = id => { S.unlocked[id] = Date.now(); save(); render(); toast(`ปลดล็อกแล้ว ดูได้ ${CFG.unlockHours} ชั่วโมง`); };

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-go],[data-genre],[data-type],[data-ep],[data-like],[data-use],[data-sheet],[data-ad],[data-share],[data-close],[data-act],#adbtn,#cp');
  if (!t) return;
  if (t.matches('.scrim[data-close]') && e.target !== t) return;
  const d = t.dataset, layer = $('#layer');
  if (d.go) go(d.go);
  else if (d.genre) { genre = d.genre; render(); }
  else if (d.type) { ctype = d.type; genre = 'ทั้งหมด'; if ((location.hash || '#home') !== '#home') go('home'); else { render(); scrollTo(0, 0); } }
  else if (d.ep) {
    const [id, i] = d.ep.split('|');
    if (NOW.id === id && NOW.i === +i && !NOW.video) togglePlay(); else playEp(id, +i);
  }
  else if (d.like) { S.liked[d.like] = !S.liked[d.like]; save(); render(); }
  else if (d.use) {
    if (needLogin()) { toast('เข้าสู่ระบบก่อนใช้สิทธิ์ดูฟรี'); go('me'); return; }
    if (S.free > 0) { S.free = 0; unlock(d.use); }
  }
  else if (d.sheet) layer.innerHTML = d.sheet === 'coins'
    ? sheet('เหรียญ', `<h2 style="font-size:22px">เติมเหรียญ</h2><p style="margin:0;color:var(--soft);font-size:14px">ระบบเติมเหรียญกำลังมา ตอนนี้ดูฟรีวันละ 1 เรื่องและดูโฆษณาปลดเพิ่มได้</p><button class="btn ghost" data-close>ตกลง</button>`)
    : unlockSheet(d.sheet.slice(7));
  else if (d.ad) {
    const id = d.ad;
    layer.innerHTML = sheet('โฆษณา', `<div class="ad"><div><b id="adn">5</b>พื้นที่โฆษณา</div></div><button class="btn main" id="adbtn" disabled>รอสักครู่…</button>`, false);
    let n = 5; const tm = setInterval(() => { n--; const el = $('#adn'); if (el) el.textContent = n; if (n <= 0) { clearInterval(tm); const b = $('#adbtn'); if (b) { b.disabled = false; b.textContent = 'ปิดโฆษณาแล้วดูเรื่องนี้'; b.dataset.unlock = id; } } }, 1000);
  }
  else if (t.id === 'adbtn' && d.unlock) { if (S.ads < CFG.adUnlocksPerDay) { S.ads++; layer.innerHTML = ''; unlock(d.unlock); } }
  else if (d.share) {
    const s = STORIES.find(x => x.id === d.share), url = location.href.split('#')[0] + '#' + (s ? route(s) : 'home');
    if (navigator.share) { try { await navigator.share({ title: s?.title || 'NAWA', text: 'มาดูเรื่องนี้ใน NAWA', url }); return; } catch (x) { if (x.name === 'AbortError') return; } }
    layer.innerHTML = sheet('ชวนเพื่อน', `<h2 style="font-size:22px">ชวนเพื่อนมาดู</h2><p style="margin:0;color:var(--soft);font-size:14px">ส่งลิงก์นี้ให้เพื่อน</p><div style="padding:12px;border-radius:12px;background:var(--panel);overflow-wrap:anywhere;font-size:14px">${esc(url)}</div><button class="btn main" id="cp" data-url="${esc(url)}">คัดลอกลิงก์</button><button class="btn ghost" data-close>ปิด</button>`);
  }
  else if (t.id === 'cp') navigator.clipboard.writeText(d.url).then(() => toast('คัดลอกแล้ว')).catch(() => toast('กดค้างที่ลิงก์เพื่อคัดลอก'));
  else if (d.act === 'signin') signIn();
  else if (d.act === 'signout') signOut();
  else if (d.act === 'install' && installEvt) { installEvt.prompt(); installEvt = null; }
  else if (d.act === 'toggle') togglePlay();
  else if (d.act === 'mclose') { stopAll(); AUDIO.removeAttribute('src'); AUDIO.load(); Object.assign(NOW, { id: null, playing: false }); mini(); refreshEps(); }
  else if (d.close !== undefined) layer.innerHTML = '';
});
addEventListener('hashchange', render);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

(async () => {
  S = Object.assign(blank(), readLocal());
  await initFirebase(CFG.firebase, onUser);
  try { STORIES = (await loadStories()).filter(s => s && s.id && s.title); }
  catch (e) { STORIES = []; toast('โหลดรายการเรื่องไม่สำเร็จ'); }
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
