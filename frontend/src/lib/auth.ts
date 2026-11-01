import { reactive } from 'vue';
import type { User } from './tipe';

// Data login disimpan di browser supaya tetap masuk setelah halaman dimuat ulang.
const KUNCI = 'gerbang_parkir';

function baca(): { token: string; user: User } | null {
    try { return JSON.parse(localStorage.getItem(KUNCI) ?? 'null'); } catch { return null; }
}

const awal = baca();
export const auth = reactive<{ token: string | null; user: User | null }>({
    token: awal?.token ?? null,
    user: awal?.user ?? null
});

export function simpanLogin(token: string, user: User) {
    localStorage.setItem(KUNCI, JSON.stringify({ token, user }));
    auth.token = token;
    auth.user = user;
}

export function hapusLogin() {
    localStorage.removeItem(KUNCI);
    auth.token = null;
    auth.user = null;
}
