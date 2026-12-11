// ============================================================================
// ROUTE TRANSAKSI PARKIR KHUSUS PETUGAS (/api/transaksi/*)
// Menangani seluruh alur gerbang masuk & keluar dengan transaksi database (BEGIN/COMMIT/ROLLBACK)
// dan penguncian baris (FOR UPDATE) agar hitungan kapasitas area tetap akurat walau bersamaan.
// ============================================================================
import { Router } from 'express';
import { catatLog, HttpError, pool, tangani } from '../db.js';
import { wajibMasuk } from '../auth.js';

const router = Router();

// [KISI 4 - Transaksi Parkir: Format data struk/tiket masuk dari hasil JOIN]
// Bentuk objek tiket masuk yang dikirim ke frontend (untuk daftar aktif & cetak karcis).
function formatTiket(row) {
  return {
    id_parkir: row.id_parkir,
    id_area: row.id_area,
    plat_nomor: row.plat_nomor,
    jenis_kendaraan: row.jenis_kendaraan,
    nama_area: row.nama_area,
    tarif_per_jam: Number(row.tarif_per_jam),
    waktu_masuk: new Date(row.waktu_masuk).toISOString(),
    petugas: row.petugas || '-'
  };
}

// [KISI 4 - Transaksi Parkir: Perhitungan durasi (pembulatan ke atas, min 1 jam) & biaya total di server]
// Hitung estimasi atau final tagihan parkir:
// Durasi = pembulatan ke atas per jam, minimal 1 jam (3.600.000 ms). Total = durasiJam * tarif_per_jam.
function hitungTagihan(row, waktuKeluarDate = new Date()) {
  const masuk = new Date(row.waktu_masuk);
  const keluar = row.waktu_keluar ? new Date(row.waktu_keluar) : waktuKeluarDate;
  const durasiJam = row.durasi_jam
    ? Number(row.durasi_jam)
    : Math.max(1, Math.ceil((keluar.getTime() - masuk.getTime()) / 3600000));
  const tarifPerJam = Number(row.tarif_per_jam);
  const biayaTotal = row.biaya_total !== null && row.biaya_total !== undefined
    ? Number(row.biaya_total)
    : durasiJam * tarifPerJam;

  return {
    ...formatTiket(row),
    waktu_keluar: keluar.toISOString(),
    durasi_jam: durasiJam,
    biaya_total: biayaTotal
  };
}

// Query dasar JOIN 4 tabel untuk mengambil data lengkap satu tiket parkir.
const SELECT_TIKET = `
  SELECT t.id_parkir, t.id_area, t.waktu_masuk, t.waktu_keluar, t.durasi_jam, t.biaya_total, t.status,
         k.plat_nomor, tr.jenis_kendaraan, tr.tarif_per_jam, a.nama_area, u.nama_lengkap AS petugas
  FROM tb_transaksi t
  JOIN tb_kendaraan k ON k.id_kendaraan = t.id_kendaraan
  JOIN tb_tarif tr ON tr.id_tarif = t.id_tarif
  JOIN tb_area_parkir a ON a.id_area = t.id_area
  LEFT JOIN tb_user u ON u.id_user = t.id_user
`;

// [KISI 4 - Transaksi Parkir: Daftar kendaraan aktif parkir dengan filter pencarian plat/ID]
// GET /api/transaksi/aktif: daftar kendaraan yang masih parkir (read-only untuk semua role agar denah & live feed tampil plat asli).
router.get('/aktif', wajibMasuk('admin', 'petugas', 'owner'), tangani(async (req, res) => {
  const q = String(req.query.q || '').trim().toUpperCase();
  const [rows] = await pool.query(
    `${SELECT_TIKET} WHERE t.status = 'masuk' ORDER BY t.id_parkir DESC`
  );
  const filtered = q
    ? rows.filter(r => r.plat_nomor.toUpperCase().includes(q) || String(r.id_parkir).includes(q))
    : rows;
  res.json(filtered.map(formatTiket));
}));

// [KISI 4 - Transaksi Parkir: Kendaraan masuk atomik (BEGIN/COMMIT/ROLLBACK), kunci area FOR UPDATE, anti-duplikasi plat aktif]
// [KISI 2 - Autorisasi Multi-Role: Khusus role petugas]
// POST /api/transaksi/masuk: catat kendaraan masuk dalam satu transaksi database atomik.
router.post('/masuk', wajibMasuk('petugas'), tangani(async (req, res) => {
  const { plat_nomor, id_tarif, id_area, warna, pemilik } = req.body || {};
  if (!plat_nomor || !id_tarif || !id_area) {
    throw new HttpError(400, 'Plat nomor, jenis tarif, dan area wajib diisi.');
  }

  const plat = String(plat_nomor).trim().toUpperCase().replace(/\s+/g, ' ');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Pastikan tarif valid.
    const [[tarif]] = await conn.query('SELECT id_tarif, jenis_kendaraan FROM tb_tarif WHERE id_tarif = ?', [Number(id_tarif)]);
    if (!tarif) throw new HttpError(400, 'Tarif tidak ditemukan.');

    // 2. Kunci baris area (FOR UPDATE) agar dua request bersamaan tidak melebihi kapasitas.
    const [[area]] = await conn.query('SELECT id_area, kapasitas, terisi FROM tb_area_parkir WHERE id_area = ? FOR UPDATE', [Number(id_area)]);
    if (!area) throw new HttpError(400, 'Area tidak ditemukan.');

    // [KISI 4 - Transaksi Parkir: Anti-duplikasi kendaraan aktif & konsistensi jenis kendaraan terdaftar]
    // 3. Cek apakah kendaraan sudah terdaftar; pastikan jenisnya sama dan tidak sedang parkir (status='masuk').
    let [[kendaraan]] = await conn.query('SELECT id_kendaraan, jenis_kendaraan FROM tb_kendaraan WHERE plat_nomor = ? FOR UPDATE', [plat]);
    if (kendaraan) {
      if (String(kendaraan.jenis_kendaraan).toLowerCase() !== String(tarif.jenis_kendaraan).toLowerCase()) {
        throw new HttpError(
          409,
          `Plat ${plat} sudah terdaftar sebagai ${kendaraan.jenis_kendaraan}. Pilih jenis kendaraan yang sama!`
        );
      }
      const [[masihDiDalam]] = await conn.query(
        "SELECT id_parkir FROM tb_transaksi WHERE id_kendaraan = ? AND status = 'masuk' LIMIT 1",
        [kendaraan.id_kendaraan]
      );
      if (masihDiDalam) throw new HttpError(409, 'Kendaraan ini masih tercatat parkir.');
    }

    if (area.terisi >= area.kapasitas) {
      throw new HttpError(409, 'Area sudah penuh.');
    }

    // 4. Jika plat belum ada di master kendaraan, daftarkan otomatis.
    if (!kendaraan) {
      const [insK] = await conn.query(
        'INSERT INTO tb_kendaraan (plat_nomor, jenis_kendaraan, warna, pemilik, id_user) VALUES (?, ?, ?, ?, ?)',
        [plat, tarif.jenis_kendaraan, warna || '-', pemilik || '-', req.user.id_user]
      );
      kendaraan = { id_kendaraan: insK.insertId };
    }

    // 5. Simpan tiket masuk, tambah slot terisi +1, dan catat log aktivitas.
    const [insT] = await conn.query(
      "INSERT INTO tb_transaksi (id_kendaraan, waktu_masuk, id_tarif, status, id_user, id_area) VALUES (?, NOW(), ?, 'masuk', ?, ?)",
      [kendaraan.id_kendaraan, tarif.id_tarif, req.user.id_user, area.id_area]
    );
    await conn.query('UPDATE tb_area_parkir SET terisi = terisi + 1 WHERE id_area = ?', [area.id_area]);
    await catatLog(conn, req.user.id_user, `Kendaraan masuk ${plat}`);

    // 6. Ambil kembali detail tiket hasil JOIN untuk dicetak frontend, lalu commit transaksi.
    const [[row]] = await conn.query(`${SELECT_TIKET} WHERE t.id_parkir = ?`, [insT.insertId]);
    await conn.commit();
    res.status(201).json(formatTiket(row));
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

// [KISI 4 - Transaksi Parkir: Pratinjau tagihan/struk sebelum pembayaran selesai]
// GET /api/transaksi/:id/tagihan: pratinjau biaya parkir sementara (belum menutup transaksi).
router.get('/:id/tagihan', wajibMasuk('petugas'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  const [[row]] = await pool.query(`${SELECT_TIKET} WHERE t.id_parkir = ? AND t.status = 'masuk'`, [id]);
  if (!row) throw new HttpError(404, 'Transaksi aktif tidak ditemukan.');
  res.json(hitungTagihan(row));
}));

// [KISI 4 - Transaksi Parkir: Kendaraan keluar atomik dengan FOR UPDATE, validasi waktu_keluar < waktu_masuk, dan kembalikan struk final]
// POST /api/transaksi/:id/keluar: selesaikan pembayaran, kurangi terisi area, dan kembalikan struk final.
router.post('/:id/keluar', wajibMasuk('petugas'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Kunci baris transaksi agar tidak diproses keluar dua kali secara bersamaan.
    const [[row]] = await conn.query(
      `${SELECT_TIKET} WHERE t.id_parkir = ? AND t.status = 'masuk' FOR UPDATE`,
      [id]
    );
    if (!row) throw new HttpError(404, 'Transaksi aktif tidak ditemukan.');

    // [KISI 4 - Transaksi Parkir: Validasi waktu_keluar tidak boleh lebih awal dari waktu_masuk]
    // Gunakan jam server MySQL (NOW()) sebagai waktu keluar resmi + tolak jika lebih awal dari waktu masuk.
    const [[nowRow]] = await conn.query('SELECT NOW() AS sekarang');
    const sekarang = new Date(nowRow.sekarang);
    if (sekarang.getTime() < new Date(row.waktu_masuk).getTime()) {
      throw new HttpError(400, 'Waktu keluar tidak boleh lebih awal dari waktu masuk.');
    }
    const estimasi = hitungTagihan(row, sekarang);

    // Tutup transaksi, kurangi terisi area (minimal 0 lewat GREATEST), dan catat log keluar.
    await conn.query(
      "UPDATE tb_transaksi SET waktu_keluar = ?, durasi_jam = ?, biaya_total = ?, status = 'keluar', id_user = ? WHERE id_parkir = ?",
      [sekarang, estimasi.durasi_jam, estimasi.biaya_total, req.user.id_user, id]
    );
    await conn.query('UPDATE tb_area_parkir SET terisi = GREATEST(0, terisi - 1) WHERE id_area = ?', [row.id_area]);
    await catatLog(conn, req.user.id_user, `Kendaraan keluar ${row.plat_nomor}`);

    const [[selesai]] = await conn.query(`${SELECT_TIKET} WHERE t.id_parkir = ?`, [id]);
    await conn.commit();
    res.json(hitungTagihan(selesai));
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

export default router;
