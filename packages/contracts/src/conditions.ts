import { z } from 'zod';

export const ConditionSummarySchema = z.object({ slug: z.string(), title: z.string() });
export const ConditionSchema = ConditionSummarySchema.extend({
  body: z.string(),
  attribution: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  sourceAsOf: z.iso.date().nullable(),
});
export const ConditionDraftSchema = z.object({
  slug: z.string(),
  locale: z.string(),
  title: z.string(),
  body: z.string(),
  attribution: z.string().nullable(),
});
export type ConditionSummary = z.infer<typeof ConditionSummarySchema>;
export type Condition = z.infer<typeof ConditionSchema>;
