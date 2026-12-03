<script lang="ts">
  import { page } from '$app/state';
  import { Button } from '@hiai-gg/hiai-ui/components/ui/button/index';
  import { formatHbar, short, stateLabel } from '#lib/client.ts';
  import { workspace } from '#lib/workspace.svelte.ts';
  import PageHeading from '#lib/PageHeading.svelte';
  import OperationPayment from '#lib/OperationPayment.svelte';

  const jobs = $derived(workspace.data?.operations.filter((row) => row.kind === 'report') ?? []);
  const selected = $derived(jobs.find((row) => row.id === page.url.searchParams.get('id')) ?? jobs[0]);
</script>

<PageHeading label="Service requests" title="Jobs" summary="Follow your order from quote to delivery. Open the sources and inspect the payment receipt." />

{#if workspace.loading}<p role="status">Loading jobs…</p>
{:else if selected}
  <div class="split detail">
    <section class="panel stack">
      <div><p class="eyebrow">{stateLabel(selected.state)}</p><h2>DeFi Risk Report</h2><p class="muted">{selected.subject}</p></div>
      <ol class="timeline" aria-label="Job stages">
        <li><strong>Quote</strong><span>{formatHbar(selected.amount)}</span></li>
        <li><strong>Payment</strong><span>{selected.receipt ? 'Confirmed' : stateLabel(selected.state)}</span></li>
        <li><strong>Research</strong><span>{selected.report ? selected.report.provider : selected.receipt ? stateLabel(selected.state) : 'Starts after confirmation'}</span></li>
      </ol>
      <OperationPayment operation={selected} />
      {#if selected.state === 'retryable'}
        <div class="action"><Button onclick={() => workspace.retry(selected)} disabled={!!workspace.busy}>Retry research</Button><small>Uses the existing payment.</small></div>
      {/if}
      {#if selected.report}
        <article class="stack">
          <hr class="rule" />
          <h3>Report</h3>
          <div class="report">{selected.report.markdown}</div>
          <h3>Sources</h3>
          <ol class="sources">
            {#each selected.report.sources as source}
              <li><a class="inline" href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>
            {/each}
          </ol>
          {#if selected.report.kitRequestId}<small>HiAI Kit request <code>{selected.report.kitRequestId}</code></small>{/if}
        </article>
      {/if}
    </section>
    <aside class="panel stack">
      <h2>Order history</h2>
      {#each jobs as row (row.id)}
        <a class="job-link" href={'/jobs?id=' + row.id} aria-current={row.id === selected.id ? 'true' : undefined}><strong>{row.subject}</strong><small>{stateLabel(row.state)} · {short(row.id)}</small></a>
      {/each}
    </aside>
  </div>
{:else if workspace.data}
  <section class="panel stack"><h2>No report orders yet</h2><p class="muted">Choose a topic from the Research Agent’s services to create your first quote.</p><div><Button href="/agents">Browse agents</Button></div></section>
{/if}

<style>
  .detail { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
  .timeline { margin: 0; padding: 0; list-style: none; }
  .timeline li { display: flex; justify-content: space-between; gap: 10px; padding: 9px 0; border-top: 1px solid var(--rule); }
  .timeline span { color: var(--soft); text-align: right; }
  .job-link { display: grid; padding: 10px 12px; border-radius: 8px; text-decoration: none; }
  .job-link[aria-current] { background: var(--wash); }
  .report { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; }
  .sources { list-style: decimal; padding-left: 1.35rem; margin: 0; }
  @media (max-width: 850px) { .detail { grid-template-columns: 1fr; } }
</style>
