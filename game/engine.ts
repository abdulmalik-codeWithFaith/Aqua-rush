import {
  LANES,
  TRACK_HALF,
  MAX_LAT_SPEED,
  STEER_RESPONSE,
  START_SPEED,
  MAX_SPEED,
  LEVEL_DISTANCE,
  LEVEL_STEP,
  GRAVITY,
  JUMP_VELOCITY,
  SPAWN_Z,
  DESPAWN_Z,
  OBSTACLE_POOL,
  COIN_POOL,
  COIN_SCORE,
  OBSTACLE_TYPES,
  PLAYER,
  COUNTDOWN,
  POWER_FIRST,
  POWER_INTERVAL,
  POWER_DURATION,
  POWER_SPEED_MULT,
  POWER_GRACE,
  SMASH_SCORE,
  BOAT_SPAWN_Z,
  BOAT_SPEED_FACTOR,
  BOAT_HD,
    BEND_MIN,
  BEND_MAX,
  BEND_DRIFT,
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
// Landings waiting to become splashes, drained by the spray effect
export const splashQueue: { x: number; power: number }[] = [];
// Vehicle modifiers, set from the selected vehicle (see vehicles.ts)
export const mods = { speed: 1, steer: 1, jump: 1 };
export function setVehicleMods(m: { speed: number; steer: number; jump: number }) {
  mods.speed = m.speed;
  mods.steer = m.steer;
  mods.jump = m.jump;
}

export const state = {
  phase: "ready" as Phase,
  steer: 0, // -1 (full left) to 1 (full right), set by keyboard or touch
  vx: 0, // sideways velocity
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
  boatLane: 2,
  boatX: 0,
  boatZ: 0,
  power: false,
  powerLeft: 0,
  boost: 0,
  grace: 0,
  smashed: 0,
  paused: false,
  countdown: 0,
    level: 0,
  baseSpeed: START_SPEED,
  speedUps: 0,
  time: 0,
  dip: 0, // how far the craft has sunk into the water after a landing
  dipV: 0,
  splashAt: -10,
  splashStr: 0,
  splashX: 0,
  curve: 0, // current bend of the course (positive curves to the right)
  curveTarget: 0,
  curveLeft: 200, // metres until the next bend starts or ends
  duck: 0, // 0 to 1, used by the rider (driven by the ducking move in Part 2)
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
  state.steer = 0;
  state.vx = 0;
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
  state.boatLane = 2;
  state.boatX = 0;
  state.boatZ = 0;
  state.power = false;
  state.powerLeft = 0;
  state.boost = 0;
  state.grace = 0;
  state.smashed = 0;
  state.paused = false;
  state.countdown = 0;
    state.level = 0;
  state.baseSpeed = START_SPEED;
  state.speedUps = 0;
    state.time = 0;
  state.dip = 0;
  state.dipV = 0;
  state.splashAt = -10;
  state.splashStr = 0;
  state.curve = 0;
  state.curveTarget = 0;
  state.curveLeft = 200;
  state.duck = 0;
  splashQueue.length = 0;
  smashQueue.length = 0;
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

export function setSteer(v: number) {
  state.steer = Math.max(-1, Math.min(1, v));
}

export function jump() {
  if (state.phase !== "running" || state.paused || state.countdown > 0) return;
  if (state.y <= 0.001) {
    state.vy = JUMP_VELOCITY * mods.jump;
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
  const slots = LANES.length;
  // Blocked slots grow with distance: 1 early, up to 3 of 5 later. Never more.
  let blockedCount = 1;
  if (state.distance > 300 && Math.random() < 0.4) blockedCount++;
  if (state.distance > 800 && Math.random() < 0.3) blockedCount++;

  const order = Array.from({ length: slots }, (_, i) => i).sort(() => Math.random() - 0.5);
  const blocked = order.slice(0, blockedCount);
  const free = order.slice(blockedCount);

  for (const l of blocked) {
    // Keep the incoming boat's slot clear so obstacles don't pass through it
    if (state.boatActive && l === state.boatLane) continue;
    // Small random offset so obstacles don't sit on a visible grid
    const x = LANES[l] + (Math.random() - 0.5) * 0.7;
    spawnObstacle(Math.floor(Math.random() * OBSTACLE_TYPES.length), x, z);
  }

  const n = 5;
  const spacing = 1.6;
  if (Math.random() < 0.3) {
    // Coin arc over an obstacle: rewards jumping
    const x = LANES[blocked[0]];
    for (let i = 0; i < n; i++) {
      const y = 0.6 + 1.3 * Math.sin((Math.PI * i) / (n - 1));
      spawnCoin(x, y, z + (i - (n - 1) / 2) * spacing);
    }
  } else {
    // Winding coin line in a free slot: rewards steering
    const x = LANES[free[Math.floor(Math.random() * free.length)]];
    const phase = Math.random() * 6.28;
    for (let i = 0; i < n; i++) {
      const sx = Math.max(-TRACK_HALF + 0.5, Math.min(TRACK_HALF - 0.5, x + Math.sin(i * 0.9 + phase) * 0.9));
      spawnCoin(sx, 0.6, z - gap / 2 + (i - (n - 1) / 2) * spacing);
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
    state.time += dt;

  // After a landing the craft sinks into the water, then springs back up
  state.dipV += (-110 * state.dip - 12 * state.dipV) * dt;
  state.dip += state.dipV * dt;
  if (state.dip < -0.05) {
    state.dip = -0.05;
    state.dipV = 0;
  }
  // Free steering with momentum: sideways velocity chases the steering input,
  // so the boat eases into turns and drifts a little when you let go.

  const steer = state.phase === "running" ? state.steer : 0;
  // Bends push the craft toward the outside of the turn, so you have to steer into them
  const drift = state.phase === "running" && state.countdown <= 0 ? -state.curve * BEND_DRIFT : 0;
  state.vx +=
    (steer * MAX_LAT_SPEED * mods.steer + drift - state.vx) * (1 - Math.exp(-STEER_RESPONSE * mods.steer * dt));
  state.x += state.vx * dt;
  if (state.x > TRACK_HALF) {
    state.x = TRACK_HALF;
    state.vx = 0;
  } else if (state.x < -TRACK_HALF) {
    state.x = -TRACK_HALF;
    state.vx = 0;
  }
  state.tilt = state.vx * 0.04;

  // Jump physics
  if (state.y > 0 || state.vy > 0) {
    state.vy -= GRAVITY * dt;
    state.y += state.vy * dt;
        if (state.y <= 0) {
      const impact = -state.vy;
      if (state.phase === "running") sfx("splash");
      state.y = 0;
      state.vy = 0;
      if (impact > 3) {
        // Hard landings sink deeper and throw more spray
        state.dip = Math.min(0.34, impact * 0.024);
        state.dipV = 0;
        state.splashAt = state.time;
        state.splashStr = Math.min(1, impact / 12);
        state.splashX = state.x;
        if (splashQueue.length < 4) splashQueue.push({ x: state.x, power: Math.min(1, impact / 12) });
      }
    }
  }

  // Boost eases in and out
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

    // Stepped speed levels, like Subway Surfers: each level is a clear jump up
  const level = Math.floor(state.distance / LEVEL_DISTANCE);
  const target = Math.min(MAX_SPEED, START_SPEED + level * LEVEL_STEP);
  if (level > state.level) {
    state.level = level;
    if (START_SPEED + level * LEVEL_STEP <= MAX_SPEED) {
      state.speedUps += 1;
      sfx("go");
    }
  }
  state.baseSpeed += (target - state.baseSpeed) * (1 - Math.exp(-2 * dt));
    state.speed = state.baseSpeed * mods.speed * (1 + (POWER_SPEED_MULT - 1) * state.boost);
  const step = state.speed * dt;
  state.distance += step;
    // Bends: long gentle curves separated by straights
  state.curveLeft -= step;
  if (state.curveLeft <= 0) {
    if (state.curveTarget === 0) {
      state.curveTarget = (Math.random() < 0.5 ? -1 : 1) * (BEND_MIN + Math.random() * (BEND_MAX - BEND_MIN));
      state.curveLeft = 160 + Math.random() * 140;
    } else {
      state.curveTarget = 0;
      state.curveLeft = 180 + Math.random() * 200;
    }
  }
  state.curve += (state.curveTarget - state.curve) * (1 - Math.exp(-0.8 * dt));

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

  // Power boat: spawn in a random slot
  if (!state.power && !state.boatActive && state.runTime >= state.nextBoatAt) {
    state.boatActive = true;
    state.boatLane = Math.floor(Math.random() * LANES.length);
    state.boatX = LANES[state.boatLane];
    state.boatZ = BOAT_SPAWN_Z;
    state.nextBoatAt = state.runTime + POWER_INTERVAL;
  }

  // Power boat: approach and mount (jump while over it)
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
      state.boatActive = false;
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