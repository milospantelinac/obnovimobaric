import * as z from 'zod';
import { formatNumber, pluralize } from '../text.js';

const CHARACTERS = ['znak', 'znaka', 'znakova'] as const;

/**
 * Default messages in Serbian. A field can still define its own, more specific message.
 * This module has a side effect on purpose and is listed under "sideEffects" in package.json.
 */
z.config({
  // Zod would otherwise write code and run it, which the Content-Security-Policy of the site forbids.
  jitless: true,
  customError: (issue) => {
    switch (issue.code) {
      case 'invalid_type':
        return issue.input === undefined || issue.input === null
          ? 'Ovo polje je obavezno.'
          : 'Uneta vrednost nije u ispravnom obliku.';
      case 'too_small':
        if (issue.origin === 'string') {
          return Number(issue.minimum) <= 1
            ? 'Ovo polje je obavezno.'
            : `Unesite najmanje ${pluralize(Number(issue.minimum), CHARACTERS)}.`;
        }
        if (issue.origin === 'array') return 'Izaberite bar jednu mogućnost.';
        return `Vrednost mora biti najmanje ${formatNumber(Number(issue.minimum))}.`;
      case 'too_big':
        if (issue.origin === 'string') {
          return `Tekst može imati najviše ${pluralize(Number(issue.maximum), CHARACTERS)}.`;
        }
        if (issue.origin === 'array') return 'Izabrano je previše mogućnosti.';
        return `Vrednost može biti najviše ${formatNumber(Number(issue.maximum))}.`;
      case 'invalid_format':
        if (issue.format === 'email') return 'Unesite ispravnu adresu e-pošte, npr. ime@primer.rs.';
        if (issue.format === 'url') return 'Unesite ispravnu adresu sajta, npr. https://primer.rs.';
        return 'Uneta vrednost nije u ispravnom obliku.';
      case 'invalid_value':
      case 'invalid_union':
        return 'Izaberite jednu od ponuđenih mogućnosti.';
      default:
        return 'Uneta vrednost nije ispravna.';
    }
  },
});

export { z };
