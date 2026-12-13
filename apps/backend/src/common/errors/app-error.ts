import type { ApiErrorDetail } from '@obnovimo/shared';

/**
 * An error the user can understand. `message` is in Serbian and is shown as it is; `code` is stable
 * and meant for programs.
 */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly errors?: ApiErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
  }

  static validation(errors: ApiErrorDetail[]): AppError {
    return new AppError(
      400,
      'VALIDATION_FAILED',
      'Proverite označena polja i pokušajte ponovo.',
      errors,
    );
  }

  /** A problem with one field, found only after looking at the database. */
  static field(path: string, message: string): AppError {
    return new AppError(400, 'VALIDATION_FAILED', message, [{ path, message }]);
  }

  static unauthenticated(message = 'Prijavite se da biste nastavili.'): AppError {
    return new AppError(401, 'UNAUTHENTICATED', message);
  }

  static forbidden(message = 'Nemate dozvolu za ovu radnju.'): AppError {
    return new AppError(403, 'FORBIDDEN', message);
  }

  /** Also used for resources that belong to somebody else, so that their existence isn't revealed. */
  static notFound(message = 'Traženi sadržaj ne postoji.'): AppError {
    return new AppError(404, 'NOT_FOUND', message);
  }

  static conflict(code: string, message: string, errors?: ApiErrorDetail[]): AppError {
    return new AppError(409, code, message, errors);
  }

  static gone(message: string): AppError {
    return new AppError(410, 'GONE', message);
  }
}
