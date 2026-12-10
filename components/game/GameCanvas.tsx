"use client";

import { Canvas } from "@react-three/fiber";
import Ocean from "./Ocean";
import PlayerVehicle from "./PlayerVehicle";
import GameLoop from "./GameLoop";
import { COLORS } from "@/game/config";

export default function GameCanvas() {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 3.2, 6.5], fov: 60, near: 0.1, far: 400 }}
    >
      <color attach="background" args={[COLORS.sky]} />
      <fog attach="fog" args={[COLORS.fog, 60, 220]} />
      <hemisphereLight args={["#cfeaff", "#1b5e73", 0.9]} />
      <directionalLight position={[8, 14, 6]} intensity={2.2} />
      <GameLoop />
      <Ocean />
      <PlayerVehicle />
    </Canvas>
  );
}