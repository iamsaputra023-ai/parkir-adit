<script setup lang="ts">
import { onMounted, ref } from 'vue';
import Struk from './Struk.vue';
import type { Tagihan, Tiket } from '../lib/tipe';

// Pratinjau karcis atau struk sebelum dicetak.
defineProps<{ data: Tiket | Tagihan }>();
const emit = defineEmits<{ tutup: [] }>();
const dialog = ref<HTMLDialogElement>();

onMounted(() => dialog.value?.showModal());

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
