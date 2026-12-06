# Partner Feedback — ETHGlobal Agentic Markets

## Hedera (`@hashgraph/sdk`, Mirror Node, HCS, SaucerSwap Testnet)
- **What worked well**: Mirror Node REST API (`/api/v1/transactions/{id}`) is fast and requires zero RPC key setup for payment verification; `@hashgraph/sdk` works cleanly in Bun for `TopicMessageSubmitTransaction` and `ContractExecuteTransaction`.
- **Friction / Suggestion**: Hedera transaction ID formatting (`0.0.x@seconds.nanos` vs. Mirror Node `0.0.x-seconds-nanos`) requires manual normalization in client integrations; documenting a canonical helper in `@hashgraph/sdk` would reduce boilerplate.

## ENSv2 (`viem` on Sepolia)
- **What worked well**: Standard `getEnsAddress` + `getEnsText` via `viem` makes capability/endpoint/payment-descriptor discovery straightforward without custom ABI plumbing.
- **Friction / Suggestion**: Standardized `hiagent.*` / ENSIP capability text-record keys for agentic payment descriptors would improve cross-app interoperability.

## ParticleCS / Bloxchain Protocol
- **Observation**: Role separation (`Owner` / `Approver` / `Executor`) aligns directly with deterministic preflight governance. Keeping Hedera and Sepolia as separate financial contours avoids misleading cross-chain custody claims.
