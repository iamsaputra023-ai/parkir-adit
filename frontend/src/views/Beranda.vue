<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Plat from '../components/Plat.vue';
import { api } from '../lib/api';
import { auth } from '../lib/auth';
import { kapital, nomorParkir, rupiah, waktu } from '../lib/format';
import { papan, segarkanPapan } from '../lib/papan';
import type { Area, Tiket } from '../lib/tipe';

const route = useRoute();
const router = useRouter();
const area = ref<Area[]>([]);
const aktif = ref<Tiket[]>([]);
const selectedAreaId = ref<number | null>(null);
const selectedTiket = ref<Tiket | null>(null);
const detailDialog = ref<HTMLDialogElement>();
const nowMs = ref(Date.now());
const error = ref('');
const r = computed(() => papan.ringkasan);

let timer: ReturnType<typeof setInterval>;
let tick: ReturnType<typeof setInterval>;

async function muat() {
    try {
        const [a, t] = await Promise.all([
            api.get<Area[]>('/area'),
            api.get<Tiket[]>('/transaksi/aktif').catch(() => [] as Tiket[])
        ]);
        area.value = a;
        aktif.value = t;
        if (selectedAreaId.value === null && a.length) selectedAreaId.value = a[0].id_area;
        error.value = '';
        cekQueryTiket();
    } catch (e) {
        error.value = (e as Error).message;
    }
}

function cekQueryTiket() {
    const qId = Number(route.query.tiket || 0);
    if (!qId) return;
    const found = aktif.value.find(t => t.id_parkir === qId);
    if (found) {
        if (found.id_area) selectedAreaId.value = found.id_area;
        bukaDetail(found);
        router.replace({ path: '/beranda' });
    }
}
watch(() => route.query.tiket, cekQueryTiket);

function bukaDetail(t: Tiket) {
    selectedTiket.value = t;
    detailDialog.value?.showModal();
}

function durasiTeks(masukIso: string) {
    const mins = Math.max(1, Math.floor((nowMs.value - new Date(masukIso).getTime()) / 60000));
    const j = Math.floor(mins / 60);
    const m = mins % 60;
    return j > 0 ? `${j}j ${m}m` : `${m} mnt`;
}

function estimasiBiaya(t: Tiket) {
    const jam = Math.max(1, Math.ceil((nowMs.value - new Date(t.waktu_masuk).getTime()) / 3600000));
    return { jam, total: jam * t.tarif_per_jam };
}

const aktifArea = computed(() => area.value.find(a => a.id_area === selectedAreaId.value) ?? area.value[0] ?? null);
const totalKapasitas = computed(() => area.value.reduce((s, a) => s + a.kapasitas, 0));
const totalTerisi = computed(() => area.value.reduce((s, a) => s + a.terisi, 0));
const persenTotal = computed(() => totalKapasitas.value > 0 ? Math.min(100, Math.round((totalTerisi.value / totalKapasitas.value) * 100)) : 0);

const CIRC = 2 * Math.PI * 52;
const dashOffset = computed(() => CIRC * (1 - persenTotal.value / 100));

// Peta bay parkir interaktif: pasangkan tiket aktif nyata ke bay area terpilih, pisahkan 2 baris oleh driving lane
const floorData = computed(() => {
    const a = aktifArea.value;
    if (!a) return { per: 1, top: [] as { code: string; occ: boolean; tiket?: Tiket }[], bottom: [] as { code: string; occ: boolean; tiket?: Tiket }[] };
    const prefix = (a.nama_area.match(/[A-Za-z]/)?.[0] ?? 'A').toUpperCase();
    const areaTiket = aktif.value.filter(t => t.id_area ? t.id_area === a.id_area : t.nama_area === a.nama_area);
    const per = Math.max(1, Math.ceil(a.kapasitas / 24));
    const total = Math.max(areaTiket.length, Math.ceil(a.kapasitas / per));
    const isi = Math.max(areaTiket.length, Math.ceil(a.terisi / per));
    const all = Array.from({ length: total }, (_, i) => ({
        code: `${prefix}-${String(i + 1).padStart(2, '0')}`,
        occ: i < isi,
        tiket: areaTiket[i]
    }));
    const half = Math.ceil(all.length / 2);
    return { per, top: all.slice(0, half), bottom: all.slice(half) };
});

// Distribusi jenis kendaraan aktif
const distJenis = computed(() => {
    const total = Math.max(1, aktif.value.length);
    const map = new Map<string, number>();
    for (const t of aktif.value) map.set(t.jenis_kendaraan, (map.get(t.jenis_kendaraan) ?? 0) + 1);
    return ['motor', 'mobil', 'lainnya'].map(j => {
        const count = map.get(j) ?? 0;
        return { jenis: j, count, pct: Math.round((count / total) * 100) };
    });
});

onMounted(() => {
    muat();
    segarkanPapan();
    timer = setInterval(() => { muat(); segarkanPapan(); }, 15000);
    tick = setInterval(() => { nowMs.value = Date.now(); }, 30000);
});
onUnmounted(() => {
    clearInterval(timer);
    clearInterval(tick);
});
</script>

<template>
    <p v-if="error" class="pesan-gagal">{{ error }}</p>

    <section v-if="r" class="kpi-grid">
        <div class="kpi-card">
            <div>
                <small>Kendaraan di Dalam</small>
                <strong class="mono">{{ r.kendaraan_di_dalam }}</strong>
                <span class="kpi-sub">Okupansi {{ persenTotal }}%</span>
            </div>
            <span class="kpi-ico blue">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 17h14v-5l-2-5H7l-2 5v5Z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>
            </span>
        </div>

        <div class="kpi-card">
            <div>
                <small>Slot Tersedia</small>
                <strong class="mono">{{ r.slot_kosong }}</strong>
                <span class="kpi-sub">Dari {{ totalKapasitas }} kapasitas</span>
            </div>
            <span class="kpi-ico green">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
            </span>
        </div>

        <div class="kpi-card">
            <div>
                <small>Transaksi Selesai Hari Ini</small>
                <strong class="mono">{{ r.transaksi_hari_ini }}</strong>
                <span class="kpi-sub">Kendaraan keluar</span>
            </div>
            <span class="kpi-ico amber">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </span>
        </div>

        <div class="kpi-card accent">
            <div>
                <small>Pendapatan Hari Ini</small>
                <strong class="mono">{{ rupiah(r.pendapatan_hari_ini) }}</strong>
                <span class="kpi-sub">Update real-time</span>
            </div>
            <span class="kpi-ico white">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            </span>
        </div>
    </section>

    <div class="bento-2">
        <!-- LEFT: INTERACTIVE SPATIAL FLOOR MAP -->
        <section class="kartu">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <div>
                    <h2 style="margin:0;font-size:16px;font-weight:700;">Denah Slot Parkir Interaktif</h2>
                    <p class="redup">Klik bay terisi untuk melihat detail kendaraan &amp; estimasi biaya berjalan.</p>
                </div>
                <div class="area-tabs">
                    <button
                        v-for="a in area"
                        :key="a.id_area"
                        type="button"
                        class="area-tab"
                        :class="{ active: aktifArea?.id_area === a.id_area }"
                        @click="selectedAreaId = a.id_area"
                    >
                        {{ a.nama_area }}
                    </button>
                </div>
            </div>

            <div v-if="aktifArea" class="floor-map">
                <div class="floor-legend">
                    <div class="legend-group">
                        <span class="leg-item"><i class="leg-box free"></i>Tersedia ({{ Math.max(0, aktifArea.kapasitas - aktifArea.terisi) }})</span>
                        <span class="leg-item"><i class="leg-box occ"></i>Terisi ({{ aktifArea.terisi }})</span>
                    </div>
                    <span class="mono">{{ floorData.per > 1 ? `1 bay ≈ ${floorData.per} slot` : `${aktifArea.terisi}/${aktifArea.kapasitas} slot` }}</span>
                </div>

                <!-- Baris Atas -->
                <div class="bay-grid">
                    <div
                        v-for="b in floorData.top"
                        :key="b.code"
                        class="bay"
                        :class="{ occ: b.occ && aktifArea.terisi < aktifArea.kapasitas, 'full-occ': b.occ && aktifArea.terisi >= aktifArea.kapasitas }"
                        @click="b.tiket && bukaDetail(b.tiket)"
                    >
                        <span class="bay-code">{{ b.code }}</span>
                        <template v-if="b.occ">
                            <svg v-if="b.tiket?.jenis_kendaraan === 'motor'" width="20" height="32" viewBox="0 0 22 36" fill="none">
                                <rect x="7" y="2" width="8" height="32" rx="4" fill="currentColor" opacity="0.92"/>
                                <rect x="3" y="8" width="16" height="3" rx="1.5" fill="currentColor"/>
                                <circle cx="11" cy="18" r="2.5" fill="#fff" opacity="0.85"/>
                            </svg>
                            <svg v-else width="24" height="32" viewBox="0 0 28 40" fill="none">
                                <rect x="4" y="2" width="20" height="36" rx="6" fill="currentColor" opacity="0.9"/>
                                <rect x="7" y="9" width="14" height="8" rx="2.5" fill="#fff" opacity="0.85"/>
                                <rect x="7" y="24" width="14" height="6" rx="2" fill="#fff" opacity="0.55"/>
                            </svg>
                            <span v-if="b.tiket" class="bay-plate">{{ b.tiket.plat_nomor }}</span>
                        </template>
                        <span v-else class="bay-free-lbl">Kosong</span>
                    </div>
                </div>

                <!-- Driving Lane -->
                <div class="driving-lane">
                    <span>GATE IN →</span>
                    <span>JALUR LINTASAN {{ aktifArea.nama_area.toUpperCase() }}</span>
                    <span>← GATE OUT</span>
                </div>

                <!-- Baris Bawah -->
                <div v-if="floorData.bottom.length" class="bay-grid">
                    <div
                        v-for="b in floorData.bottom"
                        :key="b.code"
                        class="bay"
                        :class="{ occ: b.occ && aktifArea.terisi < aktifArea.kapasitas, 'full-occ': b.occ && aktifArea.terisi >= aktifArea.kapasitas }"
                        @click="b.tiket && bukaDetail(b.tiket)"
                    >
                        <span class="bay-code">{{ b.code }}</span>
                        <template v-if="b.occ">
                            <svg v-if="b.tiket?.jenis_kendaraan === 'motor'" width="20" height="32" viewBox="0 0 22 36" fill="none">
                                <rect x="7" y="2" width="8" height="32" rx="4" fill="currentColor" opacity="0.92"/>
                                <rect x="3" y="8" width="16" height="3" rx="1.5" fill="currentColor"/>
                                <circle cx="11" cy="18" r="2.5" fill="#fff" opacity="0.85"/>
                            </svg>
                            <svg v-else width="24" height="32" viewBox="0 0 28 40" fill="none">
                                <rect x="4" y="2" width="20" height="36" rx="6" fill="currentColor" opacity="0.9"/>
                                <rect x="7" y="9" width="14" height="8" rx="2.5" fill="#fff" opacity="0.85"/>
                                <rect x="7" y="24" width="14" height="6" rx="2" fill="#fff" opacity="0.55"/>
                            </svg>
                            <span v-if="b.tiket" class="bay-plate">{{ b.tiket.plat_nomor }}</span>
                        </template>
                        <span v-else class="bay-free-lbl">Kosong</span>
                    </div>
                </div>
            </div>
            <p v-else class="redup" style="margin-top:16px;">Belum ada area parkir terdaftar.</p>
        </section>

        <!-- RIGHT: OCCUPANCY DONUT + AREA BREAKDOWN -->
        <section class="kartu">
            <h2 style="margin:0 0 4px;font-size:16px;font-weight:700;">Okupansi Fasilitas</h2>
            <p class="redup">Distribusi keterisian seluruh area parkir.</p>

            <div class="donut-wrap">
                <svg width="144" height="144" viewBox="0 0 144 144">
                    <circle cx="72" cy="72" r="52" fill="none" stroke="var(--border)" stroke-width="14" />
                    <circle
                        cx="72" cy="72" r="52"
                        fill="none"
                        :stroke="persenTotal >= 90 ? '#ef4444' : (persenTotal >= 75 ? '#f59e0b' : 'var(--blue)')"
                        stroke-width="14"
                        stroke-linecap="round"
                        :stroke-dasharray="CIRC"
                        :stroke-dashoffset="dashOffset"
                        transform="rotate(-90 72 72)"
                    />
                    <text x="72" y="69" text-anchor="middle" font-size="24" font-weight="700" fill="var(--ink)" font-family="JetBrains Mono">{{ persenTotal }}%</text>
                    <text x="72" y="88" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="Plus Jakarta Sans">Terisi</text>
                </svg>
            </div>

            <div class="area-list">
                <div v-for="a in area" :key="a.id_area" class="area-row-item">
                    <div class="area-row-top">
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
    </div>

    <!-- LOWER BENTO: LIVE FEED + DISTRIBUSI JENIS -->
    <div class="bento-lower">
        <section class="kartu">
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <h2 style="margin:0;font-size:15.5px;font-weight:700;">Live Feed Kendaraan Aktif</h2>
                    <p class="redup">Kendaraan terbaru yang masih berada di area parkir.</p>
                </div>
                <span class="badge blue mono">{{ aktif.length }} aktif</span>
            </div>

            <div v-if="aktif.length" class="feed-list">
                <div v-for="t in aktif.slice(0, 6)" :key="t.id_parkir" class="feed-item" @click="bukaDetail(t)">
                    <div class="feed-left">
                        <Plat :nomor="t.plat_nomor" />
                        <div>
                            <div style="font-weight:600;font-size:13px;">{{ t.nama_area }} · {{ kapital(t.jenis_kendaraan) }}</div>
                            <small class="redup mono">{{ nomorParkir(t.id_parkir) }} · Masuk {{ waktu(t.waktu_masuk) }}</small>
                        </div>
                    </div>
                    <div class="feed-right">
                        <div class="mono" style="font-weight:700;color:var(--blue);">{{ durasiTeks(t.waktu_masuk) }}</div>
                        <div class="mono">Est. {{ rupiah(estimasiBiaya(t).total) }}</div>
                    </div>
                </div>
            </div>
            <p v-else class="redup" style="padding:24px 0;text-align:center;">Belum ada kendaraan aktif saat ini.</p>
        </section>

        <section class="kartu">
            <h2 style="margin:0 0 4px;font-size:15.5px;font-weight:700;">Distribusi Kendaraan Aktif</h2>
            <p class="redup">Proporsi kategori kendaraan yang sedang parkir.</p>
            <div class="breakdown-list" style="margin-top:16px;">
                <div v-for="d in distJenis" :key="d.jenis" class="area-row-item">
                    <div class="area-row-top">
                        <span>{{ kapital(d.jenis) }}</span>
                        <span class="mono">{{ d.count }} unit ({{ d.pct }}%)</span>
                    </div>
                    <div class="prog-track">
                        <div class="prog-fill" :style="{ width: d.pct + '%' }"></div>
                    </div>
                </div>
            </div>
        </section>
    </div>

    <!-- DETAIL BAY MODAL -->
    <dialog ref="detailDialog" class="dialog" @close="selectedTiket = null">
        <template v-if="selectedTiket">
            <h2>Detail Kendaraan Parkir</h2>
            <div style="text-align:center;"><Plat :nomor="selectedTiket.plat_nomor" /></div>
            <dl class="rincian">
                <dt>No. Tiket</dt><dd class="mono">{{ nomorParkir(selectedTiket.id_parkir) }}</dd>
                <dt>Jenis</dt><dd>{{ kapital(selectedTiket.jenis_kendaraan) }}</dd>
                <dt>Area</dt><dd>{{ selectedTiket.nama_area }}</dd>
                <dt>Waktu Masuk</dt><dd class="mono">{{ waktu(selectedTiket.waktu_masuk) }}</dd>
                <dt>Durasi Berjalan</dt><dd class="mono">{{ durasiTeks(selectedTiket.waktu_masuk) }}</dd>
                <dt>Tarif / jam</dt><dd class="mono">{{ rupiah(selectedTiket.tarif_per_jam) }}</dd>
                <dt>Petugas Masuk</dt><dd>{{ selectedTiket.petugas }}</dd>
            </dl>
            <p class="total-tagihan">Est. {{ rupiah(estimasiBiaya(selectedTiket).total) }}</p>
            <div class="aksi">
                <button class="tombol" type="button" @click="detailDialog?.close()">Tutup</button>
                <button
                    v-if="auth.user?.role === 'petugas'"
                    class="tombol utama"
                    type="button"
                    @click="detailDialog?.close(); router.push({ path: '/pos', query: { cari: selectedTiket.plat_nomor } })"
                >
                    Proses Keluar di Pos
                </button>
            </div>
        </template>
    </dialog>
</template>
