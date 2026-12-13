"use client";

import { auth } from "./firebase";

export type SendResult =
  | { ok: true; balance: number }
  | { ok: false; message: string; retryable: boolean };

// getRandomValues also works on plain http, unlike randomUUID (handy when testing on a phone over wifi)
export function newKey(): string {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sendCoins(to: string, amount: number, key: string): Promise<SendResult> {
  const user = auth.currentUser;
  if (!user) return { ok: false, message: "You are signed out. Sign in again.", retryable: false };
  try {
    const token = await user.getIdToken();
    const res = await fetch("/api/coins/transfer", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ to, amount, key }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      balance?: number;
      error?: string;
      hours?: number;
      remaining?: number;
    };
    if (res.ok && data.ok) return { ok: true, balance: data.balance ?? 0 };

    const fail = (message: string): SendResult => ({ ok: false, message, retryable: false });
    switch (data.error) {
      case "no-user":
        return fail("No player has that username.");
      case "self":
        return fail("You can't send coins to yourself.");
      case "too-new":
        return fail(`New accounts can send coins after 24 hours. About ${data.hours ?? 24} hours to go.`);
      case "too-fast":
        return fail("Wait a few seconds before sending again.");
      case "daily-limit":
        return fail(`Daily limit reached. You can send ${data.remaining ?? 0} more coins today.`);
      case "insufficient":
        return fail("You don't have enough coins.");
      case "unauthorized":
        return fail("You are signed out. Sign in again.");
      case "bad-request":
        return fail("Enter a valid username and an amount from 1 to 500,000.");
      default:
        return { ok: false, message: "Something went wrong. Try again.", retryable: true };
    }
  } catch {
    return { ok: false, message: "No connection. Check your internet and try again.", retryable: true };
  }
}