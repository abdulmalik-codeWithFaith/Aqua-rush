"use client";

import type { Prepared } from "@/game/models";

export default function ModelParts({ model }: { model: Prepared }) {
  return (
    <>
      {model.parts.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={p.material} />
      ))}
    </>
  );
}