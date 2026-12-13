import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatPhone,
  formatQuantity,
  formatRelativeDay,
  normalizeForSearch,
  normalizePhone,
  parseQuantity,
  pluralize,
  PLURALS,
  quantityProblem,
  slugify,
  spellQuantity,
  toLatin,
  truncate,
} from '../src/index.js';

describe('Serbian plural forms', () => {
  it.each([
    [1, '1 porodica'],
    [2, '2 porodice'],
    [4, '4 porodice'],
    [5, '5 porodica'],
    [11, '11 porodica'],
    [12, '12 porodica'],
    [14, '14 porodica'],
    [21, '21 porodica'],
    [22, '22 porodice'],
    [111, '111 porodica'],
    [0, '0 porodica'],
  ])('%i', (count, expected) => {
    expect(pluralize(count, PLURALS.family)).toBe(expected);
  });
});

describe('quantities', () => {
  it('writes countable units in words and metric units as symbols', () => {
    expect(formatQuantity(18, 'PIECE')).toBe('18 komada');
    expect(formatQuantity(21, 'PIECE')).toBe('21 komad');
    expect(formatQuantity(120, 'BAG')).toBe('120 džakova');
    expect(formatQuantity(240, 'SQUARE_METER')).toBe('240 m²');
    expect(formatQuantity(1250.5, 'SQUARE_METER')).toBe('1.250,5 m²');
    expect(spellQuantity(240, 'SQUARE_METER')).toBe('240 kvadratnih metara');
  });

  it('reads numbers the way people in Serbia type them', () => {
    expect(parseQuantity('2,5')).toBe(2.5);
    expect(parseQuantity('2.5')).toBe(2.5);
    expect(parseQuantity('1.250')).toBe(1250);
    expect(parseQuantity('1.250,75')).toBe(1250.75);
    expect(parseQuantity('12.50')).toBe(12.5);
    expect(parseQuantity(' 1 000 ')).toBe(1000);
    expect(parseQuantity('850')).toBe(850);
  });

  it.each(['', 'četiri', '4 kom', '-2', '1,2,3', '1.2.3'])('refuses %j', (value) => {
    expect(parseQuantity(value)).toBeNull();
  });

  it('allows decimals only where the unit makes sense', () => {
    expect(quantityProblem(2.5, 'SQUARE_METER')).toBeNull();
    expect(quantityProblem(2.5, 'PIECE')).toMatch(/ceo broj/);
    expect(quantityProblem(0, 'PIECE')).not.toBeNull();
    expect(quantityProblem(-1, 'METER')).not.toBeNull();
    expect(quantityProblem(1.2345, 'METER')).toMatch(/decimale/);
    expect(quantityProblem(Number.NaN, 'METER')).not.toBeNull();
    expect(quantityProblem(2_000_000, 'PIECE')).not.toBeNull();
  });

  it('formats numbers', () => {
    expect(formatNumber(1234567.891)).toBe('1.234.567,891');
    expect(formatNumber(0.1 + 0.2)).toBe('0,3');
    expect(formatNumber(-5)).toBe('−5');
  });
});

describe('scripts and diacritics', () => {
  it('converts Cyrillic to Latin, including digraphs', () => {
    expect(toLatin('Љубичаста њива, Џеп и ђак')).toBe('Ljubičasta njiva, Džep i đak');
  });

  it('makes every spelling of the same word searchable', () => {
    const spellings = ['Građa', 'gradja', 'GRAĐA', 'грађа', 'grada'];
    expect(new Set(spellings.map(normalizeForSearch)).size).toBe(1);
    expect(normalizeForSearch('Gipsane ploče 12,5 mm')).toBe('gipsane ploce 12 5 mm');
  });

  it('creates readable slugs', () => {
    expect(slugify('Pomoć u obnovi porodične kuće')).toBe('pomoc-u-obnovi-porodicne-kuce');
    expect(slugify('Помоћ у обнови куће!')).toBe('pomoc-u-obnovi-kuce');
    expect(slugify('Građevinski  materijal — hitno')).toBe('gradjevinski-materijal-hitno');
    expect(slugify('a'.repeat(200)).length).toBeLessThanOrEqual(70);
    expect(slugify('???')).toBe('');
  });

  it('shortens text at a word boundary', () => {
    expect(truncate('Oštećeni su krov i svi prozori na prvom spratu.', 30)).toBe(
      'Oštećeni su krov i svi…',
    );
    expect(truncate('Kratko.', 30)).toBe('Kratko.');
  });
});

describe('phone numbers', () => {
  it.each([
    ['060 123 4567', '+381601234567'],
    ['060/123-45-67', '+381601234567'],
    ['+381 60 123 4567', '+381601234567'],
    ['+381 (0)60 1234567', '+381601234567'],
    ['00381601234567', '+381601234567'],
    ['011/8701-234', '+381118701234'],
    ['+387 65 123 456', '+38765123456'],
    ['0043 660 1234567', '+436601234567'],
  ])('reads %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each([
    '',
    '12345',
    'pozovite',
    '601234567',
    '060',
    '060 123',
    '+0601234567',
    '060 123 4567 ext 3',
  ])('refuses %j', (input) => {
    expect(normalizePhone(input)).toBeNull();
  });

  it('is shown the way people write it', () => {
    expect(formatPhone('+381601234567')).toBe('060 123 4567');
    expect(formatPhone('+381118701234')).toBe('011 870 1234');
  });
});

describe('dates', () => {
  it('uses Serbian words and the Belgrade time zone', () => {
    expect(formatDate('2026-12-12T10:00:00Z')).toBe('12. decembra 2026.');
    // 23:30 UTC is already the next day in Belgrade.
    expect(formatDate('2026-12-11T23:30:00Z')).toBe('12. decembra 2026.');
    expect(formatDateTime('2026-07-01T22:05:00Z')).toBe('2. jula 2026. u 00:05');
  });

  it('describes recent days in words', () => {
    const now = new Date('2026-12-12T12:00:00Z');
    expect(formatRelativeDay('2026-12-12T06:00:00Z', now)).toBe('danas');
    expect(formatRelativeDay('2026-12-11T06:00:00Z', now)).toBe('juče');
    expect(formatRelativeDay('2026-12-07T06:00:00Z', now)).toBe('pre 5 dana');
    expect(formatRelativeDay('2026-10-01T06:00:00Z', now)).toBe('1. oktobra 2026.');
  });
});
