// Five spawn slots across a wider track. The boat steers freely between them.
export const LANES = [-4.8, -2.4, 0, 2.4, 4.8] as const;
export const TRACK_HALF = 6.6; // the boat cannot leave x = +/- this
export const MAX_LAT_SPEED = 11; // sideways metres per second at full steering
export const STEER_RESPONSE = 7; // higher = snappier, lower = more drifty

export const SPEED_RAMP = 0.004;

export const START_SPEED = 18;
export const MAX_SPEED = 55;
export const LEVEL_DISTANCE = 200; // metres per speed level
export const LEVEL_STEP = 3; // speed gained per level

export const GRAVITY = 32;
export const JUMP_VELOCITY = 11;

export const SPAWN_Z = -110;
export const DESPAWN_Z = 10;
export const OBSTACLE_POOL = 32;
export const COIN_POOL = 64;
export const COIN_SCORE = 10;

export const COUNTDOWN = 3;

// Power boat event
export const POWER_FIRST = 60; // seconds of running before the first boat (set to 8 to test)
export const POWER_INTERVAL = 60;
export const POWER_DURATION = 10;
export const POWER_SPEED_MULT = 1.5;
export const POWER_GRACE = 1.5;
export const SMASH_SCORE = 15;
export const BOAT_SPAWN_Z = -90;
export const BOAT_SPEED_FACTOR = 0.7;
export const BOAT_HD = 4.5;

export const PLAYER = { hw: 0.45, hd: 1.0 };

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

// Bends in the course
export const BEND_MIN = 0.0004; // how sharply the world curves (visual and sideways push)
export const BEND_MAX = 0.0009;
export const BEND_DRIFT = 3000; // sideways push per unit of curve