// One shared definition of the swells. The ocean shader draws them and the craft rides them.
interface WaveDef {
  dx: number;
  dz: number;
  amp: number; // metres
  len: number; // wavelength in metres
  speed: number; // metres per second, toward the player
}

const RAW: WaveDef[] = [
  { dx: 0.18, dz: 1, amp: 0.2, len: 16, speed: 3.2 },
  { dx: -0.6, dz: 0.8, amp: 0.12, len: 9, speed: 2.6 },
  { dx: 0.75, dz: 0.65, amp: 0.065, len: 5.5, speed: 2.1 },
];

export const WAVES = RAW.map((w) => {
  const l = Math.hypot(w.dx, w.dz);
  return { ...w, dx: w.dx / l, dz: w.dz / l };
});
export const WAVE_K = WAVES.map((w) => (2 * Math.PI) / w.len);
export const WAVE_W = WAVES.map((w, i) => WAVE_K[i] * w.speed);

const out = { h: 0, gx: 0, gz: 0 };

// Water height (h) and slope (gx, gz) at a world position. The result object is reused,
// so read it straight away. `scroll` is the distance travelled: the water streams past the craft.
export function waveAt(x: number, z: number, time: number, scroll: number) {
  let h = 0;
  let gx = 0;
  let gz = 0;
  for (let i = 0; i < WAVES.length; i++) {
    const w = WAVES[i];
    const ph = WAVE_K[i] * (w.dx * x + w.dz * (z - scroll)) - WAVE_W[i] * time;
    h += w.amp * Math.sin(ph);
    const a = w.amp * WAVE_K[i] * Math.cos(ph);
    gx += a * w.dx;
    gz += a * w.dz;
  }
  out.h = h;
  out.gx = gx;
  out.gz = gz;
  return out;
}