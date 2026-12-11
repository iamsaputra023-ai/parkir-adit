// ============================================================================
// TITIK MASUK SERVER BACKEND "GERBANG PARKIR" (EXPRESS + MYSQL)
// Mengatur CORS untuk frontend Vue (port 5174), parser JSON, pendaftaran semua
// router API (/api/auth, /api/transaksi, /api/laporan, /api master), serta
// middleware penanganan error 404 dan error terpusat.
// ============================================================================
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import masterRoutes from './routes/master.js';
import transaksiRoutes from './routes/transaksi.js';
import laporanRoutes from './routes/laporan.js';
import { HttpError } from './db.js';

// Port server backend (default 4100, bisa diganti lewat environment variable PORT).
const PORT = Number(process.env.PORT || 4100);
const app = express();

// Izinkan request lintas-origin hanya dari alamat frontend Vue (default localhost:5174).
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5174' }));
// Middleware agar Express otomatis membaca body request berformat JSON ke req.body.
app.use(express.json());

// [KISI 6 - Kualitas Kode & Arsitektur: Routing modular per domain fitur]
// Daftarkan modul route sesuai domain fitur masing-masing.
app.use('/api/auth', authRoutes);
app.use('/api/transaksi', transaksiRoutes);
app.use('/api/laporan', laporanRoutes);
app.use('/api', masterRoutes);

// [KISI 6 - Kualitas Kode & Arsitektur: Penanganan 404 & error handler global terpusat]
// Penangkap endpoint /api/* yang tidak cocok dengan route mana pun di atas.
app.use('/api', (_req, _res, next) => {
  next(new HttpError(404, 'Alamat tidak ditemukan.'));
});

// Middleware error global: mengirim status HTTP (4xx/5xx) dan pesan JSON yang rapi ke frontend.
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  const message = status >= 500 ? (err.message || 'Kesalahan pada server.') : err.message;
  res.status(status).json({ message });
});

// Jalankan server HTTP pada port yang ditentukan.
app.listen(PORT, () => {
  console.log(`Backend Gerbang Parkir aktif di http://localhost:${PORT}/api`);
});
