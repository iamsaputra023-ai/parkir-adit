// Bantuan animasi. Kalau pengguna meminta gerakan dikurangi, animasi selesai seketika.
export const diam = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const tunggu = (ms: number) => new Promise(r => setTimeout(r, diam ? 0 : ms));

export function gerak(el: Element, frames: Keyframe[], opsi: KeyframeAnimationOptions & { duration: number }) {
    return el.animate(frames, { fill: 'both', ...opsi, duration: diam ? 1 : opsi.duration });
}
