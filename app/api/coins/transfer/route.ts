import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";
import { LIMITS } from "@/lib/transferLimits";
import { balanceOf, changeBalance, walletRef } from "@/lib/wallet";

const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;
const KEY_RE = /^[A-Za-z0-9]{16,64}$/;

const STATUS: Record<string, number> = {
  "no-user": 404,
  self: 400,
  "too-new": 403,
  "too-fast": 429,
  "daily-limit": 429,
  insufficient: 409,
};

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: { to?: unknown; amount?: unknown; key?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const { to, amount, key } = body;
  if (
    typeof to !== "string" ||
    !NAME_RE.test(to) ||
    typeof key !== "string" ||
    !KEY_RE.test(key) ||
    !Number.isInteger(amount) ||
    (amount as number) < LIMITS.minAmount ||
    (amount as number) > LIMITS.maxPerTransfer
  ) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const coins = amount as number;

  const db = adminDb();
  const nameDoc = await db.doc(`usernames/${to.toLowerCase()}`).get();
  if (!nameDoc.exists) return NextResponse.json({ error: "no-user" }, { status: 404 });
  const toUid = nameDoc.get("uid") as string;
  if (toUid === uid) return NextResponse.json({ error: "self" }, { status: 400 });

  const senderRef = db.doc(`users/${uid}`);
  const receiverRef = db.doc(`users/${toUid}`);
  const transferRef = db.doc(`transfers/${uid}_${key}`);

  try {
    const out = await db.runTransaction(async (tx) => {
      // All reads first
      const [done, sender, receiver, sWallet, rWallet] = await Promise.all([
        tx.get(transferRef),
        tx.get(senderRef),
        tx.get(receiverRef),
        tx.get(walletRef(senderRef)),
        tx.get(walletRef(receiverRef)),
      ]);

      // Same key again: report the earlier result, move nothing
      if (done.exists) return { ok: true as const, balance: balanceOf(sender, sWallet) };
      if (!sender.exists || !receiver.exists) return { error: "no-user" as const };

      const now = Date.now();
      const created = sender.get("createdAt")?.toMillis?.() ?? 0;
      if (now - created < LIMITS.minAccountAgeMs) {
        const hours = Math.ceil((LIMITS.minAccountAgeMs - (now - created)) / 3_600_000);
        return { error: "too-new" as const, hours };
      }
      const last = sender.get("lastTransferAt")?.toMillis?.() ?? 0;
      if (now - last < LIMITS.cooldownMs) return { error: "too-fast" as const };

      const day = new Date(now).toISOString().slice(0, 10);
      const sentToday = sender.get("sentDay") === day ? ((sender.get("sentToday") as number) ?? 0) : 0;
      if (sentToday + coins > LIMITS.maxPerDay) {
        return { error: "daily-limit" as const, remaining: Math.max(0, LIMITS.maxPerDay - sentToday) };
      }

      const balance = balanceOf(sender, sWallet);
      if (balance < coins) return { error: "insufficient" as const, balance };

      const senderName = sender.get("username") as string;
      const receiverName = receiver.get("username") as string;
      const stamp = FieldValue.serverTimestamp();

      changeBalance(tx, senderRef, sender, sWallet, -coins);
      changeBalance(tx, receiverRef, receiver, rWallet, coins);
      tx.update(senderRef, { sentDay: day, sentToday: sentToday + coins, lastTransferAt: stamp });
      tx.set(transferRef, { from: uid, to: toUid, fromName: senderName, toName: receiverName, amount: coins, createdAt: stamp });
      tx.set(senderRef.collection("ledger").doc(), { type: "sent", amount: coins, other: receiverName, createdAt: stamp });
      tx.set(receiverRef.collection("ledger").doc(), { type: "received", amount: coins, other: senderName, createdAt: stamp });

      return { ok: true as const, balance: balance - coins };
    });

    if (out.error) {
      return NextResponse.json(out, { status: STATUS[out.error] ?? 400 });
    }
    return NextResponse.json(out);
  } catch (err) {
    console.error("coins/transfer failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}