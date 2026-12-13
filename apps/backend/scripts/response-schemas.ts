/**
 * Turns the response types in packages/shared/src/api-types.ts into JSON Schema.
 *
 * The result documents the API (Swagger) and checks it: API tests validate real responses against
 * these schemas with `additionalProperties: false`, so a private field that slips into a public
 * response fails the build.
 */
import { resolve } from 'node:path';
import { createGenerator } from 'ts-json-schema-generator';

export const OUTPUT = resolve(import.meta.dirname, '../src/common/openapi/response-schemas.json');

export function generateResponseSchemas(): string {
  const shared = resolve(import.meta.dirname, '../../../packages/shared');
  const schema = createGenerator({
    path: resolve(shared, 'src/api-types.ts').replace(/\\/g, '/'),
    tsconfig: resolve(shared, 'tsconfig.build.json'),
    type: '*',
    expose: 'export',
    topRef: true,
    additionalProperties: false,
    sortProps: false,
  }).createSchema('*');
  return `${JSON.stringify(schema.definitions, null, 2)}\n`;
}
