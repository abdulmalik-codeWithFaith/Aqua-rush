"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import { TRACK_HALF, DESPAWN_Z } from "@/game/config";
import { useModel } from "@/game/models";

// A line of buoys on each side marks the edge of the course.
// Uses public/models/buoy.glb; TEMPORARY cone stand-in otherwise.
const SPACING = 12;
const PER_SIDE = 18;
const RANGE = SPACING * PER_SIDE;
const dummy = new THREE.Object3D();

export default function EdgeMarkers({ half = TRACK_HALF }: { half?: number }) {
  const edgeX = half + 1.0;
  const model = useModel("buoy");
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    let n = 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i < PER_SIDE; i++) {
        // Markers slide toward the player and wrap around at the near end
        const z = DESPAWN_Z - RANGE + ((i * SPACING + state.distance) % RANGE);
        dummy.position.set(side * edgeX, -0.05 + Math.sin(t * 1.8 + i * 1.7 + side) * 0.06, z);
        dummy.rotation.set(0, 0, Math.sin(t * 1.4 + i) * 0.06);
        dummy.scale.setScalar(model ? 0.9 : 1);
        dummy.updateMatrix();
        for (const m of meshes.current) m?.setMatrixAt(n, dummy.matrix);
        n++;
      }
    }
    for (const m of meshes.current) {
      if (!m) continue;
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  });

  const cap = PER_SIDE * 2;

  if (model) {
    return (
      <>
        {model.parts.map((p, i) => (
          <instancedMesh
            key={`m-${i}`}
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
    <instancedMesh
      key="stand-in"
      ref={(el) => {
        meshes.current[0] = el;
      }}
      args={[undefined, undefined, cap]}
      count={0}
      frustumCulled={false}
    >
      <coneGeometry args={[0.35, 1.2, 10]} />
      <meshStandardMaterial color="#f2a81d" roughness={0.5} />
    </instancedMesh>
  );
}