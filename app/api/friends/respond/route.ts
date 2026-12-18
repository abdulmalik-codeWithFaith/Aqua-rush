import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";

const UID_RE = /^[A-Za-z0-9]{20,40}$/;
const MAX_FRIENDS = 50;

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: { uid?: unknown; accept?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const other = body.uid;
  if (typeof other !== "string" || !UID_RE.test(other) || other === uid || typeof body.accept !== "boolean") {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const accept = body.accept;

  const db = adminDb();
  const meRef = db.doc(`users/${uid}`);
  const otherRef = db.doc(`users/${other}`);
  const reqRef = meRef.collection("requests").doc(other);

  try {
    const out = await db.runTransaction(async (tx) => {
      const [request, me, them] = await Promise.all([tx.get(reqRef), tx.get(meRef), tx.get(otherRef)]);
      if (!request.exists) return { error: "no-request" as const };
      if (!accept) {
        tx.delete(reqRef);
        return { ok: true as const, state: "declined" as const };
      }
      if (!me.exists || !them.exists) return { error: "no-user" as const };
      if (((me.get("friendCount") as number) ?? 0) >= MAX_FRIENDS || ((them.get("friendCount") as number) ?? 0) >= MAX_FRIENDS) {
        return { error: "friend-limit" as const };
      }
      const stamp = FieldValue.serverTimestamp();
      tx.set(meRef.collection("friends").doc(other), { username: them.get("username"), since: stamp });
      tx.set(otherRef.collection("friends").doc(uid), { username: me.get("username"), since: stamp });
      tx.delete(reqRef);
      tx.update(meRef, { friendCount: FieldValue.increment(1) });
      tx.update(otherRef, { friendCount: FieldValue.increment(1) });
      return { ok: true as const, state: "friends" as const };
    });

    if (out.error) return NextResponse.json(out, { status: out.error === "friend-limit" ? 409 : 404 });
    return NextResponse.json(out);
  } catch (err) {
    console.error("friends/respond failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}