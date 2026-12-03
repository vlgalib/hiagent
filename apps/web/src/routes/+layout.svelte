<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { Button } from '@hiai-gg/hiai-ui/components/ui/button/index';
  import { workspace } from '#lib/workspace.svelte.ts';
  import { short } from '#lib/client.ts';
  import '../app.css';

  let { children } = $props();
  const links = [['Overview', '/overview'], ['Agents', '/agents'], ['Jobs', '/jobs'], ['Treasury', '/treasury'], ['Governance', '/governance']];
  onMount(() => {
    void workspace.refresh();
    const timer = setInterval(() => { if (workspace.shouldPoll) void workspace.refresh(false); }, 2500);
    return () => clearInterval(timer);
  });
</script>

<header>
  <div class="top">
    <a class="brand" href="/" aria-label="HiAgent home"><span class="mark" aria-hidden="true">H</span> HiAgent</a>
    <nav aria-label="Main navigation">
      {#each links as [label, href]}
        <a {href} aria-current={page.url.pathname === href ? 'page' : undefined}>{label}</a>
      {/each}
    </nav>
    <div class="actions">
      {#if workspace.data?.mode}<span class="network">{workspace.data.mode === 'simulation' ? 'Simulation' : 'Hedera Testnet'}</span>{/if}
      {#if workspace.data?.account}
        <Button size="sm" variant="outline" onclick={() => workspace.logout()} disabled={!!workspace.busy} title="Sign out">{short(workspace.data.account)}</Button>
      {:else if workspace.data}
        <Button size="sm" onclick={() => workspace.login()} disabled={!!workspace.busy}>{workspace.data.mode === 'simulation' ? 'Start simulation' : 'Connect wallet'}</Button>
      {/if}
    </div>
  </div>
</header>

<main>
  {#if workspace.busy}<p class="notice message" role="status">{workspace.busy}</p>{/if}
  {#if workspace.error}<p class="notice error message" role="alert">{workspace.error}</p>{/if}
  {#if workspace.data?.mode === 'simulation'}<p class="simulation-note">Simulation · Sample identities, balances and receipts. No blockchain transactions.</p>{/if}
  {@render children()}
</main>

<style>
  header { border-bottom: 1px solid var(--rule); background: var(--paper); }
  .top { width: min(100% - 96px, 1280px); min-height: 72px; margin: auto; display: flex; gap: 22px; align-items: center; justify-content: space-between; }
  .brand { display: inline-flex; gap: 9px; align-items: center; text-decoration: none; font-size: 1.26rem; font-weight: 680; letter-spacing: -.04em; }
  .mark { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 9px 9px 9px 2px; background: var(--green); color: var(--paper); font-family: Georgia, serif; font-weight: 400; }
  nav { display: flex; align-items: center; gap: clamp(12px, 2vw, 29px); }
  nav a { text-decoration: none; color: var(--soft); font-size: .87rem; font-weight: 560; padding-block: 9px; white-space: nowrap; }
  nav a[aria-current="page"] { color: var(--green); box-shadow: inset 0 -2px var(--green); }
  .actions { display: flex; align-items: center; gap: 12px; }
  .network { white-space: nowrap; font-size: .73rem; color: var(--green); }
  .simulation-note { font-size: .78rem; color: var(--soft); margin-bottom: 12px; }
  .message { margin-bottom: 12px; }
  @media (max-width: 980px) { .network { display: none; } }
  @media (max-width: 850px) {
    .top { width: calc(100% - 40px); display: grid; grid-template-columns: 1fr auto; gap: 4px 8px; padding-top: 9px; }
    nav { grid-row: 2; grid-column: span 2; overflow-x: auto; }
  }
  @media (max-width: 400px) { nav a { font-size: .76rem; } nav { gap: 10px; } }
</style>
