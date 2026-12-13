import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import schemas from './response-schemas.json' with { type: 'json' };

type Json = null | boolean | number | string | Json[] | JsonObject;
interface JsonObject {
  [key: string]: Json;
}

/** JSON Schema, as generated from TypeScript, rewritten for OpenAPI 3.0. */
function toOpenApi(value: Json): Json {
  if (Array.isArray(value)) return value.map(toOpenApi);
  if (value === null || typeof value !== 'object') return value;

  const result: JsonObject = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === '$ref' && typeof child === 'string') {
      result.$ref = child.replace('#/definitions/', '#/components/schemas/');
    } else if (key === 'type' && Array.isArray(child)) {
      result.type = child.find((type) => type !== 'null') ?? 'object';
      result.nullable = true;
    } else if (key === 'const') {
      result.enum = [child];
    } else if (key === 'anyOf' && Array.isArray(child)) {
      const isNull = (option: Json) =>
        option !== null &&
        typeof option === 'object' &&
        !Array.isArray(option) &&
        option.type === 'null';
      const options = child.filter((option) => !isNull(option)).map(toOpenApi);
      if (options.length < child.length) result.nullable = true;
      result[options.length === 1 ? 'allOf' : 'anyOf'] = options;
    } else {
      result[key] = toOpenApi(child);
    }
  }
  return result;
}

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Obnovimo Barič API')
    .setDescription(
      [
        'REST API platforme za obnovu oštećenih domova.',
        'Sessions use HttpOnly cookies. Every request that changes something while signed in must ' +
          'repeat the value of the `ob_csrf` cookie in the `X-CSRF-Token` header.',
        'Every error has the shape of `ApiErrorBody`: `message` is written for people, in Serbian; ' +
          '`code` is stable and meant for programs.',
      ].join('\n\n'),
    )
    .setVersion('1')
    .addCookieAuth('ob_access')
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controller, method) =>
      `${controller.replace(/Controller$/, '')}_${method}`,
  });
  document.components ??= {};
  document.components.schemas = {
    ...document.components.schemas,
    ...(toOpenApi(schemas as unknown as Json) as Record<string, never>),
  };

  for (const path of Object.values(document.paths)) {
    for (const operation of [path.get, path.post, path.put, path.patch, path.delete]) {
      if (!operation) continue;
      operation.responses.default ??= {
        description: 'Error',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ApiErrorBody' } },
        },
      };
    }
  }
  return document;
}

export function setupSwagger(app: INestApplication): void {
  // The rest of the API forbids scripts altogether; this page is made of them.
  app.use('/api/docs', (_request: Request, response: Response, next: NextFunction) => {
    response.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
    );
    next();
  });
  SwaggerModule.setup('api/docs', app, () => createOpenApiDocument(app), {
    customSiteTitle: 'Obnovimo Barič API',
  });
}
