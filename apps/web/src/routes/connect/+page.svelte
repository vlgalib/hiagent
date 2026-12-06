<script lang="ts">
  import { PageHeader, StatsCard } from '@hiai-gg/hiai-ui';
  import { Check, Copy, Play, Terminal } from 'lucide-svelte';
  import { API_BASE, getOperatorToken } from '$lib/api';

  let copiedId = $state<string | null>(null);
  let liveOutput = $state<string | null>(null);
  let testing = $state(false);

  const stdioConfig = JSON.stringify(
    {
      mcpServers: {
        hiagent: {
          command: 'bun',
          args: ['run', '--cwd', '/mnt/data/projects/hack', 'mcp']
        }
      }
    },
    null,
    2
  );

  const httpMcpSnippet = `curl -X POST ${API_BASE}/mcp \\
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $OPERATOR_TOKEN" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;

  const discoverSnippet = `curl ${API_BASE}/api/v1/discover`;

  const cliSnippet = `bun run apps/api/src/scripts/customer-cli.ts`;

  const mcpTools = [
    { name: 'hiagent_discover', scope: 'Operator', desc: 'Discover service offer, ENSv2 identities, and Hedera payment details' },
    { name: 'hiagent_simulate_quote', scope: 'Operator', desc: 'Run Survival Mode & Smart Quote simulation (no ledger side effects)' },
    { name: 'hiagent_get_job_receipt', scope: 'Operator', desc: 'Fetch Public Job Receipt, SHA-256 hash, and HashScan explorer links' },
    { name: 'hiagent_evaluate_policy', scope: 'Operator', desc: 'Evaluate deterministic Treasury Policy rules (ALLOW / DENY)' },
    { name: 'hiagent_list_agents', scope: 'Operator', desc: 'List registered agents and live Sepolia ENSv2 status' },
    { name: 'hiagent_get_treasury', scope: 'Operator', desc: 'Read separate Hedera HBAR and Sepolia ETH balances & ledger' }
  ];

  const endpoints = [
    { method: 'GET', path: '/api/v1/discover', auth: 'Public', desc: 'Machine-readable agent & capability discovery' },
    { method: 'POST', path: '/mcp', auth: 'Bearer operator token', desc: 'MCP JSON-RPC 2.0 endpoint (initialize, tools/list, tools/call)' },
    { method: 'POST', path: '/quotes/simulate', auth: 'Public', desc: 'Isolated Economy Sandbox & Survival Mode quote check' },
    { method: 'POST', path: '/jobs', auth: 'X-Operator-Token', desc: 'Create job with ENSv2 discovery & Smart Quote lock' },
    { method: 'POST', path: '/jobs/:id/payment/verify', auth: 'X-Operator-Token', desc: 'Verify Hedera Mirror Node payment & start execution' },
    { method: 'GET', path: '/jobs/:id/events', auth: 'Public (SSE)', desc: 'Real-time execution stream with Last-Event-ID replay' },
    { method: 'GET', path: '/jobs/:id/verify', auth: 'Public', desc: 'Read-only Public Job Receipt & trust boundaries' }
  ];

  async function copyText(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    copiedId = id;
    setTimeout(() => (copiedId = null), 1600);
  }

  async function testDiscover() {
    testing = true;
    try {
      const res = await fetch(`${API_BASE}/api/v1/discover`);
      liveOutput = JSON.stringify(await res.json(), null, 2);
    } finally {
      testing = false;
    }
  }

  async function testMcpTools() {
    const token = getOperatorToken();
    if (!token) {
      liveOutput = 'Unlock Operator Mode before testing MCP.';
      return;
    }
    testing = true;
    try {
      const res = await fetch(`${API_BASE}/mcp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
      });
      liveOutput = JSON.stringify(await res.json(), null, 2);
    } finally {
      testing = false;
    }
  }
</script>

<div class="space-y-6">
  <PageHeader
    title="Agent API & MCP"
    description="Connect external AI agents via Model Context Protocol (MCP) or HTTP REST + SSE"
  />

  <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <StatsCard label="Agent Interfaces" value="REST · SSE · MCP" accent="primary" />
    <StatsCard label="MCP Tools" value={mcpTools.length} accent="success" />
    <StatsCard label="ENSv2 Entrypoint" value="hiagent-demo.eth" accent="info" />
    <StatsCard label="Base API URL" value={API_BASE} accent="violet" />
  </div>

  <!-- Live Interactive Tester -->
  <section class="hi-card-mint p-5 space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-sm font-semibold text-white">Live Connection Tester</h2>
        <p class="text-xs text-[#8b9aa0]">
          Test machine-readable discovery and MCP JSON-RPC directly against the running backend.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={testing}
          onclick={testDiscover}
          class="hi-focus inline-flex items-center gap-1.5 rounded-lg bg-[#2dd4bf] px-3.5 py-2 text-xs font-semibold text-[#06221e] disabled:opacity-50"
        >
          <Play class="h-3.5 w-3.5" />
          <span>Test GET /api/v1/discover</span>
        </button>
        <button
          type="button"
          disabled={testing}
          onclick={testMcpTools}
          class="hi-focus inline-flex items-center gap-1.5 rounded-lg border border-[#2dd4bf]/40 bg-[#111618] px-3.5 py-2 text-xs font-medium text-[#2dd4bf] disabled:opacity-50"
        >
          <Terminal class="h-3.5 w-3.5" />
          <span>Test MCP tools/list</span>
        </button>
      </div>
    </div>

    {#if liveOutput}
      <pre class="max-h-72 overflow-auto rounded-lg border border-[#1e282b] bg-[#080b0c] p-3 font-mono text-[11px] leading-relaxed text-[#a8c2c7]">{liveOutput}</pre>
    {/if}
  </section>

  <div class="grid gap-6 lg:grid-cols-2">
    <!-- MCP Integration -->
    <section class="hi-card min-w-0 p-5 space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-sm font-semibold text-white">1. Model Context Protocol (MCP)</h2>
          <p class="text-xs text-[#8b9aa0]">Supports both stdio (Claude / Cursor / Antigravity) and HTTP POST /mcp</p>
        </div>
        <button
          type="button"
          onclick={() => copyText('stdio', stdioConfig)}
          class="hi-focus inline-flex items-center gap-1 rounded border border-[#1e282b] px-2.5 py-1 text-xs text-[#8b9aa0] hover:text-white"
        >
          {#if copiedId === 'stdio'}
            <Check class="h-3.5 w-3.5 text-[#2dd4bf]" /> Copied
          {:else}
            <Copy class="h-3.5 w-3.5" /> Copy JSON
          {/if}
        </button>
      </div>

      <pre class="overflow-x-auto rounded-lg border border-[#1e282b] bg-[#080b0c] p-3 font-mono text-[11px] text-[#a8c2c7]">{stdioConfig}</pre>

      <div class="space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="text-[#8b9aa0]">HTTP JSON-RPC (<code class="text-[#c7d3d7]">POST /mcp</code>)</span>
          <button
            type="button"
            onclick={() => copyText('httpmcp', httpMcpSnippet)}
            class="text-[#2dd4bf] hover:underline"
          >
            {copiedId === 'httpmcp' ? 'Copied' : 'Copy curl'}
          </button>
        </div>
        <pre class="overflow-x-auto rounded-lg border border-[#1e282b] bg-[#080b0c] p-3 font-mono text-[11px] text-[#a8c2c7]">{httpMcpSnippet}</pre>
      </div>

      <div class="space-y-2 pt-1">
        <h3 class="text-xs font-semibold uppercase tracking-wider text-[#8b9aa0]">Available MCP Tools</h3>
        <div class="space-y-1.5">
          {#each mcpTools as t}
            <div class="rounded-lg border border-[#1e282b] bg-[#0e1315] p-2.5 text-xs">
              <div class="flex items-center justify-between">
                <code class="font-mono font-semibold text-[#2dd4bf]">{t.name}</code>
                <span class="text-[10px] text-[#8b9aa0]">{t.scope}</span>
              </div>
              <div class="mt-0.5 text-[#b7c4c9]">{t.desc}</div>
            </div>
          {/each}
        </div>
      </div>
    </section>

    <!-- REST + SSE + CLI Integration -->
    <section class="hi-card min-w-0 p-5 space-y-4">
      <h2 class="text-sm font-semibold text-white">2. HTTP REST, SSE & External CLI</h2>
      <p class="text-xs text-[#8b9aa0]">
        External agents can discover capabilities, request a Smart Quote, pay on Hedera Testnet,
        and verify receipts programmatically.
      </p>

      <div class="space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <span class="text-[#8b9aa0]">1-Command E2E External Customer CLI</span>
          <button
            type="button"
            onclick={() => copyText('cli', cliSnippet)}
            class="text-[#2dd4bf] hover:underline"
          >
            {copiedId === 'cli' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre class="overflow-x-auto rounded-lg border border-[#1e282b] bg-[#080b0c] p-3 font-mono text-[11px] text-[#a8c2c7]">{cliSnippet}</pre>

        <div class="flex items-center justify-between pt-1">
          <span class="text-[#8b9aa0]">Service Discovery</span>
          <button
            type="button"
            onclick={() => copyText('disc', discoverSnippet)}
            class="text-[#2dd4bf] hover:underline"
          >
            {copiedId === 'disc' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre class="overflow-x-auto rounded-lg border border-[#1e282b] bg-[#080b0c] p-3 font-mono text-[11px] text-[#a8c2c7]">{discoverSnippet}</pre>
      </div>

      <div class="overflow-x-auto pt-2">
        <table class="w-full text-left text-xs">
          <thead class="border-b border-[#1e282b] text-[#8b9aa0]">
            <tr>
              <th class="py-2 pr-3 font-medium">Method</th>
              <th class="py-2 pr-3 font-medium">Endpoint</th>
              <th class="py-2 pr-3 font-medium">Auth</th>
              <th class="py-2 font-medium">Purpose</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#182022]">
            {#each endpoints as ep}
              <tr>
                <td class="py-2.5 pr-3 font-mono text-[#2dd4bf]">{ep.method}</td>
                <td class="py-2.5 pr-3 font-mono text-white">{ep.path}</td>
                <td class="py-2.5 pr-3 text-[#8b9aa0]">{ep.auth}</td>
                <td class="py-2.5 text-[#c7d3d7]">{ep.desc}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </div>
</div>
