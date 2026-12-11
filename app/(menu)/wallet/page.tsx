"use client";

import Link from "next/link";
import { Coins } from "lucide-react";
import { useAccount } from "@/lib/accountStore";

export default function WalletPage() {
  const { status, profile } = useAccount();

  return (
    <section className="pt-8">
      <h1 className="text-2xl font-semibold tracking-[0.12em]">WALLET</h1>

      {status === "ready" && profile ? (
        <div className="mt-6 flex items-center gap-3">
          <Coins size={32} className="text-[#f4c430]" />
          <span className="text-5xl font-semibold tabular-nums">{profile.coins}</span>
        </div>
      ) : status === "signedOut" ? (
        <p className="mt-6 text-sm text-white/70">
          <Link href="/login" className="underline underline-offset-4">
            Sign in
          </Link>{" "}
          to see your balance.
        </p>
      ) : (
        <p className="mt-6 text-sm text-white/50">Loading</p>
      )}

      <p className="mt-8 text-sm leading-relaxed text-white/70">
        Coins are used to unlock vehicles and items inside Aqua Rush. They have no cash value and cannot be withdrawn or exchanged for money.
      </p>
      <p className="mt-6 text-[10px] tracking-[0.3em] text-white/40">
        BUYING COINS AND SENDING COINS TO FRIENDS ARRIVE LATER
      </p>
    </section>
  );
}