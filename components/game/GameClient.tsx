"use client";

import dynamic from "next/dynamic";
import Hud from "./Hud";
import { useControls } from "@/game/useControls";

const GameCanvas = dynamic(() => import("./GameCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#0b2f44] text-sm tracking-widest text-white/70">
      LOADING
    </div>
  ),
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