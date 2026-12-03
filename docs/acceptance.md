# HiAgent demo acceptance

## Evidence checklist

| Scenario | Evidence |
|---|---|
| Design review | Six 1440 px mockups per direction in `design/preview.html`. Compare the navigation, information hierarchy, spacing, table density and action placement. |
| Browser simulation | Start a session, resolve the sample name, request a report, simulate payment and reload to see the same report and receipt. Execute an allowed simulated treasury proposal and confirm the denied one has no receipt. |
| Payment resilience | Validate wrong network, amount, payer, recipient, call and pre-quote block. For a missing receipt or temporary RPC failure, keep the pending hash. After confirmation, replay the hash and confirm it is consumed only once. |
| Research resilience | On a recoverable executor error, preserve the confirmed receipt in Jobs and retry with that receipt. The worker claims a leased record in a database transaction and persists the report only under that lease. |
| Live ENS | Record the configured name, Ethereum chain, resolved Ethereum address, Hedera text record and matching configured recipient. |
| Live report payment | Sign from the funded demo wallet on Hedera Testnet. Capture the Jobs receipt, HashScan link, quote cost, source links and returned Kit trace or request ID. |
| Live treasury | Approve a within-cap proposal, sign its distinct testnet contract call, capture its HashScan link and inspect the denied proposal’s reason. Verify both confirmed entries in Treasury. |

Keep testnet evidence distinct from the simulated acceptance log. The configured RPCs and funded wallet, the owner-controlled ENS binding, a live Kit session and a vetted Hedera DeFi contract are required for live acceptance. DocsMint and Observe also require their environment bindings to prove end-to-end operation. The founder signs wallet transactions as part of the demo.
