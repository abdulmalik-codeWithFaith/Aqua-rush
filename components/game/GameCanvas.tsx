"use client";

import { Canvas } from "@react-three/fiber";
import Ocean from "./Ocean";
import PlayerVehicle from "./PlayerVehicle";
import PowerBoat from "./PowerBoat";
import Obstacles from "./Obstacles";
import Coins from "./Coins";
import Wake from "./Wake";
import Scenery from "./Scenery";
import GameLoop from "./GameLoop";
import { COLORS } from "@/game/config";
import { useGameStore } from "@/game/store";
import EdgeMarkers from "./EdgeMarkers";
import BendPatcher from "./BendPatcher";
import Creature from "./Creature";
export default function GameCanvas() {
  const quality = useGameStore((s) => s.quality);

  return (
    <Canvas
      dpr={quality === "high" ? [1, 1.75] : [1, 1]}
      camera={{ position: [0, 3.2, 6.5], fov: 60, near: 0.1, far: 400 }}
    >
      <color attach="background" args={[COLORS.sky]} />
      <fog attach="fog" args={[COLORS.fog, 60, 220]} />
      <hemisphereLight args={["#cfeaff", "#1b5e73", 0.9]} />
      <directionalLight position={[8, 14, 6]} intensity={2.2} />
      <BendPatcher />
      <GameLoop />
      <Ocean />
      <Scenery />
      <EdgeMarkers />
      <Obstacles />
      <Creature />
      <Coins />
      <PlayerVehicle />
      <PowerBoat />
      <Wake />
    </Canvas>
  );
}