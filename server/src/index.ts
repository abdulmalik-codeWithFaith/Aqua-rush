import "dotenv/config";
import { createServer } from "http";
import express from "express";
import { Server, matchMaker } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { RaceRoom } from "./RaceRoom";

const app = express();
app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  next();
});

app.get("/", (_req, res) => {
  res.send("Aqua Rush race server");
});

// Finds a private room by its code. Rooms are hidden from matchmaking, so the code is the only way in.
const hits = new Map<string, { n: number; t: number }>();
app.get("/room/:code", async (req, res) => {
  const ip = req.ip ?? "unknown";
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) hits.set(ip, { n: 1, t: now });
  else if (++h.n > 30) return res.status(429).json({ error: "slow-down" });

  const code = String(req.params.code ?? "").toUpperCase();
  if (!/^[A-Z0-9]{5}$/.test(code)) return res.status(400).json({ error: "bad-code" });
  const rooms = await matchMaker.query({ name: "race" });
  const room = rooms.find((r) => r.metadata?.code === code);
  if (!room) return res.status(404).json({ error: "not-found" });
  if (room.locked || room.clients >= room.maxClients) return res.status(409).json({ error: "unavailable" });
  return res.json({ roomId: room.roomId });
});

const server = createServer(app);
const gameServer = new Server({ transport: new WebSocketTransport({ server }) });
gameServer.define("race", RaceRoom).filterBy(["mode"]);

const port = Number(process.env.PORT) || 2567;
gameServer.listen(port).then(() => console.log(`Race server listening on port ${port}`));