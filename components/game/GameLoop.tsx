"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state, updateEngine } from "@/game/engine";
import { useGameStore } from "@/game/store";
import { updateAudio } from "@/game/audio";
import { START_SPEED, MAX_SPEED } from "@/game/config";

export default function GameLoop() {
  const timer = useRef(0);
  const lastPhase = useRef(state.phase);
  const look = useRef(new THREE.Vector3(0, 0.8, -6));

  useFrame(({ camera }, delta) => {
    updateEngine(delta);
        updateAudio(
      state.paused || state.countdown > 0 ? "ready" : state.phase,
      state.speed,
      state.y > 0.05
    );

    timer.current += delta;
    if (timer.current > 0.1 || lastPhase.current !== state.phase) {
      timer.current = 0;
      lastPhase.current = state.phase;
      useGameStore.getState().sync();
    }

    // Chase camera: pulls back and rises with the power boat
    const k = 1 - Math.exp(-6 * delta);
    const b = state.boost;
        camera.position.x += (state.x * 0.75 - camera.position.x) * k;
    camera.position.y += (3.2 + state.y * 0.35 + b * 0.9 - camera.position.y) * k;
    camera.position.z += (6.5 + b * 2.6 - camera.position.z) * k;

    // Engine rumble while powered
    if (b > 0.05) {
      camera.position.x += (Math.random() - 0.5) * 0.05 * b;
      camera.position.y += (Math.random() - 0.5) * 0.05 * b;
    }

    // Crash shake
    const since = performance.now() - state.overAt;
  if ((state.phase === "over" || state.phase === "saveme") && since < 450) {
      const a = (1 - since / 450) * 0.3;
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
    }
        const lunge = performance.now() - state.lungeAt;
    if (lunge < 300) {
      const a = (1 - lunge / 300) * 0.25;
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
    }

        look.current.x += (state.x * 0.6 - look.current.x) * k;
    camera.lookAt(look.current);
        // Lean the horizon into turns, like a driving game
    camera.rotateZ(-state.vx * 0.004);

    // FOV widens with speed, and more with the boat
    const t = Math.min(1, (state.speed - START_SPEED) / (MAX_SPEED - START_SPEED));
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov += (60 + Math.max(0, t) * 9 + b * 10 - cam.fov) * k;
    cam.updateProjectionMatrix();
  });

  return null;
}