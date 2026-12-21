"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useAccount } from "@/lib/accountStore";
import { useGameStore } from "@/game/store";
import { loadMuted } from "@/game/audio";
import { loadQuality } from "@/game/storage";
import { auth } from "@/lib/firebase";

const ghost =
  "h-12 w-full rounded-full border border-white/30 text-sm font-semibold tracking-[0.2em] transition active:scale-95 disabled:opacity-50";

function Choice({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`h-11 flex-1 rounded-full border text-[11px] font-semibold tracking-[0.2em] transition active:scale-95 ${
        on ? "border-white bg-white text-[#0b2f44]" : "border-white/30"
      }`}
    >
      {label}
    </button>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { status, profile, user, signOut } = useAccount();
  const { muted, setMuted, quality, setQuality } = useGameStore();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Saved sound and graphics choices are read in the browser, after the page loads
  useEffect(() => {
    useGameStore.setState({ muted: loadMuted(), quality: loadQuality() });
  }, []);

  const del = async () => {
    const u = auth.currentUser;
    if (!u) return;
    setBusy(true);
    setErr(null);
    try {
      const token = await u.getIdToken();
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      if (res.ok) {
        await signOut();
        router.replace("/");
        return;
      }
      setErr("Could not delete the account. Try again.");
    } catch {
      setErr("No connection. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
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
      <h1 className="mt-2 text-2xl font-semibold tracking-[0.12em]">SETTINGS</h1>

      <h2 className="mt-8 text-xs font-semibold tracking-[0.3em] text-white/60">SOUND</h2>
      <div className="mt-3 flex gap-3">
        <Choice on={!muted} label="ON" onClick={() => setMuted(false)} />
        <Choice on={muted} label="OFF" onClick={() => setMuted(true)} />
      </div>

      <h2 className="mt-8 text-xs font-semibold tracking-[0.3em] text-white/60">GRAPHICS</h2>
      <div className="mt-3 flex gap-3">
        <Choice on={quality === "high"} label="HIGH" onClick={() => setQuality("high")} />
        <Choice on={quality === "low"} label="LOW" onClick={() => setQuality("low")} />
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-white/45">
        Choose LOW on older phones for smoother play. It uses a lower resolution and calmer water.
      </p>

      <h2 className="mt-10 text-xs font-semibold tracking-[0.3em] text-white/60">ACCOUNT</h2>
      {status === "ready" && profile ? (
        <>
          <p className="mt-3 text-lg font-semibold">{profile.username}</p>
          <p className="text-xs text-white/50">{user?.email}</p>

          <div className="mt-6 flex flex-col gap-3">
            <button className={ghost} onClick={() => void signOut()}>
              SIGN OUT
            </button>

            {confirming ? (
              <div className="mt-2 rounded-lg border border-[#ff9a8d]/40 p-4">
                <p className="text-sm leading-relaxed text-white/80">
                  This permanently deletes your account, coins, vehicles, friends and records. It can&apos;t be undone. Type{" "}
                  <span className="font-semibold">DELETE</span> to confirm.
                </p>
                <input
                  className="mt-3 h-12 w-full rounded-lg border border-white/20 bg-white/5 px-4 text-center text-sm tracking-[0.3em] text-white outline-none focus:border-white/60"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                  placeholder="DELETE"
                />
                {err && <p className="mt-2 text-xs text-[#ff9a8d]">{err}</p>}
                <button
                  className="mt-3 h-12 w-full rounded-full bg-[#ff6b5b] text-sm font-semibold tracking-[0.2em] text-white transition active:scale-95 disabled:opacity-40"
                  disabled={typed !== "DELETE" || busy}
                  onClick={() => void del()}
                >
                  {busy ? "DELETING" : "DELETE MY ACCOUNT"}
                </button>
                <button
                  className={`${ghost} mt-3`}
                  disabled={busy}
                  onClick={() => {
                    setConfirming(false);
                    setTyped("");
                    setErr(null);
                  }}
                >
                  CANCEL
                </button>
              </div>
            ) : (
              <button className="h-12 text-xs tracking-[0.2em] text-[#ff9a8d] underline-offset-4 hover:underline" onClick={() => setConfirming(true)}>
                DELETE ACCOUNT
              </button>
            )}
          </div>
        </>
      ) : status === "signedOut" ? (
        <p className="mt-3 text-sm text-white/70">
          <Link href="/login" className="underline underline-offset-4">
            Sign in
          </Link>{" "}
          to manage your account.
        </p>
      ) : (
        <p className="mt-3 text-sm text-white/50">Loading</p>
      )}
        <div className="mt-12 flex gap-6 text-[11px] tracking-[0.2em] text-white/50">
        <Link href="/terms" className="underline-offset-4 hover:underline">
          TERMS
        </Link>
        <Link href="/privacy" className="underline-offset-4 hover:underline">
          PRIVACY
        </Link>
      </div>
    </section>
    
  );
}