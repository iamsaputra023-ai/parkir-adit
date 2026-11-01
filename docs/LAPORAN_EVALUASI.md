# Laporan Evaluasi

## Fitur yang sudah jalan di frontend

| Role | Fitur |
|---|---|
| Semua | Login, logout, beranda keterisian area, papan kondisi parkir |
| Admin | CRUD user, tarif, area, kendaraan, serta log aktivitas |
| Petugas | Kendaraan masuk, cari karcis, tagihan, pembayaran, cetak karcis dan struk |
| Owner | Rekap per rentang tanggal, cetak, export CSV |

Semua fitur sudah dites lewat tes otomatis Firefox terhadap server tiruan `mock/server.mjs`: 39 pemeriksaan lolos, tanpa error console. Pemeriksaan tipe dan build juga lolos. `database/parkir.sql` sudah berhasil diimpor ke MariaDB.

## Yang belum selesai

| Bagian | Keadaan |
|---|---|
| Backend | Sudah dibuat di `backend/` (Express, MySQL2, JWT, bcrypt, transaksi atomik) |
| Integrasi | Backend lulus seluruh pengujian API terhadap MySQL sesuai `KONTRAK_API.md` & UI terhubung lewat proxy Vite |
| Cetak | Baru dites ke PDF, belum ke printer thermal |
| Tampilan | Kelancaran animasi belum dinilai di komputer sekolah |

## Keterbatasan yang diketahui

- Posisi karcis yang digeser hanya bertahan selama halaman terbuka.
- Efek lapisan mengikuti kursor, jadi tidak terasa di HP.
- Log dan rekap belum punya halaman per halaman.

## Rencana pengembangan

1. Menyambungkan frontend ke backend setelah API selesai.
2. Menambahkan halaman per halaman pada log dan rekap.
3. Menambahkan kolom petugas masuk dan petugas keluar, kalau dibutuhkan.
