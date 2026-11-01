<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import DeretFlap from '../components/DeretFlap.vue';
import Stempel from '../components/Stempel.vue';
import { api } from '../lib/api';
import { simpanLogin } from '../lib/auth';
import { gerak, tunggu } from '../lib/gerak';
import type { User } from '../lib/tipe';
import { AWAL } from '../router';

const router = useRouter();
const username = ref('');
const password = ref('');
const error = ref('');
const mengirim = ref(false);
const diterima = ref(false);
const kartu = ref<HTMLElement>();
const stempel = ref<InstanceType<typeof Stempel>>();

async function masuk() {
    error.value = '';
    mengirim.value = true;
    try {
        const res = await api.post<{ token: string; user: User }>('/auth/login', { username: username.value.trim(), password: password.value });
        if (kartu.value) await stempel.value?.tekan(kartu.value, () => diterima.value = true);
        await tunggu(220);
        simpanLogin(res.token, res.user);
        router.push(AWAL[res.user.role]);
    } catch (e) {
        error.value = (e as Error).message;
        if (kartu.value) gerak(kartu.value, [{ translate: '0 0' }, { translate: '-9px 0' }, { translate: '7px 0' }, { translate: '-4px 0' }, { translate: '0 0' }], { duration: 300 });
    } finally {
        mengirim.value = false;
    }
}
</script>

<template>
    <div class="login">
        <header class="papan papan-login" aria-label="Gerbang Parkir">
            <div><small>Selamat datang di</small><DeretFlap teks="GERBANG PARKIR" :panjang="14" /></div>
        </header>
        <div class="login-meja">
            <p class="tempelan hiasan-a">Password jangan ditulis di sini ya. Pernah kejadian.</p>
            
            <div ref="kartu" class="kartu-masuk">
                <span class="bayang"></span><span class="bayang2"></span>
                <span class="lembaran dua"></span><span class="lembaran"></span>
                <form class="kertas-form" :class="{ lunas: diterima }" @submit.prevent="masuk">
                    <span class="jepit"></span>
                    <h1>Absen masuk</h1><p class="tanda-tangan">Isi dulu sebelum jaga.</p>
                    <label>Username <input v-model="username" autocomplete="username" required autofocus></label>
                    <label>Password <input v-model="password" type="password" autocomplete="current-password" required></label>
                    <p v-if="error" class="pesan-gagal" role="alert">{{ error }}</p>
                    <button class="tombol utama" type="submit" :disabled="mengirim">Masuk</button>
                    <span class="tinta">DITERIMA</span>
                </form>
            </div>
        </div>
        <Stempel ref="stempel" />
    </div>
</template>
