// Run payout. Server only. Prices live in vehicles.ts.
export const COIN_VALUE = 500; // coins paid per coin collected in a run
export const METRE_REWARD = 50; // coins paid per metre travelled

// Most coins a player can earn from runs in one UTC day. Raise it if honest players hit it.
// For testing, set it to something small like 100_000, then put it back.
export const DAILY_EARN_CAP = 4_000_000;

export function runReward(distance: number, coinsCollected: number): number {
  return coinsCollected * COIN_VALUE + distance * METRE_REWARD;
}