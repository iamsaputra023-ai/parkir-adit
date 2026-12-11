// ============================================================================
// KLIEN HTTP TERPUSAT (FRONTEND VUE -> BACKEND EXPRESS)
// Menyisipkan token JWT di header Authorization secara otomatis pada tiap request,
// menangani error jaringan, dan me-logout otomatis saat backend membalas 401.
// ============================================================================
import { auth, hapusLogin } from './auth';

// Alamat dasar API. Saat dev di Vite, '/api' diproksi ke port 4100; di produksi bisa lewat VITE_API_BASE.
const BASE: string = import.meta.env.VITE_API_BASE ?? '/api';

// [KISI 5 - Arsitektur UI & Integrasi API: Client HTTP terpusat dengan fetch async/await & Bearer token]
// Fungsi inti pemanggil fetch() dengan tipe balikan generic <T>.
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    // [KISI 5 - Integrasi API: Error handling jaringan ramah jika server tidak terjangkau]
    // Tangkap error jaringan (misal backend atau mock server belum dijalankan).
    let res: Response;
    try {
        res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
        throw new Error('Server tidak bisa dihubungi. Pastikan backend sudah jalan.');
    }

    const data = await res.json().catch(() => ({}));
    // [KISI 1 - Penanganan 401: Hapus sesi & arahkan otomatis ke halaman login saat token tidak valid/kedaluwarsa]
    // Jika token ditolak/kedaluwarsa (401) padahal sebelumnya login, hapus sesi dan arahkan ke halaman login.
    if (res.status === 401 && auth.token) {
        hapusLogin();
        location.hash = '#/login';
    }
    if (!res.ok) throw new Error(data.message || `Terjadi kesalahan (${res.status}).`);
    return data as T;
}

// [KISI 5 - Arsitektur UI & Integrasi API: Shorthand CRUD HTTP (get, post, put, del)]
// Helper shorthand untuk 4 metode HTTP utama.
export const api = {
    get: <T>(path: string) => request<T>('GET', path),
    post: <T>(path: string, body: unknown = {}) => request<T>('POST', path, body),
    put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
    del: <T>(path: string) => request<T>('DELETE', path)
};
