import { useEffect, useState } from "react";

export type BrainNode = {
  id: string;
  name: string;
  summary: string;
  region: string;
  state: "new" | "exposed" | "learning" | "consolidated" | string;
  stability: number | null;
  reps: number;
  lastReviewedAt: string | null;
  retrievability: number;
};

export type BrainEdge = {
  source: string;
  target: string;
  kind: "REQUIRES" | "ASSOCIATED";
  strength: number;
  fused: boolean;
};

export type BrainState = { at: string; nodes: BrainNode[]; edges: BrainEdge[] };

/** Where each field of study lives in the brain model, and its colour. */
export const REGIONS: Record<string, { lobe: string; color: string }> = {
  Architecture: { lobe: "frontal", color: "#ff7a7a" },
  Network: { lobe: "parietal", color: "#ffd166" },
  Database: { lobe: "temporal", color: "#5fd38d" },
  Concurrency: { lobe: "occipital", color: "#6ea8ff" },
};

/** What the view should turn to and highlight. Set by the URL: ?focus=<concept id> or ?region=<name>. */
export type Focus = { concept: string | null; region: string | null };

export function readFocus(): Focus {
  const params = new URLSearchParams(window.location.search);
  return { concept: params.get("focus"), region: params.get("region") };
}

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
        // Ignore the timestamp so an unchanged brain does not re-render.
        const key = JSON.stringify([
          next.nodes.map((n) => [n.id, n.state, n.reps, n.lastReviewedAt, Math.round(n.retrievability * 100)]),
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
