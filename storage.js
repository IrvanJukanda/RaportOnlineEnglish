// Penyimpanan data: file lokal (default) atau Supabase (bila SUPABASE_URL & SUPABASE_SERVICE_KEY diisi).
// Supabase dipakai lewat REST API (PostgREST) dengan fetch bawaan Node, tanpa library tambahan.
//   Tabel app_data : satu baris id='main' berisi seluruh database (jsonb)
//   Tabel photos   : foto profil guru (base64)
const fs = require('fs');
const path = require('path');

const SUPABASE_URL = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_KEY = String(process.env.SUPABASE_SERVICE_KEY || '').trim();

function createStorage(dataDir) {
  if (SUPABASE_URL && SUPABASE_KEY) return supabaseStorage();
  if (SUPABASE_URL || SUPABASE_KEY) throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_KEY harus diisi keduanya.');
  return fileStorage(dataDir);
}

// ---------- File lokal ----------
function fileStorage(dataDir) {
  const dbFile = path.join(dataDir, 'db.json');
  const uploadDir = path.join(dataDir, 'uploads');
  return {
    kind: 'file',
    label: `file lokal (${dbFile})`,
    async load() {
      if (!fs.existsSync(dbFile)) return null;
      return JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    },
    async save(data) {
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
      const tmp = dbFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
      fs.renameSync(tmp, dbFile);
    },
    async putPhoto(name, mime, buf) {
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
      fs.writeFileSync(path.join(uploadDir, name), buf);
    },
    async getPhoto(name) {
      const file = path.join(uploadDir, name);
      if (!fs.existsSync(file)) return null;
      return { buf: fs.readFileSync(file) };
    },
    async deletePhoto(name) {
      fs.rmSync(path.join(uploadDir, name), { force: true });
    },
    async ping() { return true; },
  };
}

// ---------- Supabase ----------
function supabaseStorage() {
  const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  // Kunci lama (JWT "eyJ...") juga dikirim sebagai Bearer; kunci baru "sb_secret_..." cukup di header apikey
  if (SUPABASE_KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + SUPABASE_KEY;

  async function rest(method, pathAndQuery, body, extraHeaders = {}) {
    let lastErr;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
          method, headers: { ...headers, ...extraHeaders }, body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(20000),
        });
        const text = await res.text();
        if (!res.ok) {
          const err = new Error(`Supabase ${res.status}: ${text.slice(0, 300)}`);
          err.status = res.status;
          if (res.status < 500) throw err; // kesalahan konfigurasi: jangan diulang
          lastErr = err;
        } else {
          return text ? JSON.parse(text) : null;
        }
      } catch (e) {
        if (e.status && e.status < 500) throw e;
        lastErr = e;
      }
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
    throw lastErr;
  }
  const upsert = { Prefer: 'resolution=merge-duplicates,return=minimal' };

  return {
    kind: 'supabase',
    label: `Supabase (${SUPABASE_URL})`,
    async load() {
      const rows = await rest('GET', 'app_data?id=eq.main&select=data');
      return rows && rows.length ? rows[0].data : null;
    },
    async save(data) {
      await rest('POST', 'app_data?on_conflict=id', [{ id: 'main', data, updated_at: new Date().toISOString() }], upsert);
    },
    async putPhoto(name, mime, buf) {
      await rest('POST', 'photos?on_conflict=name', [{ name, mime, data: buf.toString('base64') }], upsert);
    },
    async getPhoto(name) {
      const rows = await rest('GET', `photos?name=eq.${encodeURIComponent(name)}&select=mime,data`);
      return rows && rows.length ? { buf: Buffer.from(rows[0].data, 'base64'), mime: rows[0].mime } : null;
    },
    async deletePhoto(name) {
      await rest('DELETE', `photos?name=eq.${encodeURIComponent(name)}`, undefined, { Prefer: 'return=minimal' });
    },
    // Query ringan agar database tercatat aktif (mencegah auto-pause Supabase Free)
    async ping() {
      await rest('GET', 'app_data?id=eq.main&select=id');
      return true;
    },
  };
}

module.exports = { createStorage };
