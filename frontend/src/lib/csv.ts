// ============================================================================
// EKSPOR REKAP LAPORAN KE CSV (SIAP EXCEL INDONESIA)
// ============================================================================
import { kapital, nomorParkir, waktu } from './format';
import type { Laporan } from './tipe';

// Amankan sel CSV dari rumus Excel (awalan = + - @ diberi tanda petik) dan gandakan tanda kutip ganda.
const sel = (v: string | number) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;

// [KISI 4 - Rekap Transaksi Owner: Export data rekap transaksi ke file CSV dengan proteksi formula Excel]
// Bangun isi file CSV dengan pemisah ';' dan UTF-8 BOM lalu picu pengunduhan otomatis.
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
