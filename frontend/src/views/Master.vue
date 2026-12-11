<script setup lang="ts">
// ============================================================================
// HALAMAN DATA MASTER ADMIN (USER, TARIF, AREA, KENDARAAN)
// Satu komponen serbaguna yang dikendalikan oleh prop 'jenis' dari route /data/:jenis.
// Tabel kolom, form dialog tambah/ubah, dan primary key menyesuaikan kamus SETELAN.
// ============================================================================
import { computed, ref, watch } from 'vue';
import Plat from '../components/Plat.vue';
import { api } from '../lib/api';
import { auth } from '../lib/auth';
import { kapital, rupiah } from '../lib/format';
import { toast } from '../lib/toast';

type Jenis = 'users' | 'tarif' | 'area' | 'kendaraan';
type Baris = Record<string, any>;
interface Kolom { kunci: string; judul: string; tampil?: (r: Baris) => string; plat?: boolean; }
interface Isian { kunci: string; judul: string; tipe?: string; pilihan?: { nilai: string | number; label: string }[]; wajib?: boolean | ((r: Baris | null) => boolean); catatan?: (r: Baris | null) => string; }

const JENIS_TARIF = ['motor', 'mobil', 'lainnya'];
const opsi = (daftar: string[]) => daftar.map(v => ({ nilai: v, label: kapital(v) }));

// [KISI 2 - CRUD Master: Konfigurasi kolom & field form modal untuk 4 entitas (users, tarif, area, kendaraan)]
// Konfigurasi kolom tabel & field input form untuk masing-masing dari 4 data master.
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
const cari = ref('');
const filteredRows = computed(() => {
    const q = cari.value.trim().toLowerCase();
    if (!q) return rows.value;
    return rows.value.filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q)));
});
const dialog = ref<HTMLDialogElement>();
const hapusDialog = ref<HTMLDialogElement>();
const sedangUbah = ref<Baris | null>(null);
const akanDihapus = ref<Baris | null>(null);
const nilai = ref<Baris>({});
const error = ref('');
const mengirim = ref(false);

// Cek apakah suatu field wajib diisi; jika 'wajib' berupa fungsi, evaluasi berdasarkan sedangUbah (misal password wajib hanya saat Tambah).
const wajib = (i: Isian) => typeof i.wajib === 'function' ? i.wajib(sedangUbah.value) : !!i.wajib;

// [KISI 2 - Sinkronisasi Tabel: Muat data master terbaru dari backend dengan proteksi race condition]
// Ambil seluruh baris data dari endpoint /<jenis>. Guard 'jenis === props.jenis' mencegah race condition saat cepat pindah tab.
async function muat() {
    const jenis = props.jenis;
    try {
        const hasil = await api.get<Baris[]>(`/${jenis}`);
        if (jenis === props.jenis) rows.value = hasil;
    } catch (e) {
        toast((e as Error).message, true);
    }
}

// [KISI 2 - Form Modal CRUD: Buka dialog Tambah/Ubah data master]
// Buka modal form untuk Tambah (baris = null) atau Ubah (baris terisi; password dikosongkan agar tidak mengirim ulang hash).
function bukaForm(baris: Baris | null) {
    sedangUbah.value = baris;
    nilai.value = baris ? { ...baris, password: '' } : { status_aktif: 1 };
    error.value = '';
    dialog.value?.showModal();
}

// [KISI 2 - CRUD Master & Toast/Error Ramah: Simpan POST/PUT, tampilkan toast sukses/error, lalu sinkronkan tabel]
// Kirim PUT (saat edit) atau POST (saat tambah) lalu tutup modal dan muat ulang tabel.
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

// Tampilkan dialog konfirmasi hapus permanen untuk baris terpilih.
function tanyaHapus(baris: Baris) {
    akanDihapus.value = baris;
    hapusDialog.value?.showModal();
}

// [KISI 2 - CRUD Master: Hapus baris master dengan konfirmasi dialog & sinkronisasi ulang tabel]
// Eksekusi DELETE ke backend setelah pengguna mengonfirmasi penghapusan.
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

// Cegah admin menghapus akunnya sendiri yang sedang login.
const bolehHapus = (r: Baris) => props.jenis !== 'users' || r.id_user !== auth.user?.id_user;

// Baris lama dikosongkan dulu, karena kolomnya beda tiap jenis data.
watch(() => props.jenis, () => {
    rows.value = [];
    cari.value = '';
    muat();
}, { immediate: true });
</script>

<template>
    <section class="kartu tabel-bungkus">
        <div class="kepala-tabel">
            <h2>Daftar {{ kapital(set.nama) }} <span class="badge neutral mono" style="margin-left:6px;">{{ filteredRows.length }}</span></h2>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <input v-model="cari" type="search" :placeholder="`Cari ${set.nama}…`" style="width:210px;padding:7px 11px;">
                <button class="tombol utama" type="button" @click="bukaForm(null)">+ Tambah {{ set.nama }}</button>
            </div>
        </div>
        <div v-if="filteredRows.length" class="geser-tabel"><table>
            <thead>
                <tr><th v-for="k in set.kolom" :key="k.kunci">{{ k.judul }}</th><th class="kanan">Aksi</th></tr>
            </thead>
            <tbody>
                <tr v-for="r in filteredRows" :key="r[set.id]">
                    <td v-for="k in set.kolom" :key="k.kunci">
                        <Plat v-if="k.plat" :nomor="r[k.kunci]" />
                        <div v-else-if="props.jenis === 'users' && k.kunci === 'nama_lengkap'" class="user-cell">
                            <span class="mini-av">{{ String(r.nama_lengkap || '?').slice(0, 1).toUpperCase() }}</span>
                            <b>{{ r.nama_lengkap }}</b>
                        </div>
                        <span v-else-if="k.kunci === 'role'" class="badge" :class="r.role === 'admin' ? 'blue' : (r.role === 'owner' ? 'warn' : 'ok')">
                            {{ kapital(r.role) }}
                        </span>
                        <span v-else-if="k.kunci === 'status_aktif'" class="badge" :class="r.status_aktif ? 'ok' : 'neutral'">
                            {{ r.status_aktif ? 'Aktif' : 'Nonaktif' }}
                        </span>
                        <div v-else-if="props.jenis === 'area' && k.kunci === 'terisi'" style="min-width:130px;">
                            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">
                                <span class="mono">{{ r.terisi }}/{{ r.kapasitas }}</span>
                                <span class="mono redup">{{ Math.min(100, Math.round((r.terisi / Math.max(1, r.kapasitas)) * 100)) }}%</span>
                            </div>
                            <div class="prog-track">
                                <div class="prog-fill" :class="{ err: r.terisi >= r.kapasitas, warn: r.terisi < r.kapasitas && r.terisi / Math.max(1, r.kapasitas) >= 0.8 }" :style="{ width: Math.min(100, Math.round((r.terisi / Math.max(1, r.kapasitas)) * 100)) + '%' }"></div>
                            </div>
                        </div>
                        <template v-else>{{ k.tampil ? k.tampil(r) : r[k.kunci] }}</template>
                    </td>
                    <td class="kanan aksi-baris">
                        <button class="tautan" type="button" @click="bukaForm(r)">Ubah</button>
                        <button v-if="bolehHapus(r)" class="tautan bahaya" type="button" @click="tanyaHapus(r)">Hapus</button>
                    </td>
                </tr>
            </tbody>
        </table></div>
        <p v-else class="redup" style="padding:28px;text-align:center;">{{ cari ? 'Tidak ada data yang cocok.' : `Belum ada ${set.nama}.` }}</p>
    </section>

    <!-- [KISI 2 - Form Modal CRUD: Dialog tambah/ubah data master dengan validasi & pesan error ramah] -->
    <dialog ref="dialog" class="dialog">
        <form class="form" @submit.prevent="simpan">
            <h2>{{ sedangUbah ? 'Ubah' : 'Tambah' }} {{ set.nama }}</h2>
            <label v-for="i in set.isian" :key="i.kunci">{{ i.judul }}
                <select v-if="i.pilihan" v-model="nilai[i.kunci]" :required="wajib(i)">
                    <option v-if="i.tipe !== 'number'" value="">Pilih</option>
                    <option v-for="p in i.pilihan" :key="p.nilai" :value="p.nilai">{{ p.label }}</option>
                </select>
                <input v-else v-model="nilai[i.kunci]" :type="i.tipe ?? 'text'" :required="wajib(i)" :min="i.tipe === 'number' ? 1 : undefined" autocomplete="off">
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
