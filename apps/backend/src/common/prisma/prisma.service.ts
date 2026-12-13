import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

/** A client inside a transaction. Services that must be atomic accept this as their first argument. */
export type Transaction = Prisma.TransactionClient;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(ENV) env: Env) {
    super({
      adapter: new PrismaPg({
        connectionString: env.DATABASE_URL,
        max: env.DATABASE_POOL_SIZE,
        connectionTimeoutMillis: 10_000,
        // A forgotten transaction must not hold a lock on a family's data forever.
        idle_in_transaction_session_timeout: 30_000,
        statement_timeout: 20_000,
      }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Runs a job on only one instance of the application. If another instance holds the lock, nothing
   * happens and the result is null. The lock ends with the transaction, also after a crash.
   */
  async withJobLock<T>(name: string, job: (tx: Transaction) => Promise<T>): Promise<T | null> {
    return this.$transaction(
      async (tx) => {
        const [row] = await tx.$queryRaw<{ locked: boolean }[]>`
          SELECT pg_try_advisory_xact_lock(hashtextextended(${name}, 0)) AS locked`;
        if (!row?.locked) return null;
        // The job may work through other connections while this one only holds the lock.
        await tx.$executeRaw`SET LOCAL idle_in_transaction_session_timeout = 0`;
        return job(tx);
      },
      { maxWait: 10_000, timeout: 10 * 60_000 },
    );
  }
}
