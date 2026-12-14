import 'reflect-metadata';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { APP_OPTIONS, configureApp } from '../../src/app.setup.js';
import { createOpenApiDocument } from '../../src/common/openapi/document.js';
import { PrismaService } from '../../src/common/prisma/prisma.service.js';
import {
  MAIL_TRANSPORT,
  type MailMessage,
  type MailTransport,
} from '../../src/notifications/mail-transport.js';
import { NotificationsService } from '../../src/notifications/notifications.service.js';
import { Client } from './client.js';
import { Contract } from './contract.js';
import { createDatabase } from './database.js';

export const SITE_URL = 'http://localhost:3000';

/** Keeps messages instead of sending them. `broken` simulates a mail server that is down. */
export class Mailbox implements MailTransport {
  readonly messages: MailMessage[] = [];
  broken = false;

  send(message: MailMessage): Promise<void> {
    if (this.broken) return Promise.reject(new Error(`550 no such user ${message.to}`));
    this.messages.push(message);
    return Promise.resolve();
  }
}

export class TestApp {
  private clients = 0;

  constructor(
    readonly app: NestExpressApplication,
    readonly prisma: PrismaService,
    readonly mailbox: Mailbox,
    readonly contract: Contract,
    readonly uploadDir: string,
    private readonly baseUrl: string,
    private readonly cleanup: () => Promise<void>,
  ) {}

  /** A new visitor. */
  client(): Client {
    this.clients += 1;
    const address = `203.0.${Math.floor(this.clients / 250)}.${(this.clients % 250) + 1}`;
    return new Client(this.baseUrl, this.contract, SITE_URL, address);
  }

  get url(): string {
    return this.baseUrl;
  }

  /** Delivers the outbox and returns the messages for one person, oldest first. */
  async mailFor(address: string): Promise<MailMessage[]> {
    const notifications = this.app.get(NotificationsService);
    while ((await notifications.deliverPending()) > 0) {
      // Until the outbox is empty.
    }
    return this.mailbox.messages.filter(({ to }) => to === address);
  }

  /** The secret part of the newest link to the given page. */
  async tokenFor(address: string, page: string): Promise<string> {
    const messages = await this.mailFor(address);
    for (const { text } of messages.reverse()) {
      const token = new RegExp(`${page}#([A-Za-z0-9_-]{43})`).exec(text)?.[1];
      if (token) return token;
    }
    throw new Error(`No message for ${address} with a link to ${page}`);
  }

  async close(): Promise<void> {
    await this.app.close();
    await this.cleanup();
  }
}

/** The whole application with a real database. Only the mail server is replaced. */
export async function startApp(env: Record<string, string> = {}): Promise<TestApp> {
  const database = await createDatabase();
  const uploadDir = await mkdtemp(join(tmpdir(), 'obnovimo-test-'));
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: database.url,
    DATABASE_POOL_SIZE: '10',
    SITE_URL,
    AUTH_SECRET: 'only-for-tests-0123456789-0123456789',
    UPLOAD_DIR: uploadDir,
    LOG_LEVEL: 'silent',
    BACKGROUND_JOBS_ENABLED: 'false',
    // Solved and checked in captcha.spec.ts.
    CAPTCHA_ENABLED: 'false',
    ...env,
  });

  const mailbox = new Mailbox();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MAIL_TRANSPORT)
    .useValue(mailbox)
    .compile();
  const app = module.createNestApplication<NestExpressApplication>({
    ...APP_OPTIONS,
    logger: false,
  });
  configureApp(app);
  const contract = new Contract(createOpenApiDocument(app));
  await app.listen(0, '127.0.0.1');

  return new TestApp(
    app,
    app.get(PrismaService),
    mailbox,
    contract,
    uploadDir,
    (await app.getUrl()).replace('[::1]', '127.0.0.1'),
    async () => {
      await database.drop();
      await rm(uploadDir, { recursive: true, force: true });
    },
  );
}
