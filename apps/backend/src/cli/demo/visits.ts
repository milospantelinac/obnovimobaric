import type { VisitSource } from '@obnovimo/shared';
import type { Prisma } from '../../generated/prisma/client.js';

/**
 * Made-up visits for the statistics page. The addresses are from the ranges reserved for examples, so
 * they belong to nobody; that is also why the country is written here and not looked up.
 */

const DAYS = 60;
const HOUR = 60 * 60 * 1000;

const COUNTRIES = { RS: 70, BA: 7, DE: 6, AT: 5, ME: 4, CH: 3, HR: 2, US: 2, SE: 1 };
const SOURCES: Partial<Record<VisitSource, number>> = {
  FACEBOOK: 30,
  DIRECT: 22,
  GOOGLE: 16,
  INSTAGRAM: 12,
  VIBER: 8,
  TIKTOK: 6,
  OTHER: 4,
  OTHER_SEARCH: 1,
  YOUTUBE: 1,
};
const DEVICES = {
  'MOBILE|Chrome|Android': 38,
  'MOBILE|Safari|iOS': 18,
  'DESKTOP|Chrome|Windows': 20,
  'MOBILE|Samsung Internet|Android': 7,
  'DESKTOP|Firefox|Windows': 5,
  'DESKTOP|Edge|Windows': 5,
  'DESKTOP|Safari|macOS': 4,
  'TABLET|Chrome|Android': 3,
};
const PAGES = {
  '/': 45,
  '/projekti': 20,
  '/ko-nudi-pomoc': 12,
  '/materijal': 10,
  '/kako-pomoci': 7,
  '/prijavi-stetu': 6,
};
const APPS: Partial<Record<VisitSource, string>> = {
  FACEBOOK: 'Facebook aplikacija',
  INSTAGRAM: 'Instagram aplikacija',
  TIKTOK: 'TikTok aplikacija',
};

/** The same "random" numbers every time, so that two people see the same demo. */
function numbers(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

function pick<Key extends string>(weights: Partial<Record<Key, number>>, random: number): Key {
  const entries = Object.entries(weights) as [Key, number][];
  let rest = random * entries.reduce((total, [, weight]) => total + weight, 0);
  for (const [key, weight] of entries) {
    rest -= weight;
    if (rest < 0) return key;
  }
  return entries[0]![0];
}

export function demoVisits(now: number): Prisma.VisitCreateManyInput[] {
  const random = numbers(20261212);
  const visits: Prisma.VisitCreateManyInput[] = [];
  for (let day = DAYS; day >= 0; day -= 1) {
    // More and more people, with a wave after the news reported about it.
    const wave = 45 * Math.exp(-((day - 9) ** 2) / 8);
    const count = Math.round(8 + (DAYS - day) * 0.4 + wave + random() * 8);
    for (let index = 0; index < count; index += 1) {
      // Seldom at night.
      const hour = 7 + Math.floor(16 * ((random() + random()) / 2));
      const startedAt = new Date(now - day * 24 * HOUR);
      startedAt.setHours(hour, Math.floor(random() * 60), Math.floor(random() * 60), 0);
      if (startedAt.getTime() > now) continue;

      const source = pick(SOURCES, random());
      const [device, browser, system] = pick(DEVICES, random()).split('|') as [
        'MOBILE' | 'TABLET' | 'DESKTOP',
        string,
        string,
      ];
      const pageViews = 1 + Math.floor(random() ** 2 * 7);
      visits.push({
        startedAt,
        lastSeenAt: new Date(startedAt.getTime() + pageViews * 60_000),
        ipAddress: `${pick({ '203.0.113': 2, '198.51.100': 1, '192.0.2': 1 }, random())}.${1 + Math.floor(random() * 254)}`,
        country: pick(COUNTRIES, random()),
        device,
        browser: (device === 'MOBILE' && random() < 0.6 ? APPS[source] : undefined) ?? browser,
        system,
        source,
        referrer: source === 'OTHER' ? 'vesti.example.com' : null,
        landingPath: pick(PAGES, random()),
        pageViews,
      });
    }
  }
  return visits;
}
