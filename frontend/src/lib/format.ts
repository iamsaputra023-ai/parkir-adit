// Fungsi bantu format tampilan.

export const rupiah = (n: number) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;

export const waktu = (v: string) => new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export const kapital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// Nomor parkir di karcis, contoh 12 jadi 000012.
export const nomorParkir = (id: number) => String(id).padStart(6, '0');

// Tanggal YYYY-MM-DD waktu lokal. mundur = jumlah hari ke belakang.
export function tanggal(mundur = 0): string {
    const d = new Date();
    d.setDate(d.getDate() - mundur);
    return d.toLocaleDateString('sv-SE');
}

// Tanggal YYYY-MM-DD untuk dibaca, contoh 2026-11-01 jadi 1 November 2026.
export const tanggalPanjang = (t: string) => new Date(`${t}T00:00`).toLocaleDateString('id-ID', { dateStyle: 'long' });
