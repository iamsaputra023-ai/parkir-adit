// ============================================================================
// STATE GLOBAL NOTIFIKASI TOAST SEMENTARA
// Menampung daftar pesan sukses/error yang otomatis menghilang setelah 3,2 detik.
// ============================================================================
import { reactive } from 'vue';

export interface Toast { id: number; pesan: string; gagal: boolean; }

// Array reaktif yang dirender oleh komponen Notifikasi.vue.
export const toasts = reactive<Toast[]>([]);
let nomor = 0;

// [KISI 2 - Toast/Error Ramah: State global notifikasi toast sukses & gagal yang hilang otomatis]
// [KISI 5 - Arsitektur UI: Utilitas notifikasi terpusat untuk seluruh halaman]
// Tambahkan pesan toast baru (gagal = true untuk warna merah error) dan jadwalkan penghapusannya.
export function toast(pesan: string, gagal = false) {
    const id = ++nomor;
    toasts.push({ id, pesan, gagal });
    setTimeout(() => toasts.splice(toasts.findIndex(t => t.id === id), 1), 3200);
}
