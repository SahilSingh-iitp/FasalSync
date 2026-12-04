import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pool } from './config/db.js';

const migrationsDirectory = process.env.MIGRATIONS_DIR || '../database/migrations';
const directory = path.resolve(process.cwd(), migrationsDirectory);
const migrationLockId = 731902418;
let client;

try {
  client = await pool.connect();
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await client.query('SELECT pg_advisory_lock($1)', [migrationLockId]);

  const files = (await readdir(directory))
    .filter((name) => /^\d+_[a-z0-9_]+\.sql$/i.test(name))
    .sort();

  for (const name of files) {
    const applied = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
    if (applied.rowCount) continue;

    await client.query('BEGIN');
    try {
      await client.query(await readFile(path.join(directory, name), 'utf8'));
      await client.query('INSERT INTO schema_migrations(name) VALUES ($1)', [name]);
      await client.query('COMMIT');
      console.log(`Applied FasalSync migration ${name}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }

  console.log('FasalSync database migrations are current');
} catch (error) {
  console.error('Could not apply FasalSync database migrations', {
    name: error?.name,
    code: error?.code,
  });
  process.exitCode = 1;
} finally {
  if (client) {
    await client.query('SELECT pg_advisory_unlock($1)', [migrationLockId]).catch(() => {});
    client.release();
  }
  await pool.end();
}
