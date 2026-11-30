import assert from "node:assert/strict";
import { test } from "node:test";
import { openStore } from "../graph/db.js";
import { ensureSchema } from "../graph/schema.js";
import { newContext, recordAnswer } from "../memory/engine.js";
import { remember } from "../memory/knowledge.js";
import { buildSnapshot, publishBrain, readReceipt, unpublishBrain } from "../memory/publish.js";
import { seedSamples, startHub } from "./server.js";
import { compare, ensureHubSchema, listBrains, publish, readBrain, sanitize, unpublish, whoKnows } from "./store.js";

const T0 = new Date("2026-11-01T09:00:00Z");

function hubStore() {
  const { conn } = openStore(":memory:");
  ensureHubSchema(conn);
  return conn;
}

/** A small brain: `known` concepts were recalled once, `met` were only recorded. */
function brain(known: string[], met: string[] = [], note = "private note about the client") {
  const { conn } = openStore(":memory:");
  ensureSchema(conn);
  const ctx = newContext(conn, "test");
  const all = [...known, ...met];
  remember(
    ctx,
    {
      domain: "AI",
      topic: "Retrieval",
      project: "secret-client-project",
      concepts: all.map((name, index) => ({ name, summary: `What ${name} is.`, requires: index > 0 ? [all[index - 1]] : [] })),
      note,
    },
    T0,
  );
  for (const name of known) recordAnswer(ctx, { concept: name, rating: 3, question: "a private question", answer: "a private answer" }, T0);
  return conn;
}

test("a snapshot carries concepts and memory, never notes, answers or project names", () => {
  const snapshot = buildSnapshot(brain(["Embedding", "Vector search"], ["RAG"]), undefined, T0);
  const text = JSON.stringify(snapshot);
  assert.equal(snapshot.nodes.length, 3);
  assert.ok(text.includes("Vector search"));
  for (const secret of ["private note", "private question", "private answer", "secret-client-project"]) {
    assert.ok(!text.includes(secret), `"${secret}" must not be in the snapshot`);
  }
});

test("the hub rebuilds an upload from known fields and drops everything else", () => {
  const snapshot = buildSnapshot(brain(["Embedding"]), undefined, T0) as unknown as Record<string, unknown>;
  (snapshot.nodes as Record<string, unknown>[])[0].notes = ["smuggled"];
  snapshot.reviews = [{ answer: "smuggled" }];
  const checked = sanitize(snapshot);
  assert.ok(checked.ok);
  assert.ok(!JSON.stringify(checked.ok && checked.state).includes("smuggled"));
  assert.equal(sanitize({ nodes: [] }).ok, false);
  assert.equal(sanitize({ domains: [], nodes: [], edges: [] }).ok, false, "an empty brain is refused");
});

test("publishing lists the brain; the name belongs to whoever holds the key", () => {
  const hub = hubStore();
  const first = publish(hub, { name: "Mina", tagline: "learning RAG", snapshot: buildSnapshot(brain(["Embedding"]), undefined, T0) }, T0);
  assert.ok(first.ok && first.created && first.key.length > 20);
  if (!first.ok) return;
  assert.deepEqual(listBrains(hub).map((entry) => [entry.id, entry.name, entry.learned]), [["mina", "Mina", 1]]);

  const stranger = publish(hub, { name: "mina", snapshot: buildSnapshot(brain(["Token"]), undefined, T0) }, T0);
  assert.ok(!stranger.ok && stranger.status === 403, "someone else cannot take the name");
  const wrongKey = publish(hub, { name: "Mina", key: "not-the-key", snapshot: buildSnapshot(brain(["Token"]), undefined, T0) }, T0);
  assert.ok(!wrongKey.ok && wrongKey.status === 403);

  const update = publish(hub, { name: "Mina", key: first.key, snapshot: buildSnapshot(brain(["Embedding", "Vector search"]), undefined, T0) }, T0);
  assert.ok(update.ok && !update.created);
  assert.equal(listBrains(hub).length, 1);
  assert.equal(readBrain(hub, "mina")!.state.nodes.length, 2, "the snapshot was replaced");

  assert.equal(unpublish(hub, "mina", "not-the-key").ok, false);
  assert.equal(unpublish(hub, "mina", first.key).ok, true);
  assert.equal(listBrains(hub).length, 0);
  assert.equal(Number(hub.query("MATCH (n) WHERE n:Brain OR n:Member OR n:SharedConcept RETURN count(n) AS n").rows[0].n), 0, "nothing of it is left");
});

test("the hub graph answers across brains: who knows this, what came next, what two people share", () => {
  const hub = hubStore();
  publish(hub, { name: "Ada", snapshot: buildSnapshot(brain(["Embedding", "Vector search", "RAG"]), undefined, T0) }, T0);
  publish(hub, { name: "Ben", snapshot: buildSnapshot(brain(["Embedding", "Vector search"], ["Reranking"]), undefined, T0) }, T0);
  publish(hub, { name: "Cy", snapshot: buildSnapshot(brain(["Token"]), undefined, T0) }, T0);

  assert.equal(Number(hub.query("MATCH (c:SharedConcept {key: 'embedding'}) RETURN count(c) AS n").rows[0].n), 1, "one node per concept across brains");

  const found = whoKnows(hub, "vector search").concepts.find((concept) => concept.name === "Vector search");
  assert.ok(found);
  assert.deepEqual(found!.brains.map((b) => b.name).sort(), ["Ada", "Ben"]);
  assert.deepEqual(found!.leadsTo.map((next) => next.name).sort(), ["RAG", "Reranking"], "what people who know it went on to");
  assert.equal(whoKnows(hub, "kubernetes").concepts.length, 0);

  const both = compare(hub, "ada", "ben")!;
  assert.deepEqual(both.shared, ["Embedding", "Vector search"]);
  assert.deepEqual(both.onlyA, ["RAG"]);
  assert.deepEqual(both.onlyB, ["Reranking"]);
  assert.equal(compare(hub, "ada", "nobody"), null);
});

test("over HTTP: publish from a brain, read it back, update it, remove it", async () => {
  const hubConn = hubStore();
  const hub = await startHub(hubConn, { port: 0 });
  process.env.ENGRAM_HUB_URL = `http://127.0.0.1:${hub.port}`;
  try {
    const mine = brain(["Embedding", "Vector search"], ["RAG"]);

    const unnamed = await publishBrain(mine, ":memory:", {}, T0);
    assert.ok(!unnamed.ok && /pass name/.test(unnamed.error), "the first publish needs a name");

    const published = await publishBrain(mine, ":memory:", { name: "Test Learner", tagline: "trying the hub" }, T0);
    assert.ok(published.ok, published.ok ? "" : published.error);
    if (!published.ok) return;
    assert.equal(published.url, `http://127.0.0.1:${hub.port}/hub/test-learner`);
    assert.deepEqual(published.shared, { domains: ["AI"], concepts: 3, learned: 2, connections: 1 });
    assert.equal(readReceipt(":memory:")?.id, "test-learner");

    const list = (await (await fetch(`${process.env.ENGRAM_HUB_URL}/api/hub/brains`)).json()) as { id: string }[];
    assert.deepEqual(list.map((entry) => entry.id), ["test-learner"]);
    const snapshot = (await (await fetch(`${process.env.ENGRAM_HUB_URL}/api/hub/brains/test-learner`)).json()) as { nodes: unknown[] };
    assert.equal(snapshot.nodes.length, 3);
    const search = (await (await fetch(`${process.env.ENGRAM_HUB_URL}/api/hub/search?q=embedding`)).json()) as { concepts: { brains: unknown[] }[] };
    assert.equal(search.concepts[0].brains.length, 1);

    const again = await publishBrain(mine, ":memory:", {}, T0);
    assert.ok(again.ok && again.updated, "a second publish reuses the name and the key");
    const renamed = await publishBrain(mine, ":memory:", { name: "Someone Else" }, T0);
    assert.equal(renamed.ok, false, "a shared brain keeps its name");

    const forged = await fetch(`${process.env.ENGRAM_HUB_URL}/api/hub/brains/test-learner`, { method: "DELETE", headers: { "x-engram-key": "guess" } });
    assert.equal(forged.status, 403);
    const tooBig = await fetch(`${process.env.ENGRAM_HUB_URL}/api/hub/brains`, { method: "POST", body: "not json" });
    assert.equal(tooBig.status, 400);

    const removed = await unpublishBrain(":memory:");
    assert.ok(removed.ok);
    assert.equal(readReceipt(":memory:"), null);
    assert.equal(listBrains(hubConn).length, 0);
    assert.equal((await unpublishBrain(":memory:")).ok, false, "nothing left to remove");
  } finally {
    await hub.close();
    delete process.env.ENGRAM_HUB_URL;
  }
});

test("publishing without a hub running explains what to do", async () => {
  process.env.ENGRAM_HUB_URL = "http://127.0.0.1:9";
  try {
    const result = await publishBrain(brain(["Embedding"]), ":memory:", { name: "Nobody" }, T0);
    assert.ok(!result.ok && /npm run hub/.test(result.error));
  } finally {
    delete process.env.ENGRAM_HUB_URL;
  }
});

test("a new hub starts with the sample brains, marked as samples", () => {
  const hub = hubStore();
  const loaded = seedSamples(hub);
  assert.ok(loaded >= 5, `loaded ${loaded} samples`);
  assert.ok(listBrains(hub).every((entry) => entry.sample));
  assert.equal(seedSamples(hub), 0, "a hub that has brains is left alone");
  assert.ok(whoKnows(hub, "transaction").concepts.some((concept) => concept.brains.length >= 2), "samples share concepts across brains");
});

test("on a public host: health check, per-visitor limits behind a proxy, operator removal", async () => {
  const hubConn = hubStore();
  const adminKey = "operator-key-0123456789";
  const hub = await startHub(hubConn, { port: 0, trustProxy: true, adminKey, publicUrl: "https://hub.example.test" });
  const base = `http://127.0.0.1:${hub.port}`;
  const snapshot = buildSnapshot(brain(["Embedding"]), undefined, T0);
  const post = (name: string, visitor: string) =>
    fetch(`${base}/api/hub/brains`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `${visitor}, 10.0.0.1` },
      body: JSON.stringify({ name, snapshot }),
    });
  try {
    const health = await fetch(`${base}/healthz`);
    assert.equal(health.status, 200);
    assert.equal(((await health.json()) as { ok: boolean }).ok, true);

    const first = (await (await post("Spammer 0", "203.0.113.7")).json()) as { url: string };
    assert.equal(first.url, "https://hub.example.test/hub/spammer-0", "links use the public address");
    let refused = 0;
    for (let i = 1; i < 16; i++) if ((await post(`Spammer ${i}`, "203.0.113.7")).status === 429) refused++;
    assert.ok(refused >= 3, "one visitor is slowed down");
    assert.equal((await post("Someone Else", "198.51.100.9")).status, 201, "another visitor is not");

    const noKey = await fetch(`${base}/api/hub/brains/someone-else`, { method: "DELETE", headers: { "x-forwarded-for": "192.0.2.1" } });
    assert.equal(noKey.status, 403);
    const wrongAdmin = await fetch(`${base}/api/hub/brains/someone-else`, { method: "DELETE", headers: { "x-engram-admin": "operator-key-000000000x", "x-forwarded-for": "192.0.2.2" } });
    assert.equal(wrongAdmin.status, 403);
    const operator = await fetch(`${base}/api/hub/brains/someone-else`, { method: "DELETE", headers: { "x-engram-admin": adminKey, "x-forwarded-for": "192.0.2.3" } });
    assert.equal(operator.status, 200, "the operator can remove a brain without its key");
    assert.ok(!listBrains(hubConn).some((entry) => entry.id === "someone-else"));
  } finally {
    await hub.close();
  }
});
