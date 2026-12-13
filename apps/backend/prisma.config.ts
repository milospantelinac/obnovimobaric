import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// For running commands without Docker. Containers get their configuration from Compose.
const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

// Prisma would otherwise report every command to its maker, and recommend versions that aren't ready.
process.env.CHECKPOINT_DISABLE ??= '1';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Generating the client needs no database, so a missing URL is not an error here.
    url: process.env.DATABASE_URL ?? '',
  },
});
