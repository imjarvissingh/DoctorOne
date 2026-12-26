'use server';

import {
  ApiError,
  ClaimRequestSchema,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_TYPES,
} from '@doctorone/contracts';
import { redirect } from 'next/navigation';
import { api } from '../../../lib/api';
import { locale, optional, text } from '../../../lib/form';

const back = (form: FormData, ok: boolean): never =>
  redirect(`/${locale(form)}/listing?m=${ok ? 'sent' : 'failed'}`);

export async function submitListingAction(form: FormData): Promise<void> {
  const details = {
    provider: {
      type: text(form, 'type'),
      nameEn: text(form, 'nameEn'),
      nameHi: text(form, 'nameHi'),
      languages: form.getAll('languages').map(String),
    },
    site: {
      nameEn: text(form, 'siteNameEn') || text(form, 'nameEn'),
      nameHi: text(form, 'siteNameHi') || text(form, 'nameHi'),
      addressEn: text(form, 'addressEn'),
      addressHi: text(form, 'addressHi'),
      cityCode: text(form, 'cityCode'),
      cityEn: text(form, 'cityEn'),
      cityHi: text(form, 'cityHi'),
      lat: Number(text(form, 'lat')),
      lng: Number(text(form, 'lng')),
      government: form.get('government') === 'on',
      phone: optional(form, 'phone') ?? null,
    },
    specialties: form.getAll('specialties').map(String),
    treatments: form.getAll('treatments').map(String),
  };
  const providerId = optional(form, 'providerId');
  const input = ClaimRequestSchema.safeParse(
    providerId
      ? { kind: 'edit', providerId, siteId: text(form, 'siteId'), ...details }
      : { kind: 'new_listing', ...details },
  );
  let ok = false;
  if (input.success) {
    try {
      await (await api()).submitClaim(input.data);
      ok = true;
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
    }
  }
  back(form, ok);
}

export async function claimListingAction(form: FormData): Promise<void> {
  let ok = false;
  try {
    await (await api()).submitClaim({ kind: 'claim', providerId: text(form, 'providerId') });
    ok = true;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }
  back(form, ok);
}

export async function uploadDocumentAction(form: FormData): Promise<void> {
  const file = form.get('document');
  let ok = false;
  if (
    file instanceof File &&
    file.size > 0 &&
    file.size <= DOCUMENT_MAX_BYTES &&
    (DOCUMENT_TYPES as readonly string[]).includes(file.type)
  ) {
    try {
      const content = Buffer.from(await file.arrayBuffer()).toString('base64');
      await (await api()).uploadDocument(text(form, 'claimId'), file.type, content);
      ok = true;
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
    }
  }
  back(form, ok);
}
