import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { type BrainState, type Focus, inArea, tintOf } from "./brainData";
import { layoutConcepts } from "./layout";

const sphere = new THREE.SphereGeometry(1, 16, 16);
const scratch = new THREE.Object3D();
const FUSED_COLOR = new THREE.Color("#fff4d6");

/** How bright a concept is: its probability of recall. Unlearned concepts stay faint. */
export function glow(state: string, retrievability: number) {
  if (state === "new") return 0.06;
  if (state === "exposed") return 0.16;
  return 0.25 + 0.75 * retrievability;
}

/** Concepts outside the focus are dimmed to this share of their light. */
const DIMMED = 0.25;
const CAMERA_DISTANCE = 3.0;

export function Concepts({ brain, state, focus }: { brain: THREE.Object3D; state: BrainState; focus: Focus }) {
  const cores = useRef<THREE.InstancedMesh>(null);
  const halos = useRef<THREE.InstancedMesh>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const positions = useMemo(() => layoutConcepts(brain, state.nodes, state.edges, state.domains), [brain, state]);
  const tint = useMemo(() => tintOf(state), [state]);

  // The concepts the URL asked for: one concept, or every concept of a domain or topic. Null means no focus.
  const focusIds = useMemo(() => {
    const ids = state.nodes
      .filter((node) => (focus.concept ? node.id === focus.concept : focus.area ? inArea(node, focus.area) : false))
      .map((node) => node.id);
    return ids.length ? new Set(ids) : null;
  }, [state, focus]);

  // Turn the camera once so the focus faces the viewer. After that the viewer is free to orbit.
  const camera = useThree((three) => three.camera);
  const controls = useThree((three) => three.controls) as { update?: () => void } | null;
  const turned = useRef(false);
  useEffect(() => {
    if (turned.current || !focusIds) return;
    const centre = new THREE.Vector3();
    let count = 0;
    for (const id of focusIds) {
      const position = positions.get(id);
      if (position) {
        centre.add(position);
        count += 1;
      }
    }
    if (count === 0 || centre.lengthSq() < 1e-6) return;
    centre.normalize();
    // A region spans both hemispheres, so its centre can sit on the midline, straight above or
    // below. Looking from there hides the shape of the brain: keep the starting view instead.
    if (!focus.concept && Math.hypot(centre.x, centre.z) < 0.6) {
      turned.current = true;
      return;
    }
    camera.position.copy(centre.multiplyScalar(CAMERA_DISTANCE));
    camera.lookAt(0, 0, 0);
    controls?.update?.();
    turned.current = true;
  }, [focusIds, positions, camera, controls]);

  useEffect(() => {
    if (!cores.current || !halos.current) return;
    const color = new THREE.Color();
    state.nodes.forEach((node, index) => {
      const position = positions.get(node.id);
      if (!position) return;
      const inFocus = !focusIds || focusIds.has(node.id);
      const single = inFocus && focus.concept !== null;
      // A focused concept is always visible, even if it was never learned.
      const light = single ? Math.max(0.7, glow(node.state, node.retrievability)) : glow(node.state, node.retrievability) * (inFocus ? 1 : DIMMED);
      const radius = (0.012 + Math.min(node.reps, 6) * 0.0022) * (single ? 1.5 : 1);

      scratch.position.copy(position);
      scratch.scale.setScalar(radius);
      scratch.updateMatrix();
      cores.current!.setMatrixAt(index, scratch.matrix);
      color.set(tint(node)).lerp(new THREE.Color("#ffffff"), light * 0.3);
      cores.current!.setColorAt(index, color.multiplyScalar(0.2 + light * 0.8));

      scratch.scale.setScalar(radius * (1.6 + light * 1.3));
      scratch.updateMatrix();
      halos.current!.setMatrixAt(index, scratch.matrix);
      color.set(tint(node));
      halos.current!.setColorAt(index, color.multiplyScalar(light * 0.35));
    });
    for (const mesh of [cores.current, halos.current]) {
      mesh.count = state.nodes.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [state, positions, focusIds, focus, tint]);

  const lines = useMemo(() => {
    const byId = new Map(state.nodes.map((node) => [node.id, node]));
    const points: number[] = [];
    const colors: number[] = [];
    const color = new THREE.Color();
    for (const edge of state.edges) {
      const a = positions.get(edge.source);
      const b = positions.get(edge.target);
      if (!a || !b) continue;
      if (edge.kind === "REQUIRES") {
        // The curriculum: always there, barely visible.
        color.set("#7f8fb8").multiplyScalar(0.1);
      } else if (edge.fused) {
        color.copy(FUSED_COLOR);
      } else {
        color.set(byId.has(edge.source) ? tint(byId.get(edge.source)!) : "#ffffff").multiplyScalar(0.2 + edge.strength * 0.8);
      }
      // With a focus, only the lines that touch it keep their light.
      if (focusIds && !focusIds.has(edge.source) && !focusIds.has(edge.target)) color.multiplyScalar(DIMMED);
      else if (focusIds && edge.kind === "REQUIRES") color.multiplyScalar(4);
      points.push(a.x, a.y, a.z, b.x, b.y, b.z);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
  }, [state, positions, focusIds, tint]);

  useEffect(() => () => lines.dispose(), [lines]);

  const capacity = Math.max(64, state.nodes.length);
  const hoveredNode = hovered === null ? null : state.nodes[hovered];
  const hoveredPosition = hoveredNode ? positions.get(hoveredNode.id) : null;

  return (
    <group>
      <lineSegments geometry={lines} renderOrder={2}>
        <lineBasicMaterial vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </lineSegments>

      <instancedMesh ref={halos} args={[sphere, undefined, capacity]} renderOrder={3} raycast={() => null}>
        <meshBasicMaterial transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>

      <instancedMesh
        ref={cores}
        args={[sphere, undefined, capacity]}
        renderOrder={4}
        onPointerMove={(event) => {
          event.stopPropagation();
          setHovered(event.instanceId ?? null);
        }}
        onPointerOut={() => setHovered(null)}
      >
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {hoveredNode && hoveredPosition && (
        <Html position={hoveredPosition} style={{ pointerEvents: "none" }} zIndexRange={[10, 0]}>
          <div className="tip">
            <strong>{hoveredNode.name}</strong>
            <span>
              {hoveredNode.domain} / {hoveredNode.topic} · {hoveredNode.state}
              {hoveredNode.stability !== null && ` · recall ${Math.round(hoveredNode.retrievability * 100)}%`}
            </span>
            <em>{hoveredNode.summary}</em>
            {(hoveredNode.misconceptions ?? 0) > 0 && <span>{hoveredNode.misconceptions} open misconception(s)</span>}
          </div>
        </Html>
      )}
    </group>
  );
}
