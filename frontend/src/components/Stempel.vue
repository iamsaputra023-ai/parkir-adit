<script setup lang="ts">
// ============================================================================
// KOMPONEN ANIMASI STEMPEL FISIK "LUNAS"
// Menggerakkan gagang stempel + bayangannya turun menimpa elemen sasaran (karcis),
// memicu callback saatKena() tepat di momen benturan, menggetarkan karcis, lalu terangkat lagi.
// ============================================================================
import { ref } from 'vue';
import { diam, gerak, tunggu } from '../lib/gerak';

const badan = ref<HTMLElement>();
const bayang = ref<HTMLElement>();

// Jalankan animasi pengecapan stempel tepat di atas elemen sasaran (kartu karcis).
async function tekan(sasaran: HTMLElement, saatKena: () => void) {
    if (!badan.value || !bayang.value) return saatKena();
    // Hitung koordinat titik cap (58% lebar, 74% tinggi kartu sasaran).
    const r = sasaran.getBoundingClientRect(), x = r.left + r.width * .58, y = r.top + r.height * .74;
    const posisi = (s: number, naik: number, skala: number) => `translate(${x + s}px, ${y + s * .6 - naik}px) scale(${skala})`;
    // Fase 1: Stempel & bayangan turun mendekati permukaan kertas.
    gerak(bayang.value, [{ opacity: .15, transform: posisi(46, 0, 1.5) }, { opacity: .7, transform: posisi(3, 0, 1) }], { duration: 230, easing: 'ease-in' });
    await gerak(badan.value, [{ opacity: 1, transform: posisi(0, 70, 1.5) }, { opacity: 1, transform: posisi(0, 0, 1) }], { duration: 230, easing: 'ease-in' }).finished;
    // Fase 2: Tepat mengenai kertas -> tampilkan tinta LUNAS & getarkan kertas karcis.
    saatKena();
    sasaran.animate([{ transform: 'translateY(3px)' }, { transform: 'translateY(-1px)' }, { transform: 'none' }], { duration: diam ? 1 : 150 });
    await tunggu(130);
    // Fase 3: Stempel diangkat kembali dan memudar.
    gerak(bayang.value, [{ opacity: .7, transform: posisi(3, 0, 1) }, { opacity: 0, transform: posisi(50, 0, 1.5) }], { duration: 240, easing: 'ease-out' });
    await gerak(badan.value, [{ opacity: 1, transform: posisi(0, 0, 1) }, { opacity: 0, transform: posisi(0, 80, 1.5) }], { duration: 240, easing: 'ease-out' }).finished;
}

// Ekspos method tekan() agar bisa dipanggil oleh views/Pos.vue melalui template ref.
defineExpose({ tekan });
</script>

<template>
    <div ref="bayang" class="stempel-bayang"></div>
    <div ref="badan" class="stempel"></div>
</template>
