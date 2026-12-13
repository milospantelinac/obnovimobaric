/**
 * Phone numbers are stored in international form (+381601234567) and shown the way people in Serbia
 * write them (060 123 4567). Numbers from other countries are accepted with + or 00.
 */

const DEFAULT_COUNTRY_CODE = '381';

/** Returns the number in E.164 form, or null if it can't be a phone number. */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!/^[+\d][\d\s/().-]*$/.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) {
    // Already international.
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = DEFAULT_COUNTRY_CODE + digits.slice(1);
  } else {
    return null;
  }

  // "+381 (0)60 …" is a common way to write the number.
  if (digits.startsWith(`${DEFAULT_COUNTRY_CODE}0`)) {
    digits = DEFAULT_COUNTRY_CODE + digits.slice(DEFAULT_COUNTRY_CODE.length + 1);
  }

  if (digits.startsWith('0')) return null;
  if (digits.startsWith(DEFAULT_COUNTRY_CODE)) {
    const national = digits.slice(DEFAULT_COUNTRY_CODE.length);
    if (national.length < 8 || national.length > 10) return null;
  }
  if (digits.length < 9 || digits.length > 15) return null;
  return `+${digits}`;
}

/** +381601234567 → "060 123 4567" */
export function formatPhone(e164: string): string {
  if (!e164.startsWith(`+${DEFAULT_COUNTRY_CODE}`)) {
    return e164.replace(/^(\+\d{3})(\d{2})(\d{3})(\d+)$/, '$1 $2 $3 $4');
  }
  const national = `0${e164.slice(DEFAULT_COUNTRY_CODE.length + 1)}`;
  const area = national.slice(0, 3);
  const rest = national.slice(3);
  return `${area} ${rest.slice(0, 3)} ${rest.slice(3)}`.trim();
}
