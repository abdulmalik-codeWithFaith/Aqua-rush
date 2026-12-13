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
  seat: [number, number, number]; // rider position, tune if the rider floats or sinks
}

export const DEFAULT_VEHICLE = "jetski";

export const VEHICLES: Vehicle[] = [
  {
    id: "jetski",
    name: "Starter Jet Ski",
    kind: "Jet ski",
    description: "Balanced and reliable. Everyone starts here.",
    price: 0,
    stats: { speed: 5, handling: 5, jump: 5 },
    seat: [0, 0.45, 0.35],
  },
  {
    id: "reef",
    name: "Reef Hopper",
    kind: "Runabout",
    description: "Slower in a straight line but quick to turn, with a springy bounce over logs.",
    price: 750_000,
    stats: { speed: 4, handling: 7, jump: 6 },
    seat: [0, 0.45, 0.35],
  },
  {
    id: "tide",
    name: "Tide Runner",
    kind: "Speedboat",
    description: "A fast, stable speedboat built for long straight stretches.",
    price: 1_500_000,
    stats: { speed: 6, handling: 5, jump: 5 },
    seat: [0, 0.45, 0.35],
  },
  {
    id: "sunfire",
    name: "Sunfire",
    kind: "Speedboat",
    description: "An all-rounder that is a little better than the starter at everything.",
    price: 2_500_000,
    stats: { speed: 6, handling: 6, jump: 6 },
    seat: [0, 0.45, 0.35],
  },
  {
    id: "hover",
    name: "Hover Glide",
    kind: "Hovercraft",
    description: "Floats over chop and launches high off jumps. Turns well, tops out lower.",
    price: 4_000_000,
    stats: { speed: 5, handling: 6, jump: 7 },
    seat: [0, 0.5, 0.35],
  },
  {
    id: "apex",
    name: "Apex",
    kind: "Racing boat",
    description: "The fastest hull in the garage. It rewards clean lines over sharp turns.",
    price: 6_000_000,
    stats: { speed: 7, handling: 6, jump: 5 },
    seat: [0, 0.45, 0.35],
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