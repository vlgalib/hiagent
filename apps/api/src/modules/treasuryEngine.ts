import { hbarToTinybar } from '@hiagent/shared';
import { executeBoundedDefiAction } from '../adapters/hedera';
import { store } from '../store/store';
import { evaluatePolicy } from './budgetPolicy';
import { costLedger } from './costLedger';

export const treasuryEngine = {
  getSummary() {
    return store.getTreasurySummary();
  },

  async executeBoundedDeFi(params: {
    jobId?: string | null;
    target?: string;
    amountUnits?: string;
    quoteFreshnessSec?: number;
  }) {
    const target = params.target ?? (process.env.HEDERA_TREASURY_ACCOUNT_ID || '0.0.1234567');
    const amountUnits = params.amountUnits ?? hbarToTinybar('1.00');
    const summary = store.getTreasurySummary();

    const decision = evaluatePolicy({
      jobId: params.jobId ?? 'HA-1042',
      actor: 'treasury.hiagent.eth',
      network: 'hedera-testnet',
      action: 'Bounded testnet DeFi swap (SaucerSwap)',
      target,
      amountUnits,
      role: 'Executor',
      quoteFreshnessSec: params.quoteFreshnessSec ?? 10,
      reserveFloorUnits: hbarToTinybar('100.00'),
      availableBalanceUnits: summary.hedera.availableUnits
    });

    if (decision.verdict === 'DENY') {
      store.addDecision(decision);
      return { status: 403 as const, executed: false, decision, error: decision.reason };
    }

    const execution = await executeBoundedDefiAction({
      targetAccountId: target,
      amountTinybars: amountUnits,
      memo: `HiAgent SaucerSwap bounded swap (${params.jobId ?? 'treasury'})`
    });

    decision.txId = execution.txId;
    decision.explorerUrl = execution.explorerUrl;
    decision.proofType = execution.executed ? 'hedera_mirror' : 'preflight';
    store.addDecision(decision);

    if (execution.executed && execution.txId) {
      costLedger.record({
        id: `led-defi-${Date.now()}`,
        jobId: params.jobId ?? null,
        network: 'hedera-testnet',
        asset: 'HBAR',
        direction: 'out',
        amountUnits,
        txId: execution.txId,
        status: 'confirmed',
        description: `SaucerSwap Testnet swap (${target})`,
        explorerUrl: execution.explorerUrl,
        isSample: false,
        createdAt: new Date().toISOString()
      });
    }

    return { status: 200 as const, executed: execution.executed, decision, execution };
  }
};
