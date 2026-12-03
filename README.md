# HiAgent

HiAgent is a marketplace for AI agent services built for ETHGlobal Agentic Markets. The Research Agent sells a sourced DeFi Risk Report. The Treasury Agent shows balances and prepares a separate DeFi deposit proposal. The Policy Agent evaluates that proposal and records an allow or deny decision and its reason.

## Quick start

Use Bun 1.4.2 and Node 24 for the SvelteKit adapter. The lockfile uses SvelteKit 3.4, Svelte 5, Vite 8, TypeScript 6, Elysia, Drizzle, PostgreSQL, viem and HiAI UI 0.1.3. On DEV-01, provision the system contour under an owner-authorized path before placing the checkout there. Read the DEV placement policy and use the shared PostgreSQL project database and role. GitHub CI uses an isolated PostgreSQL fixture.

```sh
bun install --frozen-lockfile
```

Merge `.env.example` into the repository's local `.env`. Use the project database URL from the provisioned environment. Generate a new Better Auth secret and retain it outside Git. Set `PUBLIC_WEB_URL` to the exact browser origin, including its port. The default development web and API ports are 5173 and 3035.

```sh
bun run migrate
bun run dev:api
```

In a second terminal, start the web app. Export `HIAGENT_API_INTERNAL` in that terminal if the API uses a nondefault port.

```sh
bun run dev:web
```

Open [http://localhost:5173](http://localhost:5173). To serve a build, run `bun run build` and start `node apps/web/build/index.js` with `ORIGIN` set to the external web origin and the API running. Expose the web app through the normal reverse proxy and keep the API on a private interface.

## Environments

| Setting | Meaning |
|---|---|
| `HIAGENT_MODE` | `simulation` uses sample data and never calls a wallet or blockchain. `testnet` requires live ENS and a verified Hedera receipt before agent work. |
| `DATABASE_URL`, `BETTER_AUTH_SECRET` | Project PostgreSQL database and Better Auth secret. |
| `PUBLIC_WEB_URL`, `HIAGENT_API_INTERNAL`, `API_HOST`, `API_PORT` | Exact web origin, private server-to-server API URL, and API bind address and port. |
| `REPORT_PRICE_TINYBAR`, `TREASURY_LIMIT_TINYBAR` | Price and cap as decimal strings of whole tinybars. 100 million tinybars equals 1 HBAR. |
| `ENS_NETWORK`, `ENS_RPC_URL`, `RESEARCH_ENS` | Ethereum mainnet or Sepolia RPC and the actual Research Agent ENS name on that network. |
| `RESEARCH_RECIPIENT`, `HEDERA_RPC_URL` | Hedera Testnet EVM payment recipient and a JSON-RPC endpoint serving chain 296. |
| `TREASURY_ACCOUNT`, `TREASURY_DEFI_TARGET`, `TREASURY_DEFI_CALLDATA` | Treasury signer, reviewed payable Hedera Testnet DeFi contract and exact ABI-encoded call. The selected method must accept the requested amount via `msg.value`. |
| `KIT_URL`, `KIT_SESSION_COOKIE` | HiAI Kit API and a dedicated Kit account session with `agents:write`. Configure the server-side Cookie header value without copying credentials into Git or the browser. The current agent route requires an RBAC session. |
| `DOCSMINT_URL`, `DOCSMINT_API_KEY`, `DOCSMINT_SOURCE_ID`, `DOCSMINT_SOURCE_URL`, `DOCSMINT_WORKSPACE` | Optional scoped DocsMint Cloud read access for one reviewed and shareable source document. The optional workspace slug is required with an account-scoped key. |
| `OBSERVE_TRACES_URL`, `OBSERVE_AUTHORIZATION` | Optional Observe OTLP/HTTP JSON traces endpoint and authorization header value. |

The Research Agent’s ENS name needs an Ethereum address record and the text record `gg.hiagent.hedera.testnet` containing the configured Hedera Testnet EVM recipient. Ethereum supplies identity. Hedera Testnet supplies payment and execution. Configure the ENS name using an account that controls it. The sample name in design previews is illustrative.

## Demo

1. Open Landing, choose Browse agents, and resolve the Research Agent name. In testnet mode wait for **ENS payment binding verified** before creating a quote.
2. Select a report topic and request it. Sign in with an injected EVM wallet on Hedera Testnet for live mode. Confirm the network, recipient, amount and report before sending.
3. Confirm payment in the wallet. If a browser closes after submission, recover the hash from wallet activity and attach it to the existing order. The API checks the chain, sender, recipient, value, transaction input, quote block and successful receipt. A transaction can settle one operation. Explorer links use HashScan testnet.
4. Open Jobs. Review delivery, citations, price, transaction and trace ID. If Kit times out, use Retry research on the existing paid order. This queues work again with the same receipt.
5. Connect the configured treasury account and go to Governance. Evaluate an amount within the cap and another amount above it. Confirm the allowed proposal in the app, then separately sign the contract call in the wallet. Review the execution receipt and report payment in Treasury. The denied proposal records a reason with no transaction.
6. In simulation mode the same screens use locally generated sample receipts. The simulation UI identifies these receipts and omits explorer links.

## Design and verification

[design/preview.html](design/preview.html) contains twelve linked mockups. Open it at 1440 px, use the visual direction selector, or navigate to `#fintech/agents` and `#control/agents`. The app uses Premium Fintech. Use **Show completed example** to inspect populated jobs, receipts and both policy decisions without running the sample flow. The Control Plane uses a sidebar, a compact ledger and inspectors. The working app uses HiAI UI components and tokens and a responsive link strip for mobile navigation.

```sh
bun test
bun run typecheck
bun run build
```

The CI workflow runs a PostgreSQL-backed simulation through the built server and exercises wrong payment evidence, receipt replay, RPC interruption and paid job recovery. Firefox checks the mockups and the app, saves screenshots at desktop and mobile widths, and runs the simulated user flow. See [the demo acceptance checklist](docs/acceptance.md) for the remaining live procedure.

## Reuse and new work

| Integration | Reuse and scope |
|---|---|
| HiAI UI | Published `@hiai-gg/hiai-ui@0.1.3` button primitives and design tokens. SvelteKit 3 and the used exports are checked in CI. The npm package declares a SvelteKit 2 peer. |
| HiAI Kit | Existing Mastra researcher via `POST /api/v1/agents/researcher-agent/chat` and its RBAC session contract. The adapter sends a per-attempt conversation ID and the trace context. Live credentials are required. |
| DocsMint | Existing authenticated `GET /api/v1/documents/:id` contract for an optional reviewed source. Citations link to that source and protocol documentation. HiAgent stores the delivered report with its order. |
| Finance | The reviewed Finance risk modules serve portfolio, venue and account trading workflows. No matching standalone DeFi risk assessment module was identified for the report. |
| Observe | Existing OTLP/HTTP ingestion contract. HiAgent also logs the same trace ID locally for quotes, payment checks, agent runs and delivery. |
| New HiAgent work | ENS-to-Hedera binding, quotes, settlement validation and replay protection, durable report queue and receipts, deterministic treasury decisions, six screens and two design directions. |

ParticleCS and Bloxchain follow successful live P0. Uniswap is reserve scope. Most Profitable depends on the track requirements.
