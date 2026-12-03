import { createHash, randomUUID } from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { HASHSCAN, HEDERA_CHAIN_ID } from './chain';
import type { Config } from './config';
import type { Database } from './db';
import { createTraceId } from './observe';
import { operations, type Operation, type OperationState, type Report } from './schema';

export function view(row: Operation) {
  return {
    id: row.id, kind: row.kind, mode: row.mode, state: row.state, subject: row.subject,
    payer: row.payer, recipient: row.recipient, amount: row.amount.toString(),
    chainId: row.chainId, calldata: row.calldata, decision: row.decision, reason: row.reason,
    policyLimit: row.policyLimit?.toString() ?? null, pendingHash: row.pendingHash,
    receipt: row.confirmedHash ? {
      hash: row.confirmedHash,
      block: row.blockNumber?.toString() ?? null,
      explorer: row.mode === 'testnet' ? HASHSCAN + row.confirmedHash : null,
    } : null,
    traceId: row.traceId, report: row.report, error: row.error,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
  };
}

export type OperationView = ReturnType<typeof view>;

export function createStore(db: Database, config: Config) {
  const mode = config.HIAGENT_MODE;
  const modeScope = eq(operations.mode, mode);
  const ownerScope = (owner: string) => and(modeScope, eq(operations.owner, owner));
  const pending = inArray(operations.state, ['quoted', 'awaiting_confirmation']);

  async function get(owner: string, id: string) {
    return (await db.select().from(operations).where(and(ownerScope(owner), eq(operations.id, id))).limit(1))[0];
  }

  return {
    get,
    async list(owner: string) {
      return db.select().from(operations).where(ownerScope(owner)).orderBy(desc(operations.createdAt)).limit(100);
    },
    async activeReport(owner: string, payer: string) {
      return (await db.select().from(operations).where(and(ownerScope(owner), eq(operations.payer, payer), eq(operations.kind, 'report'), pending)).limit(1))[0];
    },
    async put(owner: string, input: Pick<Operation, 'id' | 'kind' | 'state' | 'subject' | 'payer' | 'recipient' | 'amount' | 'calldata' | 'floorBlock'> & Partial<Pick<Operation, 'decision' | 'reason' | 'policyLimit'>>) {
      const [row] = await db.insert(operations).values({ ...input, owner, mode, chainId: HEDERA_CHAIN_ID, traceId: createTraceId() }).onConflictDoNothing().returning();
      return row ?? get(owner, input.id);
    },
    async stage(row: Operation, hash: string) {
      const [updated] = await db.update(operations).set({ state: 'awaiting_confirmation', pendingHash: hash, updatedAt: new Date(), error: null })
        .where(and(eq(operations.id, row.id), inArray(operations.state, ['quoted', 'approved', 'awaiting_confirmation']),
          or(isNull(operations.pendingHash), eq(operations.pendingHash, hash)))).returning();
      return updated;
    },
    async verificationFailed(row: Operation, hash: string, error: string) {
      await db.update(operations).set({
        state: row.kind === 'report' ? 'quoted' : 'approved',
        pendingHash: null, error, updatedAt: new Date(),
      }).where(and(eq(operations.id, row.id), eq(operations.state, 'awaiting_confirmation'), eq(operations.pendingHash, hash)));
    },
    async confirm(row: Operation, hash: string, block: bigint) {
      const [updated] = await db.update(operations).set({
        state: row.kind === 'report' ? 'queued' : 'executed',
        pendingHash: null, confirmedHash: hash, blockNumber: block, error: null, updatedAt: new Date(),
      }).where(and(eq(operations.id, row.id), eq(operations.state, 'awaiting_confirmation'), eq(operations.pendingHash, hash))).returning();
      return updated;
    },
    async consumed(hash: string) {
      return (await db.select({ id: operations.id }).from(operations)
        .where(and(eq(operations.chainId, HEDERA_CHAIN_ID), eq(operations.confirmedHash, hash))).limit(1))[0]?.id;
    },
    async approve(row: Operation, floorBlock: bigint) {
      return (await db.update(operations).set({ state: 'approved', floorBlock, updatedAt: new Date() })
        .where(and(eq(operations.id, row.id), eq(operations.state, 'approval_required'), eq(operations.decision, 'allow'))).returning())[0];
    },
    async retry(row: Operation) {
      return (await db.update(operations).set({ state: 'queued', error: null, updatedAt: new Date() })
        .where(and(eq(operations.id, row.id), eq(operations.state, 'retryable'))).returning())[0];
    },
    async pending() {
      return db.select().from(operations).where(and(modeScope, eq(operations.state, 'awaiting_confirmation')))
        .orderBy(asc(operations.updatedAt)).limit(20);
    },
    async touchPending(row: Operation) {
      await db.update(operations).set({ updatedAt: new Date() })
        .where(and(eq(operations.id, row.id), eq(operations.state, 'awaiting_confirmation')));
    },
    async claim() {
      return db.transaction(async (tx) => {
        const [row] = await tx.select().from(operations).where(and(modeScope, eq(operations.kind, 'report'),
          or(eq(operations.state, 'queued'), and(eq(operations.state, 'running'), lt(operations.leaseUntil, new Date())))))
          .orderBy(asc(operations.updatedAt)).limit(1).for('update', { skipLocked: true });
        if (!row) return null;
        return (await tx.update(operations).set({
          state: 'running', leaseToken: randomUUID(), leaseUntil: new Date(Date.now() + 150_000), updatedAt: new Date(),
        }).where(eq(operations.id, row.id)).returning())[0];
      });
    },
    async finish(row: Operation, state: Extract<OperationState, 'retryable' | 'delivered'>, report: Report | null, error: string | null) {
      if (!row.leaseToken) throw new Error('Worker lease is missing');
      await db.update(operations).set({ state, report, error, leaseToken: null, leaseUntil: null, updatedAt: new Date() })
        .where(and(eq(operations.id, row.id), eq(operations.state, 'running'), eq(operations.leaseToken, row.leaseToken)));
    },
    async simulationSpend(owner: string) {
      const [row] = await db.select({ total: sql<string>`coalesce(sum(${operations.amount}), 0)::text` }).from(operations)
        .where(and(ownerScope(owner), inArray(operations.state, ['queued', 'running', 'delivered', 'retryable', 'executed'])));
      return BigInt(row.total);
    },
  };
}

export function simulationHash(id: string) {
  return ('0x' + createHash('sha256').update('hiagent-simulation:' + id).digest('hex')) as `0x${string}`;
}

export type Store = ReturnType<typeof createStore>;
