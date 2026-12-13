import type { OpenAPIObject } from '@nestjs/swagger';
import { Ajv, type ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import schemas from '../../src/common/openapi/response-schemas.json' with { type: 'json' };

type Json = Record<string, unknown>;

/**
 * Compares every response in every test with the documentation. Responses may not contain a property
 * that isn't documented, so a private field can't leak without a test failing.
 */
export class Contract {
  private readonly ajv = new Ajv({ allErrors: true, strict: false });
  private readonly validators = new Map<string, ValidateFunction>();
  private readonly operations: { method: string; pattern: RegExp; responses: Json; path: string }[];
  /** Operations that at least one test has called. */
  readonly covered = new Set<string>();

  constructor(document: OpenAPIObject) {
    (addFormats as unknown as (ajv: Ajv) => void)(this.ajv);
    this.ajv.addSchema({ $id: 'api', definitions: schemas });
    this.operations = Object.entries(document.paths).flatMap(([path, item]) =>
      Object.entries(item as Record<string, { responses: Json }>).map(([method, operation]) => ({
        method: method.toUpperCase(),
        path,
        pattern: new RegExp(`^${path.replace(/\{[^}]+\}/g, '[^/]+')}$`),
        responses: operation.responses,
      })),
    );
    // "/projects/mine" must win over "/projects/{idOrSlug}".
    this.operations.sort((a, b) => count(a.path, '{') - count(b.path, '{'));
  }

  check(method: string, url: string, status: number, body: unknown): void {
    const path = new URL(url).pathname;
    const operation = this.operations.find(
      (candidate) => candidate.method === method && candidate.pattern.test(path),
    );
    if (status >= 400 && !operation?.responses[String(status)]) {
      this.validate('ApiErrorBody', { $ref: 'api#/definitions/ApiErrorBody' }, body, method, path);
      return;
    }
    if (!operation) throw new Error(`${method} ${path} is not documented`);
    this.covered.add(`${method} ${operation.path}`);

    const response = operation.responses[String(status)] as Json | undefined;
    if (!response) throw new Error(`${method} ${path}: status ${status} is not documented`);
    const content = response.content as Record<string, { schema: Json }> | undefined;
    const schema = content?.['application/json']?.schema;
    if (!schema) {
      if (body !== undefined) throw new Error(`${method} ${path}: the body is not documented`);
      return;
    }
    this.validate(
      `${method} ${operation.path} ${status}`,
      toJsonSchema(schema),
      body,
      method,
      path,
    );
  }

  private validate(key: string, schema: Json, body: unknown, method: string, path: string): void {
    let validator = this.validators.get(key);
    if (!validator) {
      validator = this.ajv.compile(schema);
      this.validators.set(key, validator);
    }
    if (!validator(body)) {
      const problems = this.ajv.errorsText(validator.errors, { separator: '\n  ' });
      throw new Error(`${method} ${path} does not match its documentation:\n  ${problems}`);
    }
  }
}

function toJsonSchema(schema: Json): Json {
  return JSON.parse(
    JSON.stringify(schema).replaceAll('#/components/schemas/', 'api#/definitions/'),
  ) as Json;
}

function count(text: string, character: string): number {
  return text.split(character).length - 1;
}
