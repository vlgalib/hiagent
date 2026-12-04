# HiAgent Architecture

**HiAgent** is financial infrastructure for autonomous agents: discovery via ENSv2, payment verification on Hedera Testnet, multi-unit ledger accounting, deterministic policy governance, and verifiable `JobReceipt` evidence.

## System Topology

```mermaid
flowchart LR
    UI["SvelteKit 5 + @hiai-gg/hiai-ui"] -->|REST + SSE Last-Event-ID| API["Bun + Elysia API & Worker"]
    API --> PG[("PostgreSQL 16 (Drizzle ORM)")]
    API --> HED["Hedera Adapter (Mirror Node + HCS + @hashgraph/sdk)"]
    API --> ENS["ENSv2 Adapter (Sepolia via viem)"]
    API --> GOV["Deterministic Policy Engine"]
    API --> DATA["Data & Research Pipeline (DeFiLlama + LLM)"]
```

## Core Financial & Security Invariants
1. **Integer Base Units**: All amounts (`tinybars`, `wei`) are stored as integers and serialized as strings in JSON APIs.
2. **No Cross-Asset Mixing**: HBAR, ETH, and off-chain costs are tracked in native units and never summed without an explicit quote and timestamp.
3. **Single-Use Payment Binding**: `ledger_entries` enforces uniqueness on `(network, tx_id)`. Duplicate submissions return `409 Conflict`.
4. **Deterministic Policy Gate**: Models propose; the deterministic Policy Engine checks `role`, `targetAllowlist`, `maxPerJobLimit`, `quoteFreshnessSec <= 60`, and `reserveFloor` before execution.
5. **Read-Only Guest + Operator Mode**: Public visitors browse verified runs in read-only mode; mutating endpoints require `X-Operator-Token`.
