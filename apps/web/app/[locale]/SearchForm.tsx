'use client';

import {
  messages,
  PROVIDER_TYPES,
  SPOKEN_LANGUAGES,
  type Facets,
  type Locale,
} from '@doctorone/contracts';
import { useActionState, useEffect, useState } from 'react';
import { ResultCard } from '../../components/Listing';
import { searchAction, type SearchState } from './actions';

const START: SearchState = { round: 0, values: {}, response: null, error: null };
const KEEP = 'doctorone:search-filters';

export function SearchForm({
  locale,
  facets,
  offerUnverified,
}: {
  locale: Locale;
  facets: Facets;
  offerUnverified: boolean;
}) {
  const t = messages[locale];
  const [state, submit, pending] = useActionState(searchAction, START);
  const [restored, setRestored] = useState<Record<string, string>>({});

  // Keeps the chosen filters when the language is switched. They stay in this tab only.
  useEffect(() => {
    try {
      setRestored(JSON.parse(sessionStorage.getItem(KEEP) ?? '{}') as Record<string, string>);
    } catch {
      setRestored({});
    }
  }, []);
  useEffect(() => {
    if (state.round > 0) sessionStorage.setItem(KEEP, JSON.stringify(state.values));
  }, [state]);

  const values = state.round > 0 ? state.values : restored;
  const select = (name: string, label: string, options: [string, string][]) => (
    <label>
      {label}
      <select name={name} defaultValue={values[name] ?? ''}>
        <option value="">{t.any}</option>
        {options.map(([value, shown]) => (
          <option key={value} value={value}>
            {shown}
          </option>
        ))}
      </select>
    </label>
  );
  const coded = (list: Facets['cities']) =>
    list.map((c): [string, string] => [c.code, c.name[locale]]);

  return (
    <>
      <form
        action={submit}
        className="stack"
        key={`${state.round}:${Object.keys(restored).length}`}
      >
        <input type="hidden" name="locale" value={locale} />
        <label>
          {t.nameLabel}
          <input name="query" defaultValue={values.query ?? ''} minLength={2} maxLength={80} />
        </label>
        {select('city', t.cityLabel, coded(facets.cities))}
        {select('specialty', t.specialtyLabel, coded(facets.specialties))}
        {select('treatment', t.treatmentLabel, coded(facets.treatments))}
        {select(
          'facilityType',
          t.typeLabel,
          PROVIDER_TYPES.map((type): [string, string] => [type, t.types[type]]),
        )}
        {select(
          'language',
          t.languageLabel,
          SPOKEN_LANGUAGES.map((code): [string, string] => [code, t.spoken[code]]),
        )}
        <label className="check">
          <input
            type="checkbox"
            name="governmentOnly"
            defaultChecked={values.governmentOnly === 'on'}
          />
          {t.governmentOnly}
        </label>
        {offerUnverified ? (
          <label className="check">
            <input
              type="checkbox"
              name="includeUnverified"
              defaultChecked={values.includeUnverified === 'on'}
            />
            {t.includeUnverified}
          </label>
        ) : null}
        <button type="submit" disabled={pending}>
          {pending ? t.searching : t.searchButton}
        </button>
        {state.response?.nextCursor ? (
          <button
            type="submit"
            className="secondary"
            name="cursor"
            value={state.response.nextCursor}
            disabled={pending}
          >
            {t.nextPage}
          </button>
        ) : null}
      </form>

      <section aria-live="polite" aria-busy={pending}>
        {state.error ? <p className="notice">{state.error}</p> : null}
        {state.response ? (
          <>
            <h2>{t.resultsHeading}</h2>
            <p className="muted">
              {t.resultCount}: {state.response.items.length}
            </p>
            {state.response.items.some((i) => i.synthetic) ? (
              <p className="notice">{t.syntheticNotice}</p>
            ) : null}
            {state.response.items.length === 0 ? <p>{t.noResults}</p> : null}
            {state.response.items.map((item) => (
              <ResultCard key={item.site.siteId} item={item} locale={locale} t={t} />
            ))}
          </>
        ) : null}
      </section>
    </>
  );
}
