// Raport Online Les Bahasa Inggris — server tanpa dependensi (Node.js >= 18)
// Peran: admin (kelola semua + akun guru), guru (kelola siswa & nilai), siswa (lihat raport)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const { createStorage } = require('./storage');
const storage = createStorage(DATA_DIR);
const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;

const DEFAULT_SKILLS = ['Listening', 'Speaking', 'Reading', 'Writing', 'Grammar', 'Vocabulary'];
const MAX_SKILLS = 20;
const DEFAULT_FIELDS = ['Level', 'Kelas'];
const MAX_FIELDS = 15;

// ---------- Password hashing ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(pw, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(String(pw), salt, 32);
  const real = Buffer.from(hash, 'hex');
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}
function safeEqual(a, b) {
  const ba = Buffer.from(String(a)), bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}
function uid() { return crypto.randomBytes(6).toString('hex'); }

// ---------- Database (file JSON) ----------
function seed() {
  const mk = (s) => DEFAULT_SKILLS.map((name, i) => ({ name, score: s[i] }));
  return {
    settings: { schoolName: 'Sunny English Course', address: 'Jl. Pendidikan No. 1', headmaster: 'Ms. Sarah Wijaya', skills: [...DEFAULT_SKILLS], studentFields: [...DEFAULT_FIELDS] },
    teachers: [
      { id: 'a1b2c3d4e5f6', username: 'guru', name: 'Mr. David', bio: 'Hi! I have been teaching English for 5 years. I love making lessons fun with games, songs, and stories.', photo: '', passwordHash: hashPassword('guru123'), createdAt: Date.now() },
    ],
    students: [
      {
        id: uid(), nis: 'EN001', passwordHash: hashPassword('1234'), passwordView: '1234', name: 'Aurelia Putri', level: 'Intermediate',
        className: 'Class B', fields: [{ name: 'Level', value: 'Intermediate' }, { name: 'Kelas', value: 'Class B' }], teacher: 'Mr. David', teacherId: 'a1b2c3d4e5f6', createdAt: Date.now(),
        reports: [
          { id: uid(), period: 'Term 1 - 2026', skills: mk([88, 85, 92, 84, 90, 91]), attendance: 95,
            notes: 'Aurelia is a confident speaker and an active learner. Keep practicing essay writing!', date: '2026-06-20' },
          { id: uid(), period: 'Term 2 - 2026', skills: mk([91, 89, 94, 88, 92, 93]), attendance: 98,
            notes: 'Excellent progress this term. Her vocabulary has grown significantly.', date: '2026-12-05' },
        ],
      },
      {
        id: uid(), nis: 'EN002', passwordHash: hashPassword('5678'), passwordView: '5678', name: 'Bima Pratama', level: 'Beginner',
        className: 'Class A', fields: [{ name: 'Level', value: 'Beginner' }, { name: 'Kelas', value: 'Class A' }], teacher: 'Ms. Linda', createdAt: Date.now(),
        reports: [
          { id: uid(), period: 'Term 2 - 2026', skills: mk([75, 70, 78, 68, 72, 80]), attendance: 88,
            notes: 'Bima shows great enthusiasm. Needs more practice in grammar and writing.', date: '2026-12-05' },
        ],
      },
    ],
  };
}

let db;
async function loadDb() {
  const loaded = await storage.load();
  if (!loaded) { db = seed(); await saveDb(); console.log('Database baru dibuat dengan data demo.'); return; }
  db = loaded;
  // Migrasi dari versi lama (PIN teks biasa -> password ter-hash, tambah akun guru)
  let changed = false;
  for (const s of db.students) {
    if (s.pin !== undefined) { s.passwordHash = hashPassword(s.pin); s.passwordView = String(s.pin); delete s.pin; changed = true; }
  }
  if (!Array.isArray(db.teachers)) { db.teachers = seed().teachers; changed = true; }
  // Migrasi nilai: { scores: { listening: 80, ... } } -> { skills: [{ name: 'Listening', score: 80 }, ...] }
  for (const s of db.students) {
    for (const r of s.reports) {
      if (r.scores && !r.skills) {
        r.skills = Object.entries(r.scores).map(([k, v]) => ({ name: k.charAt(0).toUpperCase() + k.slice(1), score: v }));
        delete r.scores; changed = true;
      }
    }
  }
  if (!Array.isArray(db.settings.skills)) { db.settings.skills = [...DEFAULT_SKILLS]; changed = true; }
  // Profil guru + hubungkan siswa ke akun guru (sebelumnya hanya teks nama)
  for (const t of db.teachers) {
    if (t.bio === undefined) { t.bio = ''; changed = true; }
    if (t.photo === undefined) { t.photo = ''; changed = true; }
  }
  for (const s of db.students) {
    if (s.teacherId === undefined) {
      const t = db.teachers.find((x) => x.name.toLowerCase() === String(s.teacher || '').toLowerCase());
      s.teacherId = t ? t.id : '';
      changed = true;
    }
  }
  // Kategori data siswa: level & className lama -> daftar fields [{ name, value }]
  if (!Array.isArray(db.settings.studentFields)) { db.settings.studentFields = [...DEFAULT_FIELDS]; changed = true; }
  for (const s of db.students) {
    if (!Array.isArray(s.fields)) {
      s.fields = [{ name: 'Level', value: s.level || '' }, { name: 'Kelas', value: s.className || '' }];
      changed = true;
    }
  }
  if (changed) await saveDb();
}
// Simpan berurutan (tidak tumpang tindih). Setiap penulisan memakai isi database terbaru.
let saveChain = Promise.resolve();
function saveDb() {
  const run = saveChain.then(() => storage.save(db));
  saveChain = run.catch(() => {});
  return run.catch((e) => {
    console.error('Gagal menyimpan database:', e.message);
    throw new Error('Gagal menyimpan data ke database. Coba lagi sebentar.');
  });
}

// ---------- Helpers ----------
const sessions = new Map(); // token -> { role, userId, name, exp }
const SESSION_MS = 8 * 60 * 60 * 1000;

// ---------- Pembatas login gagal ----------
// TRUST_PROXY menentukan cara membaca IP asli pengunjung bila server di belakang proxy:
//   (kosong)      : langsung dari koneksi (jalan di PC / VPS tanpa proxy)
//   cloudflare    : header CF-Connecting-IP / True-Client-IP (Cloudflare, Render)
//   render        : sama dengan cloudflare (Render berada di belakang Cloudflare)
//   angka N       : entri ke-N dari kanan di X-Forwarded-For (mis. 1 untuk Railway / Caddy / Nginx)
const TRUST_PROXY = String(process.env.TRUST_PROXY || '').trim().toLowerCase();
let proxyWarned = false;
function clientIp(req) {
  const sock = req.socket.remoteAddress || '';
  if (TRUST_PROXY === 'cloudflare' || TRUST_PROXY === 'render') {
    return String(req.headers['cf-connecting-ip'] || req.headers['true-client-ip'] || '').trim() || null;
  }
  const n = parseInt(TRUST_PROXY, 10);
  if (n > 0) {
    const list = String(req.headers['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean);
    return list.length >= n ? list[list.length - n] : null;
  }
  if (req.headers['x-forwarded-for'] && !proxyWarned) {
    proxyWarned = true;
    console.warn('PERINGATAN: server tampaknya berada di belakang proxy. Atur env TRUST_PROXY agar IP pengunjung terbaca benar.');
    return null; // IP koneksi = IP proxy, tidak bisa dipakai untuk membedakan pengunjung
  }
  return req.headers['x-forwarded-for'] ? null : sock;
}

// Dua lapis: per akun (selalu aktif) dan per IP (hanya bila IP asli diketahui)
const LOCK_MS = 10 * 60 * 1000;
const LIMIT_ACCOUNT = 10; // gagal per akun (per IP bila diketahui)
const LIMIT_IP = 30;      // gagal total dari satu IP, untuk semua akun
const failed = new Map();
function lockKeys(ip, who) {
  const acct = `a:${ip || '-'}:${String(who || '').toLowerCase()}`;
  return ip ? [[acct, LIMIT_ACCOUNT], [`i:${ip}`, LIMIT_IP]] : [[acct, LIMIT_ACCOUNT]];
}
function lockedFor(ip, who) {
  let wait = 0;
  for (const [k, limit] of lockKeys(ip, who)) {
    const f = failed.get(k);
    if (f && f.count >= limit && f.until > Date.now()) wait = Math.max(wait, f.until - Date.now());
  }
  return wait;
}
function markFail(ip, who) {
  for (const [k] of lockKeys(ip, who)) {
    const f = failed.get(k);
    if (!f || f.until < Date.now()) failed.set(k, { count: 1, until: Date.now() + LOCK_MS });
    else f.count++;
  }
}
function clearFail(ip, who) { failed.delete(lockKeys(ip, who)[0][0]); }
function tooManyResponse(res, wait) {
  const min = Math.max(1, Math.ceil(wait / 60000));
  return send(res, 429, { error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${min} menit.` });
}
// Bersihkan catatan yang sudah kedaluwarsa agar memori tidak terus bertambah
setInterval(() => { const now = Date.now(); for (const [k, f] of failed) if (f.until < now) failed.delete(k); }, LOCK_MS).unref();

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
function readBody(req, limit = 3e6) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > limit) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('invalid json')); } });
  });
}
function getSession(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const s = sessions.get(token);
  if (!s || s.exp < Date.now()) { sessions.delete(token); return null; }
  if (s.role === 'guru' && !db.teachers.some((t) => t.id === s.userId)) { sessions.delete(token); return null; }
  return s;
}
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0; };

// teacherId: id akun guru, '' = tanpa guru, '__keep' = pertahankan nama guru lama (data lama tanpa akun)
// Kategori: [{ name, value }], nama unik. Level & Kelas disalin ke s.level / s.className untuk filter & PDF.
function cleanFields(list) {
  const seen = new Set(), out = [];
  for (const f of Array.isArray(list) ? list : []) {
    const name = str(f?.name, 30);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase()); out.push({ name, value: str(f?.value, 100) });
  }
  return out.slice(0, MAX_FIELDS);
}
const fieldValue = (fields, name) => fields.find((f) => f.name.toLowerCase() === name.toLowerCase())?.value || '';
function cleanStudent(b, existing) {
  const fields = cleanFields(b.fields);
  const out = { nis: str(b.nis, 30).toUpperCase(), name: str(b.name, 100), fields, level: fieldValue(fields, 'Level'), className: fieldValue(fields, 'Kelas') };
  const tid = str(b.teacherId, 20);
  const t = db.teachers.find((x) => x.id === tid);
  if (t) Object.assign(out, { teacherId: t.id, teacher: t.name });
  else if (tid === '__keep' && existing) Object.assign(out, { teacherId: '', teacher: existing.teacher || '' });
  else Object.assign(out, { teacherId: '', teacher: '' });
  return out;
}
function cleanSkillNames(list) {
  const seen = new Set(), out = [];
  for (const n of Array.isArray(list) ? list : []) {
    const name = str(typeof n === 'object' ? n?.name : n, 40);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase()); out.push(name);
  }
  return out.slice(0, MAX_SKILLS);
}
function cleanReport(b) {
  const names = cleanSkillNames(b.skills);
  const skills = names.map((name) => ({ name, score: num(b.skills.find((x) => str(x?.name, 40) === name)?.score) }));
  return { period: str(b.period, 60), skills, attendance: num(b.attendance), notes: str(b.notes, 1000), date: str(b.date, 20) };
}
function reportError(r) {
  if (!r.period) return 'Periode wajib diisi.';
  if (!r.skills.length) return 'Minimal harus ada 1 keterampilan.';
  return null;
}
// Nama & foto guru selalu diambil dari akun guru terbaru (jika terhubung)
// Password siswa juga disimpan dalam bentuk yang bisa dibaca (passwordView) agar admin/guru dapat melihatnya.
// Hanya dikirim ke admin/guru (staffStudent), tidak pernah ke halaman siswa.
const staffStudent = (s) => ({ ...publicStudent(s), password: s.passwordView || '' });
function publicStudent({ passwordHash, passwordView, ...rest }) {
  const t = rest.teacherId && db.teachers.find((x) => x.id === rest.teacherId);
  return t ? { ...rest, teacher: t.name, teacherPhoto: t.photo || '', teacherSignature: t.signature || '' } : { ...rest, teacherId: '', teacherPhoto: '', teacherSignature: '' };
}
const publicTeacher = ({ passwordHash, ...rest }) => rest;

// ---------- Skala nilai ----------
// { default: [{ letter, min, label }], rules: [{ field, value, scale: [...] }] }
// Skala khusus dipakai untuk siswa yang kategori `field` berisi `value` (aturan pertama yang cocok).
function cleanScale(rows, where) {
  if (!Array.isArray(rows) || rows.length < 2) return { error: `${where}: minimal 2 predikat.` };
  if (rows.length > 10) return { error: `${where}: maksimal 10 predikat.` };
  const out = [];
  for (const r of rows) {
    const letter = str(r?.letter, 5), label = str(r?.label, 40);
    const min = Number(r?.min);
    if (!letter) return { error: `${where}: huruf predikat wajib diisi.` };
    if (!Number.isFinite(min) || min < 0 || min > 100) return { error: `${where}: nilai minimal "${letter}" harus 0-100.` };
    out.push({ letter, min: Math.round(min * 10) / 10, label });
  }
  out.sort((a, b) => b.min - a.min);
  const letters = new Set(out.map((r) => r.letter.toLowerCase()));
  if (letters.size !== out.length) return { error: `${where}: huruf predikat tidak boleh sama.` };
  if (new Set(out.map((r) => r.min)).size !== out.length) return { error: `${where}: nilai minimal tidak boleh sama.` };
  out[out.length - 1].min = 0; // predikat terendah selalu mulai dari 0
  return { value: out };
}
function cleanGradeScales(b) {
  const def = cleanScale(b?.default, 'Skala umum');
  if (def.error) return def;
  const rules = [], seen = new Set();
  for (const r of Array.isArray(b?.rules) ? b.rules.slice(0, 30) : []) {
    const field = str(r?.field, 30), value = str(r?.value, 100);
    if (!field || !value) return { error: 'Skala khusus: kategori dan isinya wajib dipilih.' };
    const key = field.toLowerCase() + '\u0000' + value.toLowerCase();
    if (seen.has(key)) return { error: `Skala khusus untuk ${field} = ${value} ada lebih dari satu.` };
    seen.add(key);
    const sc = cleanScale(r.scale, `Skala ${field} = ${value}`);
    if (sc.error) return sc;
    rules.push({ field, value, scale: sc.value });
  }
  return { value: { default: def.value, rules } };
}

// ---------- Password admin ----------
// Default dari env ADMIN_PASSWORD. Setelah diganti lewat panel admin, hash-nya disimpan di database (db.admin)
// dan dipakai menggantikan env. Lupa password? Jalankan server sekali dengan env ADMIN_PASSWORD_RESET=1.
function adminPasswordOk(pw) {
  return db.admin?.passwordHash ? verifyPassword(pw, db.admin.passwordHash) : safeEqual(pw, ADMIN_PASSWORD);
}

// ---------- Import Excel ----------
// Data dicocokkan lewat NIS. Siswa/nilai yang tidak ada di file TIDAK dihapus (aman untuk backup).
function importData(rows, apply, byName) {
  const out = { newStudents: 0, updatedStudents: 0, newReports: 0, updatedReports: 0, errors: [], credentials: [], changed: false };
  const err = (row, msg) => { if (out.errors.length < 200) out.errors.push(row ? `Baris ${row}: ${msg}` : msg); };
  const seen = new Set();
  if (rows.length > 5000) { err(0, 'Maksimal 5000 siswa per file.'); return out; }
  for (const raw of rows) {
    const nis = str(raw?.nis, 30).toUpperCase();
    const row = Number(raw?.row) || 0;
    if (!nis) { err(row, 'NIS kosong, dilewati.'); continue; }
    if (seen.has(nis)) { err(row, `NIS ${nis} muncul lebih dari sekali di sheet Siswa, dilewati.`); continue; }
    seen.add(nis);
    let s = db.students.find((x) => x.nis === nis);
    const onlyReports = !!raw.onlyReports;
    if (!s && onlyReports) { err(row, `NIS ${nis} ada di sheet Nilai tetapi tidak ada di sheet Siswa maupun di aplikasi, dilewati.`); continue; }

    // --- Data siswa ---
    if (!onlyReports) {
      const name = str(raw.name, 100);
      if (!name) { err(row, `Nama siswa ${nis} kosong, dilewati.`); continue; }
      const fileFields = cleanFields(raw.fields).filter((f) => f.value);
      // Kategori yang tidak ada kolomnya di file tetap dipertahankan
      const fileNames = new Set((Array.isArray(raw.fieldNames) ? raw.fieldNames : []).map((n) => str(n, 30).toLowerCase()));
      const kept = s ? (s.fields || []).filter((f) => !fileNames.has(f.name.toLowerCase())) : [];
      const fields = cleanFields([...fileFields, ...kept]);
      const teacherName = str(raw.teacher, 100);
      const t = teacherName && db.teachers.find((x) => x.name.toLowerCase() === teacherName.toLowerCase());
      const data = { name, fields, level: fieldValue(fields, 'Level'), className: fieldValue(fields, 'Kelas'),
        teacherId: t ? t.id : '', teacher: t ? t.name : teacherName };
      let password = str(raw.password, 100);
      if (password && password.length < 4) { err(row, `Password ${nis} kurang dari 4 karakter, password tidak diubah.`); password = ''; }
      if (!s) {
        const generated = !password;
        if (generated) password = String(crypto.randomInt(100000, 1000000));
        out.newStudents++;
        out.credentials.push({ nis, name, password: generated ? password : '(sesuai file)' });
        if (apply) {
          s = { id: uid(), nis, ...data, passwordHash: hashPassword(password), passwordView: password, createdAt: Date.now(), reports: [] };
          db.students.push(s);
        }
      } else {
        const before = JSON.stringify([s.name, s.fields, s.teacherId, s.teacher]);
        if (before !== JSON.stringify([data.name, data.fields, data.teacherId, data.teacher]) || password) out.updatedStudents++;
        if (apply) { Object.assign(s, data); if (password) Object.assign(s, { passwordHash: hashPassword(password), passwordView: password }); }
      }
    }

    // --- Nilai per periode ---
    const reportsSeen = new Set();
    for (const rr of Array.isArray(raw.reports) ? raw.reports.slice(0, 100) : []) {
      const r = cleanReport({ ...rr, skills: Array.isArray(rr?.skills) ? rr.skills : [] });
      const rrow = Number(rr?.row) || 0;
      const bad = reportError(r);
      if (bad) { err(rrow, `${nis}: ${bad} Dilewati.`); continue; }
      const key = r.period.toLowerCase();
      if (reportsSeen.has(key)) { err(rrow, `${nis} periode "${r.period}" muncul lebih dari sekali, dilewati.`); continue; }
      reportsSeen.add(key);
      const existing = s && s.reports.find((x) => x.period.toLowerCase() === key);
      if (existing) {
        const sk = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name));
        const same = JSON.stringify([sk(existing.skills), existing.attendance, existing.notes, existing.date]) === JSON.stringify([sk(r.skills), r.attendance, r.notes, r.date]);
        if (!same) { out.updatedReports++; if (apply) Object.assign(existing, r, { updatedBy: byName }); }
      } else {
        out.newReports++;
        if (apply && s) s.reports.push({ id: uid(), ...r, updatedBy: byName });
      }
    }
  }
  out.changed = apply && (out.newStudents + out.updatedStudents + out.newReports + out.updatedReports > 0);
  if (!apply) out.credentials = out.credentials.map(({ nis, name }) => ({ nis, name }));
  return out;
}

// ---------- Foto profil ----------
const PHOTO_MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const photoCache = new Map(); // nama file -> { buf, mime } (foto kecil, aman disimpan di memori)
async function savePhoto(dataUrl, ownerId) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('Format foto harus JPG, PNG, atau WEBP.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_PHOTO_BYTES) throw new Error('Ukuran foto terlalu besar (maks 1,5 MB).');
  const magic = { jpeg: [0xff, 0xd8, 0xff], png: [0x89, 0x50, 0x4e, 0x47], webp: [0x52, 0x49, 0x46, 0x46] }[m[1]];
  if (!magic.every((b, i) => buf[i] === b)) throw new Error('File foto tidak valid.');
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const name = `${ownerId}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  await storage.putPhoto(name, PHOTO_MIME[ext], buf);
  photoCache.set(name, { buf, mime: PHOTO_MIME[ext] });
  return name;
}
// Tanda tangan hanya PNG atau JPG
function saveSignature(dataUrl, ownerId) {
  if (!/^data:image\/(png|jpeg);/.test(String(dataUrl || ''))) throw new Error('Tanda tangan harus berupa file PNG atau JPG.');
  return savePhoto(dataUrl, ownerId);
}
const PHOTO_NAME = /^[a-f0-9]+-[a-f0-9]+\.(jpg|png|webp)$/;
function removePhoto(name) {
  if (!name || !PHOTO_NAME.test(name)) return;
  photoCache.delete(name);
  storage.deletePhoto(name).catch((e) => console.error('Gagal menghapus foto:', e.message));
}
async function servePhoto(res, name) {
  if (!PHOTO_NAME.test(name)) { res.writeHead(404); return res.end(); }
  let p = photoCache.get(name);
  if (!p) {
    const got = await storage.getPhoto(name);
    if (!got) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('404 Not Found'); }
    p = { buf: got.buf, mime: got.mime || PHOTO_MIME[name.split('.').pop()] };
    photoCache.set(name, p);
  }
  // Nama file selalu baru setiap ganti foto, jadi aman di-cache lama oleh browser
  res.writeHead(200, { 'Content-Type': p.mime, 'Cache-Control': 'public, max-age=31536000, immutable' });
  res.end(p.buf);
}
function publicProfile(t) {
  const mine = db.students.filter((s) => s.teacherId === t.id);
  const classes = [...new Set(mine.map((s) => s.className).filter(Boolean))].sort();
  const levels = [...new Set(mine.map((s) => s.level).filter(Boolean))].sort();
  return { id: t.id, name: t.name, bio: t.bio || '', photo: t.photo || '', studentCount: mine.length, classes, levels };
}

// ---------- API ----------
async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;
  const ip = clientIp(req);

  // Halaman publik (login) tidak perlu file tanda tangan kepala
  if (p === '/api/settings' && m === 'GET') { const { headmasterSignature, ...pub } = db.settings; return send(res, 200, pub); }

  // Cek kesehatan untuk uptime monitor. ?db=1 juga menyentuh database (agar Supabase tidak auto-pause)
  if (p === '/api/health' && m === 'GET') {
    if (url.searchParams.get('db') === '1') {
      try { await storage.ping(); } catch (e) { return send(res, 503, { ok: false, error: 'database tidak terjangkau' }); }
    }
    return send(res, 200, { ok: true, storage: storage.kind });
  }

  // Profil publik guru (dibuka siswa dari halaman raport)
  let pm = p.match(/^\/api\/teachers\/([a-f0-9]+)$/);
  if (pm && m === 'GET') {
    const t = db.teachers.find((x) => x.id === pm[1]);
    if (!t) return send(res, 404, { error: 'Profil guru tidak ditemukan.' });
    return send(res, 200, { teacher: publicProfile(t), settings: { schoolName: db.settings.schoolName, logo: db.settings.logo || '' } });
  }

  // Login siswa
  if (p === '/api/report' && m === 'POST') {
    const b = await readBody(req);
    const nis = str(b.nis).toUpperCase();
    const wait = lockedFor(ip, 's:' + nis);
    if (wait) return tooManyResponse(res, wait);
    const s = db.students.find((x) => x.nis === nis);
    if (!s || !verifyPassword(str(b.password), s.passwordHash)) { markFail(ip, 's:' + nis); return send(res, 401, { error: 'NIS atau password salah.' }); }
    clearFail(ip, 's:' + nis);
    return send(res, 200, { student: publicStudent(s), settings: db.settings });
  }

  // Login admin / guru
  if (p === '/api/admin/login' && m === 'POST') {
    const b = await readBody(req);
    const username = str(b.username, 50).toLowerCase(), password = str(b.password);
    const wait = lockedFor(ip, 'u:' + username);
    if (wait) return tooManyResponse(res, wait);
    let session = null;
    if (safeEqual(username, ADMIN_USERNAME) && adminPasswordOk(password)) {
      session = { role: 'admin', userId: 'admin', name: 'Administrator' };
    } else {
      const t = db.teachers.find((x) => x.username === username);
      if (t && verifyPassword(password, t.passwordHash)) session = { role: 'guru', userId: t.id, name: t.name };
    }
    if (!session) { markFail(ip, 'u:' + username); return send(res, 401, { error: 'Username atau password salah.' }); }
    clearFail(ip, 'u:' + username);
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, { ...session, exp: Date.now() + SESSION_MS });
    return send(res, 200, { token, role: session.role, name: session.name });
  }

  if (!p.startsWith('/api/admin/')) return send(res, 404, { error: 'Not found' });
  const me = getSession(req);
  if (!me) return send(res, 401, { error: 'Sesi berakhir, silakan login ulang.' });
  const isAdmin = me.role === 'admin';
  const adminOnly = () => send(res, 403, { error: 'Hanya admin yang boleh melakukan ini.' });

  if (p === '/api/admin/logout' && m === 'POST') {
    sessions.delete((req.headers.authorization || '').replace('Bearer ', ''));
    return send(res, 200, { ok: true });
  }
  const meInfo = () => {
    const t = me.role === 'guru' && db.teachers.find((x) => x.id === me.userId);
    return t ? { role: 'guru', id: t.id, name: t.name, username: t.username, bio: t.bio || '', photo: t.photo || '', signature: t.signature || '' } : { role: me.role, name: me.name };
  };
  if (p === '/api/admin/me' && m === 'GET') return send(res, 200, meInfo());

  if (p === '/api/admin/students' && m === 'GET') {
    return send(res, 200, {
      students: db.students.map(staffStudent),
      settings: db.settings,
      teachers: db.teachers.map(publicTeacher),
      me: meInfo(),
    });
  }

  // ----- Profil guru sendiri -----
  if (p === '/api/admin/profile' && m === 'PUT') {
    if (me.role !== 'guru') return send(res, 403, { error: 'Menu profil hanya untuk akun guru.' });
    const t = db.teachers.find((x) => x.id === me.userId);
    const b = await readBody(req);
    const name = str(b.name, 100), bio = str(b.bio, 500);
    if (!name) return send(res, 400, { error: 'Nama wajib diisi.' });
    const newPw = str(b.newPassword, 100);
    if (newPw) {
      if (!verifyPassword(str(b.currentPassword, 100), t.passwordHash)) return send(res, 400, { error: 'Password lama salah.' });
      if (newPw.length < 6) return send(res, 400, { error: 'Password baru minimal 6 karakter.' });
    }
    let photo = t.photo;
    if (b.photo === null) photo = '';
    else if (typeof b.photo === 'string' && b.photo.startsWith('data:')) photo = await savePhoto(b.photo, t.id);
    if (photo !== t.photo) removePhoto(t.photo);
    // Tanda tangan digital: data URL PNG/JPG baru, atau null = hapus
    let signature = t.signature || '';
    if (b.signature === null) signature = '';
    else if (typeof b.signature === 'string' && b.signature.startsWith('data:')) signature = await saveSignature(b.signature, t.id);
    if (signature !== (t.signature || '')) removePhoto(t.signature);
    Object.assign(t, { name, bio, photo, signature });
    if (newPw) t.passwordHash = hashPassword(newPw);
    // Nama guru tercatat juga di data siswa & sesi aktif
    db.students.forEach((s) => { if (s.teacherId === t.id) s.teacher = name; });
    sessions.forEach((sess) => { if (sess.userId === t.id) sess.name = name; });
    await saveDb();
    return send(res, 200, meInfo());
  }

  if (p === '/api/admin/settings' && m === 'PUT') {
    if (!isAdmin) return adminOnly();
    const b = await readBody(req);
    db.settings = { ...db.settings, logo: db.settings.logo || '', schoolName: str(b.schoolName, 100), address: str(b.address, 200), headmaster: str(b.headmaster, 100) };
    await saveDb();
    return send(res, 200, db.settings);
  }

  // ----- Logo lembaga (admin saja). logo: data URL gambar baru, atau null = hapus -----
  if (p === '/api/admin/logo' && m === 'PUT') {
    if (!isAdmin) return adminOnly();
    const b = await readBody(req);
    const old = db.settings.logo || '';
    let logo = old;
    if (b.logo === null) logo = '';
    else if (typeof b.logo === 'string' && b.logo.startsWith('data:')) logo = await savePhoto(b.logo, 'ff');
    if (logo !== old) { db.settings.logo = logo; await saveDb(); removePhoto(old); }
    return send(res, 200, db.settings);
  }

  // ----- Tanda tangan kepala / direktur (admin saja). signature: data URL, atau null = hapus -----
  if (p === '/api/admin/headmaster-signature' && m === 'PUT') {
    if (!isAdmin) return adminOnly();
    const b = await readBody(req);
    const old = db.settings.headmasterSignature || '';
    let sig = old;
    if (b.signature === null) sig = '';
    else if (typeof b.signature === 'string' && b.signature.startsWith('data:')) sig = await saveSignature(b.signature, 'fe');
    if (sig !== old) { db.settings.headmasterSignature = sig; await saveDb(); removePhoto(old); }
    return send(res, 200, db.settings);
  }

  // ----- Daftar keterampilan default (admin + guru) -----
  if (p === '/api/admin/skills' && m === 'PUT') {
    const names = cleanSkillNames((await readBody(req)).skills);
    if (!names.length) return send(res, 400, { error: 'Minimal harus ada 1 keterampilan.' });
    db.settings.skills = names; await saveDb();
    return send(res, 200, { skills: names });
  }

  // ----- Skala nilai / predikat (admin + guru) -----
  if (p === '/api/admin/grade-scales' && m === 'PUT') {
    const result = cleanGradeScales(await readBody(req));
    if (result.error) return send(res, 400, { error: result.error });
    db.settings.gradeScales = result.value; await saveDb();
    return send(res, 200, db.settings);
  }

  // ----- Daftar kategori default untuk akun siswa baru (admin + guru) -----
  if (p === '/api/admin/student-fields' && m === 'PUT') {
    const names = cleanFields(((await readBody(req)).fields || []).map((name) => ({ name }))).map((f) => f.name);
    db.settings.studentFields = names; await saveDb();
    return send(res, 200, { fields: names });
  }

  // ----- Ganti password admin (admin saja) -----
  if (p === '/api/admin/admin-password' && m === 'PUT') {
    if (!isAdmin) return adminOnly();
    const b = await readBody(req);
    const current = str(b.currentPassword, 100), next = str(b.newPassword, 100);
    if (!adminPasswordOk(current)) return send(res, 400, { error: 'Password lama salah.' });
    if (next.length < 8) return send(res, 400, { error: 'Password baru minimal 8 karakter.' });
    if (next === current) return send(res, 400, { error: 'Password baru harus berbeda dari password lama.' });
    db.admin = { passwordHash: hashPassword(next), changedAt: Date.now() };
    await saveDb();
    // Keluarkan sesi admin lain (perangkat lain), sesi ini tetap aktif
    const myToken = (req.headers.authorization || '').replace('Bearer ', '');
    for (const [tok, sess] of sessions) if (sess.role === 'admin' && tok !== myToken) sessions.delete(tok);
    return send(res, 200, { ok: true });
  }

  // ----- Import dari Excel (admin + guru). apply=false: hanya pratinjau, apply=true: simpan -----
  if (p === '/api/admin/import' && m === 'POST') {
    const b = await readBody(req, 2e7);
    const result = importData(Array.isArray(b.students) ? b.students : [], !!b.apply, me.name);
    if (b.apply && result.changed) await saveDb();
    delete result.changed;
    return send(res, 200, result);
  }

  // ----- Akun guru (admin saja) -----
  if (p === '/api/admin/teachers' && m === 'POST') {
    if (!isAdmin) return adminOnly();
    const b = await readBody(req);
    const username = str(b.username, 50).toLowerCase(), name = str(b.name, 100), password = str(b.password, 100);
    if (!/^[a-z0-9._-]{3,}$/.test(username)) return send(res, 400, { error: 'Username minimal 3 karakter (huruf kecil, angka, titik, _ atau -).' });
    if (!name) return send(res, 400, { error: 'Nama guru wajib diisi.' });
    if (password.length < 6) return send(res, 400, { error: 'Password minimal 6 karakter.' });
    if (username === ADMIN_USERNAME || db.teachers.some((t) => t.username === username)) return send(res, 409, { error: 'Username sudah dipakai.' });
    const t = { id: uid(), username, name, bio: '', photo: '', passwordHash: hashPassword(password), createdAt: Date.now() };
    db.teachers.push(t); await saveDb();
    return send(res, 201, publicTeacher(t));
  }
  let mm = p.match(/^\/api\/admin\/teachers\/([a-f0-9]+)$/);
  if (mm) {
    if (!isAdmin) return adminOnly();
    const t = db.teachers.find((x) => x.id === mm[1]);
    if (!t) return send(res, 404, { error: 'Guru tidak ditemukan.' });
    if (m === 'PUT') {
      const b = await readBody(req);
      const username = str(b.username, 50).toLowerCase(), name = str(b.name, 100), password = str(b.password, 100);
      if (!/^[a-z0-9._-]{3,}$/.test(username)) return send(res, 400, { error: 'Username minimal 3 karakter (huruf kecil, angka, titik, _ atau -).' });
      if (!name) return send(res, 400, { error: 'Nama guru wajib diisi.' });
      if (password && password.length < 6) return send(res, 400, { error: 'Password minimal 6 karakter.' });
      if (username === ADMIN_USERNAME || db.teachers.some((x) => x.username === username && x.id !== t.id)) return send(res, 409, { error: 'Username sudah dipakai.' });
      Object.assign(t, { username, name });
      if (password) t.passwordHash = hashPassword(password);
      db.students.forEach((s) => { if (s.teacherId === t.id) s.teacher = name; });
      sessions.forEach((sess) => { if (sess.userId === t.id) sess.name = name; });
      await saveDb();
      return send(res, 200, publicTeacher(t));
    }
    if (m === 'DELETE') {
      db.teachers = db.teachers.filter((x) => x.id !== t.id);
      removePhoto(t.photo); removePhoto(t.signature);
      // Siswa tetap menyimpan nama guru sebagai teks, tetapi tidak lagi terhubung ke profil
      db.students.forEach((s) => { if (s.teacherId === t.id) s.teacherId = ''; });
      await saveDb();
      return send(res, 200, { ok: true });
    }
  }

  // ----- Akun & data siswa (admin + guru) -----
  if (p === '/api/admin/students' && m === 'POST') {
    const b = await readBody(req);
    const data = cleanStudent(b), password = str(b.password, 100);
    if (!data.nis || !data.name) return send(res, 400, { error: 'NIS dan nama wajib diisi.' });
    if (password.length < 4) return send(res, 400, { error: 'Password siswa minimal 4 karakter.' });
    if (db.students.some((x) => x.nis === data.nis)) return send(res, 409, { error: 'NIS sudah dipakai.' });
    const s = { id: uid(), ...data, passwordHash: hashPassword(password), passwordView: password, createdAt: Date.now(), reports: [] };
    db.students.push(s); await saveDb();
    return send(res, 201, staffStudent(s));
  }

  mm = p.match(/^\/api\/admin\/students\/([a-f0-9]+)$/);
  if (mm) {
    const s = db.students.find((x) => x.id === mm[1]);
    if (!s) return send(res, 404, { error: 'Siswa tidak ditemukan.' });
    if (m === 'PUT') {
      const b = await readBody(req);
      const data = cleanStudent(b, s), password = str(b.password, 100);
      if (!data.nis || !data.name) return send(res, 400, { error: 'NIS dan nama wajib diisi.' });
      if (password && password.length < 4) return send(res, 400, { error: 'Password siswa minimal 4 karakter.' });
      if (db.students.some((x) => x.nis === data.nis && x.id !== s.id)) return send(res, 409, { error: 'NIS sudah dipakai.' });
      Object.assign(s, data);
      if (password) Object.assign(s, { passwordHash: hashPassword(password), passwordView: password });
      await saveDb();
      return send(res, 200, staffStudent(s));
    }
    if (m === 'DELETE') {
      db.students = db.students.filter((x) => x.id !== s.id); await saveDb();
      return send(res, 200, { ok: true });
    }
  }

  mm = p.match(/^\/api\/admin\/students\/([a-f0-9]+)\/reports(?:\/([a-f0-9]+))?$/);
  if (mm) {
    const s = db.students.find((x) => x.id === mm[1]);
    if (!s) return send(res, 404, { error: 'Siswa tidak ditemukan.' });
    if (!mm[2] && m === 'POST') {
      const r = cleanReport(await readBody(req));
      const bad = reportError(r);
      if (bad) return send(res, 400, { error: bad });
      const rep = { id: uid(), ...r, updatedBy: me.name };
      s.reports.push(rep); await saveDb();
      return send(res, 201, rep);
    }
    const rep = s.reports.find((x) => x.id === mm[2]);
    if (!rep) return send(res, 404, { error: 'Raport tidak ditemukan.' });
    if (m === 'PUT') {
      const r = cleanReport(await readBody(req));
      const bad = reportError(r);
      if (bad) return send(res, 400, { error: bad });
      Object.assign(rep, r, { updatedBy: me.name }); await saveDb();
      return send(res, 200, rep);
    }
    if (m === 'DELETE') {
      s.reports = s.reports.filter((x) => x.id !== rep.id); await saveDb();
      return send(res, 200, { ok: true });
    }
  }
  return send(res, 404, { error: 'Not found' });
}

// ---------- Static files ----------
const MIME = { '.jpg': 'image/jpeg', '.webp': 'image/webp', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
function serveStatic(res, pathname) {
  if (pathname === '/') pathname = '/index.html';
  if (pathname === '/admin') pathname = '/admin.html';
  if (pathname === '/guru') pathname = '/guru.html';
  if (pathname.startsWith('/uploads/')) return servePhoto(res, decodeURIComponent(pathname.slice('/uploads/'.length)));
  const base = PUBLIC_DIR;
  let file;
  try { file = path.normalize(path.join(base, decodeURIComponent(pathname))); } catch { res.writeHead(400); return res.end(); }
  if (!file.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('404 Not Found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else await serveStatic(res, url.pathname);
  } catch (e) {
    if (!res.headersSent) send(res, 400, { error: e.message || 'Bad request' });
  }
});

(async () => {
  try {
    await loadDb();
    if (/^(1|true|ya|yes)$/i.test(String(process.env.ADMIN_PASSWORD_RESET || '')) && db.admin) {
      delete db.admin; await saveDb();
      console.log('Password admin di-reset ke nilai env ADMIN_PASSWORD (atau admin123). Hapus ADMIN_PASSWORD_RESET setelah ini.');
    }
  } catch (e) {
    console.error('Gagal memuat database dari', storage.label);
    console.error(e.message);
    process.exit(1);
  }
  server.listen(PORT, () => {
  console.log(`Penyimpanan data   : ${storage.label}`);
  console.log(`Raport Online berjalan di http://localhost:${PORT}`);
  console.log(`Login admin/guru : http://localhost:${PORT}/admin`);
  if (!db.admin?.passwordHash && ADMIN_PASSWORD === 'admin123') console.log('PERINGATAN: password admin masih default (admin123). Ganti lewat panel admin (tombol Ganti Password).');
  });
})();
