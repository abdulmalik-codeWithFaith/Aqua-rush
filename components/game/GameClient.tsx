"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import Hud from "./Hud";
import LoadingScreen from "./LoadingScreen";
import { useControls } from "@/game/useControls";
import { preloadModels, useModelProgress } from "@/game/models";
import { useAccount } from "@/lib/accountStore";
const GameCanvas = dynamic(() => import("./GameCanvas"), {
  ssr: false,
  loading: () => <LoadingScreen />,
});

export default function GameClient() {
  useControls();
  const progress = useModelProgress();
  const ready = progress >= 1;

  useEffect(() => {
        useAccount.getState().init();
    preloadModels();
  }, []);

  return (
    <div className="relative h-full w-full touch-none">
      <GameCanvas />
      <Hud />
      {/* Covers the game (and blocks taps) until every model is ready, then fades out */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          ready ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <LoadingScreen progress={progress} />
      </div>
    </div>
  );
}