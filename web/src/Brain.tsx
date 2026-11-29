import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import { type BrainDomain, type BrainState, type Focus, NEUTRAL } from "./brainData";
import { Concepts } from "./Concepts";

const BRAIN_URL = "/brain.glb";

/**
 * A see-through shell: faint where the surface faces the camera, bright at grazing angles.
 * The folds stay readable and the inside stays visible.
 */
function shellMaterial(color: string, strength: number, flat: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uFlat: { value: flat ? 1 : 0 } },
    vertexShader: /* glsl */ `
      uniform float uFlat;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        // Under an orthographic camera every ray is parallel: the view direction is the camera axis.
        vView = uFlat > 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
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

/**
 * A copy of the brain model dressed in shell materials. Geometry is shared between copies.
 * A lobe that holds a domain takes that domain's colour; the rest stay neutral.
 * `flat` is for an orthographic camera (the hub gallery).
 */
export function dressBrain(scene: THREE.Object3D, domains: BrainDomain[] = [], flat = false) {
  const lobeColor = new Map(domains.map((domain) => [domain.lobe, domain.color]));
  const materials = new Map<string, THREE.ShaderMaterial>();
  const material = (color: string, strength: number) => {
    const key = `${color}/${strength}`;
    if (!materials.has(key)) materials.set(key, shellMaterial(color, strength, flat));
    return materials.get(key)!;
  };
  const root = scene.clone(true);
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const part = node.name.split("_")[0];
    if (part === "hippocampus") {
      node.material = material("#ffe066", 1.6);
    } else {
      const fieldColor = lobeColor.get(part);
      node.material = material(fieldColor ?? NEUTRAL, fieldColor ? 0.75 : 0.35);
    }
    node.renderOrder = 1;
    node.raycast = () => null; // only concepts react to the pointer
  });
  return root;
}

export const useBrainModel = () => useGLTF(BRAIN_URL).scene;

export function Brain({ state, focus }: { state: BrainState | null; focus: Focus }) {
  const scene = useBrainModel();
  // Dress the model again only when the set of domains changes, not on every poll.
  const domainKey = JSON.stringify((state?.domains ?? []).map((domain) => [domain.lobe, domain.color]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const brain = useMemo(() => dressBrain(scene, state?.domains ?? []), [scene, domainKey]);

  return (
    <group>
      <primitive object={brain} />
      {state && <Concepts brain={brain} state={state} focus={focus} />}
    </group>
  );
}

useGLTF.preload(BRAIN_URL);
