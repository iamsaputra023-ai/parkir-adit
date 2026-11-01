# ERD

Database `parkir` punya 6 tabel sesuai SPK. File pembuatnya ada di `database/parkir.sql`.

```mermaid
erDiagram
    tb_user ||--o{ tb_kendaraan : mendaftarkan
    tb_user ||--o{ tb_transaksi : mencatat
    tb_user ||--o{ tb_log_aktivitas : melakukan
    tb_kendaraan ||--o{ tb_transaksi : memiliki
    tb_tarif ||--o{ tb_transaksi : dipakai
    tb_area_parkir ||--o{ tb_transaksi : ditempati

    tb_user {
        int id_user PK
        varchar nama_lengkap
        varchar username UK
        varchar password
        enum role
        tinyint status_aktif
    }
    tb_kendaraan {
        int id_kendaraan PK
        varchar plat_nomor UK
        varchar jenis_kendaraan
        varchar warna
        varchar pemilik
        int id_user FK
    }
    tb_tarif {
        int id_tarif PK
        enum jenis_kendaraan UK
        decimal tarif_per_jam
    }
    tb_area_parkir {
        int id_area PK
        varchar nama_area UK
        int kapasitas
        int terisi
    }
    tb_transaksi {
        int id_parkir PK
        int id_kendaraan FK
        datetime waktu_masuk
        datetime waktu_keluar
        int id_tarif FK
        int durasi_jam
        decimal biaya_total
        enum status
        int id_user FK
        int id_area FK
    }
    tb_log_aktivitas {
        int id_log PK
        int id_user FK
        varchar aktivitas
        datetime waktu_aktivitas
    }
```

Catatan rancangan:

- `plat_nomor`, `username`, `nama_area`, dan `jenis_kendaraan` di tarif dibuat unik supaya tidak ada data ganda.
- `durasi_jam` dan `biaya_total` kosong sampai kendaraan keluar.
- Kalau user dihapus, riwayat transaksi dan log tetap ada, hanya `id_user`-nya menjadi kosong.
- `status` dan `waktu_keluar` diberi indeks karena sering dipakai untuk mencari kendaraan aktif dan rekap.
