"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Coins, Waves, ShoppingBag, Gift, LifeBuoy, Trophy } from "lucide-react";
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAccount } from "@/lib/accountStore";
import { newKey, sendCoins } from "@/lib/transfer";

interface Entry {
  id: string;
  type: "sent" | "received" | "run" | "purchase" | "mission" | "daily" | "revive" | "race";
  amount: number;
  other?: string;
  when: string;
}

const fmt = (n: number) => n.toLocaleString("en-US");

const field =
  "w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/40 outline-none transition focus:border-white/60";
const primary =
  "h-12 w-full rounded-full bg-white text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95 disabled:opacity-50";
const ghost =
  "h-12 w-full rounded-full border border-white/30 text-sm font-semibold tracking-[0.2em] transition active:scale-95 disabled:opacity-50";

export default function WalletPage() {
  const { status, profile, user } = useAccount();
  const uid = user?.uid;

  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [target, setTarget] = useState<string | null>(null); // verified username, set at the confirm step
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Entry[]>([]);
  const keyRef = useRef<string | null>(null);
    // Coming from a player's profile (/wallet?to=name): fill in the username
  useEffect(() => {
    const to = new URLSearchParams(window.location.search).get("to");
    if (to && /^[A-Za-z0-9_]{3,16}$/.test(to)) setTo(to);
  }, []);
  // Live transaction history
  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, "users", uid, "ledger"), orderBy("createdAt", "desc"), limit(30));
    return onSnapshot(
      q,
      (snap) =>
        setHistory(
          snap.docs.map((d) => {
            const x = d.data();
            const date = x.createdAt?.toDate?.() as Date | undefined;
            return {
              id: d.id,
              type: x.type,
              amount: x.amount,
              other: x.other,
              when: date ? date.toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "",
            };
          })
        ),
      () => setHistory([])
    );
  }, [uid]);

  const amountNum = Number(amount);
  const amountOk = Number.isInteger(amountNum) && amountNum >= 1 && amountNum <= 500000;

  // Step 1: check the player exists and show their exact name before any coins move
  const review = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const name = to.trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return setError("Enter a valid username.");
    if (!amountOk) return setError("Enter a whole number of coins from 1 to 500,000.");
    if (profile && amountNum > profile.coins) return setError("You don't have enough coins.");
    setBusy(true);
    try {
      const nameSnap = await getDoc(doc(db, "usernames", name.toLowerCase()));
      if (!nameSnap.exists()) return setError("No player has that username.");
      const otherUid = nameSnap.get("uid") as string;
      if (otherUid === uid) return setError("You can't send coins to yourself.");
      const profileSnap = await getDoc(doc(db, "users", otherUid));
      setTarget((profileSnap.get("username") as string) ?? name);
    } catch {
      setError("Could not check that username. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  // Step 2: send. The same key is reused on a network retry, so coins can never move twice.
  const confirm = async () => {
    if (!target) return;
    setBusy(true);
    setError(null);
    keyRef.current ??= newKey();
    const res = await sendCoins(target, amountNum, keyRef.current);
    setBusy(false);
    if (res.ok) {
      keyRef.current = null;
      setNotice(`Sent ${fmt(amountNum)} coins to ${target}.`);
      setTarget(null);
      setTo("");
      setAmount("");
    } else {
      if (!res.retryable) keyRef.current = null;
      setError(res.message);
      if (!res.retryable) setTarget(null);
    }
  };

  const edit = () => {
    keyRef.current = null;
    setTarget(null);
    setError(null);
  };

  return (
    <section className="pt-8">
      <h1 className="text-2xl font-semibold tracking-[0.12em]">WALLET</h1>

      {status === "signedOut" && (
        <p className="mt-6 text-sm text-white/70">
          <Link href="/login" className="underline underline-offset-4">
            Sign in
          </Link>{" "}
          to see your balance and send coins.
        </p>
      )}

      {status === "ready" && profile && (
        <>
          <div className="mt-6 flex items-center gap-3">
            <Coins size={32} className="shrink-0 text-[#f4c430]" />
            <span className="text-5xl font-semibold tabular-nums">{fmt(profile.coins)}</span>
          </div>

          <h2 className="mt-10 text-xs font-semibold tracking-[0.3em] text-white/60">SEND COINS</h2>

          {target ? (
            <div className="mt-4 flex flex-col gap-3">
              <p className="text-sm leading-relaxed">
                Send <span className="font-semibold">{fmt(amountNum)} coins</span> to{" "}
                <span className="font-semibold">{target}</span>? This can&apos;t be undone.
              </p>
              {error && <p className="text-xs text-[#ff9a8d]">{error}</p>}
              <button className={primary} onClick={() => void confirm()} disabled={busy}>
                {busy ? "SENDING" : "SEND"}
              </button>
              <button className={ghost} onClick={edit} disabled={busy}>
                CANCEL
              </button>
            </div>
          ) : (
            <form onSubmit={review} className="mt-4 flex flex-col gap-3">
              <input
                className={field}
                placeholder="Friend's username"
                autoComplete="off"
                autoCapitalize="none"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                maxLength={16}
              />
              <input
                className={field}
                placeholder="Amount"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                maxLength={6}
              />
              {error && <p className="text-xs text-[#ff9a8d]">{error}</p>}
              {notice && <p className="text-xs text-[#9ee6b0]">{notice}</p>}
              <button className={primary} disabled={busy}>
                {busy ? "CHECKING" : "REVIEW"}
              </button>
              <p className="text-[11px] leading-relaxed text-white/45">
                Up to 500,000 coins per transfer and 1,500,000 per day. Accounts must be 24 hours old to send.
              </p>
            </form>
          )}

          <h2 className="mt-10 text-xs font-semibold tracking-[0.3em] text-white/60">HISTORY</h2>
          {history.length === 0 ? (
            <p className="mt-4 text-sm text-white/50">Nothing yet. Finish a run or send coins and it appears here.</p>
          ) : (
            <ul className="mt-2 divide-y divide-white/10">
              {history.map((h) => {
                                // Runs, received transfers and daily rewards add coins. Sent transfers, purchases and Save Me take them away.
                const incoming = h.type !== "sent" && h.type !== "purchase" && h.type !== "revive";
                const Icon =
                  h.type === "run"
                    ? Waves
                    : h.type === "race"
                      ? Trophy
                      : h.type === "purchase"
                        ? ShoppingBag
                        : h.type === "revive"
                          ? LifeBuoy
                          : h.type === "mission" || h.type === "daily"
                            ? Gift
                            : incoming
                              ? ArrowDownLeft
                              : ArrowUpRight;
                                const label =
                                  h.type === "run"
                                    ? "Run reward"
                                      : h.type === "race"
                                      ? `Race: ${h.other}`
                                    : h.type === "purchase"
                                      ? `Bought ${h.other}`
                                      : h.type === "revive"
                                        ? h.other ?? "Save Me"
                                        : h.type === "mission"
                                          ? `Mission: ${h.other}`
                                          : h.type === "daily"
                                            ? `Daily reward, ${h.other}`
                                            : h.type === "sent"
                                              ? `Sent to ${h.other}`
                                              : `From ${h.other}`;
                
                return (
                  <li key={h.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon size={18} className="shrink-0 text-white/60" />
                      <div className="min-w-0">
                        <p className="truncate text-sm">{label}</p>
                        <p className="text-[11px] text-white/45">{h.when}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-sm font-semibold tabular-nums ${incoming ? "text-[#9ee6b0]" : "text-white/80"}`}
                    >
                      {incoming ? "+" : "-"}
                      {fmt(h.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {(status === "loading" || status === "needsUsername") && <p className="mt-6 text-sm text-white/50">Loading</p>}

      <p className="mt-10 text-sm leading-relaxed text-white/60">
        Coins are earned by playing and used to unlock vehicles and items in Aqua Rush. They have no cash value and cannot
        be bought, sold or withdrawn.
      </p>
    </section>
  );
}