import { z } from 'zod';
import { ProviderTypeSchema, SpokenLanguageSchema } from './directory';

/** Reviewer accounts are created by an operator and can never be self-registered. */
export const SIGNUP_ROLES = ['patient', 'caregiver', 'doctor', 'hospital'] as const;
export const RoleSchema = z.enum([...SIGNUP_ROLES, 'reviewer']);
export type Role = z.infer<typeof RoleSchema>;

const Email = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const PASSWORD_MIN = 10;
const Password = z.string().min(PASSWORD_MIN).max(200);

export const SignupSchema = z.strictObject({
  email: Email,
  password: Password,
  role: z.enum(SIGNUP_ROLES),
  /** Accounts are for adults only; children are never tracked. */
  adult: z.literal(true),
});
export type Signup = z.input<typeof SignupSchema>;

export const LoginSchema = z.strictObject({ email: Email, password: z.string().min(1).max(200) });
export type Login = z.input<typeof LoginSchema>;

/** `set_up` and `needed` mean a reviewer has given only the password so far. */
export const SECOND_FACTOR_STATES = ['not_required', 'set_up', 'needed', 'done'] as const;
export type SecondFactorState = (typeof SECOND_FACTOR_STATES)[number];

const SixDigits = z
  .string()
  .trim()
  .regex(/^\d{6}$/);
export const CodeSchema = z.strictObject({ code: SixDigits });
export const SecondFactorSchema = z.union([
  CodeSchema,
  z.strictObject({ recoveryCode: z.string().trim().min(16).max(40) }),
]);
export type SecondFactorProof = z.input<typeof SecondFactorSchema>;
export const SecondFactorSetupSchema = z.object({ secret: z.string(), uri: z.string() });
export type SecondFactorSetup = z.infer<typeof SecondFactorSetupSchema>;
export const RecoveryCodesSchema = z.object({ recoveryCodes: z.array(z.string()) });

export const MeSchema = z.object({
  accountId: z.uuid(),
  email: z.string(),
  role: RoleSchema,
  emailVerified: z.boolean(),
  secondFactor: z.enum(SECOND_FACTOR_STATES),
});
export type Me = z.infer<typeof MeSchema>;

export const SessionSchema = MeSchema.extend({ token: z.string(), expiresAt: z.iso.datetime() });
export type Session = z.infer<typeof SessionSchema>;

export const DELEGATION_PURPOSES = ['care_coordination', 'family_support'] as const;
export const LEGAL_BASES = ['consent', 'guardian', 'legal_authority'] as const;

export const DelegationRequestSchema = z.strictObject({
  delegateEmail: Email,
  purpose: z.enum(DELEGATION_PURPOSES),
  legalBasis: z.enum(LEGAL_BASES),
  days: z.number().int().min(1).max(365),
});
export type DelegationRequest = z.input<typeof DelegationRequestSchema>;

export const DelegationSchema = z.object({
  id: z.uuid(),
  direction: z.enum(['given', 'received']),
  subjectId: z.uuid(),
  otherEmail: z.string(),
  purpose: z.enum(DELEGATION_PURPOSES),
  legalBasis: z.enum(LEGAL_BASES),
  expiresAt: z.iso.datetime(),
  revokedAt: z.iso.datetime().nullable(),
});
export type Delegation = z.infer<typeof DelegationSchema>;

export const ConsentSchema = z.strictObject({ optIn: z.boolean() });
export const HistorySchema = z.object({
  consent: z.boolean(),
  items: z.array(z.object({ id: z.uuid(), kind: z.string(), createdAt: z.iso.datetime() })),
});
export type History = z.infer<typeof HistorySchema>;

const Name = z.string().trim().min(2).max(160);
const Code = z.string().regex(/^[a-z][a-z0-9_-]{1,39}$/);

export const ListingDetailsSchema = z.strictObject({
  provider: z.strictObject({
    type: ProviderTypeSchema,
    nameEn: Name,
    nameHi: Name,
    languages: z.array(SpokenLanguageSchema).min(1).max(7),
  }),
  site: z.strictObject({
    nameEn: Name,
    nameHi: Name,
    addressEn: z.string().trim().min(5).max(300),
    addressHi: z.string().trim().min(5).max(300),
    cityCode: Code,
    cityEn: Name,
    cityHi: Name,
    lat: z.number().min(6).max(38),
    lng: z.number().min(68).max(98),
    government: z.boolean(),
    phone: z
      .string()
      .regex(/^\+?[0-9 -]{6,20}$/)
      .nullable(),
  }),
  specialties: z.array(Code).min(1).max(20),
  treatments: z.array(Code).max(40),
});
export type ListingDetails = z.infer<typeof ListingDetailsSchema>;

export const ClaimRequestSchema = z.discriminatedUnion('kind', [
  ListingDetailsSchema.extend({ kind: z.literal('new_listing') }),
  ListingDetailsSchema.extend({ kind: z.literal('edit'), providerId: z.uuid(), siteId: z.uuid() }),
  z.strictObject({ kind: z.literal('claim'), providerId: z.uuid() }),
]);
export type ClaimRequest = z.input<typeof ClaimRequestSchema>;

export const CLAIM_STATUSES = ['pending', 'approved', 'rejected'] as const;
export const ClaimSchema = z.object({
  id: z.uuid(),
  kind: z.enum(['new_listing', 'claim', 'edit']),
  status: z.enum(CLAIM_STATUSES),
  providerId: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  details: z.record(z.string(), z.unknown()),
  documents: z.array(z.object({ id: z.uuid(), mediaType: z.string(), sizeBytes: z.number() })),
});
export type Claim = z.infer<typeof ClaimSchema>;

export const DOCUMENT_TYPES = ['application/pdf', 'image/png', 'image/jpeg'] as const;
export const DOCUMENT_MAX_BYTES = 1024 * 1024;
export const DocumentUploadSchema = z.strictObject({
  mediaType: z.enum(DOCUMENT_TYPES),
  contentBase64: z.base64().max(Math.ceil(DOCUMENT_MAX_BYTES / 3) * 4),
});

export const DecisionSchema = z.strictObject({ approve: z.boolean() });
export const SiteStateSchema = z.strictObject({ state: z.enum(['verified', 'stale', 'revoked']) });
export const ReportDecisionSchema = z.strictObject({ status: z.enum(['reviewed', 'dismissed']) });

export const ReviewReportSchema = z.object({
  id: z.uuid(),
  siteId: z.uuid(),
  siteName: z.string(),
  reason: z.string(),
  createdAt: z.iso.datetime(),
});
export type ReviewReport = z.infer<typeof ReviewReportSchema>;
