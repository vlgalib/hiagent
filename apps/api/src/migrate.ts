import { getMigrations } from 'better-auth/db/migration';
import { createAuth } from './auth';
import { loadConfig } from './config';
import { connectDatabase } from './db';

const config = loadConfig();
const { pool } = connectDatabase(config);
const connection = await pool.connect();

try {
  await connection.query('SELECT pg_advisory_lock(1709206135)');
  const auth = createAuth(config, pool);
  await (await getMigrations(auth.options)).runMigrations();
  const sql = await Bun.file(new URL('../migrations/0001_operations.sql', import.meta.url)).text();
  await connection.query('BEGIN');
  try {
    await connection.query(sql);
    await connection.query('COMMIT');
  } catch (error) {
    await connection.query('ROLLBACK');
    throw error;
  }
  console.info('HiAgent migrations complete');
} finally {
  await connection.query('SELECT pg_advisory_unlock(1709206135)').catch(() => undefined);
  connection.release();
  await pool.end();
}
