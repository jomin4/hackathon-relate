import { useEffect, useState } from "react";
import type { BrainState } from "../brainData";

/** One shared brain as the gallery lists it. */
export type HubEntry = {
  id: string;
  name: string;
  tagline: string;
  /** True for the simulated learners that stand in until people publish their own. */
  sample: boolean;
  publishedAt: string;
  concepts: number;
  learned: number;
  consolidated: number;
  /** Mean probability of recall over the learned concepts, 0 to 1. */
  recall: number;
  connections: number;
  fused: number;
  domains: { name: string; color: string; concepts: number; learned: number }[];
};

// Until the hub server exists, shared brains are static snapshots (npm run hub:samples).
const BASE = "/hub-data";

function useJson<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let stopped = false;
    setData(null);
    setError(null);
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<T>;
      })
      .then((value) => !stopped && setData(value))
      .catch((cause: Error) => !stopped && setError(cause.message));
    return () => {
      stopped = true;
    };
  }, [url]);
  return { data, error };
}

export const useHubIndex = () => useJson<HubEntry[]>(`${BASE}/index.json`);
export const useHubBrain = (id: string | null) => useJson<BrainState>(id ? `${BASE}/${encodeURIComponent(id)}.json` : null);

/** All the brains of the gallery, keyed by id, as they finish loading. */
export function useHubBrains(entries: HubEntry[] | null) {
  const [brains, setBrains] = useState<Record<string, BrainState>>({});
  useEffect(() => {
    if (!entries) return;
    let stopped = false;
    for (const entry of entries) {
      fetch(`${BASE}/${encodeURIComponent(entry.id)}.json`)
        .then((response) => (response.ok ? (response.json() as Promise<BrainState>) : Promise.reject(new Error(String(response.status)))))
        .then((state) => !stopped && setBrains((current) => ({ ...current, [entry.id]: state })))
        .catch(() => {}); // a brain that fails to load leaves its cell empty
    }
    return () => {
      stopped = true;
    };
  }, [entries]);
  return brains;
}

/** Client-side navigation: the page is one bundle, the path picks the screen. */
export function navigate(to: string) {
  window.history.pushState(null, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0);
}

export function usePath() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const update = () => setPath(window.location.pathname);
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  return path;
}

/** Follow a link without reloading, unless the visitor asked for a new tab. */
export function follow(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  navigate(event.currentTarget.getAttribute("href") ?? "/");
}
