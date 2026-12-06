import type {
  AgentDescriptor,
  Job,
  JobEvent,
  JobReceipt,
  LedgerEntry,
  PolicyDecision,
  Quote,
  ReportDocument,
  SmartQuoteBreakdown,
  SurvivalMetrics
} from '@hiagent/shared';

export const API_BASE =
  (import.meta.env.PUBLIC_API_URL as string | undefined) || (import.meta.env.DEV ? 'http://localhost:3001' : '/api');

const TOKEN_STORAGE_KEY = 'hiagent_operator_token';

export function getOperatorToken(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setOperatorToken(token: string) {
  if (typeof window === 'undefined') return;
  if (token.trim()) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getOperatorToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    signal: init?.signal ?? (init?.method && init.method !== 'GET' ? undefined : AbortSignal.timeout(10000)),
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Operator-Token': token } : {}),
      ...(init?.headers ?? {})
    }
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getAgents: () => request<{ agents: AgentDescriptor[] }>('/agents'),
  resolveAgentEns: (ensName: string) =>
    request<{ resolution: Record<string, unknown>; agent: AgentDescriptor | null }>(
      `/agents/${encodeURIComponent(ensName)}/resolve`,
      { method: 'POST' }
    ),
  getJobs: () => request<{ jobs: Job[] }>('/jobs'),
  getJob: (id: string) =>
    request<{
      job: Job;
      quote: Quote | null;
      report: ReportDocument | null;
      events: JobEvent[];
    }>(`/jobs/${encodeURIComponent(id)}`),
  createJob: (payload: {
    title: string;
    requester: string;
    targetEns: string;
    offeredPriceHbar?: string;
    simulatedDataCostHbar?: string;
  }) =>
    request<{ job: Job; quote: Quote }>('/jobs', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getSurvival: () => request<{ survival: SurvivalMetrics }>('/survival'),
  simulateQuote: (payload: {
    offeredPriceHbar?: string;
    dataCostHbar?: string;
    computeCostHbar?: string;
    maxBudgetHbar?: string;
    minReserveHbar?: string;
    minMarginPct?: number;
  }) =>
    request<{ simulation: boolean; breakdown: SmartQuoteBreakdown }>('/quotes/simulate', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getPublicVerify: (jobId: string) =>
    request<{
      publicVerification: boolean;
      job: Job;
      quote: Quote | null;
      receipt: JobReceipt;
      reportMeta: {
        id: string;
        reportHash: string;
        snapshotAt: string;
        sources: Array<{ name: string; url: string; snapshotAt: string; summary: string }>;
        limitations: string[];
        markdown: string;
      } | null;
      trustBoundaries: {
        onChainVerified: string[];
        serviceAttested: string[];
        estimatedOnly: string[];
      };
    }>(`/jobs/${encodeURIComponent(jobId)}/verify`),
  updateAgentOffer: (
    ensName: string,
    payload: {
      servicePriceUnits?: string;
      availability?: 'available' | 'busy' | 'paused';
      serviceOffer?: string;
      ownerAddress?: string;
    }
  ) =>
    request<{ updated: boolean; agent: AgentDescriptor }>(
      `/agents/${encodeURIComponent(ensName)}/offer`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload)
      }
    ),
  verifyPayment: (jobId: string, txId: string) =>
    request<{ verified: boolean; job: Job }>(
      `/jobs/${encodeURIComponent(jobId)}/payment/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ network: 'hedera-testnet', txId })
      }
    ),
  getReceipt: (jobId: string) =>
    request<{ receipt: JobReceipt }>(`/jobs/${encodeURIComponent(jobId)}/receipt`),
  getTreasury: () =>
    request<{
      hedera: {
        network: string;
        accountId: string;
        availableUnits: string;
        holdsUnits: string;
        revenueUnits: string;
        costUnits: string;
        netUnits: string;
        quoteUsd: string;
        quoteFreshnessSec: number;
      };
      sepolia: {
        network: string;
        ensName: string;
        address: string;
        balanceWei: string;
        quoteUsd: string;
        quoteFreshnessSec: number;
      };
      ledger: LedgerEntry[];
      decisions: PolicyDecision[];
    }>('/treasury'),
  evaluatePolicy: (payload: {
    jobId?: string | null;
    target: string;
    amountUnits: string;
    role?: 'Owner' | 'Approver' | 'Executor';
    quoteFreshnessSec?: number;
  }) =>
    request<{ decision: PolicyDecision }>('/treasury/evaluate', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  executeTreasuryDeFi: (payload: {
    jobId?: string | null;
    target?: string;
    amountUnits?: string;
  }) =>
    request<{
      executed: boolean;
      decision: PolicyDecision;
      execution?: {
        target: string;
        amountTinybars: string;
        beforeBalanceTinybars: string;
        afterBalanceTinybars: string;
        txId: string | null;
        explorerUrl: string | null;
        reason?: string;
      };
      error?: string;
    }>('/treasury/execute', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getGovernance: () =>
    request<{
      roles: Array<{ role: string; scope: string }>;
      policies: Array<{
        id: string;
        name: string;
        version: string;
        network: string;
        maxPerJobHbar: string;
        quoteFreshnessMaxSec: number;
        allowlist: string[];
      }>;
      decisions: PolicyDecision[];
    }>('/governance')
};

export function subscribeJobEvents(
  jobId: string,
  onEvent: (evt: JobEvent) => void,
  afterCursor = 0
): () => void {
  const url = `${API_BASE}/jobs/${encodeURIComponent(jobId)}/events?after=${afterCursor}`;
  const source = new EventSource(url);
  source.addEventListener('job_event', (e) => {
    try {
      const parsed = JSON.parse((e as MessageEvent).data) as JobEvent;
      onEvent(parsed);
    } catch {
      // ignore malformed frame
    }
  });
  return () => source.close();
}
