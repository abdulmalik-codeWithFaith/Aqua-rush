"use client";

import { create } from "zustand";
import { auth } from "./firebase";

export type SaveStatus = "idle" | "guest" | "saving" | "saved" | "error";

export const useRunSave = create<{ status: SaveStatus; coinsAdded: number }>(() => ({
  status: "idle",
  coinsAdded: 0,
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
  useRunSave.setState({ status: "idle", coinsAdded: 0 });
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
export async function finishRunOnServer(distance: number, coins: number) {
  if (!auth.currentUser) {
    useRunSave.setState({ status: "guest", coinsAdded: 0 });
    return;
  }
  await starting; // in case the run ended before the start request returned
  const runId = currentRunId;
  currentRunId = null;
  if (!runId) {
    useRunSave.setState({ status: "error", coinsAdded: 0 });
    return;
  }
  useRunSave.setState({ status: "saving" });
  try {
    const res = await post("/api/run/finish", { runId, distance, coins });
    if (res?.ok) {
      const data = (await res.json()) as { accepted: boolean; coinsAdded: number };
      useRunSave.setState(
        data.accepted ? { status: "saved", coinsAdded: data.coinsAdded } : { status: "error", coinsAdded: 0 }
      );
    } else {
      useRunSave.setState({ status: "error", coinsAdded: 0 });
    }
  } catch {
    useRunSave.setState({ status: "error", coinsAdded: 0 });
  }
}