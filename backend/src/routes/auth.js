// ============================================================================
// ROUTE AUTENTIKASI (/api/auth/login & /api/auth/logout)
// Memverifikasi username & password bcrypt, mencatat aktivitas login/logout,
// dan mengembalikan token JWT beserta profil ringkas user.
// ============================================================================
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { catatLog, HttpError, pool, tangani } from '../db.js';
import {
  buatToken,
  cabutSesiUser,
  catatGagalLogin,
  cekRateLimitLogin,
  resetGagalLogin,
  wajibMasuk
} from '../auth.js';

const router = Router();
const DUMMY_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8u5bE2gV4h3P6v8y9z0A1B2C3D4E5F';

// [KISI 1 - Autentikasi: Login dengan rate limit 429, verifikasi bcrypt, cek akun nonaktif, dan terbit JWT]
// POST /api/auth/login: rate limit -> cek kredensial (anti-enumerasi) -> terbitkan JWT.
router.post('/login', tangani(async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    throw new HttpError(400, 'Username dan password wajib diisi.');
  }

  // [KISI 1 - Autentikasi: Tolak dengan HTTP 429 Too Many Requests jika melebihi batas percobaan]
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const retry = cekRateLimitLogin(ip, username);
  if (retry > 0) {
    res.setHeader('Retry-After', String(retry));
    throw new HttpError(429, `Terlalu banyak percobaan login. Coba lagi dalam ${retry} detik.`);
  }

  // Cari user berdasarkan username (tanpa mencocokkan password langsung di SQL karena password berupa hash bcrypt).
  const [[user]] = await pool.query(
    'SELECT id_user, nama_lengkap, username, password, role, status_aktif FROM tb_user WHERE username = ? LIMIT 1',
    [String(username).trim()]
  );

  // [KISI 1 - Autentikasi: Verifikasi hash password bcrypt + cek status_aktif anti-enumerasi]
  // Selalu jalankan bcrypt.compare (pakai DUMMY_HASH jika user tidak ada) agar waktu respons sama.
  const cocok = await bcrypt.compare(String(password), user ? user.password : DUMMY_HASH);
  if (!user || !user.status_aktif || !cocok) {
    catatGagalLogin(ip, username);
    throw new HttpError(401, 'Username atau password salah.');
  }

  resetGagalLogin(ip, username);
  // Login valid: catat ke tb_log_aktivitas dan kirim token + data user (tanpa field password).
  await catatLog(pool, user.id_user, 'Login');
  const token = buatToken(user);
  res.json({
    token,
    user: {
      id_user: user.id_user,
      nama_lengkap: user.nama_lengkap,
      username: user.username,
      role: user.role
    }
  });
}));

// [KISI 1 - Autentikasi: Logout dengan revoke sesi token aktif dan pencatatan log]
// POST /api/auth/logout: wajib membawa token valid agar aktivitas logout tercatat & sesi langsung dicabut.
router.post('/logout', wajibMasuk(), tangani(async (req, res) => {
  cabutSesiUser(req.user.id_user);
  await catatLog(pool, req.user.id_user, 'Logout');
  res.json({ message: 'Sudah keluar.' });
}));

export default router;
