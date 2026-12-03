import { getAddress, isAddress, zeroAddress } from 'viem';
import { normalize } from 'viem/ens';
import { z } from 'zod';

const address = z.string().refine(isAddress).transform((value) => getAddress(value).toLowerCase() as `0x${string}`)
  .refine((value) => value !== zeroAddress, 'Use a nonzero address');
const tinybar = z.string().regex(/^[1-9][0-9]{0,17}$/).transform(BigInt);
const optional = <T extends z.ZodType>(schema: T) => z.preprocess((v) => v === '' ? undefined : v, schema.optional());
const schema = z.object({
  HIAGENT_MODE: z.enum(['simulation', 'testnet']),
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  PUBLIC_WEB_URL: z.url(),
  API_PORT: z.coerce.number().int().min(1024).max(65535).default(3035),
  API_HOST: z.string().default('127.0.0.1'),
  ENS_RPC_URL: optional(z.url()),
  ENS_NETWORK: z.enum(['mainnet', 'sepolia']).default('mainnet'),
  RESEARCH_ENS: optional(z.string().transform(normalize)),
  HEDERA_RPC_URL: z.url().default('https://testnet.hashio.io/api'),
  RESEARCH_RECIPIENT: optional(address),
  REPORT_PRICE_TINYBAR: tinybar,
  TREASURY_LIMIT_TINYBAR: tinybar,
  TREASURY_ACCOUNT: optional(address),
  TREASURY_DEFI_TARGET: optional(address),
  TREASURY_DEFI_CALLDATA: optional(z.string().regex(/^0x(?:[a-fA-F0-9]{2}){4,}$/).transform((v) => v.toLowerCase() as `0x${string}`)),
  KIT_URL: optional(z.url()),
  KIT_SESSION_COOKIE: optional(z.string()),
  DOCSMINT_URL: optional(z.url()),
  DOCSMINT_API_KEY: optional(z.string()),
  DOCSMINT_WORKSPACE: optional(z.string()),
  DOCSMINT_SOURCE_ID: optional(z.string().regex(/^[a-zA-Z0-9_-]+$/)),
  DOCSMINT_SOURCE_URL: optional(z.url().refine((value) => new URL(value).protocol === 'https:')),
  OBSERVE_TRACES_URL: optional(z.url()),
  OBSERVE_AUTHORIZATION: optional(z.string()),
});

export function loadConfig(input = process.env) {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error('Invalid settings: ' + result.error.issues.map((issue) => issue.path.join('.')).join(', '));
  const config = result.data;
  const docs = [config.DOCSMINT_URL, config.DOCSMINT_API_KEY, config.DOCSMINT_SOURCE_ID, config.DOCSMINT_SOURCE_URL];
  if (docs.some(Boolean) && !docs.every(Boolean)) throw new Error('Set all four DocsMint source settings');
  if (config.HIAGENT_MODE === 'testnet') {
    for (const key of ['ENS_RPC_URL', 'RESEARCH_ENS', 'RESEARCH_RECIPIENT', 'KIT_URL', 'KIT_SESSION_COOKIE'] as const) {
      if (!config[key]) throw new Error(key + ' is required in testnet mode');
    }
    if (!config.RESEARCH_ENS?.endsWith('.eth')) throw new Error('RESEARCH_ENS must be a .eth name');
  }
  return config;
}

export type Config = ReturnType<typeof loadConfig>;
