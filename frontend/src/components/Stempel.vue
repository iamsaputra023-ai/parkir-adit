<script setup lang="ts">
import { ref } from 'vue';
import { diam, gerak, tunggu } from '../lib/gerak';

// Stempel turun mengecil ke ukuran asli, bayangannya menyatu saat menyentuh kertas.
const badan = ref<HTMLElement>();
const bayang = ref<HTMLElement>();

async function tekan(sasaran: HTMLElement, saatKena: () => void) {
    if (!badan.value || !bayang.value) return saatKena();
    const r = sasaran.getBoundingClientRect(), x = r.left + r.width * .58, y = r.top + r.height * .74;
    const posisi = (s: number, naik: number, skala: number) => `translate(${x + s}px, ${y + s * .6 - naik}px) scale(${skala})`;
    gerak(bayang.value, [{ opacity: .15, transform: posisi(46, 0, 1.5) }, { opacity: .7, transform: posisi(3, 0, 1) }], { duration: 230, easing: 'ease-in' });
    await gerak(badan.value, [{ opacity: 1, transform: posisi(0, 70, 1.5) }, { opacity: 1, transform: posisi(0, 0, 1) }], { duration: 230, easing: 'ease-in' }).finished;
    saatKena();
    sasaran.animate([{ transform: 'translateY(3px)' }, { transform: 'translateY(-1px)' }, { transform: 'none' }], { duration: diam ? 1 : 150 });
    await tunggu(130);
    gerak(bayang.value, [{ opacity: .7, transform: posisi(3, 0, 1) }, { opacity: 0, transform: posisi(50, 0, 1.5) }], { duration: 240, easing: 'ease-out' });
    await gerak(badan.value, [{ opacity: 1, transform: posisi(0, 0, 1) }, { opacity: 0, transform: posisi(0, 80, 1.5) }], { duration: 240, easing: 'ease-out' }).finished;
}

defineExpose({ tekan });
</script>

<template>
    <div ref="bayang" class="stempel-bayang"></div>
    <div ref="badan" class="stempel"></div>
</template>
