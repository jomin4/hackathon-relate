import { Html } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { type BrainState, REGIONS } from "./brainData";
import { layoutConcepts } from "./layout";

const sphere = new THREE.SphereGeometry(1, 16, 16);
const scratch = new THREE.Object3D();
const FUSED_COLOR = new THREE.Color("#fff4d6");

/** How bright a concept is: its probability of recall. Unlearned concepts stay faint. */
function glow(state: string, retrievability: number) {
  if (state === "new") return 0.06;
  if (state === "exposed") return 0.16;
  return 0.25 + 0.75 * retrievability;
}

export function Concepts({ brain, state }: { brain: THREE.Object3D; state: BrainState }) {
  const cores = useRef<THREE.InstancedMesh>(null);
  const halos = useRef<THREE.InstancedMesh>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const positions = useMemo(() => layoutConcepts(brain, state.nodes, state.edges), [brain, state]);

  useEffect(() => {
    if (!cores.current || !halos.current) return;
    const color = new THREE.Color();
    state.nodes.forEach((node, index) => {
      const position = positions.get(node.id);
      if (!position) return;
      const light = glow(node.state, node.retrievability);
      const radius = 0.012 + Math.min(node.reps, 6) * 0.0022;

      scratch.position.copy(position);
      scratch.scale.setScalar(radius);
      scratch.updateMatrix();
      cores.current!.setMatrixAt(index, scratch.matrix);
      color.set(REGIONS[node.region]?.color ?? "#ffffff").lerp(new THREE.Color("#ffffff"), light * 0.3);
      cores.current!.setColorAt(index, color.multiplyScalar(0.2 + light * 0.8));

      scratch.scale.setScalar(radius * (1.6 + light * 1.3));
      scratch.updateMatrix();
      halos.current!.setMatrixAt(index, scratch.matrix);
      color.set(REGIONS[node.region]?.color ?? "#ffffff");
      halos.current!.setColorAt(index, color.multiplyScalar(light * 0.35));
    });
    for (const mesh of [cores.current, halos.current]) {
      mesh.count = state.nodes.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [state, positions]);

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
        color.set(REGIONS[byId.get(edge.source)?.region ?? ""]?.color ?? "#ffffff").multiplyScalar(0.2 + edge.strength * 0.8);
      }
      points.push(a.x, a.y, a.z, b.x, b.y, b.z);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
  }, [state, positions]);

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
              {hoveredNode.region} · {hoveredNode.state}
              {hoveredNode.stability !== null && ` · recall ${Math.round(hoveredNode.retrievability * 100)}%`}
            </span>
            <em>{hoveredNode.summary}</em>
          </div>
        </Html>
      )}
    </group>
  );
}
