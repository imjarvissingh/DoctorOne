import { randomUUID } from 'node:crypto';
import { ApiError, REPORT_REASONS } from '@doctorone/contracts';
import Link from 'next/link';
import { SiteDetails } from '../../../../components/Listing';
import { api } from '../../../../lib/api';
import { pageLocale } from '../../../../lib/locale';
import { reportAction } from '../../actions';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ report?: string; unverified?: string }>;
}) {
  const { locale, t } = await pageLocale(params);
  const { id } = await params;
  const { report, unverified } = await searchParams;
  const provider = await (await api())
    .provider(id, unverified === '1')
    .catch((error: unknown) => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
      throw error;
    });
  const back = <Link href={`/${locale}`}>{t.back}</Link>;
  if (!provider) {
    return (
      <>
        <h1>{t.notFound}</h1>
        {back}
      </>
    );
  }
  return (
    <>
      {back}
      <h1>{provider.name[locale]}</h1>
      <p className="muted">
        {t.types[provider.type]}
        {provider.languages.length
          ? ` · ${t.languages}: ${provider.languages.map((l) => t.spoken[l as 'en'] ?? l).join(', ')}`
          : ''}
      </p>
      {provider.synthetic ? <p className="notice">{t.syntheticNotice}</p> : null}
      {report === 'sent' ? <p role="status">{t.reportThanks}</p> : null}
      {report === 'failed' ? <p className="notice">{t.reportFailed}</p> : null}
      {provider.sites.map((site) => (
        <section className="card" key={site.siteId}>
          <h2>{site.name[locale]}</h2>
          <SiteDetails site={site} locale={locale} t={t} />
          <details>
            <summary>{t.reportTitle}</summary>
            <form action={reportAction} className="stack">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="providerId" value={provider.providerId} />
              <input type="hidden" name="siteId" value={site.siteId} />
              <input type="hidden" name="key" value={randomUUID()} />
              <label>
                {t.reportReason}
                <select name="reason">
                  {REPORT_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {t.reasons[reason]}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit">{t.reportSubmit}</button>
            </form>
          </details>
        </section>
      ))}
      <p className="muted">
        {t.listingId}: {provider.providerId}
      </p>
    </>
  );
}
