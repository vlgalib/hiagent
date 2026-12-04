import { PrivateKey } from '@hashgraph/sdk';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

console.log('=== HiAgent Testnet Key & Faucet Setup ===\n');

const hederaKey = PrivateKey.generateECDSA();
console.log('1) Hedera Testnet ECDSA Key (for .env):');
console.log(`   HEDERA_OPERATOR_KEY=${hederaKey.toStringRaw()}`);
console.log(`   Public EVM/Hedera Alias: 0x${hederaKey.publicKey.toEvmAddress()}`);
console.log('   -> Create/fund Testnet account at: https://portal.hedera.com/\n');

const sepoliaPriv = generatePrivateKey();
const sepoliaAcct = privateKeyToAccount(sepoliaPriv);
console.log('2) Sepolia Wallet (for .env & ENS registration):');
console.log(`   SEPOLIA_PRIVATE_KEY=${sepoliaPriv}`);
console.log(`   Address: ${sepoliaAcct.address}`);
console.log('   -> Fund Sepolia ETH at: https://cloud.google.com/application/web3/faucet/ethereum/sepolia\n');
