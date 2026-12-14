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


export const COLORS = {
  sky: "#a8d4e6",
  fog: "#a8d4e6",
};

// Bends in the course
export const BEND_MIN = 0.0004; // how sharply the world curves (visual and sideways push)
export const BEND_MAX = 0.0009;
export const BEND_DRIFT = 3000; // sideways push per unit of curve

export interface ObstacleDef {
  name: string;
  hw: number; // half width
  hd: number; // half depth
  h: number; // top of the obstacle. Anything under ~2.3 can be jumped.
  low?: number; // underside height: set for gates you must duck under
}

export const OBSTACLE_TYPES: ObstacleDef[] = [
  { name: "log", hw: 0.9, hd: 0.35, h: 0.6 }, // jump over
  { name: "rock", hw: 1.2, hd: 1.15, h: 2.6 }, // too tall to jump: steer around
  { name: "barrel", hw: 0.42, hd: 0.42, h: 0.9 }, // jump over
  { name: "buoy", hw: 0.4, hd: 0.4, h: 1.3 }, // jump over
  { name: "gate", hw: 1.25, hd: 0.3, h: 2.6, low: 0.9 }, // duck under
];

// Ducking
export const STAND_H = 1.7; // rider height standing
export const DUCK_H = 0.7; // rider height ducking
export const DUCK_TIME = 0.8; // seconds a duck lasts
export const GATE_FIRST = 150; // metres before gates appear (set to 0 to test)

// Shark chase
export const CREATURE_FIRST = 600; // metres before the first shark (set to 50 to test)
export const CHASE_START_GAP = 14; // metres between you and the shark when it starts
export const CHASE_SPEED_MULT = 1.03; // shark speed relative to yours when it starts
export const CHASE_SPEED_ADD = 0.4;
export const CHASE_ESCAPE = 30; // gap at which it gives up
export const CHASE_CLEAN_BONUS = 1.5; // metres gained for each clean dodge