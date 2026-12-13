import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { generateResponseSchemas, OUTPUT } from '../../scripts/response-schemas.js';

it('the documented responses match the types. If not: npm run openapi:schemas', () => {
  const current = readFileSync(OUTPUT, 'utf8').replace(/\r\n/g, '\n');
  expect(generateResponseSchemas() === current).toBe(true);
}, 60_000);
