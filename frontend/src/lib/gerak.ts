// ============================================================================
// UTILITAS ANIMASI WEB ANIMATIONS API & AKSESIBILITAS REDUCED-MOTION
// Mematuhi preferensi OS pengguna (prefers-reduced-motion) agar tidak pusing.
// ============================================================================

// true jika user mengaktifkan "Reduce Motion" di sistem operasi/browser.
export const diam = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Jeda async berbasis Promise (langsung 0ms jika mode diam aktif).
export const tunggu = (ms: number) => new Promise(r => setTimeout(r, diam ? 0 : ms));

// Pembungkus el.animate() yang otomatis mempertahankan state akhir (fill: 'both')
// dan mempercepat durasi menjadi 1ms ketika mode diam aktif.
export function gerak(el: Element, frames: Keyframe[], opsi: KeyframeAnimationOptions & { duration: number }) {
    return el.animate(frames, { fill: 'both', ...opsi, duration: diam ? 1 : opsi.duration });
}
