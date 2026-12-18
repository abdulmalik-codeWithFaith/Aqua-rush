"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { collection, doc, getCountFromServer, getDoc, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAccount } from "@/lib/accountStore";
import { useSocial } from "@/lib/socialStore";

interface Row {
  uid: string;
  username: string;
  distance: number;
}

const fmt = (n: number) => n.toLocaleString("en-US");

export default function LeaderboardPage() {
  const { status, profile, user } = useAccount();
  const friends = useSocial((s) => s.friends);
  const uid = user?.uid;
  const myBest = profile?.bestDistance ?? 0;

  const [scope, setScope] = useState<"global" | "friends">("global");
  const [rows, setRows] = useState<Row[]>([]);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (status !== "ready" || !uid) return;
    let alive = true;
    setLoad("loading");
    (async () => {
      try {
        if (scope === "global") {
          const top = await getDocs(
            query(collection(db, "users"), where("bestDistance", ">", 0), orderBy("bestDistance", "desc"), limit(20))
          );
          const list: Row[] = top.docs.map((d) => ({
            uid: d.id,
            username: d.get("username") as string,
            distance: d.get("bestDistance") as number,
          }));
          // Rank = how many players have a strictly longer best, plus one
          let rank: number | null = null;
          if (myBest > 0) {
            const ahead = await getCountFromServer(query(collection(db, "users"), where("bestDistance", ">", myBest)));
            rank = ahead.data().count + 1;
          }
          if (!alive) return;
          setRows(list);
          setMyRank(rank);
        } else {
          const ids = [uid, ...friends.map((f) => f.uid)];
          const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, "users", id))));
          const list: Row[] = snaps
            .filter((s) => s.exists())
            .map((s) => ({
              uid: s.id,
              username: s.get("username") as string,
              distance: (s.get("bestDistance") as number) ?? 0,
            }))
            .sort((a, b) => b.distance - a.distance);
          if (!alive) return;
          setRows(list);
          setMyRank(null);
        }
        setLoad("ready");
      } catch {
        if (alive) setLoad("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [status, uid, scope, myBest, friends]);

  const inTop = rows.some((r) => r.uid === uid);

  return (
    <section className="pt-4">
      <Link
        href="/"
        className="-ml-2 inline-flex items-center gap-1 p-2 text-xs tracking-[0.2em] text-white/60 transition active:scale-95"
      >
        <ChevronLeft size={16} />
        HOME
      </Link>

      <h1 className="mt-2 text-2xl font-semibold tracking-[0.12em]">LEADERBOARD</h1>
      <p className="mt-1 text-xs tracking-[0.2em] text-white/50">LONGEST ENDLESS RUN</p>

      <div className="mt-5 flex gap-2">
        {(["global", "friends"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setScope(s)}
            className={`rounded-full border px-5 py-2 text-[11px] font-semibold tracking-[0.2em] transition active:scale-95 ${
              scope === s ? "border-white bg-white text-[#0b2f44]" : "border-white/30"
            }`}
          >
            {s === "global" ? "GLOBAL" : "FRIENDS"}
          </button>
        ))}
      </div>

      {status === "signedOut" && (
        <p className="mt-8 text-sm text-white/70">
          <Link href="/login" className="underline underline-offset-4">
            Sign in
          </Link>{" "}
          to see the rankings and get on the board.
        </p>
      )}

      {(status === "loading" || status === "needsUsername" || (status === "ready" && load === "loading")) && (
        <p className="mt-8 text-sm text-white/50">Loading</p>
      )}

      {status === "ready" && load === "error" && (
        <p className="mt-8 text-sm text-[#ff9a8d]">Could not load the leaderboard. Check your connection and reopen this screen.</p>
      )}

      {status === "ready" && load === "ready" && (
        <>
          {scope === "friends" && friends.length === 0 && (
            <p className="mt-6 text-sm text-white/60">
              Add friends to compare runs.{" "}
              <Link href="/friends" className="underline underline-offset-4">
                Find players
              </Link>
            </p>
          )}
          {rows.length === 0 ? (
            scope === "global" && <p className="mt-8 text-sm text-white/60">No runs recorded yet. Play one and take the top spot.</p>
          ) : (
            <ol className="mt-6 divide-y divide-white/10">
              {rows.map((r, i) => {
                const me = r.uid === uid;
                return (
                  <li key={r.uid} className={`flex items-center justify-between gap-3 py-3 ${me ? "text-[#f4c430]" : ""}`}>
                    <div className="flex min-w-0 items-center gap-4">
                      <span className={`w-7 shrink-0 text-right tabular-nums ${i < 3 ? "text-xl font-semibold" : "text-sm text-white/50"}`}>
                        {i + 1}
                      </span>
                      <span className={`truncate text-sm ${i < 3 ? "font-semibold" : ""}`}>{r.username}</span>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{fmt(r.distance)} m</span>
                  </li>
                );
              })}
            </ol>
          )}

          {scope === "global" && myBest > 0 && !inTop && myRank !== null && (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/20 pt-4 text-[#f4c430]">
              <div className="flex min-w-0 items-center gap-4">
                <span className="w-7 shrink-0 text-right text-sm tabular-nums">{fmt(myRank)}</span>
                <span className="truncate text-sm font-semibold">{profile?.username} (you)</span>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{fmt(myBest)} m</span>
            </div>
          )}

          {myBest === 0 && scope === "global" && <p className="mt-6 text-sm text-white/60">Finish a run to get ranked.</p>}
        </>
      )}
    </section>
  );
}