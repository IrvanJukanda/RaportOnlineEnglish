# Raport Online — Les Bahasa Inggris

Web app raport online dengan 2 halaman:

| Halaman | URL | Fungsi |
|---|---|---|
| **Siswa** | `http://localhost:3000/` | Login dengan NIS + password, lihat raport per periode, cetak raport |
| **Profil Guru** | `http://localhost:3000/guru?id=...` | Foto, nama, bio, dan kelas yang diajar. Dibuka siswa dengan klik nama guru di raport |
| **Admin / Guru** | `http://localhost:3000/admin` | Login dengan username + password (tombol "Login Admin / Guru" ada di halaman siswa) |

### Hak akses
| Fitur | Admin | Guru |
|---|:-:|:-:|
| Buat akun siswa, edit data siswa, reset password siswa | ✅ | ✅ |
| Input / edit / hapus nilai raport | ✅ | ✅ |
| Tambah / hapus / ganti nama keterampilan (per raport & daftar default) | ✅ | ✅ |
| Tambah / hapus kategori data siswa, mis. Level, Kelas, Sekolah (per siswa & daftar default) | ✅ | ✅ |
| Download nilai semua siswa ke PDF (rekap tabel / raport per siswa) | ✅ | ✅ |
| Export semua data & nilai ke Excel, import Excel (backup) | ✅ | ✅ |
| Hapus akun siswa | ✅ | ✅ |
| Edit profil sendiri (foto, nama, bio, ganti password) | – | ✅ |
| Buat / edit / hapus akun guru | ✅ | ❌ |
| Pengaturan lembaga (kop raport) | ✅ | ❌ |

Semua password disimpan ter-hash (scrypt). Password baru hanya ditampilkan sekali saat akun dibuat/direset.

Tanpa dependensi — cukup Node.js 18+. Data tersimpan di `data/db.json` (dibuat otomatis dengan data demo saat pertama dijalankan).

## Menjalankan

```bash
npm start
```

Atau klik dua kali `run.bat`.

Ganti username/password admin (default `admin` / `admin123`) dan port:

```powershell
$env:ADMIN_USERNAME = "admin"; $env:ADMIN_PASSWORD = "passwordRahasia"; $env:PORT = 8080; npm start
```

## Demo
- Siswa: NIS `EN001` password `1234`, atau NIS `EN002` password `5678`
- Admin: username `admin` password `admin123`
- Guru: username `guru` password `guru123`

## Online (gratis)
Ikuti panduan **[DEPLOY-RENDER-SUPABASE.md](DEPLOY-RENDER-SUPABASE.md)**.

Variabel lingkungan:

| Variabel | Fungsi |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` | Jika diisi, data disimpan di Supabase. Jika kosong, disimpan di file `data/`. |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Akun admin awal (default `admin` / `admin123`). Setelah password diganti lewat tombol **🔑 Ganti Password** di panel admin, password dari database yang dipakai. |
| `ADMIN_PASSWORD_RESET` | Isi `1` lalu jalankan server sekali jika lupa password admin: kembali ke `ADMIN_PASSWORD` (atau `admin123`). Hapus lagi setelahnya. |
| `TRUST_PROXY` | Cara membaca IP asli pengunjung di belakang proxy: `render` / `cloudflare` / angka jumlah proxy (mis. `1`). Kosongkan jika tidak memakai proxy. |
| `PORT`, `DATA_DIR` | Port server dan folder data lokal. |

Batas login gagal: 10 kali per akun (dikunci 10 menit, akun lain tidak terpengaruh), dan 30 kali per IP jika IP asli pengunjung diketahui.

## Penilaian
Keterampilan bisa diatur bebas. Defaultnya Listening, Speaking, Reading, Writing, Grammar, dan Vocabulary (nilai 0–100), lalu ditambah kehadiran dan catatan pengajar.
- Tombol **🧩 Keterampilan** mengatur daftar default untuk raport baru.
- Saat input nilai, tiap raport tetap bisa ditambah, dihapus, atau diganti nama keterampilannya.

Predikat: A ≥ 90 Excellent · B 80–89 Very Good · C 70–79 Good · D 60–69 Fair · E < 60 Needs Improvement.

## Excel: export & import (backup)
Tombol **📊 Excel** di panel admin/guru:
- **Export**: 1 file .xlsx berisi sheet *Siswa* (NIS, nama, guru, semua kategori), *Nilai* (semua periode, semua keterampilan, kehadiran, catatan) dan *Info* (petunjuk). Password tidak ikut diekspor.
- **Import**: upload file hasil export (boleh diedit). Muncul pratinjau dulu sebelum disimpan. Dicocokkan lewat NIS dan Periode; data yang tidak ada di file tidak dihapus. Siswa baru tanpa password dibuatkan password acak.

Modul Excel (SheetJS) dimuat dari CDN, jadi perangkat perlu internet.

## Download PDF
Tombol **📥 Download PDF** di panel admin/guru menyediakan dua pilihan:
- **Rekap Nilai**: semua siswa dalam satu tabel, bisa difilter per periode, kelas, dan level.
- **Raport per Siswa**: satu halaman untuk setiap raport, lengkap dengan kop dan tanda tangan.

PDF dibuat di browser memakai jsPDF dari CDN, jadi perangkat perlu terhubung ke internet.

## Struktur
```
server.js            API + server file statis (Node http bawaan)
public/index.html    Halaman siswa
public/admin.html    Halaman admin & guru
public/js/common.js  Fungsi bersama (render raport, predikat, dll.)
public/js/admin.js   Logika admin & guru
public/js/export-pdf.js  Pembuat PDF rekap / raport
public/js/excel.js   Export / import Excel
public/js/icons.js   Set ikon SVG flat berwarna (ico('nama'))
storage.js           Penyimpanan: file lokal atau Supabase
render.yaml          Pengaturan deploy Render (Blueprint)
supabase/setup.sql   Pembuatan tabel di Supabase
tools/upload-to-supabase.js  Memindahkan data lokal ke Supabase
public/css/style.css Tema putih ceria, responsive
public/guru.html     Halaman profil guru
data/db.json         Database (otomatis)
data/uploads/        Foto profil guru
```

> Untuk dipakai online, deploy ke hosting yang mendukung Node.js (mis. VPS, Railway, Render) dan pastikan `ADMIN_PASSWORD` diganti.
