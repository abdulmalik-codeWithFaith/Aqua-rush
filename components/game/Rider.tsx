"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";

// TEMPORARY: a rider built from simple shapes.
// Replace with a real character GLB (Kenney or Quaternius characters work well).
// The origin is the seat. The bow points toward -z, so the arms reach forward.
export default function Rider({
  position = [0, 0.45, 0.35],
  scale = 1,
}: {
  position?: [number, number, number];
  scale?: number;
}) {
  const root = useRef<THREE.Group>(null);
  const upper = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!root.current || !upper.current) return;
    const t = clock.elapsedTime;
    const crashed = state.phase === "over";
    const airborne = state.y > 0.05;
    const fast = Math.min(1, Math.max(0, (state.speed - 18) / 37));

    // Leans into turns, crouches forward with speed, tucks in the air
    root.current.rotation.z = crashed ? 0.6 : -state.vx * 0.03;
    upper.current.rotation.x = crashed
      ? 0.7
      : -0.15 - fast * 0.3 - (airborne ? 0.15 : 0) + Math.sin(t * 3) * 0.02;
  });

  return (
    <group ref={root} position={position} scale={scale}>
      {/* legs */}
      <mesh position={[-0.14, 0.12, 0.08]} rotation={[0.7, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.065, 0.5, 8]} />
        <meshStandardMaterial color="#1c2a33" roughness={0.8} />
      </mesh>
      <mesh position={[0.14, 0.12, 0.08]} rotation={[0.7, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.065, 0.5, 8]} />
        <meshStandardMaterial color="#1c2a33" roughness={0.8} />
      </mesh>

      {/* torso, head and arms pivot at the hips */}
      <group ref={upper} position={[0, 0.22, 0]}>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.16, 0.19, 0.55, 10]} />
          <meshStandardMaterial color="#f2a81d" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <sphereGeometry args={[0.15, 12, 10]} />
          <meshStandardMaterial color="#c68a5f" roughness={0.8} />
        </mesh>
        {/* cap and brim */}
        <mesh position={[0, 0.8, 0]} scale={[1, 0.6, 1]}>
          <sphereGeometry args={[0.165, 12, 10]} />
          <meshStandardMaterial color="#e8483a" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.76, -0.17]}>
          <boxGeometry args={[0.22, 0.03, 0.16]} />
          <meshStandardMaterial color="#e8483a" roughness={0.7} />
        </mesh>
        {/* arms reaching the handlebars */}
        <mesh position={[-0.2, 0.42, -0.26]} rotation={[1.22, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.045, 0.6, 8]} />
          <meshStandardMaterial color="#f2a81d" roughness={0.7} />
        </mesh>
        <mesh position={[0.2, 0.42, -0.26]} rotation={[1.22, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.045, 0.6, 8]} />
          <meshStandardMaterial color="#f2a81d" roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}