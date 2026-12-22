# krillswitch

OpenClaw's self-hosted feature flag service runs on a Cloudflare Worker with
D1 storage. Use the TypeScript evaluator for local decisions or the React SDK
to fetch flags and hydrate server-rendered pages.

[Documentation](https://krillswitch.com)

## Local development

Use Node.js 22.22.0 or newer and the pnpm version pinned in `package.json`.
Local development runs without a Cloudflare account.

```sh
corepack pnpm install
pnpm dev
```

`pnpm dev` builds the dashboard, copies the local development settings
from the example on first run, applies D1 migrations and seeds four flags in
the `clawhub` project.
Open http://localhost:8799 and sign in as an admin, editor, viewer or user
without a role grant.

Evaluate the development environment with the seeded public key.

```sh
curl -s -X POST http://localhost:8799/v1/eval \
  -H 'Authorization: Bearer ks_clawhub_development_local' \
  -H 'Content-Type: application/json' \
  -d '{"context":{"key":"some-user"}}'
```

The response includes the following flag.

```json
{"flags":{"souls":{"value":true,"variationId":"var_souls_on","reason":{"kind":"default"}}}}
```

To try a change, toggle `souls` in the development environment and repeat the request.

## SDK installation

```sh
npm install @openclaw/krillswitch-core
npm install @openclaw/krillswitch-react
```

Both packages publish in lockstep. Use the core package for framework-neutral
evaluation and shared contracts, or the React package for typed hooks, SSR, and
hydration support.

## Workspace

- `apps/api` — the Worker: `POST /v1/eval`, session-guarded `/admin/*` API,
  Better Auth under `/api/auth/*`, D1 schema, seed fixture.
- `apps/admin` — the admin dashboard SPA (React + Vite), served from Worker
  assets.
- `packages/core` — `@openclaw/krillswitch-core`: flag/context types and the
  pure `evaluateFlag` function (no I/O).
- `packages/react` — typed React provider and hooks with local defaults,
  scoped persistence, ETags, and background refresh.
- `packages/cli` — flag management CLI with JSON output for scripts.
- `docs` — Markdown source for the GitHub Pages documentation site.

## Benchmarks

```sh
pnpm bench  # run against pnpm dev on http://localhost:8799
TARGET_URL=https://… TARGET_LABEL=workers-dev pnpm bench
```

Four scenarios run against `POST /v1/eval` and a dated JSON report lands in
`bench/results/` (UTC date + target label):

- **sustained** — autocannon load (default 25 connections, 15s) for
  round-trip p50/p95/p99, RPS, and error count. Exits nonzero above a 1%
  error rate so it can gate CI.
- **server-timing split** — a sampler alongside the load records each
  response's `Server-Timing` (cache hit/miss, eval/config/total processing).
  Workers isolate timers only advance on I/O, so 0ms hit-path processing
  means evaluation did no I/O.
- **cold path** — requests spaced 1.2 seconds apart exercise D1 after the configuration cache expires.
- **miss cadence** — 10s of unloaded sampling; misses ≈ elapsed seconds
  proves at most one D1 read per second per environment.

The sustained p95 uses the nearest rank of completed responses in whole milliseconds. It is `null` when no responses complete.

Tool version is pinned (`autocannon` in root devDependencies) so results
stay comparable. Keep load modest against deployed targets.

## Commands

```sh
pnpm test       # script, benchmark, dashboard, SDK, CLI and Worker tests
pnpm typecheck  # tsc across workspaces (generates worker types first)
pnpm lint       # biome check
pnpm lint:fix   # biome check --write
pnpm docs:build # render and validate the documentation site
pnpm verify:sdk-packages # pack and load the publishable SDK artifacts
```

## Releases

Krillswitch application releases use `vX.Y.Z` tags, with the application
version declared in the root `package.json`. The core and React SDKs use
lockstep `sdk-vX.Y.Z` tags and publish through npm trusted publishing. Their
`prepack` scripts compile ESM and TypeScript declarations;
`pnpm verify:sdk-packages` checks the exact tarballs before publication.
See [SDK release notes](SDK_CHANGELOG.md) for published versions.

## Security

Report vulnerabilities through [GitHub private vulnerability reporting](https://github.com/openclaw/krillswitch/security/advisories/new), not public issues.

## License

MIT © OpenClaw Foundation. See [LICENSE](LICENSE).
