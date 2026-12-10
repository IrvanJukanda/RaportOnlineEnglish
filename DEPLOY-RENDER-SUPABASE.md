# Tutorial: Online Gratis dengan Render Free + Supabase Free

Hasil akhir: web bisa dibuka dari HP mana saja di alamat seperti `https://raport-anda.onrender.com`,
dan semua data (akun, nilai, foto guru) tersimpan permanen di Supabase.

```
 Siswa / Guru (HP)  ──►  Render (menjalankan server.js)  ──►  Supabase (database)
```

Waktu yang dibutuhkan: ± 30–45 menit. Semua gratis. Biasanya tanpa kartu kredit, tetapi Render kadang meminta kartu untuk verifikasi anti-penyalahgunaan (tidak ditagih selama memakai paket Free).

> Nama menu di Supabase / Render kadang berubah sedikit. Jika tidak persis sama, cari menu dengan nama yang mirip.

---

## Bagian 1 — Siapkan Supabase (database)

1. Buka **https://supabase.com** → **Start your project** → daftar (bisa pakai akun GitHub / Google).
2. Klik **New project**:
   - **Name**: `raport-online`
   - **Database Password**: klik *Generate*, lalu simpan di tempat aman (jarang dipakai, tapi jangan hilang).
   - **Region**: pilih **Southeast Asia (Singapore)** agar cepat dari Indonesia.
   - Klik **Create new project**, tunggu 1–2 menit.
3. Buat tabel:
   - Menu kiri **SQL Editor** → **New query**.
   - Buka file [`supabase/setup.sql`](supabase/setup.sql) di project ini, salin **seluruh isinya**, tempel, lalu klik **Run**.
   - Harus muncul *Success. No rows returned*.
4. Ambil 2 data rahasia (akan dipakai di Bagian 2 & 4):
   - **Project URL**: menu **Project Settings → Data API** (atau **API**). Bentuknya `https://abcdxyz.supabase.co`.
   - **Secret key**: menu **Project Settings → API Keys**. Pakai **Secret key** (diawali `sb_secret_...`).
     Jika yang tersedia hanya kunci lama, pakai **service_role** (diawali `eyJ...`).

> ⚠️ **Secret key = kunci master database.** Jangan dibagikan, jangan ditaruh di kode / GitHub / chat.
> Jangan pakai *anon* / *publishable key* — server tidak akan bisa membaca tabel.

---

## Bagian 2 — (Opsional) Pindahkan data yang sudah ada di PC

Lewati bagian ini jika ingin mulai dari data demo.
Lakukan **sebelum** Bagian 4, agar server Render langsung memuat data Anda.

1. Tutup jendela `run.bat` (hentikan server lokal).
2. Buka PowerShell di folder project (`D:\Project\RaportOnline`), jalankan (ganti dengan data Anda):

```powershell
$env:SUPABASE_URL = "https://abcdxyz.supabase.co"; $env:SUPABASE_SERVICE_KEY = "sb_secret_xxxxxxxx"; npm run upload-data
```

3. Harus muncul: `Selesai. ... database berhasil dipindahkan ke Supabase.`
4. Cek di Supabase: menu **Table Editor → app_data** berisi 1 baris `main`.

---

## Bagian 3 — Upload kode ke GitHub (private)

Render mengambil kode dari GitHub.

1. Daftar / login di **https://github.com** → **New repository**:
   - Nama: `raport-online`, pilih **Private**, jangan centang apa pun → **Create repository**.
2. Install **Git for Windows** (https://git-scm.com) jika belum ada.
3. Pastikan file rahasia tidak ada di folder project. `.gitignore` sudah mengecualikan `data/`, `.env`, dan `DataAccount*.txt`. Setelah `git add .`, cek dengan `git status`: **tidak boleh** ada `data/` atau file berisi password.
4. Di PowerShell, dari folder project, jalankan satu per satu (ganti `USERNAME`):

```powershell
git init
```
```powershell
git add .
```
```powershell
git commit -m "Raport Online"
```
```powershell
git branch -M main
```
```powershell
git remote add origin https://github.com/USERNAME/raport-online.git
```
```powershell
git push -u origin main
```

> Folder `data/` (berisi database lokal & password siswa) **otomatis tidak ikut** karena sudah ada di `.gitignore`.
> ⚠️ Jangan upload lewat tombol *Upload files* di website GitHub dengan menyeret seluruh folder — cara itu **mengabaikan** `.gitignore` dan bisa ikut mengunggah folder `data`.

---

## Bagian 4 — Deploy di Render

### Cara cepat: Blueprint (disarankan)
Project ini sudah berisi file [`render.yaml`](render.yaml) yang berisi semua pengaturan (Free, Singapore, health check, auto-deploy, `TRUST_PROXY=render`).

1. Buka **https://render.com** → daftar pakai **GitHub**. Saat diminta akses GitHub, pilih **Only select repositories** → `raport-online`.
2. **New + → Blueprint** → pilih repo `raport-online` → **Connect**.
3. Render meminta 3 nilai rahasia: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `ADMIN_PASSWORD`. Isi sesuai Bagian 1, lalu **Apply / Deploy Blueprint**.
4. Lanjut ke langkah 5 di bawah (cek log), lewati langkah 2–4.

### Cara manual

1. Buka **https://render.com** → daftar pakai **GitHub**.
2. **New + → Web Service** → pilih repo `raport-online` (izinkan Render mengakses repo jika diminta).
3. Isi pengaturan:

| Kolom | Isi |
|---|---|
| Name | `raport-online` (jadi alamat `raport-online.onrender.com`) |
| Region | **Singapore** |
| Branch | `main` |
| Language / Runtime | **Node** |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance Type | **Free** |

4. Bagian **Environment Variables** → *Add Environment Variable*:

| Key | Value |
|---|---|
| `SUPABASE_URL` | Project URL dari Bagian 1 |
| `SUPABASE_SERVICE_KEY` | Secret key dari Bagian 1 |
| `ADMIN_PASSWORD` | password admin baru yang kuat (min. 12 karakter) |
| `TRUST_PROXY` | `render` |
| `ADMIN_USERNAME` | *(opsional)* username admin, default `admin` |

5. Klik **Deploy Web Service**. Tunggu sampai log menampilkan:
   ```
   Penyimpanan data   : Supabase (https://abcdxyz.supabase.co)
   Raport Online berjalan di ...
   ```
6. Buka alamat yang tertera di atas halaman Render, contoh `https://raport-online.onrender.com`.
   - Halaman siswa: `/`
   - Halaman admin / guru: `/admin`

---

## Bagian 5 — Wajib setelah online

- [ ] Login admin dengan password baru → hapus / ganti password akun demo **guru** (`guru123`).
- [ ] Password admin juga bisa diganti kapan saja lewat tombol **🔑 Ganti Password** di panel admin. Lupa? Tambahkan env `ADMIN_PASSWORD_RESET` = `1`, deploy ulang, login dengan `ADMIN_PASSWORD`, lalu hapus env tersebut.
- [ ] Hapus siswa demo **EN001 / EN002** jika tidak dipakai.
- [ ] Coba dari HP: login siswa, buka profil guru, download PDF.

---

## Bagian 6 — (Disarankan) Agar web tidak "tidur" dan database tidak di-pause

Batasan paket gratis:
- **Render Free** menidurkan web setelah 15 menit tanpa pengunjung. Pengunjung berikutnya menunggu ± 30–60 detik.
- **Supabase Free** mem-pause database jika 1 minggu tidak ada aktivitas (akan dikirimi email dulu).

Solusi: pasang pemantau gratis yang membuka web secara berkala.

1. Daftar di **https://uptimerobot.com** (gratis).
2. **Add New Monitor** → tipe **HTTP(s)**:
   - URL: `https://raport-online.onrender.com/api/health?db=1`
   - Interval: **5 menit**
3. Simpan. Web jadi selalu siap, dan database tersentuh setiap 5 menit sehingga tidak di-pause.

> Render Free memberi ± 750 jam/bulan per akun — cukup untuk **1** web menyala 24 jam.
> Jika Anda punya web gratis lain di akun Render yang sama, jatahnya dibagi.

---

## Cara update web setelah mengubah kode

```powershell
git add .
```
```powershell
git commit -m "update"
```
```powershell
git push
```

Render otomatis deploy ulang. Data aman karena tersimpan di Supabase.

---

## Masalah umum

| Gejala | Penyebab & solusi |
|---|---|
| Log Render: `Supabase 401 ... Invalid API key` | Secret key salah / tertukar dengan anon key. Salin ulang **Secret key**. |
| Log: `Supabase 404` atau `relation ... does not exist` | `setup.sql` belum dijalankan, atau **Data API** Supabase dimatikan. Jalankan ulang Bagian 1 langkah 3; cek **Project Settings → Data API** aktif dan schema `public` terekspos. |
| Log: `Supabase 403` / `permission denied` | Jalankan ulang `setup.sql` (bagian `grant`). |
| Web lambat dibuka pertama kali | Web sedang bangun dari tidur. Pasang UptimeRobot (Bagian 6). |
| Admin/guru tiba-tiba harus login ulang | Normal setelah server restart / bangun dari tidur (sesi login disimpan di memori). |
| Email Supabase "project will be paused" | Buka dashboard Supabase atau pasang UptimeRobot dengan `?db=1`. Jika sudah ter-pause: buka project → **Restore**. |
| Terlalu banyak percobaan login | Akun dikunci 10 menit setelah 10x salah password. Akun lain tidak terpengaruh. |

## Backup

Supabase Free **tidak** menyediakan backup otomatis yang bisa dipulihkan. Lakukan backup berkala:
Supabase → **Table Editor → app_data** → baris `main` → salin kolom `data` ke file, atau gunakan menu ekspor CSV.
