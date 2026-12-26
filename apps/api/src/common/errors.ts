import { randomUUID } from 'node:crypto';
import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { ErrorCode } from '@doctorone/contracts';
import type { Request, Response } from 'express';

const MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_FAILED: 'The request is not valid.',
  UNAUTHENTICATED: 'Sign in to continue.',
  FORBIDDEN: 'This action is not allowed.',
  EMAIL_UNVERIFIED: 'Verify your email address to continue.',
  SECOND_FACTOR_REQUIRED: 'Complete the second sign-in step to continue.',
  CODE_INVALID: 'That code did not work.',
  NOT_FOUND: 'Not found.',
  METHOD_NOT_ALLOWED: 'This method is not allowed.',
  CONFLICT: 'The request could not be completed.',
  SIGNUP_FAILED: 'The account could not be created.',
  PAYLOAD_TOO_LARGE: 'The request is too large.',
  RATE_LIMITED: 'Too many requests. Try again shortly.',
  CURSOR_STALE: 'The listings changed. Search again.',
  CLINICAL_ENGINE_INACTIVE: 'Symptom assessment is not available. Emergency? Call 112.',
  INTERNAL: 'Something went wrong.',
};

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  EMAIL_UNVERIFIED: 403,
  SECOND_FACTOR_REQUIRED: 403,
  CODE_INVALID: 400,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  SIGNUP_FAILED: 409,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  CURSOR_STALE: 409,
  CLINICAL_ENGINE_INACTIVE: 503,
  INTERNAL: 500,
};

export class ApiException extends HttpException {
  constructor(readonly code: ErrorCode) {
    super(MESSAGES[code], STATUS[code]);
  }
}

function classify(error: unknown): ErrorCode {
  if (error instanceof ApiException) return error.code;
  const e = error as { status?: number; type?: string; code?: string };
  if (e?.type === 'entity.too.large') return 'PAYLOAD_TOO_LARGE';
  if (e?.type === 'entity.parse.failed') return 'VALIDATION_FAILED';
  if (error instanceof HttpException) {
    const status = error.getStatus();
    if (status === 404) return 'NOT_FOUND';
    if (status === 429) return 'RATE_LIMITED';
    if (status === 413) return 'PAYLOAD_TOO_LARGE';
    if (status < 500) return 'VALIDATION_FAILED';
  }
  // Row-level security refused the statement.
  if (e?.code === '42501') return 'FORBIDDEN';
  return 'INTERNAL';
}

/** Returns a code, a fixed message and a request ID. Never echoes input or internal detail. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request & { requestId?: string }>();
    const code = classify(error);
    const requestId = request.requestId ?? randomUUID();
    if (code === 'INTERNAL') {
      const e = error as { name?: string; code?: string };
      console.error(`${requestId} internal error ${e?.name ?? 'unknown'} ${e?.code ?? ''}`);
    }
    response.status(STATUS[code]).json({ code, message: MESSAGES[code], requestId });
  }
}
