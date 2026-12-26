import { z } from 'zod';

export const REPORT_REASONS = [
  'wrong_address',
  'wrong_phone',
  'closed_or_moved',
  'wrong_specialty',
  'not_a_real_listing',
  'other',
] as const;
export const ReportReasonSchema = z.enum(REPORT_REASONS);
export type ReportReason = z.infer<typeof ReportReasonSchema>;

/** A reason code only. No free text, so reports cannot carry personal or health details. */
export const ListingReportSchema = z.strictObject({
  siteId: z.uuid(),
  reason: ReportReasonSchema,
});
export type ListingReport = z.infer<typeof ListingReportSchema>;

export const IdempotencyKeySchema = z.uuid();
