"use client";

import { Coins } from "lucide-react";
import { leaveRace, useRace } from "@/lib/race";

export default function ResultsView() {
  const results = useRace((s) => s.results);
  const myId = useRace((s) => s.myId);

  if (!results) return <p className="mt-8 text-sm text-white/50">Counting the results</p>;

  const mine = results.rows.find((r) => r.id === myId);
  const winner = results.rows[0];

  return (
    <section className="pt-8">
      <p className="text-[10px] tracking-[0.3em] text-white/50">RACE OVER</p>
      <h1 className="mt-1 text-3xl font-semibold">
        {mine?.place === 1 ? "You won" : `${winner?.username ?? "Someone"} wins`}
      </h1>

      <ol className="mt-6 divide-y divide-white/10">
        {results.rows.map((r) => (
          <li key={r.id} className={`flex items-center justify-between gap-3 py-3 ${r.id === myId ? "text-[#f4c430]" : ""}`}>
            <div className="flex min-w-0 items-center gap-4">
              <span className="w-6 text-right text-lg font-semibold tabular-nums">{r.place}</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{r.username}</p>
                <p className="text-[11px] tabular-nums text-white/50">
                  {r.finished && r.time !== null ? `${Math.floor(r.time / 60)}:${(r.time % 60).toFixed(2).padStart(5, "0")}` : "Did not finish"}
                </p>
              </div>
            </div>
            {r.reward > 0 && (
              <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold tabular-nums">
                <Coins size={14} className="text-[#f4c430]" />+{r.reward.toLocaleString("en-US")}
              </span>
            )}
          </li>
        ))}
      </ol>

      {results.humans < 2 && <p className="mt-4 text-xs text-white/50">That was practice, so no coins this time.</p>}
      {mine && results.humans >= 2 && mine.reward === 0 && mine.finished && (
        <p className="mt-4 text-xs text-white/50">No coins this time. You may have reached today&apos;s limit of paid races.</p>
      )}

      <button
        onClick={leaveRace}
        className="mt-8 h-12 w-full rounded-full bg-white text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95"
      >
        BACK TO RACE MENU
      </button>
    </section>
  );
}