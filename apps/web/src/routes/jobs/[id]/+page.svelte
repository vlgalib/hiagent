<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { PageHeader, StatsCard, StatusBadge } from '@hiai-gg/hiai-ui';
  import { ExternalLink } from 'lucide-svelte';
  import {
    formatTinybarToHbar,
    subSameAssetUnits,
    type Job,
    type JobEvent,
    type JobReceipt,
    type Quote,
    type ReportDocument
  } from '@hiagent/shared';
  import { api } from '$lib/api';

  const jobId = $derived(page.params.id ?? '');
  let job = $state<Job | null>(null);
  let quote = $state<Quote | null>(null);
  let report = $state<ReportDocument | null>(null);
  let receipt = $state<JobReceipt | null>(null);
  let events = $state<JobEvent[]>([]);
  let error = $state<string | null>(null);
  let loading = $state(true);

  onMount(async () => {
    try {
      const detail = await api.getJob(jobId);
      job = detail.job;
      quote = detail.quote;
      report = detail.report;
      events = detail.events;
      try {
        const rec = await api.getReceipt(jobId);
        receipt = rec.receipt;
      } catch {
        receipt = null;
      }
    } catch (e) {
      error = e instanceof Error ? e.message : 'Failed to load job';
    } finally {
      loading = false;
    }
  });
</script>

<div class="space-y-6">
  {#if loading}
    <div class="hi-card h-64 animate-pulse"></div>
  {:else if error || !job}
    <div class="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
      {error ?? 'Job not found'}
    </div>
  {:else}
    <PageHeader
      title="{job.id} · {job.title}"
      description={job.description}
    >
      {#snippet actions()}
        <StatusBadge status={job?.status ?? 'pending'} />
      {/snippet}
    </PageHeader>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatsCard
        label="Payment (Revenue)"
        value="{formatTinybarToHbar(job.paymentUnits)} HBAR"
        accent="primary"
      />
      <StatsCard
        label="Cost (Total)"
        value="{formatTinybarToHbar(job.knownCostUnits)} HBAR"
        accent="info"
      />
      <StatsCard
        label="Net Result"
        value="+{formatTinybarToHbar(
          subSameAssetUnits(job.paymentUnits, job.knownCostUnits, 'HBAR', 'HBAR')
        )} HBAR"
        accent="success"
      />
      <StatsCard
        label="Unknown Costs"
        value={job.unknownCosts.length === 0 ? 'None' : `${job.unknownCosts.length} item(s)`}
        accent="violet"
      />
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <!-- Order Details & Workflow -->
      <section class="hi-card p-5 space-y-4">
        <h2 class="text-sm font-semibold text-white">Order Details & Workflow</h2>
        <dl class="space-y-2 text-xs">
          <div class="flex justify-between border-b border-[#192124] pb-2">
            <dt class="text-[#8b9aa0]">Requester</dt>
            <dd class="font-mono text-white">{job.requester}</dd>
          </div>
          <div class="flex justify-between border-b border-[#192124] pb-2">
            <dt class="text-[#8b9aa0]">Assigned Agents</dt>
            <dd class="font-mono text-[#2dd4bf] text-right">{job.assignedAgents.join(', ')}</dd>
          </div>
          {#if quote}
            <div class="flex justify-between border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Quote Recipient</dt>
              <dd class="font-mono text-white">{quote.recipient} ({quote.network})</dd>
            </div>
          {/if}
        </dl>

        <div class="space-y-2 pt-2">
          {#each events as evt}
            <div class="flex items-center justify-between rounded-lg bg-[#0e1315] px-3 py-2 text-xs">
              <div>
                <span class="font-semibold capitalize text-white">{evt.stage}</span>
                <span class="ml-2 text-[#8b9aa0]">{evt.message}</span>
              </div>
              <StatusBadge status={evt.status} size="sm" />
            </div>
          {/each}
        </div>
      </section>

      <!-- Payment Receipt & Cost Breakdown -->
      <section class="hi-card p-5 space-y-4">
        <h2 class="text-sm font-semibold text-white">Job Receipt & Cost Breakdown</h2>
        {#if receipt}
          <dl class="space-y-2 text-xs">
            <div class="flex justify-between border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Receipt ID</dt>
              <dd class="font-mono text-white">{receipt.receiptId}</dd>
            </div>
            <div class="flex justify-between border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Payment Tx</dt>
              <dd class="font-mono {receipt.paymentTxId?.startsWith('sim:') ? 'text-amber-300' : 'text-[#2dd4bf]'}">
                {receipt.paymentTxId ?? '—'}{receipt.paymentTxId?.startsWith('sim:') ? ' (SIMULATED)' : ''}
              </dd>
            </div>
            <div class="flex justify-between border-b border-[#192124] pb-2">
              <dt class="text-[#8b9aa0]">Report Hash</dt>
              <dd class="font-mono text-[#e6edf0] break-all text-right">{receipt.reportHash}</dd>
            </div>
          </dl>

          <div class="space-y-1.5">
            {#each receipt.costBreakdown as item}
              <div class="flex justify-between rounded bg-[#0e1315] px-3 py-2 text-xs">
                <span class="text-[#c7d3d7]">{item.item}</span>
                <span class="font-mono text-white">
                  {formatTinybarToHbar(item.amountUnits)} {item.asset}
                </span>
              </div>
            {/each}
          </div>

          {#each receipt.explorerLinks.filter((l) => !l.url.includes('sim%3A') && !l.url.includes('sim:')) as link}
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              class="hi-focus inline-flex items-center gap-2 text-xs text-[#2dd4bf] hover:underline"
            >
              <span>{link.label}</span>
              <ExternalLink class="h-3.5 w-3.5" />
            </a>
          {/each}
        {:else}
          <p class="text-xs text-[#8b9aa0]">Receipt will be issued once settlement completes.</p>
        {/if}
      </section>
    </div>

    <!-- Delivered Report -->
    {#if report}
      <section class="hi-card p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e282b] pb-3">
          <div>
            <h2 class="text-base font-semibold text-white">Delivered Report · {report.protocol}</h2>
            <p class="text-xs text-[#8b9aa0]">Snapshot: {report.snapshotAt}</p>
          </div>
          <span class="rounded border border-[#1e282b] bg-[#0e1315] px-2.5 py-1 font-mono text-[11px] text-[#8b9aa0]">
            DocsMint Export: {report.docsmintExportStatus}
          </span>
        </div>

        <p class="text-sm leading-relaxed text-[#c7d3d7]">{report.summary}</p>

        <div class="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          <div class="rounded-lg bg-[#0e1315] p-3">
            <div class="text-[#8b9aa0]">TVL</div>
            <div class="mt-1 font-semibold text-white">{report.metrics.tvlUsd}</div>
          </div>
          <div class="rounded-lg bg-[#0e1315] p-3">
            <div class="text-[#8b9aa0]">Borrowed</div>
            <div class="mt-1 font-semibold text-white">{report.metrics.totalBorrowedUsd}</div>
          </div>
          <div class="rounded-lg bg-[#0e1315] p-3">
            <div class="text-[#8b9aa0]">Utilization</div>
            <div class="mt-1 font-semibold text-white">{report.metrics.utilizationPct}</div>
          </div>
          <div class="rounded-lg bg-[#0e1315] p-3">
            <div class="text-[#8b9aa0]">ETH Supply APY</div>
            <div class="mt-1 font-semibold text-[#2dd4bf]">{report.metrics.ethSupplyApyPct}</div>
          </div>
          <div class="rounded-lg bg-[#0e1315] p-3">
            <div class="text-[#8b9aa0]">USDC Borrow APY</div>
            <div class="mt-1 font-semibold text-white">{report.metrics.usdcBorrowApyPct}</div>
          </div>
          <div class="rounded-lg bg-[#0e1315] p-3">
            <div class="text-[#8b9aa0]">Risk Score</div>
            <div class="mt-1 font-semibold text-[#2dd4bf]">{report.metrics.riskScore}</div>
          </div>
        </div>

        <div class="grid gap-4 md:grid-cols-2 text-xs">
          <div class="space-y-2">
            <h3 class="font-semibold text-white">Verified Sources</h3>
            {#each report.sources as src}
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                class="block rounded-lg border border-[#1e282b] bg-[#0e1315] p-3 hover:border-[#2dd4bf]/40"
              >
                <div class="font-medium text-[#2dd4bf]">{src.name}</div>
                <div class="mt-0.5 text-[#8b9aa0]">{src.summary}</div>
              </a>
            {/each}
          </div>
          <div class="space-y-2">
            <h3 class="font-semibold text-white">Data Limitations</h3>
            <ul class="list-disc space-y-1.5 pl-4 text-[#8b9aa0]">
              {#each report.limitations as lim}
                <li>{lim}</li>
              {/each}
            </ul>
          </div>
        </div>
      </section>
    {/if}
  {/if}
</div>
