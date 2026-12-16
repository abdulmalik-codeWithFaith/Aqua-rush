"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { resetEngine, state } from "@/game/engine";
import { sfx, updateAudio } from "@/game/audio";
import { curveAt } from "@/lib/raceSim";
import { live, sampleOthers, tickLive } from "@/lib/race";
import { frame } from "@/lib/raceFrame";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Feeds the race into the same scene state the Endless mode uses, so the water, spray,
// scenery and boats all work unchanged. Also runs the chase camera.
export default function RaceLoop() {
  const look = useRef(new THREE.Vector3(0, 0.8, -6));
  const lastCount = useRef(-1);
  const wasBoost = useRef(false);
  const lastBump = useRef(-1e9);

  useEffect(() => {
    resetEngine();
    return () => {
      resetEngine(); // leave a clean state for the Endless mode
      updateAudio("over", 0, false);
      frame.others = [];
    };
  }, []);

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    tickLive(dt);
    frame.others = sampleOthers(performance.now());
    const m = live.me;
    const speed = m.finished ? m.cv : m.speed;
    const boosting = m.boost || m.turbo;

    state.paused = false;
    state.countdown = 0;
    state.phase = live.ph === "racing" ? "running" : "ready";
    state.time += dt;
    state.distance = m.p;
    state.x = m.x;
    state.vx = m.vx;
    state.y = 0;
    state.vy = 0;
    state.dip = 0;
    state.tilt = m.vx * 0.04;
    state.speed = speed;
    state.power = false;
    state.duck = 0;
    state.curve = curveAt(m.p);
    state.boost += ((boosting ? 1 : 0) - state.boost) * (1 - Math.exp(-4 * dt));
    state.spinYaw = m.spun ? Math.sin(state.time * 18) * 0.6 : 0;

    updateAudio(live.ph === "racing" ? "running" : "ready", speed, false);

    // Countdown ticks, the go chime, boost and bump sounds
    if (live.ph === "countdown") {
      const n = Math.ceil(live.cd);
      if (n !== lastCount.current) {
        lastCount.current = n;
        if (n > 0) sfx("tick");
      }
    } else if (live.ph === "racing" && lastCount.current !== 0) {
      lastCount.current = 0;
      sfx("go");
    }
    if (m.boost && !wasBoost.current) sfx("power");
    wasBoost.current = m.boost;
    if (m.bumpAt !== lastBump.current) {
      lastBump.current = m.bumpAt;
      sfx("splash");
    }

    // Chase camera: pulls back and widens on a boost
    const k = 1 - Math.exp(-6 * dt);
    const b = state.boost;
    camera.position.x += (state.x * 0.75 - camera.position.x) * k;
    camera.position.y += (3.2 + b * 0.9 - camera.position.y) * k;
    camera.position.z += (6.5 + b * 2.6 - camera.position.z) * k;

    // Shake when you bump a boat or take a hit
    const now = performance.now();
    const bump = now - m.bumpAt;
    const hit = now - m.hitAt;
    const shake = Math.max(bump < 250 ? (1 - bump / 250) * 0.3 : 0, hit < 350 ? (1 - hit / 350) * 0.5 : 0);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }

    look.current.x += (state.x * 0.6 - look.current.x) * k;
    camera.lookAt(look.current);
    camera.rotateZ(-m.vx * 0.004); // lean into turns

    const cam = camera as THREE.PerspectiveCamera;
    const t = clamp((speed - 20) / 35, 0, 1);
    cam.fov += (60 + t * 9 + b * 10 - cam.fov) * k;
    cam.updateProjectionMatrix();
  });

  return null;
}