/** What the pages with visits need, apart from the numbers themselves. */

let names: Intl.DisplayNames | undefined;

/** "Srbija" for "RS". Not every browser knows every country. */
export function countryName(code: string | null): string {
  if (!code) return 'Nepoznata država';
  try {
    names ??= new Intl.DisplayNames(['sr-Latn', 'en'], { type: 'region' });
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

/** The day and the hour on a clock in Serbia, wherever the administrator is. */
export function clockInSerbia(value: string): { day: number; month: number; hour: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Belgrade',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(new Date(value));
  const get = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
  return {
    day: Number(get('day')),
    month: Number(get('month')),
    hour: get('hour') === '24' ? '00' : get('hour'),
  };
}

/** "+25%" or "−10%" compared with the period before. Nothing if there is nothing to compare with. */
export function changeSince(now: number, before: number | null): string | undefined {
  if (!before) return undefined;
  const change = Math.round(((now - before) / before) * 100);
  return `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)}%`;
}
