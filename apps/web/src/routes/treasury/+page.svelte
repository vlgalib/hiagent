<script lang="ts">
  import { Button } from '@hiai-gg/hiai-ui/components/ui/button/index';
  import { workspace } from '#lib/workspace.svelte.ts';
  import { formatHbar, short, stateLabel } from '#lib/client.ts';
  import PageHeading from '#lib/PageHeading.svelte';

  const transactions = $derived(workspace.data?.operations.filter((row) => row.receipt) ?? []);
  const proposals = $derived(workspace.data?.operations.filter((row) => row.kind === 'treasury') ?? []);
</script>

<PageHeading label="Settlement" title="Treasury" summary="Inspect the Hedera Testnet balance, settled transactions and proposals awaiting your review." />
{#if workspace.loading}<p role="status">Loading treasury…</p>
{:else if workspace.data}
  <div class="split">
    <section class="panel stack">
      <h2>Balance</h2><strong class="metric">{formatHbar(workspace.data.balance)}</strong>
      <dl class="fields">
        <div><dt>Network</dt><dd>{workspace.data.mode === 'simulation' ? 'Hedera Testnet simulation' : 'Hedera Testnet · chain 296'}</dd></div>
        <div><dt>Treasury wallet</dt><dd><code>{workspace.data.treasury ?? 'No treasury wallet displayed'}</code></dd></div>
      </dl>
    </section>
    <section class="panel stack">
      <h2>DeFi proposals</h2>
      {#if proposals.length}
        {#each proposals.slice(0, 3) as row (row.id)}
          <div><a class="inline" href={'/governance?id=' + row.id}>{formatHbar(row.amount)} proposal</a><p class="muted">{stateLabel(row.state)}</p></div>
        {/each}
      {:else}<p class="muted">Create a proposal to see the policy decision and approval requirements.</p>{/if}
      <div><Button href="/governance">Review policy</Button></div>
    </section>
  </div>
  <section class="panel stack section-gap">
    <h2>Transactions</h2>
    {#if transactions.length}
      <div class="table-wrap">
        <table>
          <thead><tr><th scope="col">Operation</th><th scope="col">Amount</th><th scope="col">Receipt</th></tr></thead>
          <tbody>
            {#each transactions as row (row.id)}
              <tr><td>{row.kind === 'report' ? 'Report payment' : 'DeFi deposit'}</td><td>{formatHbar(row.amount)}</td><td>
                {#if row.receipt?.explorer}<a class="inline" href={row.receipt.explorer} target="_blank" rel="noreferrer">HashScan · {short(row.receipt.hash)}</a>
                {:else}Simulated · {short(row.receipt?.hash ?? '')}{/if}
              </td></tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}<p class="muted">Confirmed report payments and executed proposals will appear here.</p>{/if}
  </section>
{/if}
