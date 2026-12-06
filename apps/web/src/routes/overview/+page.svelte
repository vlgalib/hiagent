<script lang="ts">
  import { onMount } from 'svelte';
  import { PageHeader, StatsCard, StatusBadge } from '@hiai-gg/hiai-ui';
  import { Pause, Play, RotateCcw } from 'lucide-svelte';
  import {
    formatTinybarToHbar,
    subSameAssetUnits,
    type AgentDescriptor,
    type Job,
    type JobEvent,
    type LedgerEntry,
    type SurvivalMetrics
  } from '@hiagent/shared';
  import { api, subscribeJobEvents } from '$lib/api';
  import EvidenceInspector, { type EvidencePayload } from '$lib/components/EvidenceInspector.svelte';
  import LiveEconomyMap, { type MapNode } from '$lib/components/LiveEconomyMap.svelte';

  let loading = $state(true);
  let error = $state<string | null>(null);
  let jobs = $state<Job[]>([]);
  let agents = $state<AgentDescriptor[]>([]);
  let events = $state<JobEvent[]>([]);
  let ledger = $state<LedgerEntry[]>([]);
  let survival = $state<SurvivalMetrics | null>(null);
  let availableHbarUnits = $state('0');
  let revenueUnits = $state('0');
  let costUnits = $state('0');
  let activeTab = $state<'agents' | 'settlements'>('agents');
  let selectedStage = $state<string | null>(null);
  let selectedEvidence = $state<EvidencePayload | null>(null);

  // Replay Mode state (strictly read-only recorded run)
  let mode = $state<'live' | 'replay'>('live');
  let replayPlaying = $state(false);
  let replayIndex = $state(0);

  const visibleEvents = $derived(
    mode === 'live' ? events : events.slice(0, Math.max(1, replayIndex + 1))
  );
  const currentStage = $derived(
    visibleEvents[visibleEvents.length - 1]?.stage ?? 'settle'
  );

  $effect(() => {
    if (mode !== 'replay' || !replayPlaying) return;
    const timer = setInterval(() => {
      if (replayIndex < events.length - 1) {
        replayIndex += 1;
        const evt = events[replayIndex];
        if (evt) inspectEvent(evt);
      } else {
        replayPlaying = false;
      }
    }, 1100);
    return () => clearInterval(timer);
  });

  function selectMapNode(node: MapNode) {
    selectedStage = node.stageKey;
    const evt = visibleEvents.findLast((e) => e.stage === node.stageKey);
    if (evt) {
      inspectEvent(evt);
    } else {
      selectedEvidence = {
        title: node.label,
        subtitle: 'No event recorded for this step',
        status: 'pending',
        fields: []
      };
    }
  }

  const activeJob = $derived(jobs[0] ?? null);
  const netUnits = $derived(
    activeJob
      ? subSameAssetUnits(activeJob.paymentUnits, activeJob.knownCostUnits, 'HBAR', 'HBAR')
      : '0'
  );

  const stages = [
    { key: 'trigger', label: '1. Trigger' },
    { key: 'research', label: '2. Research' },
    { key: 'data', label: '3. Data' },
    { key: 'analysis', label: '4. Analysis' },
    { key: 'payment', label: '5. Payment' },
    { key: 'settle', label: '6. Settle' }
  ] as const;

  function inspectEvent(evt: JobEvent) {
    selectedStage = evt.stage;
    selectedEvidence = {
      title: `Step · ${evt.stage.toUpperCase()} · ${evt.jobId}`,
      subtitle: 'Execution Step',
      status: evt.status,
      fields: [
        { label: 'Actor', value: evt.actor, mono: true },
        { label: 'Message', value: evt.message },
        { label: 'Timestamp', value: evt.createdAt },
        { label: 'Duration', value: evt.durationMs != null ? `${evt.durationMs} ms` : '—' }
      ],
      json: evt
    };
  }

  const chartDays = $derived.by(() => {
    const totals = new Map<string, { revenue: bigint; cost: bigint }>();
    for (const entry of ledger) {
      if (entry.network !== 'hedera-testnet' || entry.asset !== 'HBAR' || entry.status !== 'confirmed') continue;
      const day = new Date(entry.createdAt).toISOString().slice(0, 10);
      const total = totals.get(day) ?? { revenue: 0n, cost: 0n };
      if (entry.direction === 'in') total.revenue += BigInt(entry.amountUnits);
      else if (entry.direction === 'out') total.cost += BigInt(entry.amountUnits);
      totals.set(day, total);
    }
    const lastDay = [...totals.keys()].sort().at(-1);
    if (!lastDay) return [];
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(lastDay);
      day.setUTCDate(day.getUTCDate() - 6 + index);
      const key = day.toISOString().slice(0, 10);
      return { key, label: day.getUTCDate(), ...(totals.get(key) ?? { revenue: 0n, cost: 0n }) };
    });
  });
  const chartMax = $derived(chartDays.reduce((max, day) =>
    [day.revenue, day.cost].reduce((peak, value) => (value > peak ? value : peak), max), 1n));
  let displayedDay = $state<string | null>(null);
  const chartDay = $derived(chartDays.find((day) => day.key === displayedDay) ?? chartDays.at(-1));

  onMount(() => {
    let disposed = false;
    let unsub: (() => void) | undefined;

    function reportError(err: unknown) {
      if (!disposed) error = err instanceof Error ? err.message : 'Failed to load overview';
    }

    void api.getAgents().then((result) => {
      if (!disposed) agents = result.agents;
    }).catch(reportError);
    void api.getTreasury().then((result) => {
      if (disposed) return;
      ledger = result.ledger;
      availableHbarUnits = result.hedera.availableUnits;
      revenueUnits = result.hedera.revenueUnits;
      costUnits = result.hedera.costUnits;
    }).catch(reportError);
    void api.getSurvival().then((result) => {
      if (!disposed) survival = result.survival;
    }).catch(reportError);
    void api.getJobs().then(async (result) => {
      if (disposed) return;
      jobs = result.jobs;
      loading = false;
      const job = jobs[0];
      if (!job) return;
      const detail = await api.getJob(job.id);
      if (disposed) return;
      events = detail.events;
      const lastEvt = events.at(-1);
      if (lastEvt && !selectedStage) inspectEvent(lastEvt);
      if (detail.job.status === 'completed' || detail.job.status === 'failed') return;
      unsub = subscribeJobEvents(job.id, (evt) => {
        if (!events.some((existing) => existing.id === evt.id)) events = [...events, evt];
        if (evt.stage === 'settle' && evt.status !== 'running') unsub?.();
      }, lastEvt?.cursor ?? 0);
    }).catch(reportError).finally(() => {
      if (!disposed) loading = false;
    });

    return () => {
      disposed = true;
      unsub?.();
    };
  });
</script>

<div class="space-y-6">
  <PageHeader
    title="Overview"
    description="Agentic Control Plane · Live Economy Flow & Financial Summary"
  >
    {#snippet actions()}
      <a
        href="/jobs"
        class="hi-focus rounded-lg bg-[#2dd4bf] px-3.5 py-2 text-xs font-semibold text-[#06221e] hover:bg-[#5eead4]"
      >
        Open Jobs Queue
      </a>
    {/snippet}
  </PageHeader>

  {#if error}
    <div class="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
      {error}
    </div>
  {/if}
  {#if loading}
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {#each [1, 2, 3, 4] as _}
        <div class="hi-card h-24 animate-pulse bg-[#141a1c]"></div>
      {/each}
    </div>
  {:else}
    <!-- Top KPI Row -->
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatsCard
        label="Operating Result (Active Job)"
        value="+{formatTinybarToHbar(netUnits)} HBAR"
        accent="success"
      />
      <StatsCard
        label="Revenue (Hedera Testnet)"
        value="{formatTinybarToHbar(revenueUnits)} HBAR"
        accent="primary"
      />
      <StatsCard
        label="Known Cost"
        value="{formatTinybarToHbar(costUnits)} HBAR"
        accent="info"
      />
      <StatsCard
        label="Available Treasury"
        value="{formatTinybarToHbar(availableHbarUnits)} HBAR"
        accent="primary"
        href="/treasury"
      />
    </div>

    <!-- Live Economy Flow + Evidence Inspector -->
    <div class="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div class="min-w-0 space-y-6">
        <!-- Revenue & Cost Bar Chart (matches mockup 4) -->
        <section class="hi-card p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-white">Revenue & Cost (HBAR)</h2>
            <div class="flex items-center gap-4 text-[11px] text-[#8b9aa0]">
              <span class="inline-flex items-center gap-1.5">
                <span class="h-2.5 w-2.5 rounded-sm bg-[#14b8a6]"></span> Revenue
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span class="h-2.5 w-2.5 rounded-sm bg-[#5eead4]"></span> Cost
              </span>
            </div>
          </div>
          {#if chartDay}
            <p class="text-xs text-[#b7c4c9]" aria-live="polite">
              {chartDay.key} UTC · {formatTinybarToHbar(chartDay.revenue.toString())} revenue ·
              {formatTinybarToHbar(chartDay.cost.toString())} cost
            </p>
            <div class="grid h-32 grid-cols-7 gap-1 pt-2 sm:gap-3">
              {#each chartDays as day (day.key)}
                <button
                  type="button"
                  class="hi-focus flex min-w-0 flex-col items-center justify-end gap-1 rounded-md"
                  class:chart-selected={chartDay.key === day.key}
                  aria-pressed={chartDay.key === day.key}
                  aria-label={day.key + ': ' + formatTinybarToHbar(day.revenue.toString()) + ' HBAR revenue, ' + formatTinybarToHbar(day.cost.toString()) + ' HBAR cost'}
                  onclick={() => displayedDay = day.key}
                >
                  <span class="flex h-24 w-full min-w-0 items-end justify-center gap-0.5 sm:gap-1">
                    <span class="chart-bar w-1/3 max-w-3 rounded-t bg-[#14b8a6]" style:height={Number(day.revenue * 10000n / chartMax) / 100 + '%'}></span>
                    <span class="chart-bar w-1/3 max-w-3 rounded-t bg-[#5eead4]" style:height={Number(day.cost * 10000n / chartMax) / 100 + '%'}></span>
                  </span>
                  <span class="text-[10px] text-[#8b9aa0]">{day.label}</span>
                </button>
              {/each}
            </div>
            <p class="text-[11px] text-[#8b9aa0]">Recorded Hedera testnet ledger · 7 days ending on the last recorded date.</p>
          {:else}
            <p class="text-xs text-[#8b9aa0]">No confirmed HBAR ledger entries available.</p>
          {/if}
        </section>

        <section class="hi-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-sm font-semibold text-white">Live Economy Map & Flow</h2>
                {#if mode === 'replay'}
                  <span class="rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    RECORDED RUN
                  </span>
                {/if}
              </div>
              {#if activeJob}
                <p class="text-xs text-[#8b9aa0]">
                  Run <a href="/jobs/{activeJob.id}" class="text-[#2dd4bf] hover:underline">{activeJob.id}</a>
                  · {activeJob.title}
                </p>
              {/if}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onclick={() => {
                  mode = mode === 'live' ? 'replay' : 'live';
                  replayIndex = 0;
                  replayPlaying = mode === 'replay';
                }}
                class="hi-focus rounded-md border border-[#1e282b] bg-[#0e1315] px-2.5 py-1 text-xs text-[#e6edf0] hover:border-[#2dd4bf]/40"
              >
                {mode === 'live' ? 'Switch to Replay' : 'Back to Live'}
              </button>
              {#if mode === 'replay'}
                <button
                  type="button"
                  onclick={() => (replayPlaying = !replayPlaying)}
                  class="hi-focus inline-flex items-center gap-1 rounded-md bg-[#2dd4bf] px-2.5 py-1 text-xs font-semibold text-[#06221e]"
                >
                  {#if replayPlaying}
                    <Pause class="h-3 w-3" /> Pause
                  {:else}
                    <Play class="h-3 w-3" /> Play
                  {/if}
                </button>
                <button
                  type="button"
                  onclick={() => {
                    replayIndex = 0;
                    replayPlaying = true;
                  }}
                  aria-label="Restart replay"
                  class="hi-focus rounded-md border border-[#1e282b] p-1 text-[#8b9aa0] hover:text-white"
                >
                  <RotateCcw class="h-3.5 w-3.5" />
                </button>
              {/if}
              {#if activeJob}
                <StatusBadge status={activeJob.status} size="sm" />
              {/if}
            </div>
          </div>

          <LiveEconomyMap activeStage={currentStage} {selectedStage} onSelectNode={selectMapNode} />

          {#if survival}
            <div class="grid gap-2 sm:grid-cols-4 rounded-lg border border-[#1e282b] bg-[#0e1315] p-3 text-xs">
              <div>
                <div class="text-[#8b9aa0]">Survival Status</div>
                <div class="font-semibold text-[#2dd4bf]">{survival.status}</div>
              </div>
              <div>
                <div class="text-[#8b9aa0]">Min Reserve</div>
                <div class="font-mono text-white">{formatTinybarToHbar(survival.minOperatingReserveUnits)} HBAR</div>
              </div>
              <div>
                <div class="text-[#8b9aa0]">Remaining Budget</div>
                <div class="font-mono text-white">{formatTinybarToHbar(survival.remainingBudgetUnits)} HBAR</div>
              </div>
              <div>
                <div class="text-[#8b9aa0]">Est. Runway</div>
                <div class="font-mono text-white">{survival.estimatedRunwayJobs ?? '—'} jobs</div>
              </div>
            </div>
          {/if}

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {#each stages as s}
              {@const evt = visibleEvents.findLast((e) => e.stage === s.key)}
              <button
                type="button"
                aria-pressed={selectedStage === s.key}
                disabled={!evt}
                onclick={() => evt && inspectEvent(evt)}
                class="hi-focus flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition {evt?.status === 'completed'
                  ? 'border-[#2dd4bf]/35 bg-[#121d1c]'
                  : evt?.status === 'running'
                    ? 'border-[#2dd4bf] bg-[#162725]'
                    : 'border-[#1e282b] bg-[#0e1315]'}"
              >
                <div class="flex w-full items-center justify-between">
                  <span class="text-xs font-semibold text-white">{s.label}</span>
                  <StatusBadge status={evt?.status ?? 'pending'} size="sm" />
                </div>
                <div class="text-[11px] font-mono text-[#8b9aa0]">
                  {evt?.actor ?? 'waiting'}
                </div>
                <div class="line-clamp-2 text-xs text-[#b7c4c9]">
                  {evt?.message ?? 'Pending previous stage'}
                </div>
              </button>
            {/each}
          </div>
        </section>

        <!-- Bottom Tabs: Agents / Recent Settlements -->
        <section class="hi-card p-5 space-y-4">
          <div class="flex items-center gap-4 border-b border-[#1e282b] pb-2">
            <button
              type="button"
              onclick={() => (activeTab = 'agents')}
              class="hi-focus pb-1 text-xs font-semibold {activeTab === 'agents'
                ? 'border-b-2 border-[#2dd4bf] text-[#2dd4bf]'
                : 'text-[#8b9aa0] hover:text-white'}"
            >
              Agents ({agents.length})
            </button>
            <button
              type="button"
              onclick={() => (activeTab = 'settlements')}
              class="hi-focus pb-1 text-xs font-semibold {activeTab === 'settlements'
                ? 'border-b-2 border-[#2dd4bf] text-[#2dd4bf]'
                : 'text-[#8b9aa0] hover:text-white'}"
            >
              Recent Ledger ({ledger.length})
            </button>
          </div>

          {#if activeTab === 'agents'}
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-[#1e282b] text-[#8b9aa0]">
                  <tr>
                    <th class="py-2 pr-4 font-medium">Agent (ENS)</th>
                    <th class="py-2 pr-4 font-medium">Role</th>
                    <th class="py-2 pr-4 font-medium">Network</th>
                    <th class="py-2 font-medium">ENS Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#182022]">
                  {#each agents as a}
                    <tr>
                      <td class="py-2.5 pr-4 font-mono text-white">{a.ensName}</td>
                      <td class="py-2.5 pr-4 capitalize text-[#b7c4c9]">{a.role}</td>
                      <td class="py-2.5 pr-4 text-[#8b9aa0]">{a.paymentNetwork}</td>
                      <td class="py-2.5">
                        <StatusBadge status={a.ensStatus} size="sm" />
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {:else}
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-[#1e282b] text-[#8b9aa0]">
                  <tr>
                    <th class="py-2 pr-4 font-medium">Job</th>
                    <th class="py-2 pr-4 font-medium">Description</th>
                    <th class="py-2 pr-4 font-medium">Amount</th>
                    <th class="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#182022]">
                  {#each ledger.slice(0, 6) as item}
                    <tr>
                      <td class="py-2.5 pr-4 font-mono text-[#2dd4bf]">{item.jobId ?? '—'}</td>
                      <td class="py-2.5 pr-4 text-[#e6edf0]">{item.description}</td>
                      <td class="py-2.5 pr-4 font-mono {item.direction === 'in' ? 'text-[#2dd4bf]' : 'text-[#e6edf0]'}">
                        {item.direction === 'in' ? '+' : '-'}{formatTinybarToHbar(item.amountUnits)} {item.asset}
                      </td>
                      <td class="py-2.5">
                        <StatusBadge status={item.status} size="sm" />
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>
      </div>

      <EvidenceInspector evidence={selectedEvidence} />
    </div>
  {/if}
</div>

<style>
  .chart-selected { background: #182527; }
  .chart-bar { transform-origin: bottom; animation: chart-grow 420ms ease-out both; }
  @keyframes chart-grow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
  @media (prefers-reduced-motion: reduce) { .chart-bar { animation: none; } }
</style>