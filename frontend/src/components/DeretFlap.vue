<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { diam, gerak, tunggu } from '../lib/gerak';

// Deret keping papan. Tiap keping berputar lewat beberapa huruf lalu berhenti di huruf tujuan.
// Lipatan memakai scaleY pada dua belahan, jadi tetap 2D.
const props = defineProps<{ teks: string; panjang: number }>();
const HURUF = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const akar = ref<HTMLElement>();

async function balik(sel: Element, baru: string) {
    const [atas, bawah, gAtas, gBawah] = [...sel.children] as HTMLElement[];
    const lama = atas.textContent ?? ' ';
    if (lama === baru) return;
    atas.firstElementChild!.textContent = gBawah.firstElementChild!.textContent = baru;
    gAtas.firstElementChild!.textContent = lama;
    if (!diam) {
        gAtas.style.display = 'block';
        await gerak(gAtas, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { duration: 55, easing: 'ease-in' }).finished;
        gAtas.style.display = 'none';
        gBawah.style.display = 'block';
        await gerak(gBawah, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 65, easing: 'ease-out' }).finished;
        gBawah.style.display = 'none';
    }
    bawah.firstElementChild!.textContent = baru;
}

// Satu kali putar sampai semua keping selesai.
async function putar() {
    const isi = props.teks.toUpperCase().padEnd(props.panjang).slice(0, props.panjang);
    await Promise.all([...akar.value!.children].map(async (sel, i) => {
        if (sel.firstElementChild?.textContent === isi[i]) return;
        await tunggu(i * 24);
        if (!diam) for (let n = 0; n < 3 + i % 4; n++) await balik(sel, HURUF[Math.floor(Math.random() * HURUF.length)]);
        await balik(sel, isi[i]);
    }));
}

// Dua putaran tidak boleh berjalan bersamaan di keping yang sama. Teks baru menunggu putaran ini selesai.
let berjalan = false, lagi = false;
async function tampil() {
    if (berjalan) {
        lagi = true;
        return;
    }
    berjalan = true;
    do {
        lagi = false;
        await putar();
    } while (lagi);
    berjalan = false;
}

onMounted(tampil);
watch(() => props.teks, tampil);
</script>

<template>
    <div ref="akar" class="deret" role="text" :aria-label="teks">
        <div v-for="n in panjang" :key="n" class="fl">
            <span class="h atas"><b> </b></span><span class="h bawah"><b> </b></span>
            <span class="h atas gerak"><b> </b></span><span class="h bawah gerak"><b> </b></span>
        </div>
    </div>
</template>
