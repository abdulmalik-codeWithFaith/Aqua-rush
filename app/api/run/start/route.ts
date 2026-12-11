import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = adminDb();
  const userRef = db.doc(`users/${uid}`);
  const runRef = userRef.collection("runs").doc();

  try {
    const result = await db.runTransaction(async (tx) => {
      const user = await tx.get(userRef);
      if (!user.exists) return "no-profile" as const;
      // Stops rapid-fire run creation
      const last = user.get("lastRunStart")?.toMillis?.() ?? 0;
      if (Date.now() - last < 3000) return "too-fast" as const;
      tx.update(userRef, { lastRunStart: FieldValue.serverTimestamp() });
      tx.set(runRef, { startedAt: FieldValue.serverTimestamp(), status: "open" });
      return "ok" as const;
    });
    if (result === "no-profile") return NextResponse.json({ error: "no-profile" }, { status: 409 });
    if (result === "too-fast") return NextResponse.json({ error: "too-fast" }, { status: 429 });
    return NextResponse.json({ runId: runRef.id });
  } catch (err) {
    console.error("run/start failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}