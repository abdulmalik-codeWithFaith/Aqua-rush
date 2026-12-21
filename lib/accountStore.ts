"use client";

import { create } from "zustand";
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as fbSignOut,
  type User,
} from "firebase/auth";
import { doc, onSnapshot, writeBatch, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";
import { DEFAULT_VEHICLE } from "./vehicles";

export interface Profile {
  username: string;
  coins: number;
  bestDistance: number;
  owned: string[];
  selectedVehicle: string;
  streak: number;
  lastClaimDay: string | null;
}
export type AccountStatus = "loading" | "signedOut" | "needsUsername" | "ready";

interface AccountState {
  status: AccountStatus;
  user: User | null;
  profile: Profile | null;
  init: () => void;
  signUp: (email: string, password: string) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  claimUsername: (name: string) => Promise<string | null>;
  resetPassword: (email: string) => Promise<string | null>;
}

const USERNAME_RE = /^[A-Za-z0-9_]{3,16}$/;

function authMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  switch (code) {
    case "auth/email-already-in-use":
      return "That email already has an account. Try signing in.";
    case "auth/invalid-email":
      return "That email address looks wrong.";
    case "auth/weak-password":
      return "Use a password with at least 6 characters.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Wrong email or password.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a minute and try again.";
    case "auth/network-request-failed":
      return "No connection. Check your internet and try again.";
    default:
      return "Something went wrong. Please try again.";
  }
}

let started = false;
let unsubProfile: (() => void) | null = null;
let unsubWallet: (() => void) | null = null;
// The balance comes from the private wallet; accounts made before wallets existed still have it on the profile
let walletCoins: number | null = null;
let legacyCoins = 0;

export const useAccount = create<AccountState>((set) => ({
  status: "loading",
  user: null,
  profile: null,

  // Safe to call from several components: it only starts once
  init: () => {
    if (started) return;
    started = true;
    onAuthStateChanged(auth, (user) => {
      unsubProfile?.();
      unsubWallet?.();
      unsubProfile = null;
      unsubWallet = null;
      walletCoins = null;
      legacyCoins = 0;
      if (!user) {
        set({ status: "signedOut", user: null, profile: null });
        return;
      }
      set({ user, status: "loading" });

      unsubWallet = onSnapshot(
        doc(db, "users", user.uid, "private", "wallet"),
        (snap) => {
          walletCoins = snap.exists() ? ((snap.get("coins") as number) ?? 0) : null;
          set((s) => (s.profile ? { profile: { ...s.profile, coins: walletCoins ?? legacyCoins } } : {}));
        },
        () => {}
      );

      unsubProfile = onSnapshot(
        doc(db, "users", user.uid),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            const owned = Array.from(new Set([DEFAULT_VEHICLE, ...((d.owned as string[]) ?? [])]));
            const sel =
              typeof d.selectedVehicle === "string" && owned.includes(d.selectedVehicle)
                ? d.selectedVehicle
                : DEFAULT_VEHICLE;
            legacyCoins = (d.coins as number) ?? 0;
            set({
              status: "ready",
              profile: {
                username: d.username,
                coins: walletCoins ?? legacyCoins,
                bestDistance: d.bestDistance ?? 0,
                owned,
                selectedVehicle: sel,
                streak: d.streak ?? 0,
                lastClaimDay: d.lastClaimDay ?? null,
              },
            });
          } else {
            set({ status: "needsUsername", profile: null });
          }
        },
        () => set({ status: "needsUsername", profile: null })
      );
    });
  },

  signUp: async (email, password) => {
    try {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
      return null;
    } catch (e) {
      return authMessage(e);
    }
  },

  signIn: async (email, password) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return null;
    } catch (e) {
      return authMessage(e);
    }
  },

  signOut: async () => {
    await fbSignOut(auth);
  },

    resetPassword: async (email) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return null;
    } catch (e) {
      const code = (e as { code?: string })?.code ?? "";
      // Never reveal whether an account exists for that address
      if (code === "auth/user-not-found") return null;
      return authMessage(e);
    }
  },

  // Claims the name and creates the profile in one atomic batch. If the name is
  // already taken the security rules reject the whole batch.
  claimUsername: async (name) => {
    const user = auth.currentUser;
    if (!user) return "You are signed out. Sign in again.";
    const username = name.trim();
    if (!USERNAME_RE.test(username)) {
      return "Use 3 to 16 letters, numbers or underscores.";
    }
    const lower = username.toLowerCase();
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "usernames", lower), { uid: user.uid });
      batch.set(doc(db, "users", user.uid), {
        username,
        usernameLower: lower,
        coins: 0,
        bestDistance: 0,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      return null;
    } catch (e) {
      const code = (e as { code?: string })?.code ?? "";
      if (code === "permission-denied") return "That username is taken. Try another.";
      if (code === "unavailable") return "No connection. Check your internet and try again.";
      return "Could not save your username. Please try again.";
    }
  },
}));