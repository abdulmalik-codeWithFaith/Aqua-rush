"use client";

import { useState, type MouseEvent } from "react";

import { Coins, Gauge, Pause, Play, Volume2, VolumeX, ChevronLeft } from "lucide-react";
import { motion } from "framer-motion";
import { useGameStore } from "@/game/store";
import Link from "next/link";
import { useAccount } from "@/lib/accountStore";
import { pause, resume, resetEngine, startRun, declineRevive, holdSave, reviveRun } from "@/game/engine";
import { POWER_DURATION, CHASE_ESCAPE } from "@/game/config";
import { useRunSave, reviveOnServer } from "@/lib/runSync";
import { reviveCost } from "@/lib/revive";
const primaryBtn =
  "pointer-events-auto rounded-full bg-white px-10 py-3 text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95";
const ghostBtn =
  "pointer-events-auto rounded-full border border-white/40 px-10 py-3 text-sm font-semibold tracking-[0.2em] text-white transition active:scale-95";

export default function Hud() {
  const {
    phase, distance, speed, coins, score, best, newBest, nearMisses,
    power, powerLeft, boatIncoming, paused, countdown,
    muted, setMuted, quality, setQuality, sync, speedUps, revives, saveLeft, chaseOn, chaseGap, escapes,
  } = useGameStore();
    const { status: accountStatus, profile } = useAccount();
      const [reviving, setReviving] = useState(false);
  const [reviveErr, setReviveErr] = useState<string | null>(null);
  const cost = reviveCost(revives);
  const canAfford = !!profile && profile.coins >= cost;

  const doRevive = async () => {
    setReviving(true);
    setReviveErr(null);
    holdSave(true); // the countdown waits while the server takes payment
    const r = await reviveOnServer();
    holdSave(false);
    setReviving(false);
    if (r.ok) {
      reviveRun();
      sync();
    } else {
      setReviveErr(r.message);
    }
  };
  const doDecline = () => {
    declineRevive();
    sync();
  };
    const { status: saveStatus, coinsAdded, capped } = useRunSave();

  // Blur after clicking so Space/Enter never re-triggers a focused button
  const act = (fn: () => void) => (e: MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    fn();
    sync();
  };

  const begin = () => startRun();
  const doPause = () => pause();
  const doResume = () => resume();
  const quit = () => resetEngine();

  const counting = phase === "running" && !paused && countdown > 0;

  return (
    <div className="pointer-events-none absolute inset-0 select-none text-white [text-shadow:0_2px_12px_rgba(6,32,46,0.45)]">
      {phase === "running" && (
        <div className="flex items-start justify-between p-5">
          <div className="text-4xl font-semibold tabular-nums leading-none">
            {distance}
            <span className="ml-1 text-base font-normal text-white/70">m</span>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-2 text-xl font-semibold tabular-nums">
              <Coins size={20} strokeWidth={2} className="text-[#f4c430]" />
              {coins}
            </div>
            <div className="text-xs tabular-nums text-white/70">{speed} km/h</div>
          </div>
        </div>
      )}

      {phase === "ready" && (
        
        <div className="absolute inset-0 flex flex-col items-center justify-between py-14">
                    <Link
            href="/"
            aria-label="Back to menu"
            className="pointer-events-auto absolute left-3 top-3 rounded-full p-3 text-white/90 transition active:scale-90"
          >
            <ChevronLeft size={24} />
          </Link>
            <div className="absolute right-4 top-4">
            {accountStatus === "ready" && profile ? (
              <span className="text-xs font-semibold tracking-[0.2em]">{profile.username}</span>
            ) : accountStatus === "signedOut" ? (
              <Link
                href="/login"
                className="pointer-events-auto text-xs font-semibold tracking-[0.2em] underline-offset-4 hover:underline"
              >
                SIGN IN
              </Link>
            ) : null}
          </div>
          <div className="text-center">
            <h1 className="text-5xl font-semibold tracking-[0.18em]">AQUA RUSH</h1>
            <p className="mt-2 text-xs tracking-[0.35em] text-white/80">RULE THE WATER</p>
          </div>
          <div className="flex flex-col items-center gap-4">
            {best > 0 && (
              <p className="text-xs tracking-[0.2em] text-white/80">BEST {best} M</p>
            )}
            <button onClick={act(begin)} className={primaryBtn}>
              START
            </button>
            <p className="text-xs tracking-wide text-white/80">
                A / D to steer, Space to jump, S to duck. On mobile, drag to steer, swipe up to jump and down to duck.
            </p>
          </div>
        </div>
      )}

      {counting && (
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            key={countdown}
            initial={{ opacity: 0, scale: 1.4 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [1.4, 1, 1, 0.9] }}
            transition={{ duration: 0.95, times: [0, 0.2, 0.75, 1] }}
            className="text-8xl font-semibold tabular-nums"
          >
            {countdown}
          </motion.div>
        </div>
      )}

      {phase === "running" && !paused && power && (
        <div className="absolute left-1/2 top-5 w-28 -translate-x-1/2 text-center">
          <div className="text-[10px] font-semibold tracking-[0.3em]">POWER BOAT</div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full bg-[#f4c430] transition-[width] duration-100 ease-linear"
              style={{ width: `${(powerLeft / POWER_DURATION) * 100}%` }}
            />
          </div>
        </div>
      )}

      {phase === "running" && !paused && boatIncoming && !power && (
        <div className="absolute bottom-28 left-0 right-0 text-center text-xs font-semibold tracking-[0.3em]">
          JUMP ONTO THE POWER BOAT
        </div>
      )}
            {phase === "running" && !paused && speedUps > 0 && (
        <motion.div
          key={speedUps}
          initial={{ opacity: 0, scale: 1.3 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [1.3, 1, 1, 1] }}
          transition={{ duration: 1.2, times: [0, 0.15, 0.7, 1] }}
          className="absolute left-0 right-0 top-40 text-center text-sm font-semibold tracking-[0.4em]"
        >
          SPEED UP
        </motion.div>
      )}
      {phase === "running" && !paused && nearMisses > 0 && (
        <motion.div
          key={nearMisses}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: [0, 1, 1, 0], y: [8, 0, 0, -6] }}
          transition={{ duration: 1, times: [0, 0.15, 0.7, 1] }}
          className="absolute left-0 right-0 top-24 text-center text-xs font-semibold tracking-[0.3em]"
        >
          CLEAN JUMP +25
        </motion.div>
      )}

      {phase === "running" && !paused && (
        <button
          tabIndex={-1}
          aria-label="Pause"
          onClick={act(doPause)}
          className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full p-2.5 text-white/80 transition active:scale-90"
        >
          <Pause size={20} />
        </button>
      )}

      {phase === "running" && paused && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#06202e]/65 px-6">
          <p className="mb-4 text-xs tracking-[0.35em] text-white/70">PAUSED</p>
          <button onClick={act(doResume)} className={`${primaryBtn} flex items-center gap-2`}>
            <Play size={16} />
            RESUME
          </button>
          <button onClick={act(quit)} className={ghostBtn}>
            QUIT RUN
          </button>
                    <Link href="/" className={ghostBtn}>
            MAIN MENU
          </Link>
        </div>
      )}
            {phase === "running" && !paused && chaseOn && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse at center, transparent 55%, rgba(200,30,30,${chaseGap < 7 ? 0.45 : 0.18}) 100%)`,
            }}
          />
          <div className="absolute left-1/2 top-16 w-44 -translate-x-1/2 text-center">
            <div className="text-[10px] font-semibold tracking-[0.3em]">SHARK CHASING</div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full bg-[#ff6b5b] transition-[width] duration-100 ease-linear"
                style={{ width: `${Math.max(3, Math.min(100, (chaseGap / CHASE_ESCAPE) * 100))}%` }}
              />
            </div>
            <div className="mt-1 text-[10px] tracking-[0.2em] text-white/70">KEEP IT BEHIND YOU</div>
          </div>
        </>
      )}

      {phase === "running" && !paused && escapes > 0 && (
        <motion.div
          key={escapes}
          initial={{ opacity: 0, scale: 1.3 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [1.3, 1, 1, 1] }}
          transition={{ duration: 1.4, times: [0, 0.15, 0.7, 1] }}
          className="absolute left-0 right-0 top-48 text-center text-sm font-semibold tracking-[0.4em]"
        >
          SHARK LOST
        </motion.div>
      )}

      {phase === "saveme" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#06202e]/70 px-6">
          <p className="text-xs tracking-[0.35em] text-white/70">YOU CRASHED</p>
          <div className="text-7xl font-semibold tabular-nums leading-none">{saveLeft}</div>
          <p className="text-xs tracking-[0.2em] text-white/60">{distance} M SO FAR</p>
          <button onClick={(e) => { e.currentTarget.blur(); void doRevive(); }} disabled={reviving || !canAfford} className={`${primaryBtn} mt-4 disabled:opacity-50`}>
            {reviving ? "PLEASE WAIT" : `SAVE ME  ${cost.toLocaleString("en-US")}`}
          </button>
          {!canAfford && profile && (
            <p className="text-xs text-white/70">
              You need {(cost - profile.coins).toLocaleString("en-US")} more coins.
            </p>
          )}
          {reviveErr && <p className="text-xs text-[#ff9a8d]">{reviveErr}</p>}
          <button onClick={(e) => { e.currentTarget.blur(); doDecline(); }} disabled={reviving} className={`${ghostBtn} disabled:opacity-50`}>
            NO THANKS
          </button>
        </div>
      )}
      {phase === "over" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#06202e]/60 px-6">
          <p className="text-xs tracking-[0.3em] text-white/70">RUN OVER</p>
          <div className="mt-2 text-7xl font-semibold tabular-nums leading-none">
            {distance}
            <span className="ml-1 text-2xl font-normal text-white/70">m</span>
          </div>
          {newBest && (
            <p className="mt-3 text-xs font-semibold tracking-[0.25em] text-[#f4c430]">
              NEW BEST
            </p>
          )}

          <div className="mt-8 grid w-full max-w-xs grid-cols-3 text-center">
            <div>
              <div className="flex items-center justify-center gap-1.5 text-xl font-semibold tabular-nums">
                <Coins size={16} className="text-[#f4c430]" />
                {coins}
              </div>
              <div className="mt-1 text-[10px] tracking-[0.2em] text-white/60">COINS</div>
            </div>
            <div>
              <div className="text-xl font-semibold tabular-nums">{score}</div>
              <div className="mt-1 text-[10px] tracking-[0.2em] text-white/60">SCORE</div>
            </div>
            <div>
              <div className="text-xl font-semibold tabular-nums">{best}</div>
              <div className="mt-1 text-[10px] tracking-[0.2em] text-white/60">BEST M</div>
            </div>
          </div>
          <p className="mt-6 min-h-4 text-center text-[10px] tracking-[0.25em] text-white/70">
            {saveStatus === "saving"
              ? "SAVING"
              : saveStatus === "saved"
                ? capped
                  ? coinsAdded > 0
                    ? `${coinsAdded.toLocaleString("en-US")} COINS ADDED, DAILY LIMIT REACHED`
                    : "DAILY COIN LIMIT REACHED"
                  : coinsAdded > 0
                    ? `${coinsAdded.toLocaleString("en-US")} COINS ADDED TO YOUR WALLET`
                    : "RUN SAVED"
                : saveStatus === "guest"
                  ? "SIGN IN TO SAVE COINS"
                  : saveStatus === "error"
                    ? "COULD NOT SAVE THIS RUN"
                    : ""}
          </p>
          <button onClick={act(begin)} className={`${primaryBtn} mt-10`}>
            PLAY AGAIN
          </button>
                    <Link href="/" className={`${ghostBtn} mt-3`}>
            MAIN MENU
          </Link>
        </div>
      )}

      <button
        tabIndex={-1}
        aria-label="Toggle graphics quality"
        onClick={(e) => {
          setQuality(quality === "high" ? "low" : "high");
          e.currentTarget.blur();
        }}
        className="pointer-events-auto absolute bottom-4 left-4 flex items-center gap-1.5 rounded-full p-2.5 text-[10px] font-semibold tracking-[0.2em] text-white/80 transition active:scale-90"
      >
        <Gauge size={18} />
        {quality === "high" ? "HIGH" : "LOW"}
      </button>

      <button
        tabIndex={-1}
        aria-label={muted ? "Unmute" : "Mute"}
        onClick={(e) => {
          setMuted(!muted);
          e.currentTarget.blur();
        }}
        className="pointer-events-auto absolute bottom-4 right-4 rounded-full p-2.5 text-white/80 transition active:scale-90"
      >
        {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
      </button>
    </div>
  );
}