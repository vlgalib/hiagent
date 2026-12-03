import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Address, Hash } from 'viem';
import { createChain, type Evidence } from '../apps/api/src/chain';
import { loadConfig } from '../apps/api/src/config';
import { connectDatabase } from '../apps/api/src/db';
import { subjects } from '../apps/api/src/research';
import { createService, OperationError } from '../apps/api/src/service';
import { createStore } from '../apps/api/src/store';

const address = (value: string) => ('0x' + value.repeat(40)) as Address;
const hash = (value: string) => ('0x' + value.repeat(64)) as Hash;
const config = loadConfig({
  ...process.env, HIAGENT_MODE: 'testnet', ENS_RPC_URL: 'https://example.invalid',
  RESEARCH_ENS: 'research.hiagent.eth', RESEARCH_RECIPIENT: address('1'),
  KIT_URL: 'https://example.invalid', KIT_SESSION_COOKIE: 'fixture-only',
});
const { db, pool } = connectDatabase(config);
const store = createStore(db, config);
const owner = randomUUID();
const payer = address('2');
let evidence: Evidence = { kind: 'pending' };
let failRun = true;
let rpcUnavailable = false;
const chain = {
  ...createChain(config),
  block: async () => 10n,
  identity: async () => ({ name: config.RESEARCH_ENS!, network: 'Ethereum', status: 'verified' as const, paymentAddress: config.RESEARCH_RECIPIENT }),
  verify: async () => {
    if (rpcUnavailable) throw new Error('RPC unavailable');
    return evidence;
  },
};
const service = createService(config, store, chain, async () => {
  if (failRun) throw new Error('Kit unavailable');
  return { provider: 'HiAI Kit', markdown: 'Recovered report', sources: [{ title: 'Aave', url: 'https://aave.com/help/borrowing/liquidations' }] };
});

try {
  const id = randomUUID();
  await service.quote(owner, payer, id, subjects[0]);
  const firstHash = hash('2');
  const pending = await service.submit(owner, payer, id, firstHash);
  assert.equal(pending.state, 'awaiting_confirmation');
  assert.equal(pending.pendingHash, firstHash);

  rpcUnavailable = true;
  await service.verifyPending();
  assert.equal((await service.get(owner, id)).pendingHash, firstHash);
  rpcUnavailable = false;
  evidence = { kind: 'invalid', reason: 'Wrong amount' };
  await service.verifyPending();
  const invalid = await service.get(owner, id);
  assert.equal(invalid.state, 'quoted');
  assert.equal(invalid.confirmedHash, null);
  assert.equal(invalid.error, 'Wrong amount');

  const confirmed = hash('3');
  evidence = { kind: 'confirmed', block: 11n };
  assert.equal((await service.submit(owner, payer, id, confirmed)).state, 'queued');
  await service.runResearch();
  const failed = await service.get(owner, id);
  assert.equal(failed.state, 'retryable');
  assert.equal(failed.confirmedHash, confirmed);

  failRun = false;
  await service.retry(owner, id);
  await service.runResearch();
  const delivered = await service.get(owner, id);
  assert.equal(delivered.state, 'delivered');
  assert.equal(delivered.confirmedHash, confirmed);
  assert.equal(delivered.report?.markdown, 'Recovered report');

  const another = randomUUID();
  await service.quote(owner, payer, another, subjects[1]);
  await assert.rejects(() => service.submit(owner, payer, another, confirmed), (error) => error instanceof OperationError && error.status === 409);
  assert.equal((await service.get(owner, another)).confirmedHash, null);
  assert.equal((await service.get(owner, id)).confirmedHash, confirmed);
  console.info('Recovery acceptance passed: pending hash survives RPC loss, wrong amount is rejected, a paid report retries without charging again, and a cross-order replay fails.');
} finally {
  await pool.end();
}
