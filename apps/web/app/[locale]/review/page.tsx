import type { ReportReason } from '@doctorone/contracts';
import { redirect } from 'next/navigation';
import { day } from '../../../components/Listing';
import { api, currentUser } from '../../../lib/api';
import { pageLocale } from '../../../lib/locale';
import { decideClaimAction, decideReportAction, removeListingAction } from './actions';

export const dynamic = 'force-dynamic';

function flatten(value: unknown, prefix = ''): [string, string][] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([k, v]) => flatten(v, prefix ? `${prefix}.${k}` : k));
  }
  return [[prefix, Array.isArray(value) ? value.join(', ') : String(value)]];
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ m?: string }>;
}) {
  const { locale, t } = await pageLocale(params);
  const { m } = await searchParams;
  const user = await currentUser();
  if (user?.role !== 'reviewer' || user.secondFactor !== 'done') redirect(`/${locale}/account`);
  const client = await api();
  const [claims, reports, drafts] = await Promise.all([
    client.reviewClaims(),
    client.reviewReports(),
    client.reviewDrafts(),
  ]);
  const hidden = <input type="hidden" name="locale" value={locale} />;
  return (
    <>
      <h1>{t.reviewTitle}</h1>
      {m === 'failed' ? <p className="notice">{t.actionFailed}</p> : null}

      <h2>{t.reviewClaims}</h2>
      {claims.length === 0 ? <p>{t.nothingToReview}</p> : null}
      {claims.map((claim) => (
        <article className="card" key={claim.id}>
          <h3>
            {t.kinds[claim.kind]} · {day(claim.createdAt, locale)}
          </h3>
          <dl>
            {flatten({ providerId: claim.providerId ?? '-', ...claim.details }).map(([k, v]) => (
              <div key={k}>
                <dt className="muted">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {claim.documents.map((doc) => (
            <form key={doc.id} method="post" action={`/${locale}/review/document`}>
              <input type="hidden" name="claimId" value={claim.id} />
              <input type="hidden" name="documentId" value={doc.id} />
              <button type="submit" className="secondary">
                {t.openDocument} ({doc.mediaType})
              </button>
            </form>
          ))}
          <div className="row">
            {[true, false].map((approve) => (
              <form action={decideClaimAction} key={String(approve)}>
                {hidden}
                <input type="hidden" name="id" value={claim.id} />
                <input type="hidden" name="approve" value={String(approve)} />
                <button type="submit" className={approve ? undefined : 'secondary'}>
                  {approve ? t.approve : t.reject}
                </button>
              </form>
            ))}
          </div>
        </article>
      ))}

      <h2>{t.reviewReports}</h2>
      {reports.length === 0 ? <p>{t.nothingToReview}</p> : null}
      {reports.map((report) => (
        <article className="card" key={report.id}>
          <p>
            <strong>{report.siteName}</strong> · {t.reasons[report.reason as ReportReason]} ·{' '}
            {day(report.createdAt, locale)}
          </p>
          <div className="row">
            {(['reviewed', 'dismissed'] as const).map((status) => (
              <form action={decideReportAction} key={status}>
                {hidden}
                <input type="hidden" name="id" value={report.id} />
                <input type="hidden" name="status" value={status} />
                <button type="submit" className="secondary">
                  {status === 'reviewed' ? t.markReviewed : t.dismiss}
                </button>
              </form>
            ))}
            <form action={removeListingAction}>
              {hidden}
              <input type="hidden" name="siteId" value={report.siteId} />
              <button type="submit">{t.removeListing}</button>
            </form>
          </div>
        </article>
      ))}

      <h2>{t.draftPages}</h2>
      {drafts.length === 0 ? <p>{t.nothingToReview}</p> : null}
      {drafts.map((draft) => (
        <details className="card" key={`${draft.slug}-${draft.locale}`}>
          <summary>
            {draft.title} ({draft.locale})
          </summary>
          <p className="body">{draft.body}</p>
          <p className="muted">{draft.attribution}</p>
        </details>
      ))}
    </>
  );
}
