import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";
import { missionsForDay, utcDay } from "@/lib/missions";
import { changeBalance, walletRef } from "@/lib/wallet";

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let missionId: unknown;
  try {
    missionId = ((await req.json()) as { missionId?: unknown }).missionId;
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }

  // Reward and target come from the server's own definition, never from the request
  const day = utcDay();
  const mission = missionsForDay(day).find((m) => m.id === missionId);
  if (!mission) return NextResponse.json({ error: "no-mission" }, { status: 400 });

  const db = adminDb();
  const userRef = db.doc(`users/${uid}`);
  const dailyRef = userRef.collection("daily").doc("today");

  try {
    const out = await db.runTransaction(async (tx) => {
      const [user, daily, wallet] = await Promise.all([tx.get(userRef), tx.get(dailyRef), tx.get(walletRef(userRef))]);
      if (!user.exists) return { error: "no-user" as const };
      if (daily.get("day") !== day) return { error: "not-done" as const };

      const claimed = (daily.get("claimed") as Record<string, boolean>) ?? {};
      if (claimed[mission.id]) return { error: "already" as const };
      const progress = ((daily.get("progress") as Record<string, number>) ?? {})[mission.id] ?? 0;
      if (progress < mission.target) return { error: "not-done" as const };

      tx.update(dailyRef, { [`claimed.${mission.id}`]: true });
      changeBalance(tx, userRef, user, wallet, mission.reward);
      tx.set(userRef.collection("ledger").doc(), {
        type: "mission",
        amount: mission.reward,
        other: mission.title,
        createdAt: FieldValue.serverTimestamp(),
      });
      return { ok: true as const, reward: mission.reward };
    });

    if ("error" in out) return NextResponse.json(out, { status: out.error === "no-user" ? 404 : 409 });
    return NextResponse.json(out);
  } catch (err) {
    console.error("daily/mission failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}