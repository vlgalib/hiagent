<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { Button } from '@hiai-gg/hiai-ui/components/ui/button/index';
  import { api, formatHbar, type Identity } from '#lib/client.ts';
  import { workspace } from '#lib/workspace.svelte.ts';
  import PageHeading from '#lib/PageHeading.svelte';

  let name = $state('');
  let subject = $state('');
  let identity = $state<Identity | null>(null);
  let searching = $state(true);
  let error = $state('');
  const verified = $derived(identity?.status === 'verified' || identity?.status === 'simulation');
  const label = $derived(identity ? ({
    verified: 'ENS payment binding verified', simulation: 'Simulated ENS identity', unknown: 'No matching agent',
    unavailable: 'ENS lookup unavailable', unbound: 'ENS payment binding is missing or differs from the configured recipient',
  })[identity.status] : 'Resolving ENS…');

  async function lookup(query?: string) {
    searching = true;
    error = '';
    try {
      identity = await api<Identity>('identity' + (query ? '?name=' + encodeURIComponent(query) : ''));
      if (!query && identity.name) name = identity.name;
    } catch (reason) {
      identity = null;
      error = reason instanceof Error ? reason.message : 'ENS lookup failed.';
    } finally { searching = false; }
  }
  onMount(() => { void lookup(); });

  async function order() {
    if (!workspace.data) return;
    if (!workspace.data.account) {
      await workspace.login();
      if (!workspace.data?.account) return;
    }
    const result = await workspace.quote(subject || workspace.data.subjects[0]);
    if (result) await goto('/jobs?id=' + result.id);
  }
</script>

<PageHeading label="Agent directory" title="Agents" summary="Resolve the Research Agent’s ENS identity and review the service before ordering." />

<div class="split">
  <article class="panel stack">
    <div><p class="eyebrow">Research Agent</p><h2>DeFi Risk Report</h2></div>
    <p class="muted">A written assessment with findings, evidence gaps, cited sources and a payment receipt.</p>
    <form class="stack" onsubmit={(e) => { e.preventDefault(); void lookup(name.trim()); }}>
      <label for="ens-name">Find by ENS name</label>
      <div class="action"><input class="control" id="ens-name" placeholder="Enter an ENS name" maxlength="253" bind:value={name} required /><Button type="submit" variant="outline" disabled={searching}>Resolve ENS</Button></div>
    </form>
    {#if error}<p class="notice error" role="alert">{error}</p>{/if}
    {#if searching}<p role="status">Resolving ENS…</p>
    {:else if identity}
      <p class="notice" role="status">{label}</p>
      <dl class="fields">
        <div><dt>ENS network</dt><dd>{identity.network}</dd></div>
        {#if identity.status !== 'unknown' && identity.name}<div><dt>Agent identity</dt><dd><code>{identity.name}</code></dd></div>{/if}
        {#if identity.address}<div><dt>Resolved address</dt><dd><code>{identity.address}</code></dd></div>{/if}
        {#if identity.paymentAddress}<div><dt>HBAR recipient</dt><dd><code>{identity.paymentAddress}</code></dd></div>{/if}
        <div><dt>Payment network</dt><dd>Hedera Testnet · chain 296</dd></div>
      </dl>
    {/if}
    <hr class="rule" />
    {#if workspace.data}
      <div class="action"><label for="subject">Report topic</label>
        <select class="control" id="subject" bind:value={subject}>
          {#each workspace.data.subjects as option}<option value={option}>{option}</option>{/each}
        </select>
      </div>
      <div class="action">
        <Button onclick={order} disabled={!verified || searching || !!workspace.busy}>Request report</Button>
        <strong>{formatHbar(workspace.data.reportPrice)}</strong>
      </div>
    {:else if workspace.loading}<p role="status">Loading report price…</p>{/if}
  </article>
  <aside class="stack" aria-label="Other agents">
    <article class="panel stack"><h2>Treasury Agent</h2><p class="muted">Reads the testnet balance, prepares a DeFi proposal and tracks execution.</p><a class="inline" href="/treasury">Open Treasury</a></article>
    <article class="panel stack"><h2>Policy Agent</h2><p class="muted">Evaluates proposals against the treasury rules and records the reason for each decision.</p><a class="inline" href="/governance">Open Governance</a></article>
  </aside>
</div>

<style>
  input { flex: 1 1 15rem; min-width: 0; }
  form.stack { gap: 7px; }
</style>
