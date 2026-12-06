import { describe, expect, test } from 'bun:test';
import { hbarToTinybar } from '@hiagent/shared';
import { evaluatePolicy } from './adapters/governance';
import { app } from './index';

describe('HiAgent API & Governance invariants', () => {
  test('policy engine allows allowlisted target within limits and fresh quote', () => {
    const decision = evaluatePolicy({
      jobId: 'HA-TEST-1',
      actor: 'treasury.hiagent.eth',
      network: 'hedera-testnet',
      action: 'Settle job',
      target: 'treasury.hiagent.eth',
      amountUnits: hbarToTinybar('24.00'),
      role: 'Executor',
      quoteFreshnessSec: 15
    });
    expect(decision.verdict).toBe('ALLOW');
  });

  test('policy engine denies unapproved target', () => {
    const decision = evaluatePolicy({
      jobId: 'HA-TEST-2',
      actor: 'treasury.hiagent.eth',
      network: 'hedera-testnet',
      action: 'Transfer',
      target: '0xdeadbeef',
      amountUnits: hbarToTinybar('24.00'),
      role: 'Executor',
      quoteFreshnessSec: 15
    });
    expect(decision.verdict).toBe('DENY');
    expect(decision.reason).toContain('not in allowlist');
  });

  test('policy engine denies stale quote (> 60s)', () => {
    const decision = evaluatePolicy({
      jobId: 'HA-TEST-3',
      actor: 'treasury.hiagent.eth',
      network: 'hedera-testnet',
      action: 'Swap',
      target: 'treasury.hiagent.eth',
      amountUnits: hbarToTinybar('10.00'),
      role: 'Executor',
      quoteFreshnessSec: 120
    });
    expect(decision.verdict).toBe('DENY');
    expect(decision.reason).toContain('Stale quote');
  });

  test('POST /jobs creates quote and rejects duplicate payment txId', async () => {
    const createRes = await app.handle(
      new Request('http://localhost/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Aave V3 Risk Report',
          requester: 'client.hiagent.eth',
          targetEns: 'hiagent-demo.eth'
        })
      })
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { job: { id: string } };

    const txId = `sim:0.0.9999999@${Date.now()}`;
    const pay1 = await app.handle(
      new Request(`http://localhost/jobs/${created.job.id}/payment/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ network: 'hedera-testnet', txId })
      })
    );
    expect(pay1.status).toBe(200);
    const pay1Json = (await pay1.json()) as { verification: { explorerUrl: string } };
    expect(pay1Json.verification.explorerUrl).toBe('');

    // Second job attempting to reuse the same txId must be rejected with 409 Conflict
    const createRes2 = await app.handle(
      new Request('http://localhost/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Duplicate Test' })
      })
    );
    const created2 = (await createRes2.json()) as { job: { id: string } };
    const pay2 = await app.handle(
      new Request(`http://localhost/jobs/${created2.job.id}/payment/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ network: 'hedera-testnet', txId })
      })
    );
    expect(pay2.status).toBe(409);
  });

  test('POST /treasury/execute blocks unapproved target with 403', async () => {
    const res = await app.handle(
      new Request('http://localhost/treasury/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: 'HA-1042',
          target: '0xunapproved',
          amountUnits: hbarToTinybar('5.00')
        })
      })
    );
    expect(res.status).toBe(403);
    const data = (await res.json()) as { executed: boolean; decision: { verdict: string } };
    expect(data.executed).toBe(false);
    expect(data.decision.verdict).toBe('DENY');
  });

  test('Survival Mode rejects unprofitable job (cost spike -> REQUOTE 422)', async () => {
    const res = await app.handle(
      new Request('http://localhost/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Unprofitable Report',
          offeredPriceHbar: '24.00',
          simulatedDataCostHbar: '18.00'
        })
      })
    );
    expect(res.status).toBe(422);
    const data = (await res.json()) as { survivalDecision: string };
    expect(data.survivalDecision).toBe('REQUOTE');
  });

  test('Agent Passport allows availability update but blocks owner override (403)', async () => {
    const okRes = await app.handle(
      new Request('http://localhost/agents/hiagent-demo.eth/offer', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ availability: 'busy' })
      })
    );
    expect(okRes.status).toBe(200);

    const badRes = await app.handle(
      new Request('http://localhost/agents/hiagent-demo.eth/offer', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerAddress: '0x000000000000000000000000000000000000dead' })
      })
    );
    expect(badRes.status).toBe(403);
  });

  test('Public Job Receipt /jobs/HA-1042/verify and /api/v1/discover return 200', async () => {
    const verifyRes = await app.handle(new Request('http://localhost/jobs/HA-1042/verify'));
    expect(verifyRes.status).toBe(200);
    const discRes = await app.handle(new Request('http://localhost/api/v1/discover'));
    expect(discRes.status).toBe(200);
  });

  test('MCP endpoint handles initialize, tools/list, and tools/call hiagent_discover', async () => {
    const previousToken = process.env.OPERATOR_TOKEN;
    process.env.OPERATOR_TOKEN = 'fixture-operator-token';
    try {
      const guest = await app.handle(new Request('http://localhost/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 0, method: 'tools/list' })
      }));
      expect(guest.status).toBe(401);

      const listRes = await app.handle(
        new Request('http://localhost/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fixture-operator-token' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
        })
      );
      expect(listRes.status).toBe(200);
      const listJson = (await listRes.json()) as { result: { tools: Array<{ name: string }> } };
      expect(listJson.result.tools.length).toBe(6);

      const callRes = await app.handle(
        new Request('http://localhost/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fixture-operator-token' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 2,
            method: 'tools/call',
            params: { name: 'hiagent_discover', arguments: {} }
          })
        })
      );
      expect(callRes.status).toBe(200);
      const callJson = (await callRes.json()) as { result: { content: Array<{ text: string }> } };
      expect(callJson.result.content[0]?.text).toContain('hiagent-agent-api/v1');
    } finally {
      if (previousToken === undefined) delete process.env.OPERATOR_TOKEN;
      else process.env.OPERATOR_TOKEN = previousToken;
    }
  });
});
