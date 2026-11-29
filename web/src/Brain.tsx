import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import { type BrainState, type Focus, REGIONS } from "./brainData";
import { Concepts } from "./Concepts";

const BRAIN_URL = "/brain.glb";

/** Lobes that hold a field of study take that field's colour. The rest stay neutral. */
const LOBE_COLOR: Record<string, string> = Object.fromEntries(
  Object.values(REGIONS).map((region) => [region.lobe, region.color]),
);
const NEUTRAL = "#7d8bb0";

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
        float alpha = (0.012 + pow(rim, 2.8) * 0.3) * uStrength;
        gl_FragColor = vec4(uColor, alpha);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function Brain({ state, focus }: { state: BrainState | null; focus: Focus }) {
  const { scene } = useGLTF(BRAIN_URL);

  const brain = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const part = node.name.split("_")[0];
      if (part === "hippocampus") {
        node.material = shellMaterial("#ffe066", 1.6);
      } else {
        const fieldColor = LOBE_COLOR[part];
        node.material = shellMaterial(fieldColor ?? NEUTRAL, fieldColor ? 0.75 : 0.35);
      }
      node.renderOrder = 1;
      node.raycast = () => null; // only concepts react to the pointer
    });
    return root;
  }, [scene]);

  return (
    <group>
      <primitive object={brain} />
      {state && <Concepts brain={brain} state={state} focus={focus} />}
    </group>
  );
}

useGLTF.preload(BRAIN_URL);
