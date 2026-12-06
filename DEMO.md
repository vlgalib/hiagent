# HiAgent Demo & 3-Minute Video Script

## 3-Minute Video Script
- **0:00–0:25 · Goal & ENS Discovery**: Open `/` ("Give agents the means to do business") → click `Explore live demo` → `/agents` showing `research.hiagent.eth`, `data.hiagent.eth`, `treasury.hiagent.eth` and live Sepolia ENS resolution.
- **0:25–1:20 · Quote → Pay → Verify → Report**: Unlock `Operator Mode` → `/jobs` → `New Job` → lock 24.00 HBAR quote → submit Hedera Testnet tx → Mirror Node verification → watch SSE `Live Economy Flow` complete → open `/jobs/[id]` to inspect live Aave V3 TVL/yields, SHA-256 `reportHash`, and `JobReceipt`.
- **1:20–2:10 · Treasury & Bounded Execution**: Open `/treasury` → show separate Hedera Testnet (HBAR) & Sepolia (ETH) reserves, quote freshness (`<= 60s`), `HOLD` vs. bounded DeFi execution with before/after balances and HashScan link.
- **2:10–3:00 · Governance Deny & Evidence Inspector**: Open `/governance` → run Policy Preflight Simulator against unapproved target (`0x9f3d...e7b1`) → show `DENY (Preflight failure: target not in allowlist)` → inspect JSON proof in `Evidence Inspector`.

## Local E2E Rehearsal Commands
```bash
docker compose up -d
bun run db:push
bun run preflight
bun run dev
```
- Web UI: `http://localhost:5173`
- API Health: `http://localhost:3001/health`
- Default Operator Token (`.env.example`): `hiagent-operator-dev-token`

## Verified Live Testnet Evidence
- **Sepolia ENSv2 Identity (`hiagent-demo.eth`):** https://sepolia.explorer.ens.domains/hiagent-demo.eth (`0xA4723ede84b83993cf4C1A5eE3e579AF39b255b6`)
- **Real Hedera Testnet Payment (`HA-1047`, `24.00 HBAR` from `0.0.11753439` → `0.0.11751211`):** https://hashscan.io/testnet/transaction/0.0.11753439%401796513236.491302780
- **Hedera Consensus Service Topic (`0.0.11752791`, `Seq #1–#4`):** https://hashscan.io/testnet/topic/0.0.11752791
