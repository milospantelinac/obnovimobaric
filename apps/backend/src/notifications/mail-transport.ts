import { Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import type { Env } from '../common/config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Anything that can deliver a message. SMTP by default; another provider is one more class. */
export interface MailTransport {
  send(message: MailMessage): Promise<void>;
}

export const MAIL_TRANSPORT = Symbol('MAIL_TRANSPORT');

class SmtpMailTransport implements MailTransport {
  private readonly transporter;

  constructor(private readonly env: Env) {
    this.transporter = createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      // Outside local development, never fall back to an unencrypted connection.
      requireTLS: env.isProduction && !env.SMTP_SECURE,
      ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? '' } } : {}),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.env.MAIL_FROM,
      ...message,
      // Mailjet would otherwise send links through its own domain and add a hidden picture. That
      // gets messages marked as spam, and nobody here should be followed. Other servers ignore it.
      headers: { 'X-Mailjet-TrackClick': '0', 'X-Mailjet-TrackOpen': '0' },
    });
  }
}

/** For running the API without any mail server. Prints links, so it must never run in production. */
class ConsoleMailTransport implements MailTransport {
  private readonly logger = new Logger('Mail');

  send(message: MailMessage): Promise<void> {
    this.logger.log(`To ${message.to}: ${message.subject}\n${message.text}`);
    return Promise.resolve();
  }
}

export function createMailTransport(env: Env): MailTransport {
  return env.SMTP_HOST ? new SmtpMailTransport(env) : new ConsoleMailTransport();
}
