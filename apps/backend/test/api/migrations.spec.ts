import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { createDatabase, PRISMA_CLI } from '../support/database.js';

it('the migrations build exactly what schema.prisma describes. If not: add a migration', async () => {
  const { url, drop } = await createDatabase();
  try {
    const missing = execFileSync(
      process.execPath,
      [
        PRISMA_CLI,
        ...['migrate', 'diff', '--from-config-datasource'],
        ...['--to-schema', 'prisma/schema.prisma', '--script'],
      ],
      { env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8', stdio: 'pipe' },
    );
    expect(missing.trim()).toBe('-- This is an empty migration.');
  } finally {
    await drop();
  }
});
