<script lang="ts">
  import { onMount } from 'svelte';
  import { PageHeader, StatsCard, StatusBadge } from '@hiai-gg/hiai-ui';
  import {
    formatTinybarToHbar,
    subSameAssetUnits,
    type AgentDescriptor,
    type Job,
    type JobEvent,
    type LedgerEntry
  } from '@hiagent/shared';
  import { api, subscribeJobEvents } from '$lib/api';
  import EvidenceInspector, { type EvidencePayload } from '$lib/components/EvidenceInspector.svelte';

  let loading = $state(true);
  let error = $state<string | null>(null);
  let jobs = $state<Job[]>([]);
  let agents = $state<AgentDescriptor[]>([]);
  let events = $state<JobEvent[]>([]);
  let ledger = $state<LedgerEntry[]>([]);
  let availableHbarUnits = $state('0');
  let revenueUnits = $state('0');
  let costUnits = $state('0');
  let activeTab = $state<'agents' | 'settlements'>('agents');
  let selectedEvidence = $state<EvidencePayload | null>(null);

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

  function stageEvent(stageKey: string): JobEvent | undefined {
    return events.findLast((e) => e.stage === stageKey);
  }

  function inspectEvent(evt: JobEvent) {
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

  onMount(() => {
    let unsub: (() => void) | undefined;

    (async () => {
      try {
        const [jobsRes, agentsRes, treasuryRes] = await Promise.all([
          api.getJobs(),
          api.getAgents(),
          api.getTreasury()
        ]);
        jobs = jobsRes.jobs;
        agents = agentsRes.agents;
        ledger = treasuryRes.ledger;
        availableHbarUnits = treasuryRes.hedera.availableUnits;
        revenueUnits = treasuryRes.hedera.revenueUnits;
        costUnits = treasuryRes.hedera.costUnits;

        if (jobs[0]) {
          const detail = await api.getJob(jobs[0].id);
          events = detail.events;
          const lastEvt = events[events.length - 1];
          if (lastEvt) inspectEvent(lastEvt);
          unsub = subscribeJobEvents(
            jobs[0].id,
            (evt) => {
              if (!events.some((e) => e.id === evt.id)) {
                events = [...events, evt];
              }
            },
            lastEvt?.cursor ?? 0
          );
        }
      } catch (err) {
        error = err instanceof Error ? err.message : 'Failed to load overview';
      } finally {
        loading = false;
      }
    })();

    return () => unsub?.();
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
  {:else if loading}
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
      <div class="space-y-6">
        <!-- Revenue & Cost Bar Chart (matches mockup 4) -->
        <section class="hi-card p-5 space-y-3">
          <div class="flex items-center justify-between">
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
          <div class="grid grid-cols-7 items-end gap-3 h-32 pt-2">
            {#each [
              { day: 'Nov 27', rev: 25, cost: 8 },
              { day: 'Nov 28', rev: 34, cost: 12 },
              { day: 'Nov 29', rev: 50, cost: 16 },
              { day: 'Nov 30', rev: 44, cost: 14 },
              { day: 'Dec 1', rev: 66, cost: 18 },
              { day: 'Dec 2', rev: 82, cost: 22 },
              { day: 'Dec 3', rev: 100, cost: 27 }
            ] as bar}
              <div class="flex flex-col items-center gap-1.5 h-full justify-end">
                <div class="flex items-end gap-1 h-24 w-full justify-center">
                  <div
                    class="w-3 rounded-t bg-[#14b8a6]/90"
                    style="height: {bar.rev}%"
                  ></div>
                  <div
                    class="w-3 rounded-t bg-[#5eead4]/80"
                    style="height: {bar.cost}%"
                  ></div>
                </div>
                <span class="text-[10px] text-[#6d7c82]">{bar.day}</span>
              </div>
            {/each}
          </div>
        </section>

        <section class="hi-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold text-white">Live Economy Flow</h2>
              {#if activeJob}
                <p class="text-xs text-[#8b9aa0]">
                  Run <a href="/jobs/{activeJob.id}" class="text-[#2dd4bf] hover:underline">{activeJob.id}</a>
                  · {activeJob.title}
                </p>
              {/if}
            </div>
            {#if activeJob}
              <StatusBadge status={activeJob.status} size="sm" />
            {/if}
          </div>

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {#each stages as s}
              {@const evt = stageEvent(s.key)}
              <button
                type="button"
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
