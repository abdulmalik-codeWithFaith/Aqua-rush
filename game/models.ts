"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type ModelKey =
  | "jetski" | "powerboat" | "log" | "rock" | "barrel" | "buoy"
  | "palmA" | "palmB"
  | "reef" | "tide" | "sunfire" | "hover" | "apex" | "board";

interface ModelConfig {
  url: string;
  size: number; // largest dimension in metres after auto-fit
  rotY: number; // Math.PI if the model faces the wrong way (the game moves toward -z)
  anchor?: "center" | "base"; // "base" keeps the model's origin (palms grow from their base)
}

// Drop files with these exact names into public/models/
export const MODELS: Record<ModelKey, ModelConfig> = {
  jetski: { url: "/models/jetski.glb", size: 2.4, rotY: Math.PI },
  powerboat: { url: "/models/powerboat.glb", size: 8, rotY: Math.PI },
  log: { url: "/models/log.glb", size: 1.8, rotY: 0 },
  rock: { url: "/models/rock.glb", size: 1.5, rotY: 0 },
  barrel: { url: "/models/barrel.glb", size: 0.95, rotY: 0 },
  buoy: { url: "/models/buoy.glb", size: 1.3, rotY: 0 },
  palmA: { url: "/models/palm-a.glb", size: 3, rotY: 0, anchor: "base" },
  palmB: { url: "/models/palm-b.glb", size: 3, rotY: 0, anchor: "base" },
  reef: { url: "/models/reef.glb", size: 2.4, rotY: Math.PI },
  tide: { url: "/models/tide.glb", size: 2.4, rotY: Math.PI },
  sunfire: { url: "/models/sunfire.glb", size: 2.4, rotY: Math.PI },
  hover: { url: "/models/hover.glb", size: 2.2, rotY: Math.PI },
  apex: { url: "/models/apex.glb", size: 2.4, rotY: Math.PI },
  board: { url: "/models/board.glb", size: 2.2, rotY: 0 },
};

// Needed to start playing. Garage vehicles load only when someone looks at or uses them.
const CORE: ModelKey[] = ["board", "powerboat", "log", "rock", "barrel", "buoy", "palmA", "palmB"];

export interface ModelPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}
export interface Prepared {
  parts: ModelPart[];
}

// Bakes every mesh's transform into its geometry, then scales, centres and grounds
// the whole model, so each part can be used directly or as an InstancedMesh.
function prepare(root: THREE.Object3D, cfg: ModelConfig): Prepared {
  const wrap = new THREE.Group();
  wrap.rotation.y = cfg.rotY;
  wrap.add(root);
  wrap.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(wrap);
  const dim = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const k = cfg.size / Math.max(dim.x, dim.y, dim.z, 0.0001);

  const base = cfg.anchor === "base";
  const fix = new THREE.Matrix4()
    .makeScale(k, k, k)
    .multiply(
      new THREE.Matrix4().makeTranslation(base ? 0 : -center.x, -box.min.y, base ? 0 : -center.z)
    );

  const parts: ModelPart[] = [];
  wrap.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const geometry = m.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(fix, m.matrixWorld));
    parts.push({ geometry, material: m.material });
  });
  return { parts };
}

async function load(key: ModelKey): Promise<Prepared | null> {
  const cfg = MODELS[key];
  try {
    // Check first, so a missing file falls back quietly instead of throwing a parse error
    const head = await fetch(cfg.url, { method: "HEAD" });
    const type = head.headers.get("content-type") ?? "";
    if (!head.ok || type.includes("text/html")) return null;
    const gltf = await new GLTFLoader().loadAsync(cfg.url);
    return prepare(gltf.scene, cfg);
  } catch (err) {
    console.warn(`[models] could not load ${cfg.url}, using stand-in`, err);
    return null;
  }
}

const cache = new Map<ModelKey, Promise<Prepared | null>>();
let settled = 0;
const listeners = new Set<() => void>();

function getModel(key: ModelKey) {
  let p = cache.get(key);
  if (!p) {
    // load() never rejects: a missing or broken file resolves to null and counts as done
    p = load(key).then((m) => {
      if (CORE.includes(key)) {
        settled += 1;
        listeners.forEach((l) => l());
      }
      return m;
    });
    cache.set(key, p);
  }
  return p;
}

// Start every core model download up front so progress can be shown
export function preloadModels() {
  CORE.forEach(getModel);
}

// 0 to 1, how many core models have finished (loaded or fallen back)
export function useModelProgress(): number {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => settled / CORE.length,
    () => 0
  );
}

// Returns null until (and unless) the real model is available
export function useModel(key: ModelKey): Prepared | null {
  const [model, setModel] = useState<Prepared | null>(null);
  useEffect(() => {
    let alive = true;
    getModel(key).then((m) => {
      if (alive) setModel(m);
    });
    return () => {
      alive = false;
    };
  }, [key]);
  return model;
}