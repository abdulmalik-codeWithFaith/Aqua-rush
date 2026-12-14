// Save Me: the price of each continue within one run. The server charges from this file.
export const REVIVE_COSTS = [50_000, 100_000, 200_000];
export const SAVE_TIME = 6; // seconds to decide after a crash

export function reviveCost(revivesUsed: number): number {
  return REVIVE_COSTS[revivesUsed] ?? 0; // 0 means no more continues this run
}