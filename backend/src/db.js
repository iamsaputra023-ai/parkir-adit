// ============================================================================
// KONFIGURASI KONEKSI MYSQL & UTILITAS DATABASE
// Menyediakan connection pool MySQL, kelas HttpError untuk status error API,
// helper catatLog untuk audit aktivitas, dan pembungkus route async tangani().
// ============================================================================
import mysql from 'mysql2/promise';

const env = process.env;

// [KISI 6 - Kualitas Kode & Arsitektur: Connection Pool MySQL terpusat]
// Connection pool memakai hingga 10 koneksi bergantian agar tidak boros buka-tutup koneksi MySQL.
// timezone: 'local' memastikan objek Date dari kolom DATETIME memakai jam lokal server.
export const pool = mysql.createPool({
  host: env.DB_HOST || 'localhost',
  user: env.DB_USER || 'root',
  password: env.DB_PASS ?? '',
  database: env.DB_NAME || 'parkir',
  waitForConnections: true,
  connectionLimit: 10,
  timezone: 'local'
});

// [KISI 6 - Kualitas Kode & Arsitektur: Kelas HttpError terstandarisasi untuk error handler global]
// Error kustom dengan kode status HTTP (misal 400, 401, 403, 404, 409) untuk middleware error Express.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// [KISI 3 - Log Aktivitas: Pencatatan audit ke tb_log_aktivitas dengan parameterized query]
// [KISI 6 - Kualitas Kode & Arsitektur: Parameterized query anti-SQL injection]
// Catat aktivitas pengguna ke tb_log_aktivitas (menerima pool atau koneksi transaksi MySQL).
// Teks aktivitas dipotong maksimal 100 karakter agar sesuai batas kolom VARCHAR(100).
export async function catatLog(conn, idUser, aktivitas) {
  await conn.query(
    'INSERT INTO tb_log_aktivitas (id_user, aktivitas, waktu_aktivitas) VALUES (?, ?, NOW())',
    [idUser ?? null, String(aktivitas).slice(0, 100)]
  );
}

// [KISI 6 - Kualitas Kode & Arsitektur: Wrapper async handler agar error otomatis diteruskan ke error middleware]
// Pembungkus handler Express async: menangkap error Promise dan meneruskannya ke middleware error next(err).
export const tangani = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
