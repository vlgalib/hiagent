import { PrivateKey } from '@hashgraph/sdk';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

console.log('=== HiAgent Testnet Public Identifiers ===\n');

const existingHederaKey = process.env.HEDERA_OPERATOR_KEY;
if (existingHederaKey) {
  const key = PrivateKey.fromStringECDSA(existingHederaKey.replace(/^0x/, ''));
  console.log('1) Hedera Testnet (existing key preserved in .env):');
  console.log(`   Account ID: ${process.env.HEDERA_OPERATOR_ID || '(not yet assigned — create at portal.hedera.com)'}`);
  console.log(`   Public EVM Alias: 0x${key.publicKey.toEvmAddress()}`);
} else {
  const hederaKey = PrivateKey.generateECDSA();
  console.log('1) Hedera Testnet (newly generated):');
  console.log(`   Public EVM Alias: 0x${hederaKey.publicKey.toEvmAddress()}`);
}

const existingSepoliaKey = process.env.SEPOLIA_PRIVATE_KEY;
if (existingSepoliaKey) {
  const acct = privateKeyToAccount(existingSepoliaKey as `0x${string}`);
  console.log('\n2) Sepolia (existing key preserved in .env):');
  console.log(`   Public Address: ${acct.address}`);
} else {
  const priv = generatePrivateKey();
  const acct = privateKeyToAccount(priv);
  console.log('\n2) Sepolia (newly generated):');
  console.log(`   Public Address: ${acct.address}`);
}
