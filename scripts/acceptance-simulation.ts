import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const origin = process.env.PUBLIC_WEB_URL ?? 'http://localhost:4173';
let cookie = '';
async function request(path: string, body?: unknown, expected = 200) {
  const response = await fetch(origin + '/api/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json();
  assert.equal(response.status, expected, JSON.stringify(result));
  if (response.headers.getSetCookie().length) cookie = response.headers.getSetCookie().map((entry) => entry.split(';')[0]).join('; ');
  return result;
}

const initial = await request('workspace');
assert.equal(initial.mode, 'simulation');
assert.equal(initial.account, null);
assert.equal((await request('identity')).status, 'simulation');
assert.equal((await request('identity?name=wrong.eth')).status, 'unknown');
await request('reports', { id: randomUUID(), subject: initial.subjects[0] }, 401);
await request('auth/sign-in/anonymous', {});
const workspace = await request('workspace');
assert.ok(workspace.account);

const id = randomUUID();
const order = await request('reports', { id, subject: workspace.subjects[0] });
assert.equal(order.state, 'quoted');
assert.equal((await request('reports', { id: randomUUID(), subject: workspace.subjects[1] })).id, id);
const [paid, repeated] = await Promise.all([
  request('operations/' + id + '/transaction', {}),
  request('operations/' + id + '/transaction', {}),
]);
assert.equal(paid.receipt.hash, repeated.receipt.hash);
assert.equal(paid.receipt.explorer, null);

let delivered;
for (let i = 0; i < 25; i++) {
  delivered = await request('operations/' + id);
  if (delivered.state === 'delivered') break;
  await Bun.sleep(400);
}
assert.equal(delivered.state, 'delivered');
assert.ok(delivered.report.sources.length >= 2);
assert.equal(delivered.report.provider, 'Simulation');

const allowId = randomUUID();
const allowed = await request('proposals', { id: allowId, amount: workspace.limit });
assert.equal(allowed.decision, 'allow');
await request('operations/' + allowId + '/transaction', {}, 409);
await request('proposals/' + allowId + '/approve', {});
const executed = await request('operations/' + allowId + '/transaction', {});
assert.equal(executed.state, 'executed');
assert.notEqual(executed.receipt.hash, paid.receipt.hash);

const denyId = randomUUID();
const denied = await request('proposals', { id: denyId, amount: (BigInt(workspace.limit) + 1n).toString() });
assert.equal(denied.decision, 'deny');
assert.ok(denied.reason);
await request('proposals/' + denyId + '/approve', {}, 409);
await request('operations/' + denyId + '/transaction', {}, 409);
assert.equal((await request('operations/' + denyId)).receipt, null);
assert.equal((await request('workspace')).operations.filter((row: { receipt: unknown }) => row.receipt).length, 2);

const ownerCookie = cookie;
cookie = '';
await request('auth/sign-in/anonymous', {});
await request('operations/' + id, undefined, 404);
cookie = ownerCookie;
assert.equal((await request('operations/' + id)).state, 'delivered');

for (const path of ['/', '/overview', '/agents', '/jobs', '/treasury', '/governance']) {
  const page = await fetch(origin + path);
  assert.ok(page.ok, path);
  assert.match(await page.text(), /HiAgent/);
}
console.info('Simulation acceptance passed: identity, quote, concurrent payment replay, report delivery, allow/deny, execution, session isolation and six routes.');
