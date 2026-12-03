import { sql } from 'drizzle-orm';
import { bigint, boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

export interface Report {
  markdown: string;
  sources: { url: string; title: string }[];
  provider: 'HiAI Kit' | 'Simulation';
  kitRequestId?: string;
}

export const operations = pgTable('operations', {
  id: uuid().primaryKey(),
  owner: text().notNull(),
  kind: text({ enum: ['report', 'treasury'] }).notNull(),
  mode: text({ enum: ['simulation', 'testnet'] }).notNull(),
  state: text({ enum: ['quoted', 'awaiting_confirmation', 'queued', 'running', 'delivered', 'retryable', 'denied', 'approval_required', 'approved', 'executed'] }).notNull(),
  subject: text().notNull(),
  payer: text().notNull(),
  recipient: text().notNull(),
  amount: bigint({ mode: 'bigint' }).notNull(),
  chainId: integer('chain_id').notNull(),
  calldata: text().notNull(),
  decision: text({ enum: ['allow', 'deny'] }),
  reason: text(),
  policyLimit: bigint('policy_limit', { mode: 'bigint' }),
  floorBlock: bigint('floor_block', { mode: 'bigint' }),
  pendingHash: text('pending_hash'),
  confirmedHash: text('confirmed_hash'),
  blockNumber: bigint('block_number', { mode: 'bigint' }),
  traceId: text('trace_id').notNull(),
  report: jsonb().$type<Report>(),
  error: text(),
  leaseToken: uuid('lease_token'),
  leaseUntil: timestamp('lease_until', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('operations_confirmed_hash').on(table.chainId, table.confirmedHash),
  uniqueIndex('operations_active_report').on(table.mode, table.payer)
    .where(sql`kind = 'report' and state in ('quoted', 'awaiting_confirmation')`),
  uniqueIndex('operations_active_treasury').on(table.mode, table.payer)
    .where(sql`kind = 'treasury' and state in ('approved', 'awaiting_confirmation')`),
  index('operations_owner_mode').on(table.owner, table.mode, table.createdAt),
  index('operations_worker').on(table.mode, table.state, table.leaseUntil),
  check('operations_positive_amount', sql`${table.amount} > 0`),
]);

export const walletAddress = pgTable('walletAddress', {
  id: text().primaryKey(),
  userId: text().notNull(),
  address: text().notNull(),
  chainId: integer().notNull(),
  isPrimary: boolean(),
});

export type Operation = typeof operations.$inferSelect;
export type OperationState = Operation['state'];
