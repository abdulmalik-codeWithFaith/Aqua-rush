import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";
import { maxCoins, maxDistance } from "@/lib/runLimits";
import { DAILY_EARN_CAP, runReward } from "@/lib/rewards";

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: { runId?: unknown; distance?: unknown; coins?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const { runId, distance, coins } = body;
  if (
    typeof runId !== "string" ||
    runId.length < 5 ||
    runId.length > 40 ||
    !Number.isInteger(distance) ||
    !Number.isInteger(coins) ||
    (distance as number) < 0 ||
    (coins as number) < 0 ||
    (distance as number) > 1_000_000 ||
    (coins as number) > 1_000_000
  ) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const dist = distance as number;
  const claimed = coins as number;

  const db = adminDb();
  const userRef = db.doc(`users/${uid}`);
  const runRef = userRef.collection("runs").doc(runId);

  try {
    const out = await db.runTransaction(async (tx) => {
      const [run, user] = await Promise.all([tx.get(runRef), tx.get(userRef)]);
      if (!run.exists || run.get("status") !== "open" || !user.exists) {
        return { error: "invalid-run" as const };
      }

      // Real time since the server saw the run start, not what the client says
      const startedMs = run.get("startedAt")?.toMillis?.() ?? Date.now();
      const elapsed = Math.max(0, (Date.now() - startedMs) / 1000) + 2; // 2 s network slack
      const plausible = dist <= maxDistance(elapsed) && claimed <= maxCoins(dist);

      if (!plausible) {
        tx.update(runRef, { status: "rejected", distance: dist, coins: claimed, finishedAt: FieldValue.serverTimestamp() });
        return {
          accepted: false as const,
          coinsAdded: 0,
          capped: false,
          bestDistance: (user.get("bestDistance") as number) ?? 0,
        };
      }

      const best = Math.max((user.get("bestDistance") as number) ?? 0, dist);

      // Daily earnings cap: the day is the current UTC date
      const day = new Date().toISOString().slice(0, 10);
      const earnedToday = user.get("earnedDay") === day ? ((user.get("earnedToday") as number) ?? 0) : 0;
      const reward = runReward(dist, claimed);
      const paid = Math.min(reward, Math.max(0, DAILY_EARN_CAP - earnedToday));
      const capped = paid < reward;

      tx.update(runRef, {
        status: "closed",
        distance: dist,
        coins: claimed,
        reward,
        paid,
        finishedAt: FieldValue.serverTimestamp(),
      });
      tx.update(userRef, {
        coins: FieldValue.increment(paid),
        bestDistance: best,
        earnedDay: day,
        earnedToday: earnedToday + paid,
      });
      if (paid > 0) {
        tx.set(userRef.collection("ledger").doc(), {
          type: "run",
          amount: paid,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
      return { accepted: true as const, coinsAdded: paid, capped, bestDistance: best };
    });

    if ("error" in out) return NextResponse.json(out, { status: 409 });
    return NextResponse.json(out);
  } catch (err) {
    console.error("run/finish failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}