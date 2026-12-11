<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import Plat from '../components/Plat.vue';
import { api } from '../lib/api';
import { auth } from '../lib/auth';
import { unduhCsv } from '../lib/csv';
import { kapital, nomorParkir, rupiah, tanggal, tanggalPanjang, waktu } from '../lib/format';
import { toast } from '../lib/toast';
import type { Laporan } from '../lib/tipe';

const hariIni = tanggal();
const dari = ref(tanggal(6));
const sampai = ref(hariIni);
const aktifPreset = ref<'hari' | '7h' | '30h' | 'bulan' | ''>('7h');
const laporan = ref<Laporan>();
const memuat = ref(false);
const rentang = ref({ dari: dari.value, sampai: sampai.value });
const hoverPt = ref<{ lbl: string; tgl: string; val: number; count: number } | null>(null);

const rata = computed(() => laporan.value?.total_transaksi ? laporan.value.total_pendapatan / laporan.value.total_transaksi : 0);

// [KISI 4 - Rekap Transaksi Owner: Preset cepat rentang tanggal (Hari Ini, 7 Hari, 30 Hari, Bulan Ini)]
function pilihPreset(p: 'hari' | '7h' | '30h' | 'bulan') {
    aktifPreset.value = p;
    const today = tanggal();
    sampai.value = today;
    if (p === 'hari') dari.value = today;
    else if (p === '7h') dari.value = tanggal(6);
    else if (p === '30h') dari.value = tanggal(29);
    else dari.value = today.slice(0, 8) + '01';
    tampilkan();
}

// Agregasi pendapatan per hari untuk grafik area SVG + hover tooltip
const harian = computed(() => {
    const rows = laporan.value?.data ?? [];
    const map = new Map<string, { total: number; count: number }>();
    for (const r of rows) {
        const key = (r.waktu_keluar || r.waktu_masuk).slice(0, 10);
        const cur = map.get(key) ?? { total: 0, count: 0 };
        cur.total += Number(r.biaya_total || 0);
        cur.count += 1;
        map.set(key, cur);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([tgl, v]) => ({ tgl, total: v.total, count: v.count }));
});

const chartData = computed(() => {
    const pts = harian.value;
    const W = 520, H = 180, padL = 20, padR = 20, padT = 22, padB = 26;
    if (!pts.length) return { W, H, line: '', area: '', dots: [] as { x: number; y: number; lbl: string; tgl: string; val: number; count: number }[] };
    const maxV = Math.max(...pts.map(p => p.total), 1);
    const stepX = pts.length > 1 ? (W - padL - padR) / (pts.length - 1) : 0;
    const coords = pts.map((p, i) => ({
        x: pts.length > 1 ? padL + i * stepX : W / 2,
        y: padT + (1 - p.total / maxV) * (H - padT - padB),
        lbl: p.tgl.slice(5),
        tgl: p.tgl,
        val: p.total,
        count: p.count
    }));
    const line = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const baseY = H - padB;
    const area = coords.length > 1
        ? `M ${coords[0].x.toFixed(1)},${baseY} L ${line.replace(/ /g, ' L ')} L ${coords[coords.length - 1].x.toFixed(1)},${baseY} Z`
        : '';
    return { W, H, line, area, dots: coords };
});

const perJenis = computed(() => {
    const rows = laporan.value?.data ?? [];
    const totalAll = Math.max(1, laporan.value?.total_pendapatan ?? 1);
    const map = new Map<string, { jenis: string; count: number; total: number }>();
    for (const r of rows) {
        const k = r.jenis_kendaraan;
        const cur = map.get(k) ?? { jenis: k, count: 0, total: 0 };
        cur.count += 1;
        cur.total += Number(r.biaya_total || 0);
        map.set(k, cur);
    }
    return [...map.values()].map(x => ({ ...x, pct: Math.round((x.total / totalAll) * 100) }));
});

// [KISI 4 - Rekap Transaksi Owner: Validasi rentang tanggal (<= hari ini & dari <= sampai) & muat rekap dari /laporan]
async function tampilkan() {
    const batas = tanggal();
    if (dari.value > batas || sampai.value > batas) {
        toast('Tanggal rekap transaksi tidak boleh lewat dari hari ini.', true);
        return;
    }
    if (dari.value > sampai.value) {
        toast('Tanggal awal tidak boleh setelah tanggal akhir.', true);
        return;
    }
    memuat.value = true;
    hoverPt.value = null;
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

// [KISI 4 - Rekap Transaksi Owner: Cetak laporan rekap memakai class cetak-rekap & @media print]
function cetak() {
    document.body.classList.add('cetak-rekap');
    window.addEventListener('afterprint', () => document.body.classList.remove('cetak-rekap'), { once: true });
    window.print();
}

onMounted(tampilkan);
</script>

<template>
    <div class="preset-row">
        <button type="button" class="preset-btn" :class="{ active: aktifPreset === 'hari' }" @click="pilihPreset('hari')">Hari Ini</button>
        <button type="button" class="preset-btn" :class="{ active: aktifPreset === '7h' }" @click="pilihPreset('7h')">7 Hari Terakhir</button>
        <button type="button" class="preset-btn" :class="{ active: aktifPreset === '30h' }" @click="pilihPreset('30h')">30 Hari</button>
        <button type="button" class="preset-btn" :class="{ active: aktifPreset === 'bulan' }" @click="pilihPreset('bulan')">Bulan Ini</button>
    </div>

    <!-- [KISI 4 - Rekap Transaksi Owner: Filter rentang tanggal + tombol Export CSV & Cetak Laporan] -->
    <form class="saring-bar" @submit.prevent="aktifPreset = ''; tampilkan()">
        <label>Dari <input v-model="dari" type="date" :max="hariIni" required></label>
        <label>Sampai <input v-model="sampai" type="date" :max="hariIni" required></label>
        <button class="tombol utama" type="submit" :disabled="memuat">{{ memuat ? 'Memuat…' : 'Tampilkan' }}</button>
        <div class="saring-actions">
            <button class="tombol" type="button" :disabled="!laporan?.data.length" @click="laporan && unduhCsv(laporan, rentang.dari, rentang.sampai)">Export CSV</button>
            <button class="tombol" type="button" :disabled="!laporan?.data.length" @click="cetak">Cetak Laporan</button>
        </div>
    </form>

    <div v-if="laporan">
        <header class="kop">
            <h2>Rekap Transaksi Parkora</h2>
            <p>Periode: {{ tanggalPanjang(rentang.dari) }} s/d {{ tanggalPanjang(rentang.sampai) }} · Dicetak oleh {{ auth.user?.nama_lengkap }}</p>
        </header>

        <!-- [KISI 4 - Rekap Transaksi Owner: Kartu KPI (Total Pendapatan, Transaksi Selesai, Rata-rata) dengan formatter Rupiah] -->
        <section class="kpi-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
            <div class="kpi-card accent">
                <div>
                    <small>Total Pendapatan</small>
                    <strong class="mono">{{ rupiah(laporan.total_pendapatan) }}</strong>
                </div>
                <span class="kpi-ico white">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                </span>
            </div>
            <div class="kpi-card">
                <div>
                    <small>Transaksi Selesai</small>
                    <strong class="mono">{{ laporan.total_transaksi }}</strong>
                </div>
                <span class="kpi-ico blue">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                </span>
            </div>
            <div class="kpi-card">
                <div>
                    <small>Rata-rata per Kendaraan</small>
                    <strong class="mono">{{ rupiah(rata) }}</strong>
                </div>
                <span class="kpi-ico green">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/></svg>
                </span>
            </div>
        </section>

        <section class="chart-grid">
            <div class="kartu chart-wrap">
                <h2 style="margin:0 0 4px;font-size:15.5px;font-weight:700;">Tren Pendapatan Harian</h2>
                <p class="redup">Arahkan kursor ke titik grafik untuk melihat rincian harian.</p>

                <div v-if="hoverPt" class="chart-tip mono">
                    <b>{{ hoverPt.tgl }}</b> · {{ rupiah(hoverPt.val) }} ({{ hoverPt.count }} trx)
                </div>

                <svg v-if="chartData.dots.length" class="chart-svg" :viewBox="`0 0 ${chartData.W} ${chartData.H}`" preserveAspectRatio="none" @mouseleave="hoverPt = null">
                    <defs>
                        <linearGradient id="parkoraGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stop-color="#2563eb" stop-opacity="0.28" />
                            <stop offset="100%" stop-color="#2563eb" stop-opacity="0.02" />
                        </linearGradient>
                    </defs>
                    <path v-if="chartData.area" :d="chartData.area" fill="url(#parkoraGrad)" />
                    <polyline v-if="chartData.dots.length > 1" fill="none" stroke="var(--blue)" stroke-width="2.5" :points="chartData.line" />
                    <g v-for="d in chartData.dots" :key="d.tgl" style="cursor:pointer;" @mouseenter="hoverPt = d">
                        <circle :cx="d.x" :cy="d.y" r="10" fill="transparent" />
                        <circle :cx="d.x" :cy="d.y" :r="hoverPt?.tgl === d.tgl ? 6 : 4.5" fill="var(--blue)" stroke="var(--surface)" stroke-width="2" />
                        <text :x="d.x" :y="chartData.H - 6" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="JetBrains Mono">{{ d.lbl }}</text>
                    </g>
                </svg>
                <p v-else class="redup" style="padding:36px 0;text-align:center;">Belum ada data grafik pada periode ini.</p>
            </div>

            <div class="kartu">
                <h2 style="margin:0 0 4px;font-size:15.5px;font-weight:700;">Komposisi per Jenis</h2>
                <p class="redup">Kontribusi pendapatan tiap kategori.</p>
                <div v-if="perJenis.length" class="breakdown-list">
                    <div v-for="j in perJenis" :key="j.jenis" class="area-row-item">
                        <div class="area-row-top">
                            <span>{{ kapital(j.jenis) }} <small class="redup">({{ j.count }})</small></span>
                            <span class="mono">{{ rupiah(j.total) }}</span>
                        </div>
                        <div class="prog-track">
                            <div class="prog-fill" :style="{ width: j.pct + '%' }"></div>
                        </div>
                    </div>
                </div>
                <p v-else class="redup" style="padding:36px 0;text-align:center;">Belum ada transaksi.</p>
            </div>
        </section>

        <section class="kartu tabel-bungkus">
            <div class="kepala-tabel">
                <h2>Rincian Transaksi <span class="badge blue mono" style="margin-left:6px;">{{ laporan.data.length }}</span></h2>
                <span class="redup">{{ tanggalPanjang(rentang.dari) }} – {{ tanggalPanjang(rentang.sampai) }}</span>
            </div>
            <div v-if="laporan.data.length" class="geser-tabel">
                <table>
                    <thead>
                        <tr><th>No</th><th>Plat</th><th>Jenis</th><th>Area</th><th>Masuk</th><th>Keluar</th><th>Status</th><th class="kanan">Durasi</th><th class="kanan">Biaya</th></tr>
                    </thead>
                    <tbody>
                        <tr v-for="t in laporan.data" :key="t.id_parkir">
                            <td class="mono">{{ nomorParkir(t.id_parkir) }}</td>
                            <td><Plat :nomor="t.plat_nomor" /></td>
                            <td>{{ kapital(t.jenis_kendaraan) }}</td>
                            <td>{{ t.nama_area }}</td>
                            <td class="mono">{{ waktu(t.waktu_masuk) }}</td>
                            <td class="mono">{{ waktu(t.waktu_keluar) }}</td>
                            <!-- [KISI 4 - Rekap Transaksi Owner: Badge status Selesai vs Aktif] -->
                            <td><span class="badge" :class="t.waktu_keluar ? 'ok' : 'warn'">{{ t.waktu_keluar ? 'Selesai' : 'Aktif' }}</span></td>
                            <td class="kanan mono">{{ t.durasi_jam }} jam</td>
                            <td class="kanan mono"><b>{{ rupiah(t.biaya_total) }}</b></td>
                        </tr>
                    </tbody>
                    <tfoot>
                        <tr><td colspan="8">Total Pendapatan</td><td class="kanan mono">{{ rupiah(laporan.total_pendapatan) }}</td></tr>
                    </tfoot>
                </table>
            </div>
            <!-- [KISI 4 - Rekap Transaksi Owner: Empty state saat tidak ada transaksi pada periode terpilih] -->
            <p v-else class="redup" style="padding: 28px; text-align: center;">Tidak ada transaksi selesai pada rentang tanggal ini.</p>
        </section>
    </div>
</template>
