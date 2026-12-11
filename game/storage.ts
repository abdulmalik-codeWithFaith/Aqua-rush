// TEMPORARY: local-only best distance. Replaced by server-saved scores in Phase 3.
const KEY = "aquarush.bestDistance";
const QKEY = "aquarush.quality";

export type Quality = "high" | "low";

export function loadBest(): number {
  if (typeof window === "undefined") return 0;
  try {
    const v = Number(window.localStorage.getItem(KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

export function saveBest(value: number) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, String(value));
  } catch {
    /* storage unavailable */
  }
}

// Graphics quality is a device preference, so local storage is the right home for it
export function loadQuality(): Quality {
  if (typeof window === "undefined") return "high";
  try {
    return window.localStorage.getItem(QKEY) === "low" ? "low" : "high";
  } catch {
    return "high";
  }
}

export function saveQuality(q: Quality) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QKEY, q);
  } catch {
    /* storage unavailable */
  }
}