// ============================================================================
// ROUTE RINGKASAN, LOG AKTIVITAS, & CRUD DATA MASTER (/api/*)
// Berisi endpoint:
// - /ringkasan : statistik real-time untuk halaman Beranda (semua role)
// - /logs      : 200 log aktivitas terbaru (khusus admin)
// - /users, /tarif, /area, /kendaraan : operasi CRUD lengkap dengan validasi & log
// ============================================================================
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { catatLog, HttpError, pool, tangani } from '../db.js';
import { cabutSesiUser, wajibMasuk } from '../auth.js';

const router = Router();

// Helper validasi field wajib: melempar 400 Bad Request jika ada kolom kosong/undefined.
function wajib(body, ...kolom) {
  for (const k of kolom) {
    if (body[k] === undefined || body[k] === null || String(body[k]).trim() === '') {
      throw new HttpError(400, `${k} wajib diisi.`);
    }
  }
}

// [KISI 6 - Kualitas Kode & Arsitektur: Mapping error SQL (duplicate / FK constraint) ke HTTP 409]
// Terjemahkan kode error MySQL (duplikat UNIQUE / bentrok FOREIGN KEY saat DELETE) menjadi pesan ramah 409 Conflict.
function mapErrorSql(err) {
  if (err?.code === 'ER_DUP_ENTRY') return new HttpError(409, 'Data ini sudah ada.');
  if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
    return new HttpError(409, 'Data masih dipakai transaksi, jadi tidak bisa dihapus.');
  }
  return err;
}

// GET /api/ringkasan: agregasi kendaraan di dalam, sisa slot kosong, serta jumlah & omzet hari ini.
router.get('/ringkasan', wajibMasuk(), tangani(async (_req, res) => {
  const [[dalam]] = await pool.query("SELECT COUNT(*) AS cnt FROM tb_transaksi WHERE status = 'masuk'");
  const [[slot]] = await pool.query('SELECT COALESCE(SUM(GREATEST(0, kapasitas - terisi)), 0) AS kosong FROM tb_area_parkir');
  const [[hariIni]] = await pool.query(
    "SELECT COUNT(*) AS trx, COALESCE(SUM(biaya_total), 0) AS pendapatan FROM tb_transaksi WHERE status = 'keluar' AND DATE(waktu_keluar) = CURDATE()"
  );
  res.json({
    kendaraan_di_dalam: Number(dalam.cnt),
    slot_kosong: Number(slot.kosong),
    transaksi_hari_ini: Number(hariIni.trx),
    pendapatan_hari_ini: Number(hariIni.pendapatan)
  });
}));

// [KISI 3 - Log Aktivitas Admin: Ambil log aktivitas dengan filter pencarian teks & rentang tanggal]
// [KISI 2 - Autorisasi Multi-Role: Khusus role admin]
// GET /api/logs: ambil 200 catatan aktivitas terbaru beserta filter teks & rentang tanggal (khusus admin).
router.get('/logs', wajibMasuk('admin'), tangani(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const dari = String(req.query.dari || '').trim();
  const sampai = String(req.query.sampai || '').trim();
  const where = [];
  const params = [];
  if (q) {
    where.push('(u.username LIKE ? OR l.aktivitas LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (dari) {
    where.push('l.waktu_aktivitas >= ?');
    params.push(`${dari} 00:00:00`);
  }
  if (sampai) {
    where.push('l.waktu_aktivitas <= ?');
    params.push(`${sampai} 23:59:59`);
  }
  const sqlWhere = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT l.id_log, l.id_user, COALESCE(u.username, '-') AS username, l.aktivitas, l.waktu_aktivitas
     FROM tb_log_aktivitas l
     LEFT JOIN tb_user u ON u.id_user = l.id_user
     ${sqlWhere}
     ORDER BY l.id_log DESC
     LIMIT 200`,
    params
  );
  res.json(rows);
}));

// [KISI 3 - Master Data CRUD: CRUD Users (khusus admin) dengan hash bcrypt & revoke sesi]
// ---- USERS (khusus admin; kolom password selalu disaring agar tidak bocor ke response) ----
router.get('/users', wajibMasuk('admin'), tangani(async (_req, res) => {
  const [rows] = await pool.query(
    'SELECT id_user, nama_lengkap, username, role, status_aktif FROM tb_user ORDER BY id_user ASC'
  );
  res.json(rows);
}));

// Tambah akun user baru dengan password di-hash bcrypt (salt rounds 10).
router.post('/users', wajibMasuk('admin'), tangani(async (req, res) => {
  const b = req.body || {};
  wajib(b, 'nama_lengkap', 'username', 'password', 'role');
  const hash = await bcrypt.hash(String(b.password), 10);
  const statusAktif = b.status_aktif === undefined ? 1 : Number(Boolean(Number(b.status_aktif)));
  try {
    const [r] = await pool.query(
      'INSERT INTO tb_user (nama_lengkap, username, password, role, status_aktif) VALUES (?, ?, ?, ?, ?)',
      [String(b.nama_lengkap).trim(), String(b.username).trim(), hash, b.role, statusAktif]
    );
    await catatLog(pool, req.user.id_user, `Menambah users #${r.insertId}`);
    const [[saved]] = await pool.query(
      'SELECT id_user, nama_lengkap, username, role, status_aktif FROM tb_user WHERE id_user = ?',
      [r.insertId]
    );
    res.json(saved);
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

// Ubah user: jika kolom password diisi, hash ulang; jika kosong, pertahankan password lama.
router.put('/users/:id', wajibMasuk('admin'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  wajib(b, 'nama_lengkap', 'username', 'role');
  const [[existing]] = await pool.query('SELECT id_user FROM tb_user WHERE id_user = ?', [id]);
  if (!existing) throw new HttpError(404, 'Data tidak ditemukan.');

  const statusAktif = b.status_aktif === undefined ? 1 : Number(Boolean(Number(b.status_aktif)));
  try {
    if (b.password && String(b.password).trim() !== '') {
      const hash = await bcrypt.hash(String(b.password), 10);
      await pool.query(
        'UPDATE tb_user SET nama_lengkap = ?, username = ?, password = ?, role = ?, status_aktif = ? WHERE id_user = ?',
        [String(b.nama_lengkap).trim(), String(b.username).trim(), hash, b.role, statusAktif, id]
      );
      cabutSesiUser(id);
    } else {
      await pool.query(
        'UPDATE tb_user SET nama_lengkap = ?, username = ?, role = ?, status_aktif = ? WHERE id_user = ?',
        [String(b.nama_lengkap).trim(), String(b.username).trim(), b.role, statusAktif, id]
      );
      if (!statusAktif) cabutSesiUser(id);
    }
    await catatLog(pool, req.user.id_user, `Mengubah users #${id}`);
    const [[saved]] = await pool.query(
      'SELECT id_user, nama_lengkap, username, role, status_aktif FROM tb_user WHERE id_user = ?',
      [id]
    );
    res.json(saved);
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

// Hapus user: cegah admin menghapus akunnya sendiri yang sedang aktif login.
router.delete('/users/:id', wajibMasuk('admin'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id_user) {
    throw new HttpError(409, 'Akun yang sedang dipakai tidak bisa dihapus.');
  }
  const [r] = await pool.query('DELETE FROM tb_user WHERE id_user = ?', [id]);
  if (r.affectedRows === 0) throw new HttpError(404, 'Data tidak ditemukan.');
  cabutSesiUser(id);
  await catatLog(pool, req.user.id_user, `Menghapus users #${id}`);
  res.json({ message: 'Data dihapus.' });
}));

// [KISI 3 - Master Data CRUD: CRUD Tarif parkir dengan audit log]
// ---- TARIF (GET boleh semua role untuk dropdown Pos/Beranda, ubah/hapus khusus admin) ----
router.get('/tarif', wajibMasuk(), tangani(async (_req, res) => {
  const [rows] = await pool.query('SELECT id_tarif, jenis_kendaraan, tarif_per_jam FROM tb_tarif ORDER BY id_tarif ASC');
  res.json(rows.map(r => ({ ...r, tarif_per_jam: Number(r.tarif_per_jam) })));
}));

router.post('/tarif', wajibMasuk('admin'), tangani(async (req, res) => {
  const b = req.body || {};
  wajib(b, 'jenis_kendaraan', 'tarif_per_jam');
  try {
    const [r] = await pool.query(
      'INSERT INTO tb_tarif (jenis_kendaraan, tarif_per_jam) VALUES (?, ?)',
      [b.jenis_kendaraan, Number(b.tarif_per_jam)]
    );
    await catatLog(pool, req.user.id_user, `Menambah tarif #${r.insertId}`);
    const [[saved]] = await pool.query('SELECT id_tarif, jenis_kendaraan, tarif_per_jam FROM tb_tarif WHERE id_tarif = ?', [r.insertId]);
    res.json({ ...saved, tarif_per_jam: Number(saved.tarif_per_jam) });
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

router.put('/tarif/:id', wajibMasuk('admin'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  wajib(b, 'jenis_kendaraan', 'tarif_per_jam');
  try {
    const [r] = await pool.query(
      'UPDATE tb_tarif SET jenis_kendaraan = ?, tarif_per_jam = ? WHERE id_tarif = ?',
      [b.jenis_kendaraan, Number(b.tarif_per_jam), id]
    );
    if (r.affectedRows === 0) throw new HttpError(404, 'Data tidak ditemukan.');
    await catatLog(pool, req.user.id_user, `Mengubah tarif #${id}`);
    const [[saved]] = await pool.query('SELECT id_tarif, jenis_kendaraan, tarif_per_jam FROM tb_tarif WHERE id_tarif = ?', [id]);
    res.json({ ...saved, tarif_per_jam: Number(saved.tarif_per_jam) });
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

router.delete('/tarif/:id', wajibMasuk('admin'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [r] = await pool.query('DELETE FROM tb_tarif WHERE id_tarif = ?', [id]);
    if (r.affectedRows === 0) throw new HttpError(404, 'Data tidak ditemukan.');
    await catatLog(pool, req.user.id_user, `Menghapus tarif #${id}`);
    res.json({ message: 'Data dihapus.' });
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

// [KISI 3 - Master Data CRUD: CRUD Area parkir dengan audit log]
// ---- AREA PARKIR (GET semua role, tambah/ubah/hapus khusus admin) ----
router.get('/area', wajibMasuk(), tangani(async (_req, res) => {
  const [rows] = await pool.query('SELECT id_area, nama_area, kapasitas, terisi FROM tb_area_parkir ORDER BY id_area ASC');
  res.json(rows);
}));

router.post('/area', wajibMasuk('admin'), tangani(async (req, res) => {
  const b = req.body || {};
  wajib(b, 'nama_area', 'kapasitas');
  try {
    const [r] = await pool.query(
      'INSERT INTO tb_area_parkir (nama_area, kapasitas, terisi) VALUES (?, ?, 0)',
      [String(b.nama_area).trim(), Number(b.kapasitas)]
    );
    await catatLog(pool, req.user.id_user, `Menambah area #${r.insertId}`);
    const [[saved]] = await pool.query('SELECT id_area, nama_area, kapasitas, terisi FROM tb_area_parkir WHERE id_area = ?', [r.insertId]);
    res.json(saved);
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

router.put('/area/:id', wajibMasuk('admin'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  wajib(b, 'nama_area', 'kapasitas');
  try {
    const [r] = await pool.query(
      'UPDATE tb_area_parkir SET nama_area = ?, kapasitas = ? WHERE id_area = ?',
      [String(b.nama_area).trim(), Number(b.kapasitas), id]
    );
    if (r.affectedRows === 0) throw new HttpError(404, 'Data tidak ditemukan.');
    await catatLog(pool, req.user.id_user, `Mengubah area #${id}`);
    const [[saved]] = await pool.query('SELECT id_area, nama_area, kapasitas, terisi FROM tb_area_parkir WHERE id_area = ?', [id]);
    res.json(saved);
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

router.delete('/area/:id', wajibMasuk('admin'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [r] = await pool.query('DELETE FROM tb_area_parkir WHERE id_area = ?', [id]);
    if (r.affectedRows === 0) throw new HttpError(404, 'Data tidak ditemukan.');
    await catatLog(pool, req.user.id_user, `Menghapus area #${id}`);
    res.json({ message: 'Data dihapus.' });
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

// [KISI 3 - Master Data CRUD: CRUD Kendaraan dengan normalisasi plat & audit log]
// ---- KENDARAAN (khusus admin; plat otomatis dinormalisasi huruf besar) ----
router.get('/kendaraan', wajibMasuk('admin'), tangani(async (_req, res) => {
  const [rows] = await pool.query(
    'SELECT id_kendaraan, plat_nomor, jenis_kendaraan, warna, pemilik, id_user FROM tb_kendaraan ORDER BY id_kendaraan DESC'
  );
  res.json(rows);
}));

router.post('/kendaraan', wajibMasuk('admin'), tangani(async (req, res) => {
  const b = req.body || {};
  wajib(b, 'plat_nomor', 'jenis_kendaraan');
  try {
    const [r] = await pool.query(
      'INSERT INTO tb_kendaraan (plat_nomor, jenis_kendaraan, warna, pemilik, id_user) VALUES (?, ?, ?, ?, ?)',
      [String(b.plat_nomor).trim().toUpperCase(), b.jenis_kendaraan, b.warna || '-', b.pemilik || '-', req.user.id_user]
    );
    await catatLog(pool, req.user.id_user, `Menambah kendaraan #${r.insertId}`);
    const [[saved]] = await pool.query('SELECT id_kendaraan, plat_nomor, jenis_kendaraan, warna, pemilik, id_user FROM tb_kendaraan WHERE id_kendaraan = ?', [r.insertId]);
    res.json(saved);
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

router.put('/kendaraan/:id', wajibMasuk('admin'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  wajib(b, 'plat_nomor', 'jenis_kendaraan');
  try {
    const [r] = await pool.query(
      'UPDATE tb_kendaraan SET plat_nomor = ?, jenis_kendaraan = ?, warna = ?, pemilik = ? WHERE id_kendaraan = ?',
      [String(b.plat_nomor).trim().toUpperCase(), b.jenis_kendaraan, b.warna || '-', b.pemilik || '-', id]
    );
    if (r.affectedRows === 0) throw new HttpError(404, 'Data tidak ditemukan.');
    await catatLog(pool, req.user.id_user, `Mengubah kendaraan #${id}`);
    const [[saved]] = await pool.query('SELECT id_kendaraan, plat_nomor, jenis_kendaraan, warna, pemilik, id_user FROM tb_kendaraan WHERE id_kendaraan = ?', [id]);
    res.json(saved);
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

router.delete('/kendaraan/:id', wajibMasuk('admin'), tangani(async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [r] = await pool.query('DELETE FROM tb_kendaraan WHERE id_kendaraan = ?', [id]);
    if (r.affectedRows === 0) throw new HttpError(404, 'Data tidak ditemukan.');
    await catatLog(pool, req.user.id_user, `Menghapus kendaraan #${id}`);
    res.json({ message: 'Data dihapus.' });
  } catch (err) {
    throw mapErrorSql(err);
  }
}));

export default router;
