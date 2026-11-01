<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { api } from '../lib/api';
import { rupiah } from '../lib/format';
import { papan } from '../lib/papan';
import type { Area } from '../lib/tipe';

const area = ref<Area[]>([]);
const error = ref('');
const r = computed(() => papan.ringkasan);
let timer: ReturnType<typeof setInterval>;

async function muat() {
    try {
        area.value = await api.get<Area[]>('/area');
        error.value = '';
    } catch (e) {
        error.value = (e as Error).message;
    }
}

// Area besar digambar 1 titik untuk beberapa slot, supaya denahnya tetap rapi.
const denah = (a: Area) => {
    const per = Math.max(1, Math.ceil(a.kapasitas / 60));
    return { per, titik: Math.ceil(a.kapasitas / per), isi: Math.ceil(a.terisi / per) };
};

onMounted(() => {
    muat();
    timer = setInterval(muat, 15000);
});
onUnmounted(() => clearInterval(timer));
</script>

<template>
    <p v-if="error" class="pesan-gagal">{{ error }}</p>
    <section class="denah-meja">
        <article v-for="a in area" :key="a.id_area" class="lembar" :class="{ penuh: a.terisi >= a.kapasitas }">
            <span class="jepit"></span>
            <h2>{{ a.nama_area }}</h2>
            <p class="besar">{{ a.terisi }}<small>/{{ a.kapasitas }}</small></p>
            <div class="titik" role="img" :aria-label="`${a.terisi} dari ${a.kapasitas} slot terisi`">
                <i v-for="n in denah(a).titik" :key="n" :class="{ on: n <= denah(a).isi }"></i>
            </div>
            <small v-if="denah(a).per > 1" class="redup">1 titik = {{ denah(a).per }} slot</small>
        </article>
        <article v-if="r" class="lembar catatan">
            <h2>Hari ini</h2>
            <p class="besar">{{ rupiah(r.pendapatan_hari_ini) }}</p>
            <p class="redup">{{ r.transaksi_hari_ini }} kendaraan sudah keluar</p>
        </article>
    </section>
    <p v-if="!area.length && !error" class="redup-meja">Belum ada area.</p>
</template>
