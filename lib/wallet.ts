import { FieldValue, type DocumentReference, type DocumentSnapshot, type Transaction } from "firebase-admin/firestore";

// Coins live in users/{uid}/private/wallet, which only the owner can read and only the server can write.
export const walletRef = (userRef: DocumentReference) => userRef.collection("private").doc("wallet");

// Accounts made before wallets existed still have their balance on the profile, so look there too.
export function balanceOf(user: DocumentSnapshot, wallet: DocumentSnapshot): number {
  return wallet.exists ? ((wallet.get("coins") as number) ?? 0) : ((user.get("coins") as number) ?? 0);
}

// Adds (or subtracts) coins. Call it after all reads in the transaction.
// The first time an old account is touched, its balance moves to the wallet.
export function changeBalance(
  tx: Transaction,
  userRef: DocumentReference,
  user: DocumentSnapshot,
  wallet: DocumentSnapshot,
  delta: number
): number {
  const next = balanceOf(user, wallet) + delta;
  tx.set(walletRef(userRef), { coins: next }, { merge: true });
  if (!wallet.exists && user.get("coins") !== undefined) {
    tx.update(userRef, { coins: FieldValue.delete() });
  }
  return next;
}