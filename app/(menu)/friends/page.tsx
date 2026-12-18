"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { collection, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAccount } from "@/lib/accountStore";
import { useSocial } from "@/lib/socialStore";
import { joinPrivate } from "@/lib/race";
import { dismissInvite, removeFriend, respondFriend } from "@/lib/social";
import { useRouter } from "next/navigation";

interface Hit {
  uid: string;
  username: string;
  best: number;
}

const field =
  "h-12 w-full rounded-lg border border-white/20 bg-white/5 px-4 text-sm text-white placeholder-white/40 outline-none transition focus:border-white/60";
const smallBtn =
  "rounded-full px-4 py-1.5 text-[11px] font-semibold tracking-[0.2em] transition active:scale-95 disabled:opacity-50";

export default function FriendsPage() {
  const router = useRouter();
  const { status, user } = useAccount();
  const { friends, requests, invites } = useSocial();
  const [text, setText] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    setNow(Date.now());
  }, []);

  if (status === "signedOut") {
    return (
      <section className="pt-8">
        <h1 className="text-2xl font-semibold tracking-[0.12em]">FRIENDS</h1>
        <p className="mt-4 text-sm text-white/70">
          <Link href="/login" className="underline underline-offset-4">
            Sign in
          </Link>{" "}
          to add friends and race together.
        </p>
      </section>
    );
  }
  if (status !== "ready") return <p className="pt-8 text-sm text-white/50">Loading</p>;

  const search = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const q = text.trim().toLowerCase();
    if (q.length < 2) return setMsg("Type at least 2 letters.");
    setBusy(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, "users"),
          where("usernameLower", ">=", q),
          where("usernameLower", "<=", q + "\uf8ff"),
          orderBy("usernameLower"),
          limit(10)
        )
      );
      setHits(
        snap.docs
          .filter((d) => d.id !== user?.uid)
          .map((d) => ({ uid: d.id, username: d.get("username") as string, best: (d.get("bestDistance") as number) ?? 0 }))
      );
    } catch {
      setMsg("Search failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const respond = async (uid: string, accept: boolean) => {
    setMsg(null);
    const r = await respondFriend(uid, accept);
    if (!r.ok) setMsg(r.message);
  };

  const join = async (uid: string, code: string) => {
    void dismissInvite(uid);
    await joinPrivate(code);
    router.push("/race");
  };

  const liveInvites = now > 0 ? invites.filter((i) => i.expiresAt > now) : [];

  return (
    <section className="pt-4">
      <Link
        href="/"
        className="-ml-2 inline-flex items-center gap-1 p-2 text-xs tracking-[0.2em] text-white/60 transition active:scale-95"
      >
        <ChevronLeft size={16} />
        HOME
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-[0.12em]">FRIENDS</h1>

      <form onSubmit={search} className="mt-6 flex gap-2">
        <input
          className={field}
          placeholder="Find a player by username"
          autoComplete="off"
          autoCapitalize="none"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={16}
        />
        <button className="h-12 shrink-0 rounded-lg bg-white px-5 text-xs font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95 disabled:opacity-50" disabled={busy}>
          {busy ? "..." : "SEARCH"}
        </button>
      </form>
      {msg && <p className="mt-3 text-xs text-[#ff9a8d]">{msg}</p>}

      {hits && (
        <ul className="mt-3 divide-y divide-white/10">
          {hits.length === 0 && <li className="py-3 text-sm text-white/60">No players found.</li>}
          {hits.map((h) => (
            <li key={h.uid}>
              <Link href={`/player?u=${encodeURIComponent(h.username)}`} className="flex items-center justify-between py-3">
                <span className="text-sm font-semibold">{h.username}</span>
                <span className="flex items-center gap-2 text-xs tabular-nums text-white/50">
                  {h.best.toLocaleString("en-US")} m <ChevronRight size={14} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {liveInvites.length > 0 && (
        <>
          <h2 className="mt-10 text-xs font-semibold tracking-[0.3em] text-white/60">RACE INVITES</h2>
          <ul className="mt-2 divide-y divide-white/10">
            {liveInvites.map((i) => (
              <li key={i.uid} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0 truncate text-sm">{i.username} invited you</span>
                <span className="flex shrink-0 gap-2">
                  <button className={`${smallBtn} bg-white text-[#0b2f44]`} onClick={() => void join(i.uid, i.code)}>
                    JOIN
                  </button>
                  <button aria-label="Dismiss" className="p-1 text-white/60" onClick={() => void dismissInvite(i.uid)}>
                    <X size={16} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {requests.length > 0 && (
        <>
          <h2 className="mt-10 text-xs font-semibold tracking-[0.3em] text-white/60">FRIEND REQUESTS</h2>
          <ul className="mt-2 divide-y divide-white/10">
            {requests.map((r) => (
              <li key={r.uid} className="flex items-center justify-between gap-3 py-3">
                <Link href={`/player?u=${encodeURIComponent(r.username)}`} className="min-w-0 truncate text-sm font-semibold">
                  {r.username}
                </Link>
                <span className="flex shrink-0 gap-2">
                  <button aria-label="Accept" className={`${smallBtn} bg-white text-[#0b2f44]`} onClick={() => void respond(r.uid, true)}>
                    <Check size={14} />
                  </button>
                  <button aria-label="Decline" className={`${smallBtn} border border-white/30`} onClick={() => void respond(r.uid, false)}>
                    <X size={14} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-10 text-xs font-semibold tracking-[0.3em] text-white/60">YOUR FRIENDS ({friends.length})</h2>
      {friends.length === 0 ? (
        <p className="mt-3 text-sm text-white/60">No friends yet. Search for a player above and send a request.</p>
      ) : (
        <ul className="mt-2 divide-y divide-white/10">
          {friends.map((f) => (
            <li key={f.uid}>
              <Link href={`/player?u=${encodeURIComponent(f.username)}`} className="flex items-center justify-between py-3">
                <span className="text-sm font-semibold">{f.username}</span>
                <ChevronRight size={16} className="text-white/40" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}