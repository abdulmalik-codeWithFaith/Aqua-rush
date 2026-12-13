// Daily missions and login rewards. The server uses this file to verify and pay.
export type MissionKind = "single_distance" | "total_distance" | "coins" | "clean" | "runs" | "smash";

export interface MissionDef {
  id: string;
  kind: MissionKind;
  title: string;
  target: number;
  reward: number;
}

export interface RunStats {
  distance: number;
  coins: number; // coins collected in the run
  nearMisses: number; // clean jumps
  smashed: number; // obstacles smashed on the power boat
}

export const LOGIN_REWARDS = [100_000, 150_000, 200_000, 250_000, 300_000, 400_000, 600_000];

// One mission per kind is picked each day, so the three are always different
export const POOL: MissionDef[] = [
  { id: "dist1k", kind: "single_distance", title: "Reach 1,000 m in a single run", target: 1000, reward: 150_000 },
  { id: "dist2500", kind: "single_distance", title: "Reach 2,500 m in a single run", target: 2500, reward: 300_000 },
  { id: "total4k", kind: "total_distance", title: "Travel 4,000 m in total", target: 4000, reward: 150_000 },
  { id: "total8k", kind: "total_distance", title: "Travel 8,000 m in total", target: 8000, reward: 250_000 },
  { id: "coins150", kind: "coins", title: "Collect 150 coins", target: 150, reward: 150_000 },
  { id: "coins300", kind: "coins", title: "Collect 300 coins", target: 300, reward: 250_000 },
  { id: "clean20", kind: "clean", title: "Make 20 clean jumps", target: 20, reward: 150_000 },
  { id: "clean40", kind: "clean", title: "Make 40 clean jumps", target: 40, reward: 250_000 },
  { id: "runs6", kind: "runs", title: "Finish 6 runs", target: 6, reward: 150_000 },
  { id: "smash10", kind: "smash", title: "Smash 10 obstacles on the power boat", target: 10, reward: 200_000 },
];

export function utcDay(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The same three missions for everyone on a given UTC day
export function missionsForDay(day: string): MissionDef[] {
  const rnd = mulberry32(hash(day));
  const pool = [...POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const kinds = new Set<MissionKind>();
  const out: MissionDef[] = [];
  for (const m of pool) {
    if (kinds.has(m.kind)) continue;
    kinds.add(m.kind);
    out.push(m);
    if (out.length === 3) break;
  }
  return out;
}

export function applyRun(
  progress: Record<string, number>,
  missions: MissionDef[],
  run: RunStats
): Record<string, number> {
  const next = { ...progress };
  for (const m of missions) {
    const cur = next[m.id] ?? 0;
    let v = cur;
    switch (m.kind) {
      case "single_distance":
        v = Math.max(cur, run.distance);
        break;
      case "total_distance":
        v = cur + run.distance;
        break;
      case "coins":
        v = cur + run.coins;
        break;
      case "clean":
        v = cur + run.nearMisses;
        break;
      case "runs":
        v = cur + 1;
        break;
      case "smash":
        v = cur + run.smashed;
        break;
    }
    next[m.id] = Math.min(v, m.target);
  }
  return next;
}