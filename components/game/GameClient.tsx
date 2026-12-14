"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import Hud from "./Hud";
import LoadingScreen from "./LoadingScreen";
import { useControls } from "@/game/useControls";
import { preloadModels, useModelProgress } from "@/game/models";
import { useAccount } from "@/lib/accountStore";
import { useGameStore } from "@/game/store";
import { getVehicle, modsFor } from "@/lib/vehicles";
import { setVehicleMods, state } from "@/game/engine";
import { beginRunOnServer, finishRunOnServer } from "@/lib/runSync";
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
    useEffect(() => {
    // Apply the selected vehicle's small stat modifiers to the engine
    const apply = () => setVehicleMods(modsFor(getVehicle(useAccount.getState().profile?.selectedVehicle)));
    apply();
    return useAccount.subscribe(apply);
  }, []);
    useEffect(() => {
    // Tell the server when a run starts and ends, and keep the best distance in step with the account
    let prev = useGameStore.getState().phase;
    const unsubGame = useGameStore.subscribe((s) => {
      if (s.phase === prev) return;
      const from = prev;
      prev = s.phase;
      if (s.phase === "running" && (from === "ready" || from === "over")) beginRunOnServer();
      else if (s.phase === "over")
        void finishRunOnServer(Math.floor(state.distance), state.collected, state.nearMisses, state.smashed);
    });
    
    const unsubAccount = useAccount.subscribe((a) => {
      const best = a.profile?.bestDistance ?? 0;
      if (best > state.best) {
        state.best = best;
        useGameStore.getState().sync();
      }
    });
    return () => {
      unsubGame();
      unsubAccount();
    };
  }, []);
    useEffect(() => {
    const set = () => {
      state.canRevive = useAccount.getState().status === "ready";
    };
    set();
    return useAccount.subscribe(set);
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