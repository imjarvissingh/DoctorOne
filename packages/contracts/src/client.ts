import { z } from 'zod';
import {
  ClaimSchema,
  DelegationSchema,
  HistorySchema,
  MeSchema,
  RecoveryCodesSchema,
  ReviewReportSchema,
  SecondFactorSetupSchema,
  SessionSchema,
  type ClaimRequest,
  type DelegationRequest,
  type Login,
  type SecondFactorProof,
  type Signup,
} from './account';
import { ConditionDraftSchema, ConditionSchema, ConditionSummarySchema } from './conditions';
import {
  FacetsSchema,
  ProviderProfileSchema,
  SearchResponseSchema,
  type Facets,
  type ProviderProfile,
  type ProviderSearchInput,
  type SearchResponse,
} from './directory';
import { ApiErrorSchema, type ErrorCode } from './errors';
import type { ListingReport } from './report';

export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface ApiClientOptions {
  baseUrl: string;
  fetch?: FetchLike;
  timeoutMs?: number;
  headers?: Record<string, string>;
  /** Session token of the signed-in person, when there is one. */
  token?: string;
}

export function createApiClient(options: ApiClientOptions) {
  const base = options.baseUrl.replace(/\/+$/, '');
  const doFetch: FetchLike = options.fetch ?? ((url, init) => fetch(url, init));

  async function call(path: string, init: RequestInit = {}): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);
    try {
      const response = await doFetch(`${base}/v1${path}`, {
        ...init,
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          ...options.headers,
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          ...(init.headers as Record<string, string> | undefined),
        },
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const parsed = ApiErrorSchema.safeParse(body);
        throw new ApiError(parsed.success ? parsed.data.code : 'INTERNAL', response.status);
      }
      return body;
    } finally {
      clearTimeout(timer);
    }
  }

  const send = (method: string, path: string, body?: unknown) =>
    call(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const id = encodeURIComponent;

  return {
    async search(input: ProviderSearchInput): Promise<SearchResponse> {
      return SearchResponseSchema.parse(await send('POST', '/providers/search', input));
    },
    async provider(providerId: string, includeUnverified = false): Promise<ProviderProfile> {
      const query = includeUnverified ? '?includeUnverified=true' : '';
      return ProviderProfileSchema.parse(await call(`/providers/${id(providerId)}${query}`));
    },
    async facets(): Promise<Facets> {
      return FacetsSchema.parse(await call('/facets'));
    },
    async report(report: ListingReport, idempotencyKey: string): Promise<void> {
      await call('/listing-reports', {
        method: 'POST',
        body: JSON.stringify(report),
        headers: { 'idempotency-key': idempotencyKey },
      });
    },
    async conditions(locale: string) {
      return z.array(ConditionSummarySchema).parse(await call(`/conditions?locale=${id(locale)}`));
    },
    async condition(slug: string, locale: string) {
      return ConditionSchema.parse(await call(`/conditions/${id(slug)}?locale=${id(locale)}`));
    },
    async signup(input: Signup) {
      return SessionSchema.parse(await send('POST', '/auth/signup', input));
    },
    async login(input: Login) {
      return SessionSchema.parse(await send('POST', '/auth/login', input));
    },
    async refresh() {
      return SessionSchema.parse(await send('POST', '/auth/refresh'));
    },
    async logout() {
      await send('POST', '/auth/logout');
    },
    async sendEmailCode() {
      await send('POST', '/auth/email/code');
    },
    async verifyEmail(code: string) {
      await send('POST', '/auth/email/verify', { code });
    },
    async sendSecondFactorEmailCode() {
      await send('POST', '/auth/second-factor/email-code');
    },
    async setUpSecondFactor(code: string) {
      return SecondFactorSetupSchema.parse(
        await send('POST', '/auth/second-factor/setup', { code }),
      );
    },
    async confirmSecondFactor(code: string) {
      return RecoveryCodesSchema.parse(await send('POST', '/auth/second-factor/confirm', { code }));
    },
    async verifySecondFactor(proof: SecondFactorProof) {
      await send('POST', '/auth/second-factor/verify', proof);
    },
    async me() {
      return MeSchema.parse(await call('/account'));
    },
    async exportAccount(): Promise<unknown> {
      return call('/account/export');
    },
    async deleteAccount() {
      await send('DELETE', '/account');
    },
    async history(subjectId?: string) {
      const query = subjectId ? `?subjectId=${id(subjectId)}` : '';
      return HistorySchema.parse(await call(`/history/sessions${query}`));
    },
    async setConsent(optIn: boolean) {
      await send('POST', '/history/consent', { optIn });
    },
    async delegations() {
      return z.array(DelegationSchema).parse(await call('/delegations'));
    },
    async delegate(input: DelegationRequest) {
      await send('POST', '/delegations', input);
    },
    async revokeDelegation(delegationId: string) {
      await send('DELETE', `/delegations/${id(delegationId)}`);
    },
    async myClaims() {
      return z.array(ClaimSchema).parse(await call('/provider-claims'));
    },
    async submitClaim(input: ClaimRequest) {
      return z.object({ id: z.uuid() }).parse(await send('POST', '/provider-claims', input));
    },
    async uploadDocument(claimId: string, mediaType: string, contentBase64: string) {
      await send('POST', `/provider-claims/${id(claimId)}/documents`, { mediaType, contentBase64 });
    },
    async reviewClaims() {
      return z.array(ClaimSchema).parse(await call('/admin/verifications'));
    },
    async decideClaim(claimId: string, approve: boolean) {
      await send('POST', `/admin/verifications/${id(claimId)}/decision`, { approve });
    },
    async downloadDocument(claimId: string, documentId: string) {
      const path = `/admin/verifications/${id(claimId)}/documents/${id(documentId)}/download`;
      return z
        .object({ mediaType: z.string(), contentBase64: z.string() })
        .parse(await send('POST', path));
    },
    async reviewDrafts() {
      return z.array(ConditionDraftSchema).parse(await call('/admin/conditions'));
    },
    async reviewReports() {
      return z.array(ReviewReportSchema).parse(await call('/admin/reports'));
    },
    async decideReport(reportId: string, status: 'reviewed' | 'dismissed') {
      await send('POST', `/admin/reports/${id(reportId)}/decision`, { status });
    },
    async setSiteState(siteId: string, state: 'verified' | 'stale' | 'revoked') {
      await send('POST', `/admin/sites/${id(siteId)}/state`, { state });
    },
  };
}
export type ApiClient = ReturnType<typeof createApiClient>;
