/**
 * Independent Customer CLI for HiAgent API
 * Demonstrates: Discover -> Request Smart Quote -> Verify Payment -> Inspect Public Receipt
 *
 * Usage:
 *   API_URL=http://localhost:3001 OPERATOR_TOKEN=hiagent-operator-dev-token bun run apps/api/src/scripts/customer-cli.ts
 */
const API_URL = process.env.API_URL || 'http://localhost:3001';
const OPERATOR_TOKEN = process.env.OPERATOR_TOKEN || 'hiagent-operator-dev-token';

async function main() {
  console.log('1. Discovering HiAgent via /api/v1/discover...');
  const discRes = await fetch(`${API_URL}/api/v1/discover`);
  const disc = await discRes.json();
  console.log('   Service:', disc.service, '| Agents:', disc.agents.length);

  console.log('2. Requesting Smart Quote & creating job...');
  const jobRes = await fetch(`${API_URL}/jobs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Operator-Token': OPERATOR_TOKEN
    },
    body: JSON.stringify({
      title: 'Aave V3 Risk Report (External CLI)',
      requester: 'external-agent.eth',
      targetEns: 'research.hiagent.eth',
      offeredPriceHbar: '24.00',
      simulatedDataCostHbar: '2.40'
    })
  });
  const created = await jobRes.json();
  if (!jobRes.ok) {
    throw new Error(`Quote rejected: ${created.error}`);
  }
  console.log(`   Job ${created.job.id} quoted at ${created.quote.amountUnits} tinybars -> ${created.quote.recipient}`);

  const txId = `sim:0.0.9999999@${Date.now()}`;
  console.log(`3. Verifying payment (${txId})...`);
  const payRes = await fetch(`${API_URL}/jobs/${created.job.id}/payment/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Operator-Token': OPERATOR_TOKEN
    },
    body: JSON.stringify({ network: 'hedera-testnet', txId })
  });
  console.log('   Payment verify HTTP:', payRes.status);

  await new Promise((r) => setTimeout(r, 1500));
  console.log('4. Fetching Public Job Receipt...');
  const verRes = await fetch(`${API_URL}/jobs/${created.job.id}/verify`);
  const verified = await verRes.json();
  console.log('   Receipt ID:', verified.receipt?.receiptId, '| Hash:', verified.receipt?.reportHash);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
