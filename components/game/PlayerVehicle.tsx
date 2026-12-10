"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";

export default function PlayerVehicle() {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    const airborne = state.y > 0.01;
    const bob = airborne ? 0 : Math.sin(t * 2.2) * 0.06;

    ref.current.position.x = state.x;
    ref.current.position.y = 0.15 + bob + state.y;
    ref.current.rotation.z = -state.tilt + Math.sin(t * 1.4) * 0.03;
    ref.current.rotation.x = THREE.MathUtils.clamp(state.vy * 0.025, -0.3, 0.3);
  });

  return (
    <group ref={ref}>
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
    </group>
  );
}