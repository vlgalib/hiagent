import { createHash } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { Elysia, t } from 'elysia';
import { isAddress, type Address, type Hash } from 'viem';
import { createAuth } from './auth';
import { createChain, HEDERA_CHAIN_ID } from './chain';
import { loadConfig } from './config';
import { connectDatabase } from './db';
import { subjects } from './research';
import { walletAddress } from './schema';
import { createService, OperationError } from './service';
import { createStore, view } from './store';

const config = loadConfig();
const { db, pool } = connectDatabase(config);
const auth = createAuth(config, pool);
const chain = createChain(config);
const store = createStore(db, config);
const service = createService(config, store, chain);
const mode = config.HIAGENT_MODE;
const origin = new URL(config.PUBLIC_WEB_URL).origin;
const policyReady = mode === 'simulation' || Boolean(config.TREASURY_ACCOUNT && config.TREASURY_DEFI_TARGET && config.TREASURY_DEFI_CALLDATA);
const session = (request: Request) => auth.api.getSession({ headers: request.headers });

async function actor(request: Request, required: true): Promise<{ id: string; wallet: Address }>;
async function actor(request: Request, required?: false): Promise<{ id: string; wallet: Address } | null>;
async function actor(request: Request, required = false) {
  const current = await session(request);
  if (!current) {
    if (required) throw new OperationError(401, 'Connect a wallet to continue.');
    return null;
  }
  if (mode === 'simulation') {
    const wallet = ('0x' + createHash('sha256').update(current.user.id).digest('hex').slice(0, 40)) as Address;
    return { id: current.user.id, wallet };
  }
  const [record] = await db.select({ address: walletAddress.address }).from(walletAddress).where(and(
    eq(walletAddress.userId, current.user.id), eq(walletAddress.chainId, HEDERA_CHAIN_ID), eq(walletAddress.isPrimary, true),
  )).limit(1);
  if (!record || !isAddress(record.address)) {
    if (required) throw new OperationError(401, 'Sign in with a Hedera Testnet wallet.');
    return null;
  }
  return { id: current.user.id, wallet: record.address.toLowerCase() as Address };
}

const uuid = t.String({ pattern: '^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$' });
const params = t.Object({ id: uuid });

const api = new Elysia({ serve: { maxRequestBodySize: 64 * 1024 } })
  .onRequest(({ request, set }) => {
    set.headers['cache-control'] = 'no-store';
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && request.headers.get('origin') !== origin)
      return new Response('Request origin rejected', { status: 403 });
  })
  .onError(({ error, code, set }) => {
    if (error instanceof OperationError) {
      set.status = error.status;
      return { message: error.message };
    }
    if (code === 'VALIDATION' || code === 'PARSE') {
      set.status = 400;
      return { message: 'Invalid request.' };
    }
    if (code === 'NOT_FOUND') {
      set.status = 404;
      return { message: 'Route not found.' };
    }
    console.error(JSON.stringify({ name: 'api.failed', code }));
    set.status = 503;
    return { message: 'Service temporarily unavailable. Try again.' };
  })
  .get('/health', async () => {
    await pool.query('select 1 from operations limit 1');
    return { ok: true, mode };
  })
  .all('/api/auth/*', ({ request }) => auth.handler(request), { parse: 'none' })
  .get('/api/identity', ({ query }) => chain.identity(query.name), {
    query: t.Object({ name: t.Optional(t.String({ minLength: 1, maxLength: 253 })) }),
  })
  .get('/api/workspace', async ({ request }) => {
    const user = await actor(request);
    const treasury = mode === 'simulation' ? user?.wallet : config.TREASURY_ACCOUNT;
    const [rows, funds] = await Promise.all([
      user ? store.list(user.id) : [],
      treasury && mode === 'testnet' ? chain.balance(treasury).catch(() => null) : null,
    ]);
    const simulationBalance = user && mode === 'simulation' ? 25_000_000_000n - await store.simulationSpend(user.id) : null;
    return {
      mode, account: user?.wallet ?? null, treasury: treasury ?? null, policyReady,
      balance: (simulationBalance ?? funds)?.toString() ?? null, limit: config.TREASURY_LIMIT_TINYBAR.toString(),
      reportPrice: config.REPORT_PRICE_TINYBAR.toString(), subjects, operations: rows.map(view),
    };
  })
  .get('/api/operations/:id', async ({ request, params: { id } }) => {
    const user = await actor(request, true);
    return view(await service.get(user.id, id));
  }, { params })
  .post('/api/reports', async ({ request, body }) => {
    const user = await actor(request, true);
    return view(await service.quote(user.id, user.wallet, body.id, body.subject));
  }, { body: t.Object({ id: uuid, subject: t.Union([t.Literal(subjects[0]), t.Literal(subjects[1])]) }) })
  .post('/api/proposals', async ({ request, body }) => {
    const user = await actor(request, true);
    return view(await service.propose(user.id, user.wallet, body.id, BigInt(body.amount)));
  }, { body: t.Object({ id: uuid, amount: t.String({ pattern: '^[1-9][0-9]{0,18} })
  .post('/api/proposals/:id/approve', async ({ request, params: { id } }) => {
    const user = await actor(request, true);
    return view(await service.approve(user.id, user.wallet, id));
  }, { params })
  .post('/api/operations/:id/transaction', async ({ request, params: { id }, body }) => {
    const user = await actor(request, true);
    return view(await service.submit(user.id, user.wallet, id, body.hash?.toLowerCase() as Hash | undefined));
  }, { params, body: t.Object({ hash: t.Optional(t.String({ pattern: '^0x[a-fA-F0-9]{64}$' })) }) })
  .post('/api/reports/:id/retry', async ({ request, params: { id } }) => {
    const user = await actor(request, true);
    return view(await service.retry(user.id, id));
  }, { params });

await pool.query('select 1 from operations limit 1');
api.listen({ port: config.API_PORT, hostname: config.API_HOST });
console.info('HiAgent API listening on ' + config.API_PORT + ' (' + mode + ')');

function loop(operation: () => Promise<void>, delay: number) {
  let stopping = false;
  let timer: ReturnType<typeof setTimeout>;
  const tick = async () => {
    try {
      await operation();
    } catch {
      console.error(JSON.stringify({ name: 'worker.iteration_failed' }));
    } finally {
      if (!stopping) timer = setTimeout(tick, delay);
    }
  };
  timer = setTimeout(tick, delay);
  return () => { stopping = true; clearTimeout(timer); };
}
const stopVerify = loop(service.verifyPending, 3500);
const stopResearch = loop(service.runResearch, 1800);
process.once('SIGTERM', () => {
  stopVerify();
  stopResearch();
  void api.stop().then(() => pool.end());
});
, maxLength: 19 }) }) })
  .post('/api/proposals/:id/approve', async ({ request, params: { id } }) => {
    const user = await actor(request, true);
    return view(await service.approve(user.id, user.wallet, id));
  }, { params })
  .post('/api/operations/:id/transaction', async ({ request, params: { id }, body }) => {
    const user = await actor(request, true);
    return view(await service.submit(user.id, user.wallet, id, body.hash?.toLowerCase() as Hash | undefined));
  }, { params, body: t.Object({ hash: t.Optional(t.String({ pattern: '^0x[a-fA-F0-9]{64}$' })) }) })
  .post('/api/reports/:id/retry', async ({ request, params: { id } }) => {
    const user = await actor(request, true);
    return view(await service.retry(user.id, id));
  }, { params });

await pool.query('select 1 from operations limit 1');
api.listen({ port: config.API_PORT, hostname: config.API_HOST });
console.info('HiAgent API listening on ' + config.API_PORT + ' (' + mode + ')');

function loop(operation: () => Promise<void>, delay: number) {
  let stopping = false;
  let timer: ReturnType<typeof setTimeout>;
  const tick = async () => {
    try {
      await operation();
    } catch {
      console.error(JSON.stringify({ name: 'worker.iteration_failed' }));
    } finally {
      if (!stopping) timer = setTimeout(tick, delay);
    }
  };
  timer = setTimeout(tick, delay);
  return () => { stopping = true; clearTimeout(timer); };
}
const stopVerify = loop(service.verifyPending, 3500);
const stopResearch = loop(service.runResearch, 1800);
process.once('SIGTERM', () => {
  stopVerify();
  stopResearch();
  void api.stop().then(() => pool.end());
});
