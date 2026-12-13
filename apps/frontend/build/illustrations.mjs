/**
 * Draws the houses that stand in for a photograph when a family hasn't added one. They are the same
 * drawings as in the demo data. Needed only after those change:
 *
 *   npm run illustrations -w @obnovimo/frontend
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { houseSvg } from '../../backend/src/cli/demo/illustrations.ts';

const FOLDER = new URL('../public/illustrations/', import.meta.url);

const HOUSES = {
  'kuca-1': {
    floors: 1,
    windows: 'broken',
    roof: 'repaired',
    facade: 'cracked',
    door: 'new',
    debris: true,
    seed: 3,
  },
  'kuca-2': {
    floors: 1,
    windows: 'new',
    roof: 'damaged',
    facade: 'patched',
    door: 'new',
    debris: true,
    seed: 12,
  },
  'kuca-3': {
    floors: 1,
    windows: 'boarded',
    roof: 'repaired',
    facade: 'cracked',
    door: 'missing',
    debris: false,
    seed: 21,
  },
  'kuca-4': {
    floors: 2,
    windows: 'new',
    roof: 'covered',
    facade: 'patched',
    door: 'new',
    debris: false,
    seed: 8,
  },
  'kuca-5': {
    floors: 2,
    windows: 'new',
    roof: 'repaired',
    facade: 'cracked',
    door: 'new',
    debris: false,
    seed: 34,
  },
  obnovljena: {
    floors: 1,
    windows: 'new',
    roof: 'repaired',
    facade: 'finished',
    door: 'new',
    debris: false,
    seed: 40,
  },
};

await mkdir(FOLDER, { recursive: true });
for (const [name, house] of Object.entries(HOUSES)) {
  await writeFile(new URL(`${name}.svg`, FOLDER), `${houseSvg(house)}\n`);
}
