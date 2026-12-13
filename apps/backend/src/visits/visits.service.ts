import { isIP } from 'node:net';
import { Inject, Injectable } from '@nestjs/common';
import type { AdminVisit, Paginated, VisitCount, VisitSummary } from '@obnovimo/shared';
import type {
  VisitData,
  VisitListQuery,
  VisitPeriod,
  VisitSummaryQuery,
} from '@obnovimo/shared/schemas';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { CountryFinder } from './country-finder.js';
import { findSource, readUserAgent } from './visitor.js';

const TIME_ZONE = 'Europe/Belgrade';
const BREAK = 30 * 60_000;

const PERIODS: Record<VisitPeriod, { step: 'hour' | 'day'; length: number }> = {
  '24h': { step: 'hour', length: 24 },
  '7d': { step: 'day', length: 7 },
  '30d': { step: 'day', length: 30 },
  '90d': { step: 'day', length: 90 },
};

type Filters = Pick<VisitSummaryQuery, 'source' | 'device' | 'country'>;
type CountedField = 'country' | 'source' | 'device' | 'browser' | 'system' | 'landingPath';

/** Who comes to the site and from where. Only administrators can see it. */
@Injectable()
export class VisitsService {
  private readonly ownHost: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly countries: CountryFinder,
    @Inject(ENV) env: Env,
  ) {
    this.ownHost = new URL(env.SITE_URL).host;
  }

  /** Called for each opened page. A page soon after another one belongs to the same visit. */
  async record(
    { path, referrer, campaign }: VisitData,
    address: string | undefined,
    userAgent: string | undefined,
  ): Promise<void> {
    const visitor = readUserAgent(userAgent);
    const ipAddress = address?.replace(/^::ffff:/, '');
    if (!visitor || !userAgent || !ipAddress || !isIP(ipAddress)) return;

    await this.prisma.$transaction(async (tx) => {
      // Two pages that open at the same moment must not become two visits.
      const lock = `visit ${ipAddress}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lock}, 0))`;
      const now = new Date();
      const current = await tx.visit.findFirst({
        where: { ...visitor, ipAddress, lastSeenAt: { gt: new Date(now.getTime() - BREAK) } },
        orderBy: { lastSeenAt: 'desc' },
        select: { id: true },
      });
      if (current) {
        await tx.visit.update({
          where: { id: current.id },
          data: { lastSeenAt: now, pageViews: { increment: 1 } },
        });
        return;
      }
      await tx.visit.create({
        data: {
          ...visitor,
          ...findSource({ referrer, campaign, userAgent, ownHost: this.ownHost }),
          startedAt: now,
          lastSeenAt: now,
          ipAddress,
          country: this.countries.find(ipAddress),
          landingPath: path,
        },
      });
    });
  }

  async summarize({ period, ...filters }: VisitSummaryQuery): Promise<VisitSummary> {
    const timeline = await this.timeline(period, filters);
    const since = timeline[0]?.start ?? new Date();

    const [countries, sources, devices, browsers, systems, pages, addresses, previousVisits] =
      await Promise.all([
        this.countBy('country', since, filters),
        this.countBy('source', since, filters),
        this.countBy('device', since, filters),
        this.countBy('browser', since, filters),
        this.countBy('system', since, filters),
        this.countBy('landingPath', since, filters),
        this.prisma.$queryRaw<{ count: number }[]>`
          SELECT count(DISTINCT v."ipAddress")::int AS count FROM "Visit" v
          WHERE v."startedAt" >= ${since} ${toSql(filters)}`,
        this.previousVisits(period, filters, since),
      ]);

    const sum = (field: 'visits' | 'pageViews') =>
      timeline.reduce((total, entry) => total + entry[field], 0);
    return {
      visits: sum('visits'),
      addresses: addresses[0]?.count ?? 0,
      pageViews: sum('pageViews'),
      previousVisits,
      timeline: timeline.map((entry) => ({ ...entry, start: entry.start.toISOString() })),
      step: PERIODS[period].step,
      countries,
      sources,
      devices,
      browsers,
      systems,
      pages,
    };
  }

  async list({ period, ...query }: VisitListQuery): Promise<Paginated<AdminVisit>> {
    const first = await this.prisma.$queryRaw<{ start: Date }[]>`
      SELECT min(b.start) AS start FROM ${buckets(period)} AS b(start)`;
    const where = toWhere(query, first[0]?.start ?? new Date());
    const [total, rows] = await Promise.all([
      this.prisma.visit.count({ where }),
      this.prisma.visit.findMany({
        where,
        orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
        omit: { lastSeenAt: true },
        ...pageOf(query),
      }),
    ]);
    return toPage(
      rows.map((visit) => ({
        ...visit,
        id: visit.id.toString(),
        startedAt: visit.startedAt.toISOString(),
      })),
      total,
      query,
    );
  }

  /** The most frequent values. `field` is one of our own words, never something that was sent. */
  private countBy(field: CountedField, since: Date, filters: Filters): Promise<VisitCount[]> {
    const column = Prisma.raw(`v."${field}"`);
    return this.prisma.$queryRaw<VisitCount[]>`
      SELECT ${column}::text AS key, count(*)::int AS visits FROM "Visit" v
      WHERE v."startedAt" >= ${since} ${toSql(filters)}
      GROUP BY ${column} ORDER BY visits DESC, key LIMIT 12`;
  }

  private timeline(
    period: VisitPeriod,
    filters: Filters,
  ): Promise<{ start: Date; visits: number; pageViews: number }[]> {
    const step = `1 ${PERIODS[period].step}`;
    return this.prisma.$queryRaw`
      SELECT b.start, count(v.id)::int AS visits, coalesce(sum(v."pageViews"), 0)::int AS "pageViews"
      FROM ${buckets(period)} AS b(start)
      LEFT JOIN "Visit" v
        ON v."startedAt" >= b.start AT TIME ZONE 'UTC'
        AND v."startedAt" < date_add(b.start, ${step}::interval, ${TIME_ZONE}) AT TIME ZONE 'UTC'
        ${toSql(filters)}
      GROUP BY b.start
      ORDER BY b.start`;
  }

  /** Nothing to compare with for the longest period: what was before it has been deleted. */
  private async previousVisits(
    period: VisitPeriod,
    filters: Filters,
    since: Date,
  ): Promise<number | null> {
    if (period === '90d') return null;
    const before = new Date(2 * since.getTime() - Date.now());
    return this.prisma.visit.count({
      where: { ...toWhere(filters, before), startedAt: { gte: before, lt: since } },
    });
  }
}

/** The beginnings of hours or days, by the clock in Serbia. */
function buckets(period: VisitPeriod): Prisma.Sql {
  const { step, length } = PERIODS[period];
  const now = Prisma.sql`date_trunc(${step}, now(), ${TIME_ZONE})`;
  return Prisma.sql`generate_series(
    date_add(${now}, ${`-${length - 1} ${step}`}::interval, ${TIME_ZONE}),
    ${now}, ${`1 ${step}`}::interval, ${TIME_ZONE})`;
}

function toWhere({ source, device, country }: Filters, since: Date): Prisma.VisitWhereInput {
  return {
    startedAt: { gte: since },
    ...(source?.length ? { source: { in: source } } : {}),
    ...(device?.length ? { device: { in: device } } : {}),
    ...(country ? { country } : {}),
  };
}

function toSql({ source, device, country }: Filters): Prisma.Sql {
  return Prisma.sql`
    ${source?.length ? Prisma.sql`AND v."source"::text IN (${Prisma.join(source)})` : Prisma.empty}
    ${device?.length ? Prisma.sql`AND v."device"::text IN (${Prisma.join(device)})` : Prisma.empty}
    ${country ? Prisma.sql`AND v."country" = ${country}` : Prisma.empty}`;
}
