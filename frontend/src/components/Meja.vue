<script setup lang="ts">
// ============================================================================
// KOMPONEN LATAR BELAKANG MEJA POS & EFEK PARALLAX 2D
// Menampilkan permukaan meja kerja (tekstur kertas/kayu, lampu sorot, bekas gelas,
// pulpen vektor, dan filter SVG tinta stempel kasar). Menggerakkan CSS --mx & --my
// secara halus (lerp) mengikuti kursor untuk menciptakan ilusi kedalaman lapisan.
// ============================================================================
import { onMounted, onUnmounted } from 'vue';
import { diam } from '../lib/gerak';

// tx/ty = target posisi pointer ternormalisasi (-1..1), cx/cy = nilai terinterpolasi saat ini.
let tx = 0, ty = 0, cx = 0, cy = 0, jalan = false;

// Loop requestAnimationFrame untuk mengejar posisi kursor dengan damping 0.09 (halus).
function langkah() {
    cx += (tx - cx) * .09;
    cy += (ty - cy) * .09;
    document.documentElement.style.setProperty('--mx', cx.toFixed(4));
    document.documentElement.style.setProperty('--my', cy.toFixed(4));
    if (Math.abs(tx - cx) + Math.abs(ty - cy) > .001) requestAnimationFrame(langkah);
    else jalan = false;
}

// Perbarui target saat pointer bergerak dan nyalakan loop animasi bila belum berjalan.
function gerakKursor(e: PointerEvent) {
    tx = e.clientX / innerWidth * 2 - 1;
    ty = e.clientY / innerHeight * 2 - 1;
    if (!jalan) {
        jalan = true;
        requestAnimationFrame(langkah);
    }
}

onMounted(() => { if (!diam) addEventListener('pointermove', gerakKursor); });
onUnmounted(() => removeEventListener('pointermove', gerakKursor));
</script>

<template>
    <svg class="filter-svg" aria-hidden="true">
        <!-- Tinta stempel yang tidak rata -->
        <filter id="tinta-kasar" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="4" result="bintik" />
            <feColorMatrix in="bintik" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.7 1.5" result="lubang" />
            <feComposite in="SourceGraphic" in2="lubang" operator="in" />
        </filter>
    </svg>
    <div class="tekstur"></div>
    <div class="lampu"></div>
    <div class="properti" aria-hidden="true">
        <span class="bekas-gelas"></span>
        <svg class="pulpen" viewBox="0 0 260 22"><path d="M8 11 30 5h196l26 3v6l-26 3H30z" fill="#1e3f8f" /><path d="M8 11 30 5v12z" fill="#dcd6c8" /><path d="M2 11l8-2v4z" fill="#111" /><path d="M226 5h26v3l-26-3z" fill="#d7d2c5" /><rect x="186" y="3" width="4" height="16" fill="#c9c3b5" /><path d="M40 7h170" stroke="#5f7fd0" stroke-width="2" opacity=".5" /></svg>
    </div>
    <div class="sudut"></div>
</template>
