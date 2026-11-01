import { reactive } from 'vue';
import { api } from './api';
import type { Ringkasan } from './tipe';

// Isi papan flap di bagian atas. Dipakai bersama oleh semua halaman.
export const papan = reactive<{ ringkasan: Ringkasan | null; pesan: string }>({ ringkasan: null, pesan: 'SIAP MELAYANI' });

export async function segarkanPapan() {
    try {
        papan.ringkasan = await api.get<Ringkasan>('/ringkasan');
    } catch {
        // Papan tetap menampilkan angka terakhir. Halaman yang memuat data akan menampilkan pesan error.
    }
}
