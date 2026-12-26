'use server';

import { ApiError } from '@doctorone/contracts';
import { redirect } from 'next/navigation';
import { api } from '../../../lib/api';
import { locale, text } from '../../../lib/form';

async function run(
  form: FormData,
  work: (client: Awaited<ReturnType<typeof api>>) => Promise<void>,
) {
  let ok = false;
  try {
    await work(await api());
    ok = true;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }
  redirect(`/${locale(form)}/review${ok ? '' : '?m=failed'}`);
}

export async function decideClaimAction(form: FormData): Promise<void> {
  await run(form, (c) => c.decideClaim(text(form, 'id'), text(form, 'approve') === 'true'));
}

export async function decideReportAction(form: FormData): Promise<void> {
  const status = text(form, 'status') === 'dismissed' ? 'dismissed' : 'reviewed';
  await run(form, (c) => c.decideReport(text(form, 'id'), status));
}

export async function removeListingAction(form: FormData): Promise<void> {
  await run(form, (c) => c.setSiteState(text(form, 'siteId'), 'revoked'));
}
