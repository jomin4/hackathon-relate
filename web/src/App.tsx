import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { Brain } from "./Brain";
import { REGIONS, readFocus, useBrainState } from "./brainData";
import { follow } from "./hub/hubData";

const focus = readFocus();

// In brain.glb, +Y is up and -Z is the front. The camera starts at the left front.
export function App() {
  const { state, error } = useBrainState();
  const learned = state?.nodes.filter((node) => node.stability !== null).length ?? 0;
  const connections = state?.edges.filter((edge) => edge.kind === "ASSOCIATED") ?? [];
  const focusNode = focus.concept ? state?.nodes.find((node) => node.id === focus.concept) : undefined;
  const focused = focusNode?.name ?? (focus.region && REGIONS[focus.region] ? focus.region : undefined);

  return (
    <>
      <Canvas camera={{ position: [-2.2, 0.7, -2.0], fov: 42 }} gl={{ antialias: true }}>
        <color attach="background" args={["#05060b"]} />
        <Suspense fallback={null}>
          <Brain state={state} focus={focus} />
        </Suspense>
        <OrbitControls makeDefault enablePan={false} minDistance={1.2} maxDistance={6} autoRotate={!focused} autoRotateSpeed={0.5} />
      </Canvas>

      <aside className="hud">
        <h1>Engram</h1>
        {state ? (
          <p>
            {learned} of {state.nodes.length} concepts learned · {connections.length} connections ·{" "}
            {connections.filter((edge) => edge.fused).length} fused
          </p>
        ) : (
          <p>{error ? "Waiting for the Engram server. Run: npm run view" : "Loading…"}</p>
        )}
        <ul>
          {Object.entries(REGIONS).map(([name, region]) => (
            <li key={name}>
              <i style={{ background: region.color }} />
              {name} <small>{region.lobe} lobe</small>
            </li>
          ))}
        </ul>
        {focused && (
          <p className="key">
            Showing <strong>{focused}</strong>
            {focusNode && (
              <>
                {" "}
                · {focusNode.state}
                {focusNode.stability !== null && ` · recall ${Math.round(focusNode.retrievability * 100)}%`}
                <br />
                {focusNode.summary}
              </>
            )}
            <br />
            <a href="/">Show the whole brain</a>
          </p>
        )}
        <p className="key">
          <a href="/hub" onClick={follow}>
            Shared brains →
          </a>
        </p>
        <p className="key">Brightness is the chance of recall now. A white line is a fused connection.</p>
      </aside>
    </>
  );
}
