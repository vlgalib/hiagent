import { createHash } from 'node:crypto';
import {
  hbarToTinybar,
  type AgentDescriptor,
  type Job,
  type JobEvent,
  type JobReceipt,
  type LedgerEntry,
  type PolicyDecision,
  type Quote,
  type ReportDocument
} from '@hiagent/shared';

export const SEED_AGENTS: AgentDescriptor[] = [
  {
    id: 'agent-research',
    ensName: 'hiagent-demo.eth',
    displayName: 'Research Agent (ENSv2)',
    role: 'research',
    capability: 'Market & protocol research, risk analysis, reports',
    endpoint: 'https://api.hiagent.dev/agents/research',
    ownerAddress: '0xA4723ede84b83993cf4C1A5eE3e579AF39b255b6',
    paymentNetwork: 'hedera-testnet',
    paymentRecipient: '0.0.11751211',
    servicePriceUnits: hbarToTinybar('6.40'),
    remainingBudgetUnits: hbarToTinybar('168.40'),
    ensStatus: 'verified',
    recordVersion: 'v2.4.1',
    resolutionChain: 'Sepolia ENSv2',
    availability: 'available',
    serviceOffer: 'Aave V3 DeFi Risk Report · 24.00 HBAR',
    ensipStandards: ['ENSIP-25', 'ENSIP-26', 'ENSIP-28', 'ENSIP-31'],
    lastActivityAt: '2026-12-03T14:22:00.000Z',
    isSample: false
  },
  {
    id: 'agent-data',
    ensName: 'data.hiagent.eth',
    displayName: 'Data Agent',
    role: 'data',
    capability: 'Data collection, normalization, and risk metrics',
    endpoint: 'https://api.hiagent.dev/agents/data',
    ownerAddress: '0x3B2c8aD91f4E07C91a4D7e9E12',
    paymentNetwork: 'hedera-testnet',
    paymentRecipient: '0.0.1234567',
    servicePriceUnits: hbarToTinybar('2.00'),
    remainingBudgetUnits: hbarToTinybar('146.80'),
    ensStatus: 'verified',
    recordVersion: 'v2.1.0',
    resolutionChain: 'Sepolia',
    availability: 'available',
    serviceOffer: 'Aave V3 Market & Yield Bundle · 2.40 HBAR',
    ensipStandards: ['ENSIP-25', 'ENSIP-26', 'ENSIP-28'],
    lastActivityAt: '2026-12-03T14:19:00.000Z',
    isSample: true
  },
  {
    id: 'agent-treasury',
    ensName: 'treasury.hiagent.eth',
    displayName: 'Treasury Agent',
    role: 'treasury',
    capability: 'Payments, budget control, and settlement (Hedera)',
    endpoint: 'https://api.hiagent.dev/agents/treasury',
    ownerAddress: '0x8F4E91c0A22D7e4b6F19C3b7',
    paymentNetwork: 'hedera-testnet',
    paymentRecipient: '0.0.1234567',
    servicePriceUnits: hbarToTinybar('0.00'),
    remainingBudgetUnits: hbarToTinybar('482.60'),
    ensStatus: 'verified',
    recordVersion: 'v2.4.1',
    resolutionChain: 'Sepolia',
    availability: 'available',
    serviceOffer: 'Deterministic Treasury Governance & Settlement',
    ensipStandards: ['ENSIP-25', 'ENSIP-31'],
    lastActivityAt: '2026-12-03T14:23:00.000Z',
    isSample: true
  }
];

export const SEED_QUOTE: Quote = {
  id: 'quote-HA-1042',
  jobId: 'HA-1042',
  network: 'hedera-testnet',
  asset: 'HBAR',
  amountUnits: hbarToTinybar('24.00'),
  recipient: '0.0.1234567',
  expiresAt: '2026-12-03T15:00:00.000Z',
  fxRateUsd: '0.0540',
  fxTimestamp: '2026-12-03T14:12:00.000Z'
};

export const SEED_JOB: Job = {
  id: 'HA-1042',
  title: 'Aave V3 Risk Report',
  description: 'Aave V3 risk analysis and market health report for autonomous strategy planning.',
  status: 'completed',
  requester: 'research.hiagent.eth',
  assignedAgents: ['research.hiagent.eth', 'data.hiagent.eth', 'treasury.hiagent.eth'],
  quoteId: 'quote-HA-1042',
  paymentUnits: hbarToTinybar('24.00'),
  knownCostUnits: hbarToTinybar('6.40'),
  unknownCosts: [],
  reportId: 'rep_demo_ha1042_001',
  isSample: true,
  createdAt: '2026-12-03T10:02:14.000Z',
  updatedAt: '2026-12-03T10:12:08.000Z'
};

export const SEED_JOB_EVENTS: JobEvent[] = [
  {
    id: 'evt-1',
    cursor: 1,
    jobId: 'HA-1042',
    stage: 'trigger',
    status: 'completed',
    actor: 'control',
    message: 'Run HA-1042 started · Aave V3 Risk Report',
    durationMs: 123,
    metadata: { quoteId: 'quote-HA-1042' },
    createdAt: '2026-12-03T10:14:32.000Z'
  },
  {
    id: 'evt-2',
    cursor: 2,
    jobId: 'HA-1042',
    stage: 'research',
    status: 'completed',
    actor: 'research.hiagent.eth',
    message: 'Aave V3 context and risk factors resolved via ENSv2',
    durationMs: 46800,
    metadata: { ensStatus: 'verified' },
    createdAt: '2026-12-03T10:14:33.000Z'
  },
  {
    id: 'evt-3',
    cursor: 3,
    jobId: 'HA-1042',
    stage: 'data',
    status: 'completed',
    actor: 'data.hiagent.eth',
    message: 'Protocol & market data collected from DeFiLlama + Aave V3',
    durationMs: 31400,
    metadata: { costUnits: hbarToTinybar('2.40') },
    createdAt: '2026-12-03T10:15:20.000Z'
  },
  {
    id: 'evt-4',
    cursor: 4,
    jobId: 'HA-1042',
    stage: 'analysis',
    status: 'completed',
    actor: 'research.hiagent.eth',
    message: 'Aave V3 risk metrics and report generated',
    durationMs: 27600,
    metadata: { reportId: 'rep_demo_ha1042_001' },
    createdAt: '2026-12-03T10:15:51.000Z'
  },
  {
    id: 'evt-5',
    cursor: 5,
    jobId: 'HA-1042',
    stage: 'payment',
    status: 'completed',
    actor: 'treasury.hiagent.eth',
    message: '24.00 HBAR verified on Hedera testnet (sample)',
    durationMs: 6200,
    metadata: { txId: '0.0.9876543210@1748932212' },
    createdAt: '2026-12-03T10:16:18.000Z'
  },
  {
    id: 'evt-6',
    cursor: 6,
    jobId: 'HA-1042',
    stage: 'settle',
    status: 'completed',
    actor: 'treasury.hiagent.eth',
    message: 'Treasury policy evaluated: HOLD (no transfer)',
    durationMs: 410,
    metadata: { decision: 'HOLD' },
    createdAt: '2026-12-03T10:16:19.000Z'
  }
];

export const SEED_LEDGER: LedgerEntry[] = [
  {
    id: 'led-1',
    jobId: 'HA-1042',
    network: 'hedera-testnet',
    asset: 'HBAR',
    direction: 'in',
    amountUnits: hbarToTinybar('24.00'),
    txId: '0.0.9876543210@1748932212',
    status: 'confirmed',
    description: 'Payment: Aave V3 Risk Report (sample)',
    explorerUrl: 'https://hashscan.io/testnet/transaction/0.0.9876543210@1748932212',
    isSample: true,
    createdAt: '2026-12-03T12:14:09.000Z'
  },
  {
    id: 'led-2',
    jobId: 'HA-1042',
    network: 'hedera-testnet',
    asset: 'HBAR',
    direction: 'out',
    amountUnits: hbarToTinybar('6.40'),
    txId: null,
    status: 'confirmed',
    description: 'Cost: agent compute & data (report)',
    explorerUrl: null,
    isSample: true,
    createdAt: '2026-12-03T12:17:36.000Z'
  }
];

export const SEED_POLICY_DECISIONS: PolicyDecision[] = [
  {
    id: 'EV-2026-1203-0042',
    jobId: 'HA-1042',
    actor: 'treasury.hiagent.eth',
    network: 'hedera-testnet',
    action: 'Transfer to unapproved target',
    target: '0x9f3d...e7b1',
    amountUnits: hbarToTinybar('24.00'),
    limitUnits: hbarToTinybar('24.00'),
    verdict: 'DENY',
    reason: 'Preflight failure: target not in allowlist.',
    policyVersion: 'v1.2.0',
    roles: ['Executor'],
    proofType: 'preflight',
    txId: null,
    explorerUrl: null,
    checks: [
      { name: 'Role: Executor', passed: true, detail: 'Authorized executor role' },
      { name: 'Limit: <= 24.00 HBAR', passed: true, detail: '24.00 HBAR <= 24.00 HBAR' },
      { name: 'Target Allowlist', passed: false, detail: '0x9f3d...e7b1 not in allowlist' }
    ],
    isSample: true,
    createdAt: '2026-12-03T10:24:31.000Z'
  },
  {
    id: 'EV-2026-1203-0041',
    jobId: 'HA-1042',
    actor: 'treasury.hiagent.eth',
    network: 'hedera-testnet',
    action: 'Settle job payment',
    target: 'treasury.hiagent.eth',
    amountUnits: hbarToTinybar('24.00'),
    limitUnits: hbarToTinybar('50.00'),
    verdict: 'ALLOW',
    reason: 'Within per-job settlement limit (<= 50.00 HBAR); target is allowlisted.',
    policyVersion: 'v1.2.0',
    roles: ['Policy', 'Research', 'Treasury'],
    proofType: 'sample',
    txId: '0.0.9876543210@1748932212',
    explorerUrl: 'https://hashscan.io/testnet/transaction/0.0.9876543210@1748932212',
    checks: [
      { name: 'Role: Executor', passed: true, detail: 'Authorized executor role' },
      { name: 'Limit: <= 50.00 HBAR', passed: true, detail: '24.00 HBAR <= 50.00 HBAR' },
      { name: 'Target Allowlist', passed: true, detail: 'treasury.hiagent.eth allowlisted' }
    ],
    isSample: true,
    createdAt: '2026-12-03T10:23:55.000Z'
  }
];

const SEED_REPORT_MARKDOWN =
  '# Aave V3 Risk Report (HA-1042)\n\n- **TVL:** $18.42B\n- **Utilization:** 42.94%\n- **Risk Score:** Low-Medium (2.4 / 10)\n\n## Key Findings\nCollateral buffers remain above stress thresholds.';

export const SEED_REPORT: ReportDocument = {
  id: 'rep_demo_ha1042_001',
  jobId: 'HA-1042',
  title: 'Aave V3 Risk Report',
  protocol: 'Aave V3 (Ethereum Mainnet & Base)',
  summary:
    'Aave V3 liquidity remains healthy with conservative utilization across WETH and USDC reserves. No immediate de-peg or liquidation cascade detected at current oracle bounds.',
  metrics: {
    tvlUsd: '$18.42B',
    totalBorrowedUsd: '$7.91B',
    utilizationPct: '42.94%',
    ethSupplyApyPct: '2.14%',
    usdcBorrowApyPct: '5.48%',
    riskScore: 'Low-Medium (2.4 / 10)'
  },
  limitations: [
    'Sample baseline report for HA-1042 demo preview.',
    'Live runs fetch fresh DeFiLlama TVL/yields and Aave V3 parameter snapshots at execution time.'
  ],
  sources: [
    {
      name: 'Aave V3 Docs',
      url: 'https://docs.aave.com',
      snapshotAt: '2026-12-03T10:11:49.000Z',
      summary: 'Protocol design and risk parameters (LTV, liquidation threshold)'
    },
    {
      name: 'DeFiLlama',
      url: 'https://defillama.com/protocol/aave-v3',
      snapshotAt: '2026-12-03T10:11:49.000Z',
      summary: 'Aave V3 market data (TVL, volume, borrow utilization)'
    },
    {
      name: 'Gauntlet Risk Framework',
      url: 'https://gauntlet.xyz',
      snapshotAt: '2026-12-03T10:11:49.000Z',
      summary: 'Risk methodology and stress-test bounds'
    }
  ],
  markdown: SEED_REPORT_MARKDOWN,
  reportHash: 'sha256:' + createHash('sha256').update(SEED_REPORT_MARKDOWN).digest('hex'),
  docsmintExportStatus: 'exported',
  snapshotAt: '2026-12-03T10:11:49.000Z'
};

export const SEED_RECEIPT: JobReceipt = {
  receiptId: 'rcpt_HA-1042_0001',
  jobId: 'HA-1042',
  reportHash: SEED_REPORT.reportHash,
  network: 'hedera-testnet',
  asset: 'HBAR',
  paymentTxId: '0.0.9876543210@1748932212',
  revenueUnits: hbarToTinybar('24.00'),
  knownCostUnits: hbarToTinybar('6.40'),
  netUnits: hbarToTinybar('17.60'),
  unknownCosts: [],
  costBreakdown: [
    {
      item: 'Research (research.hiagent.eth)',
      actor: 'research.hiagent.eth',
      amountUnits: hbarToTinybar('3.20'),
      asset: 'HBAR'
    },
    {
      item: 'Data (data.hiagent.eth)',
      actor: 'data.hiagent.eth',
      amountUnits: hbarToTinybar('2.40'),
      asset: 'HBAR'
    },
    {
      item: 'Orchestration & Report',
      actor: 'control',
      amountUnits: hbarToTinybar('0.80'),
      asset: 'HBAR'
    }
  ],
  policyDecisionId: 'EV-2026-1203-0041',
  sources: SEED_REPORT.sources,
  explorerLinks: [
    {
      label: 'Hedera HashScan (Sample)',
      url: 'https://hashscan.io/testnet/transaction/0.0.9876543210@1748932212'
    }
  ],
  isSample: true,
  generatedAt: '2026-12-03T10:12:08.000Z'
};
