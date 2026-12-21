import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";
import { LOGIN_REWARDS, utcDay } from "@/lib/missions";
import { changeBalance, walletRef } from "@/lib/wallet";

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = adminDb();
  const userRef = db.doc(`users/${uid}`);

  try {
    const out = await db.runTransaction(async (tx) => {
      const [user, wallet] = await Promise.all([tx.get(userRef), tx.get(walletRef(userRef))]);
      if (!user.exists) return { error: "no-user" as const };

      const today = utcDay();
      const last = user.get("lastClaimDay") as string | undefined;
      if (last === today) return { error: "already" as const };

      // Claimed yesterday: the streak continues. Any longer gap: it restarts.
      const streak = (last === utcDay(-1) ? ((user.get("streak") as number) ?? 0) : 0) + 1;
      const reward = LOGIN_REWARDS[(streak - 1) % LOGIN_REWARDS.length];

      changeBalance(tx, userRef, user, wallet, reward);
      tx.update(userRef, { streak, lastClaimDay: today });
      tx.set(userRef.collection("ledger").doc(), {
        type: "daily",
        amount: reward,
        other: `Day ${streak}`,
        createdAt: FieldValue.serverTimestamp(),
      });
      return { ok: true as const, reward, streak };
    });

    if ("error" in out) return NextResponse.json(out, { status: out.error === "already" ? 409 : 404 });
    return NextResponse.json(out);
  } catch (err) {
    console.error("daily/login failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}