"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import { useModel } from "@/game/models";
import ModelParts from "./ModelParts";
import Rider from "./Rider";
import { useAccount } from "@/lib/accountStore";
import { getVehicle } from "@/lib/vehicles";
import type { ModelKey } from "@/game/models";

export default function PlayerVehicle() {
  const ref = useRef<THREE.Group>(null);
    const selected = useAccount((s) => s.profile?.selectedVehicle);
  const vehicle = getVehicle(selected);
  const model = useModel(vehicle.id as ModelKey);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.visible = !state.power; // the power boat carries the player
    const t = clock.elapsedTime;
    const crashed = state.phase === "over";
    const airborne = state.y > 0.01;
    const bob = airborne || crashed ? 0 : Math.sin(t * 2.2) * 0.06;

    ref.current.position.x = state.x;
        ref.current.rotation.y = crashed ? 0 : -state.vx * 0.03; // nose points into the turn
    ref.current.position.y = 0.15 + bob + state.y - (crashed ? 0.12 : 0);
    ref.current.rotation.z = -state.tilt + (crashed ? 0.25 : Math.sin(t * 1.4) * 0.03);
    ref.current.rotation.x = crashed
      ? -0.25
      : THREE.MathUtils.clamp(state.vy * 0.025, -0.3, 0.3);
  });

  return (
    <group ref={ref}>
      <Rider position={vehicle.seat} />
      {model ? (
        <group position={[0, 0.05, 0]}>
          <ModelParts model={model} />
        </group>
      ) : (
        <>
          {/* TEMPORARY stand-in, shown until public/models/jetski.glb exists */}
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[0.9, 0.35, 2.4]} />
            <meshStandardMaterial color="#e8483a" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.55, 0.2]}>
            <boxGeometry args={[0.6, 0.3, 0.9]} />
            <meshStandardMaterial color="#f4f1ea" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.8, -0.25]}>
            <boxGeometry args={[0.6, 0.06, 0.06]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        </>
      )}
    </group>
  );
}