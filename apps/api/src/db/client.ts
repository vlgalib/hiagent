import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

let dbInstance: ReturnType<typeof drizzle<typeof schema>> | null = null;
let sqlClient: ReturnType<typeof postgres> | null = null;

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url || process.env.NODE_ENV === 'test') {
    return null;
  }
  if (!dbInstance) {
    sqlClient = postgres(url, { max: 5, connect_timeout: 3 });
    dbInstance = drizzle(sqlClient, { schema });
  }
  return dbInstance;
}

export async function closeDb() {
  if (sqlClient) {
    await sqlClient.end();
    sqlClient = null;
    dbInstance = null;
  }
}
