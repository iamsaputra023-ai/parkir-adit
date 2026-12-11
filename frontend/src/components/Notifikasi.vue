<script setup lang="ts">
// ============================================================================
// KOMPONEN RENDER DAFTAR TOAST NOTIFIKASI
// Menampilkan pesan toast sukses/error dari array reaktif lib/toast.ts.
// ============================================================================
// [KISI 2 - Toast/Error Ramah: Render daftar toast notifikasi sukses/gagal secara reaktif]
// [KISI 5 - Arsitektur UI: Komponen reusable Notifikasi]
import { toasts } from '../lib/toast';
</script>

<template>
    <!-- aria-live="polite" agar screen reader membacakan pesan notifikasi baru -->
    <div class="toasts" aria-live="polite">
        <p v-for="t in toasts" :key="t.id" class="toast" :class="{ gagal: t.gagal }">{{ t.pesan }}</p>
    </div>
</template>
