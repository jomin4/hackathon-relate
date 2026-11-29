import * as THREE from "three";
import { type BrainEdge, type BrainNode, REGIONS } from "./brainData";

/** Stable 32-bit hash of a string (FNV-1a), so a concept always lands in the same place. */
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

type Candidates = { points: THREE.Vector3[]; centre: THREE.Vector3 };

/** Surface points of every lobe mesh, per `<lobe>_<L|R>`, in world space. */
function collectLobes(brain: THREE.Object3D) {
  brain.updateMatrixWorld(true);
  const lobes = new Map<string, Candidates>();
  const hemisphere: Record<string, { sum: THREE.Vector3; count: number }> = {
    L: { sum: new THREE.Vector3(), count: 0 },
    R: { sum: new THREE.Vector3(), count: 0 },
  };
  brain.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const [part, side] = node.name.split("_");
    if (!side || !hemisphere[side] || ["hippocampus", "cerebellum"].includes(part)) return;
    const position = node.geometry.getAttribute("position");
    const points: THREE.Vector3[] = [];
    const step = Math.max(1, Math.floor(position.count / 600));
    for (let i = 0; i < position.count; i += step) {
      const point = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
      points.push(point);
      hemisphere[side].sum.add(point);
      hemisphere[side].count++;
    }
    lobes.set(node.name, { points, centre: new THREE.Vector3() });
  });
  for (const [name, lobe] of lobes) {
    const side = name.split("_")[1];
    lobe.centre.copy(hemisphere[side].sum).divideScalar(Math.max(1, hemisphere[side].count));
  }
  return lobes;
}

const MIN_GAP = 0.085;
const FUSED_GAP = 0.03;

/**
 * Places each concept inside the lobe of its field, then pulls associated concepts together.
 * A stronger connection means a shorter distance; a fused pair ends up touching.
 */
export function layoutConcepts(brain: THREE.Object3D, nodes: BrainNode[], edges: BrainEdge[]) {
  const lobes = collectLobes(brain);
  const placed = new Map<string, THREE.Vector3>();
  const taken: THREE.Vector3[] = [];

  for (const node of [...nodes].sort((a, b) => a.id.localeCompare(b.id))) {
    const lobe = REGIONS[node.region]?.lobe ?? "frontal";
    const h = hash(node.id);
    const side = h % 2 === 0 ? "L" : "R";
    const source = lobes.get(`${lobe}_${side}`) ?? lobes.get(`${lobe}_L`) ?? [...lobes.values()][0];
    if (!source) break;

    let best: THREE.Vector3 | null = null;
    let bestGap = -1;
    for (let attempt = 0; attempt < 40; attempt++) {
      const pick = source.points[(h + attempt * 7919) % source.points.length];
      // Pull the surface point inwards, so the concept sits inside the cortex of its lobe.
      const depth = 0.08 + (((h >>> 8) + attempt * 131) % 100) / 100 * 0.2;
      const point = pick.clone().lerp(source.centre, depth);
      const gap = taken.reduce((min, other) => Math.min(min, other.distanceTo(point)), Infinity);
      if (gap > bestGap) {
        best = point;
        bestGap = gap;
      }
      if (gap >= MIN_GAP) break;
    }
    placed.set(node.id, best!);
    taken.push(best!);
  }

  const associated = edges.filter((edge) => edge.kind === "ASSOCIATED");
  for (let round = 0; round < 4; round++) {
    for (const edge of associated) {
      const a = placed.get(edge.source);
      const b = placed.get(edge.target);
      if (!a || !b) continue;
      const gap = a.distanceTo(b);
      const target = edge.fused ? FUSED_GAP : Math.max(FUSED_GAP * 2, gap * (1 - 0.3 * edge.strength));
      if (gap <= target) continue;
      const move = b.clone().sub(a).multiplyScalar(((gap - target) / gap) * 0.5);
      a.add(move);
      b.sub(move);
    }
  }
  return placed;
}
