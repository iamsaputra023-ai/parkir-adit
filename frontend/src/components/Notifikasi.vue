<script setup lang="ts">
import { toasts } from '../lib/toast';
</script>

<template>
    <div class="toasts" aria-live="polite">
        <p v-for="t in toasts" :key="t.id" class="toast" :class="{ gagal: t.gagal }">{{ t.pesan }}</p>
    </div>
</template>
