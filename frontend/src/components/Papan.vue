<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue';
import DeretFlap from './DeretFlap.vue';
import { auth } from '../lib/auth';
import { papan, segarkanPapan } from '../lib/papan';

// Papan kondisi parkir di dinding. Angkanya dari backend, baris terakhir dari aksi di halaman.
const r = computed(() => papan.ringkasan);
const angka = (n: number | undefined, p: number) => n === undefined ? '' : String(n).padStart(p, '0');
let timer: ReturnType<typeof setInterval>;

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
