import { describe, expect, it } from 'vitest';
import theme from '~/assets/css/theme.css?raw';

/**
 * Every pair of colours that the site really uses. Whoever changes a colour in theme.css finds out
 * here, and not from somebody who can no longer read the page.
 */
const COLOURS = Object.fromEntries(
  [...theme.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, name, hex]) => [name, hex]),
);

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string): number {
  const [a, b] = [first, second].map((name) => {
    const hex = COLOURS[name];
    if (!hex) throw new Error(`theme.css has no colour "${name}"`);
    return luminance(hex);
  }) as [number, number];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe('text (WCAG 1.4.3 asks for 4.5)', () => {
  it.each([
    ['ink', 'paper'],
    ['ink', 'white'],
    ['ink', 'sage'],
    ['ink', 'amber-soft'],
    ['ink', 'danger-soft'],
    ['ink-soft', 'paper'],
    ['ink-soft', 'white'],
    ['ink-soft', 'sage'],
    ['forest', 'paper'],
    ['forest', 'white'],
    ['forest', 'sage'],
    ['forest-dark', 'white'],
    ['white', 'forest'],
    ['white', 'forest-dark'],
    ['white', 'ink'],
    ['sage', 'forest-dark'],
    ['amber', 'amber-soft'],
    ['amber', 'paper'],
    ['amber', 'white'],
    ['white', 'amber'],
    ['danger', 'danger-soft'],
    ['danger', 'paper'],
    ['danger', 'white'],
    ['white', 'danger'],
  ])('%s on %s', (text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('borders of fields and drawings (WCAG 1.4.11 asks for 3)', () => {
  it.each([
    ['field', 'white'],
    ['field', 'paper'],
    ['field', 'sage'],
    ['amber', 'amber-soft'],
    ['danger', 'danger-soft'],
    ['ink-soft', 'paper'],
  ])('%s next to %s', (line, background) => {
    expect(contrast(line, background)).toBeGreaterThanOrEqual(3);
  });
});
