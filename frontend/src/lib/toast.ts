import { reactive } from 'vue';

export interface Toast { id: number; pesan: string; gagal: boolean; }

export const toasts = reactive<Toast[]>([]);
let nomor = 0;

// Notifikasi singkat yang hilang sendiri.
export function toast(pesan: string, gagal = false) {
    const id = ++nomor;
    toasts.push({ id, pesan, gagal });
    setTimeout(() => toasts.splice(toasts.findIndex(t => t.id === id), 1), 3200);
}
