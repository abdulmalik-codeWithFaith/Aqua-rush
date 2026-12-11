import { create } from "zustand";
import { state, getScore, type Phase } from "./engine";
import { applyMuted } from "./audio";
import { saveQuality, type Quality } from "./storage";

interface HudState {
  phase: Phase;
  distance: number;
  speed: number;
  coins: number;
  score: number;
  best: number;
  newBest: boolean;
  nearMisses: number;
  power: boolean;
  powerLeft: number;
  boatIncoming: boolean;
  paused: boolean;
  countdown: number;
  muted: boolean;
  quality: Quality;
  setMuted: (m: boolean) => void;
  setQuality: (q: Quality) => void;
  sync: () => void;
  speedUps: number;
  
}

export const useGameStore = create<HudState>((set) => ({
  phase: "ready",
  distance: 0,
  speed: 0,
  coins: 0,
  score: 0,
  best: 0,
  newBest: false,
  nearMisses: 0,
  power: false,
  powerLeft: 0,
  boatIncoming: false,
  paused: false,
  countdown: 0,
  muted: false,
  quality: "high",
  speedUps: 0,
  setMuted: (m) => {
    applyMuted(m);
    set({ muted: m });
  },
  setQuality: (q) => {
    saveQuality(q);
    set({ quality: q });
  },
  sync: () =>
    set({
      phase: state.phase,
      distance: Math.floor(state.distance),
      speed: Math.round(state.speed),
      coins: state.collected,
      score: getScore(),
      best: state.best,
      newBest: state.newBest,
      nearMisses: state.nearMisses,
      power: state.power,
      powerLeft: Math.max(0, state.powerLeft),
      boatIncoming: state.boatActive,
      paused: state.paused,
      countdown: Math.ceil(state.countdown),
      speedUps: state.speedUps,
    }),
}));