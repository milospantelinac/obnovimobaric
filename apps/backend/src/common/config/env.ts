import { z } from 'zod';

const flag = (fallback: boolean) =>
  z
    .enum(['true', 'false', '1', '0', ''])
    .default('')
    .transform((value) => (value === '' ? fallback : value === 'true' || value === '1'));

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === '' ? undefined : value));

/** Values from .env.example. Refused in production, where they would be public knowledge. */
const EXAMPLE_SECRET = /^(change-?me|replace|example|dev-only)/i;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(0).max(65535).default(4000),
    DATABASE_URL: z.string().startsWith('postgres'),
    DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),

    /** Public address of the site. Used for links in e-mails and for the origin check. */
    SITE_URL: z.url().transform((value) => value.replace(/\/+$/, '')),
    /** Other origins from which the browser may call the API, separated by commas. */
    ADDITIONAL_ORIGINS: optionalText,
    /** One secret; separate keys for tokens and CSRF are derived from it. */
    AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must have at least 32 characters'),
    ACCESS_TOKEN_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
    SESSION_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    TRUST_PROXY: z.string().default('loopback, linklocal, uniquelocal'),

    UPLOAD_DIR: z.string().min(1).default('./data/uploads'),
    /** Let nginx deliver photographs after the API has allowed it. */
    MEDIA_ACCEL_REDIRECT: flag(false),

    SMTP_HOST: optionalText,
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: flag(false),
    SMTP_USER: optionalText,
    SMTP_PASSWORD: optionalText,
    MAIL_FROM: z.string().min(3).default('Obnovimo Barič <ne-odgovaraj@localhost>'),

    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    SWAGGER_ENABLED: optionalText,
    RATE_LIMIT_ENABLED: flag(true),
    /** Can be turned off if people ever can't send forms because of it. The limits stay. */
    CAPTCHA_ENABLED: flag(true),
    PHONE_REVEALS_PER_HOUR: z.coerce.number().int().min(1).max(1000).default(60),
    BACKGROUND_JOBS_ENABLED: flag(true),
    /** Messages that nobody asked for, such as "Has anything arrived?". Off until somebody decides. */
    REMINDERS_ENABLED: flag(false),
    /** Where people can write when they need help with the site. Named in the reminders. */
    CONTACT_EMAIL: optionalText,
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV !== 'production') return;

    const problems: [string, string | undefined][] = [
      [
        'AUTH_SECRET',
        EXAMPLE_SECRET.test(env.AUTH_SECRET)
          ? 'is still the example value. Generate one with: openssl rand -base64 48'
          : undefined,
      ],
      [
        'SMTP_HOST',
        env.SMTP_HOST ? undefined : 'is required, otherwise nobody can verify an account',
      ],
      [
        'SITE_URL',
        env.SITE_URL.startsWith('https://') ||
        /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(env.SITE_URL)
          ? undefined
          : 'must use https',
      ],
      [
        'RATE_LIMIT_ENABLED',
        env.RATE_LIMIT_ENABLED ? undefined : 'cannot be turned off in production',
      ],
    ];
    for (const [key, message] of problems) {
      if (message) context.addIssue({ code: 'custom', path: [key], message });
    }
  })
  .transform((env) => ({
    ...env,
    isProduction: env.NODE_ENV === 'production',
    isTest: env.NODE_ENV === 'test',
    secureCookies: env.SITE_URL.startsWith('https://'),
    swaggerEnabled:
      env.SWAGGER_ENABLED === undefined
        ? env.NODE_ENV !== 'production'
        : ['true', '1'].includes(env.SWAGGER_ENABLED),
    allowedOrigins: [
      new URL(env.SITE_URL).origin,
      ...(env.ADDITIONAL_ORIGINS ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin !== ''),
    ],
  }));

export type Env = z.output<typeof envSchema>;

/** Stops the application at startup with a readable list of what is wrong. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid configuration:\n${details}`);
  }
  return result.data;
}
