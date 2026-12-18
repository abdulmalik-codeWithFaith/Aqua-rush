import { NextResponse } from "next/server";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";

const UID_RE = /^[A-Za-z0-9]{20,40}$/;

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let from: unknown;
  try {
    from = ((await req.json()) as { uid?: unknown }).uid;
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  if (typeof from !== "string" || !UID_RE.test(from)) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  try {
    await adminDb().doc(`users/${uid}/invites/${from}`).delete();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("invites/dismiss failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}