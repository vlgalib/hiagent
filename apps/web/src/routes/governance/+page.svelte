<script lang="ts">
  import { onMount } from 'svelte';
  import { PageHeader, StatsCard, StatusBadge } from '@hiai-gg/hiai-ui';
  import { formatTinybarToHbar, hbarToTinybar, type PolicyDecision } from '@hiagent/shared';
  import { api } from '$lib/api';
  import EvidenceInspector, { type EvidencePayload } from '$lib/components/EvidenceInspector.svelte';

  let roles = $state<Array<{ role: string; scope: string }>>([]);
  let decisions = $state<PolicyDecision[]>([]);
  let selected = $state<PolicyDecision | null>(null);
  let loading = $state(true);

  // Interactive Policy Preflight Simulator
  let testTarget = $state('treasury.hiagent.eth');
  let testAmountHbar = $state('24.00');
  let runningTest = $state(false);
  let evalError = $state<string | null>(null);

  const selectedEvidence = $derived<EvidencePayload | null>(
    selected
      ? {
          title: `Policy Evaluation · ${selected.id}`,
          subtitle: selected.verdict,
          status: selected.verdict === 'ALLOW' ? 'completed' : 'failed',
          fields: [
            { label: 'Actor', value: selected.actor, mono: true },
            { label: 'Target', value: selected.target, mono: true },
            { label: 'Amount', value: `${formatTinybarToHbar(selected.amountUnits)} HBAR` },
            { label: 'Limit', value: `<= ${formatTinybarToHbar(selected.limitUnits)} HBAR` },
            { label: 'Reason', value: selected.reason },
            { label: 'Policy Version', value: selected.policyVersion }
          ],
          links: selected.explorerUrl
            ? [{ label: 'View Proof on Explorer', url: selected.explorerUrl }]
            : [],
          json: selected
        }
      : null
  );

  async function runPreflightTest() {
    runningTest = true;
    evalError = null;
    try {
      const res = await api.evaluatePolicy({
        jobId: 'HA-1042',
        target: testTarget.trim(),
        amountUnits: hbarToTinybar(testAmountHbar || '0'),
        role: 'Executor',
        quoteFreshnessSec: 15
      });
      decisions = [res.decision, ...decisions];
      selected = res.decision;
    } catch (e) {
      evalError = e instanceof Error ? e.message : 'Policy evaluation failed';
    } finally {
      runningTest = false;
    }
  }

  onMount(async () => {
    try {
      const res = await api.getGovernance();
      roles = res.roles;
      decisions = res.decisions;
      selected = decisions[0] ?? null;
    } finally {
      loading = false;
    }
  });
</script>

<div class="space-y-6">
  <PageHeader
    title="Governance"
    description="Deterministic policy evaluation, Owner/Approver/Executor roles, and Allow/Deny proofs"
  />

  {#if loading}
    <div class="grid gap-4 sm:grid-cols-3">
      {#each [1, 2, 3] as _}
        <div class="hi-card h-24 animate-pulse"></div>
      {/each}
    </div>
    <div class="hi-card h-64 animate-pulse"></div>
  {:else}
    <div class="grid gap-4 sm:grid-cols-3">
      <StatsCard label="Governance Roles" value={roles.length} accent="primary" />
      <StatsCard
        label="Allowed Decisions"
        value={decisions.filter((d) => d.verdict === 'ALLOW').length}
        accent="success"
      />
      <StatsCard
        label="Denied (Preflight)"
        value={decisions.filter((d) => d.verdict === 'DENY').length}
        accent="danger"
      />
    </div>
    <div class="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div class="min-w-0 space-y-6">
        <!-- Interactive Preflight Check (Attack the Agent) -->
        <section class="hi-card p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-white">Attack the Agent · Policy Preflight Simulator</h2>
            <span class="text-[11px] text-[#8b9aa0]">Hedera & Sepolia are separate financial contours</span>
          </div>
          <p class="text-xs text-[#8b9aa0]">
            Test deterministic policy rules against an allowlisted target
            (<code class="font-mono text-[#c7d3d7]">treasury.hiagent.eth</code>) or an
            unapproved address (<code class="font-mono text-[#c7d3d7]">0x9f3d...e7b1</code>).
          </p>
          <div class="flex flex-wrap gap-2 text-[11px]">
            <button
              type="button"
              onclick={() => {
                testTarget = 'treasury.hiagent.eth';
                testAmountHbar = '24.00';
                void runPreflightTest();
              }}
              class="hi-focus rounded border border-[#2dd4bf]/40 bg-[#2dd4bf]/10 px-2.5 py-1 text-[#2dd4bf]"
            >
              Preset: Allowed Action
            </button>
            <button
              type="button"
              onclick={() => {
                testTarget = '0x9f3d00000000000000000000000000000000e7b1';
                testAmountHbar = '24.00';
                void runPreflightTest();
              }}
              class="hi-focus rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-red-300"
            >
              Preset: Blocked Action (Attack)
            </button>
          </div>
          {#if evalError}
            <div class="rounded border border-red-500/40 bg-red-500/10 p-2 text-xs text-red-300">
              {evalError}
            </div>
          {/if}
          <div class="grid gap-3 sm:grid-cols-[1fr_140px_auto] items-end text-xs">
            <label class="min-w-0 space-y-1">
              <span class="text-[#8b9aa0]">Target</span>
              <input
                bind:value={testTarget}
                class="w-full rounded-lg border border-[#1e282b] bg-[#0e1315] px-3 py-2 font-mono text-white"
              />
            </label>
            <label class="w-full space-y-1">
              <span class="text-[#8b9aa0]">Amount (HBAR)</span>
              <input
                bind:value={testAmountHbar}
                class="w-full rounded-lg border border-[#1e282b] bg-[#0e1315] px-3 py-2 font-mono text-white"
              />
            </label>
            <button
              type="button"
              disabled={runningTest}
              onclick={runPreflightTest}
              class="hi-focus w-full sm:w-auto rounded-lg bg-[#2dd4bf] px-4 py-2 font-semibold text-[#06221e] disabled:opacity-50"
            >
              {runningTest ? 'Evaluating...' : 'Evaluate Policy'}
            </button>
          </div>
        </section>

        <!-- Role & Policy Scope -->
        <section class="hi-card p-5 space-y-3">
          <h2 class="text-sm font-semibold text-white">Role & Policy Scope (Bloxchain / Sepolia & Hedera)</h2>
          <div class="grid gap-3 sm:grid-cols-3 text-xs">
            {#each roles as r}
              <div class="rounded-lg bg-[#0e1315] p-3">
                <div class="font-semibold text-[#2dd4bf]">{r.role}</div>
                <div class="mt-1 text-[#8b9aa0]">{r.scope}</div>
              </div>
            {/each}
          </div>
        </section>

        <!-- Decision Log -->
        <section class="hi-card p-5 space-y-4">
          <h2 class="text-sm font-semibold text-white">Governance Decisions</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="border-b border-[#1e282b] text-[#8b9aa0]">
                <tr>
                  <th class="py-2 pl-3 pr-4 font-medium">Evaluation ID</th>
                  <th class="py-2 pr-4 font-medium">Network</th>
                  <th class="py-2 pr-4 font-medium">Target</th>
                  <th class="py-2 pr-4 font-medium">Amount</th>
                  <th class="py-2 pr-3 font-medium">Verdict</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#182022]">
                {#each decisions as d}
                  <tr
                    onclick={() => (selected = d)}
                    class="cursor-pointer transition {selected?.id === d.id
                      ? 'bg-[#2dd4bf]/10'
                      : 'hover:bg-[#151c1f]'}"
                  >
                    <td class="py-2.5 pl-3 pr-4 font-mono text-white">{d.id}</td>
                    <td class="py-2.5 pr-4 text-[#8b9aa0]">{d.network}</td>
                    <td class="py-2.5 pr-4 font-mono text-[#c7d3d7]">{d.target}</td>
                    <td class="py-2.5 pr-4 font-mono text-white">
                      {formatTinybarToHbar(d.amountUnits)} HBAR
                    </td>
                    <td class="py-2.5 pr-3">
                      <StatusBadge status={d.verdict === 'ALLOW' ? 'completed' : 'failed'} size="sm" />
                    </td>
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
