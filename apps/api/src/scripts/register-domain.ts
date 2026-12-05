import {
  createPublicClient,
  createWalletClient,
  formatEther,
  http,
  keccak256,
  toHex
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';

const SEPOLIA_RPC =
  process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
// Sepolia ENS ETHRegistrarController
const CONTROLLER = '0xfb3cE5D01e0f33f41DbB39035dB9745962F1f968';
const PUBLIC_RESOLVER = '0x8FADE66B79cC9f707aB26799354482EB93a5B7dD';

const CONTROLLER_ABI = [
  {
    name: 'available',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'name', type: 'string' }],
    outputs: [{ type: 'bool' }]
  },
  {
    name: 'rentPrice',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'name', type: 'string' },
      { name: 'duration', type: 'uint256' }
    ],
    outputs: [
      {
        type: 'tuple',
        components: [
          { name: 'base', type: 'uint256' },
          { name: 'premium', type: 'uint256' }
        ]
      }
    ]
  },
  {
    name: 'makeCommitment',
    type: 'function',
    stateMutability: 'pure',
    inputs: [
      {
        name: 'registration',
        type: 'tuple',
        components: [
          { name: 'label', type: 'string' },
          { name: 'owner', type: 'address' },
          { name: 'duration', type: 'uint256' },
          { name: 'secret', type: 'bytes32' },
          { name: 'resolver', type: 'address' },
          { name: 'data', type: 'bytes[]' },
          { name: 'reverseRecord', type: 'uint8' },
          { name: 'referrer', type: 'bytes32' }
        ]
      }
    ],
    outputs: [{ type: 'bytes32' }]
  },
  {
    name: 'commit',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'commitment', type: 'bytes32' }],
    outputs: []
  },
  {
    name: 'register',
    type: 'function',
    stateMutability: 'payable',
    inputs: [
      {
        name: 'registration',
        type: 'tuple',
        components: [
          { name: 'label', type: 'string' },
          { name: 'owner', type: 'address' },
          { name: 'duration', type: 'uint256' },
          { name: 'secret', type: 'bytes32' },
          { name: 'resolver', type: 'address' },
          { name: 'data', type: 'bytes[]' },
          { name: 'reverseRecord', type: 'uint8' },
          { name: 'referrer', type: 'bytes32' }
        ]
      }
    ],
    outputs: []
  }
] as const;

async function main() {
  const priv = process.env.SEPOLIA_PRIVATE_KEY as `0x${string}` | undefined;
  if (!priv) throw new Error('SEPOLIA_PRIVATE_KEY missing');
  const label = (process.env.ENS_PARENT_DOMAIN || 'hiagent-demo.eth').replace(/\.eth$/, '');
  const account = privateKeyToAccount(priv);
  const publicClient = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) });
  const walletClient = createWalletClient({
    account,
    chain: sepolia,
    transport: http(SEPOLIA_RPC)
  });

  const isAvail = await publicClient.readContract({
    address: CONTROLLER,
    abi: CONTROLLER_ABI,
    functionName: 'available',
    args: [label]
  });
  console.log(`${label}.eth available:`, isAvail);
  if (!isAvail) {
    console.log('Already registered or unavailable.');
    return;
  }

  const duration = 31536000n; // 1 year
  const price = await publicClient.readContract({
    address: CONTROLLER,
    abi: CONTROLLER_ABI,
    functionName: 'rentPrice',
    args: [label, duration]
  });
  const totalPrice = price.base + price.premium;
  const valueWithBuffer = (totalPrice * 110n) / 100n;
  console.log(`Rent price: ${formatEther(totalPrice)} ETH (sending ${formatEther(valueWithBuffer)} ETH)`);

  const secret = keccak256(toHex(`hiagent-${Date.now()}`));
  const registration = {
    label,
    owner: account.address,
    duration,
    secret,
    resolver: PUBLIC_RESOLVER as `0x${string}`,
    data: [] as `0x${string}`[],
    reverseRecord: 0,
    referrer: '0x0000000000000000000000000000000000000000000000000000000000000000' as `0x${string}`
  };

  const commitment = await publicClient.readContract({
    address: CONTROLLER,
    abi: CONTROLLER_ABI,
    functionName: 'makeCommitment',
    args: [registration]
  });

  console.log('Step 1: Sending ENS commit tx...');
  const commitHash = await walletClient.writeContract({
    address: CONTROLLER,
    abi: CONTROLLER_ABI,
    functionName: 'commit',
    args: [commitment]
  });
  await publicClient.waitForTransactionReceipt({ hash: commitHash });
  console.log(`Commit confirmed: https://sepolia.etherscan.io/tx/${commitHash}`);

  console.log('Waiting 65s for ENS commitment age...');
  await new Promise((r) => setTimeout(r, 65_000));

  console.log('Step 2: Sending ENS register tx...');
  const regHash = await walletClient.writeContract({
    address: CONTROLLER,
    abi: CONTROLLER_ABI,
    functionName: 'register',
    args: [registration],
    value: valueWithBuffer
  });
  await publicClient.waitForTransactionReceipt({ hash: regHash });
  console.log(`Registered ${label}.eth: https://sepolia.etherscan.io/tx/${regHash}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
