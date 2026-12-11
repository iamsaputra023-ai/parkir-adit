// Bentuk data sesuai docs/KONTRAK_API.md.

export type Role = 'admin' | 'petugas' | 'owner';

export interface User {
    id_user: number;
    nama_lengkap: string;
    username: string;
    role: Role;
}

export interface Tarif {
    id_tarif: number;
    jenis_kendaraan: string;
    tarif_per_jam: number;
}

export interface Area {
    id_area: number;
    nama_area: string;
    kapasitas: number;
    terisi: number;
}

export interface Ringkasan {
    kendaraan_di_dalam: number;
    slot_kosong: number;
    transaksi_hari_ini: number;
    pendapatan_hari_ini: number;
}

export interface Tiket {
    id_parkir: number;
    id_area?: number;
    plat_nomor: string;
    jenis_kendaraan: string;
    nama_area: string;
    tarif_per_jam: number;
    waktu_masuk: string;
    petugas: string;
}

export interface Tagihan extends Tiket {
    waktu_keluar: string;
    durasi_jam: number;
    biaya_total: number;
}

export interface Laporan {
    total_pendapatan: number;
    total_transaksi: number;
    data: Tagihan[];
}

export interface Log {
    id_log: number;
    username: string;
    aktivitas: string;
    waktu_aktivitas: string;
}
