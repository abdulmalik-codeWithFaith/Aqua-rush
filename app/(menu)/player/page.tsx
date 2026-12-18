"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAccount } from "@/lib/accountStore";
import { useSocial } from "@/lib/socialStore";
import { getVehicle } from "@/lib/vehicles";
import { removeFriend, requestFriend, respondFriend } from "@/lib/social";

interface Player {
  uid: string;
  username: string;
  best: number;
  races: number;
  wins: number;
  vehicle: string;
  owned: number;
}

const primary =
  "flex h-12 w-full items-center justify-center rounded-full bg-white text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95 disabled:opacity-50";
const ghost =
  "flex h-12 w-full items-center justify-center rounded-full border border-white/30 text-sm font-semibold tracking-[0.2em] transition active:scale-95 disabled:opacity-50";

export default function PlayerPage() {
  const { status, user } = useAccount();
  const { friends, requests } = useSocial();
  const [load, setLoad] = useState<"loading" | "missing" | "ready">("loading");
  const [player, setPlayer] = useState<Player | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // The username comes from the address (?u=name), read in the browser
  useEffect(() => {
    if (status !== "ready") return;
    let alive = true;
    (async () => {
      const name = new URLSearchParams(window.location.search).get("u") ?? "";
      if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return alive && setLoad("missing");
      try {
        const n = await getDoc(doc(db, "usernames", name.toLowerCase()));
        if (!n.exists()) return alive && setLoad("missing");
        const uid = n.get("uid") as string;
        const u = await getDoc(doc(db, "users", uid));
        if (!u.exists()) return alive && setLoad("missing");
        if (!alive) return;
        setPlayer({
          uid,
          username: u.get("username") as string,
          best: (u.get("bestDistance") as number) ?? 0,
          races: (u.get("races") as number) ?? 0,
          wins: (u.get("wins") as number) ?? 0,
          vehicle: (u.get("selectedVehicle") as string) ?? "board",
          owned: Array.isArray(u.get("owned")) ? (u.get("owned") as string[]).length + 1 : 1,
        });
        setLoad("ready");
      } catch {
        if (alive) setLoad("missing");
      }
    })();
    return () => {
      alive = false;
    };
  }, [status]);

  const back = (
    <Link
      href="/friends"
      className="-ml-2 inline-flex items-center gap-1 p-2 text-xs tracking-[0.2em] text-white/60 transition active:scale-95"
    >
      <ChevronLeft size={16} />
      FRIENDS
    </Link>
  );

  if (status === "signedOut") {
    return (
      <section className="pt-4">
        {back}
        <p className="mt-6 text-sm text-white/70">
          <Link href="/login" className="underline underline-offset-4">
            Sign in
          </Link>{" "}
          to see player profiles.
        </p>
      </section>
    );
  }
  if (status !== "ready" || load === "loading") return <p className="pt-8 text-sm text-white/50">Loading</p>;
  if (load === "missing" || !player) {
    return (
      <section className="pt-4">
        {back}
        <p className="mt-6 text-sm text-white/70">That player doesn&apos;t exist.</p>
      </section>
    );
  }

  const me = player.uid === user?.uid;
  const isFriend = friends.some((f) => f.uid === player.uid);
  const incoming = requests.some((r) => r.uid === player.uid);

  const run = async (fn: () => Promise<{ ok: boolean; state?: string; message?: string }>, done: (s?: string) => string) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    const r = await fn();
    setBusy(false);
    if (r.ok) setMsg(done(r.state));
    else setErr(r.message ?? "Something went wrong.");
  };

  return (
    <section className="pt-4">
      {back}
      <h1 className="mt-4 text-3xl font-semibold">{player.username}</h1>
      <p className="mt-1 text-xs tracking-[0.2em] text-white/50">{getVehicle(player.vehicle).name.toUpperCase()}</p>

      <dl className="mt-8 grid grid-cols-2 gap-6">
        <div>
          <dt className="text-[10px] tracking-[0.25em] text-white/50">BEST DISTANCE</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{player.best.toLocaleString("en-US")} m</dd>
        </div>
        <div>
          <dt className="text-[10px] tracking-[0.25em] text-white/50">VEHICLES</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{player.owned}</dd>
        </div>
        <div>
          <dt className="text-[10px] tracking-[0.25em] text-white/50">RACES</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{player.races}</dd>
        </div>
        <div>
          <dt className="text-[10px] tracking-[0.25em] text-white/50">WINS</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{player.wins}</dd>
        </div>
      </dl>

      <div className="mt-10 flex flex-col gap-3">
        {me ? (
          <Link href="/profile" className={ghost}>
            THIS IS YOU, OPEN YOUR PROFILE
          </Link>
        ) : isFriend ? (
          <>
            <Link href={`/wallet?to=${encodeURIComponent(player.username)}`} className={primary}>
              SEND COINS
            </Link>
            {confirmRemove ? (
              <>
                <p className="text-sm text-white/70">Remove {player.username} from your friends?</p>
                <button
                  className={ghost}
                  disabled={busy}
                  onClick={() => run(() => removeFriend(player.uid), () => "Removed from your friends.").then(() => setConfirmRemove(false))}
                >
                  YES, REMOVE
                </button>
                <button className={ghost} onClick={() => setConfirmRemove(false)}>
                  CANCEL
                </button>
              </>
            ) : (
              <button className={ghost} onClick={() => setConfirmRemove(true)}>
                REMOVE FRIEND
              </button>
            )}
          </>
        ) : incoming ? (
          <>
            <button className={primary} disabled={busy} onClick={() => run(() => respondFriend(player.uid, true), () => "You are now friends.")}>
              ACCEPT REQUEST
            </button>
            <button className={ghost} disabled={busy} onClick={() => run(() => respondFriend(player.uid, false), () => "Request declined.")}>
              DECLINE
            </button>
          </>
        ) : (
          <>
            <button
              className={primary}
              disabled={busy}
              onClick={() =>
                run(
                  () => requestFriend(player.username),
                  (s) => (s === "friends" ? "You are now friends." : s === "pending" ? "Request already sent." : "Friend request sent.")
                )
              }
            >
              ADD FRIEND
            </button>
            <Link href={`/wallet?to=${encodeURIComponent(player.username)}`} className={ghost}>
              SEND COINS
            </Link>
          </>
        )}
        {msg && <p className="text-center text-xs text-[#9ee6b0]">{msg}</p>}
        {err && <p className="text-center text-xs text-[#ff9a8d]">{err}</p>}
      </div>
    </section>
  );
}