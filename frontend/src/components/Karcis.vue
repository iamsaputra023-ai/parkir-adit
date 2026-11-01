<script setup lang="ts">
import { computed } from 'vue';
import { nomorParkir, rupiah } from '../lib/format';
import type { Tiket } from '../lib/tipe';

// Karcis parkir: formulir tercetak yang diisi tangan petugas.
// Kemiringan, posisi, dan sobekan dihitung dari nomor parkir, jadi tiap karcis beda tapi tidak berubah saat dimuat ulang.
const props = defineProps<{ data: Tiket }>();

const acak = (n: number) => ((props.data.id_parkir * 9301 + n * 49297) % 233280) / 233280;

const gaya = computed(() => ({
    '--r': `${acak(1) * 11 - 5.5}deg`,
    '--x': `${acak(2) * 26 - 13}px`,
    '--y': `${acak(3) * 22 - 11}px`,
    '--tulis': `${acak(4) * 3 - 2}deg`,
    '--cap': `${acak(5) * 26 - 21}deg`
}));

// Tepi bawah kertas bekas sobek.
const sobek = computed(() => {
    const titik = ['0 0', '100% 0', `100% ${94 + acak(6) * 4}%`];
    for (let i = 9; i >= 1; i--) titik.push(`${i * 10}% ${95 + acak(i + 10) * 5}%`);
    titik.push(`0 ${94 + acak(7) * 4}%`);
    return { clipPath: `polygon(${titik.join(', ')})` };
});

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
