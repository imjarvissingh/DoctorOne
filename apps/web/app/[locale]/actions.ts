'use server';

import {
  ApiError,
  ProviderSearchSchema,
  messages,
  type ErrorCode,
  type SearchResponse,
} from '@doctorone/contracts';
import { redirect } from 'next/navigation';
import { api } from '../../lib/api';
import { locale, optional, text } from '../../lib/form';

export interface SearchState {
  round: number;
  values: Record<string, string>;
  response: SearchResponse | null;
  error: string | null;
}

const FIELDS = ['query', 'city', 'specialty', 'treatment', 'facilityType', 'language'] as const;

/** A POST: search terms never appear in a URL, history entry or referrer. */
export async function searchAction(previous: SearchState, form: FormData): Promise<SearchState> {
  const t = messages[locale(form)];
  const values: Record<string, string> = {};
  for (const field of FIELDS) values[field] = text(form, field);
  values.governmentOnly = form.get('governmentOnly') ? 'on' : '';
  values.includeUnverified = form.get('includeUnverified') ? 'on' : '';

  const input = {
    query: optional(form, 'query'),
    city: optional(form, 'city'),
    specialty: optional(form, 'specialty'),
    treatment: optional(form, 'treatment'),
    facilityType: optional(form, 'facilityType'),
    language: optional(form, 'language'),
    governmentOnly: values.governmentOnly ? true : undefined,
    includeUnverified: values.includeUnverified ? true : undefined,
    cursor: optional(form, 'cursor'),
  };
  const base = { round: previous.round + 1, values };
  const parsed = ProviderSearchSchema.safeParse(input);
  if (!parsed.success) return { ...base, response: null, error: t.searchFailed };
  try {
    return { ...base, response: await (await api()).search(parsed.data), error: null };
  } catch (error) {
    const code: ErrorCode | null = error instanceof ApiError ? error.code : null;
    const shown =
      code === 'CURSOR_STALE'
        ? t.resultsChanged
        : code === 'RATE_LIMITED'
          ? t.tooManyRequests
          : t.searchFailed;
    return { ...base, response: null, error: shown };
  }
}

export async function reportAction(form: FormData): Promise<void> {
  const lang = locale(form);
  let outcome = 'sent';
  try {
    await (
      await api()
    ).report(
      { siteId: text(form, 'siteId'), reason: text(form, 'reason') as never },
      text(form, 'key'),
    );
  } catch {
    outcome = 'failed';
  }
  const id = encodeURIComponent(text(form, 'providerId'));
  redirect(`/${lang}/providers/${id}?report=${outcome}`);
}
