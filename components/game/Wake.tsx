"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state, smashQueue } from "@/game/engine";

const POOL = 140;
const dummy = new THREE.Object3D();

interface P {
  life: number;
  max: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
}

const parts: P[] = Array.from({ length: POOL }, () => ({
  life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0.1,
}));
let cursor = 0;

// Ring buffer: the oldest particle is recycled, nothing is allocated
function emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, max: number, size: number) {
  const p = parts[cursor];
  cursor = (cursor + 1) % POOL;
  p.life = p.max = max;
  p.x = x; p.y = y; p.z = z;
  p.vx = vx; p.vy = vy; p.vz = vz;
  p.size = size;
}

export default function Wake() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const wasAirborne = useRef(false);
  const acc = useRef(0);

  useFrame((_, rawDt) => {
    const mesh = ref.current;
    if (!mesh) return;
        if (state.paused) return;
    const dt = Math.min(rawDt, 0.05);
        const running = state.phase === "running" && state.countdown <= 0;
    const airborne = state.y > 0.05;
        while (smashQueue.length) {
      const s = smashQueue.pop()!;
      for (let i = 0; i < 20; i++) {
        emit(
          s.x, 0.6, s.z,
          (Math.random() - 0.5) * 7, 3 + Math.random() * 5,
          state.speed * 0.3 + (Math.random() - 0.5) * 3,
          0.7 + Math.random() * 0.4, 0.18 + Math.random() * 0.14
        );
      }
    }

    // Landing splash
    if (wasAirborne.current && !airborne && running) {
      for (let i = 0; i < 24; i++) {
        const s = i % 2 ? 1 : -1;
        emit(
          state.x + s * 0.3, 0.25, 0.4 + Math.random() * 0.8,
          s * (1.5 + Math.random() * 2.5), 2 + Math.random() * 2.5, state.speed * 0.5,
          0.6 + Math.random() * 0.3, 0.14 + Math.random() * 0.1
        );
      }
    }
    wasAirborne.current = airborne;

    // Continuous wake from the stern
    if (!airborne && state.phase !== "over") {
            acc.current += (running ? 55 + state.speed * 2 : 10) * (1 + state.boost) * dt;
      while (acc.current >= 1) {
        acc.current -= 1;
        const s = Math.random() < 0.5 ? -1 : 1;
        emit(
          state.x + s * (0.4 + state.boost * 0.7), 0.25, 1.1 + state.boost * 2,
          s * (0.6 + Math.random() * 1.2), 0.8 + Math.random() * 1.4,
          running ? state.speed * 0.55 : 0.4,
          0.7 + Math.random() * 0.4, 0.1 + Math.random() * 0.08
        );
      }
    }

    let n = 0;
    for (const p of parts) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= 9 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.1) {
        p.y = 0.1;
        p.vy = 0;
        p.vx *= 0.9;
      }
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.size * (p.life / p.max) + 0.02);
      dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, POOL]} count={0} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 5]} />
      <meshBasicMaterial color="#f2fbff" />
    </instancedMesh>
  );
}