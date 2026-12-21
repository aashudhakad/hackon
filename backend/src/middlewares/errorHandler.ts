import { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { AppError } from '../errors';
import { logger } from '../config/logger';

/**
 * Central error handler. Shapes a consistent JSON error envelope and preserves
 * any state details (e.g. retained intent text) attached to AppErrors.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  // next is required for Express to treat this as an error handler.
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: { code: err.code, message: err.message, ...(err.details ?? {}) },
    });
    return;
  }

  if (err instanceof MulterError) {
    const messages: Record<string, string> = {
      LIMIT_FILE_SIZE: 'The uploaded file is too large.',
      LIMIT_UNEXPECTED_FILE: 'Unexpected file field in upload.',
      LIMIT_FILE_COUNT: 'Too many files uploaded at once.',
      LIMIT_PART_COUNT: 'Too many form fields in upload.',
      LIMIT_FIELD_SIZE: 'A form field exceeded the maximum allowed size.',
      LIMIT_FIELD_KEY: 'A form field name exceeded the maximum allowed length.',
      LIMIT_FIELD_COUNT: 'Too many form fields in upload.',
    };
    const isOversize = err.code === 'LIMIT_FILE_SIZE';
    res.status(400).json({
      error: {
        code: isOversize ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR',
        message: messages[err.code] ?? 'Invalid file upload.',
      },
    });
    return;
  }

  logger.error('Unhandled error', {
    error: err instanceof Error ? err.message : String(err),
    stack: err instanceof Error ? err.stack : undefined,
  });

  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' },
  });
}

/** 404 handler for unmatched routes. */
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
}
