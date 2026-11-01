<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import DialogStruk from '../components/DialogStruk.vue';
import Karcis from '../components/Karcis.vue';
import Plat from '../components/Plat.vue';
import Stempel from '../components/Stempel.vue';
import { api } from '../lib/api';
import { kapital, rupiah, waktu } from '../lib/format';
import { gerak, tunggu } from '../lib/gerak';
import { papan, segarkanPapan } from '../lib/papan';
import { toast } from '../lib/toast';
import type { Area, Tagihan, Tarif, Tiket } from '../lib/tipe';

// Pos gerbang petugas: mesin karcis untuk kendaraan masuk, karcis di meja untuk kendaraan keluar.
const tarif = ref<Tarif[]>([]);
const area = ref<Area[]>([]);
const aktif = ref<Tiket[]>([]);
const cari = ref('');
const form = reactive({ plat_nomor: '', id_tarif: '' as number | '', id_area: '' as number | '', warna: '', pemilik: '' });
const mengirim = ref(false);
const sibuk = ref(false);
const tagihan = ref<Tagihan | null>(null);
const struk = ref<Tiket | Tagihan | null>(null);
const dialogTagihan = ref<HTMLDialogElement>();
const mulut = ref<HTMLElement>();
const laci = ref<HTMLElement>();
const stempel = ref<InstanceType<typeof Stempel>>();
let timer: ReturnType<typeof setInterval>;

const lembarLaci = computed(() => papan.ringkasan?.transaksi_hari_ini ?? 0);
const elKarcis = (id: number) => document.querySelector<HTMLElement>(`.karcis[data-id="${id}"]`);

async function muatDaftar() {
    try {
        aktif.value = await api.get<Tiket[]>(`/transaksi/aktif?q=${encodeURIComponent(cari.value.trim())}`);
    } catch (e) {
        toast((e as Error).message, true);
    }
}

async function muatPilihan() {
    try {
        [tarif.value, area.value] = await Promise.all([api.get<Tarif[]>('/tarif'), api.get<Area[]>('/area')]);
    } catch (e) {
        toast((e as Error).message, true);
    }
}

// Karcis keluar dari bawah mesin, berhenti sebentar, lalu dilempar ke meja.
async function terbang(id: number) {
    const el = elKarcis(id);
    if (!el || !mulut.value) return;
    const t = el.getBoundingClientRect(), m = mulut.value.getBoundingClientRect();
    const dx = m.left + m.width / 2 - t.left - t.width / 2, dy = m.top - t.top - t.height;
    await gerak(el, [
        { transform: `translate(${dx}px, ${dy}px)`, offset: 0 },
        { transform: `translate(${dx}px, ${dy + t.height * .72}px)`, offset: .46 },
        { transform: `translate(${dx}px, ${dy + t.height * .72}px)`, offset: .6 },
        { transform: 'translate(0, -16px) scale(1.07)', offset: .92 },
        { transform: 'none', offset: 1 }
    ], { duration: 1050, easing: 'ease-in-out' }).finished;
}

async function masuk() {
    mengirim.value = true;
    try {
        const tiket = await api.post<Tiket>('/transaksi/masuk', { ...form, plat_nomor: form.plat_nomor.trim().toUpperCase() });
        Object.assign(form, { plat_nomor: '', id_tarif: '', id_area: '', warna: '', pemilik: '' });
        cari.value = '';
        aktif.value = [...aktif.value.filter(t => t.id_parkir !== tiket.id_parkir), tiket];
        papan.pesan = `MASUK ${tiket.plat_nomor}`;
        segarkanPapan();
        muatPilihan();
        await nextTick();
        await terbang(tiket.id_parkir);
        struk.value = tiket;
    } catch (e) {
        toast((e as Error).message, true);
    } finally {
        mengirim.value = false;
    }
}

async function lihatTagihan(id: number) {
    if (sibuk.value) return;
    try {
        tagihan.value = await api.get<Tagihan>(`/transaksi/${id}/tagihan`);
        dialogTagihan.value?.showModal();
    } catch (e) {
        toast((e as Error).message, true);
        muatDaftar();
    }
}

// Bayar dulu ke backend. Stempel dan laci hanya berjalan kalau pembayaran berhasil.
async function bayar() {
    if (!tagihan.value) return;
    sibuk.value = true;
    try {
        const hasil = await api.post<Tagihan>(`/transaksi/${tagihan.value.id_parkir}/keluar`);
        dialogTagihan.value?.close();
        const el = elKarcis(hasil.id_parkir);
        if (el) await stempel.value?.tekan(el, () => el.classList.add('lunas'));
        papan.pesan = `KELUAR ${hasil.plat_nomor}`;
        segarkanPapan();
        muatPilihan();
        await tunggu(320);
        if (el && laci.value) {
            const r = el.getBoundingClientRect(), l = laci.value.getBoundingClientRect();
            await gerak(el, [{ transform: 'none' }, { transform: `translate(${l.left + l.width / 2 - r.left - r.width / 2}px, ${l.top + 40 - r.top}px) rotate(9deg) scale(.82)` }], { duration: 520, easing: 'cubic-bezier(.5, 0, .8, .6)' }).finished;
        }
        aktif.value = aktif.value.filter(t => t.id_parkir !== hasil.id_parkir);
        struk.value = hasil;
    } catch (e) {
        toast((e as Error).message, true);
    } finally {
        sibuk.value = false;
    }
}

// Karcis bisa digeser di atas meja. Kalau tidak bergeser, itu dihitung klik dan tagihan dibuka.
const posisi = new Map<number, { x: number; y: number }>();
let tumpuk = 10, digeser = false;

function pegang(e: PointerEvent) {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.karcis');
    if (!el || sibuk.value) return;
    const id = Number(el.dataset.id), awal = posisi.get(id) ?? { x: 0, y: 0 };
    const mulaiX = e.clientX, mulaiY = e.clientY;
    digeser = false;
    el.style.zIndex = String(++tumpuk);

    const gerakan = (ev: PointerEvent) => {
        const x = ev.clientX - mulaiX, y = ev.clientY - mulaiY;
        if (!digeser && Math.hypot(x, y) < 6) return;
        digeser = true;
        el.classList.add('dipegang');
        posisi.set(id, { x: awal.x + x, y: awal.y + y });
        el.style.translate = `${awal.x + x}px ${awal.y + y}px`;
    };
    const lepas = () => {
        el.classList.remove('dipegang');
        removeEventListener('pointermove', gerakan);
        removeEventListener('pointerup', lepas);
        removeEventListener('pointercancel', lepas);
    };
    addEventListener('pointermove', gerakan);
    addEventListener('pointerup', lepas);
    addEventListener('pointercancel', lepas);
}

function klikMeja(e: MouseEvent) {
    if (digeser) {
        digeser = false;
        return;
    }
    const el = (e.target as HTMLElement).closest<HTMLElement>('.karcis');
    if (el) lihatTagihan(Number(el.dataset.id));
}

watch(cari, muatDaftar);
onMounted(() => {
    muatDaftar();
    muatPilihan();
    timer = setInterval(() => { if (!sibuk.value && !mengirim.value) muatDaftar(); }, 15000);
});
onUnmounted(() => clearInterval(timer));
</script>

<template>
    <div class="pos">
        <section class="mesin" aria-label="Mesin karcis">
            <h2><span class="dymo">MESIN KARCIS</span></h2>
            <form @submit.prevent="masuk">
                <input v-model="form.plat_nomor" class="input-plat" placeholder="B 1234 ABC" aria-label="Plat nomor" maxlength="15" required autofocus autocomplete="off">
                <fieldset class="jenis">
                    <legend class="sr">Jenis kendaraan</legend>
                    <label v-for="t in tarif" :key="t.id_tarif">
                        <input v-model="form.id_tarif" type="radio" name="jenis" :value="t.id_tarif" required>
                        <span>{{ kapital(t.jenis_kendaraan) }}</span>
                    </label>
                </fieldset>
                <select v-model="form.id_area" aria-label="Area" required>
                    <option value="">Pilih area</option>
                    <option v-for="a in area" :key="a.id_area" :value="a.id_area" :disabled="a.terisi >= a.kapasitas">
                        {{ a.nama_area }}, {{ a.terisi >= a.kapasitas ? 'penuh' : `sisa ${a.kapasitas - a.terisi}` }}
                    </option>
                </select>
                <div class="dua">
                    <input v-model="form.warna" placeholder="Warna" aria-label="Warna" maxlength="20" autocomplete="off">
                    <input v-model="form.pemilik" placeholder="Pemilik" aria-label="Pemilik" maxlength="100" autocomplete="off">
                </div>
                <button class="cetak" type="submit" :disabled="mengirim">Cetak karcis</button>
            </form>
            <div ref="mulut" class="mulut"></div>
            <p class="tempelan">Karcis hilang? Cek STNK dulu, baru bayar.</p>
        </section>

        <section class="meja-karcis">
            <input v-model="cari" class="cari" type="search" placeholder="Cari plat..." aria-label="Cari karcis lewat plat atau nomor parkir">
            <TransitionGroup name="geser" tag="div" class="tumpukan" aria-label="Karcis kendaraan di dalam" @pointerdown="pegang" @click="klikMeja">
                <Karcis v-for="t in aktif" :key="t.id_parkir" :data="t" />
            </TransitionGroup>
            <p v-if="!aktif.length" class="redup-meja">{{ cari ? 'Tidak ada karcis yang cocok.' : 'Belum ada kendaraan. Santai dulu.' }}</p>
        </section>
    </div>

    <div ref="laci" class="laci"><small>Amplop lunas</small><b>{{ lembarLaci }} lembar</b></div>
    <Stempel ref="stempel" />

    <dialog ref="dialogTagihan" class="dialog">
        <template v-if="tagihan">
            <h2>Tagihan</h2>
            <Plat :nomor="tagihan.plat_nomor" />
            <dl class="rincian">
                <dt>Jenis</dt><dd>{{ kapital(tagihan.jenis_kendaraan) }}</dd>
                <dt>Area</dt><dd>{{ tagihan.nama_area }}</dd>
                <dt>Masuk</dt><dd>{{ waktu(tagihan.waktu_masuk) }}</dd>
                <dt>Durasi</dt><dd>{{ tagihan.durasi_jam }} jam</dd>
                <dt>Tarif</dt><dd>{{ rupiah(tagihan.tarif_per_jam) }}/jam</dd>
            </dl>
            <p class="total">{{ rupiah(tagihan.biaya_total) }}</p>
            <div class="aksi">
                <button class="tombol" type="button" @click="dialogTagihan?.close()">Batal</button>
                <button class="tombol utama" type="button" :disabled="sibuk" @click="bayar">Terima bayar</button>
            </div>
        </template>
    </dialog>

    <DialogStruk v-if="struk" :data="struk" @tutup="struk = null" />
</template>
