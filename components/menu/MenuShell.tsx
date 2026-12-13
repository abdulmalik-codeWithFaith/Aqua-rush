"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { Coins } from "lucide-react";
import TabBar from "./TabBar";
import { useAccount } from "@/lib/accountStore";

export default function MenuShell({ children }: { children: ReactNode }) {
  const { status, profile, init } = useAccount();

  useEffect(() => {
    init();
  }, [init]);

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
          </div>
        ) : status === "signedOut" ? (
          <Link href="/login" className="text-xs font-semibold tracking-[0.2em] underline-offset-4 hover:underline">
            SIGN IN
          </Link>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-md px-5 pb-28">{children}</main>
      <TabBar />
    </div>
  );
}