"use client";

import { useGameStore } from "@/game/store";
import { startRun } from "@/game/engine";

export default function Hud() {
  const { phase, distance, speed, sync } = useGameStore();

  const begin = () => {
    startRun();
    sync();
  };

  return (
    <div className="pointer-events-none absolute inset-0 select-none text-white">
      {phase === "running" && (
        <div className="flex items-start justify-between p-5">
          <div>
            <div className="text-4xl font-semibold tabular-nums leading-none">
              {distance}
              <span className="ml-1 text-base font-normal text-white/70">m</span>
            </div>
          </div>
          <div className="text-right text-sm tabular-nums text-white/70">
            {speed} km/h
          </div>
        </div>
      )}

      {phase === "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-end gap-4 pb-16">
          <button
            onClick={begin}
            className="pointer-events-auto rounded-full bg-white px-10 py-3 text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95"
          >
            START
          </button>
          <p className="text-xs tracking-wide text-white/80">
            A / D to steer, Space to jump. On mobile, swipe.
          </p>
        </div>
      )}
    </div>
  );
}