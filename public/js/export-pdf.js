// Download nilai siswa ke PDF (jsPDF + AutoTable, dimuat dari CDN saat dibutuhkan)
const PDF_LIBS = [
  'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js',
];
let pdfLibPromise = null;
function loadPdfLib() {
  if (window.jspdf?.jsPDF?.API?.autoTable) return Promise.resolve();
  if (!pdfLibPromise) {
    pdfLibPromise = PDF_LIBS.reduce((p, src) => p.then(() => new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = src; sc.onload = resolve;
      sc.onerror = () => reject(new Error('Gagal memuat modul PDF. Pastikan perangkat terhubung ke internet.'));
      document.head.appendChild(sc);
    })), Promise.resolve()).catch((e) => { pdfLibPromise = null; throw e; });
  }
  return pdfLibPromise;
}

// Font standar PDF hanya mendukung huruf Latin; buang emoji/karakter lain
const pdfText = (v) => String(v ?? '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '').trim();
const fileSafe = (v) => pdfText(v).replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_') || 'semua';

const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16));
const BLUE = [61, 123, 253], INK = [30, 42, 59], MUTED = [91, 107, 128], SOFT = [245, 248, 253];

function allPeriods(list = students) {
  // Urutkan periode dari tanggal raport terbaru
  const latest = new Map();
  list.forEach((s) => s.reports.forEach((r) => {
    if (!latest.has(r.period) || String(r.date) > latest.get(r.period)) latest.set(r.period, String(r.date));
  }));
  return [...latest.entries()].sort((a, b) => b[1].localeCompare(a[1])).map(([p]) => p);
}

function exportModal() {
  const periods = allPeriods();
  const classes = [...new Set(students.map((s) => s.className).filter(Boolean))].sort();
  const levels = [...new Set(students.map((s) => s.level).filter(Boolean))].sort();
  openModal({
    title: (ico('download') + ' Download Nilai (PDF)'),
    body: `<form id="pdfForm">
      <div class="alert alert-error hidden"></div>
      <div class="field"><label>Jenis Dokumen</label>
        <div class="choice">
          <label><input type="radio" name="type" value="recap" checked><span><b>${ico('chart')} Rekap Nilai</b><small>Semua siswa dalam satu tabel</small></span></label>
          <label><input type="radio" name="type" value="each"><span><b>${ico('file')} Raport per Siswa</b><small>1 halaman untuk setiap siswa</small></span></label>
        </div>
      </div>
      <div class="field"><label>Cari Siswa</label>
        <div class="pw-wrap">
          <input class="input" name="q" type="search" placeholder="Ketik nama atau NIS (kosongkan = semua siswa)" autocomplete="off">
          <button type="button" class="icon-btn hidden" id="pdfClearQ" title="Hapus pencarian">${ico('close')}</button>
        </div>
        <div class="pdf-matches" id="pdfMatches"></div>
      </div>
      <div class="field"><label>Periode</label>
        <select class="input" name="period">
          ${periods.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('')}
          <option value="__all">Semua periode</option>
        </select>
      </div>
      <div class="grid-2">
        <div class="field"><label>Kelas</label><select class="input" name="className"><option value="">Semua kelas</option>${classes.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
        <div class="field"><label>Level</label><select class="input" name="level"><option value="">Semua level</option>${levels.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
      </div>
      <p class="small muted" id="pdfCount"></p>
    </form>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn" id="dlPdf">${ico('download')} Download PDF</button>`,
    onMount: (el) => {
      const f = $('#pdfForm', el);
      const opts = () => Object.fromEntries(new FormData(f));
      const q = f.elements['q'], sel = f.elements['period'];
      // Daftar periode mengikuti siswa yang cocok dengan pencarian / filter
      const refreshPeriods = () => {
        const o = opts();
        const { list } = collectRows({ ...o, period: '__all' });
        const periods = allPeriods(list);
        const keep = sel.value;
        sel.innerHTML = periods.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('') + '<option value="__all">Semua periode</option>';
        sel.value = periods.includes(keep) || keep === '__all' ? keep : (periods[0] || '__all');
      };
      const count = () => {
        const { rows, list } = collectRows(opts());
        $('#pdfCount', el).textContent = `${list.length} siswa · ${rows.filter((x) => x.r).length} raport akan dimasukkan ke PDF.`;
        const typed = q.value.trim();
        $('#pdfClearQ', el).classList.toggle('hidden', !typed);
        // Tampilkan siswa yang cocok; klik untuk memilih tepat satu siswa
        $('#pdfMatches', el).innerHTML = !typed ? ''
          : list.length ? list.slice(0, 8).map((s) => `<button type="button" class="filter-chip${list.length === 1 ? ' on' : ''}" data-nis="${esc(s.nis)}">${list.length === 1 ? (ico('check') + ' ') : ''}${esc(s.name)} <small>${esc(s.nis)}</small></button>`).join('')
            + (list.length > 8 ? `<span class="small muted">+${list.length - 8} lainnya</span>` : '')
          : '<span class="small muted">Tidak ada siswa yang cocok.</span>';
      };
      const update = () => { refreshPeriods(); count(); };
      f.addEventListener('change', (e) => (e.target === sel ? count() : update()));
      q.addEventListener('input', update);
      $('#pdfMatches', el).addEventListener('click', (e) => {
        const b = e.target.closest('[data-nis]'); if (!b) return;
        q.value = b.dataset.nis; update();
      });
      $('#pdfClearQ', el).addEventListener('click', () => { q.value = ''; update(); q.focus(); });
      f.addEventListener('submit', (e) => e.preventDefault());
      count();
      $('#dlPdf', el).addEventListener('click', async (e) => {
        const btn = e.target; btn.disabled = true; btn.innerHTML = (ico('spin') + ' Membuat PDF...');
        try {
          await loadPdfLib();
          await loadPdfLogo();
          const o = opts();
          const { rows } = collectRows(o);
          if (o.type === 'each') await loadPdfSignatures(rows.map((x) => x.s));
          if (o.type === 'each' && !rows.some((x) => x.r)) throw new Error('Tidak ada raport untuk filter ini.');
          if (!rows.length) throw new Error('Tidak ada siswa untuk filter ini.');
          o.type === 'each' ? buildEachPdf(rows, o) : buildRecapPdf(rows, o);
          toast('PDF berhasil dibuat ✅');
        } catch (err) { formError(el, err.message); }
        btn.disabled = false; btn.innerHTML = (ico('download') + ' Download PDF');
      });
    },
  });
}

// Baris data: { s: siswa, r: raport | null }
function collectRows({ period, className, level, q }) {
  const term = String(q || '').trim().toLowerCase();
  // NIS yang diketik persis = tepat 1 siswa; selain itu cocokkan sebagian nama / NIS
  const exact = term && students.filter((s) => s.nis.toLowerCase() === term);
  const match = (s) => !term || (exact.length ? s.nis.toLowerCase() === term : s.name.toLowerCase().includes(term) || s.nis.toLowerCase().includes(term));
  const list = students
    .filter((s) => match(s) && (!className || s.className === className) && (!level || s.level === level))
    .sort((a, b) => a.name.localeCompare(b.name));
  const rows = [];
  for (const s of list) {
    const reps = [...s.reports].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (period === '__all') {
      if (reps.length) reps.forEach((r) => rows.push({ s, r }));
      else rows.push({ s, r: null });
    } else {
      rows.push({ s, r: reps.find((r) => r.period === period) || null });
    }
  }
  return { rows, list };
}

// Logo lembaga untuk kop PDF: { data: PNG data URL, w, h } atau null jika tidak ada logo
let pdfLogo = null;
async function loadPdfLogo() {
  pdfLogo = await loadPdfImage(logoUrl(settings));
}
// Gambar tanda tangan (guru & kepala) yang dipakai di PDF: url -> { data, type, w, h }
const pdfSigs = new Map();
async function loadPdfSignatures(studentList) {
  pdfSigs.clear();
  const urls = new Set([uploadUrl(settings.headmasterSignature), ...studentList.map((s) => uploadUrl(s.teacherSignature))].filter(Boolean));
  await Promise.all([...urls].map(async (u) => { const img = await loadPdfImage(u); if (img) pdfSigs.set(u, img); }));
}
async function loadPdfImage(src) {
  if (!src) return null;
  try {
    // Logo disimpan sebagai PNG: ukuran dibaca dari header file, tanpa perlu menggambar ulang
    const res = await fetch(src, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
    if (!isPng && !isJpg) return null; // format lain tidak didukung jsPDF: PDF dibuat tanpa logo
    let bin = '';
    for (let k = 0; k < buf.length; k += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(k, k + 0x8000));
    const data = `data:image/${isPng ? 'png' : 'jpeg'};base64,` + btoa(bin);
    let w, h;
    if (isPng) {
      const dv = new DataView(buf.buffer);
      w = dv.getUint32(16); h = dv.getUint32(20);
    } else {
      ({ width: w, height: h } = window.jspdf.jsPDF.API.getImageProperties(data));
    }
    return w > 0 && h > 0 ? { data, type: isPng ? 'PNG' : 'JPEG', w, h } : null;
  } catch { return null; } // gambar gagal dimuat: PDF tetap dibuat tanpa gambar
}

function pdfHeader(doc, title, subtitle) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(...BLUE); doc.rect(0, 0, w, 4, 'F');
  if (pdfLogo) {
    // Logo di kiri kop, tinggi maks 15 mm, lebar maks 30 mm, proporsi tetap
    const k = Math.min(15 / pdfLogo.h, 30 / pdfLogo.w);
    const lw = pdfLogo.w * k, lh = pdfLogo.h * k;
    doc.addImage(pdfLogo.data, pdfLogo.type, 14, 7 + (15 - lh) / 2, lw, lh);
  }
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  doc.text(pdfText(settings.schoolName || 'English Course'), w / 2, 16, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...MUTED);
  if (settings.address) doc.text(pdfText(settings.address), w / 2, 21.5, { align: 'center' });
  doc.setDrawColor(220, 226, 236); doc.setLineWidth(0.4); doc.line(14, 25, w - 14, 25);
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
  doc.text(title, w / 2, 33, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...MUTED);
  doc.text(pdfText(subtitle), w / 2, 38.5, { align: 'center' });
  return 45;
}

function pdfFooter(doc) {
  const n = doc.internal.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
  const printed = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED);
    doc.text(pdfText(`Dicetak ${printed}${me?.name ? ` oleh ${me.name}` : ''}`), 14, h - 8);
    doc.text(`Halaman ${i} / ${n}`, w - 14, h - 8, { align: 'right' });
  }
}

const searchLabel = (o) => {
  const { list } = collectRows({ ...o, period: '__all' });
  return o.q && o.q.trim() ? (list.length === 1 ? `Siswa: ${list[0].name}` : `Cari: "${o.q.trim()}"`) : '';
};
const fileSuffix = (o) => {
  const { list } = collectRows({ ...o, period: '__all' });
  return o.q && o.q.trim() ? '_' + fileSafe(list.length === 1 ? list[0].name : o.q.trim()) : '';
};
const filterLabel = (o) => [searchLabel(o), o.period === '__all' ? 'Semua periode' : `Periode: ${o.period}`, o.className && `Kelas: ${o.className}`, o.level && `Level: ${o.level}`].filter(Boolean).join('  |  ');

// ---------- Rekap: satu tabel ----------
function buildRecapPdf(rows, o) {
  // Kolom keterampilan = gabungan semua keterampilan di raport terpilih (urutan daftar default dulu)
  const names = [];
  const add = (n) => { if (!names.some((x) => x.toLowerCase() === n.toLowerCase())) names.push(n); };
  const used = new Set(rows.flatMap((x) => (x.r?.skills || []).map((k) => k.name.toLowerCase())));
  (settings.skills || []).forEach((n) => used.has(n.toLowerCase()) && add(n));
  rows.forEach((x) => (x.r?.skills || []).forEach((k) => add(k.name)));

  const allPer = o.period === '__all';
  const wide = names.length + (allPer ? 1 : 0) > 5;
  const doc = new window.jspdf.jsPDF({ orientation: wide ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const startY = pdfHeader(doc, 'REKAP NILAI SISWA', filterLabel(o));

  const head = ['No', 'NIS', 'Nama Siswa', 'Kelas', ...(allPer ? ['Periode'] : []), ...names.map(pdfText), 'Rata2', 'Pred.', 'Hadir'];
  const body = rows.map((x, i) => {
    const r = x.r;
    const score = (n) => { const k = r?.skills?.find((s) => s.name.toLowerCase() === n.toLowerCase()); return k ? String(k.score) : '-'; };
    const avg = r ? average(r.skills) : null;
    return [i + 1, pdfText(x.s.nis), pdfText(x.s.name), pdfText(x.s.className || '-'), ...(allPer ? [pdfText(r?.period || '-')] : []),
      ...names.map(score), r ? String(avg) : '-', r ? pdfText(grade(avg, x.s).letter) : '-', r ? `${r.attendance}%` : '-'];
  });

  const predCol = head.length - 2;
  doc.autoTable({
    startY, head: [head], body,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: wide ? 8 : 9, cellPadding: 2, lineColor: [226, 232, 240], lineWidth: 0.2, textColor: INK, halign: 'center', valign: 'middle' },
    headStyles: { fillColor: BLUE, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: SOFT },
    columnStyles: { 2: { halign: 'left', cellWidth: wide ? 40 : 'auto' }, 0: { cellWidth: 9 } },
    didParseCell: (d) => {
      if (d.section !== 'body') return;
      if (d.column.index === predCol) {
        const x = rows[d.row.index];
        if (x?.r) { d.cell.styles.textColor = hexRgb(grade(average(x.r.skills), x.s).color); d.cell.styles.fontStyle = 'bold'; }
      }
      if (d.column.index === predCol - 1) d.cell.styles.fontStyle = 'bold';
    },
    margin: { left: 14, right: 14, bottom: 16 },
  });

  // Ringkasan
  const withR = rows.filter((x) => x.r);
  const avgAll = withR.length ? Math.round(withR.reduce((a, x) => a + average(x.r.skills), 0) / withR.length * 10) / 10 : 0;
  let y = doc.lastAutoTable.finalY + 8;
  if (y > doc.internal.pageSize.getHeight() - 30) { doc.addPage(); y = 20; }
  doc.setFontSize(9); doc.setTextColor(...INK); doc.setFont('helvetica', 'normal');
  const tally = new Map();
  withR.forEach((x) => { const l = pdfText(grade(average(x.r.skills), x.s).letter); tally.set(l, (tally.get(l) || 0) + 1); });
  const counts = [...tally].map(([l, n]) => `${l}: ${n}`).join('   ') || '-';
  doc.text(`Jumlah data: ${rows.length}   |   Sudah dinilai: ${withR.length}   |   Rata-rata keseluruhan: ${avgAll}`, 14, y);
  doc.text(`Sebaran predikat  ->  ${counts}`, 14, y + 5);
  doc.setTextColor(...MUTED); doc.setFontSize(8);
  // Keterangan skala: skala umum + skala khusus yang dipakai siswa di PDF ini
  const legends = [];
  if (withR.some((x) => !scaleRuleFor(x.s))) legends.push('Predikat: ' + scaleText(scaleFor(null)));
  (GRADE_CFG?.rules || []).forEach((rule) => {
    if (withR.some((x) => scaleRuleFor(x.s) === rule)) legends.push(`Predikat ${rule.field} ${rule.value}: ` + scaleText(rule.scale));
  });
  const pageW = doc.internal.pageSize.getWidth();
  let ly = y + 10;
  legends.forEach((t) => { doc.splitTextToSize(pdfText(t), pageW - 28).forEach((line) => { doc.text(line, 14, ly); ly += 4; }); });

  pdfFooter(doc);
  doc.save(`Rekap_Nilai_${fileSafe(o.period === '__all' ? 'Semua_Periode' : o.period)}${o.className ? '_' + fileSafe(o.className) : ''}${fileSuffix(o)}.pdf`);
}

// Identitas 2 kolom: data tetap + semua kategori siswa
function identityRows(s, r) {
  const left = [['Nama', s.name], ['NIS', s.nis], ['Guru', s.teacher || '-'], ...(s.fields || []).map((f) => [f.name, f.value || '-'])];
  const right = [['Periode', r.period], ['Tanggal', formatDate(r.date)], ['Kehadiran', `${r.attendance}%`]];
  const rows = [];
  // Kategori tambahan mengisi kolom kanan setelah data raport
  while (left.length > right.length + 1 && left.length > 4) right.push(left.splice(4, 1)[0]);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const a = left[i] || ['', ''], b = right[i] || ['', ''];
    rows.push([pdfText(a[0]), pdfText(a[1]), pdfText(b[0]), pdfText(b[1])]);
  }
  return rows;
}

// ---------- Raport per siswa: satu halaman per raport ----------
function buildEachPdf(rows, o) {
  const doc = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  let first = true;
  for (const { s, r } of rows) {
    if (!r) continue;
    if (!first) doc.addPage();
    first = false;
    drawReportPage(doc, s, r);
  }
  pdfFooter(doc);
  doc.save(`Raport_Siswa_${fileSafe(o.period === '__all' ? 'Semua_Periode' : o.period)}${o.className ? '_' + fileSafe(o.className) : ''}${fileSuffix(o)}.pdf`);
}

// Satu halaman raport formal: kop, identitas, tabel nilai, nilai akhir, catatan, tanda tangan
function drawReportPage(doc, s, r) {
    const W = doc.internal.pageSize.getWidth();
    let y = pdfHeader(doc, 'STUDENT PROGRESS REPORT', `Periode: ${r.period}`);

    // Identitas
    doc.autoTable({
      startY: y, theme: 'plain',
      body: identityRows(s, r),
      styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 1.6, textColor: INK },
      columnStyles: { 0: { cellWidth: 22, textColor: MUTED }, 1: { fontStyle: 'bold', cellWidth: 70 }, 2: { cellWidth: 22, textColor: MUTED }, 3: { fontStyle: 'bold' } },
      margin: { left: 14, right: 14 },
    });
    y = doc.lastAutoTable.finalY + 5;

    // Nilai
    const avg = average(r.skills), g = grade(avg, s);
    doc.autoTable({
      startY: y, theme: 'grid',
      head: [['No', 'Keterampilan', 'Nilai', 'Predikat', 'Keterangan']],
      body: r.skills.map((k, i) => { const kg = grade(k.score, s); return [i + 1, pdfText(k.name), k.score, pdfText(kg.letter), pdfText(kg.label)]; }),
      foot: [['', 'Rata-rata', String(avg), pdfText(g.letter), pdfText(g.label)]],
      styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 2.4, lineColor: [226, 232, 240], lineWidth: 0.2, textColor: INK, halign: 'center' },
      headStyles: { fillColor: BLUE, textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: [234, 241, 255], textColor: INK, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: SOFT },
      columnStyles: { 0: { cellWidth: 12 }, 1: { halign: 'left' } },
      margin: { left: 14, right: 14 },
    });
    y = doc.lastAutoTable.finalY + 7;

    // Nilai akhir
    doc.setFillColor(255, 246, 220); doc.roundedRect(14, y, W - 28, 14, 2, 2, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...INK);
    doc.text(`Nilai Akhir: ${avg}  -  Predikat ${pdfText(g.letter)}${g.label ? ` (${pdfText(g.label)})` : ''}`, W / 2, y + 9, { align: 'center' });
    y += 21;

    // Catatan
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('Catatan Pengajar', 14, y);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(60, 70, 85);
    const lines = doc.splitTextToSize(pdfText(r.notes) || '-', W - 28).slice(0, 12);
    doc.text(lines, 14, y + 6);
    y += 8 + lines.length * 4.6 + 12;

    // Tanda tangan
    const h = doc.internal.pageSize.getHeight();
    y = Math.min(Math.max(y, 0), h - 45);
    doc.setFontSize(9.5); doc.setTextColor(...INK);
    [[W * 0.27, 'Teacher', s.teacher, s.teacherSignature], [W * 0.73, 'Headmaster', settings.headmaster, settings.headmasterSignature]].forEach(([x, role, name, sigFile]) => {
      doc.setFont('helvetica', 'normal'); doc.text(role, x, y, { align: 'center' });
      // Gambar tanda tangan di atas garis: maks 52 x 18 mm, proporsi tetap
      const sig = pdfSigs.get(uploadUrl(sigFile));
      if (sig) {
        const k = Math.min(52 / sig.w, 18 / sig.h);
        const sw = sig.w * k, sh = sig.h * k;
        doc.addImage(sig.data, sig.type, x - sw / 2, y + 21.5 - sh, sw, sh);
      }
      doc.line(x - 28, y + 22, x + 28, y + 22);
      doc.setFont('helvetica', 'bold'); doc.text(pdfText(name || ''), x, y + 27, { align: 'center' });
    });
}

// Halaman siswa: cetak raport periode yang sedang dibuka sebagai PDF formal
async function downloadStudentReportPdf(student, report) {
  await loadPdfLib();
  await loadPdfLogo();
  await loadPdfSignatures([student]);
  const doc = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawReportPage(doc, student, report);
  pdfFooter(doc);
  doc.save(`Raport_${fileSafe(student.name)}_${fileSafe(report.period)}.pdf`);
}
