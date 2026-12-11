// ============================================================================
// TITIK MASUK UTAMA FRONTEND VUE 3 ("GERBANG PARKIR")
// Membuat instance aplikasi Vue, memasang plugin Vue Router untuk navigasi hash,
// memuat stylesheet global, lalu merender komponen akar App.vue ke #app.
// ============================================================================
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import './style.css';

createApp(App).use(router).mount('#app');
