export const LANES = [-2.4, 0, 2.4] as const;
export const START_SPEED = 14;
export const MAX_SPEED = 38;
export const SPEED_RAMP = 0.004;

export const GRAVITY = 32;
export const JUMP_VELOCITY = 11;
export const LANE_SMOOTHING = 14;

export const SPAWN_Z = -110;
export const DESPAWN_Z = 10;
export const OBSTACLE_POOL = 24;
export const COIN_POOL = 64;
export const COIN_SCORE = 10;

// Power boat event
export const POWER_FIRST = 60; // seconds of running before the first boat (set to 8 to test)
export const POWER_INTERVAL = 60; // seconds between boats
export const POWER_DURATION = 10;
export const POWER_SPEED_MULT = 1.5;
export const POWER_GRACE = 1.5; // seconds of safety after the boat leaves
export const SMASH_SCORE = 15;
export const BOAT_SPAWN_Z = -90;
export const BOAT_SPEED_FACTOR = 0.7; // boat approaches slower than the world, so there is time to jump
export const BOAT_HD = 4.5; // mount zone half-length

export const PLAYER = { hw: 0.45, hd: 1.0 };

export const COUNTDOWN = 3; // seconds before a run starts, and after resuming from pause

export const OBSTACLE_TYPES = [
  { name: "log", hw: 0.9, hd: 0.35, h: 0.6 },
  { name: "rock", hw: 0.75, hd: 0.75, h: 1.1 },
  { name: "barrel", hw: 0.42, hd: 0.42, h: 0.9 },
  { name: "buoy", hw: 0.4, hd: 0.4, h: 1.3 },
] as const;

export const COLORS = {
  sky: "#a8d4e6",
  fog: "#a8d4e6",
};