"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state, updateEngine } from "@/game/engine";
import { useGameStore } from "@/game/store";
import { START_SPEED, MAX_SPEED } from "@/game/config";

export default function GameLoop() {
  const timer = useRef(0);
  const lastPhase = useRef(state.phase);
  const look = useRef(new THREE.Vector3(0, 0.8, -6));

  useFrame(({ camera }, delta) => {
    updateEngine(delta);

    // Mirror to the HUD at ~10 Hz, or immediately on a phase change
    timer.current += delta;
    if (timer.current > 0.1 || lastPhase.current !== state.phase) {
      timer.current = 0;
      lastPhase.current = state.phase;
      useGameStore.getState().sync();
    }

    // Chase camera
    const k = 1 - Math.exp(-6 * delta);
    camera.position.x += (state.x * 0.55 - camera.position.x) * k;
    camera.position.y += (3.2 + state.y * 0.35 - camera.position.y) * k;
    camera.position.z = 6.5;

    look.current.x += (state.x * 0.4 - look.current.x) * k;
    camera.lookAt(look.current);

    // Subtle speed-based FOV
    const t = (state.speed - START_SPEED) / (MAX_SPEED - START_SPEED);
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov += (60 + t * 9 - cam.fov) * k;
    cam.updateProjectionMatrix();
  });

  return null;
}