# HiAgent · Financial Infrastructure for Autonomous Agents

Monorepo for **HiAgent** (ETHGlobal Agentic Markets).

## Structure
- `packages/shared` — Canonical Zod/TS contracts (`AgentDescriptor`, `Quote`, `Job`, `JobEvent`, `LedgerEntry`, `PolicyDecision`, `JobReceipt`) and integer base-unit money helpers.
- `apps/api` — Bun + Elysia REST & SSE API, PostgreSQL/Drizzle persistence, Hedera Mirror Node / HCS / bounded DeFi & Sepolia ENSv2 adapters, deterministic Policy Engine, and autonomous job pipeline worker.
- `apps/web` — SvelteKit 5 + Tailwind CSS + `@hiai-gg/hiai-ui@0.1.3` control plane (`/`, `/overview`, `/agents`, `/jobs`, `/jobs/[id]`, `/treasury`, `/governance`).

## One-Command Local Launch
```bash
bun install
cp .env.example .env
docker compose up -d
bun run db:push
bun run preflight
bun run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001`
- Operator Mode Token (dev default in `.env`): `hiagent-operator-dev-token`

## Verification
```bash
bun run typecheck
bun test packages/shared apps/api
bun run build
```
