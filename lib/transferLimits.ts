// Server-side transfer rules. Change them here only.
export const LIMITS = {
  minAmount: 1,
  maxPerTransfer: 1000,
  maxPerDay: 3000,
  cooldownMs: 5_000,
  // Set to 0 while testing with two fresh accounts, then put it back to 24 hours
  minAccountAgeMs: 24 * 60 * 60 * 1000,
};