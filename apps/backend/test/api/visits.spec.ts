import {
  RETENTION_DAYS,
  type AdminVisit,
  type Paginated,
  type VisitSummary,
} from '@obnovimo/shared';
import type { VisitInput } from '@obnovimo/shared/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MaintenanceService } from '../../src/maintenance/maintenance.service.js';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { Scenario } from '../support/scenario.js';

const PHONE =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const COMPUTER =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const DAY = 24 * 60 * 60 * 1000;

let app: TestApp;
let admin: Client;

beforeAll(async () => {
  app = await startApp();
  admin = (await new Scenario(app).admin()).client;
});
afterAll(() => app.close());
beforeEach(async () => {
  await app.prisma.visit.deleteMany();
});

interface Visitor {
  address?: string;
  userAgent?: string;
  client?: Client;
}
async function open(
  visit: VisitInput,
  { address = '89.216.1.30', userAgent = PHONE, client = app.client() }: Visitor = {},
): Promise<number> {
  const { status } = await client.request('POST', '/visits', {
    body: visit,
    headers: { 'X-Forwarded-For': address, 'User-Agent': userAgent },
  });
  return status;
}
const visits = async (query = '') =>
  (await admin.get<Paginated<AdminVisit>>(`/admin/visits${query}`)).items;

describe('recording', () => {
  it('keeps the address, the country, the device and where the visitor came from', async () => {
    expect(await open({ path: '/projekti', referrer: 'l.facebook.com' })).toBe(204);
    expect(await visits()).toEqual([
      {
        id: expect.any(String) as string,
        startedAt: expect.any(String) as string,
        ipAddress: '89.216.1.30',
        country: 'RS',
        device: 'MOBILE',
        browser: 'Chrome',
        system: 'Android',
        source: 'FACEBOOK',
        referrer: null,
        landingPath: '/projekti',
        pageViews: 1,
      },
    ]);
  });

  it('counts pages opened one after another as one visit, also at the same moment', async () => {
    await open({ path: '/', referrer: 'www.google.rs' });
    await Promise.all(['/projekti', '/materijal', '/usluge'].map((path) => open({ path })));
    const [visit, ...others] = await visits();
    expect(others).toEqual([]);
    expect(visit).toMatchObject({ source: 'GOOGLE', landingPath: '/', pageViews: 4 });
  });

  it('starts a new visit for another device and after a break', async () => {
    await open({ path: '/' });
    await open({ path: '/' }, { userAgent: COMPUTER });
    expect(await visits()).toHaveLength(2);
    await app.prisma.visit.updateMany({ data: { lastSeenAt: new Date(Date.now() - 31 * 60_000) } });
    await open({ path: '/' });
    expect(await visits()).toHaveLength(3);
  });

  it('leaves out programs and administrators', async () => {
    await open({ path: '/' }, { userAgent: 'Googlebot/2.1' });
    await open({ path: '/' }, { client: admin });
    expect(await visits()).toEqual([]);
  });

  it('refuses a path with a query, which could contain something private', async () => {
    expect(await open({ path: '/projekti?q=ime' })).toBe(400);
    expect(await open({ path: '/potvrda-adrese#tajna' })).toBe(400);
    expect(await open({ path: 'https://example.com' })).toBe(400);
  });
});

describe('the summary', () => {
  it('counts by hour or day, with the empty ones in between', async () => {
    await open({ path: '/' });
    await open({ path: '/' }, { address: '8.8.8.8', userAgent: COMPUTER });
    await app.prisma.visit.updateMany({
      where: { country: 'US' },
      data: { startedAt: new Date(Date.now() - 3 * DAY), pageViews: 5 },
    });

    const week = await admin.get<VisitSummary>('/admin/visits/summary?period=7d');
    expect(week).toMatchObject({ visits: 2, addresses: 2, pageViews: 6, previousVisits: 0 });
    expect(week.timeline.map((day) => day.visits)).toEqual([0, 0, 0, 1, 0, 0, 1]);
    expect(week.countries).toEqual([
      { key: 'RS', visits: 1 },
      { key: 'US', visits: 1 },
    ]);
    expect(week.devices).toHaveLength(2);

    const day = await admin.get<VisitSummary>('/admin/visits/summary?period=24h');
    expect(day).toMatchObject({ visits: 1, step: 'hour', previousVisits: 0 });
    expect(day.timeline).toHaveLength(24);
    expect((await admin.get<VisitSummary>('/admin/visits/summary?period=30d')).visits).toBe(2);
  });

  it('can be narrowed, the same as the list', async () => {
    await open({ path: '/', referrer: 'www.tiktok.com' });
    await open({ path: '/usluge' }, { address: '8.8.8.8', userAgent: COMPUTER });
    for (const filter of ['source=tiktok', 'country=rs', 'device=mobile']) {
      const summary = await admin.get<VisitSummary>(`/admin/visits/summary?${filter}`);
      expect(summary).toMatchObject({ visits: 1, addresses: 1, pages: [{ key: '/', visits: 1 }] });
      expect(await visits(`?${filter}`)).toHaveLength(1);
    }
  });
});

it('visits are deleted when the privacy policy says so', async () => {
  await open({ path: '/' });
  await open({ path: '/' }, { address: '8.8.8.8' });
  await app.prisma.visit.updateMany({
    where: { ipAddress: '8.8.8.8' },
    data: { startedAt: new Date(Date.now() - (RETENTION_DAYS.visits + 1) * DAY) },
  });
  await app.app.get(MaintenanceService, { strict: false }).purgeExpired();
  const left = await app.prisma.visit.findMany();
  expect(left.map(({ ipAddress }) => ipAddress)).toEqual(['89.216.1.30']);
});
