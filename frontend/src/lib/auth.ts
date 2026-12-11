// ============================================================================
// PENYIMPANAN SESI LOGIN REAKTIF (TOKEN JWT + PROFIL USER)
// Memanfaatkan reactive() Vue dan localStorage agar status login tetap terjaga saat refresh.
// ============================================================================
import { reactive } from 'vue';
import type { User } from './tipe';

const KUNCI = 'gerbang_parkir';

// Baca pasangan token & user dari localStorage dengan aman saat pertama kali modul dimuat.
function baca(): { token: string; user: User } | null {
    try { return JSON.parse(localStorage.getItem(KUNCI) ?? 'null'); } catch { return null; }
}

const awal = baca();
// [KISI 1 - Penyimpanan Sesi: State reaktif global + persistensi localStorage agar sesi bertahan saat refresh]
// Objek reaktif global yang dibaca router guard dan seluruh komponen.
export const auth = reactive<{ token: string | null; user: User | null }>({
    token: awal?.token ?? null,
    user: awal?.user ?? null
});

// [KISI 1 - Penyimpanan Sesi: Simpan token JWT & profil user setelah login berhasil]
// Simpan token & profil user setelah login sukses.
export function simpanLogin(token: string, user: User) {
    localStorage.setItem(KUNCI, JSON.stringify({ token, user }));
    auth.token = token;
    auth.user = user;
}

// [KISI 1 - Alur Logout & 401: Bersihkan token & user dari localStorage serta state reaktif]
// Bersihkan sesi saat logout atau saat token ditolak (401).
export function hapusLogin() {
    localStorage.removeItem(KUNCI);
    auth.token = null;
    auth.user = null;
}
