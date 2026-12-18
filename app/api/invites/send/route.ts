import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";

const UID_RE = /^[A-Za-z0-9]{20,40}$/;
const CODE_RE = /^[A-Z0-9]{5}$/;
const INVITE_MINUTES = 10;

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: { uid?: unknown; code?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const target = body.uid;
  const code = typeof body.code === "string" ? body.code.toUpperCase() : "";
  if (typeof target !== "string" || !UID_RE.test(target) || target === uid || !CODE_RE.test(code)) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }

  const db = adminDb();
  const meRef = db.doc(`users/${uid}`);
  const friend = await meRef.collection("friends").doc(target).get();
  if (!friend.exists) return NextResponse.json({ error: "not-friends" }, { status: 403 });

  // Check with the race server that the room really exists and still has space
  const base = (process.env.NEXT_PUBLIC_RACE_SERVER_URL ?? "").replace(/^ws/, "http");
  if (!base) return NextResponse.json({ error: "race-down" }, { status: 503 });
  try {
    const res = await fetch(`${base}/room/${code}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return NextResponse.json({ error: "no-room" }, { status: 404 });
    if (res.status === 409) return NextResponse.json({ error: "room-closed" }, { status: 409 });
    if (!res.ok) return NextResponse.json({ error: "race-down" }, { status: 503 });
  } catch {
    return NextResponse.json({ error: "race-down" }, { status: 503 });
  }

  const inviteRef = db.doc(`users/${target}/invites/${uid}`);
  try {
    const out = await db.runTransaction(async (tx) => {
      const [me, existing] = await Promise.all([tx.get(meRef), tx.get(inviteRef)]);
      if (!me.exists) return { error: "no-user" as const };
      const sent = (existing.get("createdAt") as number | undefined) ?? 0;
      if (Date.now() - sent < 20_000) return { error: "too-fast" as const };
      tx.set(inviteRef, {
        username: me.get("username"),
        code,
        createdAt: Date.now(),
        expiresAt: Date.now() + INVITE_MINUTES * 60_000,
        at: FieldValue.serverTimestamp(),
      });
      return { ok: true as const };
    });
    if (out.error) return NextResponse.json(out, { status: out.error === "too-fast" ? 429 : 404 });
    return NextResponse.json(out);
  } catch (err) {
    console.error("invites/send failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}