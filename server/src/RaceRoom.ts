import { Room, Client, ServerError, matchMaker } from "colyseus";
import { adminAuth, adminDb } from "./firebase";
import { settleRace } from "./rewards";
import { DEFAULT_VEHICLE, getVehicle, modsFor } from "./shared/vehicles";
import {
  BEND_DRIFT,
  MAX_LAT,
  START_X,
  TRACK_HALF,
  TRACK_LENGTH,
  curveAt,
  stepProgress,
} from "./shared/raceSim";

type Phase = "lobby" | "countdown" | "racing" | "finished";

interface Player {
  id: string;
  uid: string;
  username: string;
  owned: string[];
  vehicle: string;
  ready: boolean;
  mods: { speed: number; steer: number };
  // race state (all owned by the server)
  started: boolean;
  x: number;
  p: number;
  speed: number;
  boost: number;
  nextPad: number;
  bumpCd: number;
  bump: boolean;
  finished: boolean;
  finishT: number;
  place: number;
  finalPlace: number;
  left: boolean;
  // input checks
  lastInputAt: number;
  windowStart: number;
  windowCount: number;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

export class RaceRoom extends Room {
  maxClients = 4;

  private phase: Phase = "lobby";
  private mode: "quick" | "private" = "quick";
  private code: string | null = null;
  private hostId = "";
  private players = new Map<string, Player>();
  private countdownEnd = 0;
  private raceStart = 0;
  private quickAt = 0;
  private lastStartsIn = -1;
  private finishedCount = 0;
  private firstFinishAt = 0;
  private ended = false;

  async onCreate(options: { mode?: string; code?: string }) {
    this.mode = options?.mode === "private" ? "private" : "quick";

    if (this.mode === "private") {
      const code = String(options?.code ?? "").toUpperCase();
      if (!/^[A-Z0-9]{5}$/.test(code)) throw new ServerError(400, "bad-code");
      const rooms = await matchMaker.query({ name: "race" });
      if (rooms.some((r) => r.metadata?.code === code)) throw new ServerError(409, "code-taken");
      this.code = code;
      await this.setPrivate(true); // hidden from matchmaking: found only by its code
    }
    await this.setMetadata({ mode: this.mode, code: this.code });

    this.onMessage("ready", (client, value) => {
      const p = this.players.get(client.sessionId);
      if (!p || this.phase !== "lobby") return;
      p.ready = value === true;
      this.broadcastLobby();
    });

    this.onMessage("vehicle", (client, id) => {
      const p = this.players.get(client.sessionId);
      if (!p || this.phase !== "lobby" || typeof id !== "string" || !p.owned.includes(id)) return;
      p.vehicle = id;
      const m = modsFor(getVehicle(id));
      p.mods = { speed: m.speed, steer: m.steer };
      this.broadcastLobby();
    });

    this.onMessage("start", (client) => {
      if (this.mode !== "private" || this.phase !== "lobby" || client.sessionId !== this.hostId) return;
      const others = [...this.players.values()].filter((p) => p.id !== this.hostId);
      if (others.some((p) => !p.ready)) {
        client.send("notice", "Wait until everyone is ready.");
        return;
      }
      this.startCountdown();
    });

    // Steering position, about 20 times a second. The server only accepts movement a boat could really make.
    this.onMessage("in", (client, msg) => {
      const p = this.players.get(client.sessionId);
      if (!p || !p.started || p.finished || (this.phase !== "racing" && this.phase !== "countdown")) return;
      const x = (msg as { x?: unknown })?.x;
      if (typeof x !== "number" || !Number.isFinite(x)) return;

      const now = Date.now();
      if (now - p.windowStart > 1000) {
        p.windowStart = now;
        p.windowCount = 0;
      }
      if (++p.windowCount > 60) return; // flood protection

      const dt = clamp((now - p.lastInputAt) / 1000, 0.02, 0.25);
      p.lastInputAt = now;
      const allowed = (MAX_LAT * p.mods.steer + Math.abs(curveAt(p.p)) * BEND_DRIFT + 1.5) * dt * 1.35 + 0.05;
      const target = clamp(x, -TRACK_HALF, TRACK_HALF);
      p.x += clamp(target - p.x, -allowed, allowed);
    });

    this.setSimulationInterval((ms) => this.tick(ms / 1000), 50);
  }

    async onAuth(_client: Client, options: { token?: string }) {
    let uid: string;
    try {
      uid = (await adminAuth().verifyIdToken(String(options?.token ?? ""))).uid;
    } catch (e) {
      // The real reason shows up here, in the server window
      console.error("[auth] could not verify the player's login:", (e as Error)?.message ?? e);
      throw new ServerError(401, "unauthorized");
    }
    let snap;
    try {
      snap = await adminDb().doc(`users/${uid}`).get();
    } catch (e) {
      console.error("[auth] could not read the player's profile:", (e as Error)?.message ?? e);
      throw new ServerError(500, "server");
    }
    if (!snap.exists) throw new ServerError(403, "no-profile");
    if (this.phase !== "lobby") throw new ServerError(403, "race-started");
    for (const p of this.players.values()) {
      if (p.uid === uid) throw new ServerError(409, "already-in-room");
    }
    const owned = Array.from(new Set([DEFAULT_VEHICLE, ...((snap.get("owned") as string[]) ?? [])]));
    const sel = snap.get("selectedVehicle") as string | undefined;
    return {
      uid,
      username: (snap.get("username") as string) ?? "Racer",
      owned,
      vehicle: sel && owned.includes(sel) ? sel : DEFAULT_VEHICLE,
    };
  }

  onJoin(client: Client, _options: unknown, auth: { uid: string; username: string; owned: string[]; vehicle: string }) {
    const a = auth ?? (client as unknown as { auth: typeof auth }).auth;
    const m = modsFor(getVehicle(a.vehicle));
    this.players.set(client.sessionId, {
      id: client.sessionId,
      uid: a.uid,
      username: a.username,
      owned: a.owned,
      vehicle: a.vehicle,
      ready: false,
      mods: { speed: m.speed, steer: m.steer },
      started: false,
      x: 0,
      p: 0,
      speed: 0,
      boost: 0,
      nextPad: 0,
      bumpCd: 0,
      bump: false,
      finished: false,
      finishT: 0,
      place: 0,
      finalPlace: 0,
      left: false,
      lastInputAt: Date.now(),
      windowStart: 0,
      windowCount: 0,
    });
    if (!this.hostId || !this.players.has(this.hostId)) this.hostId = client.sessionId;
    this.broadcastLobby();
  }

  onLeave(client: Client) {
    const p = this.players.get(client.sessionId);
    if (!p) return;
    if (this.phase === "lobby") {
      this.players.delete(client.sessionId);
      if (this.hostId === client.sessionId) this.hostId = this.players.keys().next().value ?? "";
      this.broadcastLobby();
    } else {
      p.left = true; // stays in the standings as a non-finisher
    }
  }

  // ---------- lobby ----------

  private lobbyInfo() {
    const startsIn =
      this.phase === "lobby" && this.quickAt > 0 ? Math.max(0, Math.ceil((this.quickAt - Date.now()) / 1000)) : null;
    return {
      phase: this.phase,
      mode: this.mode,
      code: this.code,
      hostId: this.hostId,
      startsIn,
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        username: p.username,
        vehicle: p.vehicle,
        ready: p.ready,
        host: p.id === this.hostId,
      })),
    };
  }

  private broadcastLobby() {
    this.broadcast("lobby", this.lobbyInfo());
  }

  private tickLobby(now: number) {
    if (this.mode !== "quick") return;
    const n = this.players.size;
    if (n < 2) {
      if (this.quickAt) {
        this.quickAt = 0;
        this.broadcastLobby();
      }
      return;
    }
    if (this.quickAt === 0) {
      this.quickAt = now + (n >= 4 ? 3000 : 10000);
      this.broadcastLobby();
    } else if (n >= 4 && this.quickAt - now > 3000) {
      this.quickAt = now + 3000;
      this.broadcastLobby();
    }
    if (now >= this.quickAt) {
      this.quickAt = 0;
      this.startCountdown();
      return;
    }
    const left = Math.ceil((this.quickAt - now) / 1000);
    if (left !== this.lastStartsIn) {
      this.lastStartsIn = left;
      this.broadcastLobby();
    }
  }

  private startCountdown() {
    const now = Date.now();
    [...this.players.values()].forEach((p, i) => {
      p.started = true;
      p.x = START_X[i] ?? 0;
      p.p = 0;
      p.speed = 0;
      p.boost = 0;
      p.nextPad = 0;
      p.lastInputAt = now;
    });
    this.phase = "countdown";
    this.countdownEnd = now + 4000;
    void this.lock();
    this.broadcastLobby();
  }

  // ---------- simulation ----------

  private tick(dt: number) {
    const now = Date.now();
    if (this.phase === "lobby") this.tickLobby(now);
    else if (this.phase === "countdown") {
      if (now >= this.countdownEnd) {
        this.phase = "racing";
        this.raceStart = now;
      }
      this.broadcastSnap(now);
    } else if (this.phase === "racing") {
      this.tickRace(dt, now);
      if (this.phase === "racing") this.broadcastSnap(now);
    }
  }

  private tickRace(dt: number, now: number) {
    const elapsed = (now - this.raceStart) / 1000;
    const active = [...this.players.values()].filter((p) => p.started && !p.left && !p.finished);

    for (const p of active) {
      stepProgress(p, dt, p.mods.speed);
      if (p.p >= TRACK_LENGTH) {
        p.finished = true;
        p.place = ++this.finishedCount;
        // Interpolate the finish time so it does not depend on the tick rate
        p.finishT = elapsed - (p.p - TRACK_LENGTH) / Math.max(p.speed, 1);
        p.p = TRACK_LENGTH;
        if (!this.firstFinishAt) this.firstFinishAt = now;
      }
    }

    // Boats that touch each other lose a little speed
    const racing = active.filter((p) => !p.finished);
    for (let i = 0; i < racing.length; i++) {
      for (let j = i + 1; j < racing.length; j++) {
        const a = racing[i];
        const b = racing[j];
        if (Math.abs(a.x - b.x) < 1.3 && Math.abs(a.p - b.p) < 2.6) {
          for (const r of [a, b]) {
            if (r.bumpCd <= 0) {
              r.speed *= 0.9;
              r.bumpCd = 0.6;
              r.bump = true;
            }
          }
        }
      }
    }

    const remaining = [...this.players.values()].filter((p) => p.started && !p.left && !p.finished);
    const timeUp = this.firstFinishAt > 0 && now - this.firstFinishAt > 20_000;
    if (remaining.length === 0 || timeUp) void this.finishRace(now);
  }

  private broadcastSnap(now: number) {
    const racers = [...this.players.values()].filter((p) => p.started);
    this.broadcast("snap", {
      ph: this.phase,
      cd: this.phase === "countdown" ? Math.max(0, (this.countdownEnd - now) / 1000) : 0,
      t: this.phase === "racing" ? (now - this.raceStart) / 1000 : 0,
      pl: racers.map((p) => ({
        i: p.id,
        x: r2(p.x),
        p: r2(p.p),
        s: r1(p.speed),
        b: p.boost > 0 ? 1 : 0,
        f: p.finished ? 1 : 0,
        k: p.place,
        u: p.bump ? 1 : 0,
      })),
    });
    for (const p of racers) p.bump = false;
  }

  private async finishRace(now: number) {
    if (this.ended) return;
    this.ended = true;
    this.phase = "finished";

    const started = [...this.players.values()].filter((p) => p.started);
    const finishers = started.filter((p) => p.finished).sort((a, b) => a.place - b.place);
    const rest = started.filter((p) => !p.finished).sort((a, b) => b.p - a.p);
    const ranked = [...finishers, ...rest];
    ranked.forEach((p, i) => (p.finalPlace = i + 1));
    const humans = started.length;

    const settled = await Promise.allSettled(
      ranked.map((p) =>
        settleRace({
          uid: p.uid,
          roomId: this.roomId,
          place: p.finalPlace,
          finished: p.finished,
          humans,
          seconds: p.finishT,
        })
      )
    );

    this.broadcast("results", {
      humans,
      rows: ranked.map((p, i) => {
        const s = settled[i];
        return {
          id: p.id,
          username: p.username,
          place: p.finalPlace,
          time: p.finished ? r2(p.finishT) : null,
          reward: s.status === "fulfilled" ? s.value.paid : 0,
          finished: p.finished,
        };
      }),
    });
    void now;
    this.clock.setTimeout(() => this.disconnect(), 30_000);
  }
}