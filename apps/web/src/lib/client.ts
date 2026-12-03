import { createAuthClient } from 'better-auth/svelte';
import { anonymousClient, siweClient } from 'better-auth/client/plugins';
import { createWalletClient, custom, formatUnits, getAddress, type Address, type EIP1193Provider, type Hash, type Hex } from 'viem';
import { hederaTestnet } from 'viem/chains';
import { createSiweMessage } from 'viem/siwe';
import type { Identity } from '../../../api/src/chain';
import type { OperationView } from '../../../api/src/store';

export type { Identity, OperationView };
export type Workspace = {
  mode: 'simulation' | 'testnet'; account: Address | null; treasury: Address | null; policyReady: boolean;
  balance: string | null; limit: string; reportPrice: string; subjects: string[]; operations: OperationView[];
};

const auth = createAuthClient({ plugins: [siweClient(), anonymousClient()] });
export const formatHbar = (value: string | null) => value === null ? 'Unavailable' : formatUnits(BigInt(value), 8) + ' HBAR';
export const short = (value: string) => value.length > 20 ? value.slice(0, 10) + '…' + value.slice(-6) : value;
export const stateLabel = (state: OperationView['state']) => ({
  quoted: 'Awaiting wallet', awaiting_confirmation: 'Awaiting network', queued: 'Paid · queued',
  running: 'Research in progress', delivered: 'Delivered', retryable: 'Retry available', denied: 'Denied',
  approval_required: 'Awaiting your approval', approved: 'Approved · awaiting wallet', executed: 'Executed',
})[state];

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch('/api/' + path, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, result.message ?? 'The request could not be completed.');
  return result as T;
}

function walletClient() {
  const provider = (window as Window & { ethereum?: EIP1193Provider }).ethereum;
  if (!provider) throw new Error('Open HiAgent with an EVM wallet such as Rabby or MetaMask.');
  return createWalletClient({ chain: hederaTestnet, transport: custom(provider) });
}

async function activeWallet() {
  const wallet = walletClient();
  const [account] = await wallet.requestAddresses();
  if (!account) throw new Error('The wallet did not return an account.');
  if (await wallet.getChainId() !== hederaTestnet.id) {
    try {
      await wallet.switchChain({ id: hederaTestnet.id });
    } catch (error) {
      const issue = error as { code?: number; cause?: { code?: number } };
      if (issue.code !== 4902 && issue.cause?.code !== 4902) throw error;
      await wallet.addChain({ chain: hederaTestnet });
      await wallet.switchChain({ id: hederaTestnet.id });
    }
  }
  if (await wallet.getChainId() !== hederaTestnet.id) throw new Error('Select Hedera Testnet in your wallet.');
  return { wallet, account: getAddress(account) };
}

export async function connect(mode: Workspace['mode']) {
  if (mode === 'simulation') {
    const result = await auth.signIn.anonymous();
    if (result.error) throw new Error(result.error.message ?? 'Could not start the simulation.');
    return;
  }
  const { wallet, account } = await activeWallet();
  const nonce = await auth.siwe.nonce();
  if (!nonce.data?.nonce) throw new Error('Could not start wallet authentication.');
  const message = createSiweMessage({
    address: account, chainId: hederaTestnet.id, domain: window.location.host, uri: window.location.origin,
    version: '1', nonce: nonce.data.nonce, expirationTime: new Date(Date.now() + 5 * 60_000),
    statement: 'Sign in to HiAgent on Hedera Testnet.',
  });
  const signature = await wallet.signMessage({ account, message });
  const result = await auth.siwe.verify({ message, signature });
  if (result.error) throw new Error(result.error.message ?? 'Wallet sign-in failed.');
}

export async function send(operation: OperationView): Promise<Hash> {
  const { wallet, account } = await activeWallet();
  if (account.toLowerCase() !== operation.payer.toLowerCase()) throw new Error('Select the wallet that created this operation.');
  return wallet.sendTransaction({
    account, chain: hederaTestnet, to: operation.recipient as Address,
    value: BigInt(operation.amount) * 10_000_000_000n,
    ...(operation.calldata !== '0x' ? { data: operation.calldata as Hex } : {}),
  });
}

export async function disconnect() {
  const result = await auth.signOut();
  if (result.error) throw new Error(result.error.message ?? 'Sign-out failed.');
}
