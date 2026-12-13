import type { VisitDevice, VisitSource } from '@obnovimo/shared';

export interface VisitorDevice {
  device: VisitDevice;
  browser: string;
  system: string;
}

const PROGRAM =
  /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|java\/|httpclient|axios|node-fetch|facebookexternalhit|whatsapp\/|^viber$/i;

/** The first match counts: nearly every browser also claims to be Chrome and Safari. */
const BROWSERS: [RegExp, string][] = [
  [/Instagram/, 'Instagram aplikacija'],
  [/FBAN|FBAV|FB_IAB/, 'Facebook aplikacija'],
  [/BytedanceWebview|musical_ly|TikTok/i, 'TikTok aplikacija'],
  [/Viber/i, 'Viber aplikacija'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/OPR\/|Opera|OPT\//, 'Opera'],
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/YaBrowser\//, 'Yandex'],
  [/MiuiBrowser\//, 'Mi Browser'],
  [/HuaweiBrowser\//, 'Huawei Browser'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Version\/[\d.]+.*Safari\//, 'Safari'],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad|iPod/, 'iOS'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'ChromeOS'],
  [/Macintosh|Mac OS X/, 'macOS'],
  [/Linux|X11/, 'Linux'],
];

const UNKNOWN = 'Nepoznato';
const nameIn = (list: [RegExp, string][], text: string) =>
  list.find(([pattern]) => pattern.test(text))?.[1] ?? UNKNOWN;

/**
 * What a browser says about itself, in words that mean something to people. Null for programs that
 * aren't visitors: search engines, link previews, monitoring.
 */
export function readUserAgent(userAgent: string | undefined): VisitorDevice | null {
  if (!userAgent || PROGRAM.test(userAgent)) return null;
  // An Android tablet is the one that doesn't say "Mobile". An iPad with a newer system calls itself
  // a Mac, and nothing in the request tells the two apart.
  const isTablet = /iPad|Tablet/.test(userAgent) || /Android(?!.*Mobile)/.test(userAgent);
  const isPhone = /Mobile|iPhone|iPod|Android/.test(userAgent);
  return {
    device: isTablet ? 'TABLET' : isPhone ? 'MOBILE' : 'DESKTOP',
    browser: nameIn(BROWSERS, userAgent),
    system: nameIn(SYSTEMS, userAgent),
  };
}

const CAMPAIGNS: Record<string, VisitSource> = {
  google: 'GOOGLE',
  facebook: 'FACEBOOK',
  fb: 'FACEBOOK',
  instagram: 'INSTAGRAM',
  ig: 'INSTAGRAM',
  tiktok: 'TIKTOK',
  viber: 'VIBER',
  whatsapp: 'WHATSAPP',
  twitter: 'X',
  x: 'X',
  youtube: 'YOUTUBE',
};

/** Added to links by the platforms themselves. Facebook's also appears on links from Instagram. */
const CLICK_MARKS: Record<string, VisitSource> = {
  fbclid: 'FACEBOOK',
  igsh: 'INSTAGRAM',
  igshid: 'INSTAGRAM',
  ttclid: 'TIKTOK',
  gclid: 'GOOGLE',
};

const APPS: [RegExp, VisitSource][] = [
  [/Instagram/, 'INSTAGRAM'],
  [/FBAN|FBAV|FB_IAB/, 'FACEBOOK'],
  [/BytedanceWebview|musical_ly|TikTok/i, 'TIKTOK'],
  [/Viber/i, 'VIBER'],
];

/** Hosts of sites and names of Android applications. */
const SITES: [RegExp, VisitSource][] = [
  [
    /^(www\.)?google\.([a-z]{2,3}|com?\.[a-z]{2})$|^com\.google\.android\.googlequicksearchbox$/,
    'GOOGLE',
  ],
  [
    /(^|\.)(bing|duckduckgo|ecosia|qwant|startpage|yandex)\.[a-z]{2,3}$|(^|\.)search\.(yahoo|brave)\.com$/,
    'OTHER_SEARCH',
  ],
  [/(^|\.)(facebook|fb|messenger)\.(com|me)$|^com\.facebook\./, 'FACEBOOK'],
  [/(^|\.)instagram\.com$|^com\.instagram\./, 'INSTAGRAM'],
  [/(^|\.)tiktok\.com$/, 'TIKTOK'],
  [/(^|\.)viber\.com$|^com\.viber\./, 'VIBER'],
  [/(^|\.)(whatsapp\.com|wa\.me)$|^com\.whatsapp/, 'WHATSAPP'],
  [/(^|\.)(twitter|x)\.com$|^t\.co$/, 'X'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YOUTUBE'],
];

export interface Arrival {
  referrer?: string | undefined;
  campaign?: string | undefined;
  userAgent: string;
  /** Our own address. Coming from there isn't coming from somewhere. */
  ownHost: string;
}

/** Own properties only, so that "constructor" in a link isn't a source. */
const lookUp = (table: Record<string, VisitSource>, key: string): VisitSource | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined;

/** Where somebody came from. Many applications don't say, and then the honest answer is DIRECT. */
export function findSource({ referrer, campaign, userAgent, ownHost }: Arrival): {
  source: VisitSource;
  referrer: string | null;
} {
  const mark = campaign?.toLowerCase() ?? '';
  const site = referrer?.toLowerCase() ?? '';
  const isOther = site !== '' && site !== ownHost;
  const known =
    lookUp(CAMPAIGNS, mark) ??
    APPS.find(([pattern]) => pattern.test(userAgent))?.[1] ??
    (isOther ? SITES.find(([pattern]) => pattern.test(site))?.[1] : undefined) ??
    lookUp(CLICK_MARKS, mark);
  if (known) return { source: known, referrer: null };
  return isOther ? { source: 'OTHER', referrer: site } : { source: 'DIRECT', referrer: null };
}
