<script setup lang="ts">
import { computed } from 'vue';
import { kapital, nomorParkir, rupiah, waktu } from '../lib/format';
import type { Tagihan, Tiket } from '../lib/tipe';

// [KISI 3 - Transaksi Petugas: Komponen tampilan karcis masuk & struk pembayaran keluar]
// [KISI 5 - Arsitektur UI: Komponen reusable Struk untuk mode masuk maupun keluar]
const props = defineProps<{ data: Tiket | Tagihan }>();
const tagihan = computed(() => 'biaya_total' in props.data ? props.data : null);

// Barcode / QR-matrix SVG deterministik dari nomor tiket + plat nomor
const kode = computed(() => `${nomorParkir(props.data.id_parkir)}-${props.data.plat_nomor.replace(/\s+/g, '')}`);
const bars = computed(() => {
    const s = kode.value;
    const list: { x: number; w: number }[] = [];
    let x = 4;
    for (let i = 0; i < 34; i++) {
        const ch = s.charCodeAt(i % s.length);
        const w = ((ch + i * 7) % 3) + 1;
        if ((ch + i) % 2 === 0 || i < 2 || i > 31) list.push({ x, w });
        x += w + 2;
    }
    return { width: x + 4, list };
});
</script>

<template>
    <article class="struk">
        <header>
            <span class="rambu">P</span>
            <h2>PARKORA PARKING</h2>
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
        <div class="struk-qr">
            <svg :width="Math.min(210, bars.width)" height="36" :viewBox="`0 0 ${bars.width} 36`" aria-hidden="true">
                <rect v-for="(b, idx) in bars.list" :key="idx" :x="b.x" y="2" :width="b.w" height="32" fill="#0f172a" />
            </svg>
            <small class="mono" style="font-size:10px;color:var(--muted);">{{ kode }}</small>
        </div>
        <footer>{{ tagihan ? 'Terima kasih, hati-hati di jalan.' : 'Simpan karcis ini sampai keluar.' }}</footer>
    </article>
</template>
