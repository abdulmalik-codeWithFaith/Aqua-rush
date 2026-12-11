"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import { useGameStore } from "@/game/store";
const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uScroll;
varying vec3 vWorld;
varying float vWave;
void main() {
  vec3 p = position;
  float y = p.y + uScroll;
  float w = sin(p.x * 0.35 + uTime * 1.1) * 0.18
          + sin(y * 0.25 + uTime * 0.8) * 0.14
          + sin((p.x + y) * 0.6 + uTime * 1.7) * 0.06;
  p.z += w;
  vWave = w;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragmentShader = /* glsl */ `
uniform float uTime;
varying vec3 vWorld;
varying float vWave;
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);

  vec3 deep = vec3(0.02, 0.25, 0.42);
  vec3 shallow = vec3(0.10, 0.62, 0.68);
  vec3 sky = vec3(0.66, 0.83, 0.90);

  vec3 col = mix(deep, shallow, smoothstep(-0.2, 0.25, vWave));
  col = mix(col, sky, fres * 0.55);

  vec3 l = normalize(vec3(0.4, 0.8, -0.5));
  vec3 h = normalize(l + v);
  col += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, h), 0.0), 180.0) * 0.8;

  col = mix(col, vec3(0.95), smoothstep(0.2, 0.3, vWave) * 0.35);

  float d = length(vWorld - cameraPosition);
  col = mix(col, sky, smoothstep(40.0, 160.0, d));
  gl_FragColor = vec4(col, 1.0);
}
`;

export default function Ocean() {
    const quality = useGameStore((s) => s.quality);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { uTime: { value: 0 }, uScroll: { value: 0 } },
      }),
    []
  );

  useFrame((_, delta) => {
    material.uniforms.uTime.value += delta;
    material.uniforms.uScroll.value = state.distance;
  });

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, -100]}
      material={material}
    >
            <planeGeometry args={quality === "high" ? [300, 400, 150, 200] : [300, 400, 70, 100]} />
    </mesh>
  );
}