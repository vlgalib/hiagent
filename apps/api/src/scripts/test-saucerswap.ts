import {
  AccountId,
  Client,
  PrivateKey,
  TokenAssociateTransaction,
  TokenId
} from '@hashgraph/sdk';

const idStr = process.env.HEDERA_OPERATOR_ID!;
const keyStr = process.env.HEDERA_OPERATOR_KEY!;
const operatorId = AccountId.fromString(idStr);
const operatorKey = PrivateKey.fromStringECDSA(keyStr.replace(/^0x/, ''));
const client = Client.forTestnet().setOperator(operatorId, operatorKey);

// Associate SAUCE (0.0.1183558) if not already associated
try {
  const assocTx = await new TokenAssociateTransaction()
    .setAccountId(operatorId)
    .setTokenIds([TokenId.fromString('0.0.1183558')])
    .setNodeAccountIds([AccountId.fromString('0.0.3')])
    .execute(client);
  await assocTx.getReceipt(client);
  console.log('Associated SAUCE (0.0.1183558)!');
} catch (e) {
  console.log('Token associate note:', e instanceof Error ? e.message : e);
}

// Now call /treasury/execute with SaucerSwap router 0.0.19264
const res = await fetch('http://localhost:3001/treasury/execute', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Operator-Token': process.env.OPERATOR_TOKEN || 'hiagent-operator-dev-token'
  },
  body: JSON.stringify({
    jobId: 'HA-1047',
    target: '0.0.19264',
    amountUnits: '100000000'
  })
});
console.log('HTTP', res.status);
console.log(JSON.stringify(await res.json(), null, 2));
process.exit(0);
