import { OrbitControls, Stars } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useRef } from "react";
import { Brain } from "../Brain";
import { REGIONS } from "../brainData";
import { GalleryBrains, Sky } from "./GalleryScene";
import { type HubEntry, follow, useHubBrain, useHubBrains, useHubIndex } from "./hubData";

const NO_FOCUS = { concept: null, region: null };

function Regions({ entry }: { entry: HubEntry }) {
  return (
    <ul className="fields">
      {entry.regions.map((region) => (
        <li key={region.name} title={`${region.name}: ${region.learned} of ${region.concepts} learned`}>
          <i style={{ background: REGIONS[region.name]?.color ?? "#7d8bb0" }} />
          <span className="bar">
            <b style={{ width: `${(region.learned / Math.max(1, region.concepts)) * 100}%`, background: REGIONS[region.name]?.color ?? "#7d8bb0" }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The shared space: every published brain as a cell of a grid, floating in space. */
export function HubGallery() {
  const { data: entries, error } = useHubIndex();
  const brains = useHubBrains(entries);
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
          <GalleryBrains brains={brains} stages={stages} hovered={hovered} />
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
          {entries?.some((entry) => entry.sample) && (
            <p className="note">These are sample brains made by simulated learners. Publishing your own arrives with the hub server.</p>
          )}
          {error && <p className="note">Could not load the shared brains ({error}). Run: npm run hub:samples</p>}
        </header>

        <main className="grid">
          {entries?.map((entry) => (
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
                <strong>{entry.name}</strong>
                <span>{entry.tagline}</span>
                <Regions entry={entry} />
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
              {entry.regions.map((region) => (
                <li key={region.name}>
                  <i style={{ background: REGIONS[region.name]?.color ?? "#7d8bb0" }} />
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
