"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { smashQueue, state } from "@/game/engine";
import { waveAt } from "@/game/waves";
import { BOX_ROWS, BOX_X } from "@/lib/raceSim";
import { live } from "@/lib/race";

const dummy = new THREE.Object3D();

// Item boxes: glowing cubes you drive through. Your own copies disappear once you take one.
export function Boxes() {
  const ref = useRef<THREE.InstancedMesh>(null);

  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    let n = 0;
    BOX_ROWS.forEach((rp, ri) => {
      if (live.takenRows.has(ri)) return;
      const z = state.distance - rp;
      if (z > 8 || z < -200) return;
      for (const bx of BOX_X) {
        const y = waveAt(bx, z, state.time, state.distance).h + 0.9 + Math.sin(t * 2 + bx) * 0.12;
        dummy.position.set(bx, y, z);
        dummy.rotation.set(0.4, t * 1.5, 0.3);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(n++, dummy.matrix);
      }
    });
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, BOX_ROWS.length * BOX_X.length]} count={0} frustumCulled={false}>
      <boxGeometry args={[0.9, 0.9, 0.9]} />
      <meshStandardMaterial color="#7fe3ff" emissive="#2a9fd0" emissiveIntensity={0.8} transparent opacity={0.85} roughness={0.2} />
    </instancedMesh>
  );
}

const SHOT_POOL = 10;

// Rockets and arrows. Positions come from the server and are extrapolated between updates.
export function Shots() {
  const refs = useRef<(THREE.Group | null)[]>([]);

  useFrame(({ clock }) => {
    const now = performance.now();
    const t = clock.elapsedTime;
    for (let i = 0; i < SHOT_POOL; i++) {
      const g = refs.current[i];
      if (!g) continue;
      const s = live.shots[i];
      if (!s) {
        g.visible = false;
        continue;
      }
      const p = s.p + s.v * Math.min(0.2, (now - s.at) / 1000);
      const z = state.distance - p;
      g.visible = z < 8 && z > -230;
      g.position.set(s.x, 0.7 + Math.sin(t * 20 + i) * 0.03, z);
      g.children[0].visible = s.k === 1;
      g.children[1].visible = s.k === 2;
    }
  });

  return (
    <>
      {Array.from({ length: SHOT_POOL }, (_, i) => (
        <group
          key={i}
          ref={(g) => {
            refs.current[i] = g;
          }}
          visible={false}
        >
          {/* rocket: the nose points down the course (-z) */}
          <group>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.15, 0.15, 1.2, 10]} />
              <meshStandardMaterial color="#e8483a" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0, -0.75]} rotation={[-Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.15, 0.4, 10]} />
              <meshStandardMaterial color="#f2efe6" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0, 0.85]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.18, 0.7, 8]} />
              <meshBasicMaterial color="#ffb347" />
            </mesh>
          </group>
          {/* flaming arrow */}
          <group>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 1.8, 8]} />
              <meshStandardMaterial color="#7a5a3a" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0, -1]} rotation={[-Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.12, 0.35, 8]} />
              <meshBasicMaterial color="#ff8a3d" />
            </mesh>
            <mesh position={[0, 0, 0.95]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.2, 0.9, 8]} />
              <meshBasicMaterial color="#ffb347" />
            </mesh>
          </group>
        </group>
      ))}
    </>
  );
}

const TRAP_POOL = 8;

// Water traps: slick patches left on the course
export function Traps() {
  const refs = useRef<(THREE.Group | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < TRAP_POOL; i++) {
      const g = refs.current[i];
      if (!g) continue;
      const tr = live.traps[i];
      if (!tr) {
        g.visible = false;
        continue;
      }
      const z = state.distance - tr.p;
      g.visible = z < 8 && z > -200;
      g.position.set(tr.x, waveAt(tr.x, z, state.time, state.distance).h + 0.08, z);
      g.scale.setScalar(1 + Math.sin(t * 4 + i) * 0.06);
    }
  });

  return (
    <>
      {Array.from({ length: TRAP_POOL }, (_, i) => (
        <group
          key={i}
          ref={(g) => {
            refs.current[i] = g;
          }}
          visible={false}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.6, 24]} />
            <meshBasicMaterial color="#1a8fb0" transparent opacity={0.45} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <ringGeometry args={[1.0, 1.4, 24]} />
            <meshBasicMaterial color="#9ff0ff" transparent opacity={0.8} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

// The bubble around your own boat while an Energy Shield is up
export function MyShield() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    m.visible = live.me.shield;
    if (!m.visible) return;
    m.position.set(state.x, 0.8, 0);
    m.scale.setScalar(1 + Math.sin(clock.elapsedTime * 6) * 0.04);
  });
  return (
    <mesh ref={ref} visible={false} scale={[1, 0.8, 1.5]}>
      <sphereGeometry args={[1.5, 18, 14]} />
      <meshBasicMaterial color="#7fe3ff" transparent opacity={0.22} depthWrite={false} />
    </mesh>
  );
}

// Explosions, lightning bolts and shield pops, in a small pool
type FxKind = "boom" | "zap" | "pop";
interface FxSlot {
  kind: FxKind;
  x: number;
  p: number;
  born: number;
  on: boolean;
}
const FX_POOL = 10;
const slots: FxSlot[] = Array.from({ length: FX_POOL }, () => ({ kind: "boom" as FxKind, x: 0, p: 0, born: 0, on: false }));
let cursor = 0;

export function Fx() {
  const groups = useRef<(THREE.Group | null)[]>([]);

  useFrame(() => {
    const now = performance.now();

    // Turn new race events into effects
    while (live.events.length) {
      const e = live.events.shift()!;
      let kind: FxKind | null = null;
      if (e.t === "hit") kind = e.k === "thunder" ? "zap" : "boom";
      else if (e.t === "block") kind = "pop";
      if (!kind || e.x === undefined || e.p === undefined) continue;
      if (kind !== "pop" && smashQueue.length < 16) smashQueue.push({ x: e.x, z: state.distance - e.p });
      const s = slots[cursor];
      cursor = (cursor + 1) % FX_POOL;
      s.kind = kind;
      s.x = e.x;
      s.p = e.p;
      s.born = now;
      s.on = true;
    }

    slots.forEach((s, i) => {
      const g = groups.current[i];
      if (!g) return;
      const dur = s.kind === "zap" ? 0.5 : 0.6;
      const age = (now - s.born) / 1000;
      if (!s.on || age > dur) {
        s.on = false;
        g.visible = false;
        return;
      }
      g.visible = true;
      g.position.set(s.x, 0.8, state.distance - s.p);
      const k = age / dur;
      const [boom, zap, pop] = g.children as THREE.Mesh[];
      boom.visible = s.kind === "boom";
      zap.visible = s.kind === "zap";
      pop.visible = s.kind === "pop";
      if (boom.visible) {
        boom.scale.setScalar(0.6 + k * 2.6);
        (boom.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
      }
      if (zap.visible) {
        (zap.material as THREE.MeshBasicMaterial).opacity = (Math.random() < 0.5 ? 1 : 0.4) * (1 - k);
      }
      if (pop.visible) {
        pop.scale.setScalar(0.8 + k * 2.2);
        (pop.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
      }
    });
  });

  return (
    <>
      {Array.from({ length: FX_POOL }, (_, i) => (
        <group
          key={i}
          ref={(g) => {
            groups.current[i] = g;
          }}
          visible={false}
        >
          <mesh>
            <sphereGeometry args={[1, 12, 10]} />
            <meshBasicMaterial color="#ffb347" transparent opacity={0.9} depthWrite={false} />
          </mesh>
          <mesh position={[0, 3.6, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 9, 6]} />
            <meshBasicMaterial color="#bff4ff" transparent opacity={0.9} depthWrite={false} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1, 0.08, 8, 24]} />
            <meshBasicMaterial color="#7fe3ff" transparent opacity={0.8} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}