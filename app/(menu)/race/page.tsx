"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useAccount } from "@/lib/accountStore";
import { clearError, createPrivate, joinPrivate, quickMatch, useRace } from "@/lib/race";
import LobbyView from "@/components/race/LobbyView";
import LiveView from "@/components/race/LiveView";
import ResultsView from "@/components/race/ResultsView";

const primary =
  "h-14 w-full rounded-full bg-white text-sm font-semibold tracking-[0.25em] text-[#0b2f44] transition active:scale-95 disabled:opacity-50";
const outline =
  "h-14 w-full rounded-full border border-white/30 text-sm font-semibold tracking-[0.25em] transition active:scale-95 disabled:opacity-50";
const field =
  "h-12 w-full rounded-lg border border-white/20 bg-white/5 px-4 text-center text-sm uppercase tracking-[0.3em] text-white placeholder-white/40 outline-none transition focus:border-white/60";

export default function RacePage() {
  const { status: account } = useAccount();
  const { status, error } = useRace();
  const [code, setCode] = useState("");

  if (account === "signedOut") {
    return (
      <section className="pt-8">
        <h1 className="text-2xl font-semibold tracking-[0.12em]">RACE</h1>
        <p className="mt-4 text-sm text-white/70">Sign in to race other players.</p>
        <Link href="/login" className={`${primary} mt-6 flex items-center justify-center`}>
          SIGN IN
        </Link>
      </section>
    );
  }
  if (account !== "ready") return <p className="pt-8 text-sm text-white/50">Loading</p>;

  if (status === "lobby") return <LobbyView />;
  if (status === "countdown" || status === "racing") return <LiveView />;
  if (status === "finished") return <ResultsView />;
  if (status === "connecting") return <p className="pt-8 text-sm text-white/60">Connecting to the race server</p>;

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length === 5) void joinPrivate(code);
  };

  return (
    <section className="pt-8">
      <h1 className="text-2xl font-semibold tracking-[0.12em]">RACE</h1>
      <p className="mt-2 text-sm leading-relaxed text-white/70">
        Race up to 3 other players over 2,400 m. Catch the boost pads, ride the bends and cross the line first.
      </p>

      {status === "error" && error && (
        <div className="mt-6 rounded-lg border border-[#ff9a8d]/40 p-3 text-sm text-[#ff9a8d]">
          {error}{" "}
          <button onClick={clearError} className="underline underline-offset-4">
            Dismiss
          </button>
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3">
        <button className={primary} onClick={() => void quickMatch()}>
          QUICK MATCH
        </button>
        <button className={outline} onClick={() => void createPrivate()}>
          CREATE PRIVATE ROOM
        </button>
      </div>

      <form onSubmit={join} className="mt-8 flex flex-col gap-3">
        <p className="text-xs font-semibold tracking-[0.3em] text-white/60">JOIN WITH A CODE</p>
        <input
          className={field}
          placeholder="ABCDE"
          maxLength={5}
          autoComplete="off"
          autoCapitalize="characters"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^A-Za-z0-9]/g, ""))}
        />
        <button className={outline} disabled={code.length !== 5}>
          JOIN ROOM
        </button>
      </form>
    </section>
  );
}