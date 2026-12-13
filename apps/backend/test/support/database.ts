import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import pg from 'pg';

export const PRISMA_CLI = createRequire(import.meta.url).resolve('prisma/build/index.js');

const ADMIN_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://obnovimo:test@127.0.0.1:54329/obnovimo_test';

export const TEMPLATE = 'obnovimo_template';

export function urlOf(database: string): string {
  const url = new URL(ADMIN_URL);
  url.pathname = `/${database}`;
  return url.toString();
}

export async function withAdminConnection<T>(work: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: ADMIN_URL });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Every test file gets its own copy of a migrated database, so files can run at the same time. */
export async function createDatabase(): Promise<{ url: string; drop: () => Promise<void> }> {
  const name = `test_${randomBytes(6).toString('hex')}`;
  await withAdminConnection((client) =>
    // Copying the template is quick, but PostgreSQL allows only one copy at a time.
    client.query(`SELECT pg_advisory_lock(1)`).then(async () => {
      await client.query(`CREATE DATABASE ${name} TEMPLATE ${TEMPLATE}`);
      await client.query(`SELECT pg_advisory_unlock(1)`);
    }),
  );
  return {
    url: urlOf(name),
    drop: () =>
      withAdminConnection(async (client) => {
        await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      }),
  };
}
