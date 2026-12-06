import {
  agentRegistry,
  evaluateSmartQuote,
  governanceAdapter
} from './modules';
import { store } from './store/store';

export interface McpJsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export const MCP_TOOLS = [
  {
    name: 'hiagent_discover',
    description:
      'Discover HiAgent services, ENSv2 agent identities, capabilities, pricing, and Hedera payment details.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'hiagent_simulate_quote',
    description:
      'Run isolated Survival Mode & Smart Quote simulation (ACCEPT, REQUOTE, REFUSE, PAUSE) with zero ledger side effects.',
    inputSchema: {
      type: 'object',
      properties: {
        dataCostHbar: { type: 'string', description: 'Estimated data cost in HBAR (e.g. "2.40")' },
        offeredPriceHbar: { type: 'string', description: 'Offered price in HBAR (e.g. "24.00")' },
        minMarginPct: { type: 'number', description: 'Minimum acceptable margin % (default 25)' }
      }
    }
  },
  {
    name: 'hiagent_get_job_receipt',
    description:
      'Fetch the Public Job Receipt, SHA-256 report digest, cost breakdown, and explorer links for a job.',
    inputSchema: {
      type: 'object',
      required: ['jobId'],
      properties: {
        jobId: { type: 'string', description: 'Job ID (e.g. "HA-1042" or "HA-1047")' }
      }
    }
  },
  {
    name: 'hiagent_evaluate_policy',
    description:
      'Evaluate deterministic Treasury Policy rules (ALLOW / DENY) for a target and HBAR amount.',
    inputSchema: {
      type: 'object',
      required: ['target', 'amountUnits'],
      properties: {
        jobId: { type: 'string' },
        target: { type: 'string', description: 'Target ENS or Hedera account' },
        amountUnits: { type: 'string', description: 'Amount in integer tinybars (e.g. "2400000000")' },
        role: { type: 'string', enum: ['Owner', 'Approver', 'Executor'] }
      }
    }
  },
  {
    name: 'hiagent_list_agents',
    description: 'List all registered HiAgent autonomous agents and their ENSv2 verification status.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'hiagent_get_treasury',
    description: 'Fetch separate Hedera Testnet (HBAR) and Sepolia (ETH) treasury balances and ledger.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  }
] as const;

export async function handleMcpRequest(req: McpJsonRpcRequest) {
  const id = req.id ?? null;

  if (req.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'hiagent-mcp', version: '0.1.0' }
      }
    };
  }

  if (req.method === 'notifications/initialized') {
    return null;
  }

  if (req.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: MCP_TOOLS }
    };
  }

  if (req.method === 'tools/call') {
    const name = String(req.params?.name ?? '');
    const args = (req.params?.arguments ?? {}) as Record<string, unknown>;

    try {
      let payload: unknown;
      if (name === 'hiagent_discover') {
        payload = {
          protocol: 'hiagent-agent-api/v1',
          service: 'DeFi Risk Report (Aave V3)',
          agents: agentRegistry.list()
        };
      } else if (name === 'hiagent_simulate_quote') {
        payload = evaluateSmartQuote({
          dataCostHbar: typeof args.dataCostHbar === 'string' ? args.dataCostHbar : undefined,
          offeredPriceHbar:
            typeof args.offeredPriceHbar === 'string' ? args.offeredPriceHbar : undefined,
          minMarginPct: typeof args.minMarginPct === 'number' ? args.minMarginPct : undefined
        });
      } else if (name === 'hiagent_get_job_receipt') {
        const jobId = String(args.jobId ?? 'HA-1042');
        const receipt = store.getReceipt(jobId);
        if (!receipt) throw new Error(`Receipt for ${jobId} not found`);
        payload = receipt;
      } else if (name === 'hiagent_evaluate_policy') {
        payload = governanceAdapter.evaluateAndRecord({
          jobId: typeof args.jobId === 'string' ? args.jobId : 'HA-1042',
          actor: 'treasury.hiagent.eth',
          network: 'hedera-testnet',
          action: 'MCP policy preflight evaluation',
          target: String(args.target ?? '0x9f3d...e7b1'),
          amountUnits: String(args.amountUnits ?? '2400000000'),
          role: (args.role as 'Owner' | 'Approver' | 'Executor') || 'Executor',
          quoteFreshnessSec: 10
        });
      } else if (name === 'hiagent_list_agents') {
        payload = { agents: agentRegistry.list() };
      } else if (name === 'hiagent_get_treasury') {
        payload = store.getTreasurySummary();
      } else {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${name}` }
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }]
        }
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Tool error' }]
        }
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${req.method}` }
  };
}

// Stdio transport when invoked directly via `bun run mcp`
if (import.meta.main) {
  await store.init();
  const decoder = new TextDecoder();
  let buffer = '';

  for await (const chunk of Bun.stdin.stream()) {
    buffer += decoder.decode(chunk, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      try {
        const req = JSON.parse(line) as McpJsonRpcRequest;
        const res = await handleMcpRequest(req);
        if (res) {
          process.stdout.write(JSON.stringify(res) + '\n');
        }
      } catch (err) {
        process.stdout.write(
          JSON.stringify({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: err instanceof Error ? err.message : 'Parse error' }
          }) + '\n'
        );
      }
    }
  }
}
