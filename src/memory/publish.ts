/**
 * Sharing a brain with the hub. Only a snapshot leaves the machine: concepts, their definitions,
 * how they connect and how well they are remembered. Notes, questions, answers and project names
 * never do. The hub rebuilds the snapshot from those fields alone and drops anything else.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { Connection } from "@relate/relate";
import { keyOf } from "../graph/areas.js";
import { type BrainState, readBrainState } from "../graph/brainState.js";

export const DEFAULT_HUB = "http://localhost:4400";
export const hubUrl = () => (process.env.ENGRAM_HUB_URL ?? DEFAULT_HUB).replace(/\/+$/, "");

/** What this brain has published: where, under which name, and the key that proves ownership. */
type Receipt = { hub: string; id: string; name: string; key: string; url: string; publishedAt: string };

/** The receipt lives next to the brain file. An in-memory brain keeps it for the process only. */
const memory = new Map<string, Receipt>();
const receiptPath = (storePath: string) => `${storePath}.hub.json`;

export function readReceipt(storePath: string): Receipt | null {
  if (storePath === ":memory:") return memory.get(hubUrl()) ?? null;
  if (!existsSync(receiptPath(storePath))) return null;
  try {
    const receipt = JSON.parse(readFileSync(receiptPath(storePath), "utf8")) as Receipt;
    return receipt.hub === hubUrl() ? receipt : null;
  } catch {
    return null;
  }
}

function writeReceipt(storePath: string, receipt: Receipt | null) {
  if (storePath === ":memory:") {
    if (receipt) memory.set(receipt.hub, receipt);
    else memory.delete(hubUrl());
    return;
  }
  if (receipt) writeFileSync(receiptPath(storePath), JSON.stringify(receipt, null, 2));
  else rmSync(receiptPath(storePath), { force: true });
}

/** The part of the brain that is shared. `domains` limits it to those fields. */
export function buildSnapshot(conn: Connection, domains?: string[], now = new Date()): BrainState {
  const state = readBrainState(conn, now);
  if (!domains?.length) return state;
  const wanted = new Set(domains.map(keyOf));
  const nodes = state.nodes.filter((node) => wanted.has(keyOf(node.domain)));
  const ids = new Set(nodes.map((node) => node.id));
  return {
    at: state.at,
    domains: state.domains.filter((domain) => wanted.has(keyOf(domain.name))),
    nodes,
    edges: state.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)),
  };
}

const unreachable = (hub: string) =>
  `The hub at ${hub} did not answer. Start one with \`npm run hub\`, or set ENGRAM_HUB_URL to a hub that is running.`;

export type PublishRequest = { name?: string; tagline?: string; domains?: string[] };

/** Uploads a snapshot. The first time needs a name; later calls replace what was published. */
export async function publishBrain(conn: Connection, storePath: string, input: PublishRequest, now = new Date()) {
  const hub = hubUrl();
  const receipt = readReceipt(storePath);
  const name = input.name?.trim() || receipt?.name;
  if (!name) return { ok: false as const, error: "This brain has not been shared before: pass name, the display name it will be listed under." };
  if (receipt && keyOf(name) !== keyOf(receipt.name)) {
    return { ok: false as const, error: `This brain is already shared as "${receipt.name}". Unpublish it first to share it under another name.` };
  }

  const snapshot = buildSnapshot(conn, input.domains, now);
  if (snapshot.nodes.length === 0) {
    return { ok: false as const, error: input.domains?.length ? "None of those domains has concepts." : "The brain is empty: there is nothing to share yet." };
  }

  let response: Response;
  try {
    response = await fetch(`${hub}/api/hub/brains`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, tagline: input.tagline ?? "", snapshot, key: receipt?.key }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { ok: false as const, error: unreachable(hub) };
  }
  const body = (await response.json().catch(() => ({}))) as { id?: string; key?: string; url?: string; error?: string };
  if (!response.ok || !body.id || !body.key || !body.url) {
    return { ok: false as const, error: body.error ?? `The hub refused the upload (HTTP ${response.status}).` };
  }

  writeReceipt(storePath, { hub, id: body.id, name, key: body.key, url: body.url, publishedAt: now.toISOString() });
  const learned = snapshot.nodes.filter((node) => node.stability !== null).length;
  return {
    ok: true as const,
    url: body.url,
    name,
    updated: !!receipt,
    shared: {
      domains: snapshot.domains.map((domain) => domain.name),
      concepts: snapshot.nodes.length,
      learned,
      connections: snapshot.edges.filter((edge) => edge.kind === "ASSOCIATED").length,
    },
    notShared: "Notes, questions, answers and project names stay on this machine.",
    note: "It is a snapshot: the shared brain does not change until you publish again. Give the developer the URL.",
  };
}

/** Removes this brain from the hub. */
export async function unpublishBrain(storePath: string) {
  const hub = hubUrl();
  const receipt = readReceipt(storePath);
  if (!receipt) return { ok: false as const, error: `This brain is not shared on ${hub}.` };
  let response: Response;
  try {
    response = await fetch(`${hub}/api/hub/brains/${encodeURIComponent(receipt.id)}`, {
      method: "DELETE",
      headers: { "x-engram-key": receipt.key },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { ok: false as const, error: unreachable(hub) };
  }
  // Already gone from the hub counts as removed.
  if (!response.ok && response.status !== 404) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return { ok: false as const, error: body.error ?? `The hub refused (HTTP ${response.status}).` };
  }
  writeReceipt(storePath, null);
  return { ok: true as const, removed: receipt.name, note: "The shared brain is gone from the hub. The brain on this machine is unchanged." };
}
