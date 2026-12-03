import type { Address, Hash } from 'viem';
import { HEDERA_CHAIN_ID, SIMULATION_RECIPIENT, type Chain } from './chain';
import type { Config } from './config';
import { observed } from './observe';
import { evaluatePolicy } from './policy';
import { research, subjects } from './research';
import type { Operation } from './schema';
import { simulationHash, type Store } from './store';

export class OperationError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

function duplicate(error: unknown) {
  const issue = error as { code?: string; cause?: { code?: string } } | undefined;
  return issue?.code === '23505' || issue?.cause?.code === '23505';
}

export function createService(config: Config, store: Store, chain: Chain, executeResearch = research) {
  const simulation = config.HIAGENT_MODE === 'simulation';
  const need = (condition: unknown, status: number, message: string) => {
    if (!condition) throw new OperationError(status, message);
  };

  async function get(owner: string, id: string) {
    const row = await store.get(owner, id);
    if (!row) throw new OperationError(404, 'Operation not found.');
    return row;
  }

  async function verify(row: Operation, hash: Hash) {
    return observed(config, row.traceId, row.id, row.kind === 'report' ? 'payment.verify' : 'treasury.verify', async () => {
      const consumed = await store.consumed(hash);
      if (consumed && consumed !== row.id) {
        await store.verificationFailed(row, hash, 'This transaction has already been used.');
        throw new OperationError(409, 'This transaction has already been used.');
      }
      const result = simulation ? { kind: 'confirmed', block: 2n } as const : await chain.verify(hash, row);
      if (result.kind === 'pending') {
        await store.touchPending(row);
        return;
      }
      if (result.kind === 'invalid') {
        await store.verificationFailed(row, hash, result.reason);
        throw new OperationError(422, result.reason);
      }
      try {
        await store.confirm(row, hash, result.block);
      } catch (error) {
        if (!duplicate(error)) throw error;
        await store.verificationFailed(row, hash, 'This transaction has already been used.');
        throw new OperationError(409, 'This transaction has already been used.');
      }
    });
  }

  return {
    get,
    async quote(owner: string, payer: string, id: string, subject: typeof subjects[number]) {
      const existing = (await store.get(owner, id)) ?? await store.activeReport(owner, payer);
      if (existing) {
        if (existing.kind !== 'report') throw new OperationError(409, 'Request key is already in use.');
        return existing;
      }
      const identity = await chain.identity();
      if (!identity.paymentAddress || !['verified', 'simulation'].includes(identity.status))
        throw new OperationError(503, 'The ENS payment binding is unavailable. Try again once the identity is verified.');
      const floorBlock = await chain.block();
      const row = await store.put(owner, {
        id, kind: 'report', state: 'quoted', subject, payer, recipient: identity.paymentAddress,
        amount: config.REPORT_PRICE_TINYBAR, calldata: '0x', floorBlock,
      }) ?? await store.activeReport(owner, payer);
      if (!row || row.kind !== 'report') throw new OperationError(409, 'An active quote already exists for this wallet.');
      await observed(config, row.traceId, row.id, 'order.quoted', async () => {});
      return row;
    },
    async propose(owner: string, payer: string, id: string, amount: bigint) {
      need(amount <= 9_223_372_036_854_775_807n, 400, 'Amount is too large.');
      const treasury = simulation ? payer : config.TREASURY_ACCOUNT;
      const recipient = simulation ? SIMULATION_RECIPIENT : config.TREASURY_DEFI_TARGET;
      const calldata = simulation ? '0x01020304' : config.TREASURY_DEFI_CALLDATA;
      if (!treasury || !recipient || !calldata) throw new OperationError(503, 'Treasury execution is awaiting testnet configuration.');
      need(payer === treasury, 403, 'Connect the configured treasury wallet.');
      const { decision, reason } = evaluatePolicy({
        amount, limit: config.TREASURY_LIMIT_TINYBAR, chain: HEDERA_CHAIN_ID,
        sender: payer, treasury, target: recipient, allowedTarget: recipient,
      });
      const row = await store.put(owner, {
        id, kind: 'treasury', state: decision === 'allow' ? 'approval_required' : 'denied', payer, recipient,
        amount, calldata, floorBlock: null, decision, reason, policyLimit: config.TREASURY_LIMIT_TINYBAR,
        subject: 'DeFi protocol deposit',
      });
      if (!row || row.kind !== 'treasury' || row.amount !== amount) throw new OperationError(409, 'Request key is already in use.');
      await observed(config, row.traceId, row.id, 'policy.evaluated', async () => {});
      return row;
    },
    async approve(owner: string, payer: string, id: string) {
      const row = await get(owner, id);
      need(row.payer === payer && (simulation || payer === config.TREASURY_ACCOUNT), 403, 'Connect the configured treasury wallet.');
      need(row.kind === 'treasury' && row.decision === 'allow', 409, 'Only an allowed proposal can be approved.');
      if (['approved', 'awaiting_confirmation', 'executed'].includes(row.state)) return row;
      if (!simulation) {
        need(row.amount <= config.TREASURY_LIMIT_TINYBAR && row.recipient === config.TREASURY_DEFI_TARGET && row.calldata === config.TREASURY_DEFI_CALLDATA,
          409, 'Treasury policy changed. Evaluate a new proposal.');
        need(await chain.isContract(row.recipient as Address), 409, 'The DeFi target has no contract code on Hedera Testnet.');
      }
      try {
        return await store.approve(row, await chain.block()) ?? await get(owner, id);
      } catch (error) {
        if (!duplicate(error)) throw error;
        throw new OperationError(409, 'Finish the existing approved treasury operation first.');
      }
    },
    async submit(owner: string, payer: string, id: string, suppliedHash?: Hash) {
      const row = await get(owner, id);
      need(row.payer === payer, 403, 'Connect the original signing wallet.');
      need(row.kind !== 'treasury' || row.decision === 'allow', 409, 'Policy denied this operation.');
      const hash = simulation ? simulationHash(id) : suppliedHash;
      if (!hash) throw new OperationError(400, 'A Hedera transaction hash is required.');
      if (row.confirmedHash === hash) return row;
      need(!row.confirmedHash, 409, 'A transaction is already confirmed for this operation.');
      need(['quoted', 'approved', 'awaiting_confirmation'].includes(row.state), 409, 'This operation is not ready for a transaction.');
      const staged = await store.stage(row, hash);
      if (!staged) {
        const updated = await get(owner, id);
        if (updated.confirmedHash === hash) return updated;
        throw new OperationError(409, 'A different transaction is already under review.');
      }
      try {
        await verify(staged, hash);
      } catch (error) {
        if (error instanceof OperationError) throw error;
        // The worker will revisit the durable pending hash when the RPC recovers.
        console.warn(JSON.stringify({ name: 'payment.verification_deferred', traceId: row.traceId }));
      }
      return get(owner, id);
    },
    async retry(owner: string, id: string) {
      const row = await get(owner, id);
      need(row.kind === 'report' && row.confirmedHash, 409, 'This report has no confirmed payment.');
      if (['queued', 'running', 'delivered'].includes(row.state)) return row;
      need(row.state === 'retryable', 409, 'This report is not ready to retry.');
      return await store.retry(row) ?? await get(owner, id);
    },
    async runResearch() {
      const row = await store.claim();
      if (!row) return;
      try {
        const result = await observed(config, row.traceId, row.id, 'agent.run', (traceparent) => executeResearch(config, row, traceparent));
        await observed(config, row.traceId, row.id, 'report.delivered', () => store.finish(row, 'delivered', result, null));
      } catch {
        await store.finish(row, 'retryable', null, 'The research service could not complete the report. Retry with the existing payment.');
      }
    },
    async verifyPending() {
      const rows = await store.pending();
      for (const row of rows.slice(0, 5)) {
        if (!row.pendingHash) continue;
        try {
          await verify(row, row.pendingHash as Hash);
        } catch (error) {
          if (!(error instanceof OperationError)) await store.touchPending(row);
        }
      }
    },
  };
}
