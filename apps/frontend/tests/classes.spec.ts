// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from 'tailwindcss';
import { expect, it } from 'vitest';

/**
 * Tailwind's own theme isn't imported, so a class such as `max-w-xl` or `animate-spin` exists only
 * if theme.css defines it. Otherwise it does nothing and nobody is told.
 */
const STYLES = fileURLToPath(new URL('../assets/css', import.meta.url));
const { resolve } = createRequire(import.meta.url);

const SOURCES = import.meta.glob<string>(
  ['../app.vue', '../error.vue', '../{components,layouts,pages}/**/*.vue'],
  { query: '?raw', import: 'default', eager: true },
);

/** The classes of every `class` and the texts in every `:class`, except the values of properties. */
function classesIn(source: string): string[] {
  const template = source.slice(source.indexOf('<template>'));
  return [...template.matchAll(/(:?)class="([^"]*)"/g)].flatMap(([, dynamic, value = '']) => {
    const texts = dynamic
      ? Array.from(
          value.replace(/(?:[=!]==|\?\?) '[^']*'/g, '').matchAll(/'([^']*)'/g),
          ([, text = '']) => text,
        )
      : [value];
    return texts.join(' ').split(/\s+/).filter(Boolean);
  });
}

async function styledClasses(candidates: string[]): Promise<Set<string>> {
  const { build } = await compile(await readFile(join(STYLES, 'main.css'), 'utf8'), {
    base: STYLES,
    loadStylesheet: async (id, base) => {
      const path = id.startsWith('.') ? join(base, id) : resolve(id);
      return { path, base: dirname(path), content: await readFile(path, 'utf8') };
    },
  });
  const selectors = build(candidates).matchAll(/\.((?:\\.|[\w-])+)/g);
  return new Set(
    Array.from(selectors, ([, name = '']) =>
      name
        .replace(/\\([0-9a-f]{1,6}) /gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
        .replace(/\\(.)/g, '$1'),
    ),
  );
}

it('uses only classes that the stylesheet knows', async () => {
  const used = Object.entries(SOURCES).map(([file, source]) => ({
    file,
    classes: classesIn(source),
  }));
  expect(used.length).toBeGreaterThan(50);

  const styled = await styledClasses(used.flatMap(({ classes }) => classes));
  const unknown = used.flatMap(({ file, classes }) =>
    classes.filter((name) => !styled.has(name)).map((name) => `${name} in ${file}`),
  );
  expect(unknown).toEqual([]);
});
