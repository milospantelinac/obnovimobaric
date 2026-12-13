import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { ApiErrorBody } from '@obnovimo/shared';
import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { currentRequestId } from '../http/request-context.js';
import { AppError } from './app-error.js';

const MESSAGES: Record<number, [code: string, message: string]> = {
  400: ['BAD_REQUEST', 'Zahtev nije ispravan.'],
  401: ['UNAUTHENTICATED', 'Prijavite se da biste nastavili.'],
  403: ['FORBIDDEN', 'Nemate dozvolu za ovu radnju.'],
  404: ['NOT_FOUND', 'Traženi sadržaj ne postoji.'],
  405: ['METHOD_NOT_ALLOWED', 'Ova radnja nije podržana.'],
  413: ['TOO_LARGE', 'Poslati sadržaj je prevelik. Fotografija može imati najviše 12 MB.'],
  415: ['UNSUPPORTED_TYPE', 'Ova vrsta sadržaja nije podržana.'],
  429: [
    'TOO_MANY_REQUESTS',
    'Previše pokušaja za kratko vreme. Sačekajte malo pa pokušajte ponovo.',
  ],
};

const UNEXPECTED: [string, string] = [
  'INTERNAL_ERROR',
  'Došlo je do greške na našoj strani. Pokušajte ponovo za nekoliko minuta.',
];

/** The only place where errors become responses, so every response has the same shape. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const error = toAppError(exception);

    if (error.statusCode >= 500) {
      this.logger.error(
        { err: exception, method: request.method, path: request.path },
        'Unexpected error',
      );
    }

    if (response.headersSent) {
      response.end();
      return;
    }

    const body: ApiErrorBody = {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
      ...(error.errors ? { errors: error.errors } : {}),
      ...(currentRequestId() ? { requestId: currentRequestId() } : {}),
    };
    response.status(error.statusCode).setHeader('Cache-Control', 'no-store').json(body);
  }
}

function toAppError(exception: unknown): AppError {
  if (exception instanceof AppError) return exception;
  if (exception instanceof ThrottlerException) return fromStatus(429);
  if (exception instanceof HttpException) return fromStatus(exception.getStatus());

  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    // Unique constraint: two requests raced for the same value.
    if (exception.code === 'P2002') {
      return AppError.conflict('ALREADY_EXISTS', 'Ovaj podatak je već zabeležen.');
    }
    if (exception.code === 'P2025') return AppError.notFound();
    // Write conflict or deadlock. Trying again is the right thing to do.
    if (exception.code === 'P2034') {
      return AppError.conflict(
        'TRY_AGAIN',
        'Podaci su upravo promenjeni sa drugog mesta. Pokušajte ponovo.',
      );
    }
  }

  // Express middleware (body parser, multer) reports problems with plain objects.
  const status = (exception as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) return fromStatus(status);
  if ((exception as { code?: unknown } | null)?.code === 'LIMIT_FILE_SIZE') return fromStatus(413);
  if ((exception as { name?: unknown } | null)?.name === 'MulterError') return fromStatus(400);

  return new AppError(500, ...UNEXPECTED);
}

function fromStatus(status: number): AppError {
  const [code, message] = MESSAGES[status] ?? (status >= 500 ? UNEXPECTED : MESSAGES[400]!);
  return new AppError(status, code, message);
}
