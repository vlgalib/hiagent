import { createPublicClient, http } from 'viem';
import { sepolia } from 'viem/chains';
import { normalize } from 'viem/ens';
import type { EnsStatus } from '@hiagent/shared';

export interface EnsResolutionResult {
  ensName: string;
  status: EnsStatus;
  ownerAddress: string | null;
  capability: string | null;
  endpoint: string | null;
  paymentNetwork: string | null;
  paymentRecipient: string | null;
  recordVersion: string | null;
  chain: string;
  resolvedAt: string;
  error?: string;
}

const SEPOLIA_RPC =
  process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';

const client = createPublicClient({
  chain: sepolia,
  transport: http(SEPOLIA_RPC, { timeout: 6000 })
});

/**
 * Resolve an ENS name on Sepolia and read HiAgent capability & payment text records.
 */
export async function resolveAgentEns(ensName: string): Promise<EnsResolutionResult> {
  const resolvedAt = new Date().toISOString();
  try {
    const normalized = normalize(ensName);
    const address = await client.getEnsAddress({ name: normalized });

    if (!address) {
      return {
        ensName,
        status: 'unavailable',
        ownerAddress: null,
        capability: null,
        endpoint: null,
        paymentNetwork: null,
        paymentRecipient: null,
        recordVersion: null,
        chain: 'Sepolia',
        resolvedAt,
        error: `No ENS address record found on Sepolia for ${ensName}`
      };
    }

    const [capability, endpoint, paymentNetwork, paymentRecipient, recordVersion] =
      await Promise.all([
        client.getEnsText({ name: normalized, key: 'hiagent.capability' }).catch(() => null),
        client.getEnsText({ name: normalized, key: 'hiagent.endpoint' }).catch(() => null),
        client.getEnsText({ name: normalized, key: 'hiagent.payment.network' }).catch(() => null),
        client.getEnsText({ name: normalized, key: 'hiagent.payment.recipient' }).catch(() => null),
        client.getEnsText({ name: normalized, key: 'hiagent.version' }).catch(() => null)
      ]);

    return {
      ensName,
      status: 'verified',
      ownerAddress: address,
      capability,
      endpoint,
      paymentNetwork,
      paymentRecipient,
      recordVersion,
      chain: 'Sepolia',
      resolvedAt
    };
  } catch (err) {
    return {
      ensName,
      status: 'unavailable',
      ownerAddress: null,
      capability: null,
      endpoint: null,
      paymentNetwork: null,
      paymentRecipient: null,
      recordVersion: null,
      chain: 'Sepolia',
      resolvedAt,
      error: err instanceof Error ? err.message : 'Sepolia ENS resolution failed'
    };
  }
}
