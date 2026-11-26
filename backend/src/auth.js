import jwt from 'jsonwebtoken';
import { HttpError, pool } from './db.js';

const SECRET = process.env.JWT_SECRET || 'gerbang-parkir-dev-secret';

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

export function wajibMasuk(...roles) {
  return async (req, _res, next) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) throw new HttpError(401, 'Sesi berakhir. Silakan masuk lagi.');

      let payload;
      try {
        payload = jwt.verify(token, SECRET);
      } catch {
        throw new HttpError(401, 'Sesi berakhir. Silakan masuk lagi.');
      }

      const [[user]] = await pool.query(
        'SELECT id_user, nama_lengkap, username, role, status_aktif FROM tb_user WHERE id_user = ?',
        [payload.id_user]
      );
      if (!user || !user.status_aktif) {
        throw new HttpError(401, 'Akun tidak aktif atau tidak ditemukan.');
      }
      if (roles.length > 0 && !roles.includes(user.role)) {
        throw new HttpError(403, 'Kamu tidak punya akses ke fitur ini.');
      }

      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}
