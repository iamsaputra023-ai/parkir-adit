<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import DialogStruk from '../components/DialogStruk.vue';
import Plat from '../components/Plat.vue';
import { api } from '../lib/api';
import { kapital, nomorParkir, rupiah, waktu } from '../lib/format';
import { segarkanPapan } from '../lib/papan';
import { buatQrSvgPath } from '../lib/qr';
import { toast } from '../lib/toast';
import type { Area, Tagihan, Tarif, Tiket } from '../lib/tipe';

interface KendaraanInfo {
    plat_nomor: string;
    jenis_kendaraan: string;
    warna?: string;
    pemilik?: string;
}

const route = useRoute();
const tarif = ref<Tarif[]>([]);
const area = ref<Area[]>([]);
const kendaraan = ref<KendaraanInfo[]>([]);
const aktif = ref<Tiket[]>([]);
const cari = ref(String(route.query.cari || ''));
const nowMs = ref(Date.now());
const form = reactive({ plat_nomor: '', id_tarif: '' as number | '', id_area: '' as number | '', warna: '', pemilik: '' });
const mengirim = ref(false);
const sibuk = ref(false);
const tagihan = ref<Tagihan | null>(null);
const metode = ref<'tunai' | 'qris'>('tunai');
const struk = ref<Tiket | Tagihan | null>(null);
const dialogTagihan = ref<HTMLDialogElement>();
const qrBayar = computed(() => {
    if (!tagihan.value || metode.value !== 'qris') return null;
    const t = tagihan.value;
    return buatQrSvgPath(`QRIS|PARKORA|${nomorParkir(t.id_parkir)}|${t.plat_nomor}|RP${t.biaya_total}`);
});
let timer: ReturnType<typeof setInterval>;
let tick: ReturnType<typeof setInterval>;

// [KISI 3 - Transaksi Petugas: Hitung estimasi durasi & biaya berjalan pada daftar kendaraan aktif]
function durasiLive(masukIso: string) {
    const mins = Math.max(1, Math.floor((nowMs.value - new Date(masukIso).getTime()) / 60000));
    const j = Math.floor(mins / 60);
    const m = mins % 60;
    return j > 0 ? `${j}j ${m}m` : `${m}m`;
}

function estimasiLive(t: Tiket) {
    const jam = Math.max(1, Math.ceil((nowMs.value - new Date(t.waktu_masuk).getTime()) / 3600000));
    return jam * t.tarif_per_jam;
}

// [KISI 3 - Transaksi Petugas: Muat daftar kendaraan aktif parkir dengan pencarian plat/no. tiket]
async function muatDaftar() {
    try {
        aktif.value = await api.get<Tiket[]>(`/transaksi/aktif?q=${encodeURIComponent(cari.value.trim())}`);
    } catch (e) {
        toast((e as Error).message, true);
    }
}

const kendaraanCocok = computed(() => {
    const p = form.plat_nomor.trim().toUpperCase().replace(/\s+/g, ' ');
    if (!p) return null;
    return kendaraan.value.find(k => k.plat_nomor.trim().toUpperCase().replace(/\s+/g, ' ') === p) ?? null;
});

watch(kendaraanCocok, (k) => {
    if (!k) return;
    const t = tarif.value.find(x => x.jenis_kendaraan.toLowerCase() === k.jenis_kendaraan.toLowerCase());
    if (t) form.id_tarif = t.id_tarif;
    if (k.warna && k.warna !== '-' && !form.warna) form.warna = k.warna;
    if (k.pemilik && k.pemilik !== '-' && !form.pemilik) form.pemilik = k.pemilik;
});

async function muatPilihan() {
    try {
        const [t, a, k] = await Promise.all([
            api.get<Tarif[]>('/tarif'),
            api.get<Area[]>('/area'),
            api.get<KendaraanInfo[]>('/kendaraan').catch(() => [] as KendaraanInfo[])
        ]);
        tarif.value = t;
        area.value = a;
        kendaraan.value = k;
        if (!form.id_tarif && tarif.value.length) form.id_tarif = tarif.value[0].id_tarif;
    } catch (e) {
        toast((e as Error).message, true);
    }
}

// [KISI 3 - Transaksi Petugas: Form masuk dengan normalisasi plat (trim + uppercase) & buka pratinjau karcis]
async function masuk() {
    mengirim.value = true;
    try {
        const tiket = await api.post<Tiket>('/transaksi/masuk', {
            ...form,
            plat_nomor: form.plat_nomor.trim().toUpperCase()
        });
        form.plat_nomor = '';
        form.warna = '';
        form.pemilik = '';
        cari.value = '';
        aktif.value = [tiket, ...aktif.value.filter(t => t.id_parkir !== tiket.id_parkir)];
        segarkanPapan();
        muatPilihan();
        toast(`Kendaraan ${tiket.plat_nomor} tercatat masuk.`);
        struk.value = tiket;
    } catch (e) {
        toast((e as Error).message, true);
    } finally {
        mengirim.value = false;
    }
}

// [KISI 3 - Transaksi Petugas: Ambil pratinjau durasi & biaya keluar dari server sebelum pembayaran]
async function lihatTagihan(id: number) {
    if (sibuk.value) return;
    try {
        tagihan.value = await api.get<Tagihan>(`/transaksi/${id}/tagihan`);
        metode.value = 'tunai';
        dialogTagihan.value?.showModal();
    } catch (e) {
        toast((e as Error).message, true);
        muatDaftar();
    }
}

// [KISI 3 - Transaksi Petugas: Konfirmasi pembayaran keluar, sinkronkan daftar aktif, & buka cetak struk]
async function bayar() {
    if (!tagihan.value) return;
    sibuk.value = true;
    try {
        const hasil = await api.post<Tagihan>(`/transaksi/${tagihan.value.id_parkir}/keluar`);
        dialogTagihan.value?.close();
        aktif.value = aktif.value.filter(t => t.id_parkir !== hasil.id_parkir);
        segarkanPapan();
        muatPilihan();
        toast(`Pembayaran ${hasil.plat_nomor} lunas.`);
        struk.value = hasil;
    } catch (e) {
        toast((e as Error).message, true);
    } finally {
        sibuk.value = false;
    }
}

watch(() => route.query.cari, (v) => { if (typeof v === 'string') cari.value = v; });
watch(cari, muatDaftar);
onMounted(() => {
    muatDaftar();
    muatPilihan();
    timer = setInterval(() => { if (!sibuk.value && !mengirim.value) muatDaftar(); }, 15000);
    tick = setInterval(() => { nowMs.value = Date.now(); }, 30000);
});
onUnmounted(() => {
    clearInterval(timer);
    clearInterval(tick);
});
</script>

<template>
    <div class="pos-grid">
        <!-- [KISI 3 - Transaksi Petugas: Form input kendaraan masuk & kapasitas area live] -->
        <section class="kartu pos-form-card" aria-label="Catat kendaraan masuk">
            <div>
                <h2>Kendaraan Masuk</h2>
                <p class="redup">Input plat nomor, pilih jenis &amp; area untuk cetak karcis.</p>
            </div>

            <form style="display:flex;flex-direction:column;gap:12px;" @submit.prevent="masuk">
                <label>Plat Nomor
                    <input
                        v-model="form.plat_nomor"
                        class="input-plat"
                        placeholder="B 1234 ABC"
                        maxlength="15"
                        required
                        autofocus
                        autocomplete="off"
                    >
                </label>

                <div>
                    <div style="font-size:13px;font-weight:600;color:var(--ink-2);margin-bottom:6px;">
                        Jenis Kendaraan <span v-if="kendaraanCocok" class="redup">(terkunci: {{ kapital(kendaraanCocok.jenis_kendaraan) }})</span>
                    </div>
                    <fieldset class="jenis-grid">
                        <legend class="sr">Jenis kendaraan</legend>
                        <label v-for="t in tarif" :key="t.id_tarif" class="jenis-opt">
                            <input
                                v-model="form.id_tarif"
                                type="radio"
                                name="jenis"
                                :value="t.id_tarif"
                                :disabled="Boolean(kendaraanCocok && form.id_tarif !== t.id_tarif)"
                                required
                            >
                            <span>
                                {{ kapital(t.jenis_kendaraan) }}
                                <small>{{ rupiah(t.tarif_per_jam) }}/j</small>
                            </span>
                        </label>
                    </fieldset>
                </div>

                <label>Area Parkir
                    <select v-model="form.id_area" required>
                        <option value="">Pilih area parkir</option>
                        <option v-for="a in area" :key="a.id_area" :value="a.id_area" :disabled="a.terisi >= a.kapasitas">
                            {{ a.nama_area }} — {{ a.terisi >= a.kapasitas ? 'Penuh' : `Sisa ${a.kapasitas - a.terisi} slot` }}
                        </option>
                    </select>
                </label>

                <div class="dua-kolom">
                    <label>Warna <input v-model="form.warna" placeholder="Opsional" maxlength="20" autocomplete="off"></label>
                    <label>Pemilik <input v-model="form.pemilik" placeholder="Opsional" maxlength="100" autocomplete="off"></label>
                </div>

                <button class="tombol utama penuh" type="submit" :disabled="mengirim">
                    {{ mengirim ? 'Mencatat…' : 'Catat Masuk & Cetak Karcis' }}
                </button>
            </form>

            <!-- Mini Visual Kapasitas Area -->
            <div v-if="area.length" class="mini-areas">
                <div style="font-size:12px;font-weight:700;color:var(--muted);">Kapasitas Area Live</div>
                <div v-for="a in area" :key="a.id_area" class="area-row-item">
                    <div class="area-row-top" style="font-size:12px;">
                        <span>{{ a.nama_area }}</span>
                        <span class="mono">{{ a.terisi }}/{{ a.kapasitas }}</span>
                    </div>
                    <div class="prog-track">
                        <div
                            class="prog-fill"
                            :class="{ err: a.terisi >= a.kapasitas, warn: a.terisi < a.kapasitas && a.terisi / Math.max(1, a.kapasitas) >= 0.8 }"
                            :style="{ width: Math.min(100, Math.round((a.terisi / Math.max(1, a.kapasitas)) * 100)) + '%' }"
                        ></div>
                    </div>
                </div>
            </div>
        </section>

        <!-- [KISI 3 - Transaksi Petugas: Tabel daftar kendaraan aktif parkir + tombol karcis & keluar/bayar] -->
        <section class="kartu tabel-bungkus">
            <div class="pos-list-head">
                <h2>
                    Sedang Parkir
                    <span class="badge warn mono">{{ aktif.length }}</span>
                </h2>
                <input
                    v-model="cari"
                    class="pos-search"
                    type="search"
                    placeholder="Cari plat atau no. tiket…"
                    aria-label="Cari kendaraan aktif"
                >
            </div>

            <div v-if="aktif.length" class="geser-tabel">
                <table>
                    <thead>
                        <tr>
                            <th>Tiket</th>
                            <th>Plat Nomor</th>
                            <th>Jenis · Area</th>
                            <th>Durasi Live</th>
                            <th class="kanan">Est. Biaya</th>
                            <th class="kanan">Aksi</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="t in aktif" :key="t.id_parkir">
                            <td class="mono">{{ nomorParkir(t.id_parkir) }}</td>
                            <td><Plat :nomor="t.plat_nomor" /></td>
                            <td>
                                <div>{{ kapital(t.jenis_kendaraan) }} · <b>{{ t.nama_area }}</b></div>
                                <small class="redup mono">{{ waktu(t.waktu_masuk) }}</small>
                            </td>
                            <td><span class="badge blue mono">{{ durasiLive(t.waktu_masuk) }}</span></td>
                            <td class="kanan mono"><b>{{ rupiah(estimasiLive(t)) }}</b></td>
                            <td class="kanan aksi-baris">
                                <button class="tautan" type="button" @click="struk = t">Karcis</button>
                                <button class="tombol utama" style="padding:5px 11px;font-size:12.5px;" type="button" @click="lihatTagihan(t.id_parkir)">Keluar / Bayar</button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p v-else class="redup" style="padding: 28px; text-align: center;">
                {{ cari ? 'Tidak ada kendaraan yang cocok dengan pencarian.' : 'Belum ada kendaraan di dalam area parkir.' }}
            </p>
        </section>
    </div>

    <dialog ref="dialogTagihan" class="dialog">
        <template v-if="tagihan">
            <h2>Konfirmasi Pembayaran</h2>
            <div style="text-align:center;"><Plat :nomor="tagihan.plat_nomor" /></div>
            <dl class="rincian">
                <dt>No. Tiket</dt><dd class="mono">{{ nomorParkir(tagihan.id_parkir) }}</dd>
                <dt>Jenis</dt><dd>{{ kapital(tagihan.jenis_kendaraan) }}</dd>
                <dt>Area</dt><dd>{{ tagihan.nama_area }}</dd>
                <dt>Waktu Masuk</dt><dd class="mono">{{ waktu(tagihan.waktu_masuk) }}</dd>
                <dt>Durasi</dt><dd class="mono">{{ tagihan.durasi_jam }} jam</dd>
                <dt>Tarif / jam</dt><dd class="mono">{{ rupiah(tagihan.tarif_per_jam) }}</dd>
            </dl>
            <p class="total-tagihan">{{ rupiah(tagihan.biaya_total) }}</p>
            <div class="metode-bayar" role="group" aria-label="Metode pembayaran">
                <button type="button" :class="{ aktif: metode === 'tunai' }" @click="metode = 'tunai'">Tunai</button>
                <button type="button" :class="{ aktif: metode === 'qris' }" @click="metode = 'qris'">QRIS</button>
            </div>
            <div v-if="metode === 'qris' && qrBayar" class="qr-box">
                <div class="qr-frame">
                    <svg :viewBox="`0 0 ${qrBayar.ukuran} ${qrBayar.ukuran}`" width="132" height="132" shape-rendering="crispEdges" role="img" :aria-label="`QRIS ${rupiah(tagihan.biaya_total)}`">
                        <rect :width="qrBayar.ukuran" :height="qrBayar.ukuran" fill="#fff" />
                        <path :d="qrBayar.path" fill="#0f172a" />
                    </svg>
                </div>
                <div class="qr-info">
                    <b>QRIS Parkora</b>
                    <span>Scan untuk bayar <b>{{ rupiah(tagihan.biaya_total) }}</b></span>
                    <small class="mono">{{ nomorParkir(tagihan.id_parkir) }} · {{ tagihan.plat_nomor }}</small>
                </div>
            </div>
            <div class="aksi">
                <button class="tombol" type="button" @click="dialogTagihan?.close()">Batal</button>
                <button class="tombol utama" type="button" :disabled="sibuk" @click="bayar">
                    {{ sibuk ? 'Memproses…' : (metode === 'qris' ? 'Konfirmasi QRIS & Cetak Struk' : 'Terima Bayar & Cetak Struk') }}
                </button>
            </div>
        </template>
    </dialog>

    <!-- [KISI 3 - Transaksi Petugas: Modal pratinjau & cetak struk/karcis] -->
    <DialogStruk v-if="struk" :data="struk" @tutup="struk = null" />
</template>
