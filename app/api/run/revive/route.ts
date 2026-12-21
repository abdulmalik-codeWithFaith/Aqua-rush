import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";
import { REVIVE_COSTS } from "@/lib/revive";
import { balanceOf, changeBalance, walletRef } from "@/lib/wallet";

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let runId: unknown;
  try {
    runId = ((await req.json()) as { runId?: unknown }).runId;
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  if (typeof runId !== "string" || runId.length < 5 || runId.length > 40) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }

  const db = adminDb();
  const userRef = db.doc(`users/${uid}`);
  const runRef = userRef.collection("runs").doc(runId);

  try {
    const out = await db.runTransaction(async (tx) => {
      const [run, user, wallet] = await Promise.all([tx.get(runRef), tx.get(userRef), tx.get(walletRef(userRef))]);
      if (!run.exists || run.get("status") !== "open" || !user.exists) {
        return { error: "invalid-run" as const };
      }
      // The price depends on how many saves this run has already used, and is decided here
      const used = (run.get("revives") as number | undefined) ?? 0;
      const cost = REVIVE_COSTS[used];
      if (cost === undefined) return { error: "limit" as const };
      if (balanceOf(user, wallet) < cost) return { error: "insufficient" as const };

      tx.update(runRef, { revives: used + 1 });
      changeBalance(tx, userRef, user, wallet, -cost);
      tx.set(userRef.collection("ledger").doc(), {
        type: "revive",
        amount: cost,
        other: `Save Me ${used + 1}`,
        createdAt: FieldValue.serverTimestamp(),
      });
      return { ok: true as const, cost };
    });

    if (out.error) return NextResponse.json(out, { status: 409 });
    return NextResponse.json(out);
  } catch (err) {
    console.error("run/revive failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}