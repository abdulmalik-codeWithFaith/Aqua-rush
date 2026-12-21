import "dotenv/config";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "../src/firebase";

// Moves every old balance from the public profile into the private wallet. Safe to run twice.
async function main() {
  const db = adminDb();
  const snap = await db.collection("users").get();
  let moved = 0;
  for (const d of snap.docs) {
    if (d.get("coins") === undefined) continue;
    const wallet = db.doc(`users/${d.id}/private/wallet`);
    await db.runTransaction(async (tx) => {
      const [u, w] = await Promise.all([tx.get(d.ref), tx.get(wallet)]);
      if (u.get("coins") === undefined) return;
      if (!w.exists) tx.set(wallet, { coins: (u.get("coins") as number) ?? 0 });
      tx.update(d.ref, { coins: FieldValue.delete() });
    });
    moved++;
  }
  console.log(`Moved ${moved} balances to private wallets.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });