import { auth, hapusLogin } from './auth';

// Alamat backend. Saat pengembangan, /api diteruskan Vite ke backend. Untuk versi jadi, isi VITE_API_BASE.
const BASE: string = import.meta.env.VITE_API_BASE ?? '/api';

// Pemanggil API. Token ikut di tiap permintaan. Kalau gagal, melempar Error berisi pesan untuk pengguna.
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let res: Response;
    try {
        res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
        throw new Error('Server tidak bisa dihubungi. Pastikan backend sudah jalan.');
    }

    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && auth.token) {
        hapusLogin();
        location.hash = '#/login';
    }
    if (!res.ok) throw new Error(data.message || `Terjadi kesalahan (${res.status}).`);
    return data as T;
}

export const api = {
    get: <T>(path: string) => request<T>('GET', path),
    post: <T>(path: string, body: unknown = {}) => request<T>('POST', path, body),
    put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
    del: <T>(path: string) => request<T>('DELETE', path)
};
