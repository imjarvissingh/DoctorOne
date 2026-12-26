import {
  ApiError,
  PROVIDER_TYPES,
  ProviderSearchSchema,
  SPOKEN_LANGUAGES,
  type Facets,
  type SearchResult,
} from '@doctorone/contracts';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { SiteDetails } from '../components/SiteDetails';
import {
  Body,
  Button,
  Card,
  Check,
  Choice,
  Field,
  Heading,
  Muted,
  Notice,
  Screen,
  Title,
} from '../components/ui';
import { useApp } from '../lib/state';

type Filter = 'city' | 'specialty' | 'treatment' | 'facilityType' | 'language';

export default function Search() {
  const { api, locale, t } = useApp();
  const router = useRouter();
  const [facets, setFacets] = useState<Facets | null>(null);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Partial<Record<Filter, string>>>({});
  const [government, setGovernment] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const [items, setItems] = useState<SearchResult[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.facets().then(setFacets, () => setError(t.searchFailed));
  }, [api, t.searchFailed]);

  async function run(next?: string) {
    setBusy(true);
    setError(null);
    const input = ProviderSearchSchema.safeParse({
      ...filters,
      query: query.trim() || undefined,
      governmentOnly: government || undefined,
      includeUnverified: unverified || undefined,
      cursor: next,
    });
    try {
      if (!input.success) throw new Error('invalid');
      const response = await api.search(input.data);
      setItems(response.items);
      setCursor(response.nextCursor);
    } catch (failure) {
      setItems(null);
      const code = failure instanceof ApiError ? failure.code : null;
      setError(
        code === 'CURSOR_STALE'
          ? t.resultsChanged
          : code === 'RATE_LIMITED'
            ? t.tooManyRequests
            : t.searchFailed,
      );
    } finally {
      setBusy(false);
    }
  }

  const choice = (name: Filter, label: string, options: { value: string; label: string }[]) => (
    <Choice
      label={label}
      options={[{ value: '', label: t.any }, ...options]}
      values={[filters[name] ?? '']}
      onChange={([value]) => setFilters((f) => ({ ...f, [name]: value || undefined }))}
    />
  );
  const coded = (list: Facets['cities'] = []) =>
    list.map((c) => ({ value: c.code, label: c.name[locale] }));

  return (
    <Screen>
      <Title>{t.searchTitle}</Title>
      <Muted>{t.searchIntro}</Muted>
      <Field label={t.nameLabel} value={query} onChangeText={setQuery} maxLength={80} />
      {choice('city', t.cityLabel, coded(facets?.cities))}
      {choice('specialty', t.specialtyLabel, coded(facets?.specialties))}
      {choice('treatment', t.treatmentLabel, coded(facets?.treatments))}
      {choice(
        'facilityType',
        t.typeLabel,
        PROVIDER_TYPES.map((value) => ({ value, label: t.types[value] })),
      )}
      {choice(
        'language',
        t.languageLabel,
        SPOKEN_LANGUAGES.map((value) => ({ value, label: t.spoken[value] })),
      )}
      <Check label={t.governmentOnly} value={government} onChange={setGovernment} />
      <Check label={t.includeUnverified} value={unverified} onChange={setUnverified} />
      <Button label={busy ? t.searching : t.searchButton} disabled={busy} onPress={() => run()} />

      {error ? <Notice>{error}</Notice> : null}
      {items ? <Heading>{t.resultsHeading}</Heading> : null}
      {items?.some((i) => i.synthetic) ? <Notice>{t.syntheticNotice}</Notice> : null}
      {items?.length === 0 ? <Body>{t.noResults}</Body> : null}
      {items?.map((item) => (
        <Card key={item.site.siteId}>
          <Heading>{item.name[locale]}</Heading>
          <Muted>
            {t.types[item.type]} · {item.site.city.name[locale]}
          </Muted>
          <SiteDetails site={item.site} locale={locale} t={t} />
          <Button
            secondary
            label={t.viewProfile}
            onPress={() =>
              router.push({
                pathname: '/provider/[id]',
                params: {
                  id: item.providerId,
                  unverified: item.site.verification === 'unverified' ? '1' : '',
                },
              })
            }
          />
        </Card>
      ))}
      {cursor ? (
        <Button secondary label={t.nextPage} disabled={busy} onPress={() => run(cursor)} />
      ) : null}
      <Muted>{t.disclaimer}</Muted>
      <Button secondary label={t.navAbout} onPress={() => router.push('/about')} />
    </Screen>
  );
}
