import { execFileSync } from 'node:child_process';
import { PrismaPg } from '@prisma/adapter-pg';
import { insertReferenceData } from '../../src/cli/reference-data.js';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { PRISMA_CLI, TEMPLATE, urlOf, withAdminConnection } from './database.js';

/** Builds the template with the real migrations, which is therefore also a test of the migrations. */
export default async function setup(): Promise<void> {
  await withAdminConnection(async (client) => {
    const { rows } = await client.query<{ datname: string }>(
      `SELECT datname FROM pg_database WHERE datname LIKE 'test\\_%' OR datname = $1`,
      [TEMPLATE],
    );
    for (const { datname } of rows) await client.query(`DROP DATABASE "${datname}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${TEMPLATE}`);
  }).catch((error: unknown) => {
    throw new Error(
      'The API tests need PostgreSQL. Start it with: docker compose -f docker-compose.test.yml up -d --wait',
      { cause: error },
    );
  });

  const DATABASE_URL = urlOf(TEMPLATE);
  execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL },
    stdio: 'pipe',
  });

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });
  await insertReferenceData(prisma);
  await prisma.$disconnect();
}
