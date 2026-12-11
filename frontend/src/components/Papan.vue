<script setup lang="ts">
// ============================================================================
// PAPAN INFORMASI SPLIT-FLAP REAL-TIME DI BAGIAN ATAS HALAMAN
// Menampilkan 4 panel DeretFlap: Slot kosong, Kendaraan di dalam, Pendapatan hari ini,
// dan status aktivitas terakhir. Auto-refresh tiap 15 detik selama tab aktif.
// ============================================================================
import { computed, onMounted, onUnmounted } from 'vue';
import DeretFlap from './DeretFlap.vue';
import { auth } from '../lib/auth';
import { papan, segarkanPapan } from '../lib/papan';

const r = computed(() => papan.ringkasan);
// Pad angka dengan angka 0 di depan agar panjang digit di papan flap selalu rata.
const angka = (n: number | undefined, p: number) => n === undefined ? '' : String(n).padStart(p, '0');
let timer: ReturnType<typeof setInterval>;

// Ambil ringkasan saat pertama tampil dan jadwalkan polling tiap 15 detik.
onMounted(() => {
    if (auth.user) segarkanPapan();
    timer = setInterval(() => { if (auth.user && !document.hidden) segarkanPapan(); }, 15000);
});
onUnmounted(() => clearInterval(timer));
</script>

<template>
    <header class="papan" aria-label="Papan kondisi parkir">
        <div><small>Slot kosong</small><DeretFlap :teks="angka(r?.slot_kosong, 4)" :panjang="4" /></div>
        <div><small>Di dalam</small><DeretFlap :teks="angka(r?.kendaraan_di_dalam, 4)" :panjang="4" /></div>
        <div><small>Hari ini</small><DeretFlap :teks="angka(r?.pendapatan_hari_ini, 8)" :panjang="8" /></div>
        <div class="terakhir"><small>Terakhir</small><DeretFlap :teks="papan.pesan" :panjang="18" /></div>
    </header>
</template>
