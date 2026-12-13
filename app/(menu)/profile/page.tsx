"use client";

import Link from "next/link";
import { useAccount } from "@/lib/accountStore";

export default function ProfilePage() {
  const { status, profile, user, signOut } = useAccount();

  if (status === "signedOut") {
    return (
      <section className="pt-8">
        <h1 className="text-2xl font-semibold tracking-[0.12em]">PROFILE</h1>
        <p className="mt-4 text-sm text-white/70">Sign in to see and save your profile.</p>
        <Link
          href="/login"
          className="mt-6 flex h-12 items-center justify-center rounded-full bg-white text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95"
        >
          SIGN IN
        </Link>
      </section>
    );
  }

  return (
    <section className="pt-8">
      <h1 className="text-2xl font-semibold tracking-[0.12em]">PROFILE</h1>

      {profile ? (
        <>
          <p className="mt-6 text-3xl font-semibold">{profile.username}</p>
          <p className="mt-1 text-xs text-white/50">{user?.email}</p>
          <dl className="mt-8 grid grid-cols-2 gap-6">
            <div>
              <dt className="text-[10px] tracking-[0.25em] text-white/50">BEST DISTANCE</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{profile.bestDistance} m</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.25em] text-white/50">COINS</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{profile.coins.toLocaleString("en-US")}</dd>
            </div>
          </dl>
          <button
            onClick={() => void signOut()}
            className="mt-12 h-12 w-full rounded-full border border-white/30 text-sm font-semibold tracking-[0.2em] transition active:scale-95"
          >
            SIGN OUT
          </button>
        </>
      ) : (
        <p className="mt-6 text-sm text-white/50">Loading</p>
      )}
    </section>
  );
}