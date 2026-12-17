import { Room, Client, ServerError, matchMaker } from "colyseus";
import { adminAuth, adminDb } from "./firebase";
import { settleRace } from "./rewards";
import { DEFAULT_VEHICLE, getVehicle, modsFor } from "./shared/vehicles";
import {
  BEND_DRIFT,
  BOX_ROWS,
  BOX_X,
  ITEM,
  MAX_LAT,
  START_X,
  TRACK_HALF,
  TRACK_LENGTH,
  TURBO_TIME,
  curveAt,
  rollItem,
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
  turbo: number;
  slow: number;
  slowMul: number;
  spin: number;
  slideV: number;
  immune: number;
  shield: number;
  item: number;
  useCd: number;
  nextRow: number;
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

interface Shot {
  id: number;
  kind: 1 | 2; // 1 rocket, 2 arrow
  owner: string;
  x: number;
  p: number;
  target: string;
  speed: number;
  life: number;
}
interface Trap {
  id: number;
  owner: string;
  x: number;
  p: number;
  life: number;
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
  private shots: Shot[] = [];
  private traps: Trap[] = [];
  private nextId = 0;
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
      if (p.spin > 0) return; // spun out: the server moves the boat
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

    // Use the held item. The client only asks: the server decides what happens.
    this.onMessage("use", (client) => {
      const p = this.players.get(client.sessionId);
      if (!p || this.phase !== "racing" || !p.started || p.finished || p.left) return;
      if (p.item === ITEM.NONE || p.useCd > 0) return;
      this.useItem(p);
    });

    this.setSimulationInterval((ms) => this.tick(Math.min(ms, 100) / 1000), 50);
  }

  async onAuth(_client: Client, options: { token?: string }) {
    let uid: string;
    try {
      uid = (await adminAuth().verifyIdToken(String(options?.token ?? ""))).uid;
    } catch (e) {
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
      turbo: 0,
      slow: 0,
      slowMul: 1,
      spin: 0,
      slideV: 0,
      immune: 0,
      shield: 0,
      item: 0,
      useCd: 0,
      nextRow: 0,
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
      p.turbo = 0;
      p.slow = 0;
      p.slowMul = 1;
      p.spin = 0;
      p.slideV = 0;
      p.immune = 0;
      p.shield = 0;
      p.item = 0;
      p.useCd = 0;
      p.nextRow = 0;
      p.nextPad = 0;
      p.lastInputAt = now;
    });
    this.shots = [];
    this.traps = [];
    this.phase = "countdown";
    this.countdownEnd = now + 3000;
    void this.lock();
    this.broadcastLobby();
  }

  // ---------- items ----------

  // A hit: slows (and sometimes spins) the player. A shield absorbs it instead.
  // Brief immunity afterwards keeps anyone from being chain-hit.
  private hurt(q: Player, kind: string, mul: number, secs: number, spin = 0) {
    if (q.immune > 0) return;
    if (q.shield > 0) {
      q.shield = 0;
      q.immune = 0.6;
      this.broadcast("ev", { t: "block", id: q.id, k: kind, x: r2(q.x), p: r2(q.p) });
      return;
    }
    const active = q.slow > 0;
    q.slowMul = active ? Math.min(q.slowMul, mul) : mul;
    q.slow = Math.max(q.slow, secs);
    if (spin > 0) {
      q.spin = Math.max(q.spin, spin);
      q.slideV = (Math.random() < 0.5 ? -1 : 1) * 5;
    }
    q.speed *= 0.85;
    q.immune = 1.4 + spin;
    this.broadcast("ev", { t: "hit", id: q.id, k: kind, x: r2(q.x), p: r2(q.p) });
  }

  private useItem(p: Player) {
    const item = p.item;
    p.item = ITEM.NONE;
    p.useCd = 0.5;
    const racing = [...this.players.values()].filter((q) => q.started && !q.left && !q.finished && q.id !== p.id);

    switch (item) {
      case ITEM.ROCKET: {
        // Homes on the nearest racer ahead. With nobody ahead it flies straight.
        let target = "";
        let best = Infinity;
        for (const q of racing) {
          const d = q.p - p.p;
          if (d > 0 && d < best) {
            best = d;
            target = q.id;
          }
        }
        this.shots.push({ id: ++this.nextId, kind: 1, owner: p.id, x: p.x, p: p.p + 3, target, speed: p.speed + 30, life: 6 });
        this.broadcast("ev", { t: "fire", id: p.id, k: 1, tg: target });
        break;
      }
      case ITEM.ARROW:
        this.shots.push({ id: ++this.nextId, kind: 2, owner: p.id, x: p.x, p: p.p + 3, target: "", speed: p.speed + 42, life: 4 });
        this.broadcast("ev", { t: "fire", id: p.id, k: 2, tg: "" });
        break;
      case ITEM.THUNDER:
        this.broadcast("ev", { t: "zap", id: p.id });
        for (const q of racing) {
          if (Math.abs(q.p - p.p) < 45) this.hurt(q, "thunder", 0.6, 2.0);
        }
        break;
      case ITEM.SHIELD:
        p.shield = 15;
        this.broadcast("ev", { t: "shield", id: p.id });
        break;
      case ITEM.TRAP:
        this.traps.push({ id: ++this.nextId, owner: p.id, x: p.x, p: Math.max(0, p.p - 6), life: 14 });
        this.broadcast("ev", { t: "trap", id: p.id, x: r2(p.x), p: r2(Math.max(0, p.p - 6)) });
        break;
      case ITEM.TURBO:
        p.turbo = TURBO_TIME;
        this.broadcast("ev", { t: "turbo", id: p.id });
        break;
    }
  }

  private collectBoxes(p: Player, started: Player[]) {
    while (p.nextRow < BOX_ROWS.length && p.p > BOX_ROWS[p.nextRow] + 3) p.nextRow++;
    const rp = BOX_ROWS[p.nextRow];
    if (rp === undefined || p.item !== ITEM.NONE || Math.abs(p.p - rp) > 3) return;
    if (!BOX_X.some((bx) => Math.abs(p.x - bx) < 1.7)) return;
    const place = 1 + started.filter((q) => q.p > p.p).length;
    p.item = rollItem(place, started.length);
    p.nextRow++;
  }

  private updateShots(dt: number, active: Player[]) {
    for (const s of this.shots) {
      s.life -= dt;
      s.p += s.speed * dt;
      if (s.kind === 1 && s.target) {
        const t = this.players.get(s.target);
        if (t && !t.finished && !t.left) s.x += clamp(t.x - s.x, -9 * dt, 9 * dt);
      }
      for (const q of active) {
        if (q.id === s.owner || q.finished) continue;
        if (Math.abs(q.p - s.p) < 2.2 && Math.abs(q.x - s.x) < 1.3) {
          if (s.kind === 1) this.hurt(q, "rocket", 0.5, 2.0);
          else this.hurt(q, "arrow", 0.65, 1.4);
          s.life = 0;
          break;
        }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0 && s.p < TRACK_LENGTH + 40);
  }

  private updateTraps(dt: number, active: Player[]) {
    for (const t of this.traps) {
      t.life -= dt;
      for (const q of active) {
        if (q.id === t.owner || q.finished || q.immune > 0) continue;
        if (Math.abs(q.p - t.p) < 2.0 && Math.abs(q.x - t.x) < 1.5) {
          this.hurt(q, "trap", 0.7, 1.5, 1.1);
          t.life = 0;
          break;
        }
      }
    }
    this.traps = this.traps.filter((t) => t.life > 0);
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
    const started = [...this.players.values()].filter((p) => p.started && !p.left);
    const active = started.filter((p) => !p.finished);

    for (const p of active) {
      if (p.spin > 0) {
        // Spun out: the server slides the boat
        p.x = clamp(p.x + p.slideV * dt, -TRACK_HALF, TRACK_HALF);
        p.slideV *= Math.exp(-2.5 * dt);
      }
      stepProgress(p, dt, p.mods.speed);
      if (p.shield > 0) p.shield -= dt;
      if (p.immune > 0) p.immune -= dt;
      if (p.useCd > 0) p.useCd -= dt;
      this.collectBoxes(p, started);

      if (p.p >= TRACK_LENGTH) {
        p.finished = true;
        p.place = ++this.finishedCount;
        // Interpolate the finish time so it does not depend on the tick rate
        p.finishT = elapsed - (p.p - TRACK_LENGTH) / Math.max(p.speed, 1);
        p.p = TRACK_LENGTH;
        if (!this.firstFinishAt) this.firstFinishAt = now;
      }
    }

    this.updateShots(dt, active);
    this.updateTraps(dt, active);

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
    if (remaining.length === 0 || timeUp) void this.finishRace();
  }

  private broadcastSnap(now: number) {
    const racers = [...this.players.values()].filter((p) => p.started);
    this.broadcast("snap", {
      ph: this.phase,
      st: now,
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
        it: p.item,
        sd: p.shield > 0 ? 1 : 0,
        sl: p.slow > 0 ? 1 : 0,
        sp: p.spin > 0 ? 1 : 0,
        tb: p.turbo > 0 ? 1 : 0,
      })),
      sh: this.shots.map((s) => ({ i: s.id, k: s.kind, x: r2(s.x), p: r2(s.p), v: r1(s.speed) })),
      tr: this.traps.map((t) => ({ i: t.id, x: r2(t.x), p: r2(t.p) })),
    });
    for (const p of racers) p.bump = false;
  }

  private async finishRace() {
    if (this.ended) return;
    this.ended = true;
    this.phase = "finished";
    this.shots = [];
    this.traps = [];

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
    this.clock.setTimeout(() => this.disconnect(), 30_000);
  }
}