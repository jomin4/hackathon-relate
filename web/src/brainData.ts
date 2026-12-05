import { useEffect, useState } from "react";
import * as THREE from "three";

export type BrainNode = {
  id: string;
  name: string;
  summary: string;
  /** The broad field; it owns a lobe. */
  domain: string;
  /** The cluster inside that lobe. */
  topic: string;
  state: "new" | "exposed" | "learning" | "consolidated" | string;
  stability: number | null;
  reps: number;
  lastReviewedAt: string | null;
  retrievability: number;
  /** Wrong beliefs about this concept that are not corrected yet. Absent on shared snapshots. */
  misconceptions?: number;
};

export type BrainEdge = {
  source: string;
  target: string;
  kind: "REQUIRES" | "ASSOCIATED";
  strength: number;
  fused: boolean;
};

export type BrainDomain = { name: string; description: string; lobe: string; color: string; order: number; topics: string[] };

export type BrainState = { at: string; domains: BrainDomain[]; nodes: BrainNode[]; edges: BrainEdge[] };

/** The fields of this brain, read from the graph: which lobe each owns and its colour. */
export const NEUTRAL = "#7d8bb0";

/**
 * The colour of a concept: its domain's colour, shifted a little per topic so the
 * clusters inside one lobe can be told apart.
 */
export function tintOf(state: Pick<BrainState, "domains">) {
  const byName = new Map(state.domains.map((domain) => [domain.name, domain]));
  const cache = new Map<string, string>();
  return (node: { domain: string; topic: string }) => {
    const key = `${node.domain}/${node.topic}`;
    let tint = cache.get(key);
    if (!tint) {
      const domain = byName.get(node.domain);
      const color = new THREE.Color(domain?.color ?? NEUTRAL);
      const topics = domain?.topics ?? [];
      const spread = topics.length > 1 ? Math.max(0, topics.indexOf(node.topic)) / (topics.length - 1) - 0.5 : 0;
      color.offsetHSL(spread * 0.1, 0, spread * 0.14);
      tint = `#${color.getHexString()}`;
      cache.set(key, tint);
    }
    return tint;
  };
}

/** What the view should turn to and highlight. Set by the URL: ?focus=<concept id> or ?area=<domain or topic>. */
export type Focus = { concept: string | null; area: string | null };

export function readFocus(): Focus {
  const params = new URLSearchParams(window.location.search);
  return { concept: params.get("focus"), area: params.get("area") };
}

export const inArea = (node: { domain: string; topic: string }, area: string) =>
  node.domain.toLowerCase() === area.toLowerCase() || node.topic.toLowerCase() === area.toLowerCase();

/** Polls the Engram server. The state changes whenever the agent records an answer. */
export function useBrainState(intervalMs = 2000) {
  const [state, setState] = useState<BrainState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    let last = "";
    const load = async () => {
      try {
        const response = await fetch("/api/brain");
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const next = (await response.json()) as BrainState;
        // An Engram server from before domains existed sends neither: show its concepts in one neutral field.
        next.domains ??= [];
        for (const node of next.nodes) {
          node.domain ??= "";
          node.topic ??= "";
        }
        // Ignore the timestamp so an unchanged brain does not re-render.
        const key = JSON.stringify([
          next.domains,
          next.nodes.map((n) => [n.id, n.name, n.domain, n.topic, n.state, n.reps, n.lastReviewedAt, Math.round(n.retrievability * 100)]),
          next.edges,
        ]);
        if (!stopped && key !== last) {
          last = key;
          setState(next);
        }
        if (!stopped) setError(null);
      } catch (cause) {
        if (!stopped) setError((cause as Error).message);
      }
    };
    load();
    const timer = setInterval(load, intervalMs);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [intervalMs]);

  return { state, error };
}
