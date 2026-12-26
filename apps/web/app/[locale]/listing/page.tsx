import {
  DOCUMENT_TYPES,
  PROVIDER_TYPES,
  SPOKEN_LANGUAGES,
  type Facets,
  type ProviderProfile,
} from '@doctorone/contracts';
import { redirect } from 'next/navigation';
import { day } from '../../../components/Listing';
import { api, currentUser } from '../../../lib/api';
import { pageLocale } from '../../../lib/locale';
import { claimListingAction, submitListingAction, uploadDocumentAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ m?: string; edit?: string }>;
}) {
  const { locale, t } = await pageLocale(params);
  const { m, edit } = await searchParams;
  const user = await currentUser();
  if (!user?.emailVerified || (user.role !== 'doctor' && user.role !== 'hospital')) {
    redirect(`/${locale}/account`);
  }
  const client = await api();
  const [claims, facets] = await Promise.all([client.myClaims(), client.facets()]);
  const current = edit ? await client.provider(edit).catch(() => null) : null;
  const owned = [
    ...new Set(claims.filter((c) => c.status === 'approved').map((c) => c.providerId)),
  ];
  const hidden = <input type="hidden" name="locale" value={locale} />;
  return (
    <>
      <h1>{t.listingTitle}</h1>
      <p className="muted">{t.listingIntro}</p>
      {m === 'sent' ? <p role="status">{t.submitted}</p> : null}
      {m === 'failed' ? <p className="notice">{t.actionFailed}</p> : null}

      <h2>{t.myRequests}</h2>
      {claims.map((claim) => (
        <article className="card" key={claim.id}>
          <p>
            <strong>{t.kinds[claim.kind]}</strong> · {t.statuses[claim.status]} ·{' '}
            {day(claim.createdAt, locale)}
          </p>
          {claim.status === 'pending' ? (
            <form action={uploadDocumentAction} className="stack">
              {hidden}
              <input type="hidden" name="claimId" value={claim.id} />
              <label>
                {t.documentLabel} ({claim.documents.length})
                <input type="file" name="document" accept={DOCUMENT_TYPES.join(',')} required />
              </label>
              <button type="submit">{t.uploadDocument}</button>
            </form>
          ) : null}
        </article>
      ))}
      {owned.map((id) =>
        id ? (
          <p key={id}>
            <a href={`/${locale}/listing?edit=${id}`}>{t.editListing}</a> ({t.listingId}: {id})
          </p>
        ) : null,
      )}

      <h2>{current ? t.editListing : t.kinds.new_listing}</h2>
      <ListingForm locale={locale} t={t} facets={facets} current={current} />

      <h2>{t.claimExisting}</h2>
      <form action={claimListingAction} className="stack">
        {hidden}
        <label>
          {t.listingId}
          <input name="providerId" required />
        </label>
        <button type="submit">{t.submitForReview}</button>
      </form>
    </>
  );
}

function ListingForm({
  locale,
  t,
  facets,
  current,
}: {
  locale: 'en' | 'hi';
  t: Awaited<ReturnType<typeof pageLocale>>['t'];
  facets: Facets;
  current: ProviderProfile | null;
}) {
  const site = current?.sites[0];
  const input = (name: string, label: string, value = '', extra: Record<string, unknown> = {}) => (
    <label>
      {label}
      <input name={name} defaultValue={value} required {...extra} />
    </label>
  );
  const boxes = (name: string, list: { code: string; label: string }[], chosen: string[]) => (
    <>
      {list.map((item) => (
        <label className="check" key={item.code}>
          <input
            type="checkbox"
            name={name}
            value={item.code}
            defaultChecked={chosen.includes(item.code)}
          />
          {item.label}
        </label>
      ))}
    </>
  );
  return (
    <form action={submitListingAction} className="stack">
      <input type="hidden" name="locale" value={locale} />
      {current && site ? (
        <>
          <input type="hidden" name="providerId" value={current.providerId} />
          <input type="hidden" name="siteId" value={site.siteId} />
          <input type="hidden" name="siteNameEn" value={site.name.en} />
          <input type="hidden" name="siteNameHi" value={site.name.hi} />
        </>
      ) : null}
      <label>
        {t.typeLabel}
        <select name="type" defaultValue={current?.type}>
          {PROVIDER_TYPES.map((type) => (
            <option key={type} value={type}>
              {t.types[type]}
            </option>
          ))}
        </select>
      </label>
      {input('nameEn', t.providerNameEn, current?.name.en)}
      {input('nameHi', t.providerNameHi, current?.name.hi, { lang: 'hi' })}
      {input('addressEn', t.addressEn, site?.address.en)}
      {input('addressHi', t.addressHi, site?.address.hi, { lang: 'hi' })}
      {input('cityCode', t.cityCodeLabel, site?.city.code, { pattern: '[a-z][a-z0-9_\\-]+' })}
      {input('cityEn', t.cityEn, site?.city.name.en)}
      {input('cityHi', t.cityHi, site?.city.name.hi, { lang: 'hi' })}
      {input('lat', t.latitude, '', { type: 'number', step: 'any', min: 6, max: 38 })}
      {input('lng', t.longitude, '', { type: 'number', step: 'any', min: 68, max: 98 })}
      <label>
        {t.phone}
        <input name="phone" type="tel" defaultValue={site?.phone ?? ''} />
      </label>
      <label className="check">
        <input type="checkbox" name="government" defaultChecked={site?.government} />
        {t.government}
      </label>
      <fieldset>
        <legend>{t.languageLabel}</legend>
        {boxes(
          'languages',
          SPOKEN_LANGUAGES.map((code) => ({ code, label: t.spoken[code] })),
          current?.languages ?? [],
        )}
      </fieldset>
      <fieldset>
        <legend>{t.specialtyLabel}</legend>
        {boxes(
          'specialties',
          facets.specialties.map((s) => ({ code: s.code, label: s.name[locale] })),
          site?.specialties.map((s) => s.code) ?? [],
        )}
      </fieldset>
      <fieldset>
        <legend>{t.treatmentLabel}</legend>
        {boxes(
          'treatments',
          facets.treatments.map((s) => ({ code: s.code, label: s.name[locale] })),
          site?.treatments.map((s) => s.code) ?? [],
        )}
      </fieldset>
      <button type="submit">{t.submitForReview}</button>
    </form>
  );
}
