<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import Plat from '../components/Plat.vue';
import { api } from '../lib/api';
import { auth } from '../lib/auth';
import { unduhCsv } from '../lib/csv';
import { kapital, nomorParkir, rupiah, tanggal, tanggalPanjang, waktu } from '../lib/format';
import { toast } from '../lib/toast';
import type { Laporan } from '../lib/tipe';

const dari = ref(tanggal(6));
const sampai = ref(tanggal());
const laporan = ref<Laporan>();
const memuat = ref(false);
// Rentang milik laporan yang sedang tampil.
const rentang = ref({ dari: dari.value, sampai: sampai.value });

const rata = computed(() => laporan.value?.total_transaksi ? laporan.value.total_pendapatan / laporan.value.total_transaksi : 0);

async function tampilkan() {
    if (dari.value > sampai.value) {
        toast('Tanggal awal tidak boleh setelah tanggal akhir.', true);
        return;
    }
    memuat.value = true;
    try {
        const r = { dari: dari.value, sampai: sampai.value };
        laporan.value = await api.get<Laporan>(`/laporan?dari=${r.dari}&sampai=${r.sampai}`);
        rentang.value = r;
    } catch (e) {
        toast((e as Error).message, true);
    } finally {
        memuat.value = false;
    }
}

function cetak() {
    document.body.classList.add('cetak-rekap');
    window.addEventListener('afterprint', () => document.body.classList.remove('cetak-rekap'), { once: true });
    window.print();
}

onMounted(tampilkan);
</script>

<template>
    <form class="saring" @submit.prevent="tampilkan">
        <label>Dari <input v-model="dari" type="date" required></label>
        <label>Sampai <input v-model="sampai" type="date" required></label>
        <button class="tombol utama" type="submit" :disabled="memuat">Tampilkan</button>
        <button class="tombol" type="button" :disabled="!laporan?.data.length" @click="cetak">Cetak</button>
        <button class="tombol" type="button" :disabled="!laporan?.data.length" @click="laporan && unduhCsv(laporan, rentang.dari, rentang.sampai)">Export CSV</button>
    </form>

    <div v-if="laporan" class="buku">
        <header class="kop">
            <h2>Rekap Transaksi Gerbang Parkir</h2>
            <p>{{ tanggalPanjang(rentang.dari) }} sampai {{ tanggalPanjang(rentang.sampai) }}, dicetak oleh {{ auth.user?.nama_lengkap }}</p>
        </header>
        <section class="label-angka">
            <div><small>Total pendapatan</small><b>{{ rupiah(laporan.total_pendapatan) }}</b></div>
            <div><small>Transaksi</small><b>{{ laporan.total_transaksi }}</b></div>
            <div><small>Rata-rata per kendaraan</small><b>{{ rupiah(rata) }}</b></div>
        </section>
        <section class="kartu tabel-bungkus buku-besar">
            <div v-if="laporan.data.length" class="geser-tabel"><table>
                <thead><tr><th>No</th><th>Plat</th><th>Jenis</th><th>Area</th><th>Masuk</th><th>Keluar</th><th class="kanan">Durasi</th><th class="kanan">Biaya</th></tr></thead>
                <tbody>
                    <tr v-for="t in laporan.data" :key="t.id_parkir">
                        <td class="mono">{{ nomorParkir(t.id_parkir) }}</td>
                        <td><Plat :nomor="t.plat_nomor" /></td>
                        <td>{{ kapital(t.jenis_kendaraan) }}</td>
                        <td>{{ t.nama_area }}</td>
                        <td>{{ waktu(t.waktu_masuk) }}</td>
                        <td>{{ waktu(t.waktu_keluar) }}</td>
                        <td class="kanan">{{ t.durasi_jam }} jam</td>
                        <td class="kanan"><b>{{ rupiah(t.biaya_total) }}</b></td>
                    </tr>
                </tbody>
                <tfoot><tr><td colspan="7">Total</td><td class="kanan">{{ rupiah(laporan.total_pendapatan) }}</td></tr></tfoot>
            </table></div>
            <p v-else class="redup">Tidak ada transaksi di rentang ini.</p>
        </section>
    </div>
</template>
