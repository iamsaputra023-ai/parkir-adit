<script setup lang="ts">
// ============================================================================
// KOMPONEN KARTU KARCIS FISIK TULISAN TANGAN
// Merender karcis berwarna per jenis kendaraan (motor/mobil/lainnya) lengkap
// dengan kemiringan acak, tepi sobekan kertas SVG/clip-path, tulisan pulpen,
// dan efek stempel LUNAS. Nilai acak dihitung deterministik dari id_parkir.
// ============================================================================
import { computed } from 'vue';
import { nomorParkir, rupiah } from '../lib/format';
import type { Tiket } from '../lib/tipe';

const props = defineProps<{ data: Tiket }>();

// PRNG deterministik (0..1) berdasarkan id_parkir agar sudut miring & sobekan tiap karcis konsisten.
const acak = (n: number) => ((props.data.id_parkir * 9301 + n * 49297) % 233280) / 233280;

// Variabel CSS untuk rotasi kartu, geseran acak di meja, kemiringan tulisan tangan, dan sudut cap stempel.
const gaya = computed(() => ({
    '--r': `${acak(1) * 11 - 5.5}deg`,
    '--x': `${acak(2) * 26 - 13}px`,
    '--y': `${acak(3) * 22 - 11}px`,
    '--tulis': `${acak(4) * 3 - 2}deg`,
    '--cap': `${acak(5) * 26 - 21}deg`
}));

// Bentuk poligon bergerigi di sisi bawah kertas agar terlihat seperti bekas sobekan perforasi karcis.
const sobek = computed(() => {
    const titik = ['0 0', '100% 0', `100% ${94 + acak(6) * 4}%`];
    for (let i = 9; i >= 1; i--) titik.push(`${i * 10}% ${95 + acak(i + 10) * 5}%`);
    titik.push(`0 ${94 + acak(7) * 4}%`);
    return { clipPath: `polygon(${titik.join(', ')})` };
});

// Format jam masuk singkat (HH:MM) untuk kolom tulisan tangan di karcis.
const jam = computed(() => new Date(props.data.waktu_masuk).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
</script>

<template>
    <button type="button" class="karcis" :class="data.jenis_kendaraan" :style="gaya" :data-id="data.id_parkir">
        <span class="bayang"></span>
        <span class="kertas" :style="sobek">
            <span class="kepala-karcis">
                <span class="logo">P</span>
                <span>KARCIS PARKIR<small>Hilang karcis, tunjukkan STNK</small></span>
            </span>
            <span class="nomor">No {{ nomorParkir(data.id_parkir) }}</span>
            <span class="isian"><small>Plat</small><span class="tulis pl">{{ data.plat_nomor }}</span></span>
            <span class="isian"><small>Area</small><span class="tulis lingkar">{{ data.nama_area }}
                <svg viewBox="0 0 80 30" preserveAspectRatio="none" aria-hidden="true"><path d="M8 17C5 7 27 2 45 3s31 7 29 15-22 11-41 10S7 22 11 12" /></svg>
            </span></span>
            <span class="isian"><small>Jam</small><span class="tulis">{{ jam }}</span></span>
            <span class="tarif">{{ rupiah(data.tarif_per_jam) }} per jam</span>
            <span class="tinta">LUNAS</span>
        </span>
    </button>
</template>
