import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { dressBrain, useBrainModel } from "../Brain";
import { type BrainState, tintOf } from "../brainData";
import { glow } from "../Concepts";
import { layoutConcepts } from "../layout";

// The gallery is one canvas behind the page. Its camera is orthographic with one world unit
// per CSS pixel, so each brain is simply moved to where its card sits on the page.

/** A soft round dot, so concept points are not squares. */
const dot = (() => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0.9)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
})();

/** Deterministic pseudo-random numbers: the sky is the same on every visit. */
function randomSource(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

function StarLayer({ count, size, drift, seed }: { count: number; size: number; drift: number; seed: number }) {
  const ref = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const random = randomSource(seed);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (random() - 0.5) * 4200;
      positions[i * 3 + 1] = (random() - 0.5) * 4200;
      positions[i * 3 + 2] = -600;
      // Mostly white, a few blue and warm stars, most of them faint.
      color.set(random() < 0.15 ? "#9db8ff" : random() < 0.1 ? "#ffd9b0" : "#ffffff").multiplyScalar(0.25 + random() ** 3 * 0.75);
      colors.set([color.r, color.g, color.b], i * 3);
    }
    const built = new THREE.BufferGeometry();
    built.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    built.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return built;
  }, [count, seed]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Far layers move less when the page scrolls.
  useFrame(() => {
    if (ref.current) ref.current.position.y = window.scrollY * drift;
  });

  return (
    <points ref={ref} geometry={geometry} renderOrder={0}>
      <pointsMaterial size={size} map={dot} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
}

/** Two faint clouds of colour far behind everything. */
function Nebula() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          float cloud(vec2 centre, float radius) { return smoothstep(radius, 0.0, distance(vUv, centre)); }
          void main() {
            vec3 colour = vec3(0.012, 0.014, 0.035);
            colour += vec3(0.05, 0.08, 0.26) * pow(cloud(vec2(0.24, 0.72), 0.5), 2.0);
            colour += vec3(0.20, 0.05, 0.24) * pow(cloud(vec2(0.80, 0.30), 0.45), 2.0);
            colour += vec3(0.02, 0.12, 0.14) * pow(cloud(vec2(0.62, 0.86), 0.35), 2.0);
            gl_FragColor = vec4(colour, 1.0);
          }`,
      }),
    [],
  );
  const size = useThree((three) => three.size);
  return (
    <mesh position={[0, 0, -900]} scale={[size.width, size.height, 1]} material={material} renderOrder={-1}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
}

export function Sky() {
  return (
    <>
      <Nebula />
      <StarLayer count={900} size={2.2} drift={0.08} seed={7} />
      <StarLayer count={260} size={3.6} drift={0.18} seed={19} />
    </>
  );
}

const FUSED = new THREE.Color("#fff4d6");

function MiniBrain({
  state,
  model,
  reference,
  stage,
  active,
}: {
  state: BrainState;
  model: THREE.Object3D;
  /** An untransformed copy of the model, used only to place the concepts. */
  reference: THREE.Object3D;
  stage: HTMLElement;
  active: () => boolean;
}) {
  const outer = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const size = useThree((three) => three.size);
  const brain = useMemo(() => dressBrain(model, state.domains, true), [model, state]);

  const { points, lines } = useMemo(() => {
    const positions = layoutConcepts(reference, state.nodes, state.edges, state.domains);
    const tint = tintOf(state);
    const byId = new Map(state.nodes.map((node) => [node.id, node]));
    const color = new THREE.Color();

    const spots: number[] = [];
    const spotColors: number[] = [];
    for (const node of state.nodes) {
      const position = positions.get(node.id);
      // Concepts the owner never met are left out: the gallery shows what each person knows.
      if (!position || node.state === "new") continue;
      color.set(tint(node)).lerp(new THREE.Color("#ffffff"), 0.25).multiplyScalar(glow(node.state, node.retrievability));
      spots.push(position.x, position.y, position.z);
      spotColors.push(color.r, color.g, color.b);
    }
    const pointGeometry = new THREE.BufferGeometry();
    pointGeometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    pointGeometry.setAttribute("color", new THREE.Float32BufferAttribute(spotColors, 3));

    const segments: number[] = [];
    const segmentColors: number[] = [];
    for (const edge of state.edges) {
      if (edge.kind !== "ASSOCIATED") continue;
      const a = positions.get(edge.source);
      const b = positions.get(edge.target);
      if (!a || !b) continue;
      if (edge.fused) color.copy(FUSED);
      else color.set(byId.has(edge.source) ? tint(byId.get(edge.source)!) : "#ffffff").multiplyScalar(0.15 + edge.strength * 0.6);
      segments.push(a.x, a.y, a.z, b.x, b.y, b.z);
      segmentColors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(segments, 3));
    lineGeometry.setAttribute("color", new THREE.Float32BufferAttribute(segmentColors, 3));
    return { points: pointGeometry, lines: lineGeometry };
  }, [reference, state]);

  useEffect(
    () => () => {
      points.dispose();
      lines.dispose();
    },
    [points, lines],
  );

  const grow = useRef(1);
  useFrame((_, delta) => {
    if (!outer.current || !spin.current) return;
    const box = stage.getBoundingClientRect();
    const visible = box.bottom > 0 && box.top < size.height && box.width > 0;
    outer.current.visible = visible;
    if (!visible) return;
    const hovered = active();
    grow.current += ((hovered ? 1.1 : 1) - grow.current) * Math.min(1, delta * 8);
    outer.current.position.set(box.left + box.width / 2 - size.width / 2, size.height / 2 - (box.top + box.height / 2), 0);
    // The model is about 1.7 units long: fit its longest side inside the stage.
    outer.current.scale.setScalar((Math.min(box.width, box.height) / 1.95) * grow.current);
    spin.current.rotation.y += delta * (hovered ? 0.9 : 0.22);
  });

  return (
    <group ref={outer} visible={false}>
      <group rotation={[0.3, 0, 0]}>
        <group ref={spin} rotation={[0, 2.4 + state.edges.length * 0.37, 0]}>
          <primitive object={brain} />
          <lineSegments geometry={lines} renderOrder={2}>
            <lineBasicMaterial vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </lineSegments>
          <points geometry={points} renderOrder={3}>
            <pointsMaterial size={7} map={dot} vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </points>
        </group>
      </group>
    </group>
  );
}

/** One small brain per card, each drawn where its card's stage is on the page. */
export function GalleryBrains({
  brains,
  stages,
  hovered,
  shown,
}: {
  brains: Record<string, BrainState>;
  stages: RefObject<Map<string, HTMLElement>>;
  hovered: RefObject<string | null>;
  /** The ids on the page now. A change re-renders this list, so brains follow the cards that came or went. */
  shown: string;
}) {
  const model = useBrainModel();
  const reference = useMemo(() => model.clone(true), [model]);
  return (
    <>
      {Object.entries(brains).map(([id, state]) => {
        const stage = shown.split(",").includes(id) ? stages.current.get(id) : undefined;
        return stage ? (
          <MiniBrain key={`${id}@${state.at}`} state={state} model={model} reference={reference} stage={stage} active={() => hovered.current === id} />
        ) : null;
      })}
    </>
  );
}
