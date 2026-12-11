"use client";

import { useEffect } from "react";
import { canRestart, jump, moveLane, pause, resume, startRun, state } from "./engine";
import { loadMuted, unlockAudio } from "./audio";
import { loadBest, loadQuality } from "./storage";
import { useGameStore } from "./store";

const SWIPE_THRESHOLD = 28;

export function useControls() {
  useEffect(() => {
    const sync = () => useGameStore.getState().sync();

    // Load after mount so server and client markup match
    state.best = loadBest();
    sync();
    useGameStore.getState().setMuted(loadMuted());
    useGameStore.getState().setQuality(loadQuality());

    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("touchstart", unlock);

    const begin = () => {
      startRun();
      sync();
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      switch (e.code) {
        case "ArrowLeft":
        case "KeyA":
          moveLane(-1);
          break;
        case "ArrowRight":
        case "KeyD":
          moveLane(1);
          break;
        case "ArrowUp":
        case "KeyW":
        case "Space":
          e.preventDefault();
          if (state.phase === "ready" || canRestart()) begin();
          else jump();
          break;
        case "Enter":
          if (state.phase === "ready" || canRestart()) begin();
          break;
        case "Escape":
        case "KeyP":
          if (state.phase === "running") {
            if (state.paused) resume();
            else pause();
            sync();
          }
          break;
      }
    };

    // Pause automatically when the tab or app goes to the background
    const onVisibility = () => {
      if (document.hidden && state.phase === "running" && !state.paused) {
        pause();
        sync();
      }
    };

    let sx = 0;
    let sy = 0;
    let handled = false;

    const onTouchStart = (e: TouchEvent) => {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      handled = false;
    };

    // Fires mid-swipe so lane changes feel instant
    const onTouchMove = (e: TouchEvent) => {
      if (handled) return;
      const dx = e.touches[0].clientX - sx;
      const dy = e.touches[0].clientY - sy;
      if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return;
      handled = true;
      if (Math.abs(dx) > Math.abs(dy)) moveLane(dx > 0 ? 1 : -1);
      else if (dy < 0) jump();
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
}