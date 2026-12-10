import {
  LANES,
  START_SPEED,
  MAX_SPEED,
  SPEED_RAMP,
  GRAVITY,
  JUMP_VELOCITY,
  LANE_SMOOTHING,
} from "./config";

export type Phase = "ready" | "running" | "over";

export const state = {
  phase: "ready" as Phase,
  lane: 1,
  x: 0,
  y: 0,
  vy: 0,
  tilt: 0,
  speed: START_SPEED,
  distance: 0,
};

export function resetEngine() {
  state.phase = "ready";
  state.lane = 1;
  state.x = 0;
  state.y = 0;
  state.vy = 0;
  state.tilt = 0;
  state.speed = START_SPEED;
  state.distance = 0;
}

export function startRun() {
  resetEngine();
  state.phase = "running";
}

export function moveLane(dir: -1 | 1) {
  if (state.phase !== "running") return;
  state.lane = Math.max(0, Math.min(LANES.length - 1, state.lane + dir));
}

export function jump() {
  if (state.phase !== "running") return;
  if (state.y <= 0.001) state.vy = JUMP_VELOCITY;
}

export function updateEngine(rawDt: number) {
  const dt = Math.min(rawDt, 0.05);

  // Lane smoothing and banking (runs in every phase so the idle boat feels alive)
  const target = LANES[state.lane];
  const diff = target - state.x;
  state.x += diff * (1 - Math.exp(-LANE_SMOOTHING * dt));
  state.tilt = diff * 0.22;

  // Jump physics
  if (state.y > 0 || state.vy > 0) {
    state.vy -= GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      state.y = 0;
      state.vy = 0;
    }
  }

  if (state.phase !== "running") return;

  state.speed = Math.min(MAX_SPEED, START_SPEED + state.distance * SPEED_RAMP);
  state.distance += state.speed * dt;
}