<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Plat from './Plat.vue';
import { api } from '../lib/api';
import { auth, hapusLogin } from '../lib/auth';
import { kapital, nomorParkir, waktu } from '../lib/format';
import { papan, segarkanPapan } from '../lib/papan';
import type { Role, Tiket } from '../lib/tipe';

// [KISI 1 - Menu Dinamis per Role: Daftar navigasi sidebar disesuaikan untuk admin, petugas, dan owner]
const MENU: Record<Role, { ke: string; label: string; ikon: string }[]> = {
    admin: [
        { ke: '/beranda', label: 'Dashboard', ikon: 'grid' },
        { ke: '/data/area', label: 'Area & Slot', ikon: 'map' },
        { ke: '/data/kendaraan', label: 'Kendaraan', ikon: 'car' },
        { ke: '/data/tarif', label: 'Tarif Parkir', ikon: 'tag' },
        { ke: '/data/users', label: 'Pengguna', ikon: 'users' },
        { ke: '/log', label: 'Log Aktivitas', ikon: 'clock' }
    ],
    petugas: [
        { ke: '/pos', label: 'Pos Gerbang', ikon: 'gate' },
        { ke: '/beranda', label: 'Denah & Slot', ikon: 'grid' }
    ],
    owner: [
        { ke: '/rekap', label: 'Analitik & Rekap', ikon: 'chart' },
        { ke: '/beranda', label: 'Denah & Slot', ikon: 'grid' }
    ]
};

const ROLE_LABEL: Record<Role, string> = {
    admin: 'Administrator',
    petugas: 'Petugas Gate',
    owner: 'Owner'
};

const route = useRoute();
const router = useRouter();
const menu = computed(() => auth.user ? MENU[auth.user.role] : []);
const r = computed(() => papan.ringkasan);

// Dark / Light Mode
const THEME_KEY = 'parkora_theme';
const dark = ref(false);
function applyTheme(isDark: boolean) {
    dark.value = isDark;
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch {}
}
function toggleTheme() {
    applyTheme(!dark.value);
}

// Global Quick Search (kendaraan aktif)
const qSearch = ref('');
const qResults = ref<Tiket[]>([]);
const qOpen = ref(false);
const qInput = ref<HTMLInputElement>();
let searchTimer: ReturnType<typeof setTimeout>;

watch(qSearch, (val) => {
    clearTimeout(searchTimer);
    const trimmed = val.trim();
    if (!trimmed) {
        qResults.value = [];
        return;
    }
    searchTimer = setTimeout(async () => {
        try {
            const list = await api.get<Tiket[]>(`/transaksi/aktif?q=${encodeURIComponent(trimmed)}`);
            qResults.value = list.slice(0, 6);
        } catch {
            qResults.value = [];
        }
    }, 180);
});

function pilihHasil(t: Tiket) {
    qOpen.value = false;
    qSearch.value = '';
    qResults.value = [];
    if (auth.user?.role === 'petugas') {
        router.push({ path: '/pos', query: { cari: t.plat_nomor } });
    } else {
        router.push({ path: '/beranda', query: { tiket: String(t.id_parkir) } });
    }
}

function tutupCari() {
    setTimeout(() => { qOpen.value = false; }, 160);
}

function onKey(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        qInput.value?.focus();
        qOpen.value = true;
    } else if (e.key === 'Escape') {
        qOpen.value = false;
    }
}

let timer: ReturnType<typeof setInterval>;
onMounted(() => {
    const saved = (() => { try { return localStorage.getItem(THEME_KEY); } catch { return null; } })();
    applyTheme(saved === 'dark');
    segarkanPapan();
    timer = setInterval(segarkanPapan, 15000);
    window.addEventListener('keydown', onKey);
});
onUnmounted(() => {
    clearInterval(timer);
    clearTimeout(searchTimer);
    window.removeEventListener('keydown', onKey);
});

// [KISI 1 - Alur Logout: Panggil /auth/logout, bersihkan sesi lokal, lalu arahkan ke /login]
async function keluar() {
    await api.post('/auth/logout').catch(() => {});
    hapusLogin();
    papan.ringkasan = null;
    router.push('/login');
}
</script>

<template>
    <div v-if="auth.user" class="app-shell">
        <aside class="sidebar">
            <div class="sb-brand">
                <span class="sb-logo">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/></svg>
                </span>
                <div>
                    <strong>Parkora</strong>
                    <small>Smart Parking OS</small>
                </div>
            </div>

            <div class="sb-section">Menu Utama</div>
            <!-- [KISI 1 - Menu Dinamis per Role: Render link navigasi sesuai role aktif] -->
            <nav class="sb-nav" aria-label="Menu utama">
                <RouterLink v-for="m in menu" :key="m.ke" :to="m.ke" class="sb-link">
                    <svg v-if="m.ikon === 'grid'" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
                    <svg v-else-if="m.ikon === 'map'" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
                    <svg v-else-if="m.ikon === 'car'" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14v-5l-2-5H7l-2 5v5Z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>
                    <svg v-else-if="m.ikon === 'tag'" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
                    <svg v-else-if="m.ikon === 'users'" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    <svg v-else-if="m.ikon === 'clock'" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    <svg v-else-if="m.ikon === 'gate'" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="9" y1="10" x2="9" y2="20"/></svg>
                    <svg v-else width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
                    <span>{{ m.label }}</span>
                </RouterLink>
            </nav>

            <div class="sb-footer">
                <div class="sb-user">
                    <span class="sb-avatar">{{ auth.user.nama_lengkap.slice(0, 1).toUpperCase() }}</span>
                    <div class="sb-user-info">
                        <strong>{{ auth.user.nama_lengkap }}</strong>
                        <small>{{ ROLE_LABEL[auth.user.role] }}</small>
                    </div>
                </div>
                <button class="sb-logout" type="button" @click="keluar" title="Keluar">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                    Keluar
                </button>
            </div>
        </aside>

        <div class="workspace">
            <header class="topbar">
                <div class="topbar-title">
                    <h1>{{ route.meta.judul }}</h1>
                    <span class="live-chip"><i class="pulse-dot"></i> Live</span>
                </div>

                <div class="quick-search-wrap">
                    <svg class="qs-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input
                        ref="qInput"
                        v-model="qSearch"
                        class="qs-input"
                        type="search"
                        placeholder="Cari plat aktif… (Ctrl+K)"
                        @focus="qOpen = true"
                        @blur="tutupCari"
                    >
                    <div v-if="qOpen && qSearch.trim()" class="qs-drop">
                        <button v-for="t in qResults" :key="t.id_parkir" type="button" class="qs-item" @mousedown.prevent="pilihHasil(t)">
                            <Plat :nomor="t.plat_nomor" />
                            <div class="qs-meta">
                                <b>{{ t.nama_area }} · {{ kapital(t.jenis_kendaraan) }}</b>
                                <small class="mono">{{ nomorParkir(t.id_parkir) }} · {{ waktu(t.waktu_masuk) }}</small>
                            </div>
                        </button>
                        <div v-if="!qResults.length" class="qs-empty">Tidak ada kendaraan aktif yang cocok.</div>
                    </div>
                </div>

                <div class="topbar-right">
                    <div v-if="r" class="topbar-pills">
                        <span class="tp-pill"><i class="dot blue"></i>Terisi <b class="mono">{{ r.kendaraan_di_dalam }}</b></span>
                        <span class="tp-pill"><i class="dot green"></i>Kosong <b class="mono">{{ r.slot_kosong }}</b></span>
                    </div>
                    <button class="theme-btn" type="button" :title="dark ? 'Mode Terang' : 'Mode Gelap'" @click="toggleTheme">
                        <svg v-if="dark" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
                        <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                    </button>
                </div>
            </header>

            <main class="content">
                <RouterView />
            </main>
        </div>
    </div>
</template>
