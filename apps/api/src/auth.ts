import { randomBytes } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { anonymous, siwe } from 'better-auth/plugins';
import type { Pool } from 'pg';
import { isHex, verifyMessage } from 'viem';
import { parseSiweMessage } from 'viem/siwe';
import type { Config } from './config';

export function createAuth(config: Config, pool: Pool) {
  const origin = new URL(config.PUBLIC_WEB_URL).origin;
  return betterAuth({
    baseURL: origin,
    secret: config.BETTER_AUTH_SECRET,
    database: pool,
    trustedOrigins: [origin],
    advanced: { useSecureCookies: origin.startsWith('https:') },
    plugins: [
      ...(config.HIAGENT_MODE === 'simulation' ? [anonymous()] : []),
      siwe({
        domain: new URL(origin).host,
        getNonce: async () => randomBytes(16).toString('hex'),
        verifyMessage: async ({ message, address, chainId, signature }) => {
          const signed = parseSiweMessage(message);
          if (chainId !== 296 || signed.uri !== origin || !isHex(signature)) return false;
          return verifyMessage({ address: address as `0x${string}`, message, signature });
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
