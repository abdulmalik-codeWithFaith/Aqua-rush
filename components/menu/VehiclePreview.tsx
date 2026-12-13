"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useModel, type ModelKey } from "@/game/models";
import ModelParts from "@/components/game/ModelParts";

function Spinner({ modelKey }: { modelKey: ModelKey }) {
  const ref = useRef<THREE.Group>(null);
  const model = useModel(modelKey);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.6;
  });
  return <group ref={ref}>{model && <ModelParts model={model} />}</group>;
}

export default function VehiclePreview({ modelKey }: { modelKey: ModelKey }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [3.6, 2.2, 4.6], fov: 35 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.5, 0)}
    >
      <hemisphereLight args={["#cfeaff", "#1b5e73", 1.1]} />
      <directionalLight position={[5, 8, 4]} intensity={2} />
      <Spinner key={modelKey} modelKey={modelKey} />
    </Canvas>
  );
}