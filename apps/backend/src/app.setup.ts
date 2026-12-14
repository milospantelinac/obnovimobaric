import type { NestApplicationOptions } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { ENV } from './common/config/config.module.js';
import type { Env } from './common/config/env.js';
import { requestContextMiddleware } from './common/http/request-context.js';
import { setupSwagger } from './common/openapi/document.js';

/** The body parser is registered below, for JSON only. HTML forms can't post to this API. */
export const APP_OPTIONS = { bodyParser: false, bufferLogs: true } satisfies NestApplicationOptions;

/** Everything between the network and the controllers. Used by main.ts and by the API tests. */
export function configureApp(app: NestExpressApplication): void {
  const env = app.get<Env>(ENV);

  app.set('trust proxy', env.TRUST_PROXY);
  app.set('etag', false);
  app.use(requestContextMiddleware);
  app.use(
    helmet({
      // Responses are data and photographs. Nothing in them may ever run or be framed.
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'no-referrer' },
      // Set by nginx for the whole site, where the decision about subdomains belongs.
      strictTransportSecurity: false,
    }),
  );
  app.use(doNotCache);
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '100kb' });

  app.enableCors({
    origin: env.allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Captcha', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id', 'Retry-After'],
    maxAge: 600,
  });

  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
  if (env.swaggerEnabled) setupSwagger(app);
}

/**
 * A phone number or a project that was withdrawn must not live on in somebody's cache. Photographs
 * set their own header.
 */
function doNotCache(_request: Request, response: Response, next: NextFunction): void {
  response.setHeader('Cache-Control', 'no-store');
  next();
}
