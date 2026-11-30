# Deploying the hub on Render

The hub is the shared space where people publish their brains (`src/hub/`). It is one Node
process with its own Relate store. Your own brain never lives there: it stays on your machine,
and only the snapshot you publish is uploaded.

This guide deploys the hub with the Blueprint in [`render.yaml`](../render.yaml).

## What it costs

The hub writes its graph to a Relate file, so it needs a persistent disk. Checked against
Render's documentation on 2026-11-30:

| Item | Price |
|---|---|
| Web service, smallest paid instance (0.5 CPU, 512 MB) | $7 a month |
| Persistent disk, 1 GB | $0.25 a month |

A free web service cannot have a disk: its files are lost on every restart, and it sleeps after
15 minutes without traffic. Do not run the hub on one unless losing every published brain on
each restart is acceptable.

## Before you deploy

1. **CI is green on `main`.** The `hub` job in `.github/workflows/ci.yml` starts the hub on Linux
   with the same install command, start command and settings as the Blueprint, and calls its
   health check. The Blueprint deploys only after checks pass (`autoDeployTrigger: checksPass`).
2. **You accept that publishing is open.** Anyone who can reach the hub can publish a brain under
   a free name. There is no sign-in yet. What exists: a 2 MB upload limit, a limit of 1,500
   concepts, 12 writes a minute per visitor, and an operator key to remove a brain (below).

## Deploy

1. In the Render dashboard choose **New > Blueprint** and pick this repository.
2. Render reads `render.yaml` and shows one web service, `engram-hub`, with a 1 GB disk.
   Confirm the plan and the region (`singapore` in the file; change it if you are elsewhere).
3. Apply. The first build runs `npm ci --include=dev`, which also builds the web view.
4. When the service is live, open `https://<your-service>.onrender.com/hub`. A new hub shows nine
   sample brains, each marked `sample`.

Settings the Blueprint makes, and why:

| Variable | Value | Why |
|---|---|---|
| `ENGRAM_HUB_HOST` | `0.0.0.0` | The hub listens on loopback by default so a laptop does not expose it |
| `ENGRAM_HUB_DB` | `/var/data/hub.rl` | The Relate store, on the persistent disk |
| `ENGRAM_HUB_TRUST_PROXY` | `1` | Rate limits count the visitor from `X-Forwarded-For`, not Render's proxy |
| `ENGRAM_HUB_ADMIN_KEY` | generated | The operator key; read it in the dashboard under Environment |
| `NODE_VERSION` | `24.22.1` | Pins the runtime |

Render also sets `PORT` and `RENDER_EXTERNAL_URL`; the hub reads both. Set
`ENGRAM_HUB_PUBLIC_URL` only if you put the hub behind your own domain.
`ENGRAM_HUB_SAMPLES=0` starts an empty hub without the sample brains.

## Point Engram at the hub

On each machine that should publish there, add the hub's address to the `env` of the `engram`
server in `.mcp.json`, then restart the agent:

```json
"env": {
  "ENGRAM_DB": "data/my-brain.local.rl",
  "ENGRAM_HUB_URL": "https://<your-service>.onrender.com"
}
```

Then ask the agent to share your brain. It calls `publish_brain` and returns the link. The key
that proves the brain is yours is saved next to your brain file (`<brain>.hub.json`); keep it,
because replacing or removing the shared brain needs it.

## Operating it

- **Remove a brain as the operator** (abuse, or a request from someone who lost their key):

  ```bash
  curl -X DELETE "https://<your-service>.onrender.com/api/hub/brains/<id>" -H "x-engram-admin: <ENGRAM_HUB_ADMIN_KEY>"
  ```

- **Health**: `GET /healthz` returns `{ "ok": true, "brains": n, "sharedConcepts": n }`.
- **Deploys restart the hub.** A service with a disk stops the old instance before starting the
  new one, so the hub is unreachable for a short time on each deploy.
- **Backups**: the whole hub is the one file at `/var/data/hub.rl`. See Render's disk
  documentation for snapshots and how to restore one.
- **One instance only.** Relate allows one writer per store, and Render does not scale a service
  that has a disk.

## Not verified yet

- This Blueprint has not been applied to a real Render account. The plan id (`0.5c-512mb`) and
  the field names come from Render's Blueprint reference; if the dashboard rejects one, pick the
  smallest paid instance there.
- Whether Render's proxy sets `X-Forwarded-For` the way the rate limit expects. If it does not,
  the limit counts all visitors together, which is stricter, not looser.
