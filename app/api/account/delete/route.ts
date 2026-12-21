import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb, uidFromRequest } from "@/lib/firebaseAdmin";

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let confirm: unknown;
  try {
    confirm = ((await req.json()) as { confirm?: unknown }).confirm;
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  if (confirm !== "DELETE") return NextResponse.json({ error: "bad-request" }, { status: 400 });

  const db = adminDb();
  const userRef = db.doc(`users/${uid}`);

  try {
    const user = await userRef.get();
    const lower = user.get("usernameLower") as string | undefined;

    // Take this player out of their friends' lists
    const friends = await userRef.collection("friends").get();
    for (const f of friends.docs) {
      const theirs = db.doc(`users/${f.id}`);
      const mine = theirs.collection("friends").doc(uid);
      try {
        await db.runTransaction(async (tx) => {
          const s = await tx.get(mine);
          if (s.exists) {
            tx.delete(mine);
            tx.update(theirs, { friendCount: FieldValue.increment(-1) });
          }
        });
      } catch {
        /* that friend's account may already be gone */
      }
    }

    // Free the username, then delete the profile and everything under it (wallet, history, runs...)
    if (lower) await db.doc(`usernames/${lower}`).delete();
    await db.recursiveDelete(userRef);
    await adminAuth().deleteUser(uid);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("account/delete failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}