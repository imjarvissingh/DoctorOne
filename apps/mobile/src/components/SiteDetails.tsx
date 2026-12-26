import type { Locale, Messages, Site } from '@doctorone/contracts';
import { Linking } from 'react-native';
import { Body, Button, Muted, Notice } from './ui';

export const day = (iso: string) => iso.slice(0, 10);

export function SiteDetails({ site, locale, t }: { site: Site; locale: Locale; t: Messages }) {
  return (
    <>
      {site.verification === 'unverified' ? (
        <Notice>
          {t.unverifiedNotice}
          {site.source
            ? ` ${t.sourceLabel}: ${site.source.name}, ${t.sourceAsOf} ${day(site.source.asOf)}.`
            : ''}
        </Notice>
      ) : null}
      <Body>
        {site.address[locale]}
        {site.government ? ` · ${t.government}` : ''}
      </Body>
      {site.specialties.length ? (
        <Body>{site.specialties.map((s) => s.name[locale]).join(', ')}</Body>
      ) : null}
      {site.treatments.length ? (
        <Body>
          {t.services}: {site.treatments.map((s) => s.name[locale]).join(', ')}
        </Body>
      ) : null}
      {site.phone ? (
        <Button
          secondary
          label={`${t.phone}: ${site.phone}`}
          onPress={() => void Linking.openURL(`tel:${site.phone?.replace(/[^+0-9]/g, '')}`)}
        />
      ) : null}
      {site.lastVerifiedAt ? (
        <Muted>
          {t.verifiedOn} {day(site.lastVerifiedAt)}
        </Muted>
      ) : null}
      <Muted>{t.availabilityUnknown}</Muted>
    </>
  );
}
