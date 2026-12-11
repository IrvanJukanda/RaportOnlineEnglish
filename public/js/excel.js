// Export semua data siswa + nilai semua periode ke Excel, dan import kembali (backup / pengisian massal).
// Memakai SheetJS yang dimuat dari CDN saat dibutuhkan.
const XLSX_SRC = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
let xlsxPromise = null;
function loadXlsx() {
  if (window.XLSX?.utils) return Promise.resolve();
  if (!xlsxPromise) {
    xlsxPromise = new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = XLSX_SRC; sc.onload = resolve;
      sc.onerror = () => reject(new Error('Gagal memuat modul Excel. Pastikan perangkat terhubung ke internet.'));
      document.head.appendChild(sc);
    }).catch((e) => { xlsxPromise = null; throw e; });
  }
  return xlsxPromise;
}

// Kolom tetap. Kolom lain di sheet Siswa = kategori, di sheet Nilai = keterampilan.
const COL = {
  nis: 'NIS', name: 'Nama', teacher: 'Guru Pengajar', count: 'Jumlah Raport', password: 'Password Baru',
  period: 'Periode', date: 'Tanggal', attendance: 'Kehadiran (%)', avg: 'Rata-rata', grade: 'Grade', notes: 'Catatan', by: 'Diisi Oleh',
};
const STUDENT_FIXED = [COL.nis, COL.name, COL.teacher, COL.count, COL.password];
const REPORT_FIXED = [COL.nis, COL.name, COL.period, COL.date, COL.attendance, COL.avg, COL.grade, COL.notes, COL.by];
const norm = (v) => String(v ?? '').trim().toLowerCase();
const uniq = (list) => { const seen = new Set(); return list.filter((x) => x && !seen.has(norm(x)) && seen.add(norm(x))); };

// ---------- Export ----------
function buildWorkbook() {
  const fieldNames = uniq([...(settings.studentFields || []), ...students.flatMap((s) => (s.fields || []).map((f) => f.name))])
    .filter((n) => !STUDENT_FIXED.some((c) => norm(c) === norm(n)));
  const skillNames = uniq([...(settings.skills || []), ...students.flatMap((s) => s.reports.flatMap((r) => r.skills.map((k) => k.name)))])
    .filter((n) => !REPORT_FIXED.some((c) => norm(c) === norm(n)));
  const sorted = [...students].sort((a, b) => a.nis.localeCompare(b.nis, 'id', { numeric: true }));

  const sHead = [COL.nis, COL.name, COL.teacher, ...fieldNames, COL.count, COL.password];
  const sRows = sorted.map((s) => {
    const fv = (n) => (s.fields || []).find((f) => norm(f.name) === norm(n))?.value || '';
    return [s.nis, s.name, s.teacher || '', ...fieldNames.map(fv), s.reports.length, ''];
  });

  const rHead = [COL.nis, COL.name, COL.period, COL.date, ...skillNames, COL.attendance, COL.avg, COL.grade, COL.notes, COL.by];
  const rRows = [];
  for (const s of sorted) {
    const reps = [...s.reports].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    for (const r of reps) {
      const score = (n) => { const k = r.skills.find((x) => norm(x.name) === norm(n)); return k ? Number(k.score) : ''; };
      const avg = average(r.skills);
      rRows.push([s.nis, s.name, r.period, r.date || '', ...skillNames.map(score), Number(r.attendance) || 0,
        Math.round(avg * 10) / 10, grade(avg, s).letter, r.notes || '', r.updatedBy || '']);
    }
  }

  const info = [
    ['Raport Online - Backup Data'],
    ['Lembaga', settings.schoolName || ''],
    ['Diekspor', new Date().toLocaleString('id-ID')],
    ['Oleh', me?.name || ''],
    ['Jumlah siswa', students.length],
    ['Jumlah raport', rRows.length],
    [],
    ['CARA MEMAKAI FILE INI UNTUK IMPORT'],
    ['1', 'Sheet "Siswa": 1 baris = 1 siswa. NIS dipakai sebagai kunci (jangan diubah untuk siswa lama).'],
    ['2', 'Kolom di antara "Guru Pengajar" dan "Jumlah Raport" adalah kategori (Level, Kelas, dll). Boleh tambah kolom kategori baru.'],
    ['3', 'Sheet "Nilai": 1 baris = 1 raport (1 siswa, 1 periode). Kolom di antara "Tanggal" dan "Kehadiran (%)" adalah keterampilan, nilai 0-100.'],
    ['4', 'Sel nilai keterampilan yang kosong = keterampilan itu tidak dimasukkan ke raport.'],
    ['5', 'Kolom Rata-rata, Grade, Jumlah Raport, dan Diisi Oleh hanya informasi, diabaikan saat import.'],
    ['6', '"Password Baru": isi hanya jika ingin mengganti password. Siswa baru tanpa password akan dibuatkan password acak.'],
    ['7', 'Import tidak menghapus siswa / nilai yang tidak ada di file. Data dengan NIS + Periode yang sama akan diperbarui.'],
    ['8', 'Guru Pengajar dicocokkan dengan nama akun guru. Jika tidak ada akun dengan nama itu, nama disimpan sebagai teks.'],
  ];

  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet([sHead, ...sRows]);
  ws1['!cols'] = sHead.map((h) => ({ wch: h === COL.name ? 26 : Math.max(10, h.length + 4) }));
  const ws2 = XLSX.utils.aoa_to_sheet([rHead, ...rRows]);
  ws2['!cols'] = rHead.map((h) => ({ wch: h === COL.notes ? 40 : h === COL.name ? 24 : Math.max(9, h.length + 3) }));
  const ws3 = XLSX.utils.aoa_to_sheet(info);
  ws3['!cols'] = [{ wch: 16 }, { wch: 110 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'Siswa');
  XLSX.utils.book_append_sheet(wb, ws2, 'Nilai');
  XLSX.utils.book_append_sheet(wb, ws3, 'Info');
  return { wb, studentCount: sRows.length, reportCount: rRows.length };
}

async function exportExcel() {
  await loadXlsx();
  const { wb, studentCount, reportCount } = buildWorkbook();
  const stamp = new Date().toISOString().slice(0, 10);
  const school = String(settings.schoolName || 'Raport').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'Raport';
  XLSX.writeFile(wb, `Backup_${school}_${stamp}.xlsx`, { compression: true });
  return { studentCount, reportCount };
}

// ---------- Import ----------
function cellText(v) {
  if (v instanceof Date) {
    const d = new Date(v.getTime() - v.getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 10);
  }
  return String(v ?? '').trim();
}
function findSheet(wb, name, index) {
  const hit = wb.SheetNames.find((n) => norm(n) === norm(name));
  return wb.Sheets[hit || wb.SheetNames[index]];
}
function sheetRows(ws) {
  if (!ws) return { head: [], rows: [] };
  const all = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
  const head = (all[0] || []).map(cellText);
  // Nomor baris Excel: header di baris 1, data mulai baris 2
  const rows = all.slice(1).map((cells, i) => ({ row: i + 2, cells })).filter((r) => r.cells.some((c) => cellText(c) !== ''));
  return { head, rows };
}

// Hasil: { students: [...], warnings: [...] } dalam format yang diterima /api/admin/import
function parseWorkbook(wb) {
  const warnings = [];
  const S = sheetRows(findSheet(wb, 'Siswa', 0));
  const R = sheetRows(findSheet(wb, 'Nilai', 1));
  const idx = (head, name) => head.findIndex((h) => norm(h) === norm(name));

  if (idx(S.head, COL.nis) < 0 || idx(S.head, COL.name) < 0) {
    throw new Error('Sheet "Siswa" harus punya kolom "NIS" dan "Nama". Gunakan file hasil Export Excel sebagai contoh.');
  }
  const sFixed = new Set(STUDENT_FIXED.map(norm));
  const fieldCols = S.head.map((h, i) => ({ h, i })).filter(({ h }) => h && !sFixed.has(norm(h)));
  const si = { nis: idx(S.head, COL.nis), name: idx(S.head, COL.name), teacher: idx(S.head, COL.teacher), password: idx(S.head, COL.password) };

  const byNis = new Map();
  const list = [];
  for (const { row, cells } of S.rows) {
    const get = (i) => (i >= 0 ? cellText(cells[i]) : '');
    const nis = get(si.nis).toUpperCase();
    const st = {
      row, nis, name: get(si.name), teacher: get(si.teacher), password: get(si.password),
      fieldNames: fieldCols.map((c) => c.h),
      fields: fieldCols.map((c) => ({ name: c.h, value: get(c.i) })),
      reports: [],
    };
    list.push(st);
    if (nis && !byNis.has(nis)) byNis.set(nis, st);
  }

  if (R.rows.length) {
    if (idx(R.head, COL.nis) < 0 || idx(R.head, COL.period) < 0) {
      throw new Error('Sheet "Nilai" harus punya kolom "NIS" dan "Periode".');
    }
    const rFixed = new Set(REPORT_FIXED.map(norm));
    const skillCols = R.head.map((h, i) => ({ h, i })).filter(({ h }) => h && !rFixed.has(norm(h)));
    const ri = { nis: idx(R.head, COL.nis), period: idx(R.head, COL.period), date: idx(R.head, COL.date), att: idx(R.head, COL.attendance), notes: idx(R.head, COL.notes) };
    for (const { row, cells } of R.rows) {
      const get = (i) => (i >= 0 ? cellText(cells[i]) : '');
      const nis = get(ri.nis).toUpperCase();
      if (!nis) { warnings.push(`Nilai baris ${row}: NIS kosong, dilewati.`); continue; }
      const skills = [];
      for (const c of skillCols) {
        const v = get(c.i);
        if (v === '') continue;
        const n = Number(v.replace(',', '.'));
        if (!Number.isFinite(n) || n < 0 || n > 100) { warnings.push(`Nilai baris ${row}: "${c.h}" = "${v}" bukan angka 0-100, dilewati.`); continue; }
        skills.push({ name: c.h, score: n });
      }
      const att = get(ri.att);
      const report = { row, period: get(ri.period), date: get(ri.date), attendance: Number(att.replace(',', '.')) || 0, notes: get(ri.notes), skills };
      let st = byNis.get(nis);
      if (!st) { st = { row, nis, onlyReports: true, reports: [] }; byNis.set(nis, st); list.push(st); }
      st.reports.push(report);
    }
  }
  return { students: list, warnings };
}

function importSummary(r) {
  const item = (icon, label, n) => `<div class="imp-stat"><span>${icon}</span><b>${n}</b><small>${label}</small></div>`;
  return `<div class="imp-grid">
    ${item(ico('userplus'), 'Siswa baru', r.newStudents)}${item(ico('pencil'), 'Siswa diperbarui', r.updatedStudents)}
    ${item(ico('note'), 'Raport baru', r.newReports)}${item(ico('refresh'), 'Raport diperbarui', r.updatedReports)}
  </div>`;
}
const issueList = (list) => list.length
  ? `<details class="imp-issues" ${list.length <= 5 ? 'open' : ''}><summary>${ico('warning')} ${list.length} catatan / baris dilewati</summary><ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`
  : '';

function excelModal() {
  openModal({
    title: ico('sheet') + ' Excel: Export & Import',
    body: `<div class="alert alert-error hidden"></div>
      <div class="imp-box">
        <h4>${ico('upload')} Export ke Excel</h4>
        <p class="small muted">Semua siswa (${students.length}), semua kategori, dan nilai semua periode dalam 1 file .xlsx.
          Simpan file ini sebagai <b>backup</b>. Password tidak ikut diekspor.</p>
        <button class="btn" id="xlExport">${ico('download')} Download Excel</button>
      </div>
      <div class="imp-box">
        <h4>${ico('download')} Import dari Excel</h4>
        <p class="small muted">Upload file hasil export (boleh sudah diedit). Data dicocokkan lewat <b>NIS</b> dan <b>Periode</b>;
          siswa/nilai yang tidak ada di file <b>tidak dihapus</b>. Anda akan melihat ringkasan dulu sebelum disimpan.</p>
        <label class="btn btn-ghost file-btn">${ico('folder')} Pilih File Excel<input type="file" id="xlFile" accept=".xlsx,.xls,.ods,.csv" hidden></label>
        <div id="xlResult"></div>
      </div>`,
    foot: `<button class="btn btn-ghost" data-close>Tutup</button>`,
    wide: true,
    onMount: (el, close) => {
      $('#xlExport', el).addEventListener('click', async (e) => {
        const btn = e.target; btn.disabled = true; btn.innerHTML = (ico('spin') + ' Membuat file...');
        try {
          const { studentCount, reportCount } = await exportExcel();
          toast(`Excel diunduh: ${studentCount} siswa, ${reportCount} raport ✅`);
        } catch (err) { formError(el, err.message); }
        btn.disabled = false; btn.innerHTML = (ico('download') + ' Download Excel');
      });

      $('#xlFile', el).addEventListener('change', async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        const box = $('#xlResult', el);
        box.innerHTML = `<p class="small muted" style="margin-top:12px">${ico('spin')} Membaca <b>${esc(file.name)}</b>...</p>`;
        try {
          if (file.size > 10 * 1024 * 1024) throw new Error('Ukuran file maksimal 10 MB.');
          await loadXlsx();
          const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
          const parsed = parseWorkbook(wb);
          if (!parsed.students.length) throw new Error('Tidak ada data siswa di file ini.');
          const preview = await api('/import', 'POST', { students: parsed.students, apply: false });
          const issues = [...parsed.warnings, ...preview.errors];
          const total = preview.newStudents + preview.updatedStudents + preview.newReports + preview.updatedReports;
          box.innerHTML = `<div class="imp-preview">
              <p style="margin:14px 0 8px"><b>Pratinjau</b> · ${esc(file.name)}</p>
              ${importSummary(preview)}
              ${issueList(issues)}
              ${total ? `<p class="small muted" style="margin:10px 0">Disarankan <b>Download Excel</b> dulu sebagai cadangan sebelum menyimpan.</p>
                <button class="btn" id="xlApply">${ico('check')} Simpan ke Aplikasi</button>`
              : '<p class="small muted" style="margin-top:10px">Tidak ada perubahan: data di file sama dengan data di aplikasi.</p>'}
            </div>`;
          $('#xlApply', box)?.addEventListener('click', async (ev) => {
            const btn = ev.target; btn.disabled = true; btn.innerHTML = (ico('spin') + ' Menyimpan...');
            try {
              const done = await api('/import', 'POST', { students: parsed.students, apply: true });
              await load();
              toast('Import berhasil ✅');
              const created = done.credentials.filter((c) => c.password !== '(sesuai file)');
              box.innerHTML = `<p style="margin:14px 0 8px"><b>${ico('check')} Import selesai</b></p>${importSummary(done)}`;
              if (created.length) {
                close();
                newPasswordsModal(created);
              }
            } catch (err) { formError(el, err.message); btn.disabled = false; btn.innerHTML = (ico('check') + ' Simpan ke Aplikasi'); }
          });
        } catch (err) {
          box.innerHTML = '';
          formError(el, err.message);
        }
      });
    },
  });
}

// Siswa baru dari import yang dibuatkan password acak
function newPasswordsModal(list) {
  openModal({
    title: (ico('key') + ' Password Siswa Baru'),
    body: `<p class="muted small" style="margin-bottom:12px">${list.length} siswa baru dibuatkan password acak. Catat atau download daftar ini, lalu berikan ke siswa.
        Password tidak bisa dilihat lagi setelah jendela ini ditutup.</p>
      <div class="table-wrap"><table class="mini-table"><thead><tr><th>NIS</th><th>Nama</th><th>Password</th></tr></thead>
      <tbody>${list.map((c) => `<tr><td>${esc(c.nis)}</td><td>${esc(c.name)}</td><td><b style="font-family:monospace">${esc(c.password)}</b></td></tr>`).join('')}</tbody></table></div>`,
    foot: `<button class="btn btn-ghost" id="pwCopy">${ico('copy')} Salin</button><button class="btn btn-ghost" id="pwXlsx">${ico('download')} Download</button><button class="btn" data-close>Selesai</button>`,
    onMount: (el) => {
      $('#pwCopy', el).addEventListener('click', () => {
        navigator.clipboard?.writeText(list.map((c) => `${c.nis}\t${c.name}\t${c.password}`).join('\n')).then(() => toast('Disalin ✅'), () => toast('Gagal menyalin'));
      });
      $('#pwXlsx', el).addEventListener('click', () => {
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet([['NIS', 'Nama', 'Password'], ...list.map((c) => [c.nis, c.name, c.password])]);
        ws['!cols'] = [{ wch: 12 }, { wch: 28 }, { wch: 14 }];
        XLSX.utils.book_append_sheet(wb, ws, 'Password');
        XLSX.writeFile(wb, `Password_Siswa_Baru_${new Date().toISOString().slice(0, 10)}.xlsx`);
      });
    },
  });
}
