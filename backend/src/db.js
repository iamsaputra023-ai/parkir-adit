import mysql from 'mysql2/promise';

const env = process.env;

export const pool = mysql.createPool({
  host: env.DB_HOST || 'localhost',
  user: env.DB_USER || 'root',
  password: env.DB_PASS ?? '',
  database: env.DB_NAME || 'parkir',
  waitForConnections: true,
  connectionLimit: 10,
  timezone: 'local'
});

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function catatLog(conn, idUser, aktivitas) {
  await conn.query(
    'INSERT INTO tb_log_aktivitas (id_user, aktivitas, waktu_aktivitas) VALUES (?, ?, NOW())',
    [idUser ?? null, String(aktivitas).slice(0, 100)]
  );
}

export const tangani = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
