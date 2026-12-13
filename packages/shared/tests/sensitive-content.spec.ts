import { describe, expect, it } from 'vitest';
import { findSensitiveContent, looksLikeExactAddress } from '../src/index.js';

describe('payment details', () => {
  it.each([
    'Uplate na 160-0000000012345-91, hvala svima.',
    'Račun: 265 - 1234567 - 89',
    'Broj računa je 160000000001234591',
    'IBAN RS35260005601001611379',
    'RS35 2600 0560 1001 6113 79',
    'DE89 3704 0044 0532 0130 00',
    'Kartica 4111 1111 1111 1111',
    'Može i preko PayPal-a.',
    'Pošaljite na naš žiro račun.',
    'Uplatite na tekući račun mog brata',
    'Uplate na račun su dobrodošle',
  ])('refuses: %s', (text) => {
    expect(findSensitiveContent(text)).toContain('PAYMENT');
  });
});

describe('contact details and identifiers', () => {
  it.each([
    'Zovite 060 123 4567 posle podne',
    'Tel. 060/123-45-67',
    'moj broj: +381 60 1234567',
    'Viber 0601234567.',
    'fiksni (011) 870-1234',
    'zvati na 00381 60 123 45 67',
  ])('finds a phone number: %s', (text) => {
    expect(findSensitiveContent(text)).toEqual(['PHONE']);
  });

  it('finds an e-mail address', () => {
    expect(findSensitiveContent('Pišite na ime.prezime@primer.rs')).toEqual(['EMAIL']);
  });

  it('finds a national identification number by its checksum', () => {
    expect(findSensitiveContent('JMBG 0101990710008')).toContain('NATIONAL_ID');
  });
});

describe('ordinary descriptions are never refused', () => {
  it.each([
    'Potrebna su 4 prozora dimenzija 120 × 140 cm i 2 prozora 80x60.',
    'Krov je oštećen na oko 85 m², fali približno 850 komada crepa.',
    'Termoizolacija debljine 0,08 m, ukupno 240,5 kvadratnih metara.',
    'Radovi su počeli 01.12.2026. i trajaće do 05.02.2027.',
    'Cev DN50 i DN110, dužine 12,5 m, proizvođač nije bitan.',
    'Gipsane ploče 12,5 × 1200 × 2000 mm, 30 komada.',
    'Kuća je iz 1974. godine, površine 96 kvadrata.',
    'Račun za materijal imamo i možemo da ga pokažemo.',
    'Platili smo kaparu za prozore od sopstvenog novca.',
    'Dostupni smo radnim danima 09-17 časova, vikendom 10:00-14:00.',
    'Blok 25 x 19 x 25, MB 10, marka betona MB 30.',
    'Potrebno 1500 do 2000 komada cigle, 3 palete blokova.',
    'Ploče OSB3 2500x1250x18, šrafovi 4.5x50.',
    'Profil UA 50, CD 60/27, UD 28/27 u dužini od 3000 mm.',
  ])('%s', (text) => {
    expect(findSensitiveContent(text)).toEqual([]);
  });
});

describe('approximate location', () => {
  it('refuses house numbers', () => {
    expect(looksLikeExactAddress('Obrenovački put 12')).toBe(true);
    expect(looksLikeExactAddress('Školska br. pet')).toBe(true);
    expect(looksLikeExactAddress('Školska bb')).toBe(false);
    expect(looksLikeExactAddress('blizu osnovne škole')).toBe(false);
  });
});
