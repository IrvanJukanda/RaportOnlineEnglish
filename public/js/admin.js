const $ = (s, r = document) => r.querySelector(s);
const LEVELS = ['Kids', 'Beginner', 'Elementary', 'Pre-Intermediate', 'Intermediate', 'Upper-Intermediate', 'Advanced'];
let token = sessionStorage.getItem('admin_token');
let students = [];
let teachers = [];
let settings = {};
let me = { role: '', name: '' };
const isAdmin = () => me.role === 'admin';

bindPasswordToggles();
loadBranding();

// ---------- API ----------
async function api(path, method = 'GET', body) {
  const res = await fetch('/api/admin' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/login') { logout(true); throw new Error(data.error); }
  if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan');
  return data;
}

// ---------- Auth ----------
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('button[type=submit]', e.target);
  btn.disabled = true; $('#loginErr').classList.add('hidden');
  try {
    const d = await api('/login', 'POST', { username: $('#username').value.trim(), password: $('#password').value });
    token = d.token; sessionStorage.setItem('admin_token', token);
    await enter();
  } catch (err) {
    $('#loginErr').textContent = err.message; $('#loginErr').classList.remove('hidden');
  } finally { btn.disabled = false; }
});

function logout(expired) {
  if (!expired && token) api('/logout', 'POST').catch(() => {});
  token = null; sessionStorage.removeItem('admin_token');
  $('#dashView').classList.add('hidden'); $('#topActions').classList.add('hidden');
  $('#loginView').classList.remove('hidden'); $('#password').value = '';
  closeAllModals();
  if (expired) toast('Sesi berakhir, silakan login ulang.');
}
$('#logoutBtn').addEventListener('click', () => logout(false));

async function enter() {
  await load();
  $('#loginView').classList.add('hidden');
  $('#dashView').classList.remove('hidden');
  $('#topActions').classList.remove('hidden');
}

async function load() {
  const d = await api('/students');
  students = d.students; teachers = d.teachers; settings = d.settings; me = d.me;
  applyBranding(settings);
  $('#meName').textContent = me.name;
  const guru = me.role === 'guru';
  $('#meAvatar').innerHTML = guru ? avatarHtml(me.name, me.photo, 30) : '';
  $('#welcomeAvatar').innerHTML = guru ? avatarHtml(me.name, me.photo, 60) : '';
  $('#profileBtn').classList.toggle('hidden', !guru);
  $('#userChip').classList.toggle('clickable', guru);
  $('#userChip').title = guru ? 'Edit profil' : '';
  $('#meRole').textContent = isAdmin() ? 'Admin' : 'Guru';
  $('#meRole').className = 'badge ' + (isAdmin() ? 'b-grape' : 'b-mint');
  $('#panelLabel').textContent = isAdmin() ? 'Panel Admin' : 'Panel Guru';
  $('#welcome').textContent = `Halo, ${me.name}! ☀️`;
  $('#settingsBtn').classList.toggle('hidden', !isAdmin());
  $('#adminPwBtn').classList.toggle('hidden', !isAdmin());
  $('#seg').classList.toggle('hidden', !isAdmin());
  if (!isAdmin()) showTab('students');
  render();
}

// ---------- Tabs (admin) ----------
function showTab(tab) {
  $('#seg').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('#studentsCard').classList.toggle('hidden', tab !== 'students');
  $('#teachersCard').classList.toggle('hidden', tab !== 'teachers');
}
$('#seg').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });

// ---------- Dashboard ----------
function latestReport(s) {
  return [...(s.reports || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
}

function render() {
  const allReports = students.flatMap((s) => s.reports);
  const latest = students.map(latestReport).filter(Boolean);
  const avgAll = latest.length ? Math.round(latest.reduce((a, r) => a + average(r.skills), 0) / latest.length) : 0;
  const stats = [
    ['🎓', 'Total Siswa', students.length, 'var(--primary-soft)'],
    ['📄', 'Total Raport', allReports.length, 'var(--grape-soft)'],
    ['📈', 'Rata-rata Nilai', avgAll, 'var(--mint-soft)'],
    isAdmin()
      ? ['👩‍🏫', 'Total Guru', teachers.length, 'var(--sun-soft)']
      : ['🏆', 'Predikat A', latest.filter((r) => average(r.skills) >= 90).length, 'var(--sun-soft)'],
  ];
  $('#stats').innerHTML = stats.map(([ic, l, v, bg]) => `<div class="stat"><div class="ic" style="background:${bg}">${ic}</div><div><div class="val">${v}</div><div class="lbl">${l}</div></div></div>`).join('');

  // Buang filter yang kategorinya sudah tidak ada lagi
  const keys = new Set(filterCategories().map((c) => c.key));
  for (const k of [...activeFilters.keys()]) if (!keys.has(k)) activeFilters.delete(k);
  renderList();
  renderTeachers();
}

const FIELD_BADGE = ['b-grape', 'b-orange', 'b-mint', 'b-sun', 'b-coral', 'b-blue'];
function fieldBadges(s) {
  return (s.fields || []).filter((f) => f.value).map((f, i) => {
    const k = f.name.toLowerCase();
    const cls = k === 'level' ? 'b-grape' : k === 'kelas' ? 'b-orange' : FIELD_BADGE[(i + 2) % FIELD_BADGE.length];
    const label = k === 'level' || k === 'kelas' ? esc(f.value) : `${esc(f.name)}: ${esc(f.value)}`;
    return `<span class="badge ${cls}" title="${esc(f.name)}">${label}</span>`;
  }).join('');
}

// ---------- Filter berdasarkan kategori ----------
const EMPTY = '__empty';
const activeFilters = new Map(); // key (nama kategori huruf kecil) -> { label, value }
const sortVals = (arr) => arr.sort((x, y) => x.localeCompare(y, 'id', { numeric: true }));

function studentValue(s, key) {
  if (key === '__guru') return s.teacher || '';
  return (s.fields || []).find((f) => f.name.toLowerCase() === key)?.value || '';
}

// Semua kategori yang dipakai siswa (urutan daftar default dulu), plus Guru Pengajar
function filterCategories() {
  const cats = new Map();
  const add = (name) => { const k = name.toLowerCase(); if (!cats.has(k)) cats.set(k, { key: k, label: name, icon: fieldIcon(name) }); };
  (settings.studentFields || []).forEach((n) => { if (students.some((s) => (s.fields || []).some((f) => f.name.toLowerCase() === n.toLowerCase()))) add(n); });
  students.forEach((s) => (s.fields || []).forEach((f) => add(f.name)));
  const list = [...cats.values()];
  if (students.some((s) => s.teacher)) list.push({ key: '__guru', label: 'Guru Pengajar', icon: '👩‍🏫' });
  return list.map((c) => ({ ...c, values: sortVals([...new Set(students.map((s) => studentValue(s, c.key)).filter(Boolean))]) }));
}

function matchFilters(s, filters = activeFilters) {
  for (const [key, { value }] of filters) {
    const v = studentValue(s, key);
    if (value === EMPTY ? v !== '' : v !== value) return false;
  }
  return true;
}
function matchSearch(s, q) {
  return !q || s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q) || (s.fields || []).some((f) => f.value.toLowerCase().includes(q));
}

function renderActiveFilters() {
  const n = activeFilters.size;
  $('#filterCount').textContent = n; $('#filterCount').classList.toggle('hidden', !n);
  $('#filterBtn').classList.toggle('active', n > 0);
  $('#activeFilters').innerHTML = n ? [...activeFilters].map(([k, f]) =>
    `<button type="button" class="filter-chip" data-key="${esc(k)}" title="Hapus filter">${esc(f.label)}: <b>${f.value === EMPTY ? 'Belum diisi' : esc(f.value)}</b> <span>✕</span></button>`).join('')
    + (n > 1 ? `<button type="button" class="filter-chip clear" data-key="__all">Hapus semua</button>` : '') : '';
}
$('#activeFilters').addEventListener('click', (e) => {
  const b = e.target.closest('[data-key]'); if (!b) return;
  if (b.dataset.key === '__all') activeFilters.clear(); else activeFilters.delete(b.dataset.key);
  renderList();
});

function filterModal() {
  const cats = filterCategories();
  if (!cats.length) return toast('Belum ada kategori untuk difilter.');
  openModal({
    title: '⚙️ Filter Siswa',
    body: `<form id="fltForm">
      <p class="small muted" style="margin-bottom:14px">Pilih isi kategori yang ingin ditampilkan. Kategori yang dibiarkan "Semua" tidak ikut menyaring.</p>
      ${cats.map((c) => {
        const cur = activeFilters.get(c.key)?.value || '';
        return `<div class="field"><label>${c.icon} ${esc(c.label)}</label>
          <select class="input" name="${esc(c.key)}" data-label="${esc(c.label)}">
            <option value="">Semua</option>
            ${c.values.map((v) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('')}
            <option value="${EMPTY}" ${cur === EMPTY ? 'selected' : ''}>— Belum diisi —</option>
          </select></div>`;
      }).join('')}
    </form>`,
    foot: `<button class="btn btn-ghost" id="fltReset">Reset</button><button class="btn" id="fltApply">Tampilkan</button>`,
    onMount: (el, close) => {
      const f = $('#fltForm', el);
      const read = () => {
        const m = new Map();
        f.querySelectorAll('select').forEach((sel) => { if (sel.value) m.set(sel.name, { label: sel.dataset.label, value: sel.value }); });
        return m;
      };
      const preview = () => {
        const n = students.filter((s) => matchFilters(s, read())).length;
        $('#fltApply', el).textContent = `Tampilkan ${n} siswa`;
      };
      f.addEventListener('change', preview); preview();
      $('#fltReset', el).addEventListener('click', () => { f.querySelectorAll('select').forEach((s) => { s.value = ''; }); preview(); });
      $('#fltApply', el).addEventListener('click', () => {
        activeFilters.clear(); read().forEach((v, k) => activeFilters.set(k, v));
        close(); renderList();
      });
    },
  });
}

function renderList() {
  renderActiveFilters();
  const q = $('#search').value.trim().toLowerCase();
  const list = students
    .filter((s) => matchSearch(s, q) && matchFilters(s))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (!list.length) {
    $('#studentList').innerHTML = `<div class="empty"><div class="e">🔎</div><b>${students.length ? 'Tidak ada hasil' : 'Belum ada siswa'}</b>
      <p class="small">${students.length ? 'Coba kata kunci atau filter lain.' : 'Klik "Tambah Siswa" untuk membuat akun siswa.'}</p></div>`;
    $('#resultInfo').textContent = '';
    return;
  }
  $('#resultInfo').textContent = (q || activeFilters.size) ? `Menampilkan ${list.length} dari ${students.length} siswa` : '';
  $('#studentList').innerHTML = list.map((s) => {
    const r = latestReport(s);
    const g = r ? grade(average(r.skills)) : null;
    return `<div class="row">
      ${avatarHtml(s.name, '', 44)}
      <div class="info">
        <h4>${esc(s.name)}</h4>
        <div class="meta">
          <span class="badge b-blue">${esc(s.nis)}</span>
          ${fieldBadges(s)}
          ${g ? `<span class="badge ${g.cls}">${g.letter} · ${average(r.skills)}</span>` : '<span class="badge b-coral">Belum ada raport</span>'}
        </div>
      </div>
      <div class="actions">
        <button class="btn btn-sun btn-sm" data-act="reports" data-id="${s.id}">📋 Nilai (${s.reports.length})</button>
        <button class="icon-btn" title="Edit data & password" data-act="edit" data-id="${s.id}">✏️</button>
        <button class="icon-btn danger" title="Hapus akun siswa" data-act="del" data-id="${s.id}">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

function renderTeachers() {
  if (!isAdmin()) return;
  if (!teachers.length) {
    $('#teacherList').innerHTML = `<div class="empty"><div class="e">👩‍🏫</div><b>Belum ada akun guru</b><p class="small">Klik "Tambah Guru" untuk membuat akun.</p></div>`;
    return;
  }
  $('#teacherList').innerHTML = [...teachers].sort((a, b) => a.name.localeCompare(b.name)).map((t) => {
    const count = students.filter((s) => s.teacherId === t.id).length;
    return `<div class="row">
      ${avatarHtml(t.name, t.photo, 44)}
      <div class="info">
        <h4>${esc(t.name)}</h4>
        <div class="meta">
          <span class="badge b-mint">👤 ${esc(t.username)}</span>
          <span class="badge b-blue">${count} siswa</span>
        </div>
      </div>
      <div class="actions">
        <button class="icon-btn" title="Edit akun" data-t="edit" data-id="${t.id}">✏️</button>
        <button class="icon-btn danger" title="Hapus akun" data-t="del" data-id="${t.id}">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

$('#search').addEventListener('input', renderList);
$('#filterBtn').addEventListener('click', filterModal);
$('#addStudentBtn').addEventListener('click', () => studentModal());
$('#addTeacherBtn').addEventListener('click', () => teacherModal());
$('#profileBtn').addEventListener('click', () => profileModal());
$('#userChip').addEventListener('click', () => { if (me.role === 'guru') profileModal(); });
$('#skillsBtn').addEventListener('click', skillsModal);
$('#fieldsBtn').addEventListener('click', fieldsModal);
$('#excelBtn').addEventListener('click', excelModal);
$('#pdfBtn').addEventListener('click', () => (students.length ? exportModal() : toast('Belum ada data siswa.')));
$('#settingsBtn').addEventListener('click', settingsModal);
$('#adminPwBtn').addEventListener('click', adminPasswordModal);
$('#studentList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const s = students.find((x) => x.id === b.dataset.id);
  if (b.dataset.act === 'edit') studentModal(s);
  if (b.dataset.act === 'del') confirmModal(`Hapus akun siswa <b>${esc(s.name)}</b> beserta seluruh raportnya?`, async () => {
    await api('/students/' + s.id, 'DELETE'); toast('Siswa dihapus'); await load();
  });
  if (b.dataset.act === 'reports') reportsModal(s.id);
});
$('#teacherList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-t]'); if (!b) return;
  const t = teachers.find((x) => x.id === b.dataset.id);
  if (b.dataset.t === 'edit') teacherModal(t);
  if (b.dataset.t === 'del') confirmModal(`Hapus akun guru <b>${esc(t.name)}</b>? Data siswa dan nilai tidak ikut terhapus.`, async () => {
    await api('/teachers/' + t.id, 'DELETE'); toast('Akun guru dihapus'); await load();
  });
});

// ---------- Modal system ----------
function openModal({ title, body, foot = '', wide = false, onMount }) {
  const el = document.createElement('div');
  el.className = 'modal';
  el.innerHTML = `<div class="modal-backdrop"></div>
    <div class="modal-box ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
      <div class="modal-head"><h3>${title}</h3><button class="icon-btn" data-close>✕</button></div>
      <div class="modal-body">${body}</div>
      ${foot ? `<div class="modal-foot">${foot}</div>` : ''}
    </div>`;
  $('#modalRoot').appendChild(el);
  document.body.style.overflow = 'hidden';
  const close = () => { el.remove(); if (!$('#modalRoot').children.length) document.body.style.overflow = ''; };
  el.querySelectorAll('[data-close], .modal-backdrop').forEach((x) => x.addEventListener('click', close));
  bindPasswordToggles(el);
  if (onMount) onMount(el, close);
  return close;
}
function closeAllModals() { $('#modalRoot').innerHTML = ''; document.body.style.overflow = ''; }
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { const last = $('#modalRoot').lastElementChild; if (last) last.querySelector('[data-close]').click(); }
});

function confirmModal(message, onYes) {
  openModal({
    title: 'Konfirmasi',
    body: `<p>${message}</p><p class="small muted" style="margin-top:6px">Tindakan ini tidak dapat dibatalkan.</p>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-danger" id="yesBtn">Ya, Hapus</button>`,
    onMount: (el, close) => $('#yesBtn', el).addEventListener('click', async (e) => {
      e.target.disabled = true;
      try { await onYes(); close(); } catch (err) { toast(err.message); e.target.disabled = false; }
    }),
  });
}

function formError(el, msg) {
  const a = $('.alert', el); a.textContent = msg; a.classList.remove('hidden');
  $('.modal-body', el).scrollTop = 0;
}

// Info password setelah akun dibuat / direset, agar bisa diberikan ke pemilik akun
function credentialModal(title, rows) {
  openModal({
    title,
    body: `<p class="muted small" style="margin-bottom:12px">Catat dan berikan data login ini kepada pemilik akun. Password tidak bisa dilihat lagi setelah jendela ini ditutup.</p>
      <div class="notes" style="margin-top:0">${rows.map(([k, v]) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:4px 0"><span>${k}</span><b style="font-family:monospace;font-size:16px">${esc(v)}</b></div>`).join('')}</div>`,
    foot: `<button class="btn btn-ghost" id="copyCred">📋 Salin</button><button class="btn" data-close>Selesai</button>`,
    onMount: (el) => $('#copyCred', el).addEventListener('click', () => {
      navigator.clipboard?.writeText(rows.map(([k, v]) => `${k}: ${v}`).join('\n')).then(() => toast('Disalin ✅'), () => toast('Gagal menyalin'));
    }),
  });
}

const passwordField = (name, required, hint) => `
  <div class="field"><label>${required ? 'Password *' : 'Password Baru'}</label>
    <div class="pw-wrap">
      <input class="input" name="${name}" type="text" ${required ? 'required' : ''} placeholder="${required ? 'Password' : 'Kosongkan jika tidak diubah'}" autocomplete="new-password">
      <button type="button" class="icon-btn" data-gen title="Buat password acak">🎲</button>
    </div>
    <div class="pw-note">${hint}</div>
  </div>`;

// Password siswa yang sedang dipakai (hanya terlihat oleh admin/guru)
function currentPasswordBox(s) {
  if (!s.password) return `<div class="cur-pw unknown"><span>🔑 Password saat ini</span>
    <small>Tidak tersimpan (akun dibuat sebelum fitur ini). Isi <b>Password Baru</b> di bawah untuk mereset, setelah itu password akan selalu terlihat di sini.</small></div>`;
  return `<div class="cur-pw"><span>🔑 Password saat ini</span>
    <div class="cur-pw-row"><b class="cur-pw-val" data-pw="${esc(s.password)}">${'•'.repeat(Math.max(4, s.password.length))}</b>
      <button type="button" class="icon-btn" data-showpw title="Tampilkan / sembunyikan">👁️</button>
      <button type="button" class="icon-btn" data-copypw title="Salin password">📋</button></div></div>`;
}
function bindCurrentPassword(el) {
  const v = $('.cur-pw-val', el); if (!v) return;
  const masked = v.textContent;
  $('[data-showpw]', el).addEventListener('click', () => { v.textContent = v.textContent === masked ? v.dataset.pw : masked; });
  $('[data-copypw]', el).addEventListener('click', () => navigator.clipboard?.writeText(v.dataset.pw).then(() => toast('Password disalin ✅'), () => toast('Gagal menyalin')));
}

// ---------- Student account form ----------
function studentModal(s) {
  const isEdit = !!s; s = s || { teacherId: isAdmin() ? '' : me.id };
  const legacy = isEdit && !s.teacherId && s.teacher; // nama guru lama yang belum punya akun
  const teacherOpts = `<option value="">— Tanpa guru —</option>`
    + (legacy ? `<option value="__keep" selected>${esc(s.teacher)} (tanpa akun)</option>` : '')
    + [...teachers].sort((a, b) => a.name.localeCompare(b.name)).map((t) => `<option value="${t.id}" ${t.id === s.teacherId ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
  openModal({
    title: isEdit ? '✏️ Edit Akun Siswa' : '➕ Buat Akun Siswa',
    body: `<form id="sForm">
      <div class="alert alert-error hidden"></div>
      <div class="field"><label>Nama Lengkap *</label><input class="input" name="name" required value="${esc(s.name)}" placeholder="Nama siswa"></div>
      ${isEdit ? currentPasswordBox(s) : ''}
      <div class="grid-2">
        <div class="field"><label>NIS (username siswa) *</label><input class="input" name="nis" required value="${esc(s.nis)}" placeholder="EN003" style="text-transform:uppercase"></div>
        <div>${passwordField('password', !isEdit, isEdit ? 'Isi hanya jika ingin mereset password siswa.' : 'Minimal 4 karakter.')}</div>
      </div>
      <div class="section-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span>🏷️ Kategori</span><span style="text-transform:none;letter-spacing:0;font-weight:600">Isi</span>
      </div>
      <div id="fieldBox"></div>
      <div class="field"><label>Guru Pengajar</label><select class="input" name="teacherId">${teacherOpts}</select>
        <div class="pw-note">Siswa bisa membuka profil guru ini dari halaman raport.</div></div>
    </form>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn" id="saveBtn">Simpan</button>`,
    onMount: (el, close) => {
      const f = $('#sForm', el);
      $('[data-gen]', el).addEventListener('click', () => { f.elements.password.value = randomPassword(6); });
      bindCurrentPassword(el);
      if (!isEdit) f.elements.password.value = randomPassword(6);
      const startFields = isEdit ? (s.fields || []) : (settings.studentFields || []).map((name) => ({ name, value: '' }));
      const fields = fieldEditor($('#fieldBox', el), startFields, true);
      const submit = async () => {
        const bad = fields.validate();
        if (bad) return formError(el, bad);
        if (!f.reportValidity()) return;
        const data = Object.fromEntries(new FormData(f));
        delete data.fieldName; delete data.fieldValue;
        data.fields = fields.values();
        $('#saveBtn', el).disabled = true;
        try {
          const saved = await api(isEdit ? '/students/' + s.id : '/students', isEdit ? 'PUT' : 'POST', data);
          close(); await load();
          if (data.password) credentialModal(isEdit ? '🔑 Password Siswa Direset' : '🎉 Akun Siswa Dibuat', [['Nama', saved.name], ['NIS', saved.nis], ['Password', data.password]]);
          else toast('Data siswa diperbarui ✅');
        } catch (err) { formError(el, err.message); $('#saveBtn', el).disabled = false; }
      };
      $('#saveBtn', el).addEventListener('click', submit);
      f.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
      f.elements['name'].focus();
    },
  });
}

// ---------- Editor kategori siswa (nama + isi) ----------
const FIELD_ICONS = { level: '⭐', kelas: '🏫', class: '🏫', sekolah: '🎒', school: '🎒', umur: '🎂', usia: '🎂', 'tanggal lahir': '🎂',
  telepon: '📞', 'no. hp': '📞', hp: '📞', whatsapp: '📞', 'orang tua': '👪', ortu: '👪', alamat: '🏠', jadwal: '🗓️', email: '✉️', gender: '🚻', 'jenis kelamin': '🚻' };
function fieldIcon(name) {
  const k = String(name || '').trim().toLowerCase();
  return FIELD_ICONS[k] || Object.entries(FIELD_ICONS).find(([x]) => k.includes(x))?.[1] || '🏷️';
}
// Saran isi: nilai yang pernah dipakai siswa lain untuk kategori yang sama (+ daftar level standar)
function fieldSuggestions(name) {
  const k = String(name || '').trim().toLowerCase();
  const used = students.flatMap((st) => (st.fields || []).filter((x) => x.name.toLowerCase() === k).map((x) => x.value)).filter(Boolean);
  return [...new Set([...(k === 'level' ? LEVELS : []), ...used])];
}
let fieldListSeq = 0;
function fieldEditor(box, items, withValue) {
  const list = document.createElement('div');
  list.className = 'skill-rows';
  const addBtn = document.createElement('button');
  addBtn.type = 'button'; addBtn.className = 'btn btn-ghost btn-sm skill-add'; addBtn.textContent = '＋ Tambah Kategori';
  box.append(list, addBtn);
  const refresh = () => {
    [...list.children].forEach((row) => {
      const name = $('.sk-name', row).value;
      $('.sk-ic', row).textContent = fieldIcon(name);
      const dl = $('datalist', row);
      if (dl && dl.dataset.for !== name) {
        dl.dataset.for = name;
        dl.innerHTML = fieldSuggestions(name).map((v) => `<option value="${esc(v)}">`).join('');
      }
    });
    $('.skill-empty', box)?.remove();
    if (!list.children.length) list.insertAdjacentHTML('afterend', '<p class="small muted skill-empty" style="margin:4px 0 10px">Belum ada kategori. Klik "Tambah Kategori".</p>');
    addBtn.disabled = list.children.length >= 15;
  };
  const addRow = (it = { name: '', value: '' }, focus) => {
    const row = document.createElement('div');
    const dlId = 'fdl' + (++fieldListSeq);
    row.className = 'skill-row field-row' + (withValue ? '' : ' no-score');
    row.innerHTML = `<span class="sk-ic" style="background:var(--bg)"></span>
      <input class="input sk-name" name="fieldName" maxlength="30" placeholder="Nama kategori" value="${esc(it.name)}" aria-label="Nama kategori">
      ${withValue ? `<input class="input sk-val" name="fieldValue" maxlength="100" placeholder="Isi" value="${esc(it.value)}" list="${dlId}" aria-label="Isi kategori"><datalist id="${dlId}"></datalist>` : ''}
      <button type="button" class="icon-btn danger sk-del" title="Hapus kategori">🗑️</button>`;
    $('.sk-del', row).addEventListener('click', () => { row.remove(); refresh(); });
    $('.sk-name', row).addEventListener('input', refresh);
    list.appendChild(row);
    refresh();
    if (focus) $('.sk-name', row).focus();
  };
  items.forEach((it) => addRow(it));
  addBtn.addEventListener('click', () => addRow(undefined, true));
  refresh();
  return {
    values: () => [...list.children].map((row) => ({ name: $('.sk-name', row).value.trim(), value: withValue ? $('.sk-val', row).value.trim() : '' })),
    validate: () => {
      const names = [...list.children].map((row) => $('.sk-name', row).value.trim().toLowerCase());
      if (names.some((v) => !v)) return 'Nama kategori tidak boleh kosong (hapus baris yang tidak dipakai).';
      if (new Set(names).size !== names.length) return 'Ada nama kategori yang sama (duplikat).';
      return null;
    },
  };
}

// Daftar kategori default untuk akun siswa baru
function fieldsModal() {
  openModal({
    title: '🏷️ Kategori Data Siswa',
    body: `<div class="alert alert-error hidden"></div>
      <p class="small muted" style="margin-bottom:14px">Kategori ini muncul otomatis saat membuat akun siswa baru (contoh: Level, Kelas, Sekolah, No. HP Orang Tua). Akun siswa yang sudah ada tidak berubah, tetapi kategorinya tetap bisa ditambah/dihapus lewat tombol ✏️ di masing-masing siswa.</p>
      <div id="defFieldBox"></div>
      <p class="pw-note">Kategori bernama <b>Level</b> dan <b>Kelas</b> dipakai untuk filter dan PDF.</p>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn" id="saveFd">Simpan</button>`,
    onMount: (el, close) => {
      const ed = fieldEditor($('#defFieldBox', el), (settings.studentFields || []).map((name) => ({ name })), false);
      $('#saveFd', el).addEventListener('click', async () => {
        const bad = ed.validate();
        if (bad) return formError(el, bad);
        try {
          await api('/student-fields', 'PUT', { fields: ed.values().map((x) => x.name) });
          toast('Kategori disimpan ✅'); close(); await load();
        } catch (err) { formError(el, err.message); }
      });
    },
  });
}

// ---------- Teacher account form (admin) ----------
function teacherModal(t) {
  const isEdit = !!t; t = t || {};
  openModal({
    title: isEdit ? '✏️ Edit Akun Guru' : '➕ Buat Akun Guru',
    body: `<form id="tForm">
      <div class="alert alert-error hidden"></div>
      <div class="field"><label>Nama Guru *</label><input class="input" name="name" required value="${esc(t.name)}" placeholder="Mr. / Ms. ..."></div>
      <div class="field"><label>Username *</label><input class="input" name="username" required value="${esc(t.username)}" placeholder="contoh: linda" autocapitalize="none" style="text-transform:lowercase"></div>
      ${passwordField('password', !isEdit, isEdit ? 'Isi hanya jika ingin mereset password guru.' : 'Minimal 6 karakter.')}
    </form>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn" id="saveT">Simpan</button>`,
    onMount: (el, close) => {
      const f = $('#tForm', el);
      $('[data-gen]', el).addEventListener('click', () => { f.elements.password.value = randomPassword(8); });
      if (!isEdit) f.elements.password.value = randomPassword(8);
      const submit = async () => {
        if (!f.reportValidity()) return;
        const data = Object.fromEntries(new FormData(f));
        data.username = data.username.trim().toLowerCase();
        $('#saveT', el).disabled = true;
        try {
          const saved = await api(isEdit ? '/teachers/' + t.id : '/teachers', isEdit ? 'PUT' : 'POST', data);
          close(); await load(); showTab('teachers');
          if (data.password) credentialModal(isEdit ? '🔑 Password Guru Direset' : '🎉 Akun Guru Dibuat', [['Nama', saved.name], ['Username', saved.username], ['Password', data.password]]);
          else toast('Akun guru diperbarui ✅');
        } catch (err) { formError(el, err.message); $('#saveT', el).disabled = false; }
      };
      $('#saveT', el).addEventListener('click', submit);
      f.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
      f.elements['name'].focus();
    },
  });
}

// ---------- Reports list ----------
function reportsModal(studentId) {
  const s = students.find((x) => x.id === studentId);
  const reports = [...s.reports].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const items = reports.length ? reports.map((r) => {
    const avg = average(r.skills), g = grade(avg);
    return `<div class="report-item">
      <div class="avatar" style="width:40px;height:40px;background:${g.color}1f;color:${g.color}">${g.letter}</div>
      <div class="info"><b>${esc(r.period)}</b><span class="small muted">Rata-rata ${avg} · ${formatDate(r.date)}${r.updatedBy ? ` · oleh ${esc(r.updatedBy)}` : ''}</span></div>
      <button class="icon-btn" title="Lihat" data-r="view" data-id="${r.id}">👁️</button>
      <button class="icon-btn" title="Edit nilai" data-r="edit" data-id="${r.id}">✏️</button>
      <button class="icon-btn danger" title="Hapus" data-r="del" data-id="${r.id}">🗑️</button>
    </div>`;
  }).join('') : `<div class="empty"><div class="e">📭</div><b>Belum ada raport</b><p class="small">Tambahkan nilai raport pertama untuk siswa ini.</p></div>`;

  openModal({
    title: `📋 Nilai — ${esc(s.name)}`,
    body: `<div class="small muted" style="margin-bottom:12px">NIS <b>${esc(s.nis)}</b>${s.className ? ` · ${esc(s.className)}` : ''}${s.teacher ? ` · ${esc(s.teacher)}` : ''}</div>${items}`,
    foot: `<button class="btn btn-ghost" data-close>Tutup</button><button class="btn" id="addRep">＋ Input Nilai</button>`,
    onMount: (el, close) => {
      $('#addRep', el).addEventListener('click', () => { close(); reportForm(s); });
      $('.modal-body', el).addEventListener('click', (e) => {
        const b = e.target.closest('[data-r]'); if (!b) return;
        const r = s.reports.find((x) => x.id === b.dataset.id);
        if (b.dataset.r === 'view') previewModal(s, r);
        if (b.dataset.r === 'edit') { close(); reportForm(s, r); }
        if (b.dataset.r === 'del') confirmModal(`Hapus raport <b>${esc(r.period)}</b>?`, async () => {
          await api(`/students/${s.id}/reports/${r.id}`, 'DELETE');
          toast('Raport dihapus'); close(); await load(); reportsModal(s.id);
        });
      });
    },
  });
}

function previewModal(s, r) {
  openModal({
    title: `👁️ Pratinjau — ${esc(r.period)}`, wide: true,
    body: `<div style="background:var(--bg);margin:-20px;padding:16px">${renderReport(s, r, settings)}</div>`,
    onMount: (el) => animateBars(el),
  });
}

// ---------- Editor baris keterampilan (dipakai form nilai & daftar default) ----------
// items: [{ name, score }]; withScore: tampilkan kolom nilai
function skillEditor(box, items, withScore, onChange = () => {}) {
  const list = document.createElement('div');
  list.className = 'skill-rows';
  const addBtn = document.createElement('button');
  addBtn.type = 'button'; addBtn.className = 'btn btn-ghost btn-sm skill-add'; addBtn.textContent = '＋ Tambah Keterampilan';
  box.append(list, addBtn);

  const refresh = () => {
    [...list.children].forEach((row, i) => {
      const name = $('.sk-name', row).value;
      const m = skillMeta(name, i);
      const ic = $('.sk-ic', row); ic.textContent = m.icon; ic.style.background = m.soft;
    });
    $('.skill-empty', box)?.remove();
    if (!list.children.length) list.insertAdjacentHTML('afterend', '<p class="small muted skill-empty" style="margin:4px 0 10px">Belum ada keterampilan. Klik "Tambah Keterampilan".</p>');
    addBtn.disabled = list.children.length >= 20;
    onChange();
  };
  const addRow = (it = { name: '', score: '' }, focus) => {
    const row = document.createElement('div');
    row.className = 'skill-row' + (withScore ? '' : ' no-score');
    row.innerHTML = `<span class="sk-ic"></span>
      <input class="input sk-name" required maxlength="40" placeholder="Nama keterampilan" value="${esc(it.name)}" aria-label="Nama keterampilan">
      ${withScore ? `<input class="input sk-score" type="number" min="0" max="100" inputmode="numeric" required placeholder="0-100" value="${esc(it.score ?? '')}" aria-label="Nilai">` : ''}
      <button type="button" class="icon-btn danger sk-del" title="Hapus keterampilan">🗑️</button>`;
    $('.sk-del', row).addEventListener('click', () => { row.remove(); refresh(); });
    row.addEventListener('input', refresh);
    list.appendChild(row);
    refresh();
    if (focus) $('.sk-name', row).focus();
  };
  items.forEach((it) => addRow(it));
  addBtn.addEventListener('click', () => addRow(undefined, true));
  refresh();

  return {
    values: () => [...list.children].map((row) => ({
      name: $('.sk-name', row).value.trim(),
      score: withScore ? Number($('.sk-score', row).value) || 0 : undefined,
    })),
    validate: () => {
      const vals = [...list.children].map((row) => $('.sk-name', row).value.trim().toLowerCase());
      if (!vals.length) return 'Minimal harus ada 1 keterampilan.';
      if (vals.some((v) => !v)) return 'Nama keterampilan tidak boleh kosong.';
      if (new Set(vals).size !== vals.length) return 'Ada nama keterampilan yang sama (duplikat).';
      return null;
    },
  };
}

// ---------- Report (nilai) form ----------
function reportForm(s, r) {
  const isEdit = !!r;
  r = r || {
    period: '', date: new Date().toISOString().slice(0, 10), attendance: '', notes: '',
    skills: (settings.skills || []).map((name) => ({ name, score: '' })),
  };
  openModal({
    title: isEdit ? '✏️ Edit Nilai Raport' : '➕ Input Nilai Raport',
    body: `<form id="rForm" novalidate>
      <div class="alert alert-error hidden"></div>
      <div class="small muted" style="margin-bottom:14px">Siswa: <b>${esc(s.name)}</b> (${esc(s.nis)})</div>
      <div class="grid-2">
        <div class="field"><label>Periode *</label><input class="input" name="period" required value="${esc(r.period)}" placeholder="Term 1 - 2026" list="periodList"></div>
        <div class="field"><label>Tanggal Terbit</label><input class="input" type="date" name="date" value="${esc(r.date)}"></div>
      </div>
      <datalist id="periodList">${[...new Set(students.flatMap((x) => x.reports.map((y) => y.period)))].map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
      <div class="section-title" style="display:flex;justify-content:space-between;align-items:center">
        <span>Nilai Keterampilan</span><span style="text-transform:none;letter-spacing:0;font-weight:600">Nilai</span>
      </div>
      <div id="skillBox"></div>
      <div class="field" style="margin-top:14px"><label>📅 Kehadiran (%)</label><input class="input" type="number" min="0" max="100" name="attendance" value="${r.attendance ?? ''}" placeholder="0-100"></div>
      <div id="livePreview" style="display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:12px;background:var(--bg);margin-bottom:14px;flex-wrap:wrap"></div>
      <div class="field"><label>💡 Catatan Pengajar</label><textarea class="input" name="notes" placeholder="Tuliskan perkembangan dan saran untuk siswa...">${esc(r.notes)}</textarea></div>
    </form>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn" id="saveRep">Simpan Nilai</button>`,
    onMount: (el, close) => {
      const f = $('#rForm', el);
      const live = () => {
        if (!editor) return;
        const avg = average(editor.values()), g = grade(avg);
        $('#livePreview', el).innerHTML = `<span class="small muted" style="font-weight:600">Rata-rata:</span><b style="font-size:18px">${avg}</b><span class="badge ${g.cls}">${g.letter} · ${g.label}</span>`;
      };
      let editor = null;
      editor = skillEditor($('#skillBox', el), r.skills || [], true, live);
      live();
      const collect = () => {
        const fd = Object.fromEntries(new FormData(f));
        return { period: fd.period, date: fd.date, attendance: Number(fd.attendance) || 0, notes: fd.notes, skills: editor.values() };
      };
      const submit = async () => {
        const bad = editor.validate();
        if (bad) return formError(el, bad);
        if (!f.reportValidity()) return;
        $('#saveRep', el).disabled = true;
        try {
          await api(`/students/${s.id}/reports${isEdit ? '/' + r.id : ''}`, isEdit ? 'PUT' : 'POST', collect());
          toast(isEdit ? 'Nilai diperbarui ✅' : 'Nilai disimpan 🎉');
          close(); await load(); reportsModal(s.id);
        } catch (err) { formError(el, err.message); $('#saveRep', el).disabled = false; }
      };
      $('#saveRep', el).addEventListener('click', submit);
      f.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    },
  });
}

// ---------- Daftar keterampilan default (admin + guru) ----------
function skillsModal() {
  openModal({
    title: '🧩 Daftar Keterampilan',
    body: `<div class="alert alert-error hidden"></div>
      <p class="small muted" style="margin-bottom:14px">Daftar ini dipakai otomatis setiap kali input nilai raport baru. Raport yang sudah tersimpan tidak berubah, dan setiap raport tetap bisa disesuaikan saat diisi.</p>
      <div id="defSkillBox"></div>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn" id="saveSk">Simpan</button>`,
    onMount: (el, close) => {
      const editor = skillEditor($('#defSkillBox', el), (settings.skills || []).map((name) => ({ name })), false);
      $('#saveSk', el).addEventListener('click', async () => {
        const bad = editor.validate();
        if (bad) return formError(el, bad);
        try {
          await api('/skills', 'PUT', { skills: editor.values().map((x) => x.name) });
          toast('Daftar keterampilan disimpan ✅'); close(); await load();
        } catch (err) { formError(el, err.message); }
      });
    },
  });
}

// ---------- Settings (admin) ----------
function settingsModal() {
  let logo; // undefined = tidak berubah, null = hapus, string = logo baru (data URL)
  const preview = (src) => src
    ? `<div class="logo-preview has-img"><img src="${src}" alt="Logo"></div>`
    : '<div class="logo-preview">📘</div>';
  openModal({
    title: '⚙️ Pengaturan Lembaga',
    body: `<form id="stForm">
      <div class="alert alert-error hidden"></div>
      <div class="field"><label>Logo Lembaga</label>
        <div class="photo-edit" style="margin-bottom:6px">
          <span id="logoPrev">${preview(logoUrl(settings))}</span>
          <div class="btns">
            <label class="btn btn-ghost btn-sm file-btn">🖼️ ${settings.logo ? 'Ganti Logo' : 'Upload Logo'}<input type="file" id="logoFile" accept="image/png,image/jpeg,image/webp" hidden></label>
            <button type="button" class="btn btn-ghost btn-sm ${settings.logo ? '' : 'hidden'}" id="logoDel">🗑️ Hapus</button>
          </div>
        </div>
        <div class="pw-note">PNG dengan latar transparan paling bagus. Tampil di samping nama lembaga di halaman login, akun siswa, akun guru, dan raport cetak.</div>
      </div>
      <div class="field"><label>Nama Lembaga Kursus</label><input class="input" name="schoolName" value="${esc(settings.schoolName)}"></div>
      <div class="field"><label>Alamat</label><input class="input" name="address" value="${esc(settings.address)}"></div>
      <div class="field"><label>Nama Kepala / Direktur</label><input class="input" name="headmaster" value="${esc(settings.headmaster)}"></div>
      <p class="small muted">Informasi ini tampil di kop raport saat dicetak.</p>
    </form>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn" id="saveSt">Simpan</button>`,
    onMount: (el, close) => {
      $('#logoFile', el).addEventListener('change', async (e) => {
        const file = e.target.files[0]; e.target.value = '';
        if (!file) return;
        try {
          logo = await resizeLogo(file);
          $('#logoPrev', el).innerHTML = preview(logo);
          $('#logoDel', el).classList.remove('hidden');
        } catch (err) { formError(el, err.message); }
      });
      $('#logoDel', el).addEventListener('click', () => {
        logo = null;
        $('#logoPrev', el).innerHTML = preview('');
        $('#logoDel', el).classList.add('hidden');
      });
      $('#saveSt', el).addEventListener('click', async (e) => {
        e.target.disabled = true;
        try {
          if (logo !== undefined) await api('/logo', 'PUT', { logo });
          await api('/settings', 'PUT', Object.fromEntries(new FormData($('#stForm', el))));
          toast('Pengaturan disimpan ✅'); close(); await load();
        } catch (err) { formError(el, err.message); e.target.disabled = false; }
      });
    },
  });
}

// ---------- Ganti password admin ----------
function adminPasswordModal() {
  const pw = (name, label, ph) => `<div class="field"><label>${label}</label>
    <div class="pw-wrap"><input class="input" name="${name}" type="password" required placeholder="${ph}" autocomplete="${name === 'currentPassword' ? 'current-password' : 'new-password'}">
      <button type="button" class="icon-btn pw-toggle" data-pw-toggle title="Tampilkan password">👁️</button></div></div>`;
  openModal({
    title: '🔑 Ganti Password Admin',
    body: `<form id="apForm">
      <div class="alert alert-error hidden"></div>
      ${pw('currentPassword', 'Password Lama *', 'Password admin saat ini')}
      ${pw('newPassword', 'Password Baru *', 'Minimal 8 karakter')}
      ${pw('confirmPassword', 'Ulangi Password Baru *', 'Ketik ulang password baru')}
      <p class="small muted">Setelah diganti, admin yang login di perangkat lain akan otomatis keluar. Simpan password baru di tempat aman.</p>
    </form>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn" id="saveAp">Simpan Password</button>`,
    onMount: (el, close) => {
      const f = $('#apForm', el);
      f.addEventListener('submit', (e) => e.preventDefault());
      $('#saveAp', el).addEventListener('click', async (e) => {
        const d = Object.fromEntries(new FormData(f));
        if (!d.currentPassword || !d.newPassword) return formError(el, 'Semua kolom wajib diisi.');
        if (d.newPassword.length < 8) return formError(el, 'Password baru minimal 8 karakter.');
        if (d.newPassword !== d.confirmPassword) return formError(el, 'Ulangi password baru tidak sama.');
        e.target.disabled = true;
        try {
          await api('/admin-password', 'PUT', { currentPassword: d.currentPassword, newPassword: d.newPassword });
          toast('Password admin berhasil diganti ✅'); close();
        } catch (err) { formError(el, err.message); e.target.disabled = false; }
      });
    },
  });
}

// ---------- Edit profil guru ----------
function profileModal() {
  let photo; // undefined = tidak berubah, null = hapus, string = foto baru (data URL)
  openModal({
    title: '👤 Edit Profil',
    body: `<form id="pForm">
      <div class="alert alert-error hidden"></div>
      <div class="photo-edit">
        <span id="pAvatar">${avatarHtml(me.name, me.photo, 96)}</span>
        <div>
          <div style="font-weight:700;margin-bottom:8px">Foto Profil</div>
          <div class="btns">
            <label class="btn btn-sun btn-sm" style="cursor:pointer">📷 Pilih Foto<input type="file" accept="image/*" id="pFile" hidden></label>
            <button type="button" class="btn btn-danger btn-sm ${me.photo ? '' : 'hidden'}" id="pRemove">Hapus</button>
          </div>
          <div class="pw-note">JPG/PNG, otomatis dipotong persegi.</div>
        </div>
      </div>
      <div class="field"><label>Nama Tampilan *</label><input class="input" name="name" required maxlength="100" value="${esc(me.name)}" placeholder="Mr. / Ms. ..."></div>
      <div class="field"><label>Bio</label><textarea class="input" name="bio" maxlength="500" rows="4" placeholder="Ceritakan sedikit tentang Anda: pengalaman mengajar, keahlian, hobi...">${esc(me.bio)}</textarea></div>
      <div class="count-hint"><span id="bioCount">0</span>/500</div>
      <details class="pw-section">
        <summary>🔒 Ganti Password (opsional)</summary>
        <div class="field"><label>Password Lama</label>
          <div class="pw-wrap"><input class="input" type="password" name="currentPassword" autocomplete="current-password"><button type="button" class="pw-toggle" aria-label="Tampilkan password">👁️</button></div></div>
        <div class="field" style="margin-bottom:0"><label>Password Baru</label>
          <div class="pw-wrap"><input class="input" type="password" name="newPassword" minlength="6" placeholder="Minimal 6 karakter" autocomplete="new-password"><button type="button" class="pw-toggle" aria-label="Tampilkan password">👁️</button></div></div>
      </details>
      <p class="small" style="margin-top:14px"><a href="/guru?id=${encodeURIComponent(me.id)}" target="_blank" rel="noopener" style="color:var(--primary);font-weight:700">Lihat profil saya seperti yang dilihat siswa ↗</a></p>
    </form>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn" id="saveP">Simpan Profil</button>`,
    onMount: (el, close) => {
      const f = $('#pForm', el);
      const bio = f.elements.bio, count = () => { $('#bioCount', el).textContent = bio.value.length; };
      bio.addEventListener('input', count); count();
      const preview = (src) => {
        $('#pAvatar', el).innerHTML = src
          ? `<img class="avatar avatar-img" src="${src}" alt="" style="width:96px;height:96px">`
          : avatarHtml(f.elements.name.value || me.name, '', 96);
        $('#pRemove', el).classList.toggle('hidden', !src);
      };
      $('#pFile', el).addEventListener('change', async (e) => {
        const file = e.target.files[0]; e.target.value = '';
        if (!file) return;
        try { photo = await resizeImage(file, 400); preview(photo); }
        catch (err) { formError(el, err.message); }
      });
      $('#pRemove', el).addEventListener('click', () => { photo = null; preview(''); });
      const submit = async () => {
        if (!f.reportValidity()) return;
        const fd = Object.fromEntries(new FormData(f));
        if (fd.newPassword && !fd.currentPassword) return formError(el, 'Isi password lama untuk mengganti password.');
        const body = { name: fd.name, bio: fd.bio, currentPassword: fd.currentPassword, newPassword: fd.newPassword };
        if (photo !== undefined) body.photo = photo;
        $('#saveP', el).disabled = true;
        try {
          await api('/profile', 'PUT', body);
          close(); await load();
          toast(fd.newPassword ? 'Profil & password diperbarui ✅' : 'Profil diperbarui ✅');
        } catch (err) { formError(el, err.message); $('#saveP', el).disabled = false; }
      };
      $('#saveP', el).addEventListener('click', submit);
      f.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    },
  });
}

// ---------- Start ----------
if (token) enter().catch(() => logout(true));
