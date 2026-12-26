import { ApiError } from '@doctorone/contracts';
import { day } from '../../../../components/Listing';
import { Missing } from '../../../../components/Missing';
import { api } from '../../../../lib/api';
import { pageLocale } from '../../../../lib/locale';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, t } = await pageLocale(params);
  const { slug } = await params;
  const page = await (await api()).condition(slug, locale).catch((error: unknown) => {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  });
  if (!page) return <Missing locale={locale} t={t} />;
  return (
    <article>
      <h1>{page.title}</h1>
      <p className="body">{page.body}</p>
      <p className="muted">
        {page.attribution}{' '}
        {page.sourceAsOf ? `${t.sourceAsOf} ${day(page.sourceAsOf, locale)}` : ''}
      </p>
      {page.sourceUrl ? (
        <a href={page.sourceUrl} rel="noreferrer">
          {t.sourceLabel}
        </a>
      ) : null}
      <p className="notice">{t.disclaimer}</p>
    </article>
  );
}
