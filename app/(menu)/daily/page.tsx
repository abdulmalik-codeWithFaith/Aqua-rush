"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft } from "lucide-react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAccount } from "@/lib/accountStore";
import { LOGIN_REWARDS, missionsForDay, utcDay } from "@/lib/missions";
import { claimLogin, claimMission } from "@/lib/dailyApi";

interface Daily {
  day: string;
  progress: Record<string, number>;
  claimed: Record<string, boolean>;
}

const fmt = (n: number) => n.toLocaleString("en-US");
const short = (n: number) => (n >= 1_000_000 ? `${n / 1_000_000}M` : `${n / 1000}K`);

const primary =
  "h-12 w-full rounded-full bg-white text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95 disabled:opacity-50";

export default function DailyPage() {
  const { status, profile, user } = useAccount();
  const uid = user?.uid;
  const [daily, setDaily] = useState<Daily | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, "users", uid, "daily", "today"),
      (snap) =>
        setDaily(
          snap.exists()
            ? { day: snap.get("day"), progress: snap.get("progress") ?? {}, claimed: snap.get("claimed") ?? {} }
            : null
        ),
      () => setDaily(null)
    );
  }, [uid]);

   // Today's date is only read in the browser, after the page has loaded
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    setToday(utcDay());
  }, []);

  const missions = today ? missionsForDay(today) : [];
  const sameDay = !!today && daily?.day === today;

  const streak = profile?.streak ?? 0;
  const claimedToday = !!today && profile?.lastClaimDay === today;
  const yesterday = today ? new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10) : null;
  const nextStreak = profile?.lastClaimDay === yesterday ? streak + 1 : 1;
  const pos = ((claimedToday ? streak : nextStreak) - 1) % LOGIN_REWARDS.length;

  const doLogin = async () => {
    setBusy("login");
    setErr(null);
    setMsg(null);
    const r = await claimLogin();
    setBusy(null);
    if (r.ok) setMsg(`Day ${r.streak} reward claimed: ${fmt(r.reward)} coins.`);
    else setErr(r.message);
  };

  const doMission = async (id: string) => {
    setBusy(id);
    setErr(null);
    setMsg(null);
    const r = await claimMission(id);
    setBusy(null);
    if (r.ok) setMsg(`Mission reward claimed: ${fmt(r.reward)} coins.`);
    else setErr(r.message);
  };

  return (
    <section className="pt-4">
      <Link
        href="/"
        className="-ml-2 inline-flex items-center gap-1 p-2 text-xs tracking-[0.2em] text-white/60 transition active:scale-95"
      >
        <ChevronLeft size={16} />
        HOME
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-[0.12em]">DAILY</h1>
      <p className="mt-1 text-xs tracking-[0.2em] text-white/50">RESETS AT MIDNIGHT UTC</p>

      {status === "signedOut" && (
        <p className="mt-8 text-sm text-white/70">
          <Link href="/login" className="underline underline-offset-4">
            Sign in
          </Link>{" "}
          to collect daily rewards and missions.
        </p>
      )}

      {(status === "loading" || status === "needsUsername") && <p className="mt-8 text-sm text-white/50">Loading</p>}

      {status === "ready" && profile && today && (
        <>
          <h2 className="mt-8 text-xs font-semibold tracking-[0.3em] text-white/60">LOGIN REWARD</h2>
          <p className="mt-2 text-sm text-white/70">
            {streak > 0 ? `Current streak: ${streak} ${streak === 1 ? "day" : "days"}.` : "Claim today to start a streak."}
          </p>

          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {LOGIN_REWARDS.map((r, i) => {
              const done = i < pos || (i === pos && claimedToday);
              const now = i === pos && !claimedToday;
              return (
                <div
                  key={i}
                  className={`flex flex-col items-center rounded-lg border py-2 ${
                    now ? "border-white" : done ? "border-white/10 bg-white/10" : "border-white/15"
                  }`}
                >
                  <span className="text-[9px] tracking-[0.1em] text-white/50">DAY {i + 1}</span>
                  <span className="mt-1 text-xs font-semibold">{short(r)}</span>
                  <span className="mt-1 h-3">{done && <Check size={12} className="text-[#9ee6b0]" />}</span>
                </div>
              );
            })}
          </div>

          <button className={`${primary} mt-4`} onClick={() => void doLogin()} disabled={claimedToday || busy !== null}>
            {claimedToday
              ? "COME BACK TOMORROW"
              : busy === "login"
                ? "PLEASE WAIT"
                : `CLAIM ${fmt(LOGIN_REWARDS[pos])}`}
          </button>

          <h2 className="mt-10 text-xs font-semibold tracking-[0.3em] text-white/60">MISSIONS</h2>
          <ul className="mt-2 divide-y divide-white/10">
            {missions.map((m) => {
              const prog = sameDay ? Math.min(daily?.progress[m.id] ?? 0, m.target) : 0;
              const done = prog >= m.target;
              const claimed = sameDay && !!daily?.claimed[m.id];
              return (
                <li key={m.id} className="py-4">
                  <div className="flex items-start justify-between gap-4">
                    <p className="text-sm">{m.title}</p>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-[#f4c430]">
                      {short(m.reward)}
                    </span>
                  </div>
                  <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full bg-white transition-[width]" style={{ width: `${(prog / m.target) * 100}%` }} />
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[11px] tabular-nums text-white/50">
                      {fmt(prog)} / {fmt(m.target)}
                    </span>
                    {claimed ? (
                      <span className="flex items-center gap-1 text-[11px] tracking-[0.2em] text-[#9ee6b0]">
                        <Check size={12} />
                        CLAIMED
                      </span>
                    ) : done ? (
                      <button
                        onClick={() => void doMission(m.id)}
                        disabled={busy !== null}
                        className="rounded-full bg-white px-5 py-2 text-[11px] font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95 disabled:opacity-50"
                      >
                        {busy === m.id ? "PLEASE WAIT" : "CLAIM"}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>

          {msg && <p className="mt-4 text-center text-xs text-[#9ee6b0]">{msg}</p>}
          {err && <p className="mt-4 text-center text-xs text-[#ff9a8d]">{err}</p>}
        </>
      )}
    </section>
  );
}