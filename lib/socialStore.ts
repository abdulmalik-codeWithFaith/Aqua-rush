"use client";

import { create } from "zustand";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";

export interface Friend {
  uid: string;
  username: string;
}
export interface Invite extends Friend {
  code: string;
  expiresAt: number;
}

export const useSocial = create<{ friends: Friend[]; requests: Friend[]; invites: Invite[] }>(() => ({
  friends: [],
  requests: [],
  invites: [],
}));

let current: string | null = null;
let unsubs: (() => void)[] = [];

// Starts (or stops, with null) the live lists for the signed-in player. Safe to call repeatedly.
export function startSocial(uid: string | null) {
  if (uid === current) return;
  unsubs.forEach((u) => u());
  unsubs = [];
  current = uid;
  if (!uid) {
    useSocial.setState({ friends: [], requests: [], invites: [] });
    return;
  }
  const byName = (a: Friend, b: Friend) => a.username.localeCompare(b.username);
  unsubs.push(
    onSnapshot(
      collection(db, "users", uid, "friends"),
      (s) => useSocial.setState({ friends: s.docs.map((d) => ({ uid: d.id, username: d.get("username") as string })).sort(byName) }),
      () => {}
    ),
    onSnapshot(
      collection(db, "users", uid, "requests"),
      (s) => useSocial.setState({ requests: s.docs.map((d) => ({ uid: d.id, username: d.get("username") as string })).sort(byName) }),
      () => {}
    ),
    onSnapshot(
      collection(db, "users", uid, "invites"),
      (s) =>
        useSocial.setState({
          invites: s.docs.map((d) => ({
            uid: d.id,
            username: d.get("username") as string,
            code: d.get("code") as string,
            expiresAt: (d.get("expiresAt") as number) ?? 0,
          })),
        }),
      () => {}
    )
  );
}