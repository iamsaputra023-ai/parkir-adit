<script setup lang="ts">
// ============================================================================
// DIALOG MODAL PRATINJAU & CETAK STRUK / KARCIS
// Membuka elemen <dialog> native HTML5 begitu komponen di-mount, menampilkan
// Struk.vue, dan menambahkan class 'cetak-struk' pada body saat window.print().
// ============================================================================
import { onMounted, ref } from 'vue';
import Struk from './Struk.vue';
import type { Tagihan, Tiket } from '../lib/tipe';

defineProps<{ data: Tiket | Tagihan }>();
const emit = defineEmits<{ tutup: [] }>();
const dialog = ref<HTMLDialogElement>();

// Panggil showModal() saat mount agar dialog tampil sebagai modal top-layer (dengan backdrop).
onMounted(() => dialog.value?.showModal());

// [KISI 3 - Transaksi Petugas: Cetak struk/karcis dengan class cetak-struk (@media print) & window.print()]
// [KISI 5 - Arsitektur UI: Komponen modal dialog struk reusable]
// Aktifkan mode cetak khusus struk (CSS @media print menyembunyikan bagian meja lain),
// lalu bersihkan class setelah dialog cetak browser ditutup.
function cetak() {
    document.body.classList.add('cetak-struk');
    window.addEventListener('afterprint', () => document.body.classList.remove('cetak-struk'), { once: true });
    window.print();
}
</script>

<template>
    <dialog ref="dialog" class="dialog dialog-struk" @close="emit('tutup')">
        <Struk :data="data" />
        <div class="aksi">
            <button class="tombol" type="button" @click="dialog?.close()">Tutup</button>
            <button class="tombol utama" type="button" @click="cetak">Cetak</button>
        </div>
    </dialog>
</template>
