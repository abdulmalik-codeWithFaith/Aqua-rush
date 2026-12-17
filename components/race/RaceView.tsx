"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ChevronsLeft,
  ChevronsRight,
  Droplets,
  Flame,
  Package,
  Rocket,
  Shield,
  Wind,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { fireItem, leaveRace, live, useRace } from "@/lib/race";
import { OPP_COLORS, frame } from "@/lib/raceFrame";
import { ITEM_NAMES, TRACK_LENGTH, curveAt } from "@/lib/raceSim";

const RaceCanvas = dynamic(() => import("./RaceCanvas"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-[#0b2f44]" />,
});

// Item ids 1 to 6: rocket, arrow, thunder, shield, trap, turbo
const ICONS: Record<number, LucideIcon> = { 1: Rocket, 2: Flame, 3: Zap, 4: Shield, 5: Droplets, 6: Wind };

function fmtTime(t: number) {
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(1).padStart(4, "0")}`;
}

export default function RaceView() {
  const lobby = useRace((s) => s.lobby);
  const myId = useRace((s) => s.myId);
  const [, setTick] = useState(0);
  const held = useRef({ l: false, r: false });

  useEffect(() => {
    const apply = () => {
      live.steer = (held.current.r ? 1 : 0) - (held.current.l ? 1 : 0);
    };
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "KeyA" || e.code === "ArrowLeft") held.current.l = true;
      else if (e.code === "KeyD" || e.code === "ArrowRight") held.current.r = true;
      else if (e.code === "KeyE" || e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        fireItem();
        return;
      } else return;
      e.preventDefault();
      apply();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "KeyA" || e.code === "ArrowLeft") held.current.l = false;
      if (e.code === "KeyD" || e.code === "ArrowRight") held.current.r = false;
      apply();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    // The 3D scene runs every frame; the HUD only needs about 10 updates a second
    const id = setInterval(() => setTick((t) => (t + 1) % 1_000_000), 100);
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      live.steer = 0;
    };
  }, []);

  const press = (side: "l" | "r", on: boolean) => {
    held.current[side] = on;
    live.steer = (held.current.r ? 1 : 0) - (held.current.l ? 1 : 0);
  };

  const now = performance.now();
    const sinceSnap = live.net.lastAt ? now - live.net.lastAt : 0;
  const net = sinceSnap > 800 ? "bad" : sinceSnap > 300 || live.net.jitter > 60 ? "warn" : "good";
  const m = live.me;
  const speed = m.finished ? m.cv : m.speed;
  const others = lobby?.players.filter((p) => p.id !== myId) ?? [];
  const nameOf = (id: string) => lobby?.players.find((p) => p.id === id)?.username ?? "Racer";
  const colorOf = (id: string) => OPP_COLORS[Math.max(0, others.findIndex((p) => p.id === id)) % OPP_COLORS.length];

  // Standings: finishers by place, then everyone else by distance
  const rows = [
    { id: myId ?? "me", name: "You", p: m.p, f: m.finished, k: m.place, color: "#f4c430" },
    ...frame.others.map((o) => ({ id: o.id, name: nameOf(o.id), p: o.p, f: o.finished, k: o.place, color: colorOf(o.id) })),
  ].sort((a, b) => (a.f && b.f ? a.k - b.k : a.f ? -1 : b.f ? 1 : b.p - a.p));
  const rank = rows.findIndex((r) => r.id === (myId ?? "me")) + 1;

  const bend = curveAt(m.p + 80);
  const counting = live.ph === "countdown";
  const go = live.ph === "racing" && live.elapsed < 1;

  // Item button: spins through the icons for a moment when you pick one up
  const rolling = now - m.itemAt < 700;
  const ItemIcon = m.item === 0 ? Package : rolling ? ICONS[1 + (Math.floor(now / 90) % 6)] : ICONS[m.item];
  const itemName = m.item !== 0 && !rolling ? ITEM_NAMES[m.item] : "";
  const toastOn = now - live.toast.at < 1800;

  const chips: string[] = [];
  if (m.shield) chips.push("SHIELD");
  if (m.turbo) chips.push("TURBO");
  if (m.slowed) chips.push("SLOWED");
  if (m.spun) chips.push("SPUN OUT");

  return (
    <div className="fixed inset-0 z-50 touch-none select-none overflow-hidden bg-[#0b2f44] text-white [text-shadow:0_2px_12px_rgba(6,32,46,0.55)]">
      <div className="absolute inset-0">
        <RaceCanvas />
      </div>

      <div className="absolute inset-x-0 top-0 h-1 bg-white/15">
        <div className="h-full bg-white" style={{ width: `${Math.min(100, (m.p / TRACK_LENGTH) * 100)}%` }} />
      </div>

      <div
        className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 16px)" }}
      >
        <div>
          <p className="text-5xl font-semibold tabular-nums leading-none">
            {rank}
            <span className="text-lg font-normal text-white/60"> / {rows.length}</span>
          </p>
          <ul className="mt-3 flex flex-col gap-1">
            {rows.map((r) => (
              <li key={r.id} className={`flex items-center gap-2 text-xs ${r.id === (myId ?? "me") ? "font-semibold" : "text-white/80"}`}>
                <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
                {r.name}
              </li>
            ))}
          </ul>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold tabular-nums">{Math.round(speed * 3.6)} km/h</p>
          <p className="text-sm tabular-nums text-white/70">{fmtTime(live.elapsed)}</p>
                    <p className="mt-1 flex items-center justify-end gap-1.5 text-[10px] tracking-[0.2em] text-white/60">
            <span
              className={`h-2 w-2 rounded-full ${net === "good" ? "bg-[#9ee6b0]" : net === "warn" ? "bg-[#f4c430]" : "bg-[#ff6b5b]"}`}
            />
            {net === "bad" ? "CONNECTION LOST" : net === "warn" ? "UNSTABLE" : "CONNECTED"}
          </p>
        </div>
      </div>

      <button
        onClick={leaveRace}
        className="absolute left-4 flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] tracking-[0.2em] text-white/70 transition active:scale-95"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 150px)" }}
      >
        <X size={14} />
        LEAVE
      </button>

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {counting && <p className="text-9xl font-semibold tabular-nums">{Math.max(1, Math.ceil(live.cd))}</p>}
        {go && <p className="text-8xl font-semibold tracking-[0.1em]">GO</p>}
        {m.finished && (
          <div className="rounded-2xl bg-[#06202e]/70 px-8 py-6 text-center">
            <p className="text-xs tracking-[0.3em] text-white/70">FINISHED</p>
            <p className="mt-1 text-5xl font-semibold">Place {m.place}</p>
            <p className="mt-2 text-xs text-white/60">Waiting for the others</p>
          </div>
        )}
      </div>

      {!counting && !m.finished && Math.abs(bend) > 0.0003 && (
        <div className="pointer-events-none absolute inset-x-0 top-[22%] flex items-center justify-center gap-2 text-xs font-semibold tracking-[0.3em]">
          {bend > 0 ? (
            <>
              BEND RIGHT <ChevronsRight size={18} />
            </>
          ) : (
            <>
              <ChevronsLeft size={18} /> BEND LEFT
            </>
          )}
        </div>
      )}

      {toastOn && (
        <div className="pointer-events-none absolute inset-x-0 top-[34%] text-center text-sm font-semibold tracking-[0.3em]">
          {live.toast.text}
        </div>
      )}

      {chips.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center gap-2">
          {chips.map((c) => (
            <span
              key={c}
              className={`rounded-full px-3 py-1 text-[10px] font-semibold tracking-[0.25em] ${
                c === "SHIELD" || c === "TURBO" ? "bg-[#7fe3ff]/80 text-[#06202e]" : "bg-[#ff6b5b]/85 text-white"
              }`}
            >
              {c}
            </span>
          ))}
        </div>
      )}

      <div
        className="absolute inset-x-0 bottom-0 grid grid-cols-2 gap-3 p-4"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)" }}
      >
        {(["l", "r"] as const).map((side) => (
          <button
            key={side}
            aria-label={side === "l" ? "Steer left" : "Steer right"}
            onPointerDown={() => press(side, true)}
            onPointerUp={() => press(side, false)}
            onPointerLeave={() => press(side, false)}
            onPointerCancel={() => press(side, false)}
            className="flex h-24 items-center justify-center rounded-2xl border border-white/25 bg-white/5 transition active:bg-white/15"
          >
            {side === "l" ? <ChevronsLeft size={36} /> : <ChevronsRight size={36} />}
          </button>
        ))}
      </div>

      {/* Item button, centred above the steering buttons. E or Space on a keyboard. */}
      <div
        className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center gap-1"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 128px)" }}
      >
        <button
          aria-label={itemName ? `Use ${itemName}` : "No item"}
          onPointerDown={fireItem}
          disabled={m.item === 0 || rolling}
          className={`flex h-20 w-20 items-center justify-center rounded-full border-2 transition active:scale-90 ${
            m.item === 0 ? "border-white/25 bg-white/5 text-white/40" : "border-white bg-[#0b2f44]/80 text-white"
          }`}
        >
          <ItemIcon size={34} />
        </button>
        <span className="h-3 text-[10px] font-semibold tracking-[0.2em] text-white/80">{itemName.toUpperCase()}</span>
      </div>
    </div>
  );
}