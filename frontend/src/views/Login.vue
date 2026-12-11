<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../lib/api';
import { simpanLogin } from '../lib/auth';
import type { User } from '../lib/tipe';
import { AWAL } from '../router';

const router = useRouter();
const username = ref('');
const password = ref('');
const error = ref('');
const mengirim = ref(false);

// [KISI 1 - Login & Penyimpanan Sesi: Kirim kredensial ke /auth/login, simpan token & user, lalu redirect sesuai role]
async function masuk() {
    error.value = '';
    mengirim.value = true;
    try {
        const res = await api.post<{ token: string; user: User }>('/auth/login', {
            username: username.value.trim(),
            password: password.value
        });
        simpanLogin(res.token, res.user);
        router.push(AWAL[res.user.role]);
    } catch (e) {
        error.value = (e as Error).message;
    } finally {
        mengirim.value = false;
    }
}
</script>

<template>
    <div class="login-shell">
        <aside class="login-aside">
            <div class="login-brand">
                <span class="sb-logo">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/></svg>
                </span>
                <span>Parkora</span>
            </div>
            <div class="login-hero">
                <h2>Smart Parking Management &amp; Gate Operations.</h2>
                <p>Pantau ketersediaan bay parkir real-time, catat kendaraan masuk-keluar cepat, dan analisis pendapatan harian dalam satu dashboard.</p>
            </div>
            <div class="login-specs">
                <div><strong>Live Floor Map</strong>Pantau bay &amp; okupansi</div>
                <div><strong>Fast POS Gate</strong>Tiket &amp; struk instan</div>
                <div><strong>Owner Analytics</strong>Grafik &amp; Export CSV</div>
            </div>
        </aside>

        <main class="login-main">
            <!-- [KISI 1 - Login: Form masuk dengan tampilan pesan error ramah] -->
            <form class="login-card" @submit.prevent="masuk">
                <div>
                    <h1>Masuk ke Sistem</h1>
                    <p class="redup">Gunakan akun petugas, admin, atau owner yang terdaftar.</p>
                </div>

                <p v-if="error" class="pesan-gagal" role="alert">{{ error }}</p>

                <label>Username
                    <input v-model="username" placeholder="Masukkan username" autocomplete="username" required autofocus>
                </label>

                <label>Password
                    <input v-model="password" type="password" placeholder="Masukkan password" autocomplete="current-password" required>
                </label>

                <button class="tombol utama penuh" type="submit" :disabled="mengirim">
                    {{ mengirim ? 'Memverifikasi…' : 'Masuk' }}
                </button>
            </form>
        </main>
    </div>
</template>
