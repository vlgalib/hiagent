<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { Button } from '@hiai-gg/hiai-ui/components/ui/button/index';
  import { parseUnits } from 'viem';
  import { workspace } from '#lib/workspace.svelte.ts';
  import { formatHbar, stateLabel } from '#lib/client.ts';
  import PageHeading from '#lib/PageHeading.svelte';
  import OperationPayment from '#lib/OperationPayment.svelte';

  let amount = $state('');
  let inputError = $state('');
  const proposals = $derived(workspace.data?.operations.filter((row) => row.kind === 'treasury') ?? []);
  const selected = $derived(proposals.find((row) => row.id === page.url.searchParams.get('id')) ?? proposals[0]);
  const canPropose = $derived(Boolean(workspace.data?.policyReady && workspace.data.account === workspace.data.treasury));

  async function propose(value: string) {
    inputError = '';
    if (!/^[0-9]{1,10}(?:\.[0-9]{1,8})?$/.test(value) || parseUnits(value, 8) === 0n) {
      inputError = 'Enter a positive HBAR amount with up to eight decimal places.';
      return;
    }
    if (!workspace.data) return;
    if (!workspace.data.account) {
      await workspace.login();
      if (!workspace.data?.account) return;
    }
    const result = await workspace.propose(parseUnits(value, 8).toString());
    if (result) await goto('/governance?id=' + result.id);
  }
</script>

<PageHeading label="Treasury controls" title="Governance" summary="Evaluate a DeFi deposit proposal. An allowed decision requires your separate approval and wallet confirmation." />
{#if workspace.loading}<p role="status">Loading policy…</p>
{:else if workspace.data}
  <div class="split">
    <section class="panel stack">
      <h2>Spending policy</h2>
      <dl class="fields">
        <div><dt>Network</dt><dd>Hedera Testnet</dd></div>
        <div><dt>Maximum per operation</dt><dd>{formatHbar(workspace.data.limit)}</dd></div>
        <div><dt>Eligible destination</dt><dd>Configured DeFi contract and call</dd></div>
        <div><dt>Approval</dt><dd>Treasury wallet confirmation after policy allows</dd></div>
      </dl>
      {#if !workspace.data.policyReady}<p class="notice">Treasury execution is awaiting testnet configuration.</p>
      {:else if canPropose || !workspace.data.account}
        <form class="stack" onsubmit={(e) => { e.preventDefault(); void propose(amount.trim()); }}>
          <label for="amount">Proposed deposit in HBAR</label>
          <div class="action"><input class="control" id="amount" inputmode="decimal" placeholder="Amount" bind:value={amount} required /><Button type="submit" disabled={!!workspace.busy}>Evaluate proposal</Button></div>
        </form>
        {#if inputError}<p class="notice error" role="alert">{inputError}</p>{/if}
      {:else}<p class="notice">Connect the configured treasury wallet to create a proposal.</p>{/if}
    </section>
    <section class="panel stack">
      <h2>Decision detail</h2>
      {#if selected}
        <p class="notice" class:error={selected.decision === 'deny'}><strong>{selected.decision === 'allow' ? 'Allowed' : 'Denied'}</strong> · {selected.reason}</p>
        <dl class="fields"><div><dt>Amount</dt><dd>{formatHbar(selected.amount)}</dd></div><div><dt>Policy limit</dt><dd>{formatHbar(selected.policyLimit)}</dd></div><div><dt>Status</dt><dd>{stateLabel(selected.state)}</dd></div></dl>
        {#if selected.state === 'approval_required'}
          <div><Button onclick={() => workspace.approve(selected)} disabled={!!workspace.busy}>Approve testnet execution</Button></div>
        {/if}
        <OperationPayment operation={selected} />
        {#if selected.state === 'denied'}<p class="muted">No transaction was created.</p>{/if}
      {:else}<p class="muted">Evaluate a proposal to see its decision and reason.</p>{/if}
    </section>
  </div>
  <section class="panel stack section-gap">
    <h2>Decision history</h2>
    {#if proposals.length}
      <div class="table-wrap"><table>
        <thead><tr><th scope="col">Proposed deposit</th><th scope="col">Decision</th><th scope="col">Status</th></tr></thead>
        <tbody>
          {#each proposals as row (row.id)}
            <tr><td><a class="inline" href={'/governance?id=' + row.id}>{formatHbar(row.amount)}</a></td><td>{row.decision === 'allow' ? 'Allowed' : 'Denied'}</td><td>{stateLabel(row.state)}</td></tr>
          {/each}
        </tbody>
      </table></div>
    {:else}<p class="muted">There are no decisions yet.</p>{/if}
  </section>
{/if}

<style>
  form.stack { gap: 7px; }
  input { flex: 1 1 10rem; min-width: 0; }
</style>
