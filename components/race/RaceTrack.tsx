"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import { waveAt } from "@/game/waves";
import { PADS, TRACK_HALF, TRACK_LENGTH } from "@/lib/raceSim";

// Boost pads: glowing plates on the water. They sit where the server says they are.
export function Pads() {
  const refs = useRef<(THREE.Group | null)[]>([]);

  useFrame(() => {
    PADS.forEach((pad, i) => {
      const g = refs.current[i];
      if (!g) return;
      const z = state.distance - pad.p;
      g.visible = z < 6 && z > -200;
      if (!g.visible) return;
      g.position.set(pad.x, waveAt(pad.x, z, state.time, state.distance).h + 0.12, z);
    });
  });

  return (
    <>
      {PADS.map((_, i) => (
        <group
          key={i}
          ref={(g) => {
            refs.current[i] = g;
          }}
          visible={false}
        >
          <mesh>
            <boxGeometry args={[3, 0.06, 6]} />
            <meshStandardMaterial color="#f4c430" emissive="#6a4b00" emissiveIntensity={0.6} roughness={0.5} />
          </mesh>
          {[-1.7, 0, 1.7].map((dz) => (
            <group key={dz} position={[0, 0.05, dz]}>
              <mesh position={[-0.45, 0, 0]} rotation={[0, 0.7, 0]}>
                <boxGeometry args={[1, 0.03, 0.25]} />
                <meshStandardMaterial color="#0b2f44" roughness={0.6} />
              </mesh>
              <mesh position={[0.45, 0, 0]} rotation={[0, -0.7, 0]}>
                <boxGeometry args={[1, 0.03, 0.25]} />
                <meshStandardMaterial color="#0b2f44" roughness={0.6} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </>
  );
}

// The finish: two posts and a checkered banner across the course
export function FinishGate() {
  const ref = useRef<THREE.Group>(null);

  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 32;
    const ctx = c.getContext("2d")!;
    for (let i = 0; i < 32; i++) {
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = (i + j) % 2 === 0 ? "#ffffff" : "#0b2f44";
        ctx.fillRect(i * 8, j * 8, 8, 8);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const z = state.distance - TRACK_LENGTH;
    g.visible = z > -230 && z < 12;
    if (g.visible) g.position.set(0, 0, z);
  });

  const half = TRACK_HALF + 0.6;
  return (
    <group ref={ref} visible={false}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * half, 2.8, 0]}>
          <cylinderGeometry args={[0.22, 0.28, 6.2, 10]} />
          <meshStandardMaterial color="#f2efe6" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 5.4, 0]}>
        <boxGeometry args={[half * 2, 1.2, 0.3]} />
        <meshStandardMaterial map={texture} roughness={0.7} />
      </mesh>
    </group>
  );
}