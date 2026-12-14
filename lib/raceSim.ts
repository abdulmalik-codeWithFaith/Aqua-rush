// Race rules shared by the website and the race server.
export const TRACK_LENGTH = 2400; // metres
export const TRACK_HALF = 7.5;
export const BASE_SPEED = 36; // metres per second
export const BOOST_SPEED = 14; // extra speed from a boost pad
export const BOOST_TIME = 1.6; // seconds
export const MAX_LAT = 11; // sideways metres per second at full steering
export const STEER_RESP = 7;
export const BEND_DRIFT = 3000;
export const START_X = [-3.6, -1.2, 1.2, 3.6];
const LANE_X = [-4.8, -2.4, 0, 2.4, 4.8];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Curvature of the course at a distance along it. Straight at the start, then long bends.
export function curveAt(p: number): number {
  if (p < 150) return 0;
  const ramp = Math.min(1, (p - 150) / 200);
  return ramp * 0.0013 * Math.sin(p * 0.0042) * Math.sin(p * 0.0011 + 1.3);
}

// Boost pads: the same list on every machine
export const PADS: { p: number; x: number }[] = [];
for (let k = 1; ; k++) {
  const p = 160 + k * 170 + ((k * 53) % 70);
  if (p > TRACK_LENGTH - 100) break;
  PADS.push({ p, x: LANE_X[(k * 3) % 5] });
}

// Sideways movement with momentum. The browser runs this for your own boat.
export function stepLateral(l: { x: number; vx: number }, steer: number, p: number, dt: number, steerMod: number) {
  const s = clamp(steer, -1, 1);
  const drift = -curveAt(p) * BEND_DRIFT; // bends push you toward the outside
  l.vx += (s * MAX_LAT * steerMod + drift - l.vx) * (1 - Math.exp(-STEER_RESP * steerMod * dt));
  l.x += l.vx * dt;
  if (l.x > TRACK_HALF) {
    l.x = TRACK_HALF;
    l.vx = 0;
  } else if (l.x < -TRACK_HALF) {
    l.x = -TRACK_HALF;
    l.vx = 0;
  }
}

export interface Progress {
  x: number;
  p: number;
  speed: number;
  boost: number;
  nextPad: number;
  bumpCd: number;
}

// Forward progress: speed, boost pads and edge rubbing. Runs on the server only.
export function stepProgress(r: Progress, dt: number, speedMod: number): boolean {
  const rub = Math.abs(r.x) >= TRACK_HALF - 0.02;
  if (r.boost > 0) r.boost -= dt;
  if (r.bumpCd > 0) r.bumpCd -= dt;
  const target = (BASE_SPEED * speedMod + (r.boost > 0 ? BOOST_SPEED : 0)) * (rub ? 0.8 : 1);
  r.speed += (target - r.speed) * (1 - Math.exp(-(target > r.speed ? 1.6 : 4) * dt));
  r.p += r.speed * dt;

  while (r.nextPad < PADS.length && r.p > PADS[r.nextPad].p + 3) r.nextPad++;
  const pad = PADS[r.nextPad];
  if (pad && Math.abs(r.p - pad.p) <= 3 && Math.abs(r.x - pad.x) < 1.7) {
    r.boost = BOOST_TIME;
    r.nextPad++;
    return true;
  }
  return false;
}