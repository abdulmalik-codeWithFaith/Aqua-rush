import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";

const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;
const MAX_FRIENDS = 50;

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let username: unknown;
  try {
    username = ((await req.json()) as { username?: unknown }).username;
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  if (typeof username !== "string" || !NAME_RE.test(username)) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }

  const db = adminDb();
  const nameDoc = await db.doc(`usernames/${username.toLowerCase()}`).get();
  if (!nameDoc.exists) return NextResponse.json({ error: "no-user" }, { status: 404 });
  const other = nameDoc.get("uid") as string;
  if (other === uid) return NextResponse.json({ error: "self" }, { status: 400 });

  const meRef = db.doc(`users/${uid}`);
  const otherRef = db.doc(`users/${other}`);
  const friendRef = meRef.collection("friends").doc(other);
  const theirFriendRef = otherRef.collection("friends").doc(uid);
  const incomingRef = meRef.collection("requests").doc(other);
  const outgoingRef = otherRef.collection("requests").doc(uid);

  try {
    const out = await db.runTransaction(async (tx) => {
      const [me, them, friend, incoming, outgoing] = await Promise.all([
        tx.get(meRef),
        tx.get(otherRef),
        tx.get(friendRef),
        tx.get(incomingRef),
        tx.get(outgoingRef),
      ]);
      if (!me.exists || !them.exists) return { error: "no-user" as const };
      if (friend.exists) return { ok: true as const, state: "friends" as const };

      const last = me.get("lastSocialAt")?.toMillis?.() ?? 0;
      if (Date.now() - last < 2000) return { error: "too-fast" as const };

      const myName = me.get("username") as string;
      const theirName = them.get("username") as string;
      const stamp = FieldValue.serverTimestamp();

      // They already asked you: asking back makes you friends
      if (incoming.exists) {
        if (((me.get("friendCount") as number) ?? 0) >= MAX_FRIENDS || ((them.get("friendCount") as number) ?? 0) >= MAX_FRIENDS) {
          return { error: "friend-limit" as const };
        }
        tx.set(friendRef, { username: theirName, since: stamp });
        tx.set(theirFriendRef, { username: myName, since: stamp });
        tx.delete(incomingRef);
        tx.update(meRef, { friendCount: FieldValue.increment(1), lastSocialAt: stamp });
        tx.update(otherRef, { friendCount: FieldValue.increment(1) });
        return { ok: true as const, state: "friends" as const };
      }

      if (outgoing.exists) return { ok: true as const, state: "pending" as const };
      if (((me.get("friendCount") as number) ?? 0) >= MAX_FRIENDS) return { error: "friend-limit" as const };

      tx.set(outgoingRef, { username: myName, at: stamp });
      tx.update(meRef, { lastSocialAt: stamp });
      return { ok: true as const, state: "sent" as const };
    });

    if (out.error) {
      const status = out.error === "too-fast" ? 429 : out.error === "no-user" ? 404 : 409;
      return NextResponse.json(out, { status });
    }
    return NextResponse.json(out);
  } catch (err) {
    console.error("friends/request failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}