# Debugging

Alat yang dipakai: `vue-tsc`, build Vite, tes otomatis Firefox dengan puppeteer, console browser, dan pemeriksaan tangkapan layar.

| No | Masalah | Penyebab | Perbaikan |
|---|---|---|---|
| 1 | Setelah hapus data, pindah menu membuat halaman tertahan di data lama | Baris yang akan dihapus masih tersimpan, lalu dibaca dengan kolom menu baru | Baris dikosongkan saat dialog tertutup |
| 2 | Error `charAt` saat pindah menu data | Data menu lama sempat digambar dengan kolom menu baru | Data dikosongkan saat menu berganti, hasil lama diabaikan |
| 3 | Hasil cetak punya halaman kedua kosong | Tinggi halaman tetap 100vh saat dicetak | Tinggi diatur ulang di `@media print` |
| 4 | Kolom biaya terpotong jadi dua baris saat cetak | Tabel terlalu rapat | Ukuran tabel cetak disesuaikan dan kolom angka tidak dipotong |
| 5 | Karcis di pratinjau berwarna merah | Kelas `cetak` di struk sama dengan kelas tombol | Kelas di struk dihapus |
| 6 | Baris "Terakhir" di papan kosong | Keping tanpa isi punya lebar nol | Lebar deret dibuat penuh |
| 7 | Huruf papan bisa salah saat dua pembaruan datang berdekatan | Dua putaran berjalan di keping yang sama | Putaran dibuat antre dan selalu berakhir di teks terbaru |
| 8 | Tanggal rekap tidak terbaca | Warna teks ikut panel gelap | Warna input diatur sendiri |
| 9 | Laci menutupi tombol di HP | Laci menempel di layar | Di HP laci mengikuti alur halaman |
| 10 | Stempel menutupi plat | Posisi tinta di tengah karcis | Tinta dipindah ke area kosong bagian bawah |
| 11 | Pegangan karcis tertinggal saat geser di HP dibatalkan | Hanya `pointerup` yang ditangani | Menangani `pointercancel` juga |

## Hasil tes terakhir

Tes otomatis memakai server tiruan, belum backend asli. Hasilnya tercatat di [LAPORAN_EVALUASI.md](LAPORAN_EVALUASI.md).
