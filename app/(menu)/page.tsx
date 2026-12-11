"use client";

import Link from "next/link";
import { useAccount } from "@/lib/accountStore";

export default function HomePage() {
  const { status, profile } = useAccount();

  return (
    <section className="flex min-h-[60dvh] flex-col justify-center pt-4">
      <p className="text-[10px] tracking-[0.4em] text-white/60">RULE THE WATER</p>
      <h1 className="mt-2 text-5xl font-semibold leading-none tracking-[0.1em]">
        ENDLESS
        <br />
        OCEAN
      </h1>
      <p className="mt-5 text-sm leading-relaxed text-white/70">
        Steer across open water, collect coins and see how far you can go.
      </p>

      <Link
        href="/play"
        className="mt-8 flex h-14 w-full items-center justify-center rounded-full bg-white text-sm font-semibold tracking-[0.25em] text-[#0b2f44] transition active:scale-95"
      >
        PLAY
      </Link>

      {status === "ready" && profile ? (
        <p className="mt-5 text-center text-xs tracking-[0.2em] text-white/60">
          BEST {profile.bestDistance} M
        </p>
      ) : status === "signedOut" ? (
        <p className="mt-5 text-center text-xs text-white/60">
          <Link href="/login" className="underline underline-offset-4">
            Sign in
          </Link>{" "}
          to save your progress and coins.
        </p>
      ) : null}
    </section>
  );
}