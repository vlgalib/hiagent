import {
  formatTinybarToHbar,
  hbarToTinybar,
  parseUnits,
  type SmartQuoteBreakdown,
  type SurvivalDecision,
  type SurvivalMetrics
} from '@hiagent/shared';
import { store } from '../store/store';

export interface SmartQuoteInput {
  offeredPriceHbar?: string;
  dataCostHbar?: string;
  computeCostHbar?: string;
  inferenceCostHbar?: string;
  networkFeeHbar?: string;
  maxBudgetHbar?: string;
  minReserveHbar?: string;
  minMarginPct?: number;
  dataFreshnessSec?: number;
}

const DEFAULT_MIN_RESERVE_UNITS = hbarToTinybar('100.00');
const DEFAULT_MAX_JOB_COST_UNITS = hbarToTinybar('25.00');
const DEFAULT_MIN_MARGIN_PCT = 25;

/**
 * Deterministic Smart Quote & Agent Survival Engine.
 * Evaluates unit economics, reserve floor, max budget, and minimum acceptable margin
 * before allowing a job to be quoted or accepted.
 */
export function evaluateSmartQuote(input: SmartQuoteInput = {}): SmartQuoteBreakdown {
  const summary = store.getTreasurySummary();
  const availableUnits = parseUnits(summary.hedera.availableUnits);
  const minReserveUnits = parseUnits(
    input.minReserveHbar ? hbarToTinybar(input.minReserveHbar) : DEFAULT_MIN_RESERVE_UNITS
  );
  const maxAllowedCostUnits = parseUnits(
    input.maxBudgetHbar ? hbarToTinybar(input.maxBudgetHbar) : DEFAULT_MAX_JOB_COST_UNITS
  );

  const dataCostUnits = parseUnits(hbarToTinybar(input.dataCostHbar ?? '2.40'));
  const computeCostUnits = parseUnits(hbarToTinybar(input.computeCostHbar ?? '3.20'));
  const inferenceCostUnits = parseUnits(hbarToTinybar(input.inferenceCostHbar ?? '0.60'));
  const networkFeeUnits = parseUnits(hbarToTinybar(input.networkFeeHbar ?? '0.20'));

  const estimatedCostUnits =
    dataCostUnits + computeCostUnits + inferenceCostUnits + networkFeeUnits;

  const minMarginPct = input.minMarginPct ?? DEFAULT_MIN_MARGIN_PCT;
  // Minimum viable price = ceil(cost / (1 - minMargin)) in integer tinybars
  const denom = BigInt(Math.max(1, 100 - minMarginPct));
  const recommendedPriceUnits = (estimatedCostUnits * 100n + denom - 1n) / denom;

  const offeredPriceUnits = input.offeredPriceHbar
    ? parseUnits(hbarToTinybar(input.offeredPriceHbar))
    : recommendedPriceUnits > parseUnits(hbarToTinybar('24.00'))
      ? recommendedPriceUnits
      : parseUnits(hbarToTinybar('24.00'));

  const expectedMarginPct =
    offeredPriceUnits > 0n
      ? Number(((offeredPriceUnits - estimatedCostUnits) * 10000n) / offeredPriceUnits) / 100
      : -100;

  const dataFreshnessSec = input.dataFreshnessSec ?? 12;

  let survivalDecision: SurvivalDecision = 'ACCEPT';
  let decisionReason = `Economically viable: est. cost ${formatTinybarToHbar(estimatedCostUnits.toString())} HBAR, margin ${expectedMarginPct.toFixed(1)}% >= ${minMarginPct}% floor.`;

  if (availableUnits - estimatedCostUnits < minReserveUnits) {
    survivalDecision = 'PAUSE';
    decisionReason = `PAUSE: executing job (${formatTinybarToHbar(estimatedCostUnits.toString())} HBAR) would breach minimum operating reserve (${formatTinybarToHbar(minReserveUnits.toString())} HBAR).`;
  } else if (estimatedCostUnits > maxAllowedCostUnits) {
    survivalDecision = 'REFUSE';
    decisionReason = `REFUSE: estimated cost ${formatTinybarToHbar(estimatedCostUnits.toString())} HBAR exceeds max per-job cost budget (${formatTinybarToHbar(maxAllowedCostUnits.toString())} HBAR).`;
  } else if (offeredPriceUnits < recommendedPriceUnits || expectedMarginPct < minMarginPct) {
    survivalDecision = 'REQUOTE';
    decisionReason = `REQUOTE: offered ${formatTinybarToHbar(offeredPriceUnits.toString())} HBAR yields ${expectedMarginPct.toFixed(1)}% margin (< ${minMarginPct}% min). Minimum viable price is ${formatTinybarToHbar(recommendedPriceUnits.toString())} HBAR.`;
  }

  return {
    dataCostUnits: dataCostUnits.toString(),
    computeCostUnits: computeCostUnits.toString(),
    inferenceCostUnits: inferenceCostUnits.toString(),
    networkFeeUnits: networkFeeUnits.toString(),
    estimatedCostUnits: estimatedCostUnits.toString(),
    maxAllowedCostUnits: maxAllowedCostUnits.toString(),
    minMarginPct,
    expectedMarginPct,
    recommendedPriceUnits: recommendedPriceUnits.toString(),
    policyVersion: 'v1.3.0-survival',
    survivalDecision,
    decisionReason,
    dataFreshnessSec
  };
}

export function getSurvivalMetrics(): SurvivalMetrics {
  const summary = store.getTreasurySummary();
  const available = parseUnits(summary.hedera.availableUnits);
  const minReserve = parseUnits(DEFAULT_MIN_RESERVE_UNITS);
  const reserved = parseUnits(summary.hedera.holdsUnits);
  const remainingBudget = available > minReserve ? available - minReserve - reserved : 0n;

  const avgCostPerJob = parseUnits(hbarToTinybar('6.40'));
  const estimatedRunwayJobs =
    avgCostPerJob > 0n ? Number(remainingBudget / avgCostPerJob) : null;

  const status: SurvivalDecision = available <= minReserve ? 'PAUSE' : 'ACCEPT';

  return {
    availableBalanceUnits: available.toString(),
    reservedFundsUnits: reserved.toString(),
    minOperatingReserveUnits: minReserve.toString(),
    remainingBudgetUnits: remainingBudget.toString(),
    minAcceptableMarginPct: DEFAULT_MIN_MARGIN_PCT,
    totalRevenueUnits: summary.hedera.revenueUnits,
    totalActualCostUnits: summary.hedera.costUnits,
    operatingResultUnits: summary.hedera.netUnits,
    estimatedRunwayJobs,
    status
  };
}
