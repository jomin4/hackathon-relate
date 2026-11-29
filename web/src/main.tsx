import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { HubBrainPage, HubGallery } from "./hub/Hub";
import { usePath } from "./hub/hubData";

/**
 * /            your own brain, live from the Engram server
 * /hub         the shared space: a grid of published brains
 * /hub/<id>    one shared brain
 */
function Screen() {
  const path = usePath();
  const shared = /^\/hub\/([^/]+)\/?$/.exec(path);
  if (shared) return <HubBrainPage key={shared[1]} id={decodeURIComponent(shared[1])} />;
  if (/^\/hub\/?$/.test(path)) return <HubGallery />;
  return <App />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Screen />
  </StrictMode>,
);
