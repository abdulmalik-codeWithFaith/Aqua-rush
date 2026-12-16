"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";

// An articulated rider: pelvis, spine, head, shoulders, elbows, hips, knees and feet.
// Legs use two-bone inverse kinematics, so the feet stay planted while the hips drop.
// It is built from simple shapes. A rigged character model can replace it later.
const THIGH = 0.42;
const SHIN = 0.42;
const JACKET = "#f2a81d";
const PANTS = "#1c2a33";
const SKIN = "#c68a5f";
const CAP = "#e8483a";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const damp = (cur: number, target: number, k: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-k * dt));

// Hip position and foot target are in the y/z plane (z negative = forward).
// Angles follow the same convention as a hanging limb: positive swings forward.
const ik: [number, number] = [0, 0];
function solveLeg(hy: number, hz: number, fy: number, fz: number) {
  let vy = fy - hy;
  let vz = fz - hz;
  const dist = Math.hypot(vy, vz) || 0.0001;
  const d = clamp(dist, Math.abs(THIGH - SHIN) + 0.02, THIGH + SHIN - 0.005);
  vy = (vy / dist) * d;
  vz = (vz / dist) * d;
  const phi = Math.atan2(-vz, -vy);
  const beta = Math.acos(clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1));
  const t1 = phi + beta; // the knee points forward
  const ky = hy - THIGH * Math.cos(t1);
  const kz = hz - THIGH * Math.sin(t1);
  const t2 = Math.atan2(-(hz + vz - kz), -(hy + vy - ky));
  ik[0] = t1;
  ik[1] = t2 - t1;
}
// What the rider reacts to. By default it is the game's own state; opponents pass their own.
export interface RiderSrc {
  speed: number;
  vx: number;
  y: number;
  vy: number;
  dip: number;
  duck: number;
}


export default function Rider({
  stance = "stand",
  position = [0, 0, 0],
  scale = 1,
  src,
}: {
  stance?: "stand" | "sit";
  position?: [number, number, number];
  scale?: number;
  src?: RiderSrc;
}) {
  const body = useRef<THREE.Group>(null);
  const pelvis = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const shoulders = useRef<(THREE.Group | null)[]>([]);
  const elbows = useRef<(THREE.Group | null)[]>([]);
  const hips = useRef<(THREE.Group | null)[]>([]);
  const knees = useRef<(THREE.Group | null)[]>([]);
  const feet = useRef<(THREE.Group | null)[]>([]);
  const P = useRef({ crouch: 0.2, lean: 0.15, spread: 0.45, fwd: 0.35, elbow: 0.55 });

  useFrame(({ clock }, rawDt) => {
    const bd = body.current;
    const pv = pelvis.current;
    const to = torso.current;
    const hd = head.current;
    if (!bd || !pv || !to || !hd) return;
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const sit = stance === "sit";
    const s: RiderSrc = src ?? state;
    const crashed = !src && (state.phase === "over" || state.phase === "saveme");

    const speedN = clamp((s.speed - 18) / 37, 0, 1);
    const lat = clamp(s.vx / 11, -1, 1);
    const air = s.y > 0.05;
    const rising = air && s.vy > 0.5;
    const landing = clamp(s.dip / 0.3, 0, 1);
    const duck = s.duck;

    // Target pose
    let crouch = 0.2 + speedN * 0.12 + landing * 0.55 + duck * 0.75;
    let lean = 0.12 + speedN * 0.3 + duck * 0.55;
    let spread = 0.42 + Math.abs(lat) * 0.15;
    let fwd = 0.35 + speedN * 0.15;
    let elbow = 0.55 + duck * 0.6;
    if (air) {
      // Push off, then tuck and throw the arms out for balance
      crouch = rising ? 0.1 : 0.42;
      spread = 1.25;
      fwd = 0.15;
      elbow = 0.25;
    }
    if (duck > 0.3) {
      spread = 0.3;
      fwd = 0.9;
      elbow = 1.2;
    }
    if (sit) {
      crouch = 0;
      spread = 0.28;
      fwd = 1.15;
      elbow = 0.45;
      lean = 0.08 + speedN * 0.25 + duck * 0.5;
    }
    if (crashed) {
      crouch = 0.6;
      lean = -0.2;
      spread = 1.5 + Math.sin(t * 18) * 0.25;
      fwd = 0.3;
      elbow = 0.3;
    }

    const p = P.current;
    const k = crashed ? 6 : 14;
    p.crouch = damp(p.crouch, crouch, k, dt);
    p.lean = damp(p.lean, lean, k, dt);
    p.spread = damp(p.spread, spread, k, dt);
    p.fwd = damp(p.fwd, fwd, k, dt);
    p.elbow = damp(p.elbow, elbow, k, dt);

    // Whole body: leans into turns; falls forward in a crash
    bd.rotation.z = crashed ? 0.5 : -lat * 0.2;
    bd.rotation.x = crashed ? -1.1 : 0;
    bd.position.y = crashed ? -0.22 : 0;

    // Pelvis drops and shifts back as the knees bend
    const hipY = sit ? 0.14 : 0.8 - p.crouch * 0.46;
    const hipZ = sit ? 0 : 0.04 + p.crouch * 0.2;
    pv.position.set(0, hipY, hipZ);

    to.rotation.x = -p.lean;
    to.scale.y = 1 + Math.sin(t * 2.4) * 0.012;
    hd.rotation.set(p.lean * 0.7 - 0.05, -lat * 0.45, 0);

    // Legs: feet planted, knees solved by IK. Standing keeps one foot ahead of the other.
    for (let i = 0; i < 2; i++) {
      const fy = sit ? -0.26 : 0;
      const fz = sit ? -0.45 : i === 0 ? -0.17 : 0.12;
      solveLeg(hipY, hipZ, fy, fz);
      const hp = hips.current[i];
      const kn = knees.current[i];
      const ft = feet.current[i];
      if (hp) hp.rotation.x = ik[0];
      if (kn) kn.rotation.x = ik[1];
      if (ft) ft.rotation.x = -(ik[0] + ik[1]); // keep the foot flat
    }

    // Arms: the arm on the outside of a turn lifts for balance
    const sh = shoulders.current;
    if (sh[0]) sh[0].rotation.set(p.fwd, 0, -(p.spread + Math.max(0, lat) * 0.7));
    if (sh[1]) sh[1].rotation.set(p.fwd, 0, p.spread + Math.max(0, -lat) * 0.7);
    for (let i = 0; i < 2; i++) {
      const el = elbows.current[i];
      if (el) el.rotation.x = p.elbow;
    }
  });

  return (
    <group position={position} scale={scale}>
      <group ref={body}>
        <group ref={pelvis}>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.3, 0.16, 0.2]} />
            <meshStandardMaterial color={PANTS} roughness={0.8} />
          </mesh>

          <group ref={torso}>
            <mesh position={[0, 0.27, 0]} scale={[1.1, 1, 0.78]}>
              <capsuleGeometry args={[0.15, 0.26, 4, 10]} />
              <meshStandardMaterial color={JACKET} roughness={0.7} />
            </mesh>

            <group ref={head} position={[0, 0.58, 0]}>
              <mesh position={[0, 0.13, 0]}>
                <sphereGeometry args={[0.12, 14, 12]} />
                <meshStandardMaterial color={SKIN} roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.19, 0]} scale={[1, 0.62, 1]}>
                <sphereGeometry args={[0.13, 14, 10]} />
                <meshStandardMaterial color={CAP} roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.16, -0.13]}>
                <boxGeometry args={[0.18, 0.025, 0.12]} />
                <meshStandardMaterial color={CAP} roughness={0.7} />
              </mesh>
            </group>

            {[-1, 1].map((s, i) => (
              <group
                key={s}
                ref={(g) => {
                  shoulders.current[i] = g;
                }}
                position={[s * 0.2, 0.46, 0]}
              >
                <mesh position={[0, -0.15, 0]}>
                  <capsuleGeometry args={[0.048, 0.2, 4, 8]} />
                  <meshStandardMaterial color={JACKET} roughness={0.7} />
                </mesh>
                <group
                  ref={(g) => {
                    elbows.current[i] = g;
                  }}
                  position={[0, -0.3, 0]}
                >
                  <mesh position={[0, -0.14, 0]}>
                    <capsuleGeometry args={[0.04, 0.2, 4, 8]} />
                    <meshStandardMaterial color={SKIN} roughness={0.8} />
                  </mesh>
                  <mesh position={[0, -0.3, 0]}>
                    <sphereGeometry args={[0.05, 8, 8]} />
                    <meshStandardMaterial color={SKIN} roughness={0.8} />
                  </mesh>
                </group>
              </group>
            ))}
          </group>

          {[-1, 1].map((s, i) => (
            <group
              key={s}
              ref={(g) => {
                hips.current[i] = g;
              }}
              position={[s * 0.1, 0, 0]}
            >
              <mesh position={[0, -0.21, 0]}>
                <capsuleGeometry args={[0.075, 0.27, 4, 8]} />
                <meshStandardMaterial color={PANTS} roughness={0.8} />
              </mesh>
              <group
                ref={(g) => {
                  knees.current[i] = g;
                }}
                position={[0, -0.42, 0]}
              >
                <mesh position={[0, -0.21, 0]}>
                  <capsuleGeometry args={[0.06, 0.3, 4, 8]} />
                  <meshStandardMaterial color={PANTS} roughness={0.8} />
                </mesh>
                <group
                  ref={(g) => {
                    feet.current[i] = g;
                  }}
                  position={[0, -0.42, 0]}
                >
                  <mesh position={[0, -0.02, -0.05]}>
                    <boxGeometry args={[0.1, 0.05, 0.24]} />
                    <meshStandardMaterial color={SKIN} roughness={0.8} />
                  </mesh>
                </group>
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
} 