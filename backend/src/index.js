import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import masterRoutes from './routes/master.js';
import transaksiRoutes from './routes/transaksi.js';
import laporanRoutes from './routes/laporan.js';
import { HttpError } from './db.js';

const PORT = Number(process.env.PORT || 4100);
const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5174' }));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/transaksi', transaksiRoutes);
app.use('/api/laporan', laporanRoutes);
app.use('/api', masterRoutes);

app.use('/api', (_req, _res, next) => {
  next(new HttpError(404, 'Alamat tidak ditemukan.'));
});

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  const message = status >= 500 ? (err.message || 'Kesalahan pada server.') : err.message;
  res.status(status).json({ message });
});

app.listen(PORT, () => {
  console.log(`Backend Gerbang Parkir aktif di http://localhost:${PORT}/api`);
});
