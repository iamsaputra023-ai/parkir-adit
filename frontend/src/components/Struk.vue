<script setup lang="ts">
import { computed } from 'vue';
import { kapital, nomorParkir, rupiah, waktu } from '../lib/format';
import type { Tagihan, Tiket } from '../lib/tipe';

// Karcis saat masuk dan struk saat keluar. Yang punya waktu keluar berarti struk pembayaran.
const props = defineProps<{ data: Tiket | Tagihan }>();
const tagihan = computed(() => 'biaya_total' in props.data ? props.data : null);
</script>

<template>
    <article class="struk">
        <header>
            <span class="rambu">P</span>
            <h2>GERBANG PARKIR</h2>
            <p>{{ tagihan ? 'Struk Pembayaran' : 'Karcis Masuk' }}</p>
        </header>
        <p class="struk-no">{{ nomorParkir(data.id_parkir) }}</p>
        <dl>
            <dt>Plat</dt><dd>{{ data.plat_nomor }}</dd>
            <dt>Jenis</dt><dd>{{ kapital(data.jenis_kendaraan) }}</dd>
            <dt>Area</dt><dd>{{ data.nama_area }}</dd>
            <dt>Masuk</dt><dd>{{ waktu(data.waktu_masuk) }}</dd>
            <template v-if="tagihan">
                <dt>Keluar</dt><dd>{{ waktu(tagihan.waktu_keluar) }}</dd>
                <dt>Durasi</dt><dd>{{ tagihan.durasi_jam }} jam</dd>
            </template>
            <dt>Tarif</dt><dd>{{ rupiah(data.tarif_per_jam) }}/jam</dd>
            <dt>Petugas</dt><dd>{{ data.petugas }}</dd>
        </dl>
        <p v-if="tagihan" class="struk-total"><span>Total</span><b>{{ rupiah(tagihan.biaya_total) }}</b></p>
        <footer>{{ tagihan ? 'Terima kasih, hati-hati di jalan.' : 'Simpan karcis ini sampai keluar.' }}</footer>
    </article>
</template>
