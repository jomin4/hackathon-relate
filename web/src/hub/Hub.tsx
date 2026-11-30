import { OrbitControls, Stars } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useMemo, useRef, useState } from "react";
import { Brain } from "../Brain";
import { GalleryBrains, Sky } from "./GalleryScene";
import { type HubEntry, follow, useHubBrain, useHubBrains, useHubIndex, useHubSearch } from "./hubData";

const NO_FOCUS = { concept: null, area: null };

function Domains({ entry }: { entry: HubEntry }) {
  return (
    <ul className="fields">
      {entry.domains.map((region) => (
        <li key={region.name} title={`${region.name}: ${region.learned} of ${region.concepts} learned`}>
          <i style={{ background: region.color }} />
          <em>{region.name}</em>
          <span className="bar">
            <b style={{ width: `${(region.learned / Math.max(1, region.concepts)) * 100}%`, background: region.color }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The shared space: every published brain as a cell of a grid, floating in space. */
export function HubGallery() {
  const { data: entries, live, error } = useHubIndex();
  const brains = useHubBrains(entries);
  const [query, setQuery] = useState("");
  const search = useHubSearch(live ? query : "");

  // With a search, only the brains that know a matching concept stay, best recall first.
  const matches = useMemo(() => {
    if (!search) return null;
    const best = new Map<string, { concept: string; recall: number; state: string }>();
    for (const concept of search.concepts) {
      for (const brain of concept.brains) {
        if (!best.has(brain.id) || best.get(brain.id)!.recall < brain.recall) best.set(brain.id, { concept: concept.name, recall: brain.recall, state: brain.state });
      }
    }
    return best;
  }, [search]);
  const shown = useMemo(() => {
    if (!entries) return null;
    if (!matches) return entries;
    return entries.filter((entry) => matches.has(entry.id)).sort((a, b) => matches.get(b.id)!.recall - matches.get(a.id)!.recall);
  }, [entries, matches]);
  const shownIds = (shown ?? []).map((entry) => entry.id).join(",");
  const stages = useRef(new Map<string, HTMLElement>());
  const hovered = useRef<string | null>(null);

  return (
    <div className="space">
      <Canvas
        orthographic
        camera={{ zoom: 1, position: [0, 0, 1000], near: 1, far: 4000 }}
        gl={{ antialias: true }}
        style={{ position: "fixed", inset: 0, pointerEvents: "none" }}
      >
        <Sky />
        <Suspense fallback={null}>
          <GalleryBrains brains={brains} stages={stages} hovered={hovered} shown={shownIds} />
        </Suspense>
      </Canvas>

      <div className="space-page">
        <header className="space-head">
          <a href="/" onClick={follow}>
            ← My brain
          </a>
          <h1>Shared brains</h1>
          <p>
            Brains their owners chose to share. Each one is a Relate graph of what a person has learned: brighter means
            better remembered, a white line is a fused connection.
          </p>
          {live ? (
            <>
              <input
                className="ask"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Who knows…? Type a concept, e.g. RAG or Transaction"
                aria-label="Find the brains that know a concept"
              />
              {search && (
                <p className="note">
                  {search.concepts.length === 0
                    ? "Nobody here has shared that yet."
                    : search.concepts
                        .slice(0, 3)
                        .map(
                          (concept) =>
                            `${concept.name}: ${concept.brains.length} ${concept.brains.length === 1 ? "brain" : "brains"}` +
                            (concept.leadsTo.length ? `, who went on to ${concept.leadsTo.slice(0, 3).map((next) => next.name).join(", ")}` : ""),
                        )
                        .join(" · ")}
                </p>
              )}
              {entries?.some((entry) => entry.sample) && <p className="note">Brains marked sample were made by simulated learners.</p>}
            </>
          ) : (
            entries && <p className="note">No hub is running: these are sample brains made by simulated learners. Start one with npm run hub.</p>
          )}
          {error && <p className="note">Could not load the shared brains ({error}).</p>}
        </header>

        <main className="grid">
          {shown?.map((entry) => (
            <a
              key={entry.id}
              className="card"
              href={`/hub/${entry.id}`}
              onClick={follow}
              onPointerEnter={() => (hovered.current = entry.id)}
              onPointerLeave={() => hovered.current === entry.id && (hovered.current = null)}
            >
              <div
                className="stage"
                ref={(element) => {
                  if (element) stages.current.set(entry.id, element);
                  else stages.current.delete(entry.id);
                }}
              />
              <div className="meta">
                <strong>
                  {entry.name}
                  {entry.sample && <i className="tag">sample</i>}
                </strong>
                <span>{entry.tagline}</span>
                {matches?.has(entry.id) && (
                  <span className="hit">
                    {matches.get(entry.id)!.concept} · {matches.get(entry.id)!.state === "exposed" ? "met, not recalled yet" : `recall ${Math.round(matches.get(entry.id)!.recall * 100)}%`}
                  </span>
                )}
                <Domains entry={entry} />
                <small>
                  {entry.learned} learned · {entry.fused} fused · recall {Math.round(entry.recall * 100)}%
                </small>
              </div>
            </a>
          ))}
        </main>
      </div>
    </div>
  );
}

/** One shared brain, opened: the same 3D space as your own brain, read-only. */
export function HubBrainPage({ id }: { id: string }) {
  const { data: entries } = useHubIndex();
  const { data: state, error } = useHubBrain(id);
  const entry = entries?.find((item) => item.id === id);

  return (
    <>
      <Canvas camera={{ position: [-2.2, 0.7, -2.0], fov: 42 }} gl={{ antialias: true }}>
        <color attach="background" args={["#03040a"]} />
        <Stars radius={60} depth={40} count={2500} factor={3} saturation={0.4} fade speed={0.4} />
        <Suspense fallback={null}>
          <Brain state={state} focus={NO_FOCUS} />
        </Suspense>
        <OrbitControls makeDefault enablePan={false} minDistance={1.2} maxDistance={6} autoRotate autoRotateSpeed={0.5} />
      </Canvas>

      <aside className="hud">
        <p>
          <a href="/hub" onClick={follow}>
            ← All shared brains
          </a>
        </p>
        <h1>{entry?.name ?? id}</h1>
        {entry && <p>{entry.tagline}</p>}
        {error && <p>This brain could not be loaded ({error}).</p>}
        {entry && (
          <>
            <p>
              {entry.learned} of {entry.concepts} concepts learned · {entry.connections} connections · {entry.fused} fused
            </p>
            <ul>
              {entry.domains.map((region) => (
                <li key={region.name}>
                  <i style={{ background: region.color }} />
                  {region.name}{" "}
                  <small>
                    {region.learned} of {region.concepts}
                  </small>
                </li>
              ))}
            </ul>
            <p className="key">
              Shared {new Date(entry.publishedAt).toLocaleDateString()}. A snapshot: it does not change.
              {entry.sample && " Sample data from a simulated learner."}
            </p>
          </>
        )}
        <p className="key">Brightness is the chance of recall. A white line is a fused connection. Point at a concept to read it.</p>
      </aside>
    </>
  );
}
