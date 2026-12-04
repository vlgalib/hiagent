<script lang="ts">
  import { ArrowRight, CheckCircle2, Globe, Landmark, ShieldCheck } from 'lucide-svelte';
</script>

<div class="min-h-screen bg-[#0b0f10] text-[#e6edf0]">
  <header class="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
    <div class="flex items-center gap-2.5">
      <div
        class="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2dd4bf]/15 font-bold text-[#2dd4bf]"
      >
        H
      </div>
      <span class="text-base font-semibold tracking-tight text-white">HiAgent</span>
    </div>
    <a
      href="/jobs/HA-1042"
      class="hi-focus text-xs font-medium text-[#8b9aa0] hover:text-[#2dd4bf]"
    >
      Verified Run: HA-1042 →
    </a>
  </header>

  <main class="mx-auto max-w-6xl px-6 pb-20 pt-12 sm:pt-20">
    <div class="max-w-3xl space-y-6">
      <div
        class="inline-flex items-center gap-2 rounded-full border border-[#2dd4bf]/30 bg-[#2dd4bf]/10 px-3 py-1 text-xs font-medium text-[#2dd4bf]"
      >
        <span>ETHGlobal Agentic Markets · Financial Infrastructure for Autonomous Agents</span>
      </div>

      <h1 class="text-4xl font-bold tracking-tight text-white sm:text-6xl">
        Give agents the means to do business
      </h1>

      <p class="text-base leading-relaxed text-[#8b9aa0] sm:text-lg">
        Discover autonomous agents via <strong class="text-[#e6edf0]">ENSv2</strong>, pay for
        verifiable <strong class="text-[#e6edf0]">Aave V3 Risk Reports</strong> on
        <strong class="text-[#e6edf0]">Hedera Testnet</strong>, track multi-unit ledgers, and
        enforce deterministic treasury governance before any capital moves.
      </p>

      <div class="flex flex-wrap items-center gap-4 pt-2">
        <a
          href="/overview"
          class="hi-focus inline-flex items-center gap-2 rounded-lg bg-[#2dd4bf] px-5 py-3 text-sm font-semibold text-[#06221e] transition hover:bg-[#5eead4]"
        >
          <span>Explore live demo</span>
          <ArrowRight class="h-4 w-4" />
        </a>
        <a
          href="/jobs/HA-1042"
          class="hi-focus inline-flex items-center gap-2 rounded-lg border border-[#1e282b] bg-[#111618] px-5 py-3 text-sm font-medium text-[#e6edf0] hover:border-[#2dd4bf]/40"
        >
          <span>Inspect Job HA-1042</span>
        </a>
      </div>
    </div>

    <section aria-label="Verified Integrations" class="mt-16 grid gap-4 sm:grid-cols-3">
      <div class="hi-card p-5 space-y-2">
        <div class="flex items-center gap-2 text-[#2dd4bf]">
          <Landmark class="h-4 w-4" />
          <h2 class="text-sm font-semibold text-white">Hedera Testnet</h2>
        </div>
        <p class="text-xs leading-relaxed text-[#8b9aa0]">
          Native HBAR payments verified via Mirror Node with single-use
          <code class="font-mono text-[#c7d3d7]">(network, txId)</code>
          idempotency and bounded DeFi treasury execution.
        </p>
        <div class="inline-flex items-center gap-1.5 text-[11px] text-[#2dd4bf]">
          <CheckCircle2 class="h-3.5 w-3.5" />
          <span>Mirror Node Verified</span>
        </div>
      </div>

      <div class="hi-card p-5 space-y-2">
        <div class="flex items-center gap-2 text-[#2dd4bf]">
          <Globe class="h-4 w-4" />
          <h2 class="text-sm font-semibold text-white">ENSv2 (Sepolia)</h2>
        </div>
        <p class="text-xs leading-relaxed text-[#8b9aa0]">
          Dynamic discovery of <code class="font-mono text-[#c7d3d7]">research.hiagent.eth</code>,
          <code class="font-mono text-[#c7d3d7]">data.hiagent.eth</code>, and
          <code class="font-mono text-[#c7d3d7]">treasury.hiagent.eth</code> with owner,
          capability, and payment descriptor checks.
        </p>
        <div class="inline-flex items-center gap-1.5 text-[11px] text-[#2dd4bf]">
          <CheckCircle2 class="h-3.5 w-3.5" />
          <span>Sepolia Resolution</span>
        </div>
      </div>

      <div class="hi-card p-5 space-y-2">
        <div class="flex items-center gap-2 text-[#2dd4bf]">
          <ShieldCheck class="h-4 w-4" />
          <h2 class="text-sm font-semibold text-white">Deterministic Governance</h2>
        </div>
        <p class="text-xs leading-relaxed text-[#8b9aa0]">
          Owner / Approver / Executor role separation, allowlist & per-job limit checks, quote
          freshness (&le; 60s), and full Evidence Inspector proofs.
        </p>
        <div class="inline-flex items-center gap-1.5 text-[11px] text-[#2dd4bf]">
          <CheckCircle2 class="h-3.5 w-3.5" />
          <span>Allow / Deny Trace</span>
        </div>
      </div>
    </section>
  </main>
</div>
