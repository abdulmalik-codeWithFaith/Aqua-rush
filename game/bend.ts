import * as THREE from "three";

// Shared by every material: how far the world is curved right now
export const bendUniform = { value: 0 };

// Adds the bend to a standard material's vertex shader: things further away slide sideways
// in proportion to the square of their distance, so the course appears to curve.
export function patchBend(m: THREE.Material) {
  if (m.userData.bent || m.userData.noBend) return;
  if ((m as THREE.ShaderMaterial).isShaderMaterial) return; // the ocean does its own bending
  m.userData.bent = true;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBend = bendUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uBend;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n  mvPosition.x += uBend * mvPosition.z * mvPosition.z;\n  gl_Position = projectionMatrix * mvPosition;"
      );
  };
  m.needsUpdate = true;
}