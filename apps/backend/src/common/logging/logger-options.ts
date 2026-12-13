import type { IncomingMessage } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { Env } from '../config/env.js';

/** Requests that happen all the time and say nothing when they succeed. */
const QUIET = /^\/api\/v1\/(health|media)(\/|$)/;

/**
 * One line of JSON per request. No IP addresses, cookies, request bodies or search terms: a log file
 * is easier to leak than a database, and none of them are needed to find a problem. What connects a
 * log line with a report from a user is the request ID.
 */
export function loggerOptions(env: Env): Params {
  return {
    pinoHttp: {
      level: env.LOG_LEVEL,
      genReqId: (request: IncomingMessage) => request.id,
      autoLogging: { ignore: (request) => QUIET.test(request.url ?? '') },
      customLogLevel: (_request, response, error) => {
        if (error || response.statusCode >= 500) return 'error';
        return response.statusCode === 429 ? 'warn' : 'info';
      },
      serializers: {
        req: (request: { id: unknown; method: string; url: string }) => ({
          id: request.id,
          method: request.method,
          path: request.url.split('?')[0],
        }),
        res: (response: { statusCode: number }) => ({ statusCode: response.statusCode }),
      },
      // A second line of defence, in case somebody logs a whole object one day.
      redact: {
        paths: [
          '*.password',
          '*.passwordHash',
          '*.token',
          '*.email',
          '*.phone',
          '*.donorPhone',
          '*.donorEmail',
          '*.recipientEmail',
        ],
        censor: '[removed]',
      },
      ...(env.NODE_ENV === 'development'
        ? {
            transport: {
              target: 'pino-pretty',
              options: { singleLine: true, ignore: 'pid,hostname', translateTime: 'HH:MM:ss' },
            },
          }
        : {}),
    },
  };
}
