import type { Locale, Messages, SearchResult } from '@doctorone/contracts';
import Link from 'next/link';

export const day = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));

export function SiteDetails({
  site,
  locale,
  t,
}: {
  site: SearchResult['site'];
  locale: Locale;
  t: Messages;
}) {
  return (
    <>
      {site.verification === 'unverified' ? (
        <p className="notice">
          {t.unverifiedNotice}
          {site.source
            ? ` ${t.sourceLabel}: ${site.source.name}, ${t.sourceAsOf} ${day(site.source.asOf, locale)}.`
            : ''}
        </p>
      ) : null}
      <p>
        {site.address[locale]}
        {site.government ? ` · ${t.government}` : ''}
      </p>
      {site.phone ? (
        <p>
          {t.phone}: <a href={`tel:${site.phone.replace(/[^+0-9]/g, '')}`}>{site.phone}</a>
        </p>
      ) : null}
      {site.specialties.length ? (
        <p>{site.specialties.map((s) => s.name[locale]).join(', ')}</p>
      ) : null}
      {site.treatments.length ? (
        <p>
          {t.services}: {site.treatments.map((s) => s.name[locale]).join(', ')}
        </p>
      ) : null}
      {site.lastVerifiedAt ? (
        <p className="muted">
          {t.verifiedOn} {day(site.lastVerifiedAt, locale)}
        </p>
      ) : null}
      <p className="muted">{t.availabilityUnknown}</p>
    </>
  );
}

export function ResultCard({
  item,
  locale,
  t,
}: {
  item: SearchResult;
  locale: Locale;
  t: Messages;
}) {
  const unverified = item.site.verification === 'unverified' ? '?unverified=1' : '';
  return (
    <article className="card">
      <h3>{item.name[locale]}</h3>
      <p className="muted">
        {t.types[item.type]} · {item.site.city.name[locale]}
      </p>
      <SiteDetails site={item.site} locale={locale} t={t} />
      <Link href={`/${locale}/providers/${item.providerId}${unverified}`} prefetch={false}>
        {t.viewProfile}
        <span className="sr-only">: {item.name[locale]}</span>
      </Link>
    </article>
  );
}
