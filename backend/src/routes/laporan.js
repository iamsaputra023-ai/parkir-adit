import { Router } from 'express';
import { pool, tangani } from '../db.js';
import { wajibMasuk } from '../auth.js';

const router = Router();

router.get('/', wajibMasuk('owner'), tangani(async (req, res) => {
  const dari = String(req.query.dari || '1970-01-01');
  const sampai = String(req.query.sampai || '2999-12-31');

  const [rows] = await pool.query(
    `SELECT t.id_parkir, t.waktu_masuk, t.waktu_keluar, t.durasi_jam, t.biaya_total,
            k.plat_nomor, tr.jenis_kendaraan, tr.tarif_per_jam, a.nama_area,
            COALESCE(u.nama_lengkap, '-') AS petugas
     FROM tb_transaksi t
     JOIN tb_kendaraan k ON k.id_kendaraan = t.id_kendaraan
     JOIN tb_tarif tr ON tr.id_tarif = t.id_tarif
     JOIN tb_area_parkir a ON a.id_area = t.id_area
     LEFT JOIN tb_user u ON u.id_user = t.id_user
     WHERE t.status = 'keluar' AND DATE(t.waktu_keluar) BETWEEN ? AND ?
     ORDER BY t.waktu_keluar DESC`,
    [dari, sampai]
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
    petugas: r.petugas
  }));

  const total_pendapatan = data.reduce((sum, item) => sum + item.biaya_total, 0);
  res.json({
    total_pendapatan,
    total_transaksi: data.length,
    data
  });
}));

export default router;
