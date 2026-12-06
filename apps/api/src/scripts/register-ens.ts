import {
  createPublicClient,
  createWalletClient,
  formatEther,
  http,
  keccak256,
  namehash,
  toBytes
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';

const SEPOLIA_RPC =
  process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
const ENS_REGISTRY = '0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e';
const NAME_WRAPPER_SEPOLIA = '0x0635513f179D50A207757E05759CbD106d7dFcE8';
const PUBLIC_RESOLVER_SEPOLIA = '0x8FADE66B79cC9f707aB26799354482EB93a5B7dD';

const REGISTRY_ABI = [
  {
    name: 'owner',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'node', type: 'bytes32' }],
    outputs: [{ type: 'address' }]
  },
  {
    name: 'resolver',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'node', type: 'bytes32' }],
    outputs: [{ type: 'address' }]
  },
  {
    name: 'setSubnodeRecord',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'node', type: 'bytes32' },
      { name: 'label', type: 'bytes32' },
      { name: 'owner', type: 'address' },
      { name: 'resolver', type: 'address' },
      { name: 'ttl', type: 'uint64' }
    ],
    outputs: []
  }
] as const;

const WRAPPER_ABI = [
  {
    name: 'setSubnodeRecord',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'parentNode', type: 'bytes32' },
      { name: 'label', type: 'string' },
      { name: 'owner', type: 'address' },
      { name: 'resolver', type: 'address' },
      { name: 'ttl', type: 'uint64' },
      { name: 'fuses', type: 'uint32' },
      { name: 'expiry', type: 'uint64' }
    ],
    outputs: [{ type: 'bytes32' }]
  }
] as const;

const RESOLVER_ABI = [
  {
    name: 'setAddr',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'node', type: 'bytes32' },
      { name: 'a', type: 'address' }
    ],
    outputs: []
  },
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

  const parentDomain = process.env.ENS_PARENT_DOMAIN || 'hiagent-demo.eth';
  const account = privateKeyToAccount(priv);
  const publicClient = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) });
  const balance = await publicClient.getBalance({ address: account.address });

  console.log(`Sepolia Address: ${account.address}`);
  console.log(`Sepolia ETH Balance: ${formatEther(balance)} ETH`);

  if (balance === 0n) {
    console.log('BLOCKED: 0 Sepolia ETH.');
    process.exit(2);
  }

  const parentNode = namehash(parentDomain);
  const registryOwner = await publicClient.readContract({
    address: ENS_REGISTRY,
    abi: REGISTRY_ABI,
    functionName: 'owner',
    args: [parentNode]
  });
  const parentResolver = await publicClient.readContract({
    address: ENS_REGISTRY,
    abi: REGISTRY_ABI,
    functionName: 'resolver',
    args: [parentNode]
  });

  console.log(`Parent domain: ${parentDomain}`);
  console.log(`Registry owner: ${registryOwner}`);
  console.log(`Parent resolver: ${parentResolver}`);

  const resolverAddr =
    parentResolver && parentResolver !== '0x0000000000000000000000000000000000000000'
      ? parentResolver
      : PUBLIC_RESOLVER_SEPOLIA;

  const walletClient = createWalletClient({
    account,
    chain: sepolia,
    transport: http(SEPOLIA_RPC)
  });

  const subnames = [
    {
      label: 'research',
      name: `research.${parentDomain}`,
      capability: 'Market & protocol research, Aave V3 risk reports',
      endpoint: 'https://api.hiagent.dev/agents/research'
    },
    {
      label: 'data',
      name: `data.${parentDomain}`,
      capability: 'Protocol data collection, normalization, risk metrics',
      endpoint: 'https://api.hiagent.dev/agents/data'
    },
    {
      label: 'treasury',
      name: `treasury.${parentDomain}`,
      capability: 'Payments, budget control, Hedera settlement',
      endpoint: 'https://api.hiagent.dev/agents/treasury'
    }
  ];

  const recipient = process.env.HEDERA_TREASURY_ACCOUNT_ID || '0.0.11751211';
  const isWrapped =
    registryOwner.toLowerCase() === NAME_WRAPPER_SEPOLIA.toLowerCase();

  for (const sub of subnames) {
    console.log(`\n--- Configuring ${sub.name} ---`);
    let subHash: `0x${string}`;
    if (isWrapped) {
      subHash = await walletClient.writeContract({
        address: NAME_WRAPPER_SEPOLIA,
        abi: WRAPPER_ABI,
        functionName: 'setSubnodeRecord',
        args: [
          parentNode,
          sub.label,
          account.address,
          resolverAddr,
          0n,
          0,
          BigInt(Math.floor(Date.now() / 1000) + 365 * 24 * 3600)
        ]
      });
    } else {
      subHash = await walletClient.writeContract({
        address: ENS_REGISTRY,
        abi: REGISTRY_ABI,
        functionName: 'setSubnodeRecord',
        args: [
          parentNode,
          keccak256(toBytes(sub.label)),
          account.address,
          resolverAddr,
          0n
        ]
      });
    }
    await publicClient.waitForTransactionReceipt({ hash: subHash });
    console.log(`Subnode created: https://sepolia.etherscan.io/tx/${subHash}`);

    const subNode = namehash(sub.name);
    const addrHash = await walletClient.writeContract({
      address: resolverAddr,
      abi: RESOLVER_ABI,
      functionName: 'setAddr',
      args: [subNode, account.address]
    });
    await publicClient.waitForTransactionReceipt({ hash: addrHash });
    console.log(`Address set: https://sepolia.etherscan.io/tx/${addrHash}`);

    const records: Array<[string, string]> = [
      ['hiagent.capability', sub.capability],
      ['hiagent.endpoint', sub.endpoint],
      ['hiagent.payment.network', 'hedera-testnet'],
      ['hiagent.payment.recipient', recipient],
      ['hiagent.version', 'v2.4.1']
    ];
    for (const [key, value] of records) {
      const txHash = await walletClient.writeContract({
        address: resolverAddr,
        abi: RESOLVER_ABI,
        functionName: 'setText',
        args: [subNode, key, value]
      });
      await publicClient.waitForTransactionReceipt({ hash: txHash });
      console.log(`Set [${key}] -> https://sepolia.etherscan.io/tx/${txHash}`);
    }
  }
}

main().catch((err) => {
  console.error('ENS registration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
