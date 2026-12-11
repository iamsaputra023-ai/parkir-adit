# Gerbang Parkir

Aplikasi parkir UKK RPL 2025/2026 Paket 2, dengan 3 level pengguna: admin, petugas, dan owner.

| Bagian | Teknologi | Lokasi |
|---|---|---|
| Frontend | Vue 3, TypeScript, Vite | `frontend/` |
| Backend | Express, MySQL2, JWT, bcrypt (Ilham) | `backend/` |
| Database | MySQL / MariaDB, sesuai SPK | `database/parkir.sql` |
| Server tiruan | Node.js, untuk mencoba frontend tanpa backend | `mock/server.mjs` |

## Menjalankan (Backend Asli + Frontend)

Butuh dua terminal.

Terminal 1 (Backend Ilham):

```
cd backend
cp .env.example .env   # sesuaikan kredensial MySQL bila perlu
npm install
npm start
```

Terminal 2 (Frontend Adit):

```
cd frontend
npm install
npm run dev
```

*(Opsional: jika ingin mencoba frontend tanpa MySQL, ganti Terminal 1 dengan `npm run mock` di dalam `frontend/`.)*

Buka http://localhost:5174. Akun tes: `admin`, `petugas`, dan `owner`, password semua `123456`.

## Catatan Backend

1. Ikuti `docs/SPK.md` dan `docs/KONTRAK_API.md`, lalu impor `database/parkir.sql`.
2. Backend asli berjalan di `backend/` (port `4100`), terpisah dari `frontend/`, memakai JWT + bcrypt + transaksi MySQL atomik.

## Dokumen

Semua dokumen SPK ada di folder `docs/`, mulai dari [docs/README.md](docs/README.md) dan [docs/SWIMLANE.md](docs/SWIMLANE.md).

## Activity Diagram (Swimlane)

### 1. Activity Diagram — Kendaraan Masuk (Check-In)
![Activity Diagram Swimlane Masuk](docs/swimlane-masuk.png)

### 2. Activity Diagram — Kendaraan Keluar & Pembayaran (Check-Out)
![Activity Diagram Swimlane Keluar](docs/swimlane-keluar.png)

### 3. Activity Diagram — Login, Admin & Owner
![Activity Diagram Swimlane Admin Owner](docs/swimlane-admin-owner.png)

## Struktur frontend

```
frontend/src/
├── router.ts       Halaman dan penjaga hak akses
├── lib/            Pemanggil API, login, format, CSV
├── components/     Kerangka menu, struk, plat, notifikasi
└── views/          Login, Beranda, Pos, Rekap, Master, Log
```
