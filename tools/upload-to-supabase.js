// Memindahkan data lokal (data/db.json + data/uploads/*) ke Supabase.
// Pemakaian (PowerShell), dari folder project:
//   $env:SUPABASE_URL = "https://xxxx.supabase.co"; $env:SUPABASE_SERVICE_KEY = "sb_secret_..."; npm run upload-data
// PERHATIAN: data yang sudah ada di Supabase akan DITIMPA dengan data lokal.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { createStorage } = require('../storage');

const DATA_DIR = process.env.LOCAL_DATA_DIR ? path.resolve(process.env.LOCAL_DATA_DIR) : path.join(__dirname, '..', 'data');
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

async function main() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
    console.error('Isi dulu SUPABASE_URL dan SUPABASE_SERVICE_KEY (lihat DEPLOY-RENDER-SUPABASE.md).');
    process.exit(1);
  }
  const remote = createStorage(DATA_DIR); // SUPABASE_* terisi -> otomatis Supabase
  if (remote.kind !== 'supabase') throw new Error('Mode Supabase tidak aktif.');

  // Baca file lokal secara langsung
  const dbFile = path.join(DATA_DIR, 'db.json');
  if (!fs.existsSync(dbFile)) { console.error('Tidak ada data lokal di', dbFile); process.exit(1); }
  const data = JSON.parse(fs.readFileSync(dbFile, 'utf8'));

  const existing = await remote.load();
  console.log(`Data lokal : ${data.students?.length || 0} siswa, ${data.teachers?.length || 0} guru`);
  if (existing) {
    console.log(`Supabase   : SUDAH berisi ${existing.students?.length || 0} siswa, ${existing.teachers?.length || 0} guru`);
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const ans = await new Promise((r) => rl.question('Timpa data di Supabase dengan data lokal? Ketik "ya" untuk lanjut: ', r));
    rl.close();
    if (ans.trim().toLowerCase() !== 'ya') { console.log('Dibatalkan.'); return; }
  }

  const uploadDir = path.join(DATA_DIR, 'uploads');
  const photos = fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir).filter((f) => /^[a-f0-9]+-[a-f0-9]+\.(jpg|png|webp)$/.test(f)) : [];
  for (const f of photos) {
    await remote.putPhoto(f, MIME[f.split('.').pop()], fs.readFileSync(path.join(uploadDir, f)));
    console.log('  foto terunggah:', f);
  }
  await remote.save(data);
  console.log(`Selesai. ${photos.length} foto dan database berhasil dipindahkan ke Supabase.`);
  console.log('Jika server Render sudah berjalan, lakukan "Manual Deploy -> Restart" agar memuat data baru.');
}

main().catch((e) => { console.error('Gagal:', e.message); process.exit(1); });
