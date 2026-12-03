import { createPublicClient, http, isAddress, isAddressEqual, TransactionNotFoundError, TransactionReceiptNotFoundError, type Address, type Hash } from 'viem';
import { hederaTestnet, mainnet, sepolia } from 'viem/chains';
import { normalize } from 'viem/ens';
import type { Config } from './config';

export const HEDERA_CHAIN_ID = 296;
export const ENS_PAYMENT_KEY = 'gg.hiagent.hedera.testnet';
export const WEIBAR_PER_TINYBAR = 10_000_000_000n;
export const HASHSCAN = 'https://hashscan.io/testnet/transaction/';
export const SIMULATION_RECIPIENT = '0x0000000000000000000000000000000000000297';

export type Identity = { name: string | null; network: string; status: 'verified' | 'simulation' | 'unknown' | 'unavailable' | 'unbound'; address?: string; paymentAddress?: string };
export type ExpectedTransaction = { payer: string; recipient: string; amount: bigint; floorBlock: bigint | null; calldata: string };
export type Evidence = { kind: 'pending' } | { kind: 'invalid'; reason: string } | { kind: 'confirmed'; block: bigint };

export function validateTransaction(expected: ExpectedTransaction, observed: {
  chainId?: number; from: string; to: string | null; value: bigint; input: string;
  status: 'success' | 'reverted'; block: bigint;
}): Evidence {
  if (observed.chainId !== HEDERA_CHAIN_ID) return { kind: 'invalid', reason: 'Wrong network. Expected Hedera Testnet.' };
  if (observed.status !== 'success') return { kind: 'invalid', reason: 'Transaction reverted on Hedera Testnet.' };
  if (observed.from.toLowerCase() !== expected.payer || observed.to?.toLowerCase() !== expected.recipient)
    return { kind: 'invalid', reason: 'Wallet or recipient differs from the quote.' };
  if (observed.value !== expected.amount * WEIBAR_PER_TINYBAR)
    return { kind: 'invalid', reason: 'Transaction amount differs from the quote.' };
  if (observed.input.toLowerCase() !== expected.calldata)
    return { kind: 'invalid', reason: 'Transaction payload differs from the approved action.' };
  if (expected.floorBlock === null || observed.block <= expected.floorBlock)
    return { kind: 'invalid', reason: 'Transaction predates the quote or treasury approval.' };
  return { kind: 'confirmed', block: observed.block };
}

export function createChain(config: Config) {
  const simulated = config.HIAGENT_MODE === 'simulation';
  const client = createPublicClient({ chain: hederaTestnet, transport: http(config.HEDERA_RPC_URL, { timeout: 8500, retryCount: 0 }) });
  const ensNetwork = config.ENS_NETWORK === 'sepolia' ? sepolia : mainnet;
  const ens = createPublicClient({ chain: ensNetwork, transport: http(config.ENS_RPC_URL, { timeout: 8500, retryCount: 0 }) });

  async function ensureHedera() {
    if (await client.getChainId() !== HEDERA_CHAIN_ID) throw new Error('Configured RPC is not Hedera Testnet');
  }

  return {
    async identity(query?: string): Promise<Identity> {
      const expected = config.RESEARCH_ENS ?? (simulated ? 'research.hiagent.eth' : null);
      const base = { name: expected, network: ensNetwork.name };
      let name: string | null = expected;
      try {
        if (query !== undefined) name = normalize(query.trim());
      } catch {
        return { ...base, status: 'unknown' };
      }
      if (!name || name !== expected) return { ...base, status: 'unknown' };
      if (simulated) return { ...base, status: 'simulation', paymentAddress: SIMULATION_RECIPIENT };
      try {
        if (await ens.getChainId() !== ensNetwork.id) return { ...base, status: 'unavailable' };
        const [address, payment] = await Promise.all([
          ens.getEnsAddress({ name }),
          ens.getEnsText({ name, key: ENS_PAYMENT_KEY }),
        ]);
        if (!address || !payment || !config.RESEARCH_RECIPIENT || !isAddress(payment) || !isAddressEqual(payment, config.RESEARCH_RECIPIENT))
          return { ...base, status: 'unbound', ...(address ? { address } : {}) };
        return { ...base, status: 'verified', address, paymentAddress: config.RESEARCH_RECIPIENT };
      } catch {
        return { ...base, status: 'unavailable' };
      }
    },
    async block() {
      if (simulated) return 1n;
      await ensureHedera();
      return client.getBlockNumber({ cacheTime: 0 });
    },
    async isContract(address: Address) {
      if (simulated) return true;
      await ensureHedera();
      const code = await client.getBytecode({ address });
      return Boolean(code && code !== '0x');
    },
    async balance(address: Address) {
      if (simulated) return null;
      await ensureHedera();
      return (await client.getBalance({ address })) / WEIBAR_PER_TINYBAR;
    },
    async verify(hash: Hash, expected: ExpectedTransaction): Promise<Evidence> {
      await ensureHedera();
      try {
        const receipt = await client.getTransactionReceipt({ hash });
        const tx = await client.getTransaction({ hash });
        if (receipt.transactionHash.toLowerCase() !== hash || tx.hash.toLowerCase() !== hash || tx.blockHash !== receipt.blockHash || tx.blockNumber !== receipt.blockNumber)
          return { kind: 'pending' };
        if (receipt.from.toLowerCase() !== tx.from.toLowerCase() || receipt.to?.toLowerCase() !== tx.to?.toLowerCase())
          throw new Error('Conflicting receipt and transaction fields');
        return validateTransaction(expected, {
          chainId: tx.chainId ?? HEDERA_CHAIN_ID, from: tx.from, to: tx.to, value: tx.value, input: tx.input,
          status: receipt.status, block: receipt.blockNumber,
        });
      } catch (error) {
        if (error instanceof TransactionNotFoundError || error instanceof TransactionReceiptNotFoundError) return { kind: 'pending' };
        throw error;
      }
    },
  };
}

export type Chain = ReturnType<typeof createChain>;
