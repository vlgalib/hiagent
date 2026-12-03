import assert from 'node:assert/strict';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { createSiweMessage } from 'viem/siwe';
import { createAuth } from '../apps/api/src/auth';
import { loadConfig } from '../apps/api/src/config';
import { connectDatabase } from '../apps/api/src/db';

const config = loadConfig();
const { pool } = connectDatabase(config);
const auth = createAuth(config, pool);
const origin = new URL(config.PUBLIC_WEB_URL).origin;
const account = privateKeyToAccount(generatePrivateKey());

function call(path: string, method: 'GET' | 'POST', body?: unknown, cookie?: string) {
  return auth.handler(new Request(origin + '/api/auth/' + path, {
    method,
    headers: { Origin: origin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }));
}

async function signature(chainId: number) {
  const challenge = await call('siwe/nonce', 'POST', {});
  assert.equal(challenge.status, 200);
  const nonce = (await challenge.json()).nonce;
  const message = createSiweMessage({
    address: account.address, domain: new URL(origin).host, uri: origin, nonce,
    version: '1', chainId, expirationTime: new Date(Date.now() + 60_000),
  });
  return { message, signature: await account.signMessage({ message }) };
}

try {
  assert.equal((await call('siwe/verify', 'POST', await signature(295))).status, 401);
  const payload = await signature(296);
  const authenticated = await call('siwe/verify', 'POST', payload);
  assert.equal(authenticated.status, 200);
  const proof = await authenticated.json();
  assert.equal(proof.user.walletAddress.toLowerCase(), account.address.toLowerCase());
  assert.equal(proof.user.chainId, 296);
  assert.equal((await call('siwe/verify', 'POST', payload)).status, 401);
  const cookies = authenticated.headers.getSetCookie().map((entry) => entry.split(';')[0]).join('; ');
  const accountSession = await call('get-session', 'GET', undefined, cookies);
  assert.equal(accountSession.status, 200);
  assert.equal((await accountSession.json()).user.id, proof.user.id);
  console.info('Wallet authentication passed: a test key signed a fresh Hedera SIWE challenge, wrong chain and nonce reuse were rejected.');
} finally {
  await pool.end();
}
