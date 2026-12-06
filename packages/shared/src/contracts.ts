import { z } from 'zod';

export const NetworkSchema = z.enum(['hedera-testnet', 'sepolia', 'offchain']);
export type Network = z.infer<typeof NetworkSchema>;

export const AssetSchema = z.enum(['HBAR', 'ETH', 'USD_OFFCHAIN']);
export type Asset = z.infer<typeof AssetSchema>;

export const AgentRoleSchema = z.enum(['research', 'data', 'treasury']);
export type AgentRole = z.infer<typeof AgentRoleSchema>;

export const EnsStatusSchema = z.enum(['resolving', 'verified', 'unavailable']);
export type EnsStatus = z.infer<typeof EnsStatusSchema>;

export const AgentDescriptorSchema = z.object({
  id: z.string(),
  ensName: z.string(),
  displayName: z.string(),
  role: AgentRoleSchema,
  capability: z.string(),
  endpoint: z.string(),
  ownerAddress: z.string(),
  paymentNetwork: NetworkSchema,
  paymentRecipient: z.string(),
  servicePriceUnits: z.string(), // integer base units as string (tinybars for HBAR)
  remainingBudgetUnits: z.string(),
  ensStatus: EnsStatusSchema,
  recordVersion: z.string(),
  resolutionChain: z.string(),
  availability: z.enum(['available', 'busy', 'paused']).default('available'),
  serviceOffer: z.string().default('Aave V3 DeFi Risk Report · 24.00 HBAR'),
  ensipStandards: z.array(z.string()).default(['ENSIP-25', 'ENSIP-26', 'ENSIP-28', 'ENSIP-31']),
  lastActivityAt: z.string(),
  isSample: z.boolean().default(false)
});
export type AgentDescriptor = z.infer<typeof AgentDescriptorSchema>;

export const SurvivalDecisionSchema = z.enum(['ACCEPT', 'REQUOTE', 'REFUSE', 'PAUSE']);
export type SurvivalDecision = z.infer<typeof SurvivalDecisionSchema>;

export const SmartQuoteBreakdownSchema = z.object({
  dataCostUnits: z.string(),
  computeCostUnits: z.string(),
  inferenceCostUnits: z.string(),
  networkFeeUnits: z.string(),
  estimatedCostUnits: z.string(),
  maxAllowedCostUnits: z.string(),
  minMarginPct: z.number(),
  expectedMarginPct: z.number(),
  recommendedPriceUnits: z.string(),
  policyVersion: z.string(),
  survivalDecision: SurvivalDecisionSchema,
  decisionReason: z.string(),
  dataFreshnessSec: z.number()
});
export type SmartQuoteBreakdown = z.infer<typeof SmartQuoteBreakdownSchema>;

export const SurvivalMetricsSchema = z.object({
  availableBalanceUnits: z.string(),
  reservedFundsUnits: z.string(),
  minOperatingReserveUnits: z.string(),
  remainingBudgetUnits: z.string(),
  minAcceptableMarginPct: z.number(),
  totalRevenueUnits: z.string(),
  totalActualCostUnits: z.string(),
  operatingResultUnits: z.string(),
  estimatedRunwayJobs: z.number().nullable(),
  status: SurvivalDecisionSchema
});
export type SurvivalMetrics = z.infer<typeof SurvivalMetricsSchema>;

export const QuoteSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  network: NetworkSchema,
  asset: AssetSchema,
  amountUnits: z.string(),
  recipient: z.string(),
  expiresAt: z.string(),
  fxRateUsd: z.string().nullable(),
  fxTimestamp: z.string().nullable(),
  breakdown: SmartQuoteBreakdownSchema.optional()
});
export type Quote = z.infer<typeof QuoteSchema>;

export const JobStatusSchema = z.enum([
  'quoted',
  'payment_pending',
  'payment_verified',
  'acquiring_data',
  'researching',
  'completed',
  'failed'
]);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const JobSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  status: JobStatusSchema,
  requester: z.string(),
  assignedAgents: z.array(z.string()),
  quoteId: z.string(),
  paymentUnits: z.string(),
  knownCostUnits: z.string(),
  unknownCosts: z.array(
    z.object({
      label: z.string(),
      reason: z.string()
    })
  ),
  reportId: z.string().nullable(),
  isSample: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string()
});
export type Job = z.infer<typeof JobSchema>;

export const JobStageSchema = z.enum([
  'trigger',
  'research',
  'data',
  'analysis',
  'payment',
  'settle'
]);
export type JobStage = z.infer<typeof JobStageSchema>;

export const JobEventSchema = z.object({
  id: z.string(),
  cursor: z.number().int().nonnegative(),
  jobId: z.string(),
  stage: JobStageSchema,
  status: z.enum(['pending', 'running', 'completed', 'failed']),
  actor: z.string(),
  message: z.string(),
  durationMs: z.number().int().nonnegative().nullable(),
  metadata: z.record(z.unknown()).default({}),
  createdAt: z.string()
});
export type JobEvent = z.infer<typeof JobEventSchema>;

export const LedgerDirectionSchema = z.enum(['in', 'out', 'hold']);
export type LedgerDirection = z.infer<typeof LedgerDirectionSchema>;

export const LedgerEntrySchema = z.object({
  id: z.string(),
  jobId: z.string().nullable(),
  network: NetworkSchema,
  asset: AssetSchema,
  direction: LedgerDirectionSchema,
  amountUnits: z.string(),
  txId: z.string().nullable(),
  status: z.enum(['pending', 'confirmed', 'failed']),
  description: z.string(),
  explorerUrl: z.string().nullable(),
  isSample: z.boolean().default(false),
  createdAt: z.string()
});
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

export const PolicyVerdictSchema = z.enum(['ALLOW', 'DENY']);
export type PolicyVerdict = z.infer<typeof PolicyVerdictSchema>;

export const PolicyDecisionSchema = z.object({
  id: z.string(),
  jobId: z.string().nullable(),
  actor: z.string(),
  network: NetworkSchema,
  action: z.string(),
  target: z.string(),
  amountUnits: z.string(),
  limitUnits: z.string(),
  verdict: PolicyVerdictSchema,
  reason: z.string(),
  policyVersion: z.string(),
  roles: z.array(z.string()),
  proofType: z.enum(['preflight', 'onchain_bloxchain', 'hedera_mirror', 'sample']),
  txId: z.string().nullable(),
  explorerUrl: z.string().nullable(),
  checks: z.array(
    z.object({
      name: z.string(),
      passed: z.boolean(),
      detail: z.string()
    })
  ),
  isSample: z.boolean().default(false),
  createdAt: z.string()
});
export type PolicyDecision = z.infer<typeof PolicyDecisionSchema>;

export const ReportSourceSchema = z.object({
  name: z.string(),
  url: z.string(),
  snapshotAt: z.string(),
  summary: z.string()
});

export const ReportDocumentSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  title: z.string(),
  protocol: z.string(),
  summary: z.string(),
  metrics: z.object({
    tvlUsd: z.string(),
    totalBorrowedUsd: z.string(),
    utilizationPct: z.string(),
    ethSupplyApyPct: z.string(),
    usdcBorrowApyPct: z.string(),
    riskScore: z.string()
  }),
  limitations: z.array(z.string()),
  sources: z.array(ReportSourceSchema),
  markdown: z.string(),
  reportHash: z.string(),
  docsmintExportStatus: z.enum(['pending', 'exported', 'failed']),
  snapshotAt: z.string()
});
export type ReportDocument = z.infer<typeof ReportDocumentSchema>;

export const JobReceiptSchema = z.object({
  receiptId: z.string(),
  jobId: z.string(),
  reportHash: z.string(),
  network: NetworkSchema,
  asset: AssetSchema,
  paymentTxId: z.string().nullable(),
  revenueUnits: z.string(),
  knownCostUnits: z.string(),
  netUnits: z.string(),
  unknownCosts: z.array(
    z.object({
      label: z.string(),
      reason: z.string()
    })
  ),
  costBreakdown: z.array(
    z.object({
      item: z.string(),
      actor: z.string(),
      amountUnits: z.string(),
      asset: AssetSchema
    })
  ),
  policyDecisionId: z.string().nullable(),
  sources: z.array(ReportSourceSchema),
  explorerLinks: z.array(
    z.object({
      label: z.string(),
      url: z.string()
    })
  ),
  isSample: z.boolean().default(false),
  generatedAt: z.string()
});
export type JobReceipt = z.infer<typeof JobReceiptSchema>;

export const CreateJobRequestSchema = z.object({
  title: z.string().min(3).max(120).default('Aave V3 Risk Report'),
  requester: z.string().min(3).default('client.hiagent.eth'),
  targetEns: z.string().min(3).default('research.hiagent.eth'),
  offeredPriceHbar: z.string().optional(),
  simulatedDataCostHbar: z.string().optional()
});

export const VerifyPaymentRequestSchema = z.object({
  network: NetworkSchema.default('hedera-testnet'),
  txId: z.string().min(5),
  payerAccountId: z.string().optional()
});
