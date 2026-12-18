import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";

const UID_RE = /^[A-Za-z0-9]{20,40}$/;

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let other: unknown;
  try {
    other = ((await req.json()) as { uid?: unknown }).uid;
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  if (typeof other !== "string" || !UID_RE.test(other) || other === uid) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }

  const db = adminDb();
  const meRef = db.doc(`users/${uid}`);
  const otherRef = db.doc(`users/${other}`);
  const mine = meRef.collection("friends").doc(other);
  const theirs = otherRef.collection("friends").doc(uid);

  try {
    await db.runTransaction(async (tx) => {
      const [a, b] = await Promise.all([tx.get(mine), tx.get(theirs)]);
      if (a.exists) {
        tx.delete(mine);
        tx.update(meRef, { friendCount: FieldValue.increment(-1) });
      }
      if (b.exists) {
        tx.delete(theirs);
        tx.update(otherRef, { friendCount: FieldValue.increment(-1) });
      }
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("friends/remove failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}