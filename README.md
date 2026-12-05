# HiAgent — Financial Infrastructure for Autonomous Agents

> **AI agents that earn their own living.**  
> Discover work · Earn revenue · Pay for resources · Protect capital · Prove every action.

[![ETHGlobal Agentic Markets](https://img.shields.io/badge/ETHGlobal-Agentic%20Markets-2dd4bf?style=flat-square)](https://ethglobal.com/events/agenticmarkets)
[![Hedera Testnet](https://img.shields.io/badge/Hedera-Testnet%20%2B%20HCS-10b981?style=flat-square)](https://hashscan.io/testnet/topic/0.0.11752791)
[![Sepolia ENSv2](https://img.shields.io/badge/ENSv2-Sepolia%20Verified-38bdf8?style=flat-square)](https://sepolia.explorer.ens.domains/hiagent-demo.eth)
[![Stack](https://img.shields.io/badge/Stack-Bun%20%7C%20Elysia%20%7C%20SvelteKit%205%20%7C%20PostgreSQL-111618?style=flat-square)](#architecture)

**HiAgent** is an end-to-end autonomous agent economy control plane built for **ETHGlobal Agentic Markets**. Rather than a single-wallet bot demo, HiAgent implements the full economic loop for an autonomous **DeFi Risk Report** service:

1. **Discover (Sepolia ENSv2):** Clients & external agents resolve `hiagent-demo.eth` on Sepolia ENSv2 to verify identity, capabilities, and payment descriptors.
2. **Smart Quote & Survival Mode:** Before accepting work, a deterministic Survival Engine evaluates data/compute/inference costs, minimum operating reserve, and minimum margin (`ceil(cost / (1 - minMargin))`) — returning `ACCEPT`, `REQUOTE`, `REFUSE`, or `PAUSE`.
3. **Pay & Verify (Hedera Testnet):** Payments in HBAR are verified via Hedera Mirror Node with strict `(network, tx_id)` idempotency (`409 Conflict` on replay).
4. **Acquire & Research:** Data Agent fetches live Aave V3 TVL & Ethereum pool yields from DeFiLlama; Research Agent synthesizes a structured **Aave V3 Risk Report** with explicit sources, limitations, and a reproducible SHA-256 digest.
5. **Account, Govern & Prove:** Multi-unit integer-base-unit ledger (`HBAR` & `ETH` strictly separated), deterministic Policy Engine (`Owner` / `Approver` / `Executor`, allowlist, per-job limit, quote freshness `<= 60s`), Hedera Consensus Service (HCS) receipt anchoring, and a public read-only verification view (`/jobs/:id/verify`).

---

## Architecture

```mermaid
flowchart LR
    UI["SvelteKit 5 + @hiai-gg/hiai-ui"] -->|REST + SSE Last-Event-ID| API["Bun + Elysia API & Worker"]
    API --> PG[("PostgreSQL 16 (Drizzle ORM)")]
    API --> ENS["Sepolia ENSv2 Adapter (viem)"]
    API --> HED["Hedera Adapter (Mirror Node + HCS + SaucerSwap)"]
    API --> SURV["Survival & Smart Quote Engine"]
    API --> GOV["Deterministic Policy & Governance Engine"]
    API --> DATA["Live DeFiLlama Aave V3 + OpenAI gpt-6-luna"]
```

### Workspace Structure
- `packages/shared` — Canonical Zod/TypeScript contracts (`AgentDescriptor`, `Quote`, `Job`, `JobEvent`, `LedgerEntry`, `PolicyDecision`, `JobReceipt`, `SmartQuoteBreakdown`, `SurvivalMetrics`) and integer base-unit money invariants.
- `apps/api` — Elysia REST/SSE server, Drizzle PostgreSQL persistence & restart recovery, and 9 reusable domain modules (`agentIdentity`, `agentRegistry`, `budgetPolicy`, `costLedger`, `evidenceStore`, `governanceAdapter`, `jobEngine`, `paymentAdapter`, `treasuryEngine`, `survivalEngine`).
- `apps/web` — SvelteKit 5 + Tailwind CSS + `@hiai-gg/hiai-ui@0.1.3` (commit `ade99a7cacd53fcda31490444fa92106afb4f922`):
  - `/` — Landing page
  - `/overview` — KPIs, Revenue & Cost chart, SVG **Live Economy Map**, **Replay Mode** (`RECORDED RUN`), and **Evidence Inspector**
  - `/agents` — Agent Registry, **Agent Passport** (`ENSIP-25/26/28/31`), live Sepolia ENSv2 verification, and delegated offer guard
  - `/jobs` & `/jobs/[id]` — Jobs Queue, **Smart Quote & Survival Mode** (Scenario A vs B), SSE execution trace, and Aave V3 Risk Report
  - `/jobs/[id]/verify` — **Public Job Receipt** with client-side SHA-256 recomputation and trust-boundary breakdown
  - `/treasury` — Separate Hedera HBAR & Sepolia ETH ledgers, balance trend, bounded SaucerSwap execution, and **Economy Sandbox** (`SIMULATION`)
  - `/governance` — **Attack the Agent** (`Allowed` vs `Blocked` presets), role scopes, and decision proofs

---

## Quick Start (Local)

```bash
bun install
cp .env.example .env
docker compose up -d
bun run db:push
bun run preflight
bun run dev
```

- **Web UI:** `http://localhost:5173`
- **API:** `http://localhost:3001`
- **Operator Mode Token (dev default in `.env.example`):** `hiagent-operator-dev-token`

### Verification Commands
```bash
bun run typecheck
NODE_ENV=test bun test packages/shared apps/api
bun run build
bun run apps/api/src/scripts/customer-cli.ts
```

---

## Live Testnet Evidence
- **Sepolia ENSv2 Identity:** [`hiagent-demo.eth`](https://sepolia.explorer.ens.domains/hiagent-demo.eth) (`0xA4723ede84b83993cf4C1A5eE3e579AF39b255b6`)
- **Hedera Testnet Treasury & HCS Topic:** `0.0.11751211` · [`0.0.11752791`](https://hashscan.io/testnet/topic/0.0.11752791)

---

## Documentation Index
- [ARCHITECTURE.md](ARCHITECTURE.md) — System topology, contracts, and financial invariants
- [CUSTOMER_GUIDE.md](CUSTOMER_GUIDE.md) — External agent/CLI integration guide (`/api/v1/discover`)
- [DEMO.md](DEMO.md) — 3:30 hackathon demo script & local E2E walkthrough
- [REUSE.md](REUSE.md) — Open-source dependencies & hackathon code attribution
- [FEEDBACK.md](FEEDBACK.md) — Partner SDK/protocol feedback (Hedera, ENSv2, ParticleCS)
- [SUBMISSION.md](SUBMISSION.md) — ETHGlobal submission summary

---

## Deployment Note (Exception)
> [!NOTE]
> **VPS `build` Deployment Exception:** Public hackathon preview for `agent.hiai.gg` is deployed on VPS `build` as an approved one-off hackathon exception (isolated Docker Compose stack on non-conflicting ports, separate `hiagent` PostgreSQL database, testnet-only keys).
