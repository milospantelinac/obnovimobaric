import { z } from '@obnovimo/shared/schemas';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

/** Runs a command against the database and reports failures without a wall of stack trace. */
export async function runWithDatabase(
  command: (prisma: PrismaClient) => Promise<void>,
): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL is not set.');
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 2 }) });
  try {
    await command(prisma);
  } catch (error) {
    console.error(describe(error));
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

function describe(error: unknown): string {
  if (error instanceof z.ZodError) return error.issues.map(({ message }) => message).join('\n');
  return error instanceof Error ? error.message : String(error);
}
