import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import BasicFactoryAbi from '@bloxchain/contracts/abi/BasicFactory.abi.json' with { type: 'json' };

const SEPOLIA_RPC =
  process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
const BASIC_FACTORY = '0xd0b7fb73518a6f02a06213c909ecb9f410c48da8';

async function main() {
  const priv = process.env.SEPOLIA_PRIVATE_KEY as `0x${string}` | undefined;
  if (!priv) throw new Error('SEPOLIA_PRIVATE_KEY missing');
  const account = privateKeyToAccount(priv);
  const publicClient = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) });
  const walletClient = createWalletClient({
    account,
    chain: sepolia,
    transport: http(SEPOLIA_RPC)
  });

  const code = await publicClient.getCode({ address: BASIC_FACTORY });
  if (!code || code === '0x') {
    throw new Error(`BasicFactory ${BASIC_FACTORY} has no code on Sepolia`);
  }
  console.log(`Bloxchain BasicFactory verified on Sepolia: ${BASIC_FACTORY}`);

  // Owner, broadcaster, and recovery must be distinct addresses in SecureOwnable
  const broadcasterAddr = '0x000000000000000000000000000000000000bEEF';
  const recoveryAddr = '0x000000000000000000000000000000000000dEaD';

  const gasPrice = await publicClient.getGasPrice();
  const estCostEth = Number(gasPrice * 16_777_216n) / 1e18;
  console.log(`Sepolia gasPrice=${gasPrice} wei, max 16.77M gas cost=${estCostEth.toFixed(6)} ETH`);

  console.log('Sending BasicFactory.cloneBlox with explicit gas=16777216...');
  const hash = await walletClient.writeContract({
    address: BASIC_FACTORY,
    abi: BasicFactoryAbi,
    functionName: 'cloneBlox',
    args: [account.address, broadcasterAddr, recoveryAddr, 86400n],
    gas: 16_777_216n
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`Tx status: ${receipt.status} | https://sepolia.etherscan.io/tx/${hash}`);
  console.log('Logs count:', receipt.logs.length);
  for (const log of receipt.logs) {
    if (log.topics.length >= 3) {
      console.log('Topic2 (possible clone):', '0x' + log.topics[2]!.slice(26));
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
