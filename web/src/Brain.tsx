import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

const BRAIN_URL = "/brain.glb";

/** Tint per part. The mesh names are anatomical: `<part>_<L|R>` or `brainstem`. */
const TINT: Record<string, string> = {
  frontal: "#ff7a7a",
  parietal: "#ffd166",
  temporal: "#5fd38d",
  occipital: "#6ea8ff",
  cingulate: "#c58bff",
  insula: "#ff9fd0",
  medial: "#8f9bb3",
  cerebellum: "#c9a48a",
  brainstem: "#b8b0a0",
  hippocampus: "#ffe066",
};

/**
 * A see-through shell: faint where the surface faces the camera, bright at grazing angles.
 * The folds stay readable and the inside stays visible.
 */
function shellMaterial(color: string, strength: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
        float alpha = (0.02 + pow(rim, 2.6) * 0.42) * uStrength;
        gl_FragColor = vec4(uColor, alpha);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function Brain() {
  const { scene } = useGLTF(BRAIN_URL);

  const brain = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const part = node.name.split("_")[0];
      const color = TINT[part] ?? "#9fb4ff";
      node.material =
        part === "hippocampus"
          ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
          : shellMaterial(color, part === "medial" ? 0.5 : 1);
      node.renderOrder = part === "hippocampus" ? 0 : 1;
    });
    return root;
  }, [scene]);

  return <primitive object={brain} />;
}

useGLTF.preload(BRAIN_URL);
