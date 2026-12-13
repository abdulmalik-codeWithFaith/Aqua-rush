"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state, smashQueue, splashQueue } from "@/game/engine";
import { waveAt } from "@/game/waves";

// Two pooled effects: spray droplets (they fly, hang in the air and fall back) and
// foam patches (they float on the water and drift back with it). Nothing is allocated during play.
const DROPS = 320;
const FOAMS = 100;
const dummy = new THREE.Object3D();
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

interface Drop {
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
interface Foam {
  life: number;
  max: number;
  x: number;
  z: number;
  size: number;
  grow: number;
}

const drops: Drop[] = Array.from({ length: DROPS }, () => ({
  life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0.1,
}));
const foams: Foam[] = Array.from({ length: FOAMS }, () => ({ life: 0, max: 1, x: 0, z: 0, size: 0.5, grow: 1 }));
let dCursor = 0;
let fCursor = 0;

// Ring buffers: the oldest particle is recycled
function emitDrop(x: number, y: number, z: number, vx: number, vy: number, vz: number, max: number, size: number) {
  const p = drops[dCursor];
  dCursor = (dCursor + 1) % DROPS;
  p.life = p.max = max;
  p.x = x; p.y = y; p.z = z;
  p.vx = vx; p.vy = vy; p.vz = vz;
  p.size = size;
}
function emitFoam(x: number, z: number, max: number, size: number, grow: number) {
  const f = foams[fCursor];
  fCursor = (fCursor + 1) % FOAMS;
  f.life = f.max = max;
  f.x = x; f.z = z;
  f.size = size;
  f.grow = grow;
}

export default function Wake() {
  const dropRef = useRef<THREE.InstancedMesh>(null);
  const foamRef = useRef<THREE.InstancedMesh>(null);
  const bowAcc = useRef(0);
  const tailAcc = useRef(0);
  const foamAcc = useRef(0);

  const foamGeo = useMemo(() => {
    const g = new THREE.CircleGeometry(1, 14);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  useFrame((_, rawDt) => {
    const dm = dropRef.current;
    const fm = foamRef.current;
    if (!dm || !fm) return;
    if (state.paused) return;
    const dt = Math.min(rawDt, 0.05);
    const running = state.phase === "running" && state.countdown <= 0;
    const airborne = state.y > 0.05;
    const speedN = clamp((state.speed - 18) / 37, 0, 1);

    // Landing: a crown of droplets thrown up and out, plus foam patches on the water
    while (splashQueue.length) {
      const s = splashQueue.pop()!;
      const n = Math.floor(26 + s.power * 60);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const h = rnd(1.2, 4.2) * (0.55 + s.power);
        emitDrop(
          s.x + Math.cos(a) * 0.3, 0.12, 0.1 + Math.sin(a) * 0.8,
          Math.cos(a) * h, rnd(2.5, 7) * (0.5 + s.power * 0.9), Math.sin(a) * h * 0.6,
          rnd(0.7, 1.3), rnd(0.05, 0.13)
        );
      }
      for (let i = 0; i < 10; i++) {
        emitFoam(s.x + rnd(-0.6, 0.6), rnd(-0.5, 1.2), rnd(1.2, 1.9), rnd(0.35, 0.8), rnd(1.4, 2.6));
      }
    }

    // Obstacles smashed by the power boat
    while (smashQueue.length) {
      const s = smashQueue.pop()!;
      for (let i = 0; i < 22; i++) {
        emitDrop(
          s.x, 0.6, s.z,
          rnd(-3.5, 3.5), rnd(3, 8), state.speed * 0.3 + rnd(-1.5, 1.5),
          rnd(0.7, 1.2), rnd(0.07, 0.16)
        );
      }
    }

    if (!airborne && state.phase !== "over") {
      // Bow spray: small droplets thrown out to each side
      bowAcc.current += (running ? 28 + state.speed * 1.4 : 4) * (1 + state.boost) * dt;
      while (bowAcc.current >= 1) {
        bowAcc.current -= 1;
        const s = Math.random() < 0.5 ? -1 : 1;
        emitDrop(
          state.x + s * 0.32, 0.1, rnd(-0.8, -0.2),
          s * rnd(0.8, 2.4), rnd(1.2, 3.2), rnd(-0.5, 0.5),
          rnd(0.35, 0.7), rnd(0.04, 0.09)
        );
      }

      if (running) {
        // Rooster tail behind the craft, higher the faster you go
        tailAcc.current += (14 + speedN * 55) * (1 + state.boost) * dt;
        while (tailAcc.current >= 1) {
          tailAcc.current -= 1;
          const s = Math.random() < 0.5 ? -1 : 1;
          emitDrop(
            state.x + s * 0.12, 0.15, 1.0,
            s * rnd(0, 1.2), rnd(2.2, 3.6 + speedN * 2.4), rnd(0.5, 2.2),
            rnd(0.5, 0.95), rnd(0.06, 0.12)
          );
        }
        // Foam left on the surface
        foamAcc.current += 14 * dt;
        while (foamAcc.current >= 1) {
          foamAcc.current -= 1;
          emitFoam(state.x + rnd(-0.25, 0.25), 1.1, rnd(1.0, 1.6), rnd(0.28, 0.5), rnd(0.8, 1.4));
        }
      }
    }

    // Droplets: gravity pulls them down, and air drag slowly carries them back with the water
    let n = 0;
    for (const p of drops) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= 9.8 * dt;
      p.vz += (state.speed - p.vz) * 1.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.04 && p.vy < 0) {
        p.life = 0;
        continue;
      }
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.size * (0.4 + 0.6 * (p.life / p.max)));
      dummy.updateMatrix();
      dm.setMatrixAt(n++, dummy.matrix);
    }
    dm.count = n;
    dm.instanceMatrix.needsUpdate = true;

    // Foam patches: ride the swells, drift back with the water, spread out, then shrink away
    let m = 0;
    for (const f of foams) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) continue;
      f.z += state.speed * dt;
      const age = 1 - f.life / f.max;
      const s = f.size * (1 + f.grow * age) * Math.min(1, (f.life / f.max) * 3);
      const y = waveAt(f.x, f.z, state.time, state.distance).h + 0.05;
      dummy.position.set(f.x, y, f.z);
      dummy.scale.set(s, 1, s * 1.15);
      dummy.updateMatrix();
      fm.setMatrixAt(m++, dummy.matrix);
    }
    fm.count = m;
    fm.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={dropRef} args={[undefined, undefined, DROPS]} count={0} frustumCulled={false}>
        <sphereGeometry args={[1, 6, 5]} />
        <meshBasicMaterial color="#f4fbff" transparent opacity={0.92} />
      </instancedMesh>
      <instancedMesh ref={foamRef} args={[foamGeo, undefined, FOAMS]} count={0} frustumCulled={false}>
        <meshBasicMaterial color="#ffffff" transparent opacity={0.6} depthWrite={false} />
      </instancedMesh>
    </>
  );
}