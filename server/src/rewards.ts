import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebase";

// Coins for finishing a race with 2 or more players. Racing alone is practice and pays nothing.
const RACE_REWARDS = [300_000, 150_000, 75_000, 40_000];
const PARTICIPATION = 25_000; // finished, but outside the listed places
const MAX_PAID_RACES = 12; // per UTC day
const MIN_SECONDS = 15; // a finish faster than this is not paid

const ORDINALS = ["1st", "2nd", "3rd", "4th"];

export async function settleRace(opts: {
  uid: string;
  roomId: string;
  place: number;
  finished: boolean;
  humans: number;
  seconds: number;
}): Promise<{ paid: number; capped: boolean }> {
  if (opts.humans < 2) return { paid: 0, capped: false };

  const db = adminDb();
  const userRef = db.doc(`users/${opts.uid}`);
  const walletRef = db.doc(`users/${opts.uid}/private/wallet`);
  const markRef = db.doc(`raceResults/${opts.roomId}_${opts.uid}`);

  return db.runTransaction(async (tx) => {
    const [mark, user, wallet] = await Promise.all([tx.get(markRef), tx.get(userRef), tx.get(walletRef)]);
    // Already settled: report the earlier result and pay nothing more
    if (mark.exists) return { paid: (mark.get("paid") as number) ?? 0, capped: false };
    if (!user.exists) return { paid: 0, capped: false };

    const day = new Date().toISOString().slice(0, 10);
    const count = user.get("raceDay") === day ? ((user.get("raceCount") as number) ?? 0) : 0;

    let paid = 0;
    let capped = false;
    if (opts.finished && opts.seconds >= MIN_SECONDS) {
      if (count >= MAX_PAID_RACES) capped = true;
      else paid = RACE_REWARDS[opts.place - 1] ?? PARTICIPATION;
    }

    if (paid > 0) {
      // The balance lives in the private wallet (old accounts still have it on the profile)
      const current = wallet.exists ? ((wallet.get("coins") as number) ?? 0) : ((user.get("coins") as number) ?? 0);
      tx.set(walletRef, { coins: current + paid }, { merge: true });
      if (!wallet.exists && user.get("coins") !== undefined) tx.update(userRef, { coins: FieldValue.delete() });
    }
    tx.update(userRef, {
      races: FieldValue.increment(1),
      wins: FieldValue.increment(opts.finished && opts.place === 1 ? 1 : 0),
      raceDay: day,
      raceCount: paid > 0 ? count + 1 : count,
    });
    tx.set(markRef, {
      uid: opts.uid,
      roomId: opts.roomId,
      place: opts.place,
      paid,
      at: FieldValue.serverTimestamp(),
    });
    if (paid > 0) {
      tx.set(userRef.collection("ledger").doc(), {
        type: "race",
        amount: paid,
        other: `${ORDINALS[opts.place - 1] ?? `${opts.place}th`} place`,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    return { paid, capped };
  });
}