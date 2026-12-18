"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useAccount } from "@/lib/accountStore";
import { VEHICLES, getVehicle } from "@/lib/vehicles";
import { chooseVehicle, leaveRace, setReady, startRace, useRace } from "@/lib/race";
import { useSocial } from "@/lib/socialStore";
import { inviteFriend } from "@/lib/social";

const primary =
  "h-12 w-full rounded-full bg-white text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95 disabled:opacity-50";
const ghost =
  "h-12 w-full rounded-full border border-white/30 text-sm font-semibold tracking-[0.2em] transition active:scale-95 disabled:opacity-50";

export default function LobbyView() {
  const lobby = useRace((s) => s.lobby);
  const myId = useRace((s) => s.myId);
  const notice = useRace((s) => s.notice);
  const profile = useAccount((s) => s.profile);
  const [copied, setCopied] = useState(false);
    const friends = useSocial((s) => s.friends);
  const [invited, setInvited] = useState<Record<string, string>>({});
  const [inviteErr, setInviteErr] = useState<string | null>(null);

  const invite = async (uid: string) => {
    if (!lobby?.code) return;
    setInviteErr(null);
    setInvited((v) => ({ ...v, [uid]: "sending" }));
    const r = await inviteFriend(uid, lobby.code);
    if (r.ok) setInvited((v) => ({ ...v, [uid]: "sent" }));
    else {
      setInvited((v) => {
        const n = { ...v };
        delete n[uid];
        return n;
      });
      setInviteErr(r.message);
    }
  };
  if (!lobby) return <p className="mt-8 text-sm text-white/50">Joining</p>;

  const me = lobby.players.find((p) => p.id === myId);
  const isHost = lobby.hostId === myId;
  const owned = VEHICLES.filter((v) => profile?.owned.includes(v.id));

  const copy = async () => {
    if (!lobby.code) return;
    try {
      await navigator.clipboard.writeText(lobby.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <section className="pt-8">
      <h1 className="text-2xl font-semibold tracking-[0.12em]">{lobby.mode === "private" ? "PRIVATE ROOM" : "QUICK MATCH"}</h1>

      {lobby.code && (
        <div className="mt-6">
          <p className="text-[10px] tracking-[0.3em] text-white/50">ROOM CODE</p>
          <button onClick={() => void copy()} className="mt-1 flex items-center gap-3 text-4xl font-semibold tracking-[0.25em] transition active:scale-95">
            {lobby.code}
            {copied ? <Check size={20} className="text-[#9ee6b0]" /> : <Copy size={20} className="text-white/50" />}
          </button>
          <p className="mt-1 text-xs text-white/50">Share this with friends. Up to 4 can join.</p>
        </div>
      )}

      {lobby.mode === "quick" && (
        <p className="mt-6 text-sm text-white/70">
          {lobby.startsIn !== null ? `Race starts in ${lobby.startsIn}` : "Waiting for another racer"}
        </p>
      )}

      <h2 className="mt-8 text-xs font-semibold tracking-[0.3em] text-white/60">RACERS ({lobby.players.length}/4)</h2>
      <ul className="mt-2 divide-y divide-white/10">
        {lobby.players.map((p) => (
          <li key={p.id} className="flex items-center justify-between py-3">
            <div className="min-w-0">
              <p className="truncate text-sm">
                {p.username}
                {p.id === myId && <span className="text-white/50"> (you)</span>}
                {p.host && lobby.mode === "private" && <span className="text-white/50"> host</span>}
              </p>
              <p className="text-[11px] text-white/45">{getVehicle(p.vehicle).name}</p>
            </div>
            {lobby.mode === "private" && !p.host && (
              <span className={`text-[11px] tracking-[0.2em] ${p.ready ? "text-[#9ee6b0]" : "text-white/40"}`}>
                {p.ready ? "READY" : "NOT READY"}
              </span>
            )}
          </li>
        ))}
      </ul>
            {lobby.mode === "private" && friends.length > 0 && (
        <>
          <h2 className="mt-8 text-xs font-semibold tracking-[0.3em] text-white/60">INVITE FRIENDS</h2>
          <ul className="mt-2 divide-y divide-white/10">
            {friends
              .filter((f) => !lobby.players.some((p) => p.username === f.username))
              .map((f) => (
                <li key={f.uid} className="flex items-center justify-between py-3">
                  <span className="text-sm">{f.username}</span>
                  <button
                    onClick={() => void invite(f.uid)}
                    disabled={!!invited[f.uid]}
                    className="rounded-full border border-white/30 px-4 py-1.5 text-[11px] font-semibold tracking-[0.2em] transition active:scale-95 disabled:opacity-50"
                  >
                    {invited[f.uid] === "sent" ? "INVITED" : invited[f.uid] === "sending" ? "..." : "INVITE"}
                  </button>
                </li>
              ))}
          </ul>
          {inviteErr && <p className="mt-2 text-xs text-[#ff9a8d]">{inviteErr}</p>}
        </>
      )}
      <h2 className="mt-8 text-xs font-semibold tracking-[0.3em] text-white/60">YOUR VEHICLE</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {owned.map((v) => (
          <button
            key={v.id}
            onClick={() => chooseVehicle(v.id)}
            className={`rounded-full border px-4 py-2 text-xs transition active:scale-95 ${
              me?.vehicle === v.id ? "border-white bg-white text-[#0b2f44]" : "border-white/30"
            }`}
          >
            {v.name}
          </button>
        ))}
      </div>

      {notice && <p className="mt-4 text-xs text-[#ff9a8d]">{notice}</p>}

      <div className="mt-8 flex flex-col gap-3">
        {lobby.mode === "private" && isHost && (
          <>
            <button className={primary} onClick={startRace}>
              START RACE
            </button>
            {lobby.players.length === 1 && (
              <p className="text-center text-[11px] text-white/50">Racing alone is practice and pays no coins.</p>
            )}
          </>
        )}
        {lobby.mode === "private" && !isHost && (
          <button className={primary} onClick={() => setReady(!me?.ready)}>
            {me?.ready ? "NOT READY" : "READY"}
          </button>
        )}
        <button className={ghost} onClick={leaveRace}>
          LEAVE
        </button>
      </div>
    </section>
  );
}