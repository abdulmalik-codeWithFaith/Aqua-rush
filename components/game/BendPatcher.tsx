"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import { bendUniform, patchBend } from "@/game/bend";

// Feeds the current curve to the shaders and patches any new materials
// (models finish loading at different times, so it re-checks every 20 frames).
export default function BendPatcher() {
  const frame = useRef(0);
  useFrame(({ scene }) => {
    bendUniform.value = state.curve;
    if (frame.current++ % 20 !== 0) return;
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!m) return;
      if (Array.isArray(m)) m.forEach(patchBend);
      else patchBend(m);
    });
  });
  return null;
}