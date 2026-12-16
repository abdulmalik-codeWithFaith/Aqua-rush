"use client";

import { useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import Ocean from "@/components/game/Ocean";
import Scenery from "@/components/game/Scenery";
import EdgeMarkers from "@/components/game/EdgeMarkers";
import PlayerVehicle from "@/components/game/PlayerVehicle";
import Wake from "@/components/game/Wake";
import BendPatcher from "@/components/game/BendPatcher";
import RaceLoop from "./RaceLoop";
import OpponentBoat from "./OpponentBoat";
import { Pads, FinishGate } from "./RaceTrack";
import { COLORS } from "@/game/config";
import { useGameStore } from "@/game/store";
import { loadQuality } from "@/game/storage";
import { loadMuted, unlockAudio } from "@/game/audio";
import { useRace } from "@/lib/race";
import { OPP_COLORS } from "@/lib/raceFrame";
import { TRACK_HALF } from "@/lib/raceSim";
import { Boxes, Shots, Traps, MyShield, Fx } from "./RaceItems";

export default function RaceCanvas() {
  const quality = useGameStore((s) => s.quality);
  const lobby = useRace((s) => s.lobby);
  const myId = useRace((s) => s.myId);
  const mine = lobby?.players.find((p) => p.id === myId)?.vehicle;
  const others = lobby?.players.filter((p) => p.id !== myId) ?? [];

  useEffect(() => {
    useGameStore.getState().setQuality(loadQuality());
    loadMuted();
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("touchstart", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
    };
  }, []);

  return (
    <Canvas dpr={quality === "high" ? [1, 1.75] : [1, 1]} camera={{ position: [0, 3.2, 6.5], fov: 60, near: 0.1, far: 400 }}>
      <color attach="background" args={[COLORS.sky]} />
      <fog attach="fog" args={[COLORS.fog, 60, 220]} />
      <hemisphereLight args={["#cfeaff", "#1b5e73", 0.9]} />
      <directionalLight position={[8, 14, 6]} intensity={2.2} />
      <BendPatcher />
      <RaceLoop />
      <Ocean />
      <Scenery />
      <EdgeMarkers half={TRACK_HALF} />
      <Pads />
      <FinishGate />
            <Boxes />
      <Shots />
      <Traps />
      <MyShield />
      <Fx />
      <PlayerVehicle vehicleId={mine} />
      {others.map((p, i) => (
        <OpponentBoat key={p.id} id={p.id} vehicleId={p.vehicle} color={OPP_COLORS[i % OPP_COLORS.length]} />
      ))}
      <Wake />
    </Canvas>
  );
}