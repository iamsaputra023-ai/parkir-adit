// ============================================================================
// ROUTE LAPORAN PENDAPATAN KHUSUS OWNER (/api/laporan)
// Filter rentang tanggal ramah index (00:00:00 s/d 23:59:59) + agregasi SUM/COUNT SQL.
// ============================================================================
import { Router } from 'express';
import { HttpError, pool, tangani } from '../db.js';
import { wajibMasuk } from '../auth.js';

const router = Router();
const RE_TGL = /^\d{4}-\d{2}-\d{2}$/;

// [KISI 5 - Rekap Transaksi Owner: Validasi format & rentang tanggal laporan]
// [KISI 2 - Autorisasi Multi-Role: Khusus role owner]
// GET /api/laporan?dari=YYYY-MM-DD&sampai=YYYY-MM-DD (khusus role 'owner').
router.get('/', wajibMasuk('owner'), tangani(async (req, res) => {
  const today = new Date().toLocaleDateString('sv-SE');
  const rawDari = String(req.query.dari || '').trim();
  const rawSampai = String(req.query.sampai || '').trim();
  const dari = rawDari || '1970-01-01';
  const sampai = rawSampai || today;
  if (!RE_TGL.test(dari) || !RE_TGL.test(sampai)) {
    throw new HttpError(400, 'Format tanggal harus YYYY-MM-DD.');
  }
  if ((rawDari && rawDari > today) || (rawSampai && rawSampai > today)) {
    throw new HttpError(400, 'Tanggal rekap transaksi tidak boleh lewat dari hari ini.');
  }
  if (dari > sampai) {
    throw new HttpError(400, 'Tanggal awal tidak boleh setelah tanggal akhir.');
  }

  // [KISI 5 - Rekap Transaksi Owner: Filter rentang waktu 00:00:00 s/d 23:59:59 ramah index]
  // Batas penuh awal hari (00:00:00) s/d akhir hari (23:59:59) agar kolom waktu_keluar bisa memakai index.
  const mulai = `${dari} 00:00:00`;
  const akhir = `${sampai} 23:59:59`;

  // [KISI 5 - Rekap Transaksi Owner: Agregasi SQL COUNT & SUM pendapatan di server]
  // [KISI 6 - Kualitas Kode & Arsitektur: Parameterized query untuk filter laporan]
  const [[agregat]] = await pool.query(
    `SELECT COUNT(*) AS total_transaksi, COALESCE(SUM(biaya_total), 0) AS total_pendapatan
     FROM tb_transaksi
     WHERE status = 'keluar' AND waktu_keluar >= ? AND waktu_keluar <= ?`,
    [mulai, akhir]
  );

  const [rows] = await pool.query(
    `SELECT t.id_parkir, t.waktu_masuk, t.waktu_keluar, t.durasi_jam, t.biaya_total, t.status,
            k.plat_nomor, tr.jenis_kendaraan, tr.tarif_per_jam, a.nama_area,
            COALESCE(u.nama_lengkap, '-') AS petugas
     FROM tb_transaksi t
     JOIN tb_kendaraan k ON k.id_kendaraan = t.id_kendaraan
     JOIN tb_tarif tr ON tr.id_tarif = t.id_tarif
     JOIN tb_area_parkir a ON a.id_area = t.id_area
     LEFT JOIN tb_user u ON u.id_user = t.id_user
     WHERE t.status = 'keluar' AND t.waktu_keluar >= ? AND t.waktu_keluar <= ?
     ORDER BY t.waktu_keluar DESC`,
    [mulai, akhir]
  );

  const data = rows.map(r => ({
    id_parkir: r.id_parkir,
    plat_nomor: r.plat_nomor,
    jenis_kendaraan: r.jenis_kendaraan,
    nama_area: r.nama_area,
    tarif_per_jam: Number(r.tarif_per_jam),
    waktu_masuk: new Date(r.waktu_masuk).toISOString(),
    waktu_keluar: new Date(r.waktu_keluar).toISOString(),
    durasi_jam: Number(r.durasi_jam),
    biaya_total: Number(r.biaya_total),
    status: r.status,
    petugas: r.petugas
  }));

  res.json({
    total_pendapatan: Number(agregat.total_pendapatan),
    total_transaksi: Number(agregat.total_transaksi),
    data
  });
}));

export default router;
