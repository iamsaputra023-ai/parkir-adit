import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Permintaan /api diteruskan ke backend, jadi browser tidak terkena aturan CORS saat pengembangan.
export default defineConfig({
    plugins: [vue()],
    server: {
        port: 5174,
        strictPort: true,
        proxy: { '/api': 'http://localhost:4100' }
    }
});
