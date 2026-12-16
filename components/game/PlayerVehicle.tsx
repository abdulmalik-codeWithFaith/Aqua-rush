"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import { waveAt } from "@/game/waves";
import { useModel, type ModelKey } from "@/game/models";
import { useAccount } from "@/lib/accountStore";
import { getVehicle } from "@/lib/vehicles";
import ModelParts from "./ModelParts";
import Rider from "./Rider";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default function PlayerVehicle({ vehicleId }: { vehicleId?: string }) {
  const ref = useRef<THREE.Group>(null);
  const selected = useAccount((s) => s.profile?.selectedVehicle);
    const vehicle = getVehicle(vehicleId ?? selected);
  const model = useModel(vehicle.id as ModelKey);

  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    g.visible = !state.power; // the power boat carries the player
    const crashed = state.phase === "over" || state.phase === "saveme";

    // Ride the real swells: height and tilt come from the same waves the water draws
    const w = waveAt(state.x, 0, state.time, state.distance);
    const ride = 1 - Math.min(1, state.y * 3); // 1 on the water, 0 in the air

    g.position.x = state.x;
    g.position.y = vehicle.baseY + w.h * 0.9 * ride + state.y - state.dip - (crashed ? 0.1 : 0);
    g.rotation.y = (crashed ? 0 : -state.vx * 0.03) + state.spinYaw; // nose points into the turn
    g.rotation.z = -state.tilt + (crashed ? 0.25 : 0) + Math.atan(w.gx) * 0.8 * ride;
    // Nose up when rising, down when falling, down on the back of a swell, and down as it sinks in
    g.rotation.x =
      (crashed ? -0.25 : clamp(state.vy * 0.025, -0.3, 0.3)) - Math.atan(w.gz) * 0.8 * ride - state.dip * 1.1;
  });

  return (
    <group ref={ref}>
      {model ? (
        <group position={[0, vehicle.modelY, 0]}>
          <ModelParts model={model} />
        </group>
      ) : (
        <>
          {/* TEMPORARY stand-in, shown until the vehicle's GLB file exists */}
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[0.9, 0.35, 2.4]} />
            <meshStandardMaterial color="#e8483a" roughness={0.35} />
          </mesh>
        </>
      )}
      <Rider stance={vehicle.stance} position={vehicle.seat} />
    </group>
  );
}