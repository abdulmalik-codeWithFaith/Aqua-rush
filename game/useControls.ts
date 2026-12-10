"use client";

import { useEffect } from "react";
import { jump, moveLane, startRun, state } from "./engine";
import { useGameStore } from "./store";

const SWIPE_THRESHOLD = 28;

export function useControls() {
  useEffect(() => {
    const begin = () => {
      startRun();
      useGameStore.getState().sync();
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
          if (state.phase === "ready") begin();
          else jump();
          break;
        case "Enter":
          if (state.phase !== "running") begin();
          break;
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

    // Fires mid-swipe (not on release) so lane changes feel instant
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
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, []);
}