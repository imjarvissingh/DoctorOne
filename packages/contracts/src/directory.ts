import { z } from 'zod';

export const PROVIDER_TYPES = [
  'doctor',
  'hospital',
  'clinic',
  'phc',
  'chc',
  'jan_aushadhi',
] as const;
export const ProviderTypeSchema = z.enum(PROVIDER_TYPES);
export type ProviderType = z.infer<typeof ProviderTypeSchema>;

/** Languages a provider can be filtered by (not the UI locales). */
export const SPOKEN_LANGUAGES = ['en', 'hi', 'bn', 'mr', 'ta', 'te', 'ur'] as const;
export const SpokenLanguageSchema = z.enum(SPOKEN_LANGUAGES);
export type SpokenLanguage = z.infer<typeof SpokenLanguageSchema>;

const Code = z.string().regex(/^[a-z][a-z0-9_-]{1,39}$/);

export const SearchLocationSchema = z.strictObject({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusKm: z.number().min(1).max(100),
  /** The client must have asked the person before sending a location. */
  consent: z.literal(true),
});

export const ProviderSearchSchema = z.strictObject({
  query: z.string().trim().min(2).max(80).optional(),
  city: Code.optional(),
  language: SpokenLanguageSchema.optional(),
  specialty: Code.optional(),
  facilityType: ProviderTypeSchema.optional(),
  treatment: Code.optional(),
  governmentOnly: z.boolean().optional(),
  location: SearchLocationSchema.optional(),
  /** Also show records from open directories that DoctorOne has not verified. */
  includeUnverified: z.boolean().optional(),
  cursor: z.string().max(600).optional(),
  limit: z.number().int().min(1).max(50).default(20),
});
export type ProviderSearchInput = z.input<typeof ProviderSearchSchema>;
export type ProviderSearch = z.output<typeof ProviderSearchSchema>;

export const LocalizedTextSchema = z.object({ en: z.string(), hi: z.string() });
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const CodedNameSchema = z.object({ code: z.string(), name: LocalizedTextSchema });
export type CodedName = z.infer<typeof CodedNameSchema>;

export const SiteSchema = z.object({
  siteId: z.uuid(),
  name: LocalizedTextSchema,
  address: LocalizedTextSchema,
  city: CodedNameSchema,
  government: z.boolean(),
  phone: z.string().nullable(),
  specialties: z.array(CodedNameSchema),
  treatments: z.array(CodedNameSchema),
  verification: z.enum(['verified', 'unverified']),
  lastVerifiedAt: z.iso.datetime().nullable(),
  /** Where an unverified record came from, and the date of that source. */
  source: z.object({ name: z.string(), asOf: z.iso.date() }).nullable(),
  /** Opening hours and appointment availability are never confirmed by DoctorOne. */
  availability: z.literal('not_confirmed'),
});
export type Site = z.infer<typeof SiteSchema>;

export const ProviderSummarySchema = z.object({
  providerId: z.uuid(),
  type: ProviderTypeSchema,
  name: LocalizedTextSchema,
  languages: z.array(z.string()),
  /** True for made-up engineering data. Clients must label it. */
  synthetic: z.boolean(),
});

export const SearchResultSchema = ProviderSummarySchema.extend({ site: SiteSchema });
export type SearchResult = z.infer<typeof SearchResultSchema>;

export const SearchResponseSchema = z.object({
  items: z.array(SearchResultSchema),
  nextCursor: z.string().nullable(),
});
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

export const ProviderProfileSchema = ProviderSummarySchema.extend({
  sites: z.array(SiteSchema).min(1),
});
export type ProviderProfile = z.infer<typeof ProviderProfileSchema>;

export const FacetsSchema = z.object({
  cities: z.array(CodedNameSchema),
  specialties: z.array(CodedNameSchema),
  treatments: z.array(CodedNameSchema),
});
export type Facets = z.infer<typeof FacetsSchema>;
