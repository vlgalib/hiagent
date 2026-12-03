import { randomBytes } from 'node:crypto';
import type { Config } from './config';

export const createTraceId = () => randomBytes(16).toString('hex');

export async function observed<T>(config: Config, traceId: string, operationId: string, name: string, fn: (traceparent: string) => Promise<T>): Promise<T> {
  const spanId = randomBytes(8).toString('hex');
  const started = BigInt(Date.now()) * 1_000_000n;
  let code = 1;
  try {
    return await fn('00-' + traceId + '-' + spanId + '-01');
  } catch (error) {
    code = 2;
    throw error;
  } finally {
    console.info(JSON.stringify({ service: 'hiagent', name, traceId, spanId, operationId, outcome: code === 1 ? 'ok' : 'error' }));
    if (config.OBSERVE_TRACES_URL) {
      const payload = {
        resourceSpans: [{
          resource: { attributes: [{ key: 'service.name', value: { stringValue: 'hiagent' } }] },
          scopeSpans: [{ scope: { name: 'hiagent' }, spans: [{
            traceId, spanId, name, kind: 1, startTimeUnixNano: started.toString(),
            endTimeUnixNano: (BigInt(Date.now()) * 1_000_000n).toString(),
            status: { code }, attributes: [{ key: 'hiagent.operation_id', value: { stringValue: operationId } }],
          }] }],
        }],
      };
      void fetch(config.OBSERVE_TRACES_URL, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(2500),
        headers: { 'Content-Type': 'application/json', ...(config.OBSERVE_AUTHORIZATION ? { Authorization: config.OBSERVE_AUTHORIZATION } : {}) },
        body: JSON.stringify(payload),
      }).then((result) => {
        if (!result.ok) console.warn(JSON.stringify({ name: 'observe.export_failed', traceId, status: result.status }));
      }).catch(() => console.warn(JSON.stringify({ name: 'observe.export_failed', traceId })));
    }
  }
}
