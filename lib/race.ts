"use client";

import { Client, Room } from "colyseus.js";
import { create } from "zustand";
import { auth } from "./firebase";
import { getVehicle, modsFor } from "./vehicles";
import { BOX_ROWS, ITEM_NAMES, stepLateral } from "./raceSim";
import type { OtherBoat } from "./raceFrame";
import { sfx } from "@/game/audio";

const WS_URL = process.env.NEXT_PUBLIC_RACE_SERVER_URL ?? "ws://localhost:2567";
const HTTP_URL = WS_URL.replace(/^ws/, "http");

export type RaceStatus = "idle" | "connecting" | "lobby" | "countdown" | "racing" | "finished" | "error";

export interface LobbyPlayer {
  id: string;
  username: string;
  vehicle: string;
  ready: boolean;
  host: boolean;
}
export interface LobbyInfo {
  phase: string;
  mode: "quick" | "private";
  code: string | null;
  hostId: string;
  startsIn: number | null;
  players: LobbyPlayer[];
}
export interface ResultRow {
  id: string;
  username: string;
  place: number;
  time: number | null;
  reward: number;
  finished: boolean;
}
export interface ResultsInfo {
  humans: number;
  rows: ResultRow[];
}
interface SnapPlayer {
  i: string;
  x: number;
  p: number;
  s: number;
  b: number;
  f: number;
  k: number;
  u: number;
  it: number;
  sd: number;
  sl: number;
  sp: number;
  tb: number;
}
interface SnapShot {
  i: number;
  k: number;
  x: number;
  p: number;
  v: number;
}
interface SnapTrap {
  i: number;
  x: number;
  p: number;
}
interface Snap {
  st: number;
  ph: string;
  cd: number;
  t: number;
  pl: SnapPlayer[];
  sh?: SnapShot[];
  tr?: SnapTrap[];
}
export interface RaceEvent {
  t: string;
  id?: string;
  k?: string | number;
  x?: number;
  p?: number;
  tg?: string;
}

interface RaceStore {
  status: RaceStatus;
  error: string | null;
  notice: string | null;
  myId: string | null;
  lobby: LobbyInfo | null;
  results: ResultsInfo | null;
}

export const useRace = create<RaceStore>(() => ({
  status: "idle",
  error: null,
  notice: null,
  myId: null,
  lobby: null,
  results: null,
}));

function freshMe() {
  return {
    x: 0,
    vx: 0,
    p: 0,
    pTarget: 0,
    pSpeed: 0,
    pAt: 0,
    speed: 0,
    cv: 0,
    boost: false,
    finished: false,
    place: 0,
    bumpAt: -1e9,
    hitAt: -1e9,
    init: false,
    item: 0,
    itemAt: -1e9,
    shield: false,
    slowed: false,
    spun: false,
    turbo: false,
  };
}
// Measures how late updates arrive, so remote boats can be drawn smoothly
function freshNet() {
  return { lastAt: 0, gap: 0, off: 0, offInit: false, jitter: 0, delay: 150, hist: [] as number[] };
} 
// Live race data changes every frame, so it lives outside React state
export const live = {
  ph: "lobby",
  cd: 0,
  elapsed: 0,
  steer: 0,
  sendAcc: 0,
  mods: { speed: 1, steer: 1 },
  snaps: [] as { t: number; st: number; pl: SnapPlayer[] }[],
  net: freshNet(),
  shots: [] as (SnapShot & { at: number })[],
  traps: [] as SnapTrap[],
  events: [] as RaceEvent[],
  takenRows: new Set<number>(),
  toast: { text: "", at: -1e9 },
  me: freshMe(),
};

function resetLive() {
  live.ph = "lobby";
  live.cd = 0;
  live.elapsed = 0;
  live.steer = 0;
  live.sendAcc = 0;
  live.snaps = [];
  live.net = freshNet();
  live.shots = [];
  live.traps = [];
  live.events = [];
  live.takenRows = new Set();
  live.toast = { text: "", at: -1e9 };
  live.me = freshMe();
}

function toast(text: string) {
  live.toast = { text, at: performance.now() };
}

let client: Client | null = null;
let room: Room | null = null;

const getClient = () => (client ??= new Client(WS_URL));

// Tells "the server isn't there" apart from "the server said no"
async function serverUp(): Promise<boolean> {
  try {
    const r = await fetch(`${HTTP_URL}/`, { cache: "no-store" });
    return r.ok;
  } catch {
    return false;
  }
}

const DOWN = `Can't reach the race server at ${WS_URL}. Start it with "npm run dev" inside the server folder, or check NEXT_PUBLIC_RACE_SERVER_URL.`;

async function token() {
  const u = auth.currentUser;
  if (!u) throw new Error("unauthorized");
  return u.getIdToken();
}

function describe(e: unknown): string {
  console.error("[race]", e); // the real reason, visible in the browser console (F12)
  const msg = (e as { message?: string })?.message ?? "";
  if (msg.includes("unauthorized")) return "Sign in again to race.";
  if (msg.includes("no-profile")) return "Finish creating your account first.";
  if (msg.includes("race-started")) return "That race has already started.";
  if (msg.includes("already-in-room")) return "You are already in that room.";
  return `The race server refused or dropped the connection${msg ? ` (${msg})` : ""}. Check the server window for an error.`;
}

function fail(message: string) {
  room = null;
  useRace.setState({ status: "error", error: message });
}

function attach(r: Room) {
  room = r;
  resetLive();
  useRace.setState({ status: "lobby", error: null, notice: null, myId: r.sessionId, lobby: null, results: null });

  r.onMessage("lobby", (l: LobbyInfo) => {
    const me = l.players.find((p) => p.id === r.sessionId);
    if (me) {
      const m = modsFor(getVehicle(me.vehicle));
      live.mods = { speed: m.speed, steer: m.steer };
    }
    const status: RaceStatus = l.phase === "countdown" ? "countdown" : l.phase === "racing" ? "racing" : "lobby";
    const cur = useRace.getState().status;
    useRace.setState({ lobby: l, status: cur === "finished" ? cur : status });
  });

  r.onMessage("snap", (s: Snap) => onSnap(s));
  r.onMessage("ev", (e: RaceEvent) => onEvent(e));
  r.onMessage("results", (res: ResultsInfo) => useRace.setState({ results: res, status: "finished" }));
  r.onMessage("notice", (m: string) => useRace.setState({ notice: m }));

  r.onLeave(() => {
    const s = useRace.getState().status;
    room = null;
    if (s !== "idle" && s !== "finished" && s !== "error") {
      useRace.setState({ status: "error", error: "You were disconnected from the race." });
    }
  });
  r.onError(() => fail("The race connection had a problem."));
}

function onSnap(s: Snap) {
  const now = performance.now();
  live.ph = s.ph;
  live.cd = s.cd;
  live.elapsed = s.t;
    // Clock sync: the fastest delivery seen recently tells us the server's clock relative to ours,
  // and the spread of the rest is the jitter. Boats are drawn a little behind, by that jitter.
  const net = live.net;
  const st = typeof s.st === "number" ? s.st : Date.now();
  net.gap = net.lastAt ? now - net.lastAt : 0;
  net.lastAt = now;
  const sample = st - now;
  net.hist.push(sample);
  if (net.hist.length > 40) net.hist.shift();
  const best = Math.min(...net.hist);
  net.off = net.offInit ? net.off + (best - net.off) * 0.1 : best;
  net.offInit = true;
  net.jitter += (Math.abs(sample - best) - net.jitter) * 0.1;
  net.delay = Math.min(350, Math.max(120, 100 + net.jitter * 3));
  live.snaps.push({ t: now, st, pl: s.pl });
  if (live.snaps.length > 30) live.snaps.shift();
  live.shots = (s.sh ?? []).map((q) => ({ ...q, at: now }));
  live.traps = s.tr ?? [];

  const mp = s.pl.find((q) => q.i === room?.sessionId);
  if (mp) {
    const m = live.me;
    if (!m.init) {
      m.init = true;
      m.x = mp.x;
      m.p = mp.p;
    }
    m.pTarget = mp.p;
    m.pSpeed = mp.s;
    m.pAt = now;
    m.speed = mp.s;
    m.boost = mp.b === 1;
    m.finished = mp.f === 1;
    m.place = mp.k;
    m.shield = mp.sd === 1;
    m.slowed = mp.sl === 1;
    m.turbo = mp.tb === 1;
    m.spun = mp.sp === 1;
    if (mp.u === 1) m.bumpAt = now;
    if (m.spun || Math.abs(mp.x - m.x) > 2.5) {
      m.x = mp.x; // the server is moving us (spun out, or it rejected a jump)
      m.vx = 0;
    }
    // A new item: remember which row of boxes it came from so they disappear
    if (mp.it !== m.item) {
      if (mp.it !== 0) {
        m.itemAt = now;
        const row = BOX_ROWS.findIndex((rp) => Math.abs(rp - mp.p) < 8);
        if (row >= 0) live.takenRows.add(row);
        toast(`GOT ${(ITEM_NAMES[mp.it] ?? "ITEM").toUpperCase()}`);
        sfx("coin");
      }
      m.item = mp.it;
    }
  }
  // const st = useRace.getState().status;
  // if (s.ph === "racing" && st !== "racing" && st !== "finished") useRace.setState({ status: "racing" });
}

function onEvent(e: RaceEvent) {
  const me = room?.sessionId;
  live.events.push(e);
  if (live.events.length > 24) live.events.shift();
  const mine = e.id === me;
  switch (e.t) {
    case "fire":
      if (e.tg === me) {
        toast("ROCKET INCOMING");
        sfx("alarm");
      } else sfx("fire");
      break;
    case "hit":
      sfx("smash");
      if (mine) {
        live.me.hitAt = performance.now();
        toast(
          e.k === "rocket" ? "HIT BY A ROCKET"
          : e.k === "arrow" ? "HIT BY AN ARROW"
          : e.k === "trap" ? "WATER TRAP"
          : "THUNDER STRUCK"
        );
      }
      break;
    case "block":
      sfx("near");
      if (mine) toast("SHIELD BLOCKED IT");
      break;
    case "zap":
      sfx("zap");
      break;
    case "shield":
      if (mine) {
        toast("SHIELD UP");
        sfx("near");
      }
      break;
    case "turbo":
      if (mine) {
        toast("TURBO");
        sfx("power");
      }
      break;
    case "trap":
      if (mine) toast("TRAP SET");
      break;
  }
}

// Runs every frame while the race view is open
export function tickLive(dt: number) {
  const m = live.me;
  if ((live.ph === "racing" || live.ph === "countdown") && !m.finished) {
    // Spun out: you cannot steer and the server moves the boat
    if (!m.spun) stepLateral(m, live.steer, m.p, dt, live.mods.steer);
    live.sendAcc += dt;
    if (live.sendAcc >= 0.05 && room && !m.spun) {
      live.sendAcc = 0;
      room.send("in", { x: Math.round(m.x * 100) / 100 });
    }
  }
  if (m.finished) {
    // Past the line: coast to a stop
    m.cv *= Math.exp(-1.2 * dt);
    m.p += m.cv * dt;
  } else {
    // Progress comes from the server; extrapolate between updates so it stays smooth
    m.cv = m.speed;
    const since = Math.min(0.8, (performance.now() - m.pAt) / 1000);
    const want = m.pTarget + m.pSpeed * since;
    m.p += (want - m.p) * (1 - Math.exp(-12 * dt));
  }
}

// Other racers, drawn about 100 ms in the past so their movement is smooth
// Other racers. Drawn slightly in the past, by server time, so late or bunched-up updates
// do not make them stutter. If updates stop, they are predicted forward instead of freezing.
export function sampleOthers(nowMs: number): OtherBoat[] {
  const out: OtherBoat[] = [];
  const sn = live.snaps;
  if (sn.length === 0) return out;
  const net = live.net;
  const rt = nowMs + net.off - net.delay; // the server time being drawn
  const last = sn[sn.length - 1];

  let a = sn[0];
  let b = sn[0];
  let ahead = 0; // seconds past the newest update (we are predicting)
  if (rt >= last.st) {
    a = b = last;
    ahead = Math.min(0.8, (rt - last.st) / 1000);
  } else {
    for (let i = sn.length - 1; i >= 0; i--) {
      if (sn[i].st <= rt) {
        a = sn[i];
        b = sn[i + 1] ?? sn[i];
        break;
      }
    }
  }
  const span = b.st - a.st;
  const k = span > 0 ? Math.min(1, Math.max(0, (rt - a.st) / span)) : 0;

  const myId = room?.sessionId;
  for (const pb of b.pl) {
    if (pb.i === myId) continue;
    const pa = a.pl.find((q) => q.i === pb.i) ?? pb;
    out.push({
      id: pb.i,
      x: pa.x + (pb.x - pa.x) * k,
      p: pa.p + (pb.p - pa.p) * k + pb.s * ahead,
      boost: pb.b === 1,
      finished: pb.f === 1,
      place: pb.k,
      shield: pb.sd === 1,
      slowed: pb.sl === 1,
      spun: pb.sp === 1,
      turbo: pb.tb === 1,
    });
  }
  return out;
}

// ---------- joining ----------

export async function quickMatch() {
  useRace.setState({ status: "connecting", error: null, results: null, lobby: null });
  try {
    if (!(await serverUp())) return fail(DOWN);
    attach(await getClient().joinOrCreate("race", { mode: "quick", token: await token() }));
  } catch (e) {
    fail(describe(e));
  }
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makeCode() {
  const a = new Uint8Array(5);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => ALPHABET[n % ALPHABET.length]).join("");
}

export async function createPrivate() {
  useRace.setState({ status: "connecting", error: null, results: null, lobby: null });
  try {
    if (!(await serverUp())) return fail(DOWN);
    const tk = await token();
    for (let i = 0; i < 4; i++) {
      try {
        attach(await getClient().create("race", { mode: "private", code: makeCode(), token: tk }));
        return;
      } catch (e) {
        if (!String((e as { message?: string })?.message).includes("code-taken")) throw e;
      }
    }
    fail("Could not make a room code. Try again.");
  } catch (e) {
    fail(describe(e));
  }
}

export async function joinPrivate(code: string) {
  useRace.setState({ status: "connecting", error: null, results: null, lobby: null });
  try {
    if (!(await serverUp())) return fail(DOWN);
    const res = await fetch(`${HTTP_URL}/room/${encodeURIComponent(code.trim().toUpperCase())}`);
    if (res.status === 404) return fail("No room with that code.");
    if (res.status === 409) return fail("That room is full or already racing.");
    if (res.status === 429) return fail("Too many tries. Wait a minute.");
    if (!res.ok) return fail("That code doesn't look right.");
    const { roomId } = (await res.json()) as { roomId: string };
    attach(await getClient().joinById(roomId, { token: await token() }));
  } catch (e) {
    fail(describe(e));
  }
}

// ---------- in the lobby and the race ----------

export const setReady = (v: boolean) => room?.send("ready", v);
export const chooseVehicle = (id: string) => room?.send("vehicle", id);
export const startRace = () => room?.send("start");

// Uses the held item. The server decides what happens.
export function fireItem() {
  if (live.me.item !== 0 && !live.me.finished) room?.send("use");
}

export function leaveRace() {
  const r = room;
  room = null;
  useRace.setState({ status: "idle", error: null, notice: null, lobby: null, results: null, myId: null });
  resetLive();
  void r?.leave();
}

export function clearError() {
  useRace.setState({ status: "idle", error: null });
}