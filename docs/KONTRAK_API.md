# Kontrak API Aplikasi Parkir

Frontend sudah mengikuti kontrak ini. Backend tinggal mengikuti isi dokumen ini, kalau ada yang perlu berubah bicarakan dulu dengan frontend.

- Alamat dasar: `http://localhost:4100/api`
- Format: JSON
- Database: `parkir`, tabel dan kolom sesuai SPK Paket 2
- Contoh jalan yang sudah sesuai kontrak ada di `mock/server.mjs`

## Aturan umum

Semua route selain login wajib mengirim header:

```
Authorization: Bearer <token>
```

Kalau gagal, balas dengan status berikut dan isi `{ "message": "kalimat untuk pengguna" }`.

| Status | Arti |
|---|---|
| 400 | Isian salah |
| 401 | Belum login atau token tidak berlaku |
| 403 | Role tidak berhak |
| 404 | Data tidak ada |
| 409 | Bentrok, contoh plat masih parkir, area penuh, username sudah dipakai |

Tanggal dikirim dalam format ISO 8601. Filter rekap memakai `YYYY-MM-DD`.

## Login

| Method | Alamat | Role | Kirim | Balas |
|---|---|---|---|---|
| POST | `/auth/login` | Tanpa login | `username`, `password` | `token`, `user` |
| POST | `/auth/logout` | Semua | Tidak ada | `message` |

`user` berisi `id_user`, `nama_lengkap`, `username`, `role`. Akun dengan `status_aktif = 0` ditolak 401. Password disimpan sebagai hash bcrypt.

## Data umum

| Method | Alamat | Role | Balas |
|---|---|---|---|
| GET | `/ringkasan` | Semua | `kendaraan_di_dalam`, `slot_kosong`, `transaksi_hari_ini`, `pendapatan_hari_ini` |
| GET | `/area` | Semua | Daftar area |
| GET | `/tarif` | Semua | Daftar tarif |

## Data master (admin)

| Alamat | Kolom yang dikirim |
|---|---|
| `/users` | `nama_lengkap`, `username`, `password`, `role`, `status_aktif` |
| `/tarif` | `jenis_kendaraan`, `tarif_per_jam` |
| `/area` | `nama_area`, `kapasitas` |
| `/kendaraan` | `plat_nomor`, `jenis_kendaraan`, `warna`, `pemilik` |

Tiap alamat punya `POST /alamat`, `PUT /alamat/:id`, dan `DELETE /alamat/:id`. Selain `/tarif` dan `/area`, ada juga `GET /alamat` khusus admin.

- `POST` dan `PUT` membalas baris yang tersimpan. `DELETE` membalas `{ "message": "..." }`.
- Balasan `/users` tidak boleh berisi `password`.
- Saat `PUT /users/:id`, `password` kosong berarti tidak diganti.
- Data yang masih dipakai transaksi tidak bisa dihapus, balas 409.
- `terisi` pada area dihitung sistem, tidak dikirim frontend.

## Transaksi (petugas)

| Method | Alamat | Kirim | Balas |
|---|---|---|---|
| GET | `/transaksi/aktif?q=` | `q` boleh kosong, berisi plat atau nomor parkir | Daftar tiket |
| POST | `/transaksi/masuk` | `plat_nomor`, `id_tarif`, `id_area`, `warna`, `pemilik` | Tiket, status 201 |
| GET | `/transaksi/:id/tagihan` | Tidak ada | Tagihan, belum menyimpan apa pun |
| POST | `/transaksi/:id/keluar` | Tidak ada | Tagihan, transaksi selesai |

**Tiket:** `id_parkir`, `plat_nomor`, `jenis_kendaraan`, `nama_area`, `tarif_per_jam`, `waktu_masuk`, `petugas`.

**Tagihan:** isi tiket ditambah `waktu_keluar`, `durasi_jam`, `biaya_total`.

Aturan:

- Plat yang masih berstatus `masuk` ditolak 409.
- Area penuh ditolak 409.
- Plat baru otomatis masuk `tb_kendaraan`, dengan `jenis_kendaraan` dari tarif.
- `terisi` bertambah saat masuk dan berkurang saat keluar.
- `durasi_jam` dibulatkan ke atas, minimal 1. `biaya_total = durasi_jam × tarif_per_jam`.
- Biaya selalu dihitung di server.
- Masuk dan keluar memakai transaksi database, dan tiap aksi dicatat di `tb_log_aktivitas`.

## Rekap (owner)

`GET /laporan?dari=YYYY-MM-DD&sampai=YYYY-MM-DD`

Balas `total_pendapatan`, `total_transaksi`, dan `data`, berisi daftar tagihan selesai yang `waktu_keluar`-nya ada dalam rentang tersebut.

## Log (admin)

`GET /logs` membalas 200 baris terbaru, berisi `id_log`, `username`, `aktivitas`, `waktu_aktivitas`.
