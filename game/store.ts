import { create } from "zustand";
import { state, type Phase } from "./engine";

interface HudState {
  phase: Phase;
  distance: number;
  speed: number;
  sync: () => void;
}

export const useGameStore = create<HudState>((set) => ({
  phase: "ready",
  distance: 0,
  speed: 0,
  sync: () =>
    set({
      phase: state.phase,
      distance: Math.floor(state.distance),
      speed: Math.round(state.speed),
    }),
}));