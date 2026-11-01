import { kapital, nomorParkir, waktu } from './format';
import type { Laporan } from './tipe';

// Tanda kutip digandakan, dan awalan = + - @ diberi ' supaya tidak dibaca rumus oleh Excel.
const sel = (v: string | number) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;

// Unduh rekap sebagai file CSV.
export function unduhCsv(laporan: Laporan, dari: string, sampai: string) {
    const baris: (string | number)[][] = [
        ['No Parkir', 'Plat Nomor', 'Jenis', 'Area', 'Masuk', 'Keluar', 'Durasi (jam)', 'Biaya'],
        ...laporan.data.map(t => [nomorParkir(t.id_parkir), t.plat_nomor, kapital(t.jenis_kendaraan), t.nama_area, waktu(t.waktu_masuk), waktu(t.waktu_keluar), t.durasi_jam, t.biaya_total]),
        ['Total', '', '', '', '', '', '', laporan.total_pendapatan]
    ];
    const teks = '﻿' + baris.map(b => b.map(sel).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([teks], { type: 'text/csv;charset=utf-8' }));
    a.download = `rekap-${dari}-sd-${sampai}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
}
