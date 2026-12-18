"use client";

import { auth } from "./firebase";

export type SocialResult = { ok: true; state?: string } | { ok: false; message: string };

async function call(path: string, body: object): Promise<SocialResult> {
  const user = auth.currentUser;
  if (!user) return { ok: false, message: "You are signed out. Sign in again." };
  try {
    const token = await user.getIdToken();
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; state?: string; error?: string };
    if (res.ok && data.ok) return { ok: true, state: data.state };
    switch (data.error) {
      case "no-user":
        return { ok: false, message: "No player has that username." };
      case "self":
        return { ok: false, message: "That's you." };
      case "too-fast":
        return { ok: false, message: "Slow down a moment, then try again." };
      case "friend-limit":
        return { ok: false, message: "A friends list is full (50 friends)." };
      case "not-friends":
        return { ok: false, message: "You can only invite friends." };
      case "no-room":
        return { ok: false, message: "That room doesn't exist any more." };
      case "room-closed":
        return { ok: false, message: "That room is full or already racing." };
      case "race-down":
        return { ok: false, message: "The race server isn't answering. Try again in a minute." };
      case "no-request":
        return { ok: false, message: "That request is no longer there." };
      case "unauthorized":
        return { ok: false, message: "You are signed out. Sign in again." };
      default:
        return { ok: false, message: "Something went wrong. Try again." };
    }
  } catch {
    return { ok: false, message: "No connection. Check your internet and try again." };
  }
}

export const requestFriend = (username: string) => call("/api/friends/request", { username });
export const respondFriend = (uid: string, accept: boolean) => call("/api/friends/respond", { uid, accept });
export const removeFriend = (uid: string) => call("/api/friends/remove", { uid });
export const inviteFriend = (uid: string, code: string) => call("/api/invites/send", { uid, code });
export const dismissInvite = (uid: string) => call("/api/invites/dismiss", { uid });