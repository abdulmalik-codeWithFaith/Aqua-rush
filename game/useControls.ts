"use client";

import { useEffect } from "react";
import { loadMuted, unlockAudio } from "./audio";
import { loadBest, loadQuality } from "./storage";
import { useGameStore } from "./store";
import { canRestart, duck, jump, pause, resume, setSteer, startRun, state } from "./engine";

const DEAD_ZONE = 8; // px of drag before steering starts
const FULL_STEER = 60; // px of drag (past the dead zone) for full steering
const JUMP_SWIPE = 45; // px upward

export function useControls() {
  useEffect(() => {
    const sync = () => useGameStore.getState().sync();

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

    // Keyboard steering: hold to turn
    const held = { left: false, right: false };
    let touching = false;
    const applyKeys = () => {
      if (touching) return;
      setSteer((held.right ? 1 : 0) - (held.left ? 1 : 0));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      switch (e.code) {
        case "ArrowLeft":
        case "KeyA":
          held.left = true;
          applyKeys();
          break;
        case "ArrowRight":
        case "KeyD":
          held.right = true;
          applyKeys();
          break;
        case "ArrowUp":
        case "KeyW":
        case "Space":
          e.preventDefault();
          if (state.phase === "ready" || canRestart()) begin();
          else jump();
          break;
        case "ArrowDown":
        case "KeyS":
          e.preventDefault();
          duck();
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

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") held.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") held.right = false;
      applyKeys();
    };

    // Losing focus would leave a key stuck down
    const releaseAll = () => {
      held.left = false;
      held.right = false;
      touching = false;
      setSteer(0);
    };

    const onVisibility = () => {
      if (document.hidden) {
        releaseAll();
        if (state.phase === "running" && !state.paused) {
          pause();
          sync();
        }
      }
    };

    // Touch: drag left or right from where you touched to steer, swipe up to jump
    let sx = 0;
    let sy = 0;

    const onTouchStart = (e: TouchEvent) => {
      touching = true;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touching) return;
      const x = e.touches[0].clientX;
      const y = e.touches[0].clientY;
      const dx = x - sx;
      const dy = y - sy;

      if (dy < -JUMP_SWIPE && Math.abs(dy) > Math.abs(dx)) {
        jump();
        sy = y; // allow another jump later in the same touch
        return;
      }

      if (dy > JUMP_SWIPE && Math.abs(dy) > Math.abs(dx)) {
        duck();
        sy = y; // allow another duck later in the same touch
        return;
      }

      const mag = Math.max(0, Math.abs(dx) - DEAD_ZONE) / FULL_STEER;
      setSteer(Math.sign(dx) * Math.min(1, mag));
    };

    const onTouchEnd = () => {
      touching = false;
      applyKeys();
      if (!held.left && !held.right) setSteer(0);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseAll);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseAll);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
}