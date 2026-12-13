// Vehicle catalog. The server reads prices from this file when you buy, so changing
// a price in the browser does nothing. A vehicle's id is also its model key in models.ts.
export interface VehicleStats {
  speed: number; // 1 to 10
  handling: number;
  jump: number;
}

export interface Vehicle {
  id: string;
  name: string;
  kind: string;
  description: string;
  price: number;
  stats: VehicleStats;
  stance: "stand" | "sit"; // standing on a board, or seated in a boat
  seat: [number, number, number]; // rider position, tune if the rider floats or sinks
  baseY: number; // how high the craft sits above the average waterline
  modelY: number; // fine offset for the model inside the craft
}

export const DEFAULT_VEHICLE = "board";

const BOAT = { stance: "sit", baseY: 0.15, modelY: 0.05 } as const;

export const VEHICLES: Vehicle[] = [
  {
    id: "board",
    name: "Wave Board",
    kind: "Water skate",
    description: "Stand and carve. Light, easy to turn, and yours from the start.",
    price: 0,
    stats: { speed: 5, handling: 6, jump: 5 },
    stance: "stand",
    seat: [0, 0.09, 0.1],
    baseY: 0.04,
    modelY: -0.02,
  },
  {
    id: "jetski",
    name: "Jet Ski",
    kind: "Jet ski",
    description: "A proper engine under you. A touch faster, a touch heavier.",
    price: 500_000,
    stats: { speed: 6, handling: 5, jump: 4 },
    seat: [0, 0.45, 0.35],
    ...BOAT,
  },
  {
    id: "reef",
    name: "Reef Hopper",
    kind: "Runabout",
    description: "Slower in a straight line but quick to turn, with a springy bounce over logs.",
    price: 750_000,
    stats: { speed: 4, handling: 7, jump: 6 },
    seat: [0, 0.45, 0.35],
    ...BOAT,
  },
  {
    id: "tide",
    name: "Tide Runner",
    kind: "Speedboat",
    description: "A fast, stable speedboat built for long straight stretches.",
    price: 1_500_000,
    stats: { speed: 6, handling: 5, jump: 5 },
    seat: [0, 0.45, 0.35],
    ...BOAT,
  },
  {
    id: "sunfire",
    name: "Sunfire",
    kind: "Speedboat",
    description: "An all-rounder that is a little better than the starter at everything.",
    price: 2_500_000,
    stats: { speed: 6, handling: 6, jump: 6 },
    seat: [0, 0.45, 0.35],
    ...BOAT,
  },
  {
    id: "hover",
    name: "Hover Glide",
    kind: "Hovercraft",
    description: "Floats over chop and launches high off jumps. Turns well, tops out lower.",
    price: 4_000_000,
    stats: { speed: 5, handling: 6, jump: 7 },
    seat: [0, 0.5, 0.35],
    ...BOAT,
  },
  {
    id: "apex",
    name: "Apex",
    kind: "Racing boat",
    description: "The fastest hull in the garage. It rewards clean lines over sharp turns.",
    price: 6_000_000,
    stats: { speed: 7, handling: 6, jump: 5 },
    seat: [0, 0.45, 0.35],
    ...BOAT,
  },
];

export function getVehicle(id: string | undefined | null): Vehicle {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

// Small on purpose: skill should matter more than price.
// 10 vs 1 changes speed by at most 5%, handling by 15% and jump height by 10%.
export function modsFor(v: Vehicle) {
  return {
    speed: 1 + (v.stats.speed - 5) * 0.01,
    steer: 1 + (v.stats.handling - 5) * 0.03,
    jump: 1 + (v.stats.jump - 5) * 0.02,
  };
}