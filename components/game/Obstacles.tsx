"use client";

import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { obstacles } from "@/game/engine";
import { OBSTACLE_POOL } from "@/game/config";
import { useModel, type ModelKey, type Prepared } from "@/game/models";

const dummy = new THREE.Object3D();
const standInY = [0.15, 0.3, 0.45, 0.65];
// Order must match OBSTACLE_TYPES in config.ts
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
      dummy.rotation.set(
        0,
        type === 1 ? o.seed * 6.28 : 0,
        !model && type === 0 ? Math.PI / 2 : 0
      );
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
        <dodecahedronGeometry args={[0.8, 0]} />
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
    </>
  );
}