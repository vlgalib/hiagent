# HiAgent — ETHGlobal Agentic Markets Submission

## Tagline
**Financial Infrastructure for Autonomous Agents.** Give agents the means to do business.

## Problem & Solution
Autonomous AI agents lack standardized financial rails to discover counterparties, quote services, verify on-chain payments, account for costs in native units, and enforce deterministic spending policies before moving capital.

**HiAgent** implements a complete, verifiable agentic economy loop:
1. **Discover (ENSv2 on Sepolia)**: Resolve `research.hiagent.eth`, `data.hiagent.eth`, and `treasury.hiagent.eth` for capabilities, service endpoints, and payment descriptors.
2. **Quote → Pay → Verify (Hedera Testnet)**: Lock a fixed HBAR quote, verify native payment via Hedera Mirror Node with `(network, tx_id)` idempotency (`409 Conflict` on replay), and stream progress over SSE (`Last-Event-ID`).
3. **Acquire → Research → Deliver**: Fetch live Aave V3 TVL and Ethereum pool yields from DeFiLlama, generate a SHA-256 hashed **Aave V3 Risk Report** (with optional Gemini synthesis & DocsMint export), and issue a `JobReceipt`.
4. **Treasury & Deterministic Governance**: Separate HBAR and ETH ledgers, deterministic Policy Engine (`Owner` / `Approver` / `Executor`, allowlist, per-job limit, quote freshness `<= 60s`, reserve floor), bounded SaucerSwap Testnet execution, and full **Evidence Inspector** proofs.

## Integrated Technologies
- **Frontend**: SvelteKit 5, Tailwind CSS, `@hiai-gg/hiai-ui@0.1.3` (commit `ade99a7cacd53fcda31490444fa92106afb4f922`)
- **Backend & DB**: Bun, TypeScript, Elysia, PostgreSQL 16, Drizzle ORM
- **Protocols**: Hedera Testnet (`@hashgraph/sdk`, Mirror Node, HCS, SaucerSwap Router `0.0.19264`), ENSv2 on Sepolia (`viem`), DeFiLlama Aave V3 API

## AI Usage & Human Contribution
- **Human Contribution**: Product architecture, financial invariants, UI/UX design mockups (`diz/`), testnet configuration, and acceptance verification.
- **AI Assistance**: Scaffolding monorepo modules, Drizzle schema, Elysia SSE/REST routes, SvelteKit components, and automated tests, verified via `typecheck`, `bun test`, `vite build`, and live server checks.
