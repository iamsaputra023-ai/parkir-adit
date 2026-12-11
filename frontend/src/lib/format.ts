// ============================================================================
// UTILITAS PEMFORMATAN ANGKA RUPIAH, WAKTU, NOMOR KARCIS, & TANGGAL
// ============================================================================

// [KISI 4 - Formatter Rupiah: Format nominal biaya & pendapatan ke Rupiah lokal (id-ID)]
// Format angka menjadi string Rupiah (contoh: 5000 -> "Rp 5.000").
export const rupiah = (n: number) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;

// [KISI 2 - Format Tanggal: Format ISO timestamp ke tanggal & jam Indonesia yang mudah dibaca]
// Format ISO timestamp ke tanggal dan jam Indonesia singkat (contoh: "1 Nov 2026, 18.11").
export const waktu = (v: string) => new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

// Ubah huruf awal menjadi huruf besar (contoh: "motor" -> "Motor").
export const kapital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// Format id_parkir menjadi 6 digit berawalan nol untuk tampilan nomor karcis (contoh: 12 -> "000012").
export const nomorParkir = (id: number) => String(id).padStart(6, '0');

// [KISI 4 - Rekap Transaksi: Helper tanggal lokal YYYY-MM-DD & tanggal panjang untuk filter periode]
// Ambil tanggal lokal format YYYY-MM-DD; parameter mundur menggeser hari ke belakang.
export function tanggal(mundur = 0): string {
    const d = new Date();
    d.setDate(d.getDate() - mundur);
    return d.toLocaleDateString('sv-SE');
}

// Ubah string YYYY-MM-DD menjadi format tanggal panjang Indonesia (contoh: "1 November 2026").
export const tanggalPanjang = (t: string) => new Date(`${t}T00:00`).toLocaleDateString('id-ID', { dateStyle: 'long' });
