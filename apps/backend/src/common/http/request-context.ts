import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

interface RequestContext {
  requestId: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    id: string;
  }
}

const storage = new AsyncLocalStorage<RequestContext>();

const VALID_ID = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Gives every request an ID that appears in logs, in the audit log and in error responses. nginx
 * normally creates it; anything that doesn't look like an ID is replaced, so that nobody can write
 * arbitrary text into our logs.
 */
export function requestContextMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const incoming = request.header('x-request-id');
  const requestId = incoming && VALID_ID.test(incoming) ? incoming : randomUUID();
  request.id = requestId;
  response.setHeader('X-Request-Id', requestId);
  storage.run({ requestId }, next);
}

export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}
