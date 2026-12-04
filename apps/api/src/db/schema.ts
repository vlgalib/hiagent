import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex
} from 'drizzle-orm/pg-core';

export const agentsTable = pgTable('agents', {
  id: text('id').primaryKey(),
  ensName: text('ens_name').notNull().unique(),
  displayName: text('display_name').notNull(),
  role: text('role').notNull(),
  capability: text('capability').notNull(),
  endpoint: text('endpoint').notNull(),
  ownerAddress: text('owner_address').notNull(),
  paymentNetwork: text('payment_network').notNull(),
  paymentRecipient: text('payment_recipient').notNull(),
  servicePriceUnits: text('service_price_units').notNull(),
  remainingBudgetUnits: text('remaining_budget_units').notNull(),
  ensStatus: text('ens_status').notNull(),
  recordVersion: text('record_version').notNull(),
  resolutionChain: text('resolution_chain').notNull(),
  lastActivityAt: timestamp('last_activity_at', { withTimezone: true }).notNull(),
  isSample: boolean('is_sample').notNull().default(false)
});

export const quotesTable = pgTable('quotes', {
  id: text('id').primaryKey(),
  jobId: text('job_id').notNull(),
  network: text('network').notNull(),
  asset: text('asset').notNull(),
  amountUnits: text('amount_units').notNull(),
  recipient: text('recipient').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  fxRateUsd: text('fx_rate_usd'),
  fxTimestamp: timestamp('fx_timestamp', { withTimezone: true })
});

export const jobsTable = pgTable('jobs', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull(),
  requester: text('requester').notNull(),
  assignedAgents: jsonb('assigned_agents').$type<string[]>().notNull(),
  quoteId: text('quote_id').notNull(),
  paymentUnits: text('payment_units').notNull(),
  knownCostUnits: text('known_cost_units').notNull(),
  unknownCosts: jsonb('unknown_costs').$type<Array<{ label: string; reason: string }>>().notNull(),
  reportId: text('report_id'),
  isSample: boolean('is_sample').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull()
});

export const jobEventsTable = pgTable(
  'job_events',
  {
    id: text('id').primaryKey(),
    cursor: integer('cursor').notNull(),
    jobId: text('job_id').notNull(),
    stage: text('stage').notNull(),
    status: text('status').notNull(),
    actor: text('actor').notNull(),
    message: text('message').notNull(),
    durationMs: integer('duration_ms'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull()
  },
  (t) => [index('job_events_job_cursor_idx').on(t.jobId, t.cursor)]
);

export const ledgerEntriesTable = pgTable(
  'ledger_entries',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id'),
    network: text('network').notNull(),
    asset: text('asset').notNull(),
    direction: text('direction').notNull(),
    amountUnits: text('amount_units').notNull(),
    txId: text('tx_id'),
    status: text('status').notNull(),
    description: text('description').notNull(),
    explorerUrl: text('explorer_url'),
    isSample: boolean('is_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull()
  },
  (t) => [uniqueIndex('ledger_network_tx_uidx').on(t.network, t.txId)]
);

export const policyDecisionsTable = pgTable('policy_decisions', {
  id: text('id').primaryKey(),
  jobId: text('job_id'),
  actor: text('actor').notNull(),
  network: text('network').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull(),
  amountUnits: text('amount_units').notNull(),
  limitUnits: text('limit_units').notNull(),
  verdict: text('verdict').notNull(),
  reason: text('reason').notNull(),
  policyVersion: text('policy_version').notNull(),
  roles: jsonb('roles').$type<string[]>().notNull(),
  proofType: text('proof_type').notNull(),
  txId: text('tx_id'),
  explorerUrl: text('explorer_url'),
  checks: jsonb('checks')
    .$type<Array<{ name: string; passed: boolean; detail: string }>>()
    .notNull(),
  isSample: boolean('is_sample').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull()
});

export const reportsTable = pgTable('reports', {
  id: text('id').primaryKey(),
  jobId: text('job_id').notNull(),
  title: text('title').notNull(),
  protocol: text('protocol').notNull(),
  summary: text('summary').notNull(),
  metrics: jsonb('metrics')
    .$type<{
      tvlUsd: string;
      totalBorrowedUsd: string;
      utilizationPct: string;
      ethSupplyApyPct: string;
      usdcBorrowApyPct: string;
      riskScore: string;
    }>()
    .notNull(),
  limitations: jsonb('limitations').$type<string[]>().notNull(),
  sources: jsonb('sources')
    .$type<Array<{ name: string; url: string; snapshotAt: string; summary: string }>>()
    .notNull(),
  markdown: text('markdown').notNull(),
  reportHash: text('report_hash').notNull(),
  docsmintExportStatus: text('docsmint_export_status').notNull(),
  snapshotAt: timestamp('snapshot_at', { withTimezone: true }).notNull()
});

export const receiptsTable = pgTable('receipts', {
  receiptId: text('receipt_id').primaryKey(),
  jobId: text('job_id').notNull().unique(),
  reportHash: text('report_hash').notNull(),
  network: text('network').notNull(),
  asset: text('asset').notNull(),
  paymentTxId: text('payment_tx_id'),
  revenueUnits: text('revenue_units').notNull(),
  knownCostUnits: text('known_cost_units').notNull(),
  netUnits: text('net_units').notNull(),
  unknownCosts: jsonb('unknown_costs').$type<Array<{ label: string; reason: string }>>().notNull(),
  costBreakdown: jsonb('cost_breakdown')
    .$type<Array<{ item: string; actor: string; amountUnits: string; asset: 'HBAR' | 'ETH' | 'USD_OFFCHAIN' }>>()
    .notNull(),
  policyDecisionId: text('policy_decision_id'),
  sources: jsonb('sources')
    .$type<Array<{ name: string; url: string; snapshotAt: string; summary: string }>>()
    .notNull(),
  explorerLinks: jsonb('explorer_links').$type<Array<{ label: string; url: string }>>().notNull(),
  isSample: boolean('is_sample').notNull().default(false),
  generatedAt: timestamp('generated_at', { withTimezone: true }).notNull()
});
