<script lang="ts">
  import { Button } from '@hiai-gg/hiai-ui/components/ui/button/index';
  import { formatHbar, type OperationView } from './client';
  import { workspace } from './workspace.svelte';
  let { operation }: { operation: OperationView } = $props();
  let hash = $state('');
  const attempt = $derived(workspace.lastWalletResult[operation.id]);
  const ready = $derived(operation.state === 'quoted' || operation.state === 'approved');
</script>

{#if operation.error}<p class="notice error" role="alert">{operation.error}</p>{/if}
{#if ready}
  <div class="stack">
    <dl class="fields">
      <div><dt>Network</dt><dd>{operation.mode === 'simulation' ? 'Hedera Testnet simulation' : 'Hedera Testnet · chain 296'}</dd></div>
      <div><dt>Wallet</dt><dd><code>{operation.payer}</code></dd></div>
      <div><dt>Recipient</dt><dd><code>{operation.recipient}</code></dd></div>
      <div><dt>Amount</dt><dd><strong>{formatHbar(operation.amount)}</strong></dd></div>
      {#if operation.kind === 'treasury'}<div><dt>Contract call</dt><dd><code>{operation.calldata}</code></dd></div>{/if}
    </dl>
    <div class="action">
      {#if attempt !== 'wallet_opened'}
        <Button onclick={() => workspace.pay(operation)} disabled={!!workspace.busy}>
          {attempt ? 'Resubmit saved hash' : operation.mode === 'simulation' ? 'Simulate ' + (operation.kind === 'report' ? 'payment' : 'execution') : operation.kind === 'report' ? 'Confirm payment in wallet' : 'Confirm execution in wallet'}
        </Button>
      {/if}
    </div>
    {#if operation.mode === 'testnet'}
      {#if attempt === 'wallet_opened'}
        <p class="notice">Check your wallet activity. If a transaction was sent, attach its hash below.</p>
        <div class="action"><Button variant="outline" onclick={() => workspace.clearWalletAttempt(operation)} disabled={!!workspace.busy}>Wallet shows no transaction</Button></div>
      {/if}
      <details open={attempt === 'wallet_opened'}>
        <summary>Attach an existing transaction</summary>
        <form class="action" onsubmit={(e) => { e.preventDefault(); void workspace.attach(operation, hash.trim()); }}>
          <input class="control" aria-label="Transaction hash" placeholder="0x…" bind:value={hash} required maxlength="66" />
          <Button type="submit" variant="outline" disabled={!!workspace.busy}>Verify hash</Button>
        </form>
      </details>
    {/if}
  </div>
{:else if operation.state === 'awaiting_confirmation'}
  <p class="notice" role="status">Waiting for Hedera confirmation. You can leave this page and return.</p>
  {#if operation.pendingHash}<code>{operation.pendingHash}</code>{/if}
{/if}
{#if operation.receipt}
  <div class="stack">
    <h3>{operation.kind === 'report' ? 'Payment receipt' : 'Execution receipt'}</h3>
    <dl class="fields">
      <div><dt>Amount</dt><dd>{formatHbar(operation.amount)}</dd></div>
      <div><dt>Reference</dt><dd><code>{operation.receipt.hash}</code></dd></div>
      <div><dt>Trace ID</dt><dd><code>{operation.traceId}</code></dd></div>
    </dl>
    {#if operation.receipt.explorer}
      <a class="inline" href={operation.receipt.explorer} target="_blank" rel="noreferrer">View transaction on HashScan</a>
    {:else}
      <small>Simulated receipt</small>
    {/if}
  </div>
{/if}

<style>
  summary { cursor: pointer; color: var(--green); margin-bottom: 8px; }
  input { flex: 1 1 13rem; min-width: 0; }
</style>
