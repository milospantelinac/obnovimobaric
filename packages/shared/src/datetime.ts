const TIME_ZONE = 'Europe/Belgrade';

/** Genitive, because dates on this site answer the question "when": "objavljeno 12. decembra". */
const MONTHS = [
  'januara',
  'februara',
  'marta',
  'aprila',
  'maja',
  'juna',
  'jula',
  'avgusta',
  'septembra',
  'oktobra',
  'novembra',
  'decembra',
] as const;

interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: string;
  minute: string;
}

/**
 * Only the numbers come from Intl. The words are ours, because Node and older browsers disagree on
 * Serbian month names and punctuation, which would make server and browser render different text.
 */
function partsOf(value: string | Date): DateParts {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(typeof value === 'string' ? new Date(value) : value);

  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';

  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: get('hour') === '24' ? '00' : get('hour'),
    minute: get('minute'),
  };
}

/** "12. decembra 2026." */
export function formatDate(value: string | Date): string {
  const { day, month, year } = partsOf(value);
  return `${day}. ${MONTHS[month - 1] ?? ''} ${year}.`;
}

/** "12. decembra 2026. u 14:05" */
export function formatDateTime(value: string | Date): string {
  const { hour, minute } = partsOf(value);
  return `${formatDate(value)} u ${hour}:${minute}`;
}

/** "danas", "juče", "pre 5 dana", and the full date after two weeks. */
export function formatRelativeDay(value: string | Date, now: Date = new Date()): string {
  const toDayNumber = (parts: DateParts): number =>
    Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);

  const days = toDayNumber(partsOf(now)) - toDayNumber(partsOf(value));
  if (days <= 0) return 'danas';
  if (days === 1) return 'juče';
  if (days <= 14) return `pre ${days} dana`;
  return formatDate(value);
}
