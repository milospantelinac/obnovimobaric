import { describe, expect, it } from 'vitest';
import { CountryFinder } from '../../src/visits/country-finder.js';
import { type Arrival, findSource, readUserAgent } from '../../src/visits/visitor.js';

const ANDROID =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const FACEBOOK_APP = `${IPHONE.replace(' Safari/604.1', '')} [FBAN/FBIOS;FBAV/490.0]`;
const INSTAGRAM_APP = `${IPHONE.replace(' Safari/604.1', '')} Instagram 358.0 (iPhone14,5)`;

describe('a browser', () => {
  it.each([
    [ANDROID, 'MOBILE', 'Chrome', 'Android'],
    [IPHONE, 'MOBILE', 'Safari', 'iOS'],
    [IPHONE.replace('Version/18.1', 'CriOS/143.0'), 'MOBILE', 'Chrome', 'iOS'],
    [WINDOWS, 'DESKTOP', 'Chrome', 'Windows'],
    [`${WINDOWS} Edg/143.0.0.0`, 'DESKTOP', 'Edge', 'Windows'],
    [`${WINDOWS} OPR/120.0.0.0`, 'DESKTOP', 'Opera', 'Windows'],
    [
      'Mozilla/5.0 (Windows NT 10.0; rv:145.0) Gecko/20100101 Firefox/145.0',
      'DESKTOP',
      'Firefox',
      'Windows',
    ],
    [
      ANDROID.replace('Chrome/', 'SamsungBrowser/28.0 Chrome/'),
      'MOBILE',
      'Samsung Internet',
      'Android',
    ],
    [ANDROID.replace('Mobile ', ''), 'TABLET', 'Chrome', 'Android'],
    [FACEBOOK_APP, 'MOBILE', 'Facebook aplikacija', 'iOS'],
    [INSTAGRAM_APP, 'MOBILE', 'Instagram aplikacija', 'iOS'],
  ])('%s', (userAgent, device, browser, system) => {
    expect(readUserAgent(userAgent)).toEqual({ device, browser, system });
  });

  it.each([
    undefined,
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'facebookexternalhit/1.1',
    'WhatsApp/2.23.20.0',
    'curl/8.9.1',
  ])('%s is not a visitor', (userAgent) => {
    expect(readUserAgent(userAgent)).toBeNull();
  });
});

describe('the source of a visit', () => {
  const from = (arrival: Partial<Arrival>) =>
    findSource({ userAgent: WINDOWS, ownHost: 'obnovimobaric.rs', ...arrival });

  it.each([
    [{ referrer: 'www.google.rs' }, 'GOOGLE'],
    [{ referrer: 'www.google.com' }, 'GOOGLE'],
    [{ referrer: 'duckduckgo.com' }, 'OTHER_SEARCH'],
    [{ referrer: 'l.facebook.com' }, 'FACEBOOK'],
    [{ referrer: 'm.facebook.com' }, 'FACEBOOK'],
    [{ referrer: 'l.instagram.com', campaign: 'fbclid' }, 'INSTAGRAM'],
    [{ referrer: 'www.tiktok.com' }, 'TIKTOK'],
    [{ referrer: 't.co' }, 'X'],
    [{ campaign: 'fbclid' }, 'FACEBOOK'],
    [{ campaign: 'Viber' }, 'VIBER'],
    [{ userAgent: INSTAGRAM_APP }, 'INSTAGRAM'],
    [{ userAgent: FACEBOOK_APP }, 'FACEBOOK'],
    [{}, 'DIRECT'],
    [{ referrer: 'obnovimobaric.rs' }, 'DIRECT'],
    [{ campaign: 'constructor' }, 'DIRECT'],
  ])('%o is %s', (arrival, source) => {
    expect(from(arrival)).toEqual({ source, referrer: null });
  });

  it('keeps the name of a site that has no source of its own', () => {
    expect(from({ referrer: 'www.n1info.rs' })).toEqual({
      source: 'OTHER',
      referrer: 'www.n1info.rs',
    });
    // Not the search engine, although its name is in there.
    expect(from({ referrer: 'google.com.example.org' }).source).toBe('OTHER');
    expect(from({ referrer: 'notfacebook.com' }).source).toBe('OTHER');
  });
});

describe('the country of an address', () => {
  const countries = new CountryFinder();

  it('is found without asking anybody', () => {
    // The public resolvers of SERBIA BROADBAND and Google, and the RIPE NCC in Amsterdam.
    expect(countries.find('89.216.1.30')).toBe('RS');
    expect(countries.find('8.8.8.8')).toBe('US');
    expect(countries.find('2001:67c:2e8::1')).toBe('NL');
  });

  it('is unknown for addresses of private networks', () => {
    expect(countries.find('192.168.1.5')).toBeNull();
    expect(countries.find('127.0.0.1')).toBeNull();
  });
});
