"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import { waveAt } from "@/game/waves";
import { useModel, type ModelKey } from "@/game/models";
import { getVehicle } from "@/lib/vehicles";
import { frame } from "@/lib/raceFrame";
import ModelParts from "@/components/game/ModelParts";
import Rider, { type RiderSrc } from "@/components/game/Rider";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Another racer. Position comes from the server (smoothed in lib/race.ts); lean, speed and
// rider pose are worked out from how the boat is actually moving.
export default function OpponentBoat({ id, vehicleId, color }: { id: string; vehicleId: string; color: string }) {
  const ref = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.Mesh>(null);
  const bubble = useRef<THREE.Mesh>(null);
  const vehicle = getVehicle(vehicleId);
  const model = useModel(vehicle.id as ModelKey);
  const src = useMemo<RiderSrc>(() => ({ speed: 36, vx: 0, y: 0, vy: 0, dip: 0, duck: 0 }), []);
  const prev = useRef({ x: 0, p: 0, init: false, vx: 0, spd: 36 });

  useFrame(({ clock }, rawDt) => {
    const g = ref.current;
    if (!g) return;
    const o = frame.others.find((q) => q.id === id);
    if (!o) {
      g.visible = false;
      prev.current.init = false;
      return;
    }
    const dt = Math.max(0.001, Math.min(rawDt, 0.05));
    const t = clock.elapsedTime;
    const pv = prev.current;
    if (!pv.init) {
      pv.x = o.x;
      pv.p = o.p;
      pv.init = true;
    }
    pv.vx += (clamp((o.x - pv.x) / dt, -14, 14) - pv.vx) * (1 - Math.exp(-8 * dt));
    pv.spd += (clamp((o.p - pv.p) / dt, 0, 80) - pv.spd) * (1 - Math.exp(-5 * dt));
    pv.x = o.x;
    pv.p = o.p;
    src.vx = pv.vx;
    src.speed = pv.spd;

    // Ahead of you is negative z; behind you is positive z (the camera sits at z 6.5)
    const relZ = state.distance - o.p;
    g.visible = relZ < 5 && relZ > -230;
    if (!g.visible) return;

    const w = waveAt(o.x, relZ, state.time, state.distance);
    g.position.set(o.x, vehicle.baseY + w.h * 0.9, relZ);
    const wobble = o.spun ? Math.sin(t * 18) * 0.6 : 0; // spun out by a water trap
    g.rotation.set(-Math.atan(w.gz) * 0.8, -pv.vx * 0.03 + wobble, Math.atan(w.gx) * 0.8 - pv.vx * 0.04);

    if (bubble.current) bubble.current.visible = o.shield;
    if (beacon.current) {
      beacon.current.rotation.y = t * 2;
      beacon.current.position.y = 2.7 + Math.sin(t * 3) * 0.08;
    }
  });

  return (
    <group ref={ref} visible={false}>
      {model ? (
        <group position={[0, vehicle.modelY, 0]}>
          <ModelParts model={model} />
        </group>
      ) : (
        <mesh position={[0, 0.25, 0]}>
          <boxGeometry args={[0.9, 0.35, 2.4]} />
          <meshStandardMaterial color="#e8483a" roughness={0.35} />
        </mesh>
      )}
      <Rider src={src} stance={vehicle.stance} position={vehicle.seat} />
      <mesh ref={bubble} visible={false} position={[0, 0.8, 0]} scale={[1, 0.8, 1.5]}>
        <sphereGeometry args={[1.5, 18, 14]} />
        <meshBasicMaterial color="#7fe3ff" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <mesh ref={beacon} position={[0, 2.7, 0]}>
        <octahedronGeometry args={[0.22]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}