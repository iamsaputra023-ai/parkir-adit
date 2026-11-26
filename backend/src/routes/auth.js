import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { catatLog, HttpError, pool, tangani } from '../db.js';
import { buatToken, wajibMasuk } from '../auth.js';

const router = Router();

router.post('/login', tangani(async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    throw new HttpError(400, 'Username dan password wajib diisi.');
  }

  const [[user]] = await pool.query(
    'SELECT id_user, nama_lengkap, username, password, role, status_aktif FROM tb_user WHERE username = ? LIMIT 1',
    [String(username).trim()]
  );

  if (!user || !user.status_aktif) {
    throw new HttpError(401, 'Username atau password salah.');
  }

  const cocok = await bcrypt.compare(String(password), user.password);
  if (!cocok) {
    throw new HttpError(401, 'Username atau password salah.');
  }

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

router.post('/logout', wajibMasuk(), tangani(async (req, res) => {
  await catatLog(pool, req.user.id_user, 'Logout');
  res.json({ message: 'Sudah keluar.' });
}));

export default router;
