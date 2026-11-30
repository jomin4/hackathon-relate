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

// Shared brains come from the hub (through /api/hub on this origin). Where no hub answers,
// the page falls back to the sample snapshots that ship with the view.
const HUB = "/api/hub";
const SAMPLES = "/hub-data";

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

/** Tries the hub first, then the bundled samples. `live` says which one answered. */
async function fromHub<T>(hubPath: string, samplePath: string): Promise<{ value: T; live: boolean }> {
  try {
    return { value: await getJson<T>(`${HUB}${hubPath}`), live: true };
  } catch {
    return { value: await getJson<T>(`${SAMPLES}${samplePath}`), live: false };
  }
}

function useLoaded<T>(load: () => Promise<{ value: T; live: boolean }>, key: string) {
  const [data, setData] = useState<T | null>(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let stopped = false;
    setData(null);
    setError(null);
    load()
      .then((loaded) => {
        if (stopped) return;
        setData(loaded.value);
        setLive(loaded.live);
      })
      .catch((cause: Error) => !stopped && setError(cause.message));
    return () => {
      stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { data, live, error };
}

export const useHubIndex = () => useLoaded(() => fromHub<HubEntry[]>("/brains", "/index.json"), "index");
export const useHubBrain = (id: string) =>
  useLoaded(() => fromHub<BrainState>(`/brains/${encodeURIComponent(id)}`, `/${encodeURIComponent(id)}.json`), id);

/** All the brains of the gallery, keyed by id, as they finish loading. */
export function useHubBrains(entries: HubEntry[] | null) {
  const [brains, setBrains] = useState<Record<string, BrainState>>({});
  useEffect(() => {
    if (!entries) return;
    let stopped = false;
    for (const entry of entries) {
      const id = encodeURIComponent(entry.id);
      fromHub<BrainState>(`/brains/${id}`, `/${id}.json`)
        .then((loaded) => !stopped && setBrains((current) => ({ ...current, [entry.id]: loaded.value })))
        .catch(() => {}); // a brain that fails to load leaves its cell empty
    }
    return () => {
      stopped = true;
    };
  }, [entries]);
  return brains;
}

/** "Who knows this?": the answer of the hub's graph for a concept name. */
export type HubSearch = {
  query: string;
  concepts: {
    name: string;
    brains: { id: string; name: string; state: string; recall: number }[];
    leadsTo: { name: string; brains: number }[];
  }[];
};

export function useHubSearch(query: string) {
  const [result, setResult] = useState<HubSearch | null>(null);
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setResult(null);
      return;
    }
    let stopped = false;
    const timer = setTimeout(() => {
      getJson<HubSearch>(`${HUB}/search?q=${encodeURIComponent(text)}`)
        .then((value) => !stopped && setResult(value))
        .catch(() => !stopped && setResult(null));
    }, 250);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [query]);
  return result;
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
