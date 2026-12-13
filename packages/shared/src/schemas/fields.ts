import { normalizePhone } from '../phone.js';
import {
  findSensitiveContent,
  SENSITIVE_CONTENT_MESSAGES,
  type SensitiveContentKind,
} from '../sensitive-content.js';
import { z } from './zod.js';

// Control characters, zero-width characters and text-direction overrides. The last two are used to
// disguise text, for example to make a link or a name look like something else.
const INVISIBLE =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;

function cleanLine(value: string): string {
  return value.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
}

function cleanText(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(INVISIBLE, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** One line of text. */
export function line(min: number, max: number) {
  return z.string().overwrite(cleanLine).min(min).max(max);
}

/** Several lines of text. */
export function text(min: number, max: number) {
  return z.string().overwrite(cleanText).min(min).max(max);
}

function rejecting(schema: z.ZodString, kinds: readonly SensitiveContentKind[]) {
  return schema.superRefine((value, context) => {
    for (const kind of findSensitiveContent(value)) {
      if (kinds.includes(kind)) {
        context.addIssue({ code: 'custom', message: SENSITIVE_CONTENT_MESSAGES[kind] });
      }
    }
  });
}

/** Text that will be shown to everybody. */
export function publicLine(min: number, max: number) {
  return rejecting(line(min, max), ['PAYMENT', 'PHONE', 'EMAIL', 'NATIONAL_ID']);
}

export function publicText(min: number, max: number) {
  return rejecting(text(min, max), ['PAYMENT', 'PHONE', 'EMAIL', 'NATIONAL_ID']);
}

/** Text between a donor and a family. Contact details are fine there; bank accounts never are. */
export function privateText(min: number, max: number) {
  return rejecting(text(min, max), ['PAYMENT', 'NATIONAL_ID']);
}

/** An optional field: an empty string from a form becomes null. */
export function optional<Schema extends z.ZodType<string, string>>(schema: Schema) {
  return schema.transform((value): string | null => (value === '' ? null : value)).nullish();
}

export const emailField = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const phoneField = z.string().transform((value, context) => {
  const phone = normalizePhone(value);
  if (phone === null) {
    context.addIssue({
      code: 'custom',
      message:
        value.trim() === ''
          ? 'Unesite broj telefona.'
          : 'Unesite ispravan broj telefona, npr. 060 123 4567 ili +381 60 123 4567.',
    });
    return z.NEVER;
  }
  return phone;
});

/**
 * A form sends an empty string for a field that was left empty. Checked before the real rule, so
 * that a wrong value still gets the specific message and not a generic one.
 */
function emptyAsNull<Schema extends z.ZodType>(schema: Schema) {
  const field = z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    schema.nullish(),
  );
  // Zod calls the input of any preprocessed field "unknown". The forms need to know what it really is.
  return field as unknown as z.ZodOptional<z.ZodNullable<Schema>>;
}

export const optionalPhoneField = emptyAsNull(phoneField);
export const optionalEmailField = emptyAsNull(emailField);

/** Only http and https, so that "javascript:" can never become a link. */
export const optionalUrlField = emptyAsNull(
  z
    .string()
    .trim()
    .max(200)
    .overwrite((value) => (/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`))
    .pipe(z.url({ protocol: /^https?$/, hostname: z.regexes.domain })),
);

export const idField = z.uuid();

/** Must be ticked. `false` gets the given message instead of a generic one. */
export function requiredConsent(message: string) {
  return z.literal(true, { error: message });
}

/** Invisible to people. Anything in it was typed by a program. */
export const trapField = z.string().max(0).optional();

function splitList(input: string | string[]): string[] {
  return (Array.isArray(input) ? input : [input])
    .flatMap((part) => part.split(','))
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

/** "a,b" or repeated parameters, for shareable filter links. Case doesn't matter. */
export function csvEnum<const Values extends readonly [string, ...string[]]>(values: Values) {
  return z
    .union([z.string(), z.array(z.string())])
    .transform((input) => splitList(input).map((part) => part.toUpperCase()))
    .pipe(z.array(z.enum(values)).max(values.length))
    .optional();
}

export const csvSlugs = z
  .union([z.string(), z.array(z.string())])
  .transform((input) => splitList(input).map((part) => part.toLowerCase()))
  .pipe(z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).max(30))
  .optional();
