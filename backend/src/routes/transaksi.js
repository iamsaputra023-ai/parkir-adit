import { Router } from 'express';
import { catatLog, HttpError, pool, tangani } from '../db.js';
import { wajibMasuk } from '../auth.js';

const router = Router();

function formatTiket(row) {
  return {
    id_parkir: row.id_parkir,
    plat_nomor: row.plat_nomor,
    jenis_kendaraan: row.jenis_kendaraan,
    nama_area: row.nama_area,
    tarif_per_jam: Number(row.tarif_per_jam),
    waktu_masuk: new Date(row.waktu_masuk).toISOString(),
    petugas: row.petugas || '-'
  };
}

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

const SELECT_TIKET = `
  SELECT t.id_parkir, t.id_area, t.waktu_masuk, t.waktu_keluar, t.durasi_jam, t.biaya_total, t.status,
         k.plat_nomor, tr.jenis_kendaraan, tr.tarif_per_jam, a.nama_area, u.nama_lengkap AS petugas
  FROM tb_transaksi t
  JOIN tb_kendaraan k ON k.id_kendaraan = t.id_kendaraan
  JOIN tb_tarif tr ON tr.id_tarif = t.id_tarif
  JOIN tb_area_parkir a ON a.id_area = t.id_area
  LEFT JOIN tb_user u ON u.id_user = t.id_user
`;

router.get('/aktif', wajibMasuk('petugas'), tangani(async (req, res) => {
  const q = String(req.query.q || '').trim().toUpperCase();
  const [rows] = await pool.query(
    `${SELECT_TIKET} WHERE t.status = 'masuk' ORDER BY t.id_parkir DESC`
  );
  const filtered = q
    ? rows.filter(r => r.plat_nomor.toUpperCase().includes(q) || String(r.id_parkir).includes(q))
    : rows;
  res.json(filtered.map(formatTiket));
}));

router.post('/masuk', wajibMasuk('petugas'), tangani(async (req, res) => {
  const { plat_nomor, id_tarif, id_area, warna, pemilik } = req.body || {};
  if (!plat_nomor || !id_tarif || !id_area) {
    throw new HttpError(400, 'Plat nomor, jenis tarif, dan area wajib diisi.');
  }

  const plat = String(plat_nomor).trim().toUpperCase();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[tarif]] = await conn.query('SELECT id_tarif, jenis_kendaraan FROM tb_tarif WHERE id_tarif = ?', [Number(id_tarif)]);
    if (!tarif) throw new HttpError(400, 'Tarif tidak ditemukan.');

    const [[area]] = await conn.query('SELECT id_area, kapasitas, terisi FROM tb_area_parkir WHERE id_area = ? FOR UPDATE', [Number(id_area)]);
    if (!area) throw new HttpError(400, 'Area tidak ditemukan.');

    let [[kendaraan]] = await conn.query('SELECT id_kendaraan FROM tb_kendaraan WHERE plat_nomor = ? FOR UPDATE', [plat]);
    if (kendaraan) {
      const [[masihDiDalam]] = await conn.query(
        "SELECT id_parkir FROM tb_transaksi WHERE id_kendaraan = ? AND status = 'masuk' LIMIT 1",
        [kendaraan.id_kendaraan]
      );
      if (masihDiDalam) throw new HttpError(409, 'Kendaraan ini masih tercatat parkir.');
    }

    if (area.terisi >= area.kapasitas) {
      throw new HttpError(409, 'Area sudah penuh.');
    }

    if (!kendaraan) {
      const [insK] = await conn.query(
        'INSERT INTO tb_kendaraan (plat_nomor, jenis_kendaraan, warna, pemilik, id_user) VALUES (?, ?, ?, ?, ?)',
        [plat, tarif.jenis_kendaraan, warna || '-', pemilik || '-', req.user.id_user]
      );
      kendaraan = { id_kendaraan: insK.insertId };
    }

    const [insT] = await conn.query(
      "INSERT INTO tb_transaksi (id_kendaraan, waktu_masuk, id_tarif, status, id_user, id_area) VALUES (?, NOW(), ?, 'masuk', ?, ?)",
      [kendaraan.id_kendaraan, tarif.id_tarif, req.user.id_user, area.id_area]
    );
    await conn.query('UPDATE tb_area_parkir SET terisi = terisi + 1 WHERE id_area = ?', [area.id_area]);
    await catatLog(conn, req.user.id_user, `Kendaraan masuk ${plat}`);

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

router.get('/:id/tagihan', wajibMasuk('petugas'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  const [[row]] = await pool.query(`${SELECT_TIKET} WHERE t.id_parkir = ? AND t.status = 'masuk'`, [id]);
  if (!row) throw new HttpError(404, 'Transaksi aktif tidak ditemukan.');
  res.json(hitungTagihan(row));
}));

router.post('/:id/keluar', wajibMasuk('petugas'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[row]] = await conn.query(
      `${SELECT_TIKET} WHERE t.id_parkir = ? AND t.status = 'masuk' FOR UPDATE`,
      [id]
    );
    if (!row) throw new HttpError(404, 'Transaksi aktif tidak ditemukan.');

    const [[nowRow]] = await conn.query('SELECT NOW() AS sekarang');
    const sekarang = new Date(nowRow.sekarang);
    const estimasi = hitungTagihan(row, sekarang);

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
