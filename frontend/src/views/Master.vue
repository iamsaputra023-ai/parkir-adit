<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Plat from '../components/Plat.vue';
import { api } from '../lib/api';
import { auth } from '../lib/auth';
import { kapital, rupiah } from '../lib/format';
import { toast } from '../lib/toast';

// CRUD user, tarif, area, dan kendaraan. Satu halaman, bedanya ada di pengaturan tiap jenis.
type Jenis = 'users' | 'tarif' | 'area' | 'kendaraan';
type Baris = Record<string, any>;
interface Kolom { kunci: string; judul: string; tampil?: (r: Baris) => string; plat?: boolean; }
interface Isian { kunci: string; judul: string; tipe?: string; pilihan?: { nilai: string | number; label: string }[]; wajib?: boolean | ((r: Baris | null) => boolean); catatan?: (r: Baris | null) => string; }

const JENIS_TARIF = ['motor', 'mobil', 'lainnya'];
const opsi = (daftar: string[]) => daftar.map(v => ({ nilai: v, label: kapital(v) }));

const SETELAN: Record<Jenis, { nama: string; id: string; kolom: Kolom[]; isian: Isian[]; judul: (r: Baris) => string }> = {
    users: {
        nama: 'user', id: 'id_user', judul: r => r.username,
        kolom: [
            { kunci: 'nama_lengkap', judul: 'Nama' },
            { kunci: 'username', judul: 'Username' },
            { kunci: 'role', judul: 'Role', tampil: r => kapital(r.role) },
            { kunci: 'status_aktif', judul: 'Status', tampil: r => r.status_aktif ? 'Aktif' : 'Nonaktif' }
        ],
        isian: [
            { kunci: 'nama_lengkap', judul: 'Nama lengkap', wajib: true },
            { kunci: 'username', judul: 'Username', wajib: true },
            { kunci: 'password', judul: 'Password', tipe: 'password', wajib: r => !r, catatan: r => r ? 'Kosongkan kalau tidak diganti.' : '' },
            { kunci: 'role', judul: 'Role', pilihan: opsi(['admin', 'petugas', 'owner']), wajib: true },
            { kunci: 'status_aktif', judul: 'Status', tipe: 'number', pilihan: [{ nilai: 1, label: 'Aktif' }, { nilai: 0, label: 'Nonaktif' }], wajib: true }
        ]
    },
    tarif: {
        nama: 'tarif', id: 'id_tarif', judul: r => kapital(r.jenis_kendaraan),
        kolom: [
            { kunci: 'jenis_kendaraan', judul: 'Jenis', tampil: r => kapital(r.jenis_kendaraan) },
            { kunci: 'tarif_per_jam', judul: 'Tarif per jam', tampil: r => rupiah(r.tarif_per_jam) }
        ],
        isian: [
            { kunci: 'jenis_kendaraan', judul: 'Jenis kendaraan', pilihan: opsi(JENIS_TARIF), wajib: true },
            { kunci: 'tarif_per_jam', judul: 'Tarif per jam (Rp)', tipe: 'number', wajib: true }
        ]
    },
    area: {
        nama: 'area', id: 'id_area', judul: r => r.nama_area,
        kolom: [
            { kunci: 'nama_area', judul: 'Nama area' },
            { kunci: 'kapasitas', judul: 'Kapasitas' },
            { kunci: 'terisi', judul: 'Terisi' }
        ],
        isian: [
            { kunci: 'nama_area', judul: 'Nama area', wajib: true },
            { kunci: 'kapasitas', judul: 'Kapasitas', tipe: 'number', wajib: true }
        ]
    },
    kendaraan: {
        nama: 'kendaraan', id: 'id_kendaraan', judul: r => r.plat_nomor,
        kolom: [
            { kunci: 'plat_nomor', judul: 'Plat', plat: true },
            { kunci: 'jenis_kendaraan', judul: 'Jenis', tampil: r => kapital(r.jenis_kendaraan) },
            { kunci: 'warna', judul: 'Warna' },
            { kunci: 'pemilik', judul: 'Pemilik' }
        ],
        isian: [
            { kunci: 'plat_nomor', judul: 'Plat nomor', wajib: true },
            { kunci: 'jenis_kendaraan', judul: 'Jenis kendaraan', pilihan: opsi(JENIS_TARIF), wajib: true },
            { kunci: 'warna', judul: 'Warna' },
            { kunci: 'pemilik', judul: 'Pemilik' }
        ]
    }
};

const props = defineProps<{ jenis: Jenis }>();
const set = computed(() => SETELAN[props.jenis]);
const rows = ref<Baris[]>([]);
const dialog = ref<HTMLDialogElement>();
const hapusDialog = ref<HTMLDialogElement>();
const sedangUbah = ref<Baris | null>(null);
const akanDihapus = ref<Baris | null>(null);
const nilai = ref<Baris>({});
const error = ref('');
const mengirim = ref(false);

const wajib = (i: Isian) => typeof i.wajib === 'function' ? i.wajib(sedangUbah.value) : !!i.wajib;

async function muat() {
    const jenis = props.jenis;
    try {
        const hasil = await api.get<Baris[]>(`/${jenis}`);
        if (jenis === props.jenis) rows.value = hasil;
    } catch (e) {
        toast((e as Error).message, true);
    }
}

function bukaForm(baris: Baris | null) {
    sedangUbah.value = baris;
    nilai.value = baris ? { ...baris, password: '' } : { status_aktif: 1 };
    error.value = '';
    dialog.value?.showModal();
}

async function simpan() {
    mengirim.value = true;
    error.value = '';
    try {
        const data = Object.fromEntries(set.value.isian.map(i => [i.kunci, i.tipe === 'number' ? Number(nilai.value[i.kunci]) : nilai.value[i.kunci] ?? '']));
        const baris = sedangUbah.value;
        if (baris) await api.put(`/${props.jenis}/${baris[set.value.id]}`, data);
        else await api.post(`/${props.jenis}`, data);
        dialog.value?.close();
        toast('Data tersimpan.');
        muat();
    } catch (e) {
        error.value = (e as Error).message;
    } finally {
        mengirim.value = false;
    }
}

function tanyaHapus(baris: Baris) {
    akanDihapus.value = baris;
    hapusDialog.value?.showModal();
}

async function hapus() {
    const baris = akanDihapus.value;
    hapusDialog.value?.close();
    if (!baris) return;
    try {
        await api.del(`/${props.jenis}/${baris[set.value.id]}`);
        toast('Data dihapus.');
        muat();
    } catch (e) {
        toast((e as Error).message, true);
    }
}

const bolehHapus = (r: Baris) => props.jenis !== 'users' || r.id_user !== auth.user?.id_user;

// Baris lama dikosongkan dulu, karena kolomnya beda tiap jenis data.
watch(() => props.jenis, () => {
    rows.value = [];
    muat();
}, { immediate: true });
</script>

<template>
    <section class="kartu tabel-bungkus map">
        <div class="kepala-tabel">
            <h2>{{ rows.length }} {{ set.nama }}</h2>
            <button class="tombol utama" type="button" @click="bukaForm(null)">Tambah {{ set.nama }}</button>
        </div>
        <div v-if="rows.length" class="geser-tabel"><table>
            <thead>
                <tr><th v-for="k in set.kolom" :key="k.kunci">{{ k.judul }}</th><th class="kanan">Aksi</th></tr>
            </thead>
            <tbody>
                <tr v-for="r in rows" :key="r[set.id]">
                    <td v-for="k in set.kolom" :key="k.kunci">
                        <Plat v-if="k.plat" :nomor="r[k.kunci]" />
                        <template v-else>{{ k.tampil ? k.tampil(r) : r[k.kunci] }}</template>
                    </td>
                    <td class="kanan aksi-baris">
                        <button class="tautan" type="button" @click="bukaForm(r)">Ubah</button>
                        <button v-if="bolehHapus(r)" class="tautan bahaya" type="button" @click="tanyaHapus(r)">Hapus</button>
                    </td>
                </tr>
            </tbody>
        </table></div>
        <p v-else class="redup">Belum ada {{ set.nama }}.</p>
    </section>

    <dialog ref="dialog" class="dialog">
        <form class="form" @submit.prevent="simpan">
            <h2>{{ sedangUbah ? 'Ubah' : 'Tambah' }} {{ set.nama }}</h2>
            <label v-for="i in set.isian" :key="i.kunci">{{ i.judul }}
                <select v-if="i.pilihan" v-model="nilai[i.kunci]" :required="wajib(i)">
                    <option v-if="i.tipe !== 'number'" value="">Pilih</option>
                    <option v-for="p in i.pilihan" :key="p.nilai" :value="p.nilai">{{ p.label }}</option>
                </select>
                <input v-else v-model="nilai[i.kunci]" :type="i.tipe ?? 'text'" :required="wajib(i)" :min="i.tipe === 'number' ? 0 : undefined" autocomplete="off">
                <small v-if="i.catatan?.(sedangUbah)" class="redup">{{ i.catatan(sedangUbah) }}</small>
            </label>
            <p v-if="error" class="pesan-gagal" role="alert">{{ error }}</p>
            <div class="aksi">
                <button class="tombol" type="button" @click="dialog?.close()">Batal</button>
                <button class="tombol utama" type="submit" :disabled="mengirim">Simpan</button>
            </div>
        </form>
    </dialog>

    <dialog ref="hapusDialog" class="dialog" @close="akanDihapus = null">
        <h2>Hapus {{ set.nama }}?</h2>
        <p>{{ akanDihapus ? set.judul(akanDihapus) : '' }} akan dihapus permanen.</p>
        <div class="aksi">
            <button class="tombol" type="button" @click="hapusDialog?.close()">Batal</button>
            <button class="tombol bahaya" type="button" @click="hapus">Hapus</button>
        </div>
    </dialog>
</template>
