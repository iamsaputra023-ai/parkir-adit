// ============================================================================
// STATE GLOBAL PAPAN SPLIT-FLAP ATAS (RINGKASAN PARKIR REAL-TIME)
// Dibagikan ke semua halaman setelah login agar angka di papan selalu sinkron
// setiap kali ada kendaraan masuk, keluar, atau perubahan area.
// ============================================================================
import { reactive } from 'vue';
import { api } from './api';
import type { Ringkasan } from './tipe';

// State reaktif berisi angka ringkasan dan teks status running di papan atas.
export const papan = reactive<{ ringkasan: Ringkasan | null; pesan: string }>({ ringkasan: null, pesan: 'SIAP MELAYANI' });

// Ambil ulang data GET /ringkasan dari server untuk menyegarkan angka di papan flap.
export async function segarkanPapan() {
    try {
        papan.ringkasan = await api.get<Ringkasan>('/ringkasan');
    } catch {
        // Biarkan papan menampilkan angka terakhir jika refresh latar gagal; halaman aktif akan menangani error.
    }
}
