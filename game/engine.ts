import {
  LANES,
  START_SPEED,
  MAX_SPEED,
  SPEED_RAMP,
  GRAVITY,
  JUMP_VELOCITY,
  LANE_SMOOTHING,
  SPAWN_Z,
  DESPAWN_Z,
  OBSTACLE_POOL,
  COIN_POOL,
  COIN_SCORE,
  OBSTACLE_TYPES,
  PLAYER,
  POWER_FIRST,
  POWER_INTERVAL,
  POWER_DURATION,
  POWER_SPEED_MULT,
  POWER_GRACE,
  SMASH_SCORE,
  BOAT_SPAWN_Z,
  BOAT_SPEED_FACTOR,
  BOAT_HD,
  COUNTDOWN,
} from "./config";
import { saveBest } from "./storage";
import { sfx } from "./audio";

export type Phase = "ready" | "running" | "over";

export interface Obstacle {
  active: boolean;
  type: number;
  x: number;
  z: number;
  seed: number;
  passed: boolean;
}
export interface Coin {
  active: boolean;
  x: number;
  y: number;
  z: number;
}

export const obstacles: Obstacle[] = Array.from({ length: OBSTACLE_POOL }, () => ({
  active: false,
  type: 0,
  x: 0,
  z: 0,
  seed: 0,
  passed: false,
}));
export const coins: Coin[] = Array.from({ length: COIN_POOL }, () => ({
  active: false,
  x: 0,
  y: 0,
  z: 0,
}));

// Smash positions, drained by the spray effect each frame
export const smashQueue: { x: number; z: number }[] = [];

export const state = {
  phase: "ready" as Phase,
  lane: 1,
  x: 0,
  y: 0,
  vy: 0,
  tilt: 0,
  speed: START_SPEED,
  distance: 0,
  collected: 0,
  nearMisses: 0,
  best: 0,
  newBest: false,
  overAt: 0,
  lastSpawn: 0,
  // power boat event
  runTime: 0,
  nextBoatAt: POWER_FIRST,
  boatActive: false,
  boatLane: 1,
  boatX: 0,
  boatZ: 0,
  power: false,
  powerLeft: 0,
  boost: 0, // smoothed 0..1, drives speed, camera and effects
  grace: 0,
  smashed: 0,
    paused: false,
  countdown: 0,
};

export function getScore() {
  return (
    Math.floor(state.distance) +
    state.collected * COIN_SCORE +
    state.nearMisses * 25 +
    state.smashed * SMASH_SCORE
  );
}

export function resetEngine() {
  state.phase = "ready";
  state.lane = 1;
  state.x = 0;
  state.y = 0;
  state.vy = 0;
  state.tilt = 0;
  state.speed = START_SPEED;
  state.distance = 0;
  state.collected = 0;
  state.nearMisses = 0;
  state.newBest = false;
  state.overAt = 0;
  state.lastSpawn = 0;
  state.runTime = 0;
  state.nextBoatAt = POWER_FIRST;
  state.boatActive = false;
  state.boatLane = 1;
  state.boatX = 0;
  state.boatZ = 0;
  state.power = false;
  state.powerLeft = 0;
  state.boost = 0;
  state.grace = 0;
  state.smashed = 0;
  smashQueue.length = 0;
    state.paused = false;
  state.countdown = 0;
  for (const o of obstacles) o.active = false;
  for (const c of coins) c.active = false;
}

export function startRun() {
  resetEngine();
  state.phase = "running";
    state.countdown = COUNTDOWN;
  sfx("tick");
  for (const z of [-50, -78, -106]) spawnRow(z, 28);
}

export function canRestart() {
  return state.phase === "over" && performance.now() - state.overAt > 600;
}


export function moveLane(dir: -1 | 1) {
  if (state.phase !== "running" || state.paused) return;
  state.lane = Math.max(0, Math.min(LANES.length - 1, state.lane + dir));
}

export function jump() {
  if (state.phase !== "running" || state.paused || state.countdown > 0) return;
  if (state.y <= 0.001) {
    state.vy = JUMP_VELOCITY;
    sfx("jump");
  }
}
export function pause() {
  if (state.phase === "running" && !state.paused) state.paused = true;
}

export function resume() {
  if (!state.paused) return;
  state.paused = false;
  state.countdown = COUNTDOWN;
  sfx("tick");
}
function gameOver() {
  state.phase = "over";
  sfx("crash");
  state.speed = 0;
  state.overAt = performance.now();
  const d = Math.floor(state.distance);
  if (d > state.best) {
    state.best = d;
    state.newBest = true;
    saveBest(d);
  }
}

function spawnObstacle(type: number, x: number, z: number) {
  const o = obstacles.find((p) => !p.active);
  if (!o) return;
  o.active = true;
  o.passed = false;
  o.type = type;
  o.x = x;
  o.z = z;
  o.seed = Math.random();
}

function spawnCoin(x: number, y: number, z: number) {
  const c = coins.find((p) => !p.active);
  if (!c) return;
  c.active = true;
  c.x = x;
  c.y = y;
  c.z = z;
}

function spawnRow(z: number, gap: number) {
  const blockedCount = state.distance > 300 && Math.random() < 0.4 ? 2 : 1;
  const order = [0, 1, 2].sort(() => Math.random() - 0.5);
  const blocked = order.slice(0, blockedCount);
  const free = order.slice(blockedCount);

  for (const l of blocked) {
    // Keep the incoming boat's lane clear so obstacles don't pass through it
    if (state.boatActive && l === state.boatLane) continue;
    spawnObstacle(Math.floor(Math.random() * OBSTACLE_TYPES.length), LANES[l], z);
  }

  const n = 5;
  const spacing = 1.6;
  if (Math.random() < 0.3) {
    const x = LANES[blocked[0]];
    for (let i = 0; i < n; i++) {
      const y = 0.6 + 1.3 * Math.sin((Math.PI * i) / (n - 1));
      spawnCoin(x, y, z + (i - (n - 1) / 2) * spacing);
    }
  } else {
    const x = LANES[free[Math.floor(Math.random() * free.length)]];
    for (let i = 0; i < n; i++) {
      spawnCoin(x, 0.6, z - gap / 2 + (i - (n - 1) / 2) * spacing);
    }
  }
}

function smash(o: Obstacle) {
  o.active = false;
  if (state.power) state.smashed += 1;
  if (smashQueue.length < 16) smashQueue.push({ x: o.x, z: o.z });
  sfx("smash");
}

export function updateEngine(rawDt: number) {
  const dt = Math.min(rawDt, 0.05);
    if (state.paused) return;
  // Lane smoothing and banking
  const target = LANES[state.lane];
  const diff = target - state.x;
  state.x += diff * (1 - Math.exp(-LANE_SMOOTHING * dt));
  state.tilt = diff * 0.22;

  // Jump physics
  if (state.y > 0 || state.vy > 0) {
    state.vy -= GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      if (state.phase === "running") sfx("splash");
      state.y = 0;
      state.vy = 0;
    }
  }

  // Boost eases in and out (camera, speed and effects all read this)
  state.boost += ((state.power ? 1 : 0) - state.boost) * (1 - Math.exp(-4 * dt));

  if (state.phase !== "running") return;
    // Countdown: the boat can steer, but the world is frozen until it ends
  if (state.countdown > 0) {
    const before = Math.ceil(state.countdown);
    state.countdown = Math.max(0, state.countdown - dt);
    const after = Math.ceil(state.countdown);
    if (after !== before) sfx(after === 0 ? "go" : "tick");
    return;
  }

  state.runTime += dt;
  if (state.grace > 0) state.grace -= dt;

  const base = Math.min(MAX_SPEED, START_SPEED + state.distance * SPEED_RAMP);
  state.speed = base * (1 + (POWER_SPEED_MULT - 1) * state.boost);
  const step = state.speed * dt;
  state.distance += step;

  // Power boat: countdown
  if (state.power) {
    state.powerLeft -= dt;
    if (state.powerLeft <= 0) {
      state.power = false;
      state.powerLeft = 0;
      state.grace = POWER_GRACE;
      sfx("powerend");
    }
  }

  // Power boat: spawn
  if (!state.power && !state.boatActive && state.runTime >= state.nextBoatAt) {
    state.boatActive = true;
    state.boatLane = Math.floor(Math.random() * LANES.length);
    state.boatX = LANES[state.boatLane];
    state.boatZ = BOAT_SPAWN_Z;
    state.nextBoatAt = state.runTime + POWER_INTERVAL;
  }

  // Power boat: approach and mount (jump while in its lane and zone)
  if (state.boatActive) {
    state.boatZ += step * BOAT_SPEED_FACTOR;
    if (
      Math.abs(state.boatZ) < BOAT_HD &&
      Math.abs(state.boatX - state.x) < 1.5 &&
      state.y > 0.2
    ) {
      state.boatActive = false;
      state.power = true;
      state.powerLeft = POWER_DURATION;
      sfx("power");
    } else if (state.boatZ > DESPAWN_Z) {
      state.boatActive = false; // missed it
    }
  }

  const shielded = state.power || state.grace > 0;

  for (const o of obstacles) {
    if (!o.active) continue;
    o.z += step;
    if (o.z > DESPAWN_Z) {
      o.active = false;
      continue;
    }

    // Boat (or grace period) clears everything in its path
    if (shielded && o.z > -3.2 && Math.abs(o.x - state.x) < 1.7) {
      smash(o);
      continue;
    }

    const t = OBSTACLE_TYPES[o.type];
    const overZ = Math.abs(o.z) < t.hd + PLAYER.hd - 0.1;
    const overX = Math.abs(o.x - state.x) < t.hw + PLAYER.hw - 0.1;
    if (overZ && overX && state.y < t.h - 0.1) {
      gameOver();
      return;
    }
    if (overZ && overX && !o.passed) {
      o.passed = true;
      state.nearMisses += 1;
      sfx("near");
    }
  }

  for (const c of coins) {
    if (!c.active) continue;
    c.z += step;
    if (c.z > DESPAWN_Z) {
      c.active = false;
      continue;
    }
    // On the boat, coins are caught in a wider area, including the high arcs
    const reachX = state.power ? 1.9 : 1.1;
    const reachY = state.power || Math.abs(c.y - (state.y + 0.5)) < 1.0;
    if (Math.abs(c.z) < 1.2 && Math.abs(c.x - state.x) < reachX && reachY) {
      c.active = false;
      state.collected += 1;
      sfx("coin");
    }
  }

  const interval = 1.9 - 1.05 * Math.min(1, state.distance / 1500);
  const gap = state.speed * interval;
  if (state.distance - state.lastSpawn >= gap) {
    state.lastSpawn = state.distance;
    spawnRow(SPAWN_Z, gap);
  }
}