// TEMPORARY: every sound is synthesised with the Web Audio API.
// Replace with recorded samples once sound assets are chosen.
import type { Phase } from "./engine";

const KEY = "aquarush.muted";
export type Sfx =
  | "coin" | "jump" | "splash" | "crash" | "near"
  | "power" | "smash" | "powerend" | "tick" | "go" | "duck" | "alarm" | "fire" | "zap";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let engineOsc: OscillatorNode | null = null;
let engineGain: GainNode | null = null;
let engineFilter: BiquadFilterNode | null = null;
let muted = false;

export function loadMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    muted = window.localStorage.getItem(KEY) === "1";
  } catch {
    muted = false;
  }
  return muted;
}

export function applyMuted(m: boolean) {
  muted = m;
  try {
    window.localStorage.setItem(KEY, m ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
  if (ctx && master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.02);
}

// Must be called from a user gesture (browsers block audio before one)
export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);

    const len = ctx.sampleRate * 2;
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    startAmbience(ctx, master);
    startEngine(ctx, master);
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function startAmbience(c: AudioContext, out: AudioNode) {
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 700;
  const g = c.createGain();
  g.gain.value = 0.1;
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.12;
  const depth = c.createGain();
  depth.gain.value = 0.05;
  lfo.connect(depth);
  depth.connect(g.gain);
  src.connect(lp);
  lp.connect(g);
  g.connect(out);
  src.start();
  lfo.start();
}

function startEngine(c: AudioContext, out: AudioNode) {
  engineOsc = c.createOscillator();
  engineOsc.type = "sawtooth";
  engineOsc.frequency.value = 42;
  engineFilter = c.createBiquadFilter();
  engineFilter.type = "lowpass";
  engineFilter.frequency.value = 300;
  engineGain = c.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(out);
  engineOsc.start();
}

export function updateAudio(phase: Phase, speed: number, airborne: boolean) {
  if (!ctx || !engineOsc || !engineGain || !engineFilter) return;
  const t = ctx.currentTime;
  const running = phase === "running";
  const gain = phase === "over" || phase === "saveme" ? 0 : running ? (airborne ? 0.05 : 0.1) : 0.03;
  engineGain.gain.setTargetAtTime(gain, t, 0.08);
  engineOsc.frequency.setTargetAtTime(running ? 48 + (speed - 14) * 2.6 : 42, t, 0.1);
  engineFilter.frequency.setTargetAtTime(300 + (running ? (speed - 14) * 18 : 0), t, 0.1);
}

function tone(
  c: AudioContext,
  out: AudioNode,
  f0: number,
  f1: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  delay = 0
) {
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function burst(
  c: AudioContext,
  out: AudioNode,
  dur: number,
  freq: number,
  type: BiquadFilterType,
  vol: number
) {
  if (!noise) return;
  const t = c.currentTime;
  const s = c.createBufferSource();
  s.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f);
  f.connect(g);
  g.connect(out);
  s.start(t, Math.random());
  s.stop(t + dur + 0.02);
}

export function sfx(name: Sfx) {
  if (!ctx || !master || muted) return;
  switch (name) {
    case "coin":
      tone(ctx, master, 880, 880, 0.08, "sine", 0.16);
      tone(ctx, master, 1320, 1320, 0.14, "sine", 0.16, 0.07);
      break;
    case "jump":
      tone(ctx, master, 260, 520, 0.16, "triangle", 0.14);
      burst(ctx, master, 0.12, 1200, "bandpass", 0.05);
      break;
    case "splash":
      burst(ctx, master, 0.28, 1500, "bandpass", 0.2);
      break;
    case "crash":
      burst(ctx, master, 0.55, 500, "lowpass", 0.55);
      tone(ctx, master, 120, 40, 0.4, "sawtooth", 0.3);
      break;
    case "near":
      tone(ctx, master, 700, 1100, 0.12, "sine", 0.12);
      break;
        case "power":
      tone(ctx, master, 180, 900, 0.5, "sawtooth", 0.18);
      tone(ctx, master, 360, 1400, 0.5, "triangle", 0.12, 0.05);
      burst(ctx, master, 0.4, 900, "bandpass", 0.25);
      break;
    case "smash":
      burst(ctx, master, 0.25, 800, "lowpass", 0.4);
      tone(ctx, master, 180, 60, 0.2, "square", 0.12);
      break;
    case "powerend":
      tone(ctx, master, 600, 200, 0.4, "triangle", 0.15);
      break;
        case "tick":
      tone(ctx, master, 520, 520, 0.12, "sine", 0.14);
      break;
    case "go":
      tone(ctx, master, 784, 784, 0.28, "sine", 0.18);
      tone(ctx, master, 1175, 1175, 0.4, "sine", 0.14, 0.08);
      break;
        case "duck":
      burst(ctx, master, 0.18, 900, "bandpass", 0.07);
      break;
    case "alarm":
      tone(ctx, master, 740, 520, 0.18, "square", 0.1);
      tone(ctx, master, 740, 520, 0.18, "square", 0.1, 0.22);
      break;

    case "fire":
      burst(ctx, master, 0.25, 1800, "bandpass", 0.12);
      tone(ctx, master, 300, 900, 0.2, "sawtooth", 0.1);
      break;
    case "zap":
      burst(ctx, master, 0.3, 3000, "highpass", 0.22);
      tone(ctx, master, 1200, 200, 0.25, "square", 0.1);
      break;
  }
}