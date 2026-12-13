"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Coins } from "lucide-react";
import { useAccount } from "@/lib/accountStore";
import { VEHICLES } from "@/lib/vehicles";
import { buyVehicle, selectVehicle } from "@/lib/garageApi";
import type { ModelKey } from "@/game/models";

const VehiclePreview = dynamic(() => import("@/components/menu/VehiclePreview"), {
  ssr: false,
  loading: () => <div className="h-full w-full" />,
});

const primary =
  "h-12 w-full rounded-full bg-white text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95 disabled:opacity-50";
const ghost =
  "h-12 w-full rounded-full border border-white/30 text-sm font-semibold tracking-[0.2em] transition active:scale-95 disabled:opacity-50";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex justify-between text-[10px] tracking-[0.25em] text-white/60">
        <span>{label}</span>
        <span className="tabular-nums">{value}/10</span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/15">
        <div className="h-full bg-white" style={{ width: `${value * 10}%` }} />
      </div>
    </div>
  );
}

export default function GaragePage() {
  const { status, profile } = useAccount();
  const [i, setI] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const v = VEHICLES[i];
  const owned = profile ? profile.owned.includes(v.id) : v.price === 0;
  const selected = profile?.selectedVehicle === v.id;
  const short = profile ? v.price - profile.coins : v.price;

  const go = (d: number) => {
    setI((i + d + VEHICLES.length) % VEHICLES.length);
    setConfirming(false);
    setMsg(null);
    setErr(null);
  };

  const buy = async () => {
    setBusy(true);
    setErr(null);
    const r = await buyVehicle(v.id);
    setBusy(false);
    setConfirming(false);
    if (r.ok) setMsg(`${v.name} unlocked and selected.`);
    else setErr(r.message);
  };

  const choose = async () => {
    setBusy(true);
    setErr(null);
    const r = await selectVehicle(v.id);
    setBusy(false);
    if (r.ok) setMsg(`${v.name} selected.`);
    else setErr(r.message);
  };

  return (
    <section className="pt-6">
      <h1 className="text-2xl font-semibold tracking-[0.12em]">GARAGE</h1>

      <div className="relative mt-4 h-64">
        <VehiclePreview modelKey={v.id as ModelKey} />
        <button
          aria-label="Previous vehicle"
          onClick={() => go(-1)}
          className="absolute left-0 top-1/2 -translate-y-1/2 rounded-full p-3 text-white/80 transition active:scale-90"
        >
          <ChevronLeft size={26} />
        </button>
        <button
          aria-label="Next vehicle"
          onClick={() => go(1)}
          className="absolute right-0 top-1/2 -translate-y-1/2 rounded-full p-3 text-white/80 transition active:scale-90"
        >
          <ChevronRight size={26} />
        </button>
      </div>

      <div className="mt-2 flex justify-center gap-2">
        {VEHICLES.map((x, k) => (
          <span key={x.id} className={`h-1.5 w-1.5 rounded-full ${k === i ? "bg-white" : "bg-white/25"}`} />
        ))}
      </div>

      <p className="mt-5 text-[10px] tracking-[0.3em] text-white/50">{v.kind.toUpperCase()}</p>
      <h2 className="mt-1 text-2xl font-semibold">{v.name}</h2>
      <p className="mt-2 text-sm leading-relaxed text-white/70">{v.description}</p>

      <div className="mt-6 flex flex-col gap-4">
        <Stat label="SPEED" value={v.stats.speed} />
        <Stat label="HANDLING" value={v.stats.handling} />
        <Stat label="JUMP" value={v.stats.jump} />
      </div>

      <div className="mt-8 flex flex-col gap-3">
        {status === "ready" && profile ? (
          selected ? (
            <button className={`${primary} flex items-center justify-center gap-2`} disabled>
              <Check size={16} />
              SELECTED
            </button>
          ) : owned ? (
            <button className={primary} onClick={() => void choose()} disabled={busy}>
              {busy ? "PLEASE WAIT" : "SELECT"}
            </button>
          ) : confirming ? (
            <>
              <p className="text-sm leading-relaxed">
                Unlock <span className="font-semibold">{v.name}</span> for{" "}
                <span className="font-semibold">{v.price.toLocaleString("en-US")} coins</span>?
              </p>
              <button className={primary} onClick={() => void buy()} disabled={busy}>
                {busy ? "PLEASE WAIT" : "CONFIRM"}
              </button>
              <button className={ghost} onClick={() => setConfirming(false)} disabled={busy}>
                CANCEL
              </button>
            </>
          ) : short > 0 ? (
            <>
              <button className={`${primary} flex items-center justify-center gap-2`} disabled>
                <Coins size={16} />
                {v.price.toLocaleString("en-US")}
              </button>
              <p className="text-center text-xs text-white/60">
                {short.toLocaleString("en-US")} more coins to unlock
              </p>
            </>
          ) : (
            <button className={`${primary} flex items-center justify-center gap-2`} onClick={() => setConfirming(true)}>
              <Coins size={16} />
              UNLOCK {v.price.toLocaleString("en-US")}
            </button>
          )
        ) : status === "signedOut" ? (
          <Link href="/login" className={`${primary} flex items-center justify-center`}>
            SIGN IN TO UNLOCK
          </Link>
        ) : (
          <p className="text-center text-sm text-white/50">Loading</p>
        )}
        {msg && <p className="text-center text-xs text-[#9ee6b0]">{msg}</p>}
        {err && <p className="text-center text-xs text-[#ff9a8d]">{err}</p>}
      </div>
    </section>
  );
}