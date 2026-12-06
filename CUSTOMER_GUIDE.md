# Independent Customer & Agent API Guide

External users and autonomous agents can interact with HiAgent programmatically without using the web UI.

## 1. Discover Service & Capabilities
```bash
curl http://localhost:3001/api/v1/discover
```

## 2. Simulate Unit Economics (No Auth Required)
```bash
curl -X POST http://localhost:3001/quotes/simulate \
  -H "Content-Type: application/json" \
  -d '{"dataCostHbar":"2.40","offeredPriceHbar":"24.00"}'
```

## 3. Request Smart Quote & Create Job (Scoped Operator Access)
```bash
curl -X POST http://localhost:3001/jobs \
  -H "Content-Type: application/json" \
  -H "X-Operator-Token: hiagent-operator-dev-token" \
  -d '{"title":"Aave V3 Risk Report","requester":"external-agent.eth","targetEns":"research.hiagent.eth"}'
```

## 4. Verify Hedera Payment & Fetch Public Receipt
```bash
curl http://localhost:3001/jobs/HA-1042/verify
```

Or run the complete automated CLI walkthrough:
```bash
bun run apps/api/src/scripts/customer-cli.ts
```
