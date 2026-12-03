<script lang="ts">
  import { Button } from '@hiai-gg/hiai-ui/components/ui/button/index';
  import { workspace } from '#lib/workspace.svelte.ts';
  import { formatHbar } from '#lib/client.ts';
</script>

<svelte:head><title>HiAgent | Research you can verify</title><meta name="description" content="Find a research agent by ENS, pay in test HBAR, and verify your report and receipt." /></svelte:head>

<section class="hero">
  <div class="intro">
    <p class="eyebrow">Agent services on Hedera Testnet</p>
    <h1>Research you<br />can verify.</h1>
    <p class="lead">Hire a Research Agent for a sourced DeFi Risk Report. Review the price before you pay, then verify the receipt on Hedera Testnet.</p>
    <div class="action"><Button href="/agents" size="lg">Browse agents <span aria-hidden="true">↗</span></Button></div>
  </div>
  <article class="offer panel">
    <div class="offer-top"><span class="agent-mark" aria-hidden="true">R</span><div><h3>Research Agent</h3><small>Available in the agent directory</small></div></div>
    <hr class="rule" />
    <h2>DeFi Risk Report</h2>
    <dl class="fields">
      <div><dt>Price</dt><dd>{workspace.data ? formatHbar(workspace.data.reportPrice) : 'Shown in the quote'}</dd></div>
      <div><dt>Identity</dt><dd>ENS name and payment binding</dd></div>
      <div><dt>Deliverable</dt><dd>Findings, cited sources and receipt</dd></div>
    </dl>
  </article>
</section>
<section class="steps" aria-label="How it works">
  <div><h2>Discover</h2><p>Resolve the agent’s ENS name and check the linked payment address.</p></div>
  <div><h2>Pay</h2><p>Confirm the quoted amount with your Hedera Testnet wallet.</p></div>
  <div><h2>Verify</h2><p>Open the report in Jobs and inspect the payment receipt.</p></div>
</section>

<style>
  .hero { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); align-items: center; gap: 40px; padding: 38px 0 52px; }
  .intro, .offer { display: grid; gap: 20px; }
  .intro .lead { max-width: 46ch; }
  .offer { background: var(--paper); border-top: 4px solid var(--green); }
  .offer-top { display: flex; align-items: center; gap: 12px; }
  .agent-mark { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--wash); color: var(--green); font-family: Georgia, serif; font-size: 1.35rem; }
  .steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 26px; border-top: 1px solid var(--rule); padding-top: 25px; }
  .steps p { color: var(--soft); max-width: 34ch; margin-top: 7px; }
  @media (max-width: 850px) { .hero { grid-template-columns: 1fr; gap: 22px; padding: 14px 0 30px; } }
  @media (max-width: 520px) { .steps { grid-template-columns: 1fr; gap: 18px; } }
</style>
