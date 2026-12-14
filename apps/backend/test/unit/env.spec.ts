import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/common/config/env.js';

const development = {
  DATABASE_URL: 'postgresql://a:b@localhost/c',
  SITE_URL: 'http://localhost:3000',
  AUTH_SECRET: 'dev-only-0123456789-0123456789-0123',
};
const production = {
  ...development,
  NODE_ENV: 'production',
  SITE_URL: 'https://obnovimobaric.rs/',
  AUTH_SECRET: 'q7Zk0b1m9TtVf3c8Yd2Xs6Wn4Rj5Lh0p',
  SMTP_HOST: 'smtp.example.com',
};

describe('configuration', () => {
  it('has usable defaults for development', () => {
    expect(loadEnv(development)).toMatchObject({
      PORT: 4000,
      swaggerEnabled: true,
      secureCookies: false,
      RATE_LIMIT_ENABLED: true,
      CAPTCHA_ENABLED: true,
      allowedOrigins: ['http://localhost:3000'],
    });
  });

  it('is strict by default in production', () => {
    expect(loadEnv(production)).toMatchObject({
      SITE_URL: 'https://obnovimobaric.rs',
      swaggerEnabled: false,
      secureCookies: true,
      allowedOrigins: ['https://obnovimobaric.rs'],
    });
  });

  it.each([
    ['the example secret', { AUTH_SECRET: 'change-me-0123456789-0123456789-01234' }, 'AUTH_SECRET'],
    ['a development secret', { AUTH_SECRET: development.AUTH_SECRET }, 'AUTH_SECRET'],
    ['a short secret', { AUTH_SECRET: 'kratka' }, 'AUTH_SECRET'],
    ['no mail server', { SMTP_HOST: '' }, 'SMTP_HOST'],
    ['plain http', { SITE_URL: 'http://obnovimobaric.rs' }, 'SITE_URL'],
    ['rate limits turned off', { RATE_LIMIT_ENABLED: 'false' }, 'RATE_LIMIT_ENABLED'],
  ])('refuses to start in production with %s', (_name, overrides, key) => {
    expect(() => loadEnv({ ...production, ...overrides })).toThrow(new RegExp(`- ${key}:`));
  });

  it('names everything that is wrong at once, without repeating secret values', () => {
    const load = () => loadEnv({ AUTH_SECRET: 'tajna' });
    expect(load).toThrow(/DATABASE_URL[\s\S]*SITE_URL[\s\S]*AUTH_SECRET/);
    expect(load).not.toThrow(/tajna/);
  });
});
