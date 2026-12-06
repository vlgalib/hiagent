<script lang="ts">
  import { onMount } from 'svelte';
  import { PageHeader, StatsCard, StatusBadge } from '@hiai-gg/hiai-ui';
  import { RefreshCw } from 'lucide-svelte';
  import { formatTinybarToHbar, type AgentDescriptor } from '@hiagent/shared';
  import { api } from '$lib/api';

  let agents = $state<AgentDescriptor[]>([]);
  let selected = $state<AgentDescriptor | null>(null);
  let resolving = $state(false);
  let resolutionNote = $state<string | null>(null);
  let loading = $state(true);
  let loadError = $state<string | null>(null);

  onMount(async () => {
    try {
      const res = await api.getAgents();
      agents = res.agents;
      selected = agents[0] ?? null;
    } catch (error) {
      loadError = error instanceof Error ? error.message : 'Failed to load agents';
    } finally {
      loading = false;
    }
  });

  async function reResolve(ensName: string) {
    resolving = true;
    resolutionNote = null;
    try {
      const res = await api.resolveAgentEns(ensName);
      if (res.agent) {
        agents = agents.map((a) => (a.ensName === ensName ? res.agent! : a));
        selected = res.agent;
      }
      const status = (res.resolution as { status?: string }).status ?? 'unknown';
      const err = (res.resolution as { error?: string }).error;
      resolutionNote = err ? `${status}: ${err}` : `Resolved live on Sepolia (${status})`;
    } catch (e) {
      resolutionNote = e instanceof Error ? e.message : 'ENS lookup failed';
    } finally {
      resolving = false;
    }
  }

  async function updateOffer(availability: 'available' | 'busy', attemptOwnerOverride = false) {
    if (!selected) return;
    resolving = true;
    resolutionNote = null;
    try {
      const res = await api.updateAgentOffer(selected.ensName, {
        availability,
        ...(attemptOwnerOverride ? { ownerAddress: '0x000000000000000000000000000000000000dead' } : {})
      });
      agents = agents.map((a) => (a.ensName === res.agent.ensName ? res.agent : a));
      selected = res.agent;
      resolutionNote = `Delegated update succeeded: availability=${res.agent.availability}`;
    } catch (e) {
      resolutionNote = e instanceof Error ? e.message : 'Delegated update rejected';
    } finally {
      resolving = false;
    }
  }
</script>

<div class="space-y-6">
  <PageHeader
    title="Agents"
    description="ENSv2-identified autonomous agents, capabilities, budgets, and live Sepolia resolution"
  />

  {#if loadError}
    <p role="alert" class="rounded-lg border border-red-500/40 p-3 text-sm text-red-300">{loadError}</p>
  {/if}
  {#if loading}
    <div class="grid gap-4 sm:grid-cols-3">
      {#each [1, 2, 3] as _}
        <div class="hi-card h-24 animate-pulse"></div>
      {/each}
    </div>
    <div class="hi-card h-48 animate-pulse"></div>
  {:else}
    <div class="grid gap-4 sm:grid-cols-3">
      <StatsCard label="Registered Agents" value={agents.length} accent="primary" />
      <StatsCard
        label="Verified ENSv2"
        value={agents.filter((a) => a.ensStatus === 'verified').length}
        accent="success"
      />
      <StatsCard label="Resolution Chain" value="Sepolia (ENSv2)" accent="info" />
    </div>
    <div class="grid gap-6 xl:grid-cols-[1fr_360px]">
      <!-- Registry Table -->
      <section class="hi-card min-w-0 p-5 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-sm font-semibold text-white">Agent Registry</h2>
            <p class="text-xs text-[#8b9aa0]">Select an agent to inspect its ENSv2 descriptor</p>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="border-b border-[#1e282b] text-[#8b9aa0]">
              <tr>
                <th class="py-2 pl-3 pr-4 font-medium">Agent (ENS)</th>
                <th class="py-2 pr-4 font-medium">Role</th>
                <th class="py-2 pr-4 font-medium">Service Price</th>
                <th class="py-2 pr-4 font-medium">Remaining Budget</th>
                <th class="py-2 pr-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#182022]">
              {#each agents as agent}
                <tr
                  onclick={() => (selected = agent)}
                  class="cursor-pointer transition {selected?.ensName === agent.ensName
                    ? 'bg-[#2dd4bf]/10'
                    : 'hover:bg-[#151c1f]'}"
                >
                  <td class="py-3 pl-3 pr-4 font-mono text-white">{agent.ensName}</td>
                  <td class="py-3 pr-4 capitalize text-[#2dd4bf]">{agent.role}</td>
                  <td class="py-3 pr-4 font-mono text-[#e6edf0]">
                    {formatTinybarToHbar(agent.servicePriceUnits)} HBAR
                  </td>
                  <td class="py-3 pr-4 font-mono text-[#e6edf0]">
                    {formatTinybarToHbar(agent.remainingBudgetUnits)} HBAR
                  </td>
                  <td class="py-3 pr-3">
                    <StatusBadge status={agent.ensStatus} size="sm" />
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>

      <!-- ENS Resolution Inspector -->
      {#if selected}
        <aside class="hi-card p-5 space-y-4">
          <div class="flex items-start justify-between gap-2 border-b border-[#1e282b] pb-3">
            <div>
              <h3 class="text-sm font-semibold text-white">ENS Resolution Inspector</h3>
              <p class="font-mono text-xs text-[#2dd4bf]">{selected.ensName}</p>
            </div>
            <button
              type="button"
              disabled={resolving}
              onclick={() => selected && reResolve(selected.ensName)}
              class="hi-focus inline-flex items-center gap-1.5 rounded-lg border border-[#1e282b] bg-[#0e1315] px-2.5 py-1.5 text-xs text-[#e6edf0] hover:border-[#2dd4bf]/50 disabled:opacity-50"
            >
              <RefreshCw class="h-3.5 w-3.5 {resolving ? 'animate-spin' : ''}" />
              <span>{resolving ? 'Resolving...' : 'Verify Live'}</span>
            </button>
          </div>

          {#if resolutionNote}
            <div class="rounded-lg border border-[#2dd4bf]/30 bg-[#2dd4bf]/10 px-3 py-2 text-xs text-[#a7f3d0]">
              {resolutionNote}
            </div>
          {/if}

          <dl class="space-y-2.5 text-xs">
            <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Display Name</dt>
              <dd class="text-white font-medium">{selected.displayName}</dd>
            </div>
            <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">ENS Status</dt>
              <dd><StatusBadge status={selected.ensStatus} size="sm" /></dd>
            </div>
            <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Record Owner</dt>
              <dd class="font-mono text-[#e6edf0] break-all text-right">{selected.ownerAddress}</dd>
            </div>
            <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Endpoint</dt>
              <dd class="font-mono text-[#2dd4bf] break-all text-right">{selected.endpoint}</dd>
            </div>
            <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Payment Network</dt>
              <dd class="text-[#e6edf0]">{selected.paymentNetwork}</dd>
            </div>
            <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Recipient</dt>
              <dd class="font-mono text-[#e6edf0]">{selected.paymentRecipient}</dd>
            </div>
            <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Record Version</dt>
              <dd class="font-mono text-[#e6edf0]">{selected.recordVersion}</dd>
            </div>
            <div>
              <dt class="text-[#8b9aa0] mb-1">Service Offer & ENSIP Standards</dt>
              <dd class="rounded-lg bg-[#0e1315] p-2.5 text-[#c7d3d7] space-y-2">
                <div>{selected.serviceOffer} · <span class="text-[#2dd4bf] capitalize">{selected.availability}</span></div>
                <div class="flex flex-wrap gap-1">
                  {#each selected.ensipStandards as std}
                    <span class="rounded border border-[#1e282b] bg-[#111618] px-1.5 py-0.5 font-mono text-[10px] text-[#8b9aa0]">
                      {std}
                    </span>
                  {/each}
                </div>
              </dd>
            </div>
            <div class="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={resolving}
                onclick={() => updateOffer(selected?.availability === 'available' ? 'busy' : 'available')}
                class="hi-focus rounded border border-[#2dd4bf]/40 bg-[#2dd4bf]/10 px-2.5 py-1 text-[11px] text-[#2dd4bf]"
              >
                Toggle Availability
              </button>
              <button
                type="button"
                disabled={resolving}
                onclick={() => updateOffer('available', true)}
                class="hi-focus rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] text-red-300"
              >
                Test Unauthorized Owner Override
              </button>
            </div>
            <div>
              <dt class="text-[#8b9aa0] mb-1">Capability</dt>
              <dd class="rounded-lg bg-[#0e1315] p-2.5 text-[#c7d3d7]">{selected.capability}</dd>
            </div>
          </dl>
        </aside>
      {/if}
    </div>
  {/if}
</div>
