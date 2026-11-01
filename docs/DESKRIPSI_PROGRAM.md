# Deskripsi Program

Gerbang Parkir adalah aplikasi web untuk mencatat kendaraan masuk dan keluar, menghitung biaya, mencetak karcis dan struk, serta merekap pendapatan.

Tampilannya dibuat seperti meja pos parkir. Kendaraan yang masih di dalam tampil sebagai karcis, dan kondisi parkir tampil di papan bagian atas.

## Pengguna

| Fitur | Admin | Petugas | Owner |
|---|:-:|:-:|:-:|
| Login dan logout | V | V | V |
| Beranda keterisian area | V | V | V |
| CRUD user, tarif, area, kendaraan | V | | |
| Log aktivitas | V | | |
| Transaksi dan cetak struk | | V | |
| Rekap transaksi per tanggal, cetak, export CSV | | | V |

## Pembagian tugas

| Bagian | Dikerjakan | Lokasi |
|---|---|---|
| Frontend | Adit | `frontend/` |
| Backend | Ilham | `backend/` |
| Kontrak API | Bersama | `docs/KONTRAK_API.md` |

## Boundary

```mermaid
flowchart LR
    P([Pengguna]) --> FE
    subgraph FE ["Frontend, Vue 3 dan TypeScript"]
        V[Halaman] --> A[lib/api.ts]
    end
    subgraph BE [Backend]
        R[API /api] --> B[Aturan bisnis]
    end
    subgraph DB [Database]
        T[(parkir)]
    end
    A -- JSON dan token --> R
    B -- SQL --> T
```

Frontend tidak pernah menyentuh database. Biaya, slot, dan hak akses diputuskan backend. Frontend hanya menampilkan hasilnya.

## Flowchart login

```mermaid
flowchart TD
    A([Mulai]) --> B[Isi username dan password]
    B --> C[Kirim ke /auth/login]
    C --> D{Akun aktif dan password benar?}
    D -- Tidak --> E[Kartu goyang dan pesan salah] --> B
    D -- Ya --> F[Simpan token dan data user]
    F --> G{Role?}
    G -- Admin --> H[Beranda]
    G -- Petugas --> I[Pos Gerbang]
    G -- Owner --> J[Rekap]
    H --> K([Selesai])
    I --> K
    J --> K
```

## Flowchart transaksi

```mermaid
flowchart TD
    A([Mulai]) --> B{Kendaraan masuk atau keluar?}
    B -- Masuk --> C[Isi plat, jenis, area]
    C --> D[Kirim ke /transaksi/masuk]
    D --> E{Plat masih parkir atau area penuh?}
    E -- Ya --> F[Tampilkan pesan] --> C
    E -- Tidak --> G[Karcis keluar dari mesin ke meja]
    G --> H[Pratinjau karcis]
    B -- Keluar --> I[Cari plat atau nomor, lalu pilih karcis]
    I --> J[Ambil tagihan dari /transaksi/:id/tagihan]
    J --> K{Terima bayar?}
    K -- Batal --> I
    K -- Ya --> L[Kirim ke /transaksi/:id/keluar]
    L --> M[Stempel LUNAS, karcis masuk amplop]
    M --> N[Pratinjau struk]
    H --> O([Selesai])
    N --> O
```

Rumus biaya di backend: `durasi_jam` dibulatkan ke atas dan minimal 1, lalu `biaya_total = durasi_jam × tarif_per_jam`.

## Flowchart cetak struk

```mermaid
flowchart TD
    A([Mulai]) --> B[Terima data karcis atau tagihan]
    B --> C{Ada waktu keluar dan biaya?}
    C -- Tidak --> D[Susun karcis masuk]
    C -- Ya --> E[Susun struk pembayaran]
    D --> F[Tampilkan pratinjau]
    E --> F
    F --> G{Tekan Cetak?}
    G -- Tutup --> I([Selesai])
    G -- Ya --> H[Tandai halaman cetak, lalu window.print]
    H --> I
```

Saat mencetak, aturan `@media print` menyembunyikan meja dan menyisakan kertas selebar 72 mm.

## Menjalankan

Lihat [README utama](../README.md).
