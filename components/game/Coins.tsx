"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { coins } from "@/game/engine";
import { COIN_POOL } from "@/game/config";

const dummy = new THREE.Object3D();

export default function Coins() {
  const ref = useRef<THREE.InstancedMesh>(null);

  // Rotate the geometry once so the coin faces the camera and spins around Y
  const geometry = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.38, 0.38, 0.09, 20);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);

  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    let n = 0;
    for (const c of coins) {
      if (!c.active) continue;
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, t * 3, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, COIN_POOL]}
      count={0}
      frustumCulled={false}
    >
      <meshStandardMaterial
        color="#f4c430"
        emissive="#5a4200"
        emissiveIntensity={0.5}
        metalness={0.3}
        roughness={0.35}
      />
    </instancedMesh>
  );
}