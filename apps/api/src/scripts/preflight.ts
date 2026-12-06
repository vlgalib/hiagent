import { resolveAgentEns } from '../adapters/ens';

async function runPreflight() {
  console.log('=== HiAgent Preflight Check ===');

  // 1. Hedera Mirror Node
  const mirrorUrl =
    process.env.HEDERA_MIRROR_NODE_URL || 'https://testnet.mirrornode.hedera.com';
  try {
    const res = await fetch(`${mirrorUrl}/api/v1/network/nodes?limit=1`, {
      signal: AbortSignal.timeout(5000)
    });
    console.log(`[Hedera Mirror Node] HTTP ${res.status} (${mirrorUrl})`);
  } catch (err) {
    console.error('[Hedera Mirror Node] FAILED:', err);
  }

  // 2. Sepolia ENSv2 Resolution
  const ensRes = await resolveAgentEns(
    process.env.ENS_RESEARCH_NAME || 'hiagent-demo.eth'
  );
  console.log(`[Sepolia ENS] ${ensRes.ensName} -> ${ensRes.status}`, ensRes.ownerAddress ?? ensRes.error ?? '');
  const rootEns = await resolveAgentEns('hiagent-demo.eth');
  console.log(`[Sepolia ENSv2 Root] hiagent-demo.eth -> ${rootEns.status}`, rootEns.ownerAddress ?? rootEns.error ?? '');

  // 3. DeFiLlama Aave V3 TVL
  try {
    const res = await fetch('https://api.llama.fi/tvl/aave-v3', {
      signal: AbortSignal.timeout(5000)
    });
    console.log(`[DeFiLlama Aave V3] HTTP ${res.status}, TVL=${await res.text()}`);
  } catch (err) {
    console.error('[DeFiLlama] FAILED:', err);
  }
}

void runPreflight();
