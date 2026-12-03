<script lang="ts">
  import { Button } from '@hiai-gg/hiai-ui/components/ui/button/index';
  import { formatHbar, stateLabel } from '#lib/client.ts';
  import PageHeading from '#lib/PageHeading.svelte';
  import { workspace } from '#lib/workspace.svelte.ts';

  const jobs = $derived(workspace.data?.operations.filter((row) => row.kind === 'report') ?? []);
  const active = $derived(jobs.filter((row) => row.state !== 'delivered').length);
  const attention = $derived(workspace.data?.operations.find((row) => ['quoted', 'retryable', 'approval_required', 'approved'].includes(row.state)));
</script>

<PageHeading label="Workspace" title="Overview" summary="Monitor active orders, treasury activity and decisions that need your attention." />
{#if workspace.loading}<p role="status">Loading workspace…</p>
{:else if workspace.data}
  <section class="metrics" aria-label="Workspace summary">
    <article class="panel"><h3>Agents</h3><span class="metric">3</span><small>Research, Treasury and Policy</small></article>
    <article class="panel"><h3>Active jobs</h3><span class="metric">{active}</span><small>{jobs.length - active} delivered</small></article>
    <article class="panel"><h3>Treasury balance</h3><span class="metric">{formatHbar(workspace.data.balance)}</span><small>{workspace.data.mode === 'simulation' ? 'Simulated funds' : 'On Hedera Testnet'}</small></article>
  </section>
  <div class="split section-gap">
    <section class="panel stack">
      <h2>Recent activity</h2>
      {#each workspace.data.operations.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5) as row (row.id)}
        <div class="event"><a class="inline" href={(row.kind === 'report' ? '/jobs?id=' : '/governance?id=') + row.id}>{row.subject}</a><small>{stateLabel(row.state)}</small></div>
      {:else}<p class="muted">Activity will appear when you order a report or evaluate a proposal.</p>{/each}
    </section>
    <aside class="stack">
      <section class="panel stack">
        <h2>Next action</h2>
        {#if attention}
          <p>{attention.subject} · {stateLabel(attention.state)}</p>
          <div><Button href={(attention.kind === 'report' ? '/jobs?id=' : '/governance?id=') + attention.id}>Open operation</Button></div>
        {:else}
          <p class="muted">Browse services to start a new report.</p><div><Button href="/agents">Browse agents</Button></div>
        {/if}
      </section>
      <section class="panel stack"><h2>Agent status</h2>
        <div class="event"><strong>Research Agent</strong><small>{jobs.some((job) => job.state === 'running') ? 'Working' : jobs.some((job) => job.state === 'retryable') ? 'Retry available' : 'Available in directory'}</small></div>
        <div class="event"><strong>Treasury Agent</strong><small>{workspace.data.policyReady ? 'Configured' : 'Awaiting configuration'}</small></div>
        <div class="event"><strong>Policy Agent</strong><small>Policy active</small></div>
      </section>
    </aside>
  </div>
{/if}

<style>
  .event { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; padding-top: 9px; border-top: 1px solid var(--rule); }
  .event small { text-align: right; }
</style>
