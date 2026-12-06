import { AccountId, Client, PrivateKey, TopicCreateTransaction } from '@hashgraph/sdk';

async function main() {
  const id = process.env.HEDERA_OPERATOR_ID;
  const key = process.env.HEDERA_OPERATOR_KEY;
  if (!id || !key) {
    console.error('Set HEDERA_OPERATOR_ID and HEDERA_OPERATOR_KEY in .env first.');
    process.exit(1);
  }
  const client = Client.forTestnet().setOperator(
    AccountId.fromString(id),
    PrivateKey.fromStringECDSA(key.replace(/^0x/, ''))
  );
  const tx = await new TopicCreateTransaction()
    .setTopicMemo('HiAgent JobReceipt Anchor')
    .execute(client);
  const receipt = await tx.getReceipt(client);
  console.log('HEDERA_HCS_TOPIC_ID=' + receipt.topicId?.toString());
}

void main();
