"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import ModelParts from "./ModelParts";
import Rider from "./Rider";
import { useModel } from "@/game/models";

// Uses public/models/powerboat.glb when it exists.
// Otherwise it shows a TEMPORARY stand-in made of primitive shapes.
// Incoming: approaches in its lane with a faint beacon.
// Active: slides to the player's position and carries them, with the rider on board.
export default function PowerBoat() {
  const model = useModel("powerboat");
  const ref = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.Mesh>(null);
  const rider = useRef<THREE.Group>(null);
  const z = useRef(0);

  useFrame(({ clock }, rawDt) => {
    const g = ref.current;
    if (!g) return;
    const show = state.boatActive || state.power;
    g.visible = show;
    if (!show) return;

    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;

    if (state.power) {
      z.current += (0 - z.current) * (1 - Math.exp(-8 * dt));
      g.position.x = state.x;
      g.position.y = 0.3 + state.y + Math.sin(t * 5) * 0.03;
      g.rotation.z = -state.tilt * 0.5;
      g.rotation.y = -state.vx * 0.02;
      g.rotation.x = -0.04 * state.boost;
    } else {
      z.current = state.boatZ;
      g.position.x = state.boatX;
      g.position.y = 0.3 + Math.sin(t * 1.6) * 0.07;
      g.rotation.z = Math.sin(t * 1.2) * 0.02;
      g.rotation.y = 0;
      g.rotation.x = 0;
    }
    g.position.z = z.current;

    // The beacon shows while the boat approaches, the rider only while you are riding it
    if (beacon.current) beacon.current.visible = !state.power;
    if (rider.current) rider.current.visible = state.power;
  });

  return (
    <group ref={ref} visible={false}>
      {model ? (
        <group position={[0, -0.1, 0]}>
          <ModelParts model={model} />
        </group>
      ) : (
        <>
          {/* hull */}
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[2.4, 0.9, 6]} />
            <meshStandardMaterial color="#12384f" roughness={0.4} />
          </mesh>
          {/* bow */}
          <mesh position={[0, 0.3, -4.1]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1, 0.45]}>
            <coneGeometry args={[1.2, 2.2, 4]} />
            <meshStandardMaterial color="#12384f" roughness={0.4} />
          </mesh>
          {/* deck */}
          <mesh position={[0, 0.7, 0.3]}>
            <boxGeometry args={[2.2, 0.12, 5.2]} />
            <meshStandardMaterial color="#f2efe6" roughness={0.5} />
          </mesh>
          {/* stripe */}
          <mesh position={[0, 0.36, 0]}>
            <boxGeometry args={[2.42, 0.14, 6.02]} />
            <meshStandardMaterial color="#e8483a" roughness={0.4} />
          </mesh>
          {/* cabin and windshield */}
          <mesh position={[0, 1.15, 0.2]}>
            <boxGeometry args={[1.4, 0.8, 1.8]} />
            <meshStandardMaterial color="#f2efe6" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.25, -0.72]} rotation={[0.5, 0, 0]}>
            <boxGeometry args={[1.25, 0.55, 0.06]} />
            <meshStandardMaterial color="#1c2a33" roughness={0.2} metalness={0.4} />
          </mesh>
          {/* engines */}
          <mesh position={[-0.6, 0.5, 3.2]}>
            <boxGeometry args={[0.5, 0.7, 0.6]} />
            <meshStandardMaterial color="#222" roughness={0.6} />
          </mesh>
          <mesh position={[0.6, 0.5, 3.2]}>
            <boxGeometry args={[0.5, 0.7, 0.6]} />
            <meshStandardMaterial color="#222" roughness={0.6} />
          </mesh>
        </>
      )}

      {/* Rider standing on the boat; hidden until you mount it */}
      <group ref={rider} visible={false} position={[0, 0.8, 1.6]}>
        <Rider scale={1.5} position={[0, 0, 0]} />
      </group>

      {/* beacon, visible only while the boat is approaching */}
      <mesh ref={beacon} position={[0, 7, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 14, 8]} />
        <meshBasicMaterial color="#ffd36b" transparent opacity={0.3} depthWrite={false} />
      </mesh>
    </group>
  );
}