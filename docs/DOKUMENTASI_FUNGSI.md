# Dokumentasi Fungsi

Ini dokumentasi frontend dan backend terpisah. Alamat API yang dipakai ada di [KONTRAK_API.md](KONTRAK_API.md).

## `backend/src/` (Backend — Ilham)

| File | Fungsi | Input | Proses | Output |
|---|---|---|---|---|
| `index.js` | Entry Express | Request `/api/*` | Pasang CORS, JSON parser, router `/auth`, `/transaksi`, `/laporan`, master, & error handler | Respon JSON |
| `db.js` | `pool`, `catatLog`, `tangani`, `HttpError` | Koneksi / query | Pool `mysql2/promise`, tulis `tb_log_aktivitas`, tangani error terstruktur | Hasil query / error HTTP |
| `auth.js` | `buatToken`, `wajibMasuk` | Header Bearer JWT | Verifikasi JWT, cek `tb_user.status_aktif=1` & role | `req.user` atau `401`/`403` |
| `routes/auth.js` | `/auth/login`, `/auth/logout` | Username, password | Cek bcrypt + `status_aktif`, catat log, buat JWT 8 jam | `{ token, user }` |
| `routes/master.js` | `/ringkasan`, `/logs`, CRUD master | Payload master | CRUD `users`, `tarif`, `area`, `kendaraan` + tolak hapus bila dipakai transaksi (`409`) | JSON array/baris |
| `routes/transaksi.js` | `/transaksi/*` | Plat, area, tarif, `id_parkir` | Transaksi SQL atomik (`FOR UPDATE`), cek duplikasi/kuota, hitung `ceil` jam × tarif di server | Tiket / Tagihan |
| `routes/laporan.js` | `GET /laporan` | `dari`, `sampai` | Query transaksi `status='keluar'` sesuai rentang tanggal | `{ total_pendapatan, total_transaksi, data }` |

## `frontend/src/lib/`

| File | Fungsi | Input | Proses | Output |
|---|---|---|---|---|
| `api.ts` | `api.get`, `post`, `put`, `del` | Alamat, data | Menambah token, memanggil backend, keluar otomatis saat 401 | Data, atau Error berisi pesan |
| `auth.ts` | `simpanLogin`, `hapusLogin` | Token, user | Menyimpan atau menghapus data login di browser | State `auth` |
| `format.ts` | `rupiah`, `waktu`, `kapital`, `nomorParkir`, `tanggal`, `tanggalPanjang` | Angka, tanggal, teks | Mengubah format tampilan | Teks |
| `csv.ts` | `unduhCsv` | Laporan, rentang | Menyusun CSV dan mengamankan rumus Excel | File `.csv` |
| `papan.ts` | `segarkanPapan` | Tidak ada | Mengambil `/ringkasan` | State `papan` |
| `gerak.ts` | `gerak`, `tunggu` | Elemen, keyframe | Animasi yang mematuhi pengaturan kurangi gerakan | Animasi |
| `toast.ts` | `toast` | Pesan | Menampilkan notifikasi 3,2 detik | Notifikasi |

## `views/`

| File | Role | Input | Proses | Output |
|---|---|---|---|---|
| `Login.vue` | Semua | Username, password | Login, stempel, arahkan sesuai role | Halaman awal role |
| `Beranda.vue` | Semua | `/area`, `/ringkasan` | Menyusun denah, diperbarui tiap 15 detik | Lembar tiap area |
| `Pos.vue` | Petugas | Plat, jenis, area, karcis | Kendaraan masuk, tagihan, bayar, geser karcis | Karcis dan struk |
| `Rekap.vue` | Owner | Rentang tanggal | Memuat laporan | Tabel, total, cetak, CSV |
| `Master.vue` | Admin | Isian form | CRUD user, tarif, area, kendaraan | Tabel dan pesan |
| `Log.vue` | Admin | `/logs` | Memuat log | Tabel log |

Fungsi utama di `Pos.vue`:

| Fungsi | Tugas |
|---|---|
| `masuk` | Mengirim kendaraan masuk, lalu menampilkan karcis |
| `terbang` | Menggerakkan karcis dari mesin ke meja |
| `lihatTagihan` | Mengambil tagihan karcis yang dipilih |
| `bayar` | Mengirim pembayaran. Stempel dan amplop hanya berjalan kalau backend berhasil |
| `pegang` | Menggeser karcis dan membedakan geser dengan klik |

## `components/`

| File | Input | Output |
|---|---|---|
| `TataLetak.vue` | Role user | Papan, tab menu, dan isi halaman |
| `Papan.vue`, `DeretFlap.vue` | Ringkasan, teks | Papan flap |
| `Meja.vue` | Posisi kursor | Latar meja dan efek lapisan |
| `Karcis.vue` | Tiket | Karcis di meja |
| `Struk.vue`, `DialogStruk.vue` | Tiket atau tagihan | Pratinjau dan hasil cetak |
| `Stempel.vue` | Elemen sasaran | Animasi stempel |
| `Plat.vue`, `Notifikasi.vue` | Plat, pesan | Plat nomor, notifikasi |

## `router.ts`

`router.beforeEach` mengarahkan pengguna yang belum login ke `/login`, dan role yang tidak berhak ke halaman awalnya. Ini hanya untuk tampilan. Hak akses yang sebenarnya wajib diperiksa backend.
