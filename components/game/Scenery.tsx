"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import { useModel, type ModelKey, type Prepared } from "@/game/models";

// Islands are TEMPORARY procedural shapes (squashed spheres).
// Palms use public/models/palm-a.glb and palm-b.glb when present,
// otherwise a TEMPORARY stand-in (cylinder trunk plus flattened sphere crown).

const ISLANDS = 12;
const MAX_PALMS = 3;
const NEAR = 30;
const FAR = -200;
const dummy = new THREE.Object3D();

interface Palm {
  kind: number; // 0 = palm-a, 1 = palm-b
  dx: number;
  dz: number;
  lean: number;
  h: number;
  spin: number;
}
interface Island {
  x: number;
  z: number;
  r: number;
  palms: Palm[];
}

function randomize(isl: Island, z: number) {
  const side = Math.random() < 0.5 ? -1 : 1;
  isl.r = 3 + Math.random() * 4.5;
  // Keep the island edge at least 10 m from the centre line, clear of the lanes
  isl.x = side * (10 + isl.r + Math.random() * 28);
  isl.z = z;
  isl.palms.length = 0;
  const n = Math.floor(Math.random() * (MAX_PALMS + 1));
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * 0.35 * isl.r;
    isl.palms.push({
      kind: Math.random() < 0.5 ? 0 : 1,
      dx: Math.cos(a) * d,
      dz: Math.sin(a) * d,
      lean: (Math.random() - 0.5) * 0.35,
      h: 2.2 + Math.random() * 1.2,
      spin: Math.random() * Math.PI * 2,
    });
  }
}

// Draws every palm of one kind. Real models use one InstancedMesh per part;
// without a model it falls back to a trunk and a crown.
function PalmKind({ kind, model, islands }: { kind: number; model: Prepared | null; islands: Island[] }) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const cap = ISLANDS * MAX_PALMS;

  useFrame(() => {
    let n = 0;
    for (const isl of islands) {
      const baseY = isl.r * 0.3;
      for (const palm of isl.palms) {
        if (palm.kind !== kind) continue;
        const px = isl.x + palm.dx;
        const pz = isl.z + palm.dz;

        if (model) {
          dummy.position.set(px, baseY, pz);
          dummy.rotation.set(0, palm.spin, palm.lean * 0.5);
          dummy.scale.setScalar(palm.h / 3);
          dummy.updateMatrix();
          for (const m of meshes.current) m?.setMatrixAt(n, dummy.matrix);
        } else {
          dummy.position.set(px, baseY + palm.h / 2, pz);
          dummy.rotation.set(0, 0, palm.lean);
          dummy.scale.set(1, palm.h, 1);
          dummy.updateMatrix();
          meshes.current[0]?.setMatrixAt(n, dummy.matrix);

          dummy.position.set(
            px - Math.sin(palm.lean) * palm.h * 0.5,
            baseY + palm.h / 2 + Math.cos(palm.lean) * palm.h * 0.5,
            pz
          );
          dummy.rotation.set(0, palm.spin, 0);
          dummy.scale.set(1.5, 0.45, 1.5);
          dummy.updateMatrix();
          meshes.current[1]?.setMatrixAt(n, dummy.matrix);
        }
        n++;
      }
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
            args={[p.geometry, p.material, cap]}
            count={0}
            frustumCulled={false}
          />
        ))}
      </>
    );
  }

  return (
    <>
      <instancedMesh
        key="trunk"
        ref={(el) => {
          meshes.current[0] = el;
        }}
        args={[undefined, undefined, cap]}
        count={0}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.12, 0.2, 1, 6]} />
        <meshStandardMaterial color="#7a5a3a" roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        key="crown"
        ref={(el) => {
          meshes.current[1] = el;
        }}
        args={[undefined, undefined, cap]}
        count={0}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 7, 4]} />
        <meshStandardMaterial color="#2f7d3c" roughness={0.9} flatShading />
      </instancedMesh>
    </>
  );
}

export default function Scenery() {
  const baseRef = useRef<THREE.InstancedMesh>(null);
  const capRef = useRef<THREE.InstancedMesh>(null);
  const lastDistance = useRef(0);
  const palmA = useModel("palmA" as ModelKey);
  const palmB = useModel("palmB" as ModelKey);

  const islands = useMemo<Island[]>(() => {
    return Array.from({ length: ISLANDS }, (_, i) => {
      const isl: Island = { x: 0, z: 0, r: 0, palms: [] };
      const z = NEAR - ((i + Math.random() * 0.6) / ISLANDS) * (NEAR - FAR);
      randomize(isl, z);
      return isl;
    });
  }, []);

  useFrame(() => {
    const base = baseRef.current;
    const cap = capRef.current;
    if (!base || !cap) return;

    // Scenery moves with the world; after a restart distance resets, so clamp at 0
    const step = Math.max(0, state.distance - lastDistance.current);
    lastDistance.current = state.distance;

    islands.forEach((isl, i) => {
      isl.z += step;
      if (isl.z > NEAR) randomize(isl, FAR - Math.random() * 20);

      const r = isl.r;
      dummy.rotation.set(0, 0, 0);

      dummy.position.set(isl.x, 0, isl.z);
      dummy.scale.set(r, r * 0.28, r);
      dummy.updateMatrix();
      base.setMatrixAt(i, dummy.matrix);

      dummy.position.set(isl.x, r * 0.14, isl.z);
      dummy.scale.set(r * 0.72, r * 0.2, r * 0.72);
      dummy.updateMatrix();
      cap.setMatrixAt(i, dummy.matrix);
    });

    base.instanceMatrix.needsUpdate = true;
    cap.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      {/* Sun: unaffected by fog so it stays visible on the horizon */}
      <mesh position={[-60, 45, -320]}>
        <sphereGeometry args={[14, 16, 16]} />
          <meshBasicMaterial color="#fff6dc" fog={false} userData={{ noBend: true }} />
      </mesh>

      <instancedMesh ref={baseRef} args={[undefined, undefined, ISLANDS]} frustumCulled={false}>
        <sphereGeometry args={[1, 18, 10]} />
        <meshStandardMaterial color="#e8d9a8" roughness={1} />
      </instancedMesh>

      <instancedMesh ref={capRef} args={[undefined, undefined, ISLANDS]} frustumCulled={false}>
        <sphereGeometry args={[1, 18, 10]} />
        <meshStandardMaterial color="#3f8f4a" roughness={1} />
      </instancedMesh>

      <PalmKind kind={0} model={palmA} islands={islands} />
      <PalmKind kind={1} model={palmB} islands={islands} />
    </>
  );
}