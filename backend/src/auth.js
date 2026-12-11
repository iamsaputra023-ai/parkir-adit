// ============================================================================
// AUTENTIKASI JWT & MIDDLEWARE OTORISASI ROLE
// Membuat token JWT saat login dan memverifikasi header Authorization + role
// pada setiap endpoint yang dilindungi.
// ============================================================================
import jwt from 'jsonwebtoken';
import { HttpError, pool } from './db.js';

// Kunci rahasia penanda tangan token JWT (wajib disetel lewat env JWT_SECRET saat produksi).
const SECRET = process.env.JWT_SECRET || 'gerbang-parkir-dev-secret';

// [KISI 1 - Autentikasi: Revoke sesi token saat logout, ganti password, atau akun dinonaktifkan]
// ---- Pembatalan sesi (logout / ganti password / nonaktif) ----
const revokedBefore = new Map();
export function cabutSesiUser(idUser) {
  revokedBefore.set(Number(idUser), Math.floor(Date.now() / 1000) + 1);
}

// [KISI 1 - Autentikasi: Rate limiter percobaan login untuk mencegah brute-force (HTTP 429)]
// ---- Rate limiter login (5x/15m per IP+username, 20x/15m per IP) ----
const WINDOW_MS = 15 * 60 * 1000;
const loginAttempts = new Map();
function cekBatas(key, max) {
  const now = Date.now();
  const rec = loginAttempts.get(key);
  if (!rec || rec.resetAt <= now) return 0;
  return rec.count >= max ? Math.ceil((rec.resetAt - now) / 1000) : 0;
}
function tambahGagal(key) {
  const now = Date.now();
  const rec = loginAttempts.get(key);
  if (!rec || rec.resetAt <= now) loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else rec.count += 1;
}
export function cekRateLimitLogin(ip, username) {
  const kUser = `u:${ip}:${String(username || '').trim().toLowerCase()}`;
  const kIp = `i:${ip}`;
  return Math.max(cekBatas(kUser, 5), cekBatas(kIp, 20));
}
export function catatGagalLogin(ip, username) {
  tambahGagal(`u:${ip}:${String(username || '').trim().toLowerCase()}`);
  tambahGagal(`i:${ip}`);
}
export function resetGagalLogin(ip, username) {
  loginAttempts.delete(`u:${ip}:${String(username || '').trim().toLowerCase()}`);
}

// [KISI 1 - Autentikasi: Pembuatan token JWT dengan payload identitas & masa berlaku 8 jam]
// Buat token JWT berisi identitas user dengan masa berlaku 8 jam (1 shift kerja).
export function buatToken(user) {
  return jwt.sign(
    {
      id_user: user.id_user,
      username: user.username,
      nama_lengkap: user.nama_lengkap,
      role: user.role
    },
    SECRET,
    { expiresIn: '8h' }
  );
}

// [KISI 2 - Autorisasi Multi-Role: Middleware verifikasi JWT (401) dan pembatasan role (403)]
// Pabrik middleware penjaga route:
// - wajibMasuk()             -> cukup sudah login (role apa pun)
// - wajibMasuk('admin')      -> wajib login DAN role harus 'admin'
export function wajibMasuk(...roles) {
  return async (req, _res, next) => {
    try {
      // Ambil token setelah awalan "Bearer " pada header Authorization.
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) throw new HttpError(401, 'Sesi berakhir. Silakan masuk lagi.');

      // Verifikasi tanda tangan dan masa berlaku token JWT.
      let payload;
      try {
        payload = jwt.verify(token, SECRET);
      } catch {
        throw new HttpError(401, 'Sesi berakhir. Silakan masuk lagi.');
      }

      // [KISI 1 - Autentikasi: Tolak token yang sudah dicabut lewat revoke map]
      // Tolak token yang sudah dicabut (logout / ganti password / akun dinonaktifkan).
      const rev = revokedBefore.get(Number(payload.id_user));
      if (rev && (payload.iat || 0) < rev) {
        throw new HttpError(401, 'Sesi berakhir. Silakan masuk lagi.');
      }

      // [KISI 1 - Autentikasi: Validasi status akun aktif (status_aktif) langsung ke DB]
      // Cek ulang ke database agar akun yang dinonaktifkan/dihapus langsung tertolak walau token masih berlaku.
      const [[user]] = await pool.query(
        'SELECT id_user, nama_lengkap, username, role, status_aktif FROM tb_user WHERE id_user = ?',
        [payload.id_user]
      );
      if (!user || !user.status_aktif) {
        throw new HttpError(401, 'Akun tidak aktif atau tidak ditemukan.');
      }
      // [KISI 2 - Autorisasi Multi-Role: Kembalikan 403 Forbidden jika role tidak diizinkan]
      // Jika route membatasi role tertentu, pastikan role user termasuk di dalamnya.
      if (roles.length > 0 && !roles.includes(user.role)) {
        throw new HttpError(403, 'Kamu tidak punya akses ke fitur ini.');
      }

      // Tempelkan data user terbaru ke req.user agar bisa dipakai handler berikutnya.
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}
