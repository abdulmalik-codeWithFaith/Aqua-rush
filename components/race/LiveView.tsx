"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { live, sampleOthers, tickLive, useRace } from "@/lib/race";
import { PADS, TRACK_HALF, TRACK_LENGTH, curveAt } from "@/lib/raceSim";

const COLORS = ["#5ec8ff", "#ff7a6b", "#9ee6b0"];
const W = 220;
const H = 300;
const ME_Y = 250;
const SCALE = 1.5; // pixels per metre along the course
const px = (x: number) => W / 2 + x * 9;

function fmtTime(t: number) {
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(1).padStart(4, "0")}`;
}

export default function LiveView() {
  const [, setFrame] = useState(0);
  const lobby = useRace((s) => s.lobby);
  const myId = useRace((s) => s.myId);
  const held = useRef({ l: false, r: false });

  useEffect(() => {
    const apply = () => {
      live.steer = (held.current.r ? 1 : 0) - (held.current.l ? 1 : 0);
    };
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "KeyA" || e.code === "ArrowLeft") held.current.l = true;
      if (e.code === "KeyD" || e.code === "ArrowRight") held.current.r = true;
      apply();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "KeyA" || e.code === "ArrowLeft") held.current.l = false;
      if (e.code === "KeyD" || e.code === "ArrowRight") held.current.r = false;
      apply();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      tickLive(dt);
      setFrame((f) => (f + 1) % 1_000_000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      live.steer = 0;
    };
  }, []);

  const press = (side: "l" | "r", on: boolean) => {
    held.current[side] = on;
    live.steer = (held.current.r ? 1 : 0) - (held.current.l ? 1 : 0);
  };

  const m = live.me;
  const others = sampleOthers(performance.now());
  const name = (id: string) => lobby?.players.find((p) => p.id === id)?.username ?? "Racer";

  // Standings: finishers by place, then everyone else by distance
  const all = [
    { id: myId ?? "me", p: m.p, f: m.finished, k: m.place },
    ...others.map((o) => ({ id: o.id, p: o.p, f: o.finished, k: o.place })),
  ].sort((a, b) => (a.f && b.f ? a.k - b.k : a.f ? -1 : b.f ? 1 : b.p - a.p));
  const rank = all.findIndex((r) => r.id === (myId ?? "me")) + 1;

  const bend = curveAt(m.p + 80);
  const ahead = (TRACK_LENGTH - m.p) * SCALE;
  const bumped = performance.now() - m.bumpAt < 250;

  return (
    <section className="pt-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[10px] tracking-[0.3em] text-white/50">POSITION</p>
          <p className="text-4xl font-semibold tabular-nums">
            {rank}
            <span className="text-base font-normal text-white/50"> / {all.length}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-xl font-semibold tabular-nums">{Math.round(m.speed * 3.6)} km/h</p>
          <p className="text-xs tabular-nums text-white/60">{fmtTime(live.elapsed)}</p>
        </div>
      </div>

      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/15">
        <div className="h-full bg-white" style={{ width: `${Math.min(100, (m.p / TRACK_LENGTH) * 100)}%` }} />
      </div>

      <div className="relative mt-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-xs rounded-lg bg-[#0a3a52]">
          <rect x={px(-TRACK_HALF)} y={0} width={px(TRACK_HALF) - px(-TRACK_HALF)} height={H} fill="#0d4a66" />
          <line x1={px(-TRACK_HALF)} x2={px(-TRACK_HALF)} y1={0} y2={H} stroke="#f2a81d" strokeWidth={2} strokeDasharray="6 6" />
          <line x1={px(TRACK_HALF)} x2={px(TRACK_HALF)} y1={0} y2={H} stroke="#f2a81d" strokeWidth={2} strokeDasharray="6 6" />

          {PADS.map((pad, i) => {
            const y = ME_Y - (pad.p - m.p) * SCALE;
            if (y < -10 || y > H + 10) return null;
            return (
              <g key={i}>
                <rect x={px(pad.x) - 9} y={y - 6} width={18} height={12} rx={3} fill="#f4c430" opacity={0.85} />
                <path d={`M ${px(pad.x) - 4} ${y + 2} l 4 -4 l 4 4`} stroke="#0b2f44" strokeWidth={1.5} fill="none" />
              </g>
            );
          })}

          {ahead < ME_Y + 20 && (
            <g>
              <rect x={px(-TRACK_HALF)} y={ME_Y - ahead - 4} width={px(TRACK_HALF) - px(-TRACK_HALF)} height={8} fill="#fff" />
              <rect x={px(-TRACK_HALF)} y={ME_Y - ahead - 4} width={(px(TRACK_HALF) - px(-TRACK_HALF)) / 2} height={4} fill="#0b2f44" />
            </g>
          )}

          {others.map((o, i) => {
            const y = ME_Y - (o.p - m.p) * SCALE;
            if (y < -20 || y > H + 20) return null;
            return (
              <g key={o.id}>
                <circle cx={px(o.x)} cy={y} r={7} fill={COLORS[i % COLORS.length]} />
                <text x={px(o.x)} y={y - 11} fontSize={9} textAnchor="middle" fill="#fff">
                  {name(o.id)}
                </text>
              </g>
            );
          })}

          <circle cx={px(m.x)} cy={ME_Y} r={8} fill="#f4c430" stroke={bumped ? "#ff6b5b" : "#fff"} strokeWidth={bumped ? 3 : 2} />
          {m.boost && <circle cx={px(m.x)} cy={ME_Y + 14} r={4} fill="#ffd36b" />}
        </svg>

        {live.ph === "countdown" && (
          <div className="absolute inset-0 flex items-center justify-center text-8xl font-semibold tabular-nums">
            {Math.max(1, Math.ceil(live.cd))}
          </div>
        )}
        {m.finished && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#06202e]/70 text-center">
            <p className="text-xs tracking-[0.3em] text-white/70">FINISHED</p>
            <p className="mt-1 text-4xl font-semibold">Place {m.place}</p>
            <p className="mt-2 text-xs text-white/60">Waiting for the others</p>
          </div>
        )}
      </div>

      <div className="mt-2 flex h-5 items-center justify-center gap-2 text-xs tracking-[0.2em] text-white/70">
        {Math.abs(bend) > 0.0003 &&
          (bend > 0 ? (
            <>
              BEND RIGHT <ChevronsRight size={16} />
            </>
          ) : (
            <>
              <ChevronsLeft size={16} /> BEND LEFT
            </>
          ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 select-none touch-none">
        {(["l", "r"] as const).map((side) => (
          <button
            key={side}
            onPointerDown={() => press(side, true)}
            onPointerUp={() => press(side, false)}
            onPointerLeave={() => press(side, false)}
            onPointerCancel={() => press(side, false)}
            className="flex h-20 items-center justify-center rounded-2xl border border-white/25 transition active:bg-white/10"
          >
            {side === "l" ? <ChevronsLeft size={32} /> : <ChevronsRight size={32} />}
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-[11px] text-white/45">
        Hold A / D or the arrows to steer. Drive over the yellow pads for a boost, and stay off the edges.
      </p>
    </section>
  );
}