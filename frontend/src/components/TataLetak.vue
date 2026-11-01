<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Papan from './Papan.vue';
import { api } from '../lib/api';
import { auth, hapusLogin } from '../lib/auth';
import { papan } from '../lib/papan';
import type { Role } from '../lib/tipe';

// Kerangka setelah login: papan di dinding, tab map sesuai role, dan isi halaman di atas meja.
const MENU: Record<Role, { ke: string; label: string }[]> = {
    admin: [
        { ke: '/beranda', label: 'Beranda' },
        { ke: '/data/users', label: 'User' },
        { ke: '/data/tarif', label: 'Tarif' },
        { ke: '/data/area', label: 'Area' },
        { ke: '/data/kendaraan', label: 'Kendaraan' },
        { ke: '/log', label: 'Log' }
    ],
    petugas: [
        { ke: '/pos', label: 'Pos Gerbang' },
        { ke: '/beranda', label: 'Beranda' }
    ],
    owner: [
        { ke: '/rekap', label: 'Rekap' },
        { ke: '/beranda', label: 'Beranda' }
    ]
};

const route = useRoute();
const router = useRouter();
const menu = computed(() => auth.user ? MENU[auth.user.role] : []);

async function keluar() {
    await api.post('/auth/logout').catch(() => {});
    hapusLogin();
    papan.ringkasan = null;
    papan.pesan = 'SIAP MELAYANI';
    router.push('/login');
}
</script>

<template>
    <div v-if="auth.user" class="panggung">
        <Papan />
        <div class="baris-tab">
            <nav class="tab" aria-label="Menu utama">
                <RouterLink v-for="m in menu" :key="m.ke" :to="m.ke">{{ m.label }}</RouterLink>
            </nav>
            <div class="akun">
                <span><b>{{ auth.user.nama_lengkap }}</b><small>{{ auth.user.role }}</small></span>
                <button class="tombol kecil" type="button" @click="keluar">Keluar</button>
            </div>
        </div>
        <main>
            <h1 class="lakban">{{ route.meta.judul }}</h1>
            <RouterView />
        </main>
    </div>
</template>
