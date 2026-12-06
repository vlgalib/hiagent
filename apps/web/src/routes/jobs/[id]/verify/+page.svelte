<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { PageHeader, StatsCard, StatusBadge } from '@hiai-gg/hiai-ui';
  import { CheckCircle2, ExternalLink, ShieldCheck } from 'lucide-svelte';
  import {
    formatTinybarToHbar,
    type Job,
    type JobReceipt,
    type Quote
  } from '@hiagent/shared';
  import { api } from '$lib/api';

  const jobId = $derived(page.params.id ?? '');
  let loading = $state(true);
  let error = $state<string | null>(null);
  let job = $state<Job | null>(null);
  let quote = $state<Quote | null>(null);
  let receipt = $state<JobReceipt | null>(null);
  let reportMeta = $state<{
    id: string;
    reportHash: string;
    snapshotAt: string;
    sources: Array<{ name: string; url: string; snapshotAt: string; summary: string }>;
    limitations: string[];
    markdown: string;
  } | null>(null);
  let trustBoundaries = $state<{
    onChainVerified: string[];
    serviceAttested: string[];
    estimatedOnly: string[];
  } | null>(null);

  let computedHash = $state<string | null>(null);
  let hashMatch = $state<boolean | null>(null);

  const isSimulatedPayment = $derived(Boolean(receipt?.paymentTxId?.startsWith('sim:')));
  const verificationModeLabel = $derived(
    receipt?.isSample
      ? 'SAMPLE RECORD'
      : isSimulatedPayment
        ? 'SIMULATED'
        : 'LIVE VERIFIED'
  );
  const filteredExplorerLinks = $derived(
    (receipt?.explorerLinks ?? []).filter(
      (l) => !l.url.includes('sim%3A') && !l.url.includes('sim:')
    )
  );
  const hcsAnchorLink = $derived(
    filteredExplorerLinks.find((l) => l.url.includes('/topic/')) ?? null
  );
  const paymentStatusLabel = $derived(
    receipt?.isSample
      ? 'SAMPLE RECORD (seed)'
      : isSimulatedPayment
        ? 'SIMULATED (local rehearsal, no on-chain HBAR transfer)'
        : 'CONFIRMED ON HEDERA'
  );
  const hcsStatusLabel = $derived(
    hcsAnchorLink ? hcsAnchorLink.label : 'Not anchored on Hedera HCS'
  );

  async function verifyArtifactIntegrity() {
    if (!reportMeta) return;
    const encoded = new TextEncoder().encode(reportMeta.markdown);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    computedHash = `sha256:${hex}`;
    hashMatch = computedHash === reportMeta.reportHash;
  }

  onMount(async () => {
    try {
      const res = await api.getPublicVerify(jobId);
      job = res.job;
      quote = res.quote;
      receipt = res.receipt;
      reportMeta = res.reportMeta;
      trustBoundaries = res.trustBoundaries;
    } catch (e) {
      error = e instanceof Error ? e.message : 'Receipt verification unavailable';
    } finally {
      loading = false;
    }
  });
</script>

<div class="space-y-6">
  <PageHeader
    title="Public Job Receipt · {jobId}"
    description="Read-only cryptographic & financial verification (no secrets, no signing access)"
  >
    {#snippet actions()}
      <StatusBadge status={receipt ? 'confirmed' : 'pending'} />
    {/snippet}
  </PageHeader>

  {#if loading}
    <div class="hi-card h-64 animate-pulse"></div>
  {:else if error || !job || !receipt}
    <div class="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
      {error ?? 'Public receipt not found'}
    </div>
  {:else}
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatsCard
        label="Confirmed Payment"
        value="{formatTinybarToHbar(receipt.revenueUnits)} {receipt.asset}"
        accent="primary"
      />
      <StatsCard
        label="Actual Known Cost"
        value="{formatTinybarToHbar(receipt.knownCostUnits)} {receipt.asset}"
        accent="info"
      />
      <StatsCard
        label="Net Operating Result"
        value="+{formatTinybarToHbar(receipt.netUnits)} {receipt.asset}"
        accent="success"
      />
      <StatsCard
        label="Verification Mode"
        value={verificationModeLabel}
        accent="violet"
      />
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <!-- Receipt & Trust Boundaries -->
      <section class="hi-card p-5 space-y-4">
        <div class="flex items-center gap-2 border-b border-[#1e282b] pb-3">
          <ShieldCheck class="h-4 w-4 text-[#2dd4bf]" />
          <h2 class="text-sm font-semibold text-white">Verified Receipt & Trust Boundaries</h2>
        </div>

        <dl class="space-y-2.5 text-xs">
          <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
            <dt class="text-[#8b9aa0]">Receipt ID</dt>
            <dd class="font-mono text-white">{receipt.receiptId}</dd>
          </div>
          <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
            <dt class="text-[#8b9aa0]">Agent Identity (ENS)</dt>
            <dd class="font-mono text-[#2dd4bf]">{job.assignedAgents.join(', ')}</dd>
          </div>
          <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
            <dt class="text-[#8b9aa0]">Network & Asset</dt>
            <dd class="text-white">{receipt.network} · {receipt.asset}</dd>
          </div>
          <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
            <dt class="text-[#8b9aa0]">Payment Status</dt>
            <dd class="font-mono {isSimulatedPayment ? 'text-amber-300' : receipt.isSample ? 'text-[#8b9aa0]' : 'text-[#2dd4bf]'} text-right">
              {paymentStatusLabel}
            </dd>
          </div>
          <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
            <dt class="text-[#8b9aa0]">Hedera HCS Record</dt>
            <dd class="font-mono text-white text-right">{hcsStatusLabel}</dd>
          </div>
          <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
            <dt class="text-[#8b9aa0]">Payment Tx ID</dt>
            <dd class="font-mono {isSimulatedPayment ? 'text-amber-300' : 'text-[#2dd4bf]'} break-all text-right">
              {receipt.paymentTxId ?? '—'}
            </dd>
          </div>
          <div class="flex justify-between gap-3 border-b border-[#192124] pb-2">
            <dt class="text-[#8b9aa0]">Policy Decision</dt>
            <dd class="font-mono text-white">{receipt.policyDecisionId ?? '—'}</dd>
          </div>
        </dl>

        {#if trustBoundaries}
          <div class="grid gap-2 text-[11px] pt-1">
            <div class="rounded-lg border border-[#2dd4bf]/30 bg-[#2dd4bf]/10 p-2.5">
              <strong class="text-[#2dd4bf]">On-Chain Verified:</strong>
              <span class="ml-1 text-[#c7d3d7]">
                {trustBoundaries.onChainVerified.join(', ') ||
                  (isSimulatedPayment
                    ? 'Simulated payment (off-chain rehearsal)'
                    : 'Sample record (not on-chain)')}
              </span>
            </div>
            <div class="rounded-lg border border-[#1e282b] bg-[#0e1315] p-2.5">
              <strong class="text-white">Service Attested:</strong>
              <span class="ml-1 text-[#8b9aa0]">{trustBoundaries.serviceAttested.join(', ')}</span>
            </div>
          </div>
        {/if}

        <div class="flex flex-wrap gap-2">
          {#each filteredExplorerLinks as link}
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              class="hi-focus inline-flex items-center gap-1.5 rounded-lg border border-[#2dd4bf]/40 bg-[#2dd4bf]/10 px-3 py-1.5 text-xs text-[#2dd4bf]"
            >
              <span>{link.label}</span>
              <ExternalLink class="h-3.5 w-3.5" />
            </a>
          {/each}
        </div>
      </section>

      <!-- Artifact Hash Integrity Check -->
      <section class="hi-card p-5 space-y-4">
        <div class="flex items-center justify-between border-b border-[#1e282b] pb-3">
          <h2 class="text-sm font-semibold text-white">Artifact Integrity Verification</h2>
          {#if reportMeta}
            <button
              type="button"
              onclick={verifyArtifactIntegrity}
              class="hi-focus rounded-lg bg-[#2dd4bf] px-3 py-1.5 text-xs font-semibold text-[#06221e] hover:bg-[#5eead4]"
            >
              Recompute SHA-256
            </button>
          {/if}
        </div>

        <div class="space-y-2 text-xs">
          <div class="text-[#8b9aa0]">Recorded Artifact Digest:</div>
          <div class="rounded-lg border border-[#1e282b] bg-[#0e1315] p-2.5 font-mono text-[11px] text-[#e6edf0] break-all">
            {receipt.reportHash}
          </div>
        </div>

        {#if computedHash}
          <div
            class="rounded-lg border p-3 text-xs {hashMatch
              ? 'border-[#2dd4bf]/40 bg-[#2dd4bf]/10 text-[#a7f3d0]'
              : 'border-red-500/40 bg-red-500/10 text-red-300'}"
          >
            <div class="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 class="h-4 w-4" />
              <span>{hashMatch ? 'SHA-256 MATCH VERIFIED' : 'HASH MISMATCH'}</span>
            </div>
            <div class="mt-1 font-mono text-[11px] break-all">{computedHash}</div>
          </div>
        {/if}

        <p class="text-[11px] leading-relaxed text-[#8b9aa0]">
          Note: The SHA-256 digest cryptographically proves that this report document has not been
          altered since issuance; it does not independently guarantee the truth of external market
          conclusions.
        </p>

        {#if quote?.breakdown}
          <div class="rounded-lg border border-[#1e282b] bg-[#0e1315] p-3 text-xs space-y-1">
            <div class="font-semibold text-white">Smart Quote Policy ({quote.breakdown.policyVersion})</div>
            <div class="text-[#8b9aa0]">{quote.breakdown.decisionReason}</div>
          </div>
        {/if}
      </section>
    </div>
  {/if}
</div>
