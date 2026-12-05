import {
  AccountCreateTransaction,
  AccountId,
  Client,
  Hbar,
  PrivateKey,
  TransferTransaction
} from '@hashgraph/sdk';

const API_URL = process.env.API_URL || 'http://localhost:3001';
const OPERATOR_TOKEN = process.env.OPERATOR_TOKEN || 'hiagent-operator-dev-token';

async function main() {
  const idStr = process.env.HEDERA_OPERATOR_ID;
  const keyStr = process.env.HEDERA_OPERATOR_KEY;
  if (!idStr || !keyStr) throw new Error('HEDERA_OPERATOR_ID / KEY missing');

  const operatorId = AccountId.fromString(idStr);
  const operatorKey = PrivateKey.fromStringECDSA(keyStr.replace(/^0x/, ''));
  const client = Client.forTestnet().setOperator(operatorId, operatorKey);

  // 1. Create a distinct external payer account on Hedera Testnet (funded with 40 HBAR)
  console.log('1. Creating distinct Hedera Testnet payer account...');
  const payerKey = PrivateKey.generateECDSA();
  const createTx = await new AccountCreateTransaction()
    .setKey(payerKey.publicKey)
    .setInitialBalance(new Hbar(40))
    .setNodeAccountIds([AccountId.fromString('0.0.3')])
    .execute(client);
  const createRec = await createTx.getReceipt(client);
  const payerId = createRec.accountId!;
  console.log(`   Payer Account: ${payerId.toString()} (funded 40 HBAR)`);

  // 2. Create Smart Quote via API (using live ENSv2 hiagent-demo.eth)
  console.log('2. Creating job via Smart Quote + Sepolia ENSv2...');
  const jobRes = await fetch(`${API_URL}/jobs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Operator-Token': OPERATOR_TOKEN
    },
    body: JSON.stringify({
      title: 'Aave V3 Risk Report (Real Hedera Payment)',
      requester: 'external-client.eth',
      targetEns: process.env.ENS_RESEARCH_NAME || 'hiagent-demo.eth',
      offeredPriceHbar: '24.00',
      simulatedDataCostHbar: '2.40'
    })
  });
  const created = (await jobRes.json()) as {
    job: { id: string };
    quote: { amountUnits: string; recipient: string };
    error?: string;
  };
  if (!jobRes.ok) throw new Error(`Job creation failed: ${created.error}`);
  console.log(`   Created ${created.job.id} -> pay 24.00 HBAR to ${created.quote.recipient}`);

  // 3. Send real Hedera Testnet HBAR payment from payerId -> recipient
  console.log('3. Sending real 24.00 HBAR payment on Hedera Testnet...');
  const payerClient = Client.forTestnet().setOperator(payerId, payerKey);
  const recipientId = AccountId.fromString(created.quote.recipient);
  const hbarAmt = Hbar.fromTinybars(Number(created.quote.amountUnits));
  const payTx = await new TransferTransaction()
    .addHbarTransfer(payerId, hbarAmt.negated())
    .addHbarTransfer(recipientId, hbarAmt)
    .setTransactionMemo(`HiAgent ${created.job.id}`)
    .setNodeAccountIds([AccountId.fromString('0.0.3')])
    .execute(payerClient);
  await payTx.getReceipt(payerClient);
  const txId = payTx.transactionId.toString();
  console.log(`   Real Hedera Tx Confirmed: https://hashscan.io/testnet/transaction/${encodeURIComponent(txId)}`);

  // Wait for Mirror Node indexing (~6s)
  console.log('4. Waiting 6s for Hedera Mirror Node indexing...');
  await new Promise((r) => setTimeout(r, 6000));

  const payRes = await fetch(`${API_URL}/jobs/${created.job.id}/payment/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Operator-Token': OPERATOR_TOKEN
    },
    body: JSON.stringify({ network: 'hedera-testnet', txId })
  });
  const payJson = await payRes.json();
  console.log(`   Mirror Node verify HTTP ${payRes.status}:`, JSON.stringify(payJson).slice(0, 220));

  await new Promise((r) => setTimeout(r, 4000));
  const recRes = await fetch(`${API_URL}/jobs/${created.job.id}/receipt`);
  const recJson = await recRes.json();
  console.log('5. Final Public Job Receipt:', JSON.stringify(recJson, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
