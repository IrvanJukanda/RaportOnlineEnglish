// Utilitas bersama halaman admin & siswa
// Ikon (lihat icons.js) untuk nama keterampilan yang umum; selain itu pakai bintang. Warna bergilir sesuai urutan.
const SKILL_ICONS = {
  listening: 'headphones', speaking: 'speak', reading: 'bookopen', writing: 'pen', grammar: 'puzzle', vocabulary: 'chat',
  pronunciation: 'speaker', conversation: 'thought', spelling: 'letters', comprehension: 'brain', attitude: 'smile',
  participation: 'hand', homework: 'note', presentation: 'mic', phonics: 'letters', test: 'flask', exam: 'flask', quiz: 'question',
};
const SKILL_COLORS = [
  ['#3d7bfd', '#eaf1ff'], ['#ff6f6f', '#ffeded'], ['#20c39a', '#e3f8f2'], ['#8c6cf2', '#f0ebff'],
  ['#ff9a3d', '#fff0e2'], ['#e0a800', '#fff6dc'], ['#e8559b', '#fde9f2'], ['#14a3c7', '#e2f6fb'],
];
function skillMeta(name, i) {
  const key = String(name || '').trim().toLowerCase();
  const iconName = SKILL_ICONS[key] || Object.entries(SKILL_ICONS).find(([k]) => key.includes(k))?.[1] || 'star';
  const [color, soft] = SKILL_COLORS[i % SKILL_COLORS.length];
  return { icon: ico(iconName, { color }), color, soft };
}

const AVATAR_COLORS = [
  ['#eaf1ff', '#3d7bfd'], ['#fff6dc', '#b88600'], ['#e3f8f2', '#0f8f6f'],
  ['#ffeded', '#d63c3c'], ['#f0ebff', '#6a4bd6'], ['#fff0e2', '#c96a10'],
];

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

function avatarStyle(name) {
  let h = 0;
  for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [bg, fg] = AVATAR_COLORS[h % AVATAR_COLORS.length];
  return `background:${bg};color:${fg}`;
}

function average(skills) {
  const vals = (Array.isArray(skills) ? skills : []).map((s) => Number(s.score) || 0);
  if (!vals.length) return 0;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}

// ---------- Skala nilai (predikat) ----------
// settings.gradeScales = { default: [{ letter, min, label }], rules: [{ field, value, scale }] }
const DEFAULT_SCALE = [
  { letter: 'A', min: 90, label: 'Excellent' }, { letter: 'B', min: 80, label: 'Very Good' },
  { letter: 'C', min: 70, label: 'Good' }, { letter: 'D', min: 60, label: 'Fair' },
  { letter: 'E', min: 0, label: 'Needs Improvement' },
];
// Warna predikat berdasarkan urutan (tertinggi = hijau, terendah = merah)
const GRADE_STYLES = [['b-mint', '#20c39a'], ['b-blue', '#3d7bfd'], ['b-sun', '#e0a800'], ['b-orange', '#ff9a3d'], ['b-grape', '#8c6cf2']];
let GRADE_CFG = null;
function setGradeConfig(st) { GRADE_CFG = st?.gradeScales || null; }
const sortScale = (sc) => [...sc].sort((a, b) => b.min - a.min);
const studentFieldValue = (s, name) => {
  const k = String(name).toLowerCase();
  const f = (s?.fields || []).find((x) => String(x.name).toLowerCase() === k);
  if (f) return f.value;
  return k === 'level' ? s?.level : k === 'kelas' ? s?.className : '';
};
// Aturan skala yang berlaku untuk siswa (null = skala umum)
function scaleRuleFor(student, cfg = GRADE_CFG) {
  if (!student || !cfg?.rules?.length) return null;
  return cfg.rules.find((r) => String(studentFieldValue(student, r.field) || '').trim().toLowerCase() === String(r.value).trim().toLowerCase()) || null;
}
function scaleFor(student, cfg = GRADE_CFG) {
  const rule = scaleRuleFor(student, cfg);
  return sortScale(rule ? rule.scale : cfg?.default?.length ? cfg.default : DEFAULT_SCALE);
}
function gradeStyle(i, n) { return i === n - 1 ? ['b-coral', '#ff6f6f'] : GRADE_STYLES[Math.min(i, GRADE_STYLES.length - 1)]; }
// grade(rata2, siswa) -> { letter, label, cls, color, rank }
function grade(avg, student, scale) {
  const sc = scale ? sortScale(scale) : scaleFor(student);
  let i = sc.findIndex((g) => avg >= g.min);
  if (i < 0) i = sc.length - 1;
  const [cls, color] = gradeStyle(i, sc.length);
  return { letter: sc[i].letter, label: sc[i].label || '', cls, color, rank: i };
}
// Rentang tiap predikat: [{ g, range: '80–89' }]
function scaleRanges(scale) {
  const sc = sortScale(scale);
  return sc.map((g, i) => {
    const upper = i === 0 ? null : sc[i - 1].min;
    const hi = upper === null ? null : (Number.isInteger(upper) ? upper - 1 : Math.round((upper - 0.1) * 10) / 10);
    const range = i === 0 ? `≥ ${g.min}` : i === sc.length - 1 ? `< ${upper}` : `${g.min}–${hi}`;
    return { g, range, style: gradeStyle(i, sc.length) };
  });
}
function scaleLegendHtml(scale) {
  return scaleRanges(scale).map(({ g, range, style }) => `<span class="badge ${style[0]}">${esc(g.letter)} ${range}${g.label ? ' ' + esc(g.label) : ''}</span>`).join('');
}
function scaleText(scale) {
  return scaleRanges(scale).map(({ g, range }) => `${g.letter} ${range.replace('≥', '>=').replace('–', '-')}${g.label ? ' ' + g.label : ''}`).join(' | ');
}

function formatDate(d) {
  if (!d) return '-';
  const dt = new Date(d);
  if (isNaN(dt)) return esc(d);
  return dt.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Pesan yang diakhiri ✅ / 🎉 otomatis tampil dengan ikon centang
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  const text = String(msg ?? '');
  const ok = /\s*(\u2705|\u{1F389})\s*$/u.test(text);
  t.textContent = ok ? text.replace(/\s*(\u2705|\u{1F389})\s*$/u, '') : text;
  if (ok) t.insertAdjacentHTML('afterbegin', ico('check', { color: '#3ee0b4' }) + ' ');
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2400);
}

function ring(avg, color) {
  const r = 40, c = 2 * Math.PI * r, off = c * (1 - Math.min(avg, 100) / 100);
  return `<svg width="92" height="92" viewBox="0 0 92 92">
    <circle cx="46" cy="46" r="${r}" fill="none" stroke="#eef2f8" stroke-width="9"/>
    <circle cx="46" cy="46" r="${r}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${off}"/></svg>`;
}

// Render satu raport lengkap (dipakai halaman siswa & pratinjau admin)
function renderReport(student, report, settings) {
  if (!report) {
    return `<div class="card empty"><div class="e">${ico('inbox')}</div><b>Belum ada raport</b><p class="small">Raport akan muncul setelah diisi oleh pengajar.</p></div>`;
  }
  setGradeConfig(settings);
  const scale = scaleFor(student);
  const avg = average(report.skills);
  const g = grade(avg, null, scale);
  const skills = (report.skills || []).map((sk, i) => {
    const s = { ...skillMeta(sk.name, i), label: esc(sk.name) };
    const v = Number(sk.score) || 0;
    const sg = grade(v, null, scale);
    return `<div class="skill">
      <div class="top">
        <div class="name"><span class="ic" style="background:${s.soft}">${s.icon}</span>${s.label}</div>
        <div style="display:flex;align-items:center;gap:8px"><span class="badge ${sg.cls}">${sg.letter}</span><span class="score">${v}</span></div>
      </div>
      <div class="bar"><i data-w="${v}" style="background:${s.color}"></i></div>
    </div>`;
  }).join('');

  return `
    <div class="print-only" style="text-align:center;margin-bottom:14px">
      ${settings?.logo ? `<img src="${logoUrl(settings)}" alt="" style="height:56px;max-width:160px;object-fit:contain;margin-bottom:6px">` : ''}
      <h2>${esc(settings?.schoolName || 'English Course')}</h2>
      <p class="small muted">${esc(settings?.address || '')}</p>
      <h3 style="margin-top:8px">STUDENT PROGRESS REPORT</h3>
    </div>
    <div class="summary">
      <div class="card grade-card">
        <div class="grade-ring">${ring(avg, g.color)}<div class="g"><div><b style="color:${g.color}">${g.letter}</b><span>${avg}</span></div></div></div>
        <div>
          <div class="small muted" style="font-weight:600">Nilai Akhir</div>
          <div style="font-size:20px;font-weight:800;margin:2px 0 6px">${g.label}</div>
          <span class="badge b-grape">${ico('calendar')} ${esc(report.period)}</span>
        </div>
      </div>
      <div class="card mini-stat">
        <div class="lbl">Rata-rata</div>
        <div class="val">${avg}</div>
        <div class="small muted">dari 100</div>
      </div>
      <div class="card mini-stat">
        <div class="lbl">Kehadiran</div>
        <div class="val">${Number(report.attendance) || 0}%</div>
        <div class="bar" style="margin-top:6px"><i data-w="${Number(report.attendance) || 0}" style="background:var(--mint)"></i></div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>${ico('chart')} Nilai Keterampilan</h2><span class="small muted">Diterbitkan ${formatDate(report.date)}</span></div>
      <div class="skills">${skills}</div>
      <div class="legend">${scaleLegendHtml(scale)}</div>
    </div>
    <div class="notes">
      <h3>${ico('bulb')} Catatan Pengajar</h3>
      <p>${esc(report.notes || 'Tidak ada catatan.')}</p>
    </div>
    <div class="print-only sign">
      <div>Teacher<div class="line">${esc(student.teacher || '')}</div></div>
      <div>Headmaster<div class="line">${esc(settings?.headmaster || '')}</div></div>
    </div>`;
}

function animateBars(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelectorAll('.bar > i[data-w]').forEach((el) => { el.style.width = el.dataset.w + '%'; });
  }));
}

// Tombol tampilkan/sembunyikan password (ikon mata) — berlaku untuk semua .pw-toggle di dalam root
function bindPasswordToggles(root = document) {
  root.querySelectorAll('.pw-toggle').forEach((b) => {
    if (b._bound) return; b._bound = true;
    b.addEventListener('click', () => {
      const input = b.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      b.innerHTML = ico(show ? 'eyeoff' : 'eye');
    });
  });
}

function randomPassword(len = 6) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const arr = crypto.getRandomValues(new Uint32Array(len));
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

// Avatar: foto jika ada, selain itu inisial berwarna
function avatarHtml(name, photo, size = 44, cls = '') {
  const st = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.36)}px`;
  if (photo) return `<img class="avatar avatar-img ${cls}" src="/uploads/${encodeURIComponent(photo)}" alt="${esc(name)}" style="${st}" loading="lazy">`;
  return `<div class="avatar ${cls}" style="${avatarStyle(name)};${st}">${esc(initials(name))}</div>`;
}

// Ubah file gambar menjadi JPEG persegi (crop tengah) agar ringan diunggah
function resizeImage(file, size = 400) {
  return new Promise((resolve, reject) => {
    if (!/^image\//.test(file.type)) return reject(new Error('File harus berupa gambar.'));
    if (file.size > 15 * 1024 * 1024) return reject(new Error('Ukuran gambar maksimal 15 MB.'));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak bisa dibaca.')); };
    img.src = url;
  });
}

// ---------- Logo lembaga ----------
// Logo diperkecil (sisi terpanjang maks 256 px) dan tetap PNG agar latar transparan tidak hilang
function resizeLogo(file, max = 256) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return reject(new Error('Logo harus berupa gambar PNG, JPG, atau WEBP.'));
    if (file.size > 15 * 1024 * 1024) return reject(new Error('Ukuran gambar maksimal 15 MB.'));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak bisa dibaca.')); };
    img.src = url;
  });
}

// ---------- Tanda tangan digital ----------
// Hanya PNG/JPG. Diperkecil (lebar maks 600 px) di atas latar putih, disimpan sebagai PNG.
function resizeSignature(file, max = 600) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg)$/.test(file.type)) return reject(new Error('Tanda tangan harus berupa file PNG atau JPG.'));
    if (file.size > 15 * 1024 * 1024) return reject(new Error('Ukuran gambar maksimal 15 MB.'));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / img.width, 300 / img.height);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak bisa dibaca.')); };
    img.src = url;
  });
}
const uploadUrl = (name) => (name ? '/uploads/' + encodeURIComponent(name) : '');
const SIGNATURE_NOTE = 'Wajib file <b>PNG atau JPG</b> dengan <b>latar belakang putih</b> polos. Tanda tangan dengan tinta hitam/biru di kertas putih, difoto atau di-scan lurus dan dipotong rapat. Tampil di kolom tanda tangan raport PDF.';
// Kotak pratinjau + tombol upload/hapus tanda tangan. onChange(dataUrl | null)
function signatureField(el, current, onChange) {
  const box = el.querySelector('.sig-field');
  const render = (src) => {
    box.querySelector('.sig-preview').innerHTML = src ? `<img src="${src}" alt="Tanda tangan">` : `<span>${ico('pen')} Belum ada tanda tangan</span>`;
    box.querySelector('.sig-del').classList.toggle('hidden', !src);
    box.querySelector('.sig-pick-label').textContent = src ? 'Ganti Tanda Tangan' : 'Upload Tanda Tangan';
  };
  box.querySelector('.sig-file').addEventListener('change', async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { const d = await resizeSignature(file); render(d); onChange(d); }
    catch (err) { toast(err.message); }
  });
  box.querySelector('.sig-del').addEventListener('click', () => { render(''); onChange(null); });
  render(current);
}
const signatureFieldHtml = (label) => `<div class="field sig-field"><label>${label}</label>
  <div class="sig-preview"></div>
  <div class="btns" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
    <label class="btn btn-ghost btn-sm file-btn">${ico('upload')} <span class="sig-pick-label">Upload Tanda Tangan</span><input type="file" class="sig-file" accept="image/png,image/jpeg" hidden></label>
    <button type="button" class="btn btn-ghost btn-sm sig-del hidden">${ico('trash')} Hapus</button>
  </div>
  <div class="sig-note">${ico('warning')}<span>${SIGNATURE_NOTE}</span></div>
</div>`;

const logoUrl = (st) => (st?.logo ? '/uploads/' + encodeURIComponent(st.logo) : '');

// Pasang nama + logo lembaga di header, kartu login (data-hero-logo), dan ikon tab browser
function applyBranding(st) {
  if (!st) return;
  try { localStorage.setItem('raport_brand', JSON.stringify({ schoolName: st.schoolName || '', logo: st.logo || '' })); } catch {}
  const name = st.schoolName || 'English Course';
  document.querySelectorAll('#schoolName').forEach((el) => { el.textContent = name; });
  const src = logoUrl(st);
  document.querySelectorAll('.brand .logo, [data-hero-logo]').forEach((el) => {
    if (el.dataset.default === undefined) el.dataset.default = el.innerHTML;
    el.classList.toggle('has-img', !!src);
    el.innerHTML = src ? `<img src="${src}" alt="Logo ${esc(name)}">` : el.dataset.default;
    if (!src && window.hydrateIcons) hydrateIcons(el);
  });
  if (src) {
    let icon = document.querySelector('link[rel="icon"]');
    if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.appendChild(icon); }
    if (icon.dataset.default === undefined) icon.dataset.default = icon.href;
    icon.href = src;
  } else {
    const icon = document.querySelector('link[rel="icon"]');
    if (icon?.dataset.default) icon.href = icon.dataset.default;
  }
}
// Tampilkan data terakhir dulu (tanpa kedip), lalu perbarui dari server
function loadBranding() {
  try { const c = JSON.parse(localStorage.getItem('raport_brand') || 'null'); if (c) applyBranding(c); } catch {}
  return fetch('/api/settings').then((r) => r.json()).then((st) => { applyBranding(st); return st; }).catch(() => null);
}
