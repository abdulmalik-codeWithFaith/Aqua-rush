"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { collection, getCountFromServer, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAccount } from "@/lib/accountStore";

interface Row {
  uid: string;
  username: string;
  distance: number;
}

const fmt = (n: number) => n.toLocaleString("en-US");

export default function LeaderboardPage() {
  const { status, profile, user } = useAccount();
  const uid = user?.uid;
  const myBest = profile?.bestDistance ?? 0;

  const [rows, setRows] = useState<Row[]>([]);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (status !== "ready") return;
    let alive = true;
    (async () => {
      try {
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
          const ahead = await getCountFromServer(
            query(collection(db, "users"), where("bestDistance", ">", myBest))
          );
          rank = ahead.data().count + 1;
        }
        if (!alive) return;
        setRows(list);
        setMyRank(rank);
        setLoad("ready");
      } catch {
        if (alive) setLoad("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [status, myBest]);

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
          {rows.length === 0 ? (
            <p className="mt-8 text-sm text-white/60">No runs recorded yet. Play one and take the top spot.</p>
          ) : (
            <ol className="mt-6 divide-y divide-white/10">
              {rows.map((r, i) => {
                const me = r.uid === uid;
                return (
                  <li
                    key={r.uid}
                    className={`flex items-center justify-between gap-3 py-3 ${me ? "text-[#f4c430]" : ""}`}
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span
                        className={`w-7 shrink-0 text-right tabular-nums ${
                          i < 3 ? "text-xl font-semibold" : "text-sm text-white/50"
                        }`}
                      >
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

          {myBest > 0 && !inTop && myRank !== null && (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/20 pt-4 text-[#f4c430]">
              <div className="flex min-w-0 items-center gap-4">
                <span className="w-7 shrink-0 text-right text-sm tabular-nums">{fmt(myRank)}</span>
                <span className="truncate text-sm font-semibold">{profile?.username} (you)</span>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{fmt(myBest)} m</span>
            </div>
          )}

          {myBest === 0 && <p className="mt-6 text-sm text-white/60">Finish a run to get ranked.</p>}
        </>
      )}
    </section>
  );
}