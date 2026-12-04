import { cors } from '@elysiajs/cors';
import { Elysia } from 'elysia';
import {
  CreateJobRequestSchema,
  VerifyPaymentRequestSchema,
  hbarToTinybar,
  type Job,
  type Quote
} from '@hiagent/shared';
import {
  agentRegistry,
  governanceAdapter,
  resolveAgentEns,
  treasuryEngine,
  verifyHederaPayment
} from './modules';
import { store } from './store/store';
import { executeJobPipeline } from './worker/jobRunner';

function requireOperator(request: Request): { ok: true } | { ok: false; error: string } {
  const expected = process.env.OPERATOR_TOKEN;
  if (!expected || process.env.NODE_ENV === 'test') return { ok: true };
  const provided = request.headers.get('x-operator-token');
  if (provided !== expected) {
    return { ok: false, error: 'Operator token required for mutating action (read-only guest mode)' };
  }
  return { ok: true };
}

export const app = new Elysia()
  .use(
    cors({
      origin: process.env.CORS_ORIGIN || '*'
    })
  )
  .get('/health', () => ({
    status: 'ok',
    service: 'hiagent-api',
    timestamp: new Date().toISOString()
  }))
  .get('/agents', () => ({
    agents: agentRegistry.list()
  }))
  .post('/agents/:ensName/resolve', async ({ params }) => {
    return agentRegistry.refreshFromEns(params.ensName);
  })
  .get('/jobs', () => ({
    jobs: store.listJobs()
  }))
  .post('/jobs', async ({ body, request, set }) => {
    const auth = requireOperator(request);
    if (!auth.ok) {
      set.status = 401;
      return { error: auth.error };
    }

    const parsed = CreateJobRequestSchema.safeParse(body);
    if (!parsed.success) {
      set.status = 400;
      return { error: 'Invalid job request', details: parsed.error.flatten() };
    }

    let recipient = process.env.HEDERA_TREASURY_ACCOUNT_ID || '0.0.1234567';
    if (process.env.ENFORCE_ENS_DISCOVERY === 'true') {
      const ens = await resolveAgentEns(parsed.data.targetEns);
      if (ens.status !== 'verified') {
        set.status = 422;
        return { error: `ENS discovery failed for ${parsed.data.targetEns}: ${ens.error ?? 'unavailable'}` };
      }
      if (ens.paymentRecipient && ens.paymentRecipient !== recipient) {
        set.status = 422;
        return {
          error: `ENS payment recipient mismatch: resolved ${ens.paymentRecipient}, expected ${recipient}`
        };
      }
    }

    const jobId = store.nextJobId();
    const quoteId = `quote-${jobId}`;
    const amountUnits = hbarToTinybar('24.00');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60_000).toISOString();

    const quote: Quote = {
      id: quoteId,
      jobId,
      network: 'hedera-testnet',
      asset: 'HBAR',
      amountUnits,
      recipient,
      expiresAt,
      fxRateUsd: '0.0540',
      fxTimestamp: now.toISOString()
    };
    store.saveQuote(quote);

    const job: Job = {
      id: jobId,
      title: parsed.data.title,
      description: `Autonomous ${parsed.data.title} requested by ${parsed.data.requester}`,
      status: 'payment_pending',
      requester: parsed.data.requester,
      assignedAgents: [parsed.data.targetEns, 'data.hiagent.eth', 'treasury.hiagent.eth'],
      quoteId,
      paymentUnits: amountUnits,
      knownCostUnits: '0',
      unknownCosts: [],
      reportId: null,
      isSample: false,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    };
    store.saveJob(job);

    store.appendEvent(jobId, {
      stage: 'trigger',
      status: 'completed',
      actor: 'control',
      message: `Job ${jobId} created · Quote ${quoteId} (24.00 HBAR)`,
      durationMs: 45,
      metadata: { quoteId }
    });

    set.status = 201;
    return { job, quote };
  })
  .get('/jobs/:id', ({ params, set }) => {
    const job = store.getJob(params.id);
    if (!job) {
      set.status = 404;
      return { error: `Job ${params.id} not found` };
    }
    const quote = store.getQuote(job.quoteId) ?? null;
    const report = job.reportId ? store.getReport(job.reportId) ?? null : null;
    const events = store.getEvents(job.id);
    return { job, quote, report, events };
  })
  .post('/jobs/:id/payment/verify', async ({ params, body, request, set }) => {
    const auth = requireOperator(request);
    if (!auth.ok) {
      set.status = 401;
      return { error: auth.error };
    }
    const job = store.getJob(params.id);
    if (!job) {
      set.status = 404;
      return { error: `Job ${params.id} not found` };
    }

    const parsed = VerifyPaymentRequestSchema.safeParse(body);
    if (!parsed.success) {
      set.status = 400;
      return { error: 'Invalid payment verification payload', details: parsed.error.flatten() };
    }

    const { network, txId } = parsed.data;
    if (store.hasTxKey(network, txId)) {
      set.status = 409;
      return { error: `Transaction ${txId} on ${network} is already bound to a job` };
    }

    const quote = store.getQuote(job.quoteId);
    if (!quote) {
      set.status = 400;
      return { error: 'Quote not found for job' };
    }

    if (Date.now() > Date.parse(quote.expiresAt)) {
      set.status = 400;
      return { error: 'Quote expired; create a new quote before paying' };
    }

    const verification = await verifyHederaPayment({
      txId,
      expectedRecipient: quote.recipient,
      expectedMinUnits: quote.amountUnits
    });

    if (!verification.verified) {
      set.status = 422;
      return { error: verification.reason ?? 'Payment verification failed', verification };
    }

    store.addLedgerEntry({
      id: `led-in-${job.id}`,
      jobId: job.id,
      network,
      asset: 'HBAR',
      direction: 'in',
      amountUnits: verification.amountTinybars,
      txId,
      status: 'confirmed',
      description: `Payment: ${job.title} (${job.id})`,
      explorerUrl: verification.explorerUrl,
      isSample: txId.startsWith('sim:'),
      createdAt: new Date().toISOString()
    });

    job.status = 'payment_verified';
    job.paymentUnits = verification.amountTinybars;
    job.updatedAt = new Date().toISOString();
    store.saveJob(job);

    store.appendEvent(job.id, {
      stage: 'payment',
      status: 'completed',
      actor: 'treasury.hiagent.eth',
      message: `Payment verified (${txId})`,
      durationMs: 320,
      metadata: { txId, explorerUrl: verification.explorerUrl }
    });

    // Run worker pipeline asynchronously
    void executeJobPipeline(job.id, txId);

    return { verified: true, job, verification };
  })
  .get('/jobs/:id/events', ({ params, request, set }) => {
    const job = store.getJob(params.id);
    if (!job) {
      set.status = 404;
      return { error: `Job ${params.id} not found` };
    }

    const lastEventIdHeader = request.headers.get('last-event-id');
    const url = new URL(request.url);
    const afterParam = url.searchParams.get('after');
    const afterCursor = Number(lastEventIdHeader ?? afterParam ?? '0') || 0;

    const encoder = new TextEncoder();
    let unsubscribe: (() => void) | undefined;

    const stream = new ReadableStream({
      start(controller) {
        const sendEvent = (evt: ReturnType<typeof store.getEvents>[number]) => {
          const payload = `id: ${evt.cursor}\nevent: job_event\ndata: ${JSON.stringify(evt)}\n\n`;
          controller.enqueue(encoder.encode(payload));
        };

        for (const existing of store.getEvents(params.id, afterCursor)) {
          sendEvent(existing);
        }

        unsubscribe = store.subscribeEvents(params.id, (evt) => {
          if (evt.cursor > afterCursor) {
            sendEvent(evt);
          }
        });
      },
      cancel() {
        unsubscribe?.();
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive'
      }
    });
  })
  .get('/jobs/:id/receipt', ({ params, set }) => {
    const receipt = store.getReceipt(params.id);
    if (!receipt) {
      set.status = 404;
      return { error: `Receipt for job ${params.id} not yet issued` };
    }
    return { receipt };
  })
  .get('/treasury', () => treasuryEngine.getSummary())
  .post('/treasury/evaluate', ({ body, request, set }) => {
    const auth = requireOperator(request);
    if (!auth.ok) {
      set.status = 401;
      return { error: auth.error };
    }
    const payload = (body ?? {}) as {
      jobId?: string | null;
      target?: string;
      amountUnits?: string;
      role?: 'Owner' | 'Approver' | 'Executor';
      quoteFreshnessSec?: number;
    };

    const decision = governanceAdapter.evaluateAndRecord({
      jobId: payload.jobId ?? null,
      actor: 'treasury.hiagent.eth',
      network: 'hedera-testnet',
      action: 'Treasury transfer simulation',
      target: payload.target ?? '0x9f3d...e7b1',
      amountUnits: payload.amountUnits ?? hbarToTinybar('24.00'),
      role: payload.role ?? 'Executor',
      quoteFreshnessSec: payload.quoteFreshnessSec ?? 15
    });
    return { decision };
  })
  .post('/treasury/execute', async ({ body, request, set }) => {
    const auth = requireOperator(request);
    if (!auth.ok) {
      set.status = 401;
      return { error: auth.error };
    }
    const payload = (body ?? {}) as {
      jobId?: string | null;
      target?: string;
      amountUnits?: string;
      quoteFreshnessSec?: number;
    };

    const result = await treasuryEngine.executeBoundedDeFi(payload);
    set.status = result.status;
    return result;
  })
  .get('/governance', () => ({
    roles: governanceAdapter.getRoles(),
    bloxchain: governanceAdapter.getBloxchainStatus(),
    policies: [
      {
        id: 'hedera-treasury-policy',
        name: 'Hedera Treasury Policy',
        version: 'v1.2.0',
        network: 'hedera-testnet',
        maxPerJobHbar: '50.00',
        quoteFreshnessMaxSec: 60,
        allowlist: [
          'treasury.hiagent.eth',
          'research.hiagent.eth',
          'data.hiagent.eth',
          process.env.SAUCERSWAP_ROUTER_ID || '0.0.19264',
          process.env.HEDERA_TREASURY_ACCOUNT_ID || '0.0.1234567'
        ]
      }
    ],
    decisions: governanceAdapter.listDecisions()
  }));

if (import.meta.main) {
  await store.init();
  for (const pending of store.getRecoverableJobs()) {
    console.log(`[worker] Recovering in-flight job ${pending.jobId}`);
    void executeJobPipeline(pending.jobId, pending.txId);
  }
  const port = Number(process.env.PORT || 3001);
  app.listen(port);
  console.log(`HiAgent API listening on http://localhost:${port}`);
}
