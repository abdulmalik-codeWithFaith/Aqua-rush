// Upper bounds on what a real run can achieve. These mirror the game's speed rules in
// src/game/config.ts (start speed, +3 per 200 m, cap, and the power-boat boost).
// If you change those values, change these too.
const START = 18;
const MAX = 55;
const LEVEL_DISTANCE = 200;
const LEVEL_STEP = 3;
const BOOST = 1.6; // power boat (1.5x) plus the fastest vehicle (+5%), assumed on the whole run
const COINS_PER_METRE = 0.35; // coin rows are at least 15 m apart with 5 coins each

export function maxDistance(seconds: number): number {
  let d = 0;
  let t = 0;
  const dt = 0.25;
  while (t < seconds) {
    const base = START + Math.floor(d / LEVEL_DISTANCE) * LEVEL_STEP;
    if (base >= MAX) {
      // Top speed reached: the rest is a straight line
      return d + MAX * BOOST * (seconds - t);
    }
    const step = Math.min(dt, seconds - t);
    d += base * BOOST * step;
    t += step;
  }
  return d;
}

export function maxCoins(distance: number): number {
  return Math.ceil(distance * COINS_PER_METRE) + 10;
}