"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { chase, creature, state } from "@/game/engine";

// TEMPORARY: a shark built from simple shapes. A real shark or whale GLB can replace it.
// The nose points toward +z, so it faces the player as it drifts in.
function Shark() {
  return (
    <>
      <mesh scale={[0.55, 0.45, 1.7]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color="#51697a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.5, 0.1]} rotation={[-0.35, 0, 0]}>
        <coneGeometry args={[0.28, 0.9, 4]} />
        <meshStandardMaterial color="#3f5565" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.15, -1.65]} rotation={[-0.5, 0, 0]}>
        <coneGeometry args={[0.35, 0.8, 4]} />
        <meshStandardMaterial color="#3f5565" roughness={0.6} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.55, -0.1, 0.5]} rotation={[0, 0, s * 0.6]}>
          <boxGeometry args={[0.7, 0.05, 0.4]} />
          <meshStandardMaterial color="#3f5565" roughness={0.6} />
        </mesh>
      ))}
    </>
  );
}

export default function Creature() {
  const world = useRef<THREE.Group>(null);
  const chaser = useRef<THREE.Group>(null);
  const cx = useRef(0);

  useFrame(({ clock }, rawDt) => {
    const w = world.current;
    const c = chaser.current;
    if (!w || !c) return;
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;

    // Drifting down the course, before anyone touches it
    w.visible = creature.active;
    if (creature.active) {
      w.position.set(creature.x, -0.12 + Math.sin(t * 2 + creature.seed * 6) * 0.05, creature.z);
      w.rotation.y = Math.sin(t * 1.5 + creature.seed * 6.28) * 0.3;
      w.rotation.z = Math.sin(t * 3) * 0.08;
    }

    // Hunting you: only in view when it is close, since the camera sits behind the craft
    const show = chase.active && chase.gap < 7;
    c.visible = show;
    if (show) {
      cx.current += (state.x - cx.current) * (1 - Math.exp(-4 * dt));
      c.position.set(cx.current, -0.1 + Math.sin(t * 5) * 0.06, Math.max(1.6, chase.gap));
      c.rotation.y = Math.PI + Math.sin(t * 4) * 0.1; // nose toward you
    } else {
      cx.current = state.x;
    }
  });

  return (
    <>
      <group ref={world} visible={false}>
        <Shark />
      </group>
      <group ref={chaser} visible={false} scale={1.4}>
        <Shark />
      </group>
    </>
  );
}