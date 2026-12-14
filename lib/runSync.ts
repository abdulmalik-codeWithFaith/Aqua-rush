"use client";

import { create } from "zustand";
import { auth } from "./firebase";

export type SaveStatus = "idle" | "guest" | "saving" | "saved" | "error";

export const useRunSave = create<{ status: SaveStatus; coinsAdded: number; capped: boolean }>(() => ({
  status: "idle",
  coinsAdded: 0,
  capped: false,
}));

let currentRunId: string | null = null;
let starting: Promise<void> | null = null;

async function post(path: string, body: object): Promise<Response | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const token = await user.getIdToken();
  return fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

// Called when a run begins. A failure only means this run will not be saved.
export function beginRunOnServer() {
  currentRunId = null;
  useRunSave.setState({ status: "idle", coinsAdded: 0, capped: false });
  starting = (async () => {
    try {
      const res = await post("/api/run/start", {});
      if (res?.ok) currentRunId = ((await res.json()) as { runId: string }).runId;
    } catch {
      /* offline: the run just will not be saved */
    }
  })();
}

// Called when a run ends
export async function finishRunOnServer(distance: number, coins: number, nearMisses = 0, smashed = 0) {
  if (!auth.currentUser) {
    useRunSave.setState({ status: "guest", coinsAdded: 0, capped: false });
    return;
  }
  await starting; // in case the run ended before the start request returned
  const runId = currentRunId;
  currentRunId = null;
  if (!runId) {
    useRunSave.setState({ status: "error", coinsAdded: 0, capped: false });
    return;
  }
  useRunSave.setState({ status: "saving" });
  try {
    const res = await post("/api/run/finish", { runId, distance, coins, nearMisses, smashed });
    if (res?.ok) {
      const data = (await res.json()) as { accepted: boolean; coinsAdded: number; capped?: boolean };
      useRunSave.setState(
        data.accepted
          ? { status: "saved", coinsAdded: data.coinsAdded, capped: !!data.capped }
          : { status: "error", coinsAdded: 0, capped: false }
      );
    } else {
      useRunSave.setState({ status: "error", coinsAdded: 0, capped: false });
    }
  } catch {
    useRunSave.setState({ status: "error", coinsAdded: 0, capped: false });
  }
}

export async function reviveOnServer(): Promise<{ ok: true } | { ok: false; message: string }> {
  await starting;
  const runId = currentRunId;
  if (!runId) return { ok: false, message: "This run isn't being saved, so it can't be continued." };
  try {
    const res = await post("/api/run/revive", { runId });
    const data = (await res?.json().catch(() => ({}))) as { ok?: boolean; error?: string } | undefined;
    if (res?.ok && data?.ok) return { ok: true };
    switch (data?.error) {
      case "insufficient":
        return { ok: false, message: "You don't have enough coins." };
      case "limit":
        return { ok: false, message: "No more saves in this run." };
      default:
        return { ok: false, message: "Could not take payment. Try again." };
    }
  } catch {
    return { ok: false, message: "No connection. Check your internet and try again." };
  }
}