<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../lib/api';
import { waktu } from '../lib/format';
import { toast } from '../lib/toast';
import type { Log } from '../lib/tipe';

const logs = ref<Log[]>([]);
const q = ref('');
const dari = ref('');
const sampai = ref('');
const memuat = ref(false);

// [KISI 2 - Log Aktivitas + Filter: Validasi rentang tanggal & ambil riwayat aktivitas terfilter dari /logs]
async function muat() {
    if (dari.value && sampai.value && dari.value > sampai.value) {
        toast('Tanggal awal tidak boleh setelah tanggal akhir.', true);
        return;
    }
    memuat.value = true;
    try {
        const p = new URLSearchParams();
        if (q.value.trim()) p.set('q', q.value.trim());
        if (dari.value) p.set('dari', dari.value);
        if (sampai.value) p.set('sampai', sampai.value);
        const qs = p.toString() ? `?${p.toString()}` : '';
        logs.value = await api.get<Log[]>(`/logs${qs}`);
    } catch (e) {
        toast((e as Error).message, true);
    } finally {
        memuat.value = false;
    }
}

function reset() {
    q.value = '';
    dari.value = '';
    sampai.value = '';
    muat();
}

onMounted(muat);
</script>

<template>
    <!-- [KISI 2 - Log Aktivitas + Filter: Form pencarian teks & filter rentang tanggal] -->
    <form class="saring-bar" @submit.prevent="muat">
        <label style="flex:1 1 200px;">Cari user / aktivitas
            <input v-model="q" type="search" placeholder="Mis. admin, masuk, keluar, tarif…">
        </label>
        <label>Dari <input v-model="dari" type="date" :max="new Date().toLocaleDateString('sv-SE')"></label>
        <label>Sampai <input v-model="sampai" type="date" :max="new Date().toLocaleDateString('sv-SE')"></label>
        <button class="tombol utama" type="submit" :disabled="memuat">{{ memuat ? 'Memuat…' : 'Filter' }}</button>
        <button v-if="q || dari || sampai" class="tombol" type="button" @click="reset">Reset</button>
    </form>

    <section class="kartu tabel-bungkus">
        <div class="kepala-tabel">
            <h2>Riwayat Aktivitas Sistem <span class="badge neutral mono" style="margin-left:6px;">{{ logs.length }}</span></h2>
            <span class="redup">Append-only audit trail (maks. 200 terbaru)</span>
        </div>
        <div v-if="logs.length" class="geser-tabel"><table>
            <thead><tr><th>Waktu</th><th>User</th><th>Aktivitas</th></tr></thead>
            <tbody>
                <tr v-for="l in logs" :key="l.id_log">
                    <!-- [KISI 2 - Format Tanggal: Tampilkan waktu aktivitas dengan formatter waktu()] -->
                    <td class="mono">{{ waktu(l.waktu_aktivitas) }}</td>
                    <td><b>{{ l.username }}</b></td>
                    <td>{{ l.aktivitas }}</td>
                </tr>
            </tbody>
        </table></div>
        <p v-else class="redup" style="padding:28px;text-align:center;">Tidak ada aktivitas yang cocok.</p>
    </section>
</template>
