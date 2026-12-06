<script lang="ts">
  import { onMount } from 'svelte';
  import { PageHeader, StatsCard, StatusBadge } from '@hiai-gg/hiai-ui';
  import {
    formatTinybarToHbar,
    formatWeiToEth,
    hbarToTinybar,
    type LedgerEntry,
    type PolicyDecision
  } from '@hiagent/shared';
  import { api } from '$lib/api';
  import EvidenceInspector, { type EvidencePayload } from '$lib/components/EvidenceInspector.svelte';

  let loading = $state(true);
  let hedera = $state<{
    accountId: string;
    availableUnits: string;
    holdsUnits: string;
    revenueUnits: string;
    costUnits: string;
    netUnits: string;
    quoteUsd: string;
    quoteFreshnessSec: number;
  } | null>(null);
  let sepolia = $state<{
    ensName: string;
    address: string;
    balanceWei: string;
    quoteUsd: string;
    quoteFreshnessSec: number;
  } | null>(null);
  let ledger = $state<LedgerEntry[]>([]);
  let decisions = $state<PolicyDecision[]>([]);
  let networkFilter = $state<'all' | 'hedera-testnet' | 'sepolia'>('all');
  let selectedEvidence = $state<EvidencePayload | null>(null);
  let executingDefi = $state(false);
  let defiFeedback = $state<string | null>(null);

  // Economy Sandbox (SIMULATION only, zero side effects)
  let simDataCost = $state('2.40');
  let simPrice = $state('24.00');
  let simMaxBudget = $state('25.00');
  let simMinReserve = $state('100.00');
  let simMinMargin = $state(25);
  let simResult = $state<{
    survivalDecision: string;
    decisionReason: string;
    estimatedCostUnits: string;
    recommendedPriceUnits: string;
    expectedMarginPct: number;
  } | null>(null);

  async function runSandboxSimulation() {
    const res = await api.simulateQuote({
      dataCostHbar: simDataCost,
      offeredPriceHbar: simPrice,
      maxBudgetHbar: simMaxBudget,
      minReserveHbar: simMinReserve,
      minMarginPct: Number(simMinMargin)
    });
    simResult = res.breakdown;
  }

  async function runBoundedDefi(target: string) {
    executingDefi = true;
    defiFeedback = null;
    try {
      const res = await api.executeTreasuryDeFi({
        jobId: 'HA-1042',
        target,
        amountUnits: hbarToTinybar('1.00')
      });
      defiFeedback = res.execution?.reason ?? res.decision.reason;
      selectedEvidence = {
        title: `Treasury Execution · ${res.decision.id}`,
        subtitle: res.executed ? 'Executed On-Chain' : 'Preflight Checked',
        status: res.decision.verdict === 'ALLOW' ? 'completed' : 'failed',
        fields: [
          { label: 'Target', value: target, mono: true },
          { label: 'Verdict', value: res.decision.verdict },
          { label: 'Before Balance', value: res.execution ? `${formatTinybarToHbar(res.execution.beforeBalanceTinybars)} HBAR` : '—' },
          { label: 'After Balance', value: res.execution ? `${formatTinybarToHbar(res.execution.afterBalanceTinybars)} HBAR` : '—' },
          { label: 'Detail', value: defiFeedback }
        ],
        links: res.execution?.explorerUrl
          ? [{ label: 'View SaucerSwap Tx on HashScan', url: res.execution.explorerUrl }]
          : [],
        json: res
      };
      const refreshed = await api.getTreasury();
      hedera = refreshed.hedera;
      ledger = refreshed.ledger;
      decisions = refreshed.decisions;
    } catch (e) {
      defiFeedback = e instanceof Error ? e.message : 'Execution blocked';
    } finally {
      executingDefi = false;
    }
  }

  const filteredLedger = $derived(
    networkFilter === 'all' ? ledger : ledger.filter((l) => l.network === networkFilter)
  );

  function inspectLedger(entry: LedgerEntry) {
    selectedEvidence = {
      title: `Ledger · ${entry.jobId ?? entry.id}`,
      subtitle: entry.network,
      status: entry.status,
      fields: [
        { label: 'Direction', value: entry.direction.toUpperCase() },
        { label: 'Amount', value: `${formatTinybarToHbar(entry.amountUnits)} ${entry.asset}` },
        { label: 'Tx ID', value: entry.txId ?? 'Off-chain / Internal', mono: true },
        { label: 'Timestamp', value: entry.createdAt }
      ],
      links: entry.explorerUrl ? [{ label: 'View on Explorer', url: entry.explorerUrl }] : [],
      json: entry
    };
  }

  onMount(async () => {
    try {
      const res = await api.getTreasury();
      hedera = res.hedera;
      sepolia = res.sepolia;
      ledger = res.ledger;
      decisions = res.decisions;
      if (ledger[0]) inspectLedger(ledger[0]);
    } finally {
      loading = false;
    }
  });
</script>

<div class="space-y-6">
  <PageHeader
    title="Treasury"
    description="Multi-network balances in native units, cash ledger, and HOLD / DeFi decision trace"
  />

  {#if loading || !hedera || !sepolia}
    <div class="hi-card h-56 animate-pulse"></div>
  {:else}
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatsCard
        label="Available Treasury (HBAR)"
        value="{formatTinybarToHbar(hedera.availableUnits)} HBAR"
        accent="primary"
      />
      <StatsCard
        label="Revenue (HBAR)"
        value="{formatTinybarToHbar(hedera.revenueUnits)} HBAR"
        accent="success"
      />
      <StatsCard
        label="Known Cost (HBAR)"
        value="{formatTinybarToHbar(hedera.costUnits)} HBAR"
        accent="info"
      />
      <StatsCard
        label="Sepolia Reserve (ETH)"
        value="{formatWeiToEth(sepolia.balanceWei)} ETH"
        accent="violet"
      />
    </div>

    <div class="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div class="space-y-6">
        <!-- Separate Network Cards (never mixed) -->
        <div class="grid gap-4 md:grid-cols-2">
          <section class="hi-card-mint p-5 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-semibold text-white">Hedera Testnet (HBAR)</h2>
              <span class="text-[11px] text-[#2dd4bf]">Quote ${hedera.quoteUsd} · &le; {hedera.quoteFreshnessSec}s</span>
            </div>
            <div class="font-mono text-xs text-[#8b9aa0]">Account: {hedera.accountId}</div>
            <div class="text-2xl font-bold text-white">
              {formatTinybarToHbar(hedera.availableUnits)} HBAR
            </div>
            <svg viewBox="0 0 280 54" class="h-12 w-full" aria-label="Hedera Balance Trend">
              <defs>
                <linearGradient id="hbarGrad" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stop-color="#2dd4bf" stop-opacity="0.35" />
                  <stop offset="100%" stop-color="#2dd4bf" stop-opacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 44 L45 40 L90 36 L135 32 L180 20 L225 26 L280 12 L280 54 L0 54 Z"
                fill="url(#hbarGrad)"
              />
              <path
                d="M0 44 L45 40 L90 36 L135 32 L180 20 L225 26 L280 12"
                fill="none"
                stroke="#2dd4bf"
                stroke-width="2"
              />
            </svg>
            <div class="text-xs text-[#8b9aa0]">Holds: 0.00 HBAR · Policy: HOLD (no transfer)</div>
          </section>

          <section class="hi-card p-5 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-semibold text-white">Sepolia Testnet (ETH)</h2>
              <span class="text-[11px] text-[#8b9aa0]">Quote ${sepolia.quoteUsd} · &le; {sepolia.quoteFreshnessSec}s</span>
            </div>
            <div class="font-mono text-xs text-[#8b9aa0]">{sepolia.ensName} ({sepolia.address})</div>
            <div class="text-2xl font-bold text-white">
              {formatWeiToEth(sepolia.balanceWei)} ETH
            </div>
            <div class="text-xs text-[#8b9aa0]">ENS & Governance gas reserve</div>
          </section>
        </div>

        <!-- Decision Trace -->
        <section class="hi-card p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-white">Decision Trace · Quote → Policy → Decision</h2>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={executingDefi}
                onclick={() => runBoundedDefi('0.0.19264')}
                class="hi-focus rounded-lg bg-[#2dd4bf] px-3 py-1.5 text-xs font-semibold text-[#06221e] disabled:opacity-50"
              >
                {executingDefi ? 'Executing...' : 'Execute SaucerSwap (1.00 HBAR)'}
              </button>
              <button
                type="button"
                disabled={executingDefi}
                onclick={() => runBoundedDefi('0xunapproved')}
                class="hi-focus rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 disabled:opacity-50"
              >
                Test Negative Deny
              </button>
            </div>
          </div>
          {#if defiFeedback}
            <div class="rounded-lg border border-[#2dd4bf]/30 bg-[#2dd4bf]/10 px-3 py-2 text-xs text-[#c7d3d7]">
              {defiFeedback}
            </div>
          {/if}
          <div class="grid gap-3 sm:grid-cols-3 text-xs">
            <div class="rounded-lg bg-[#0e1315] p-3">
              <div class="font-semibold text-[#2dd4bf]">1. Quote</div>
              <div class="mt-1 text-[#c7d3d7]">24.00 HBAR revenue, 6.40 HBAR known cost</div>
            </div>
            <div class="rounded-lg bg-[#0e1315] p-3">
              <div class="font-semibold text-[#2dd4bf]">2. Policy</div>
              <div class="mt-1 text-[#c7d3d7]">
                {decisions[0]?.verdict ?? 'ALLOW'} · {decisions[0]?.policyVersion ?? 'v1.2.0'}
              </div>
            </div>
            <div class="rounded-lg bg-[#0e1315] p-3">
              <div class="font-semibold text-[#2dd4bf]">3. Decision</div>
              <div class="mt-1 text-[#c7d3d7]">HOLD (balance preserved, no unauthorized transfer)</div>
            </div>
          </div>
        </section>

        <!-- Economy Sandbox (SIMULATION) -->
        <section class="hi-card p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <h2 class="text-sm font-semibold text-white">Economy Sandbox</h2>
              <span class="rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                SIMULATION
              </span>
            </div>
            <button
              type="button"
              onclick={runSandboxSimulation}
              class="hi-focus rounded-lg bg-[#2dd4bf] px-3 py-1.5 text-xs font-semibold text-[#06221e]"
            >
              Simulate Decision
            </button>
          </div>
          <p class="text-xs text-[#8b9aa0]">
            Isolated simulation using the live Survival & Budget Policy Engine (no transactions, no ledger changes).
          </p>
          <div class="grid gap-3 sm:grid-cols-5 text-xs">
            <label class="space-y-1">
              <span class="text-[#8b9aa0]">Data Cost (HBAR)</span>
              <input bind:value={simDataCost} class="w-full rounded border border-[#1e282b] bg-[#0e1315] px-2.5 py-1.5 font-mono text-white" />
            </label>
            <label class="space-y-1">
              <span class="text-[#8b9aa0]">Offer Price (HBAR)</span>
              <input bind:value={simPrice} class="w-full rounded border border-[#1e282b] bg-[#0e1315] px-2.5 py-1.5 font-mono text-white" />
            </label>
            <label class="space-y-1">
              <span class="text-[#8b9aa0]">Max Budget</span>
              <input bind:value={simMaxBudget} class="w-full rounded border border-[#1e282b] bg-[#0e1315] px-2.5 py-1.5 font-mono text-white" />
            </label>
            <label class="space-y-1">
              <span class="text-[#8b9aa0]">Min Reserve</span>
              <input bind:value={simMinReserve} class="w-full rounded border border-[#1e282b] bg-[#0e1315] px-2.5 py-1.5 font-mono text-white" />
            </label>
            <label class="space-y-1">
              <span class="text-[#8b9aa0]">Min Margin %</span>
              <input type="number" bind:value={simMinMargin} class="w-full rounded border border-[#1e282b] bg-[#0e1315] px-2.5 py-1.5 font-mono text-white" />
            </label>
          </div>
          {#if simResult}
            <div class="rounded-lg border border-[#1e282b] bg-[#0e1315] p-3 text-xs space-y-1">
              <div class="flex items-center justify-between">
                <span class="font-semibold text-[#2dd4bf]">Decision: {simResult.survivalDecision}</span>
                <span class="font-mono text-[#8b9aa0]">
                  Est. Cost: {formatTinybarToHbar(simResult.estimatedCostUnits)} HBAR · Margin: {simResult.expectedMarginPct.toFixed(1)}%
                </span>
              </div>
              <div class="text-[#c7d3d7]">{simResult.decisionReason}</div>
            </div>
          {/if}
        </section>

        <!-- Cash Ledger -->
        <section class="hi-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-white">Cash Ledger</h2>
            <div class="flex gap-1.5 text-xs">
              {#each ['all', 'hedera-testnet', 'sepolia'] as f}
                <button
                  type="button"
                  onclick={() => (networkFilter = f as typeof networkFilter)}
                  class="hi-focus rounded-md px-2.5 py-1 capitalize {networkFilter === f
                    ? 'bg-[#2dd4bf]/20 text-[#2dd4bf]'
                    : 'bg-[#0e1315] text-[#8b9aa0] hover:text-white'}"
                >
                  {f}
                </button>
              {/each}
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="border-b border-[#1e282b] text-[#8b9aa0]">
                <tr>
                  <th class="py-2 pr-4 font-medium">Job</th>
                  <th class="py-2 pr-4 font-medium">Network</th>
                  <th class="py-2 pr-4 font-medium">Description</th>
                  <th class="py-2 pr-4 font-medium">Amount</th>
                  <th class="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#182022]">
                {#each filteredLedger as entry}
                  <tr
                    onclick={() => inspectLedger(entry)}
                    class="cursor-pointer hover:bg-[#151c1f]"
                  >
                    <td class="py-2.5 pr-4 font-mono text-[#2dd4bf]">{entry.jobId ?? '—'}</td>
                    <td class="py-2.5 pr-4 text-[#8b9aa0]">{entry.network}</td>
                    <td class="py-2.5 pr-4 text-[#e6edf0]">{entry.description}</td>
                    <td class="py-2.5 pr-4 font-mono {entry.direction === 'in' ? 'text-[#2dd4bf]' : 'text-white'}">
                      {entry.direction === 'in' ? '+' : '-'}{formatTinybarToHbar(entry.amountUnits)} {entry.asset}
                    </td>
                    <td class="py-2.5"><StatusBadge status={entry.status} size="sm" /></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <EvidenceInspector evidence={selectedEvidence} />
    </div>
  {/if}
</div>
