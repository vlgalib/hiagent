import { createPublicClient, createWalletClient, formatEther, http, namehash } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';

const SEPOLIA_RPC =
  process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
const PUBLIC_RESOLVER_SEPOLIA = '0x8FADE66B79cC9f707aB26799354482EB93a5B7dD';

const RESOLVER_ABI = [
  {
    name: 'setText',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'node', type: 'bytes32' },
      { name: 'key', type: 'string' },
      { name: 'value', type: 'string' }
    ],
    outputs: []
  }
] as const;

async function main() {
  const priv = process.env.SEPOLIA_PRIVATE_KEY as `0x${string}` | undefined;
  if (!priv) {
    console.error('SEPOLIA_PRIVATE_KEY missing in .env');
    process.exit(1);
  }

  const account = privateKeyToAccount(priv);
  const publicClient = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) });
  const balance = await publicClient.getBalance({ address: account.address });

  console.log(`Sepolia Address: ${account.address}`);
  console.log(`Sepolia ETH Balance: ${formatEther(balance)} ETH`);

  if (balance === 0n) {
    console.log('BLOCKED: 0 Sepolia ETH. Fund this address via faucet before sending ENS transactions.');
    process.exit(2);
  }

  const walletClient = createWalletClient({
    account,
    chain: sepolia,
    transport: http(SEPOLIA_RPC)
  });

  const subnames = [
    {
      name: process.env.ENS_RESEARCH_NAME || 'research.hiagent.eth',
      capability: 'Market & protocol research, Aave V3 risk reports',
      endpoint: 'https://api.hiagent.dev/agents/research'
    },
    {
      name: process.env.ENS_DATA_NAME || 'data.hiagent.eth',
      capability: 'Protocol data collection, normalization, risk metrics',
      endpoint: 'https://api.hiagent.dev/agents/data'
    },
    {
      name: process.env.ENS_TREASURY_NAME || 'treasury.hiagent.eth',
      capability: 'Payments, budget control, Hedera settlement',
      endpoint: 'https://api.hiagent.dev/agents/treasury'
    }
  ];

  const recipient = process.env.HEDERA_TREASURY_ACCOUNT_ID || '0.0.1234567';

  for (const sub of subnames) {
    const node = namehash(sub.name);
    const records: Array<[string, string]> = [
      ['hiagent.capability', sub.capability],
      ['hiagent.endpoint', sub.endpoint],
      ['hiagent.payment.network', 'hedera-testnet'],
      ['hiagent.payment.recipient', recipient],
      ['hiagent.version', 'v2.4.1']
    ];
    for (const [key, value] of records) {
      const hash = await walletClient.writeContract({
        address: PUBLIC_RESOLVER_SEPOLIA,
        abi: RESOLVER_ABI,
        functionName: 'setText',
        args: [node, key, value]
      });
      console.log(`Set ${sub.name} [${key}] -> tx: https://sepolia.etherscan.io/tx/${hash}`);
    }
  }
}

main().catch((err) => {
  console.error('ENS registration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
