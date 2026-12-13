"use client";

import { auth } from "./firebase";

export type GarageResult = { ok: true } | { ok: false; message: string };

async function call(path: string, vehicleId: string): Promise<GarageResult> {
  const user = auth.currentUser;
  if (!user) return { ok: false, message: "You are signed out. Sign in again." };
  try {
    const token = await user.getIdToken();
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ vehicleId }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) return { ok: true };
    switch (data.error) {
      case "insufficient":
        return { ok: false, message: "You don't have enough coins yet." };
      case "not-owned":
        return { ok: false, message: "You haven't unlocked that vehicle." };
      case "no-vehicle":
        return { ok: false, message: "That vehicle doesn't exist." };
      case "unauthorized":
        return { ok: false, message: "You are signed out. Sign in again." };
      default:
        return { ok: false, message: "Something went wrong. Try again." };
    }
  } catch {
    return { ok: false, message: "No connection. Check your internet and try again." };
  }
}

export const buyVehicle = (id: string) => call("/api/garage/buy", id);
export const selectVehicle = (id: string) => call("/api/garage/select", id);