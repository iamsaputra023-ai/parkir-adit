<script setup lang="ts">
// ============================================================================
// KOMPONEN LENCANA PLAT NOMOR KENDARAAN
// Menampilkan nomor polisi dengan gaya plat nomor monospace yang seragam di tabel/karcis.
// ============================================================================
// [KISI 5 - Arsitektur UI: Komponen reusable lencana plat nomor kendaraan]
defineProps<{ nomor: string }>();
</script>

<template>
    <span class="plat">{{ nomor }}</span>
</template>
