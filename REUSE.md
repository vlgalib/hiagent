# Code Reuse & Attribution Disclosure

## Public Dependencies
- `@hiai-gg/hiai-ui@0.1.3` (public npm package, pinned to commit `ade99a7cacd53fcda31490444fa92106afb4f922`): Used for `PageHeader`, `StatsCard`, `StatusBadge`, `LiveIndicator`, `Sonner`, and `tokens.css`.
- Standard open-source libraries: `svelte`, `@sveltejs/kit`, `elysia`, `drizzle-orm`, `postgres`, `viem`, `@hashgraph/sdk`, `zod`, `lucide-svelte`, `tailwindcss`.

## Newly Built for ETHGlobal Agentic Markets
- `packages/shared` — Domain contracts and integer base-unit money invariants.
- `apps/api` — Elysia REST/SSE API, PostgreSQL/Drizzle persistence & recovery, Hedera Mirror Node/HCS/bounded DeFi adapter, Sepolia ENSv2 adapter, deterministic Policy Engine, and Aave V3 research pipeline.
- `apps/web` — All 6 application routes (`/`, `/overview`, `/agents`, `/jobs`, `/jobs/[id]`, `/treasury`, `/governance`), `EvidenceInspector`, Operator Mode auth, and charts.
