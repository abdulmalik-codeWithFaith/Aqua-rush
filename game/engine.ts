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
  STAND_H,
  DUCK_H,
  DUCK_TIME,
  GATE_FIRST,
  CHASE_START_GAP,
  CHASE_SPEED_MULT,
  CHASE_SPEED_ADD,
  CHASE_ESCAPE,
  CHASE_CLEAN_BONUS,
  CREATURE_FIRST,
} from "./config";
import { saveBest } from "./storage";
import { sfx } from "./audio";
import { SAVE_TIME, reviveCost } from "../lib/revive";

export type Phase = "ready" | "running" | "saveme" | "over";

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

// Fixed pools: nothing is allocated during play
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

// Smash positions and landings, drained by the spray effect each frame
export const smashQueue: { x: number; z: number }[] = [];
export const splashQueue: { x: number; power: number }[] = [];

// The shark: first it drifts down the course (creature), then, once touched, it hunts you (chase)
export const creature = { active: false, baseX: 0, x: 0, z: 0, seed: 0 };
export const chase = { active: false, gap: 0, speed: 0, lungeAt: 0 };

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
  vx: 0,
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
  overAt: 0, // when the crash happened
  endAt: 0, // when the results screen appeared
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
  // speed levels
  level: 0,
  baseSpeed: START_SPEED,
  speedUps: 0,
  // water and bends
  time: 0,
  dip: 0,
  dipV: 0,
  splashAt: -10,
  splashStr: 0,
  splashX: 0,
  curve: 0,
  curveTarget: 0,
  curveLeft: 200,
  // ducking
  duck: 0, // 0 to 1, smoothed, used by the rider
  duckT: 0, // seconds of duck remaining
  spinYaw: 0, // wobble added when a racer is spun out (used in races)
  // Save Me
  revives: 0,
  canRevive: false, // set from the account: only signed-in players have a wallet
  saveLeft: 0,
  saveHold: false,
  // shark
  lungeAt: -1e9,
  escapes: 0,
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
  state.endAt = 0;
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
  state.spinYaw = 0;
  state.duckT = 0;
  state.revives = 0;
  state.saveLeft = 0;
  state.saveHold = false;
  state.lungeAt = -1e9;
  state.escapes = 0;
  smashQueue.length = 0;
  splashQueue.length = 0;
  creature.active = false;
  chase.active = false;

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
  return state.phase === "over" && performance.now() - state.endAt > 600;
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

// Slide under low gates. In the air it also drops you back to the water fast.
export function duck() {
  if (state.phase !== "running" || state.paused || state.countdown > 0) return;
  if (state.duckT <= 0) sfx("duck");
  state.duckT = DUCK_TIME;
  if (state.y > 0.05) state.vy = Math.min(state.vy, -14);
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

// The run is really over: results screen, and the best distance is recorded
function endRun() {
  state.phase = "over";
  state.endAt = performance.now();
  const d = Math.floor(state.distance);
  if (d > state.best) {
    state.best = d;
    state.newBest = true;
    saveBest(d);
  }
}

// A crash: offer Save Me if the player can pay, otherwise end the run straight away
function gameOver() {
  sfx("crash");
  state.speed = 0;
  state.overAt = performance.now();
  chase.active = false;
  if (state.canRevive && reviveCost(state.revives) > 0) {
    state.phase = "saveme";
    state.saveLeft = SAVE_TIME;
    state.saveHold = false;
  } else {
    endRun();
  }
}

export function declineRevive() {
  if (state.phase === "saveme") endRun();
}

// Pauses the Save Me countdown while the server takes payment
export function holdSave(hold: boolean) {
  state.saveHold = hold;
}

// Called after the server has charged the coins
export function reviveRun() {
  if (state.phase !== "saveme") return;
  state.revives += 1;
  state.phase = "running";
  state.countdown = 2;
  state.grace = 3; // a few seconds of protection after the countdown
  for (const o of obstacles) if (o.active && o.z > -45) o.active = false;
  creature.active = false;
  chase.active = false;
  state.y = 0;
  state.vy = 0;
  state.vx = 0;
  state.duckT = 0;
  sfx("tick");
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

// 0 log, 1 rock (steer around), 2 barrel, 3 buoy, 4 gate (duck under)
function pickType(): number {
  if (state.distance > GATE_FIRST && Math.random() < 0.22) return 4;
  const s = Math.random();
  return s < 0.3 ? 0 : s < 0.52 ? 2 : s < 0.72 ? 3 : 1;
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

  let firstType = -1;
  let firstX = 0;
  blocked.forEach((l, k) => {
    // Keep the incoming boat's slot clear so obstacles don't pass through it
    if (state.boatActive && l === state.boatLane) return;
    const type = pickType();
    // Small random offset so obstacles don't sit on a visible grid
    const x = LANES[l] + (Math.random() - 0.5) * 0.7;
    spawnObstacle(type, x, z);
    if (k === 0) {
      firstType = type;
      firstX = x;
    }
  });

  // A shark sometimes patrols a free slot (never while one is already active)
  if (
    state.distance > CREATURE_FIRST &&
    !chase.active &&
    !creature.active &&
    free.length > 0 &&
    Math.random() < 0.12
  ) {
    const l = free[Math.floor(Math.random() * free.length)];
    creature.active = true;
    creature.baseX = LANES[l];
    creature.x = LANES[l];
    creature.z = z;
    creature.seed = Math.random();
  }

  const n = 5;
  const spacing = 1.6;
  const jumpable = firstType === 0 || firstType === 2 || firstType === 3;
  if (firstType === 4) {
    // Coins run low through the gate: duck to collect them
    for (let i = 0; i < n; i++) spawnCoin(firstX, 0.5, z + (i - (n - 1) / 2) * spacing);
  } else if (jumpable && Math.random() < 0.3) {
    // Coin arc over an obstacle you can jump
    for (let i = 0; i < n; i++) {
      const y = 0.6 + 1.3 * Math.sin((Math.PI * i) / (n - 1));
      spawnCoin(firstX, y, z + (i - (n - 1) / 2) * spacing);
    }
  } else if (free.length > 0) {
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

function startChase() {
  creature.active = false;
  chase.active = true;
  chase.gap = CHASE_START_GAP;
  // Fixed when it starts: a little faster than you, so only a speed-up or a clean dodge helps
  chase.speed = state.baseSpeed * CHASE_SPEED_MULT + CHASE_SPEED_ADD;
  chase.lungeAt = state.time + 1.2;
  sfx("alarm");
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

  // Ducking: the timer runs down, and `duck` eases toward 1 or 0 for the rider
  if (state.phase !== "running") state.duckT = 0;
  else if (state.duckT > 0) state.duckT -= dt;
  state.duck += ((state.duckT > 0 ? 1 : 0) - state.duck) * (1 - Math.exp(-16 * dt));

  // Boost eases in and out
  state.boost += ((state.power ? 1 : 0) - state.boost) * (1 - Math.exp(-4 * dt));

  // Save Me countdown (it stops while the server takes payment)
  if (state.phase === "saveme") {
    if (!state.saveHold) {
      state.saveLeft -= dt;
      if (state.saveLeft <= 0) endRun();
    }
    return;
  }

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

  // Stepped speed levels: each level is a clear jump up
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
    if (Math.abs(state.boatZ) < BOAT_HD && Math.abs(state.boatX - state.x) < 1.5 && state.y > 0.2) {
      state.boatActive = false;
      state.power = true;
      state.powerLeft = POWER_DURATION;
      sfx("power");
    } else if (state.boatZ > DESPAWN_Z) {
      state.boatActive = false;
    }
  }

  // Shark: it drifts down the course. Touching it starts a chase. Jumping over it is safe.
  if (creature.active) {
    creature.z += step;
    creature.x = creature.baseX + Math.sin(state.time * 1.5 + creature.seed * 6.28) * 0.7;
    if (creature.z > DESPAWN_Z) {
      creature.active = false;
    } else if (
      Math.abs(creature.z) < 1.4 &&
      Math.abs(creature.x - state.x) < 1.2 &&
      state.y < 0.8 &&
      !state.power &&
      state.grace <= 0
    ) {
      startChase();
    }
  }

  // Shark chase: the gap shrinks while the shark is faster than you, and grows when you are faster
  if (chase.active) {
    chase.gap += (state.speed - chase.speed) * dt;
    if (state.time >= chase.lungeAt && chase.gap < 16 && !state.power && state.grace <= 0) {
      // It lunges: shoves your boat sideways and gains ground
      state.vx += (Math.random() < 0.5 ? -1 : 1) * 7;
      chase.gap -= 0.8;
      chase.lungeAt = state.time + 1.4 + Math.random();
      state.lungeAt = performance.now();
      sfx("splash");
    }
    if (chase.gap >= CHASE_ESCAPE) {
      chase.active = false;
      state.escapes += 1;
      sfx("go");
    } else if (chase.gap <= 0) {
      if (state.power || state.grace > 0) {
        chase.gap = 0.5; // the shield keeps it off you
      } else {
        chase.active = false;
        gameOver();
        return;
      }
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
    if (overZ && overX) {
      // Gates block anything above their underside, so you must be ducking (and on the water).
      // Everything else blocks anything below its top, so you must be above it.
      const top = state.y + (state.duckT > 0 ? DUCK_H : STAND_H);
      const hit = t.low !== undefined ? top > t.low && state.y < t.h - 0.1 : state.y < t.h - 0.1;
      if (hit) {
        gameOver();
        return;
      }
      // Cleared it: bonus, once per obstacle, and the shark falls back a little
      if (!o.passed) {
        o.passed = true;
        state.nearMisses += 1;
        sfx("near");
        if (chase.active) chase.gap += CHASE_CLEAN_BONUS;
      }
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