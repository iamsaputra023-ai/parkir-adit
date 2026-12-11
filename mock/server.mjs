// ============================================================================
// SERVER API TIRUAN IN-MEMORY (MOCK SERVER)
// Dibuat sesuai docs/KONTRAK_API.md agar frontend bisa dijalankan & diuji tanpa MySQL.
// Semua data hanya disimpan di RAM (hilang saat server dimatikan). Password akun: 123456.
// ============================================================================
import { createServer } from 'node:http';

const PORT = 4100;
// Basis data sementara di memori yang meniru struktur 6 tabel MySQL.
const db = {
    users: [
        { id_user: 1, nama_lengkap: 'Admin Parkir', username: 'admin', password: '123456', role: 'admin', status_aktif: 1 },
        { id_user: 2, nama_lengkap: 'Petugas Gerbang', username: 'petugas', password: '123456', role: 'petugas', status_aktif: 1 },
        { id_user: 3, nama_lengkap: 'Pemilik Parkir', username: 'owner', password: '123456', role: 'owner', status_aktif: 1 }
    ],
    tarif: [
        { id_tarif: 1, jenis_kendaraan: 'motor', tarif_per_jam: 2000 },
        { id_tarif: 2, jenis_kendaraan: 'mobil', tarif_per_jam: 5000 },
        { id_tarif: 3, jenis_kendaraan: 'lainnya', tarif_per_jam: 10000 }
    ],
    area: [
        { id_area: 1, nama_area: 'Area A', kapasitas: 50, terisi: 0 },
        { id_area: 2, nama_area: 'Area B', kapasitas: 30, terisi: 0 },
        { id_area: 3, nama_area: 'Area C', kapasitas: 2, terisi: 0 }
    ],
    kendaraan: [],
    transaksi: [],
    logs: []
};
// Generator ID auto-increment tiruan.
let nomor = 100;
const baru = () => ++nomor;

// Error dengan kode status HTTP agar handler server bisa langsung mengirim status JSON.
class Gagal extends Error {
    constructor(status, message) { super(message); this.status = status; }
}

// Catat log baru ke awal array (terbaru di indeks 0) dan buang field password saat mengembalikan user.
const catat = (user, aktivitas) => db.logs.unshift({ id_log: baru(), id_user: user.id_user, username: user.username, aktivitas, waktu_aktivitas: new Date().toISOString() });
const tanpaPassword = ({ password, ...u }) => u;

// Pastikan kolom wajib tidak kosong.
function wajib(data, ...kolom) {
    for (const k of kolom) if (data[k] === undefined || data[k] === '') throw new Gagal(400, `${k} wajib diisi`);
}

// Cek token tiruan ("tiruan-<id_user>") pada header Authorization dan validasi role jika diminta.
function masukDari(req, ...roles) {
    const token = (req.headers.authorization ?? '').replace('Bearer ', '');
    const user = db.users.find(u => `tiruan-${u.id_user}` === token && u.status_aktif);
    if (!user) throw new Gagal(401, 'Sesi berakhir. Silakan masuk lagi.');
    if (roles.length && !roles.includes(user.role)) throw new Gagal(403, 'Kamu tidak punya akses ke fitur ini.');
    return user;
}

// Gabungkan data transaksi dengan kendaraan, area, dan tarif menjadi objek Tiket.
function tiket(t) {
    const k = db.kendaraan.find(x => x.id_kendaraan === t.id_kendaraan);
    const a = db.area.find(x => x.id_area === t.id_area);
    const r = db.tarif.find(x => x.id_tarif === t.id_tarif);
    return { id_parkir: t.id_parkir, plat_nomor: k.plat_nomor, jenis_kendaraan: r.jenis_kendaraan, nama_area: a.nama_area, tarif_per_jam: r.tarif_per_jam, waktu_masuk: t.waktu_masuk, petugas: t.petugas };
}

// Hitung durasi (dibulatkan ke atas, min 1 jam) dan total biaya parkir untuk tagihan/struk.
function tagihan(t) {
    const data = tiket(t);
    const keluar = t.waktu_keluar ?? new Date().toISOString();
    const durasi_jam = Math.max(1, Math.ceil((new Date(keluar) - new Date(t.waktu_masuk)) / 3600000));
    return { ...data, waktu_keluar: keluar, durasi_jam, biaya_total: durasi_jam * data.tarif_per_jam };
}

// Ambil transaksi aktif berdasarkan id_parkir atau lempar 404 jika tidak ditemukan/sudah keluar.
function aktif(id) {
    const t = db.transaksi.find(x => x.id_parkir === id && x.status === 'masuk');
    if (!t) throw new Gagal(404, 'Transaksi aktif tidak ditemukan.');
    return t;
}

// Pengaturan CRUD tiap data master: nama tabel, kolom id, dan kolom yang boleh diisi.
const MASTER = {
    users: { pk: 'id_user', kolom: ['nama_lengkap', 'username', 'password', 'role', 'status_aktif'], wajib: ['nama_lengkap', 'username', 'role'], unik: 'username', bersih: tanpaPassword },
    tarif: { pk: 'id_tarif', kolom: ['jenis_kendaraan', 'tarif_per_jam'], wajib: ['jenis_kendaraan', 'tarif_per_jam'], unik: 'jenis_kendaraan', dipakai: 'id_tarif' },
    area: { pk: 'id_area', kolom: ['nama_area', 'kapasitas'], wajib: ['nama_area', 'kapasitas'], unik: 'nama_area', dipakai: 'id_area' },
    kendaraan: { pk: 'id_kendaraan', kolom: ['plat_nomor', 'jenis_kendaraan', 'warna', 'pemilik'], wajib: ['plat_nomor', 'jenis_kendaraan'], unik: 'plat_nomor', dipakai: 'id_kendaraan' }
};

function crud(req, nama, id, body) {
    const m = MASTER[nama], rows = db[nama], tampil = m.bersih ?? (x => x);
    const user = req.method === 'GET' && nama !== 'users' && nama !== 'kendaraan' ? masukDari(req) : masukDari(req, 'admin');
    if (req.method === 'GET' && !id) return rows.map(tampil);

    const row = id ? rows.find(r => r[m.pk] === id) : null;
    if (id && !row) throw new Gagal(404, 'Data tidak ditemukan.');
    if (req.method === 'DELETE') {
        if (m.dipakai && db.transaksi.some(t => t[m.dipakai] === id)) throw new Gagal(409, 'Data masih dipakai transaksi, jadi tidak bisa dihapus.');
        if (nama === 'users' && id === user.id_user) throw new Gagal(409, 'Akun yang sedang dipakai tidak bisa dihapus.');
        rows.splice(rows.indexOf(row), 1);
        catat(user, `Menghapus ${nama}`);
        return { message: 'Data dihapus.' };
    }

    wajib(body, ...m.wajib);
    if (req.method === 'POST' && nama === 'users') wajib(body, 'password');
    if (rows.some(r => r !== row && r[m.unik] === body[m.unik])) throw new Gagal(409, 'Data ini sudah ada.');
    const isi = Object.fromEntries(m.kolom.filter(k => body[k] !== undefined && body[k] !== '').map(k => [k, body[k]]));
    const hasil = row ? Object.assign(row, isi) : { [m.pk]: baru(), ...(nama === 'area' ? { terisi: 0 } : {}), ...isi };
    if (!row) rows.push(hasil);
    catat(user, `${row ? 'Mengubah' : 'Menambah'} ${nama}`);
    return tampil(hasil);
}

function masuk(user, body) {
    wajib(body, 'plat_nomor', 'id_tarif', 'id_area');
    const plat = body.plat_nomor.trim().toUpperCase();
    const r = db.tarif.find(x => x.id_tarif === body.id_tarif);
    const a = db.area.find(x => x.id_area === body.id_area);
    if (!r || !a) throw new Gagal(400, 'Tarif atau area tidak ditemukan.');
    let k = db.kendaraan.find(x => x.plat_nomor === plat);
    if (k && db.transaksi.some(t => t.id_kendaraan === k.id_kendaraan && t.status === 'masuk')) throw new Gagal(409, 'Kendaraan ini masih tercatat parkir.');
    if (a.terisi >= a.kapasitas) throw new Gagal(409, 'Area sudah penuh.');
    if (!k) {
        k = { id_kendaraan: baru(), plat_nomor: plat, jenis_kendaraan: r.jenis_kendaraan, warna: body.warna || '-', pemilik: body.pemilik || '-' };
        db.kendaraan.push(k);
    }
    const t = { id_parkir: baru(), id_kendaraan: k.id_kendaraan, id_tarif: r.id_tarif, id_area: a.id_area, waktu_masuk: new Date().toISOString(), waktu_keluar: null, status: 'masuk', petugas: user.nama_lengkap };
    db.transaksi.push(t);
    a.terisi++;
    catat(user, `Kendaraan masuk ${plat}`);
    return tiket(t);
}

function keluar(user, id) {
    const t = aktif(id);
    t.waktu_keluar = new Date().toISOString();
    t.status = 'keluar';
    db.area.find(x => x.id_area === t.id_area).terisi--;
    const hasil = tagihan(t);
    catat(user, `Kendaraan keluar ${hasil.plat_nomor}`);
    return hasil;
}

function ringkasan() {
    const hariIni = new Date().toDateString();
    const selesai = db.transaksi.filter(t => t.status === 'keluar' && new Date(t.waktu_keluar).toDateString() === hariIni).map(tagihan);
    return {
        kendaraan_di_dalam: db.transaksi.filter(t => t.status === 'masuk').length,
        slot_kosong: db.area.reduce((n, a) => n + a.kapasitas - a.terisi, 0),
        transaksi_hari_ini: selesai.length,
        pendapatan_hari_ini: selesai.reduce((n, t) => n + t.biaya_total, 0)
    };
}

function laporan(url) {
    const dari = url.searchParams.get('dari') ?? '1970-01-01', sampai = url.searchParams.get('sampai') ?? '2999-12-31';
    const tgl = d => new Date(d).toLocaleDateString('sv-SE');
    const data = db.transaksi.filter(t => t.status === 'keluar' && tgl(t.waktu_keluar) >= dari && tgl(t.waktu_keluar) <= sampai).map(tagihan);
    return { total_pendapatan: data.reduce((n, t) => n + t.biaya_total, 0), total_transaksi: data.length, data };
}

function arahkan(req, url, body) {
    const [, , a, b, c] = url.pathname.split('/');
    const r = `${req.method} ${[a, b, c].filter(Boolean).join('/')}`;
    if (r === 'POST auth/login') {
        const u = db.users.find(x => x.username === body.username && x.password === body.password && x.status_aktif);
        if (!u) throw new Gagal(401, 'Username atau password salah.');
        catat(u, 'Login');
        return { token: `tiruan-${u.id_user}`, user: { id_user: u.id_user, nama_lengkap: u.nama_lengkap, username: u.username, role: u.role } };
    }
    if (r === 'POST auth/logout') { catat(masukDari(req), 'Logout'); return { message: 'Sudah keluar.' }; }
    if (r === 'GET ringkasan') { masukDari(req); return ringkasan(); }
    if (r === 'GET logs') { masukDari(req, 'admin'); return db.logs.slice(0, 200); }
    if (r === 'GET laporan') { masukDari(req, 'owner'); return laporan(url); }
    if (a === 'transaksi') {
        const user = masukDari(req, 'petugas');
        if (r === 'GET transaksi/aktif') {
            const q = (url.searchParams.get('q') ?? '').toUpperCase();
            return db.transaksi.filter(t => t.status === 'masuk').map(tiket).filter(t => t.plat_nomor.includes(q) || String(t.id_parkir).includes(q));
        }
        if (r === 'POST transaksi/masuk') return masuk(user, body);
        if (req.method === 'GET' && c === 'tagihan') return tagihan(aktif(Number(b)));
        if (req.method === 'POST' && c === 'keluar') return keluar(user, Number(b));
    }
    if (a in MASTER) return crud(req, a, b ? Number(b) : null, body);
    throw new Gagal(404, 'Alamat tidak ditemukan.');
}

createServer((req, res) => {
    let teks = '';
    req.on('data', d => teks += d);
    req.on('end', () => {
        res.setHeader('Content-Type', 'application/json');
        try {
            const hasil = arahkan(req, new URL(req.url, 'http://x'), teks ? JSON.parse(teks) : {});
            res.statusCode = req.method === 'POST' && req.url.endsWith('/masuk') ? 201 : 200;
            res.end(JSON.stringify(hasil));
        } catch (e) {
            res.statusCode = e.status ?? 500;
            res.end(JSON.stringify({ message: e.message }));
        }
    });
}).listen(PORT, () => console.log(`Server tiruan jalan di http://localhost:${PORT}/api`));
