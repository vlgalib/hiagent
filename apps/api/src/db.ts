import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import type { Config } from './config';

export function connectDatabase(config: Config) {
  const pool = new Pool({ connectionString: config.DATABASE_URL, max: 8, connectionTimeoutMillis: 5000 });
  return { pool, db: drizzle(pool) };
}

export type Database = ReturnType<typeof connectDatabase>['db'];
