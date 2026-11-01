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

declare module 'vue-router' {
    interface RouteMeta { roles?: Role[]; judul?: string; }
}

// Halaman pertama tiap role setelah login.
export const AWAL: Record<Role, string> = { admin: '/beranda', petugas: '/pos', owner: '/rekap' };

const halaman: RouteRecordRaw[] = [
    { path: 'beranda', component: Beranda, meta: { judul: 'Beranda' } },
    { path: 'pos', component: Pos, meta: { judul: 'Pos Gerbang', roles: ['petugas'] } },
    { path: 'rekap', component: Rekap, meta: { judul: 'Rekap Transaksi', roles: ['owner'] } },
    { path: 'data/:jenis(users|tarif|area|kendaraan)', component: Master, props: true, meta: { judul: 'Data Master', roles: ['admin'] } },
    { path: 'log', component: Log, meta: { judul: 'Log Aktivitas', roles: ['admin'] } }
];

export const router = createRouter({
    history: createWebHashHistory(),
    routes: [
        { path: '/login', component: Login, meta: { judul: 'Masuk' } },
        { path: '/', component: TataLetak, children: halaman },
        { path: '/:lain(.*)*', redirect: '/' }
    ]
});

// Penjaga halaman: belum login ke /login, role tidak berhak ke halaman awalnya.
router.beforeEach(to => {
    const user = auth.user;
    if (to.path === '/login') return user ? AWAL[user.role] : true;
    if (!user) return '/login';
    if (to.path === '/' || (to.meta.roles && !to.meta.roles.includes(user.role))) return AWAL[user.role];
    return true;
});

router.afterEach(to => {
    document.title = `${to.meta.judul ?? 'Parkir'} · Gerbang Parkir`;
});
