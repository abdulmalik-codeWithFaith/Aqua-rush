"use client";

import { auth } from "./firebase";

export type ClaimResult = { ok: true; reward: number; streak?: number } | { ok: false; message: string };

async function call(path: string, body: object): Promise<ClaimResult> {
  const user = auth.currentUser;
  if (!user) return { ok: false, message: "You are signed out. Sign in again." };
  try {
    const token = await user.getIdToken();
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; reward?: number; streak?: number; error?: string };
    if (res.ok && data.ok) return { ok: true, reward: data.reward ?? 0, streak: data.streak };
    switch (data.error) {
      case "already":
        return { ok: false, message: "Already claimed." };
      case "not-done":
        return { ok: false, message: "Finish the mission first." };
      case "no-mission":
        return { ok: false, message: "That mission isn't active today." };
      case "unauthorized":
        return { ok: false, message: "You are signed out. Sign in again." };
      default:
        return { ok: false, message: "Something went wrong. Try again." };
    }
  } catch {
    return { ok: false, message: "No connection. Check your internet and try again." };
  }
}

export const claimLogin = () => call("/api/daily/login", {});
export const claimMission = (missionId: string) => call("/api/daily/mission", { missionId });