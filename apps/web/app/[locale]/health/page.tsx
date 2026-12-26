import Link from 'next/link';
import { api } from '../../../lib/api';
import { pageLocale } from '../../../lib/locale';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale, t } = await pageLocale(params);
  const pages = await (await api()).conditions(locale).catch(() => []);
  return (
    <>
      <h1>{t.healthTitle}</h1>
      <p className="notice">{t.symptomsUnavailable}</p>
      {pages.length === 0 ? <p>{t.healthUnavailable}</p> : null}
      <ul>
        {pages.map((page) => (
          <li key={page.slug}>
            <Link href={`/${locale}/health/${page.slug}`} prefetch={false}>
              {page.title}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
