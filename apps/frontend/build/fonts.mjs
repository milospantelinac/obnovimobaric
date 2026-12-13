/**
 * Makes the small font files in assets/fonts. They are committed, so this runs only when a font is
 * updated:
 *
 *   npm install --no-save subset-font@2.10.0
 *   node apps/frontend/build/fonts.mjs
 *
 * The published "latin-ext" file of Inter weighs 85 KB, and Serbian needs ten letters from it.
 * Together the four files are 55 KB instead of 173 KB.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const target = fileURLToPath(new URL('../assets/fonts/', import.meta.url));

const range = (from, to) =>
  Array.from({ length: to - from + 1 }, (_, index) => String.fromCodePoint(from + index)).join('');

const LATIN = `${range(0x20, 0x7e)}${range(0xa0, 0xff)}–—‘’‚“”„…•′″€−×™‹›`;
const SERBIAN = 'čćšžđČĆŠŽĐ';

const FAMILIES = {
  inter: { min: 400, max: 700 },
  manrope: { min: 500, max: 800 },
};

mkdirSync(target, { recursive: true });

for (const [family, wght] of Object.entries(FAMILIES)) {
  const source = dirname(require.resolve(`@fontsource-variable/${family}/package.json`));
  for (const [name, subset, text] of [
    ['latin', 'latin', LATIN],
    ['serbian', 'latin-ext', SERBIAN],
  ]) {
    const original = readFileSync(join(source, 'files', `${family}-${subset}-wght-normal.woff2`));
    const font = await subsetFont(original, text, {
      targetFormat: 'woff2',
      variationAxes: { wght },
    });
    writeFileSync(join(target, `${family}-${name}.woff2`), font);
    console.log(`${family}-${name}.woff2: ${original.length} → ${font.length} bytes`);
  }
}
