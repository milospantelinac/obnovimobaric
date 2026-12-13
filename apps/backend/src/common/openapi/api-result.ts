import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import schemas from './response-schemas.json' with { type: 'json' };

export type ResponseSchemaName = keyof typeof schemas;

interface Options {
  status?: number;
  /** The response is an array of the named type. */
  list?: boolean;
  /** The response is one page of the named type. */
  page?: boolean;
  description?: string;
}

const PAGE_FIELDS = ['page', 'pageSize', 'total', 'totalPages'] as const;

/** Documents what an endpoint returns, by the name of a type in packages/shared. */
export function ApiResult(name: ResponseSchemaName, options: Options = {}) {
  const reference = { $ref: `#/components/schemas/${name}` };
  const items = { type: 'array' as const, items: reference };

  const schema = options.page
    ? {
        type: 'object' as const,
        required: ['items', ...PAGE_FIELDS],
        properties: {
          items,
          ...Object.fromEntries(PAGE_FIELDS.map((field) => [field, { type: 'integer' }])),
        },
      }
    : options.list
      ? items
      : reference;

  return applyDecorators(
    ApiResponse({
      status: options.status ?? 200,
      description: options.description ?? '',
      schema,
    }),
  );
}

/** Documents an endpoint that answers with a status code and no body. */
export function ApiNoContent(description = '') {
  return applyDecorators(ApiResponse({ status: 204, description }));
}
