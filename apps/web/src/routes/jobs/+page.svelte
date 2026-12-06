<script lang="ts">
  import { onMount } from 'svelte';
  import { PageHeader, StatsCard, StatusBadge } from '@hiai-gg/hiai-ui';
  import { Plus, Search } from 'lucide-svelte';
  import {
    formatTinybarToHbar,
    subSameAssetUnits,
    type Job,
    type JobEvent,
    type JobReceipt
  } from '@hiagent/shared';
  import { api, subscribeJobEvents } from '$lib/api';
  import EvidenceInspector, { type EvidencePayload } from '$lib/components/EvidenceInspector.svelte';

  let jobs = $state<Job[]>([]);
  let selectedJob = $state<Job | null>(null);
  let events = $state<JobEvent[]>([]);
  let receipt = $state<JobReceipt | null>(null);
  let search = $state('');
  let statusFilter = $state('all');
  let loading = $state(true);
  let loadError = $state<string | null>(null);
  let detailRequest = 0;

  // Operator New Job flow (with Smart Quote & Survival Mode)
  let showCreate = $state(false);
  let newTitle = $state('Aave V3 Risk Report');
  let offeredPriceHbar = $state('24.00');
  let simulatedDataCostHbar = $state('2.40');
  let creating = $state(false);
  let pendingQuoteJob = $state<{ jobId: string; recipient: string; amount: string } | null>(null);
  let txInput = $state('');
  let verifying = $state(false);
  let actionError = $state<string | null>(null);

  const filteredJobs = $derived(
    jobs.filter((j) => {
      const matchesSearch =
        !search ||
        j.id.toLowerCase().includes(search.toLowerCase()) ||
        j.title.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || j.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
  );

  const selectedEvidence = $derived<EvidencePayload | null>(
    receipt
      ? {
          title: `Job Receipt · ${receipt.jobId}`,
          subtitle: receipt.isSample ? 'Sample Receipt' : 'Verified Receipt',
          status: 'confirmed',
          fields: [
            { label: 'Receipt ID', value: receipt.receiptId, mono: true },
            { label: 'Network', value: receipt.network },
            { label: 'Payment', value: `${formatTinybarToHbar(receipt.revenueUnits)} HBAR` },
            { label: 'Known Cost', value: `${formatTinybarToHbar(receipt.knownCostUnits)} HBAR` },
            { label: 'Net', value: `+${formatTinybarToHbar(receipt.netUnits)} HBAR` },
            { label: 'Report Hash', value: receipt.reportHash, mono: true }
          ],
          links: receipt.explorerLinks,
          json: receipt
        }
      : null
  );

  async function selectJob(job: Job) {
    const request = ++detailRequest;
    selectedJob = job;
    events = [];
    receipt = null;
    loadError = null;
    const receiptPromise = job.status === 'completed'
      ? api.getReceipt(job.id).then((result) => {
        if (request === detailRequest) receipt = result.receipt;
      }).catch(() => undefined)
      : Promise.resolve();
    try {
      const detail = await api.getJob(job.id);
      if (request === detailRequest) events = detail.events;
    } catch (error) {
      if (request === detailRequest) loadError = error instanceof Error ? error.message : 'Failed to load job';
    }
    await receiptPromise;
  }

  async function createNewJob() {
    creating = true;
    actionError = null;
    try {
      const res = await api.createJob({
        title: newTitle,
        requester: 'operator.hiagent.eth',
        targetEns: 'research.hiagent.eth',
        offeredPriceHbar,
        simulatedDataCostHbar
      });
      jobs = [res.job, ...jobs];
      pendingQuoteJob = {
        jobId: res.job.id,
        recipient: res.quote.recipient,
        amount: formatTinybarToHbar(res.quote.amountUnits)
      };
      txInput = `sim:0.0.9999999@${Date.now()}`;
      await selectJob(res.job);
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Failed to create job';
    } finally {
      creating = false;
    }
  }

  async function submitPaymentVerification() {
    if (!pendingQuoteJob || !txInput.trim()) return;
    verifying = true;
    actionError = null;
    try {
      await api.verifyPayment(pendingQuoteJob.jobId, txInput.trim());
      const unsub = subscribeJobEvents(pendingQuoteJob.jobId, (evt) => {
        if (!events.some((e) => e.id === evt.id)) {
          events = [...events, evt];
        }
        if (evt.stage === 'settle' && evt.status === 'completed') {
          void api.getJobs().then((r) => {
            jobs = r.jobs;
            const updated = jobs.find((j) => j.id === pendingQuoteJob?.jobId);
            if (updated) void selectJob(updated);
          });
          unsub();
        }
      });
      showCreate = false;
      pendingQuoteJob = null;
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Payment verification failed';
    } finally {
      verifying = false;
    }
  }

  onMount(async () => {
    try {
      const res = await api.getJobs();
      jobs = res.jobs;
      if (jobs[0]) void selectJob(jobs[0]);
    } catch (error) {
      loadError = error instanceof Error ? error.message : 'Failed to load jobs';
    } finally {
      loading = false;
    }
  });
</script>

<div class="space-y-6">
  <PageHeader
    title="Jobs"
    description="Autonomous work orders, payment verification, execution trace, and verifiable receipts"
  >
    {#snippet actions()}
      <button
        type="button"
        onclick={() => (showCreate = !showCreate)}
        class="hi-focus inline-flex items-center gap-1.5 rounded-lg bg-[#2dd4bf] px-3.5 py-2 text-xs font-semibold text-[#06221e] hover:bg-[#5eead4]"
      >
        <Plus class="h-3.5 w-3.5" />
        <span>New Job (Operator)</span>
      </button>
    {/snippet}
  </PageHeader>

  {#if showCreate}
    <section class="hi-card-mint p-5 space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-white">Operator Run: Quote → Pay → Verify</h2>
        <button
          type="button"
          onclick={() => (showCreate = false)}
          class="text-xs text-[#8b9aa0] hover:text-white"
        >
          Close
        </button>
      </div>

      {#if actionError}
        <div class="rounded border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">
          {actionError}
        </div>
      {/if}

      {#if !pendingQuoteJob}
        <div class="flex flex-wrap gap-2 text-[11px]">
          <button
            type="button"
            onclick={() => {
              offeredPriceHbar = '24.00';
              simulatedDataCostHbar = '2.40';
              actionError = null;
            }}
            class="hi-focus rounded border border-[#2dd4bf]/40 bg-[#2dd4bf]/10 px-2.5 py-1 text-[#2dd4bf]"
          >
            Scenario A: Profitable (Data 2.40 HBAR → ACCEPT)
          </button>
          <button
            type="button"
            onclick={() => {
              offeredPriceHbar = '24.00';
              simulatedDataCostHbar = '18.00';
              actionError = null;
            }}
            class="hi-focus rounded border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-amber-300"
          >
            Scenario B: Cost Spike (Data 18.00 HBAR → REQUOTE/REFUSE)
          </button>
        </div>
        <div class="grid gap-3 sm:grid-cols-[1fr_140px_140px_auto] items-end">
          <label class="min-w-0 space-y-1 text-xs">
            <span class="text-[#8b9aa0]">Service Title</span>
            <input
              bind:value={newTitle}
              class="w-full rounded-lg border border-[#1e282b] bg-[#0b0f10] px-3 py-2 text-sm text-white"
            />
          </label>
          <label class="space-y-1 text-xs">
            <span class="text-[#8b9aa0]">Offer (HBAR)</span>
            <input
              bind:value={offeredPriceHbar}
              class="w-full rounded-lg border border-[#1e282b] bg-[#0b0f10] px-3 py-2 font-mono text-sm text-white"
            />
          </label>
          <label class="space-y-1 text-xs">
            <span class="text-[#8b9aa0]">Data Cost (HBAR)</span>
            <input
              bind:value={simulatedDataCostHbar}
              class="w-full rounded-lg border border-[#1e282b] bg-[#0b0f10] px-3 py-2 font-mono text-sm text-white"
            />
          </label>
          <button
            type="button"
            disabled={creating}
            onclick={createNewJob}
            class="hi-focus rounded-lg bg-[#2dd4bf] px-4 py-2 text-xs font-semibold text-[#06221e] disabled:opacity-50"
          >
            {creating ? 'Evaluating...' : 'Evaluate & Quote'}
          </button>
        </div>
      {:else}
        <div class="space-y-3 text-xs">
          <p class="text-[#c7d3d7]">
            Quote locked for <strong class="text-white">{pendingQuoteJob.jobId}</strong>: send
            <strong class="text-[#2dd4bf]">{pendingQuoteJob.amount} HBAR</strong> to
            <code class="font-mono text-white">{pendingQuoteJob.recipient}</code> on Hedera Testnet.
          </p>
          <div class="flex flex-wrap items-end gap-3">
            <label class="flex-1 min-w-[260px] space-y-1">
              <span class="text-[#8b9aa0]">Hedera Transaction ID (or sim:... for local rehearsal)</span>
              <input
                bind:value={txInput}
                placeholder="0.0.12345@1748932212.000000000"
                class="w-full rounded-lg border border-[#1e282b] bg-[#0b0f10] px-3 py-2 font-mono text-xs text-white"
              />
            </label>
            <button
              type="button"
              disabled={verifying}
              onclick={submitPaymentVerification}
              class="hi-focus rounded-lg bg-[#2dd4bf] px-4 py-2 text-xs font-semibold text-[#06221e] disabled:opacity-50"
            >
              {verifying ? 'Verifying Mirror Node...' : 'Verify & Run Job'}
            </button>
          </div>
        </div>
      {/if}
    </section>
  {/if}

  <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <StatsCard label="Total Jobs" value={jobs.length} accent="primary" />
    <StatsCard
      label="Completed"
      value={jobs.filter((j) => j.status === 'completed').length}
      accent="success"
    />
    <StatsCard
      label="In Progress"
      value={jobs.filter((j) => !['completed', 'failed'].includes(j.status)).length}
      accent="info"
    />
    <StatsCard
      label="Failed"
      value={jobs.filter((j) => j.status === 'failed').length}
      accent="danger"
    />
  </div>

  {#if loadError}
    <p role="alert" class="rounded-lg border border-red-500/40 p-3 text-sm text-red-300">{loadError}</p>
  {/if}
  {#if loading}
    <div class="hi-card h-64 animate-pulse"></div>
  {:else}
    <div class="grid gap-6 xl:grid-cols-[280px_1fr_320px]">
      <!-- Left: Jobs Queue -->
      <section class="hi-card min-w-0 p-4 space-y-3">
        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#8b9aa0]" />
          <input
            bind:value={search}
            placeholder="Search jobs..."
            class="w-full rounded-lg border border-[#1e282b] bg-[#0e1315] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-[#6d7c82]"
          />
        </div>

        <select
          bind:value={statusFilter}
          aria-label="Filter jobs by status"
          class="w-full rounded-lg border border-[#1e282b] bg-[#0e1315] px-2.5 py-1.5 text-xs text-[#e6edf0]"
        >
          <option value="all">All statuses</option>
          <option value="completed">Completed</option>
          <option value="payment_pending">Payment pending</option>
          <option value="failed">Failed</option>
        </select>

        <div class="space-y-1.5">
          {#each filteredJobs as job}
            <button
              type="button"
              onclick={() => selectJob(job)}
              class="hi-focus flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition {selectedJob?.id === job.id
                ? 'border-[#2dd4bf]/40 bg-[#2dd4bf]/10 text-white'
                : 'border-transparent bg-[#0e1315] text-[#c7d3d7] hover:border-[#1e282b]'}"
            >
              <div class="min-w-0">
                <div class="font-mono font-semibold text-[#2dd4bf]">{job.id}</div>
                <div class="truncate text-[11px] text-[#8b9aa0]">{job.title}</div>
              </div>
              <StatusBadge status={job.status} size="sm" />
            </button>
          {/each}
        </div>
      </section>

      <!-- Center: Execution Trace -->
      {#if selectedJob}
        <section class="hi-card min-w-0 p-5 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-2 border-b border-[#1e282b] pb-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-mono text-sm font-semibold text-[#2dd4bf]">{selectedJob.id}</span>
                <h2 class="text-base font-semibold text-white">{selectedJob.title}</h2>
              </div>
              <p class="mt-1 text-xs text-[#8b9aa0]">{selectedJob.description}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <a
                href="/jobs/{selectedJob.id}/verify"
                class="hi-focus rounded-lg border border-[#1e282b] bg-[#0e1315] px-3 py-1.5 text-xs font-medium text-[#e6edf0] hover:border-[#2dd4bf]/40"
              >
                Public Verify
              </a>
              <a
                href="/jobs/{selectedJob.id}"
                class="hi-focus rounded-lg border border-[#2dd4bf]/40 bg-[#2dd4bf]/10 px-3 py-1.5 text-xs font-medium text-[#2dd4bf] hover:bg-[#2dd4bf]/20"
              >
                Open Full Report →
              </a>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-3 text-xs">
            <div class="rounded-lg bg-[#0e1315] p-3">
              <div class="text-[#8b9aa0]">Payment</div>
              <div class="mt-1 font-mono text-sm font-semibold text-white">
                {formatTinybarToHbar(selectedJob.paymentUnits)} HBAR
              </div>
            </div>
            <div class="rounded-lg bg-[#0e1315] p-3">
              <div class="text-[#8b9aa0]">Known Cost</div>
              <div class="mt-1 font-mono text-sm font-semibold text-white">
                {formatTinybarToHbar(selectedJob.knownCostUnits)} HBAR
              </div>
            </div>
            <div class="rounded-lg bg-[#0e1315] p-3">
              <div class="text-[#8b9aa0]">Net</div>
              <div class="mt-1 font-mono text-sm font-semibold text-[#2dd4bf]">
                +{formatTinybarToHbar(
                  subSameAssetUnits(selectedJob.paymentUnits, selectedJob.knownCostUnits, 'HBAR', 'HBAR')
                )} HBAR
              </div>
            </div>
          </div>

          <div class="space-y-2.5">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-[#8b9aa0]">
              Execution Trace
            </h3>
            {#each events as evt}
              <div class="flex flex-col gap-2 rounded-lg border border-[#1e282b] bg-[#0e1315] p-3 text-xs sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span class="font-semibold capitalize text-white">{evt.stage}</span>
                    <span class="min-w-0 break-all font-mono text-[11px] text-[#2dd4bf]">{evt.actor}</span>
                  </div>
                  <p class="mt-1 [overflow-wrap:anywhere] text-[#b7c4c9]">{evt.message}</p>
                </div>
                <div class="flex shrink-0 items-center gap-2 sm:block sm:text-right">
                  <StatusBadge status={evt.status} size="sm" />
                  {#if evt.durationMs != null}
                    <div class="font-mono text-[11px] text-[#6d7c82] sm:mt-1">
                      {(evt.durationMs / 1000).toFixed(1)}s
                    </div>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        </section>
      {/if}

      <EvidenceInspector evidence={selectedEvidence} />
    </div>
  {/if}
</div>
