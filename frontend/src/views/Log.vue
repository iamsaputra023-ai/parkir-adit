<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../lib/api';
import { waktu } from '../lib/format';
import { toast } from '../lib/toast';
import type { Log } from '../lib/tipe';

const logs = ref<Log[]>([]);

onMounted(async () => {
    try {
        logs.value = await api.get<Log[]>('/logs');
    } catch (e) {
        toast((e as Error).message, true);
    }
});
</script>

<template>
    <section class="kartu tabel-bungkus gulung">
        <div v-if="logs.length" class="geser-tabel"><table>
            <thead><tr><th>Waktu</th><th>User</th><th>Aktivitas</th></tr></thead>
            <tbody>
                <tr v-for="l in logs" :key="l.id_log">
                    <td class="mono">{{ waktu(l.waktu_aktivitas) }}</td>
                    <td>{{ l.username }}</td>
                    <td>{{ l.aktivitas }}</td>
                </tr>
            </tbody>
        </table></div>
        <p v-else class="redup">Belum ada aktivitas.</p>
    </section>
</template>
