import { normalizeForSearch } from './text.js';

/**
 * Public text must not carry things that defeat the purpose of the platform or the privacy of the
 * family: bank accounts, phone numbers outside the consented contact field, e-mail addresses and
 * national identification numbers.
 *
 * The checks are deliberately narrow. A missed case is caught by moderation; a false alarm would stop
 * somebody from asking for help.
 *
 * No lookbehind assertions here: Safari before 16.4 can't parse them, and a single one would break
 * every form on an older iPhone.
 */

export type SensitiveContentKind = 'PAYMENT' | 'PHONE' | 'EMAIL' | 'NATIONAL_ID';

export const SENSITIVE_CONTENT_MESSAGES: Record<SensitiveContentKind, string> = {
  PAYMENT:
    'Platforma ne služi za novčane donacije. Uklonite broj računa, broj kartice ili link za uplatu.',
  PHONE:
    'Broj telefona ne unosite u tekst. Za njega postoji posebno polje, pa možete da ga sakrijete kad god poželite.',
  EMAIL: 'Adresu e-pošte ne unosite u tekst koji je javno vidljiv.',
  NATIONAL_ID: 'Ne unosite matični broj (JMBG) niti druge lične identifikacione brojeve.',
};

const SERBIAN_ACCOUNT = /(?:^|[^\d-])\d{3}\s?-\s?\d{5,13}\s?-\s?\d{2}(?!\s?-?\d)/;
const UNFORMATTED_ACCOUNT = /(?:^|\D)\d{18}(?!\d)/;
const SERBIAN_IBAN = /(?:^|[^a-z0-9])rs\s?\d{2}(?:\s?\d){18}(?!\d)/i;
const ANY_IBAN =
  /(?:^|[^A-Z0-9])([A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?)(?![A-Z0-9])/;
const CARD_CANDIDATE = /(?:^|[^\d+])(\d(?:[ -]?\d){14,15})(?!\d)/g;
const NATIONAL_ID_CANDIDATE = /(?:^|\D)(\d{13})(?!\d)/g;

// Tested against text without diacritics and punctuation, so one spelling is enough.
const PAYMENT_SERVICES =
  /\b(?:paypal|gofundme|buymeacoffee|patreon|revolut|moneygram|western union|bitcoin|ethereum|usdt|kriptovalut\w*)\b/;
const PAYMENT_PHRASES = /\b(?:ziro|tekuc\w*|devizn\w*) racun|\buplat\w* na racun/;

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;

const SEPARATOR = '[\\s/().-]{0,2}';
const INTERNATIONAL_PHONE = `(?:\\+|00)\\s?\\d{1,3}${SEPARATOR}(?:\\d${SEPARATOR}){7,11}\\d`;
const DOMESTIC_PHONE = `0[1-9]\\d${SEPARATOR}(?:\\d${SEPARATOR}){5,7}\\d`;
const PHONE = new RegExp(
  `(?:^|[^\\d.,])(?:${INTERNATIONAL_PHONE}|${DOMESTIC_PHONE})(?!\\d|[.,]\\d)`,
);

export function findSensitiveContent(text: string): SensitiveContentKind[] {
  const found: SensitiveContentKind[] = [];

  if (containsPaymentDetails(text)) found.push('PAYMENT');
  if (candidates(text, NATIONAL_ID_CANDIDATE).some(isNationalId)) found.push('NATIONAL_ID');
  if (EMAIL.test(text)) found.push('EMAIL');
  // A bank account or an ID number can look like a phone number; report the more useful reason.
  if (found.length === 0 && PHONE.test(text)) found.push('PHONE');

  return found;
}

export function containsPaymentDetails(text: string): boolean {
  const plain = normalizeForSearch(text);
  const iban = ANY_IBAN.exec(text)?.[1];

  return (
    SERBIAN_ACCOUNT.test(text) ||
    UNFORMATTED_ACCOUNT.test(text) ||
    SERBIAN_IBAN.test(text) ||
    (iban !== undefined && iban.replace(/\D/g, '').length >= 10) ||
    candidates(text, CARD_CANDIDATE).some((value) => passesLuhn(value.replace(/\D/g, ''))) ||
    PAYMENT_SERVICES.test(plain) ||
    PAYMENT_PHRASES.test(plain)
  );
}

function candidates(text: string, pattern: RegExp): string[] {
  const values: string[] = [];
  for (const match of text.matchAll(pattern)) {
    if (match[1] !== undefined) values.push(match[1]);
  }
  return values;
}

function passesLuhn(digits: string): boolean {
  if (/^0+$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let digit = Number(digits.charAt(digits.length - 1 - i));
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** JMBG: DDMMYYY RR BBB K, where K is a mod-11 checksum. */
function isNationalId(value: string): boolean {
  const digits = [...value].map(Number);
  const day = Number(value.slice(0, 2));
  const month = Number(value.slice(2, 4));
  if (day < 1 || day > 31 || month < 1 || month > 12) return false;

  let sum = 0;
  for (let i = 0; i < 6; i += 1) {
    sum += (7 - i) * ((digits[i] ?? 0) + (digits[i + 6] ?? 0));
  }
  const remainder = 11 - (sum % 11);
  return digits[12] === (remainder > 9 ? 0 : remainder);
}

/** A house number turns an approximate location into an exact one. */
export function looksLikeExactAddress(location: string): boolean {
  return /\d/.test(location) || /(?:^|\s)(?:br\.?|broj)(?:\s|$)/i.test(location);
}
