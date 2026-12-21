"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, Settings, X } from "lucide-react";
import TabBar from "./TabBar";
import { useAccount } from "@/lib/accountStore";
import { startSocial, useSocial } from "@/lib/socialStore";
import { joinPrivate, useRace } from "@/lib/race";
import { dismissInvite } from "@/lib/social";

export default function MenuShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { status, profile, user, init } = useAccount();
  const invites = useSocial((s) => s.invites);
  const raceStatus = useRace((s) => s.status);
  const [now, setNow] = useState(0);

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    startSocial(status === "ready" ? (user?.uid ?? null) : null);
  }, [status, user?.uid]);

  // The clock is only read in the browser, so invites can expire without breaking the build
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(id);
  }, []);

  const free = raceStatus === "idle" || raceStatus === "error";
  const invite = now > 0 && free ? invites.find((i) => i.expiresAt > now) : undefined;

  const join = async () => {
    if (!invite) return;
    void dismissInvite(invite.uid);
    await joinPrivate(invite.code);
    router.push("/race");
  };

  return (
    <div className="min-h-[100dvh] bg-[#0b2f44] text-white">
      <header
        className="flex items-center justify-between px-5 pb-3"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 16px)" }}
      >
        <span className="text-sm font-semibold tracking-[0.25em]">AQUA RUSH</span>
        {status === "ready" && profile ? (
          <div className="flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1.5 font-semibold tabular-nums">
              <Coins size={16} className="text-[#f4c430]" />
              {profile.coins.toLocaleString("en-US")}
            </span>
            <span className="text-white/70">{profile.username}</span>
                        <Link href="/settings" aria-label="Settings" className="p-1 text-white/70 transition active:scale-90">
              <Settings size={18} />
            </Link>
          </div>
        ) : status === "signedOut" ? (
          <Link href="/login" className="text-xs font-semibold tracking-[0.2em] underline-offset-4 hover:underline">
            SIGN IN
          </Link>
        ) : null}
      </header>

      {invite && (
        <div className="mx-auto mb-2 flex max-w-md items-center justify-between gap-3 px-5">
          <div className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/10 px-4 py-3 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-semibold">{invite.username}</span> invited you to race
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => void join()}
                className="rounded-full bg-white px-4 py-1.5 text-[11px] font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95"
              >
                JOIN
              </button>
              <button aria-label="Dismiss invite" onClick={() => void dismissInvite(invite.uid)} className="p-1 text-white/60">
                <X size={16} />
              </button>
            </span>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-md px-5 pb-28">{children}</main>
      <TabBar />
    </div>
  );
}