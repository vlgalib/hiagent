import { createPublicClient, http } from 'viem';
import { hederaTestnet, mainnet } from 'viem/chains';
import { ENS_PAYMENT_KEY } from '../apps/api/src/chain';

const ethereum = createPublicClient({
  chain: mainnet, transport: http('https://ethereum-rpc.publicnode.com', { timeout: 9000, retryCount: 0 }),
});
const hedera = createPublicClient({
  chain: hederaTestnet, transport: http('https://testnet.hashio.io/api', { timeout: 9000, retryCount: 0 }),
});
const name = 'research.hiagent.eth';

const results = await Promise.allSettled([
  (async () => {
    const chain = await hedera.getChainId();
    if (chain !== 296) throw new Error('Unexpected Hedera chain ' + chain);
    console.info('Hedera Testnet RPC verified: chain=' + chain + ' block=' + await hedera.getBlockNumber());
  })(),
  (async () => {
    const chain = await ethereum.getChainId();
    if (chain !== 1) throw new Error('Unexpected Ethereum chain ' + chain);
    const [control, address, binding] = await Promise.all([
      ethereum.getEnsAddress({ name: 'vitalik.eth' }),
      ethereum.getEnsAddress({ name }),
      ethereum.getEnsText({ name, key: ENS_PAYMENT_KEY }),
    ]);
    if (!control) throw new Error('Public ENS control name failed');
    console.info(JSON.stringify({ chain, control: 'vitalik.eth', controlResolved: true, previewName: name, address, hederaBinding: binding }));
  })(),
]);
for (const result of results) {
  if (result.status === 'rejected') {
    console.error('Public RPC probe unavailable:', result.reason instanceof Error ? result.reason.message.split('\n')[0] : 'unknown failure');
    process.exitCode = 1;
  }
}
