import {
  hbarToTinybar,
  parseUnits,
  type Network,
  type PolicyDecision
} from '@hiagent/shared';

export interface PolicyEvaluationInput {
  jobId: string | null;
  actor: string;
  network: Network;
  action: string;
  target: string;
  amountUnits: string;
  role: 'Owner' | 'Approver' | 'Executor';
  quoteFreshnessSec: number;
  reserveFloorUnits?: string;
  availableBalanceUnits?: string;
}

const DEFAULT_ALLOWLIST = new Set([
  'treasury.hiagent.eth',
  'research.hiagent.eth',
  'data.hiagent.eth',
  process.env.SAUCERSWAP_ROUTER_ID || '0.0.19264',
  process.env.HEDERA_TREASURY_ACCOUNT_ID || '0.0.1234567'
]);

const MAX_SETTLEMENT_HBAR_UNITS = hbarToTinybar('50.00');
const MAX_QUOTE_AGE_SEC = 60;

/**
 * Deterministic Policy Engine.
 * Evaluates role, allowlist, per-job limit, quote freshness, and reserve floor
 * before any signer or DeFi executor can act.
 */
export function evaluatePolicy(input: PolicyEvaluationInput): PolicyDecision {
  const checks: PolicyDecision['checks'] = [];

  const roleOk = input.role === 'Executor' || input.role === 'Approver';
  checks.push({
    name: `Role: ${input.role}`,
    passed: roleOk,
    detail: roleOk ? 'Authorized governance role' : `Role ${input.role} cannot execute`
  });

  const targetOk = DEFAULT_ALLOWLIST.has(input.target);
  checks.push({
    name: 'Target Allowlist',
    passed: targetOk,
    detail: targetOk
      ? `${input.target} is in governed allowlist`
      : `${input.target} not in allowlist`
  });

  const amount = parseUnits(input.amountUnits);
  const limit = parseUnits(MAX_SETTLEMENT_HBAR_UNITS);
  const limitOk = amount >= 0n && amount <= limit;
  checks.push({
    name: 'Per-Job Limit',
    passed: limitOk,
    detail: limitOk
      ? `Amount within <= 50.00 HBAR per-job limit`
      : `Amount exceeds 50.00 HBAR per-job limit`
  });

  const freshnessOk = input.quoteFreshnessSec <= MAX_QUOTE_AGE_SEC;
  checks.push({
    name: 'Quote Freshness',
    passed: freshnessOk,
    detail: freshnessOk
      ? `${input.quoteFreshnessSec}s <= ${MAX_QUOTE_AGE_SEC}s`
      : `Stale quote (${input.quoteFreshnessSec}s > ${MAX_QUOTE_AGE_SEC}s)`
  });

  if (input.reserveFloorUnits && input.availableBalanceUnits) {
    const after = parseUnits(input.availableBalanceUnits) - amount;
    const floor = parseUnits(input.reserveFloorUnits);
    const floorOk = after >= floor;
    checks.push({
      name: 'Reserve Floor',
      passed: floorOk,
      detail: floorOk
        ? 'Post-action balance remains above reserve floor'
        : 'Action would breach treasury reserve floor'
    });
  }

  const allPassed = checks.every((c) => c.passed);
  const failedReasons = checks.filter((c) => !c.passed).map((c) => c.detail);

  return {
    id: `EV-${Date.now()}`,
    jobId: input.jobId,
    actor: input.actor,
    network: input.network,
    action: input.action,
    target: input.target,
    amountUnits: input.amountUnits,
    limitUnits: MAX_SETTLEMENT_HBAR_UNITS,
    verdict: allPassed ? 'ALLOW' : 'DENY',
    reason: allPassed
      ? 'All deterministic policy checks passed.'
      : `Preflight failure: ${failedReasons.join('; ')}`,
    policyVersion: 'v1.2.0',
    roles: [input.role, 'Policy'],
    proofType: 'preflight',
    txId: null,
    explorerUrl: null,
    checks,
    isSample: false,
    createdAt: new Date().toISOString()
  };
}
