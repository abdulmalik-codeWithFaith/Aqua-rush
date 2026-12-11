"use client";

import dynamic from "next/dynamic";
import Hud from "./Hud";
import LoadingScreen from "./LoadingScreen";
import { useControls } from "@/game/useControls";

const GameCanvas = dynamic(() => import("./GameCanvas"), {
  ssr: false,
  loading: () => <LoadingScreen />,
});

export default function GameClient() {
  useControls();
  return (
    <div className="relative h-full w-full touch-none">
      <GameCanvas />
      <Hud />
    </div>
  );
}