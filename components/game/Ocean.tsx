"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { state } from "@/game/engine";
import { useGameStore } from "@/game/store";
import { WAVES, WAVE_K, WAVE_W } from "@/game/waves";
import { bendUniform } from "@/game/bend";

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform float uBend;
uniform vec4 uWaveA[3];
uniform float uWaveW[3];
varying vec3 vWorld;
varying float vH;
varying vec3 vN;

void main() {
  // The plane is rotated flat and moved back 100 m, so work out the world position directly
  float wx = position.x;
  float wz = -position.y - 100.0;
  float h = 0.0;
  float gx = 0.0;
  float gz = 0.0;
  for (int i = 0; i < 3; i++) {
    vec4 a = uWaveA[i];
    float ph = a.w * (a.x * wx + a.y * (wz - uScroll)) - uWaveW[i] * uTime;
    h += a.z * sin(ph);
    float c = a.z * a.w * cos(ph);
    gx += c * a.x;
    gz += c * a.y;
  }
  vec3 world = vec3(wx, h, wz);
  vH = h;
  vN = normalize(vec3(-gx, 1.0, -gz));
  vWorld = world;
  vec4 mv = viewMatrix * vec4(world, 1.0);
  mv.x += uBend * mv.z * mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform float uBoatX;
uniform float uBoatAir;
uniform float uSpeed;
uniform float uSplashAge;
uniform float uSplashStr;
uniform float uSplashX;
uniform float uDetail;
varying vec3 vWorld;
varying float vH;
varying vec3 vN;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  return 0.55 * noise(p) + 0.3 * noise(p * 2.07 + 7.3) + 0.15 * noise(p * 4.1 + 3.1);
}

void main() {
  // Water coordinates stay fixed to the water, so patterns stream toward the camera
  vec2 q = vec2(vWorld.x, vWorld.z - uScroll);
  vec3 n = normalize(vN);

  // Fine ripples on top of the big swells (switched off on the low quality setting)
  if (uDetail > 0.5) {
    vec2 ra = q * 0.9 + vec2(uTime * 0.35, uTime * 0.6);
    vec2 rb = q * 2.3 - vec2(uTime * 0.5, -uTime * 0.8);
    float e = 0.1;
    float h0 = noise(ra) * 0.6 + noise(rb) * 0.4;
    float hx = noise(ra + vec2(e, 0.0)) * 0.6 + noise(rb + vec2(e * 2.3, 0.0)) * 0.4;
    float hz = noise(ra + vec2(0.0, e)) * 0.6 + noise(rb + vec2(0.0, e * 2.3)) * 0.4;
    n = normalize(vec3(n.x - (hx - h0) / e * 0.09, n.y, n.z - (hz - h0) / e * 0.09));
  }

  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = max(dot(n, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, n);

  vec3 horizon = vec3(0.72, 0.86, 0.93);
  vec3 zenith = vec3(0.30, 0.58, 0.82);
  vec3 skyCol = mix(horizon, zenith, pow(clamp(R.y, 0.0, 1.0), 0.45));

  // Low sun near the horizon, matching the sun in the scenery
  vec3 S = normalize(vec3(-0.18, 0.135, -0.973));
  float sd = max(dot(R, S), 0.0);
  float sun = pow(sd, 300.0) * 2.5 + pow(sd, 40.0) * 0.25;

  // Deep blue in the troughs, turquoise glow where light passes through the crests
  vec3 deep = vec3(0.01, 0.17, 0.29);
  vec3 shallow = vec3(0.04, 0.50, 0.60);
  float crestLift = smoothstep(-0.12, 0.30, vH);
  vec3 body = mix(deep, shallow, crestLift * 0.75 + 0.15 * ndv);
  body += vec3(0.0, 0.10, 0.09) * pow(clamp(dot(n, S) * 0.5 + 0.5, 0.0, 1.0), 3.0) * crestLift;

  vec3 col = mix(body, skyCol, fres) + vec3(1.0, 0.95, 0.85) * sun;

  // Foam on the highest crests
  float fn = fbm(q * 1.8 + vec2(uTime * 0.3, 0.0));
  float crest = smoothstep(0.22, 0.36, vH + (fn - 0.5) * 0.14);
  col = mix(col, vec3(0.96), crest * 0.5);

  // V-shaped wake streaming back from the craft toward the camera
  float dx = vWorld.x - uBoatX;
  float dz = vWorld.z - 0.9;
  float inWake = step(0.0, dz) * (1.0 - smoothstep(0.0, 16.0, dz));
  float hw = 0.4 + dz * 0.24;
  float core = 1.0 - smoothstep(hw * 0.5, hw, abs(dx));
  float rim = smoothstep(hw * 0.55, hw * 0.9, abs(dx)) * (1.0 - smoothstep(hw * 0.9, hw * 1.35, abs(dx)));
  float wn = 0.45 + 0.9 * fbm(vec2(dx * 3.0, (vWorld.z - uScroll) * 1.3));
  float wake = inWake * (core * 0.85 + rim * 0.7) * wn * (1.0 - uBoatAir) * clamp(uSpeed / 22.0, 0.35, 1.2);
  col = mix(col, vec3(0.97), clamp(wake, 0.0, 1.0) * 0.85);

  // Expanding foam ring where the craft last landed
  if (uSplashAge < 1.8) {
    float rr = uSplashAge * 5.0;
    vec2 c = vec2(uSplashX, uSplashAge * uSpeed);
    float dd = length(vWorld.xz - c);
    float ring = smoothstep(rr - 0.6, rr, dd) - smoothstep(rr, rr + 0.35, dd);
    float fade = (1.0 - uSplashAge / 1.8) * uSplashStr;
    col = mix(col, vec3(0.97), clamp(ring, 0.0, 1.0) * fade * 0.75);
  }

  // Haze toward the horizon, matching the scene fog colour
  float dist = length(vWorld - cameraPosition);
  col = mix(col, vec3(0.659, 0.831, 0.902), smoothstep(60.0, 220.0, dist));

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
        uniforms: {
          uTime: { value: 0 },
          uScroll: { value: 0 },
          uBend: bendUniform,
          uWaveA: { value: WAVES.map((w, i) => new THREE.Vector4(w.dx, w.dz, w.amp, WAVE_K[i])) },
          uWaveW: { value: WAVE_W },
          uBoatX: { value: 0 },
          uBoatAir: { value: 0 },
          uSpeed: { value: 0 },
          uSplashAge: { value: 99 },
          uSplashStr: { value: 0 },
          uSplashX: { value: 0 },
          uDetail: { value: 1 },
        },
      }),
    []
  );

  useFrame(() => {
    const u = material.uniforms;
    u.uTime.value = state.time;
    u.uScroll.value = state.distance;
    u.uBoatX.value = state.x;
    u.uBoatAir.value = Math.min(1, state.y * 3);
    u.uSpeed.value = state.speed;
    u.uSplashAge.value = state.time - state.splashAt;
    u.uSplashStr.value = state.splashStr;
    u.uSplashX.value = state.splashX;
    u.uDetail.value = quality === "high" ? 1 : 0;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -100]} material={material} frustumCulled={false}>
      <planeGeometry args={quality === "high" ? [260, 400, 180, 260] : [260, 400, 90, 130]} />
    </mesh>
  );
}