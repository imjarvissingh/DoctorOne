import { api } from '../../lib/api';
import { pageLocale } from '../../lib/locale';
import { SearchForm } from './SearchForm';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale, t } = await pageLocale(params);
  const facets = await (await api()).facets().catch(() => null);
  return (
    <>
      <h1>{t.searchTitle}</h1>
      <p className="muted">{t.searchIntro}</p>
      {facets ? (
        <SearchForm
          locale={locale}
          facets={facets}
          offerUnverified={process.env.SHOW_UNVERIFIED_SOURCES === 'true'}
        />
      ) : (
        <p className="notice">{t.searchFailed}</p>
      )}
    </>
  );
}
