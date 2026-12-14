"use client";

import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { obstacles } from "@/game/engine";
import { OBSTACLE_POOL } from "@/game/config";
import { useModel, type ModelKey, type Prepared } from "@/game/models";

const dummy = new THREE.Object3D();
const standInY = [0.15, 0.55, 0.45, 0.65];
// Order must match OBSTACLE_TYPES in config.ts: log, rock, barrel, buoy. Type 4 is the gate.
const KEYS: ModelKey[] = ["log", "rock", "barrel", "buoy"];

// One group of InstancedMeshes per obstacle type. A real model contributes one
// InstancedMesh per part, all sharing the same instance matrices.
function ObstacleType({
  type,
  model,
  children,
}: {
  type: number;
  model: Prepared | null;
  children: ReactNode;
}) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    let n = 0;
    for (const o of obstacles) {
      if (!o.active || o.type !== type) continue;
      const bob = Math.sin(t * 2 + o.seed * 6.28) * 0.05;
      dummy.position.set(o.x, (model ? -0.05 : standInY[type]) + bob, o.z);
      dummy.rotation.set(0, type === 1 ? o.seed * 6.28 : 0, !model && type === 0 ? Math.PI / 2 : 0);
      // Rocks are stretched upward so they look as tall as they are (too tall to jump)
      dummy.scale.set(1, type === 1 ? 1.7 : 1, 1);
      dummy.updateMatrix();
      for (const m of meshes.current) m?.setMatrixAt(n, dummy.matrix);
      n++;
    }
    for (const m of meshes.current) {
      if (!m) continue;
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  });

  if (model) {
    return (
      <>
        {model.parts.map((p, i) => (
          <instancedMesh
            key={`model-${i}`}
            ref={(el) => {
              meshes.current[i] = el;
            }}
            args={[p.geometry, p.material, OBSTACLE_POOL]}
            count={0}
            frustumCulled={false}
          />
        ))}
      </>
    );
  }

  return (
    <instancedMesh
      key="stand-in"
      ref={(el) => {
        meshes.current[0] = el;
      }}
      args={[undefined, undefined, OBSTACLE_POOL]}
      count={0}
      frustumCulled={false}
    >
      {children}
    </instancedMesh>
  );
}

// TEMPORARY: the low gate you duck under, built from simple shapes.
// The Watercraft Kit has a gate model that could replace it.
function Gates() {
  const beam = useRef<THREE.InstancedMesh>(null);
  const post = useRef<THREE.InstancedMesh>(null);

  useFrame(({ clock }) => {
    const b = beam.current;
    const p = post.current;
    if (!b || !p) return;
    const t = clock.elapsedTime;
    let nb = 0;
    let np = 0;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    for (const o of obstacles) {
      if (!o.active || o.type !== 4) continue;
      const bob = Math.sin(t * 2 + o.seed * 6.28) * 0.03;
      dummy.position.set(o.x, 1.05 + bob, o.z);
      dummy.updateMatrix();
      b.setMatrixAt(nb++, dummy.matrix);
      for (const s of [-1, 1]) {
        dummy.position.set(o.x + s * 1.3, 0.7 + bob, o.z);
        dummy.updateMatrix();
        p.setMatrixAt(np++, dummy.matrix);
      }
    }
    b.count = nb;
    p.count = np;
    b.instanceMatrix.needsUpdate = true;
    p.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={beam} args={[undefined, undefined, OBSTACLE_POOL]} count={0} frustumCulled={false}>
        <boxGeometry args={[2.7, 0.3, 0.3]} />
        <meshStandardMaterial color="#e8483a" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={post} args={[undefined, undefined, OBSTACLE_POOL * 2]} count={0} frustumCulled={false}>
        <cylinderGeometry args={[0.12, 0.14, 1.6, 10]} />
        <meshStandardMaterial color="#f2efe6" roughness={0.6} />
      </instancedMesh>
    </>
  );
}

export default function Obstacles() {
  const log = useModel(KEYS[0]);
  const rock = useModel(KEYS[1]);
  const barrel = useModel(KEYS[2]);
  const buoy = useModel(KEYS[3]);

  // TEMPORARY stand-in shapes, shown for any type whose GLB is missing
  return (
    <>
      <ObstacleType type={0} model={log}>
        <cylinderGeometry args={[0.3, 0.3, 1.8, 12]} />
        <meshStandardMaterial color="#7a5a3a" roughness={0.9} />
      </ObstacleType>
      <ObstacleType type={1} model={rock}>
        <dodecahedronGeometry args={[1.2, 0]} />
        <meshStandardMaterial color="#5d6168" roughness={1} flatShading />
      </ObstacleType>
      <ObstacleType type={2} model={barrel}>
        <cylinderGeometry args={[0.42, 0.42, 0.9, 14]} />
        <meshStandardMaterial color="#c2452d" roughness={0.6} />
      </ObstacleType>
      <ObstacleType type={3} model={buoy}>
        <cylinderGeometry args={[0.15, 0.45, 1.3, 14]} />
        <meshStandardMaterial color="#f2a81d" roughness={0.5} />
      </ObstacleType>
      <Gates />
    </>
  );
}