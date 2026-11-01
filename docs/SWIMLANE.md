# Swimlane

Lajur mengikuti SPK: Pengendara, Petugas, Sistem, dan Database. Sistem dibagi jadi frontend dan backend supaya batas tugasnya terlihat.

## Kendaraan masuk

```mermaid
sequenceDiagram
    actor Pengendara
    actor Petugas
    participant FE as Frontend
    participant BE as Backend
    participant DB as Database
    Pengendara->>Petugas: Datang ke gerbang
    Petugas->>FE: Isi plat, jenis, area
    FE->>BE: POST /transaksi/masuk
    BE->>DB: Cek plat aktif dan slot area
    alt Plat masih parkir atau area penuh
        DB-->>BE: Ditolak
        BE-->>FE: 409 dan pesan
        FE-->>Petugas: Tampilkan pesan
    else Boleh masuk
        BE->>DB: Simpan kendaraan, transaksi, terisi + 1, log
        BE-->>FE: Data tiket
        FE-->>Petugas: Karcis dan pratinjau cetak
        Petugas->>Pengendara: Serahkan karcis
    end
```

## Kendaraan keluar

```mermaid
sequenceDiagram
    actor Pengendara
    actor Petugas
    participant FE as Frontend
    participant BE as Backend
    participant DB as Database
    Pengendara->>Petugas: Serahkan karcis
    Petugas->>FE: Cari plat atau nomor, lalu pilih karcis
    FE->>BE: GET /transaksi/:id/tagihan
    BE->>DB: Baca transaksi dan tarif
    BE-->>FE: Durasi dan biaya
    FE-->>Petugas: Tampilkan tagihan
    Pengendara->>Petugas: Bayar
    Petugas->>FE: Terima bayar
    FE->>BE: POST /transaksi/:id/keluar
    BE->>DB: Status keluar, terisi - 1, log
    BE-->>FE: Data struk
    FE-->>Petugas: Stempel LUNAS dan pratinjau struk
    Petugas->>Pengendara: Serahkan struk
```

## Admin dan owner

```mermaid
sequenceDiagram
    actor Admin
    actor Owner
    participant FE as Frontend
    participant BE as Backend
    participant DB as Database
    Admin->>FE: Kelola user, tarif, area, kendaraan
    FE->>BE: POST, PUT, DELETE dengan token
    BE->>DB: Simpan perubahan dan log
    BE-->>FE: Hasil
    Admin->>FE: Buka log
    FE->>BE: GET /logs
    BE-->>FE: 200 baris terbaru
    Owner->>FE: Pilih rentang tanggal
    FE->>BE: GET /laporan
    BE->>DB: Baca transaksi selesai
    BE-->>FE: Daftar dan total
    FE-->>Owner: Tabel, cetak, export CSV
```
