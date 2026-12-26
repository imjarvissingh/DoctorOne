import { z } from 'zod';

export const ERROR_CODES = [
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'EMAIL_UNVERIFIED',
  'SECOND_FACTOR_REQUIRED',
  'CODE_INVALID',
  'NOT_FOUND',
  'CONFLICT',
  'SIGNUP_FAILED',
  'METHOD_NOT_ALLOWED',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'CURSOR_STALE',
  'CLINICAL_ENGINE_INACTIVE',
  'INTERNAL',
] as const;
export const ErrorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const ApiErrorSchema = z.object({
  code: ErrorCodeSchema,
  message: z.string(),
  requestId: z.string(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorSchema>;
