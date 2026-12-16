// Race rules shared by the website and the race server.
export const TRACK_LENGTH = 2400; // metres
export const TRACK_HALF = 7.5;
export const BASE_SPEED = 36; // metres per second
export const BOOST_SPEED = 14; // extra speed from a boost pad
export const BOOST_TIME = 1.6; // seconds
export const TURBO_SPEED = 18; // extra speed from a Turbo Boost item
export const TURBO_TIME = 2.8;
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

// ---------- items ----------

// Item ids. To add a new item: give it an id here, a name below, a weight in itemWeights,
// and a case in RaceRoom.useItem on the server. The rest of the system does not change.
export const ITEM = { NONE: 0, ROCKET: 1, ARROW: 2, THUNDER: 3, SHIELD: 4, TRAP: 5, TURBO: 6 } as const;

export const ITEM_NAMES: Record<number, string> = {
  1: "Fire Rocket",
  2: "Flaming Arrow",
  3: "Thunder Strike",
  4: "Energy Shield",
  5: "Water Trap",
  6: "Turbo Boost",
};

// Rows of three item boxes across the course. Each player collects their own copy of every box.
export const BOX_ROWS: number[] = [];
for (let k = 0; ; k++) {
  const p = 240 + k * 230; // set the first value to 60 to test items sooner
  if (p > TRACK_LENGTH - 260) break;
  BOX_ROWS.push(p);
}
export const BOX_X = [-3.8, 0, 3.8];

// Catch-up: the further back you are, the better the items. Order matches ids 1 to 6.
export function itemWeights(place: number, total: number): number[] {
  const back = total > 1 ? (place - 1) / (total - 1) : 0; // 0 = leader, 1 = last
  return [
    0.6 + 1.6 * back, // rocket
    1.2, // arrow
    0.4 + 1.4 * back, // thunder
    1.6 - 1.0 * back, // shield
    1.5 - 1.0 * back, // trap
    0.5 + 1.5 * back, // turbo
  ];
}

export function rollItem(place: number, total: number, r = Math.random()): number {
  const w = itemWeights(place, total);
  let sum = 0;
  for (const x of w) sum += x;
  let t = r * sum;
  for (let i = 0; i < w.length; i++) {
    t -= w[i];
    if (t < 0) return i + 1;
  }
  return 1;
}

// ---------- movement ----------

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
  turbo: number;
  slow: number; // seconds of slowdown left
  slowMul: number; // speed multiplier while slowed
  spin: number; // seconds of lost control left
  nextPad: number;
  bumpCd: number;
}

// Forward progress: speed, boost pads, items' effects and edge rubbing. Runs on the server only.
export function stepProgress(r: Progress, dt: number, speedMod: number): boolean {
  const rub = Math.abs(r.x) >= TRACK_HALF - 0.02;
  if (r.boost > 0) r.boost -= dt;
  if (r.turbo > 0) r.turbo -= dt;
  if (r.slow > 0) r.slow -= dt;
  if (r.spin > 0) r.spin -= dt;
  if (r.bumpCd > 0) r.bumpCd -= dt;
  const bonus = (r.boost > 0 ? BOOST_SPEED : 0) + (r.turbo > 0 ? TURBO_SPEED : 0);
  const target = (BASE_SPEED * speedMod + bonus) * (rub ? 0.8 : 1) * (r.slow > 0 ? r.slowMul : 1);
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