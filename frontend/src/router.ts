// ============================================================================
// KONFIGURASI VUE ROUTER & PENJAGA HAK AKSES ROLE
// Mengatur daftar halaman aplikasi, halaman awal tiap role (AWAL), serta
// navigation guard beforeEach untuk mencegah akses tanpa login atau beda role.
// ============================================================================
import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';
import TataLetak from './components/TataLetak.vue';
import { auth } from './lib/auth';
import type { Role } from './lib/tipe';
import Beranda from './views/Beranda.vue';
import Log from './views/Log.vue';
import Login from './views/Login.vue';
import Master from './views/Master.vue';
import Pos from './views/Pos.vue';
import Rekap from './views/Rekap.vue';

// Perluas tipe RouteMeta agar route dapat menyimpan daftar role yang diizinkan dan judul tab.
declare module 'vue-router' {
    interface RouteMeta { roles?: Role[]; judul?: string; }
}

// [KISI 1 - Autentikasi & Role Guard: Halaman tujuan default tiap role (admin, petugas, owner)]
// Rute tujuan default setelah login atau ketika user membuka rute terlarang.
export const AWAL: Record<Role, string> = { admin: '/beranda', petugas: '/pos', owner: '/rekap' };

// [KISI 1 - Role Guard UI: Definisi meta.roles untuk membatasi akses halaman per role]
// Halaman-halaman di dalam kerangka TataLetak (setelah user login).
const halaman: RouteRecordRaw[] = [
    { path: 'beranda', component: Beranda, meta: { judul: 'Beranda' } },
    { path: 'pos', component: Pos, meta: { judul: 'Pos Gerbang', roles: ['petugas'] } },
    { path: 'rekap', component: Rekap, meta: { judul: 'Rekap Transaksi', roles: ['owner'] } },
    // Parameter dinamis :jenis membatasi tab Master hanya untuk 4 entitas SPK.
    { path: 'data/:jenis(users|tarif|area|kendaraan)', component: Master, props: true, meta: { judul: 'Data Master', roles: ['admin'] } },
    { path: 'log', component: Log, meta: { judul: 'Log Aktivitas', roles: ['admin'] } }
];

export const router = createRouter({
    // Pakai Hash History (#/pos) agar aman di-refresh tanpa konfigurasi server khusus.
    history: createWebHashHistory(),
    routes: [
        { path: '/login', component: Login, meta: { judul: 'Masuk' } },
        { path: '/', component: TataLetak, children: halaman },
        { path: '/:lain(.*)*', redirect: '/' }
    ]
});

// [KISI 1 - Route & Role Guard UI: Navigation guard beforeEach mencegah akses tanpa login atau beda role]
// Navigation Guard sebelum masuk rute:
// 1. Jika ke /login padahal sudah login -> lempar ke halaman awal rolenya
// 2. Jika belum login -> paksa ke /login
// 3. Jika membuka '/' atau rute yang rolenya tidak cocok -> arahkan ke AWAL[role]
router.beforeEach(to => {
    const user = auth.user;
    if (to.path === '/login') return user ? AWAL[user.role] : true;
    if (!user) return '/login';
    if (to.path === '/' || (to.meta.roles && !to.meta.roles.includes(user.role))) return AWAL[user.role];
    return true;
});

// Perbarui judul tab browser setiap selesai berpindah halaman.
router.afterEach(to => {
    document.title = `${to.meta.judul ?? 'Parkir'} · Gerbang Parkir`;
});
