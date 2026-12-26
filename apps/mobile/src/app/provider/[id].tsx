import { REPORT_REASONS, type ProviderProfile, type ReportReason } from '@doctorone/contracts';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { SiteDetails } from '../../components/SiteDetails';
import {
  Body,
  Button,
  Card,
  Choice,
  Heading,
  Muted,
  Notice,
  Screen,
  Title,
} from '../../components/ui';
import { uuid } from '../../lib/uuid';
import { useApp } from '../../lib/state';

export default function Provider() {
  const { id, unverified } = useLocalSearchParams<{ id: string; unverified?: string }>();
  const { api, locale, t, user } = useApp();
  const [provider, setProvider] = useState<ProviderProfile | null | undefined>();
  const [reason, setReason] = useState<ReportReason>('wrong_address');
  const [status, setStatus] = useState<string | null>(null);
  // One key per site and reason, so pressing the button again does not file a second report.
  const reportKeys = useRef<Record<string, string>>({});

  useEffect(() => {
    api.provider(id, unverified === '1').then(setProvider, () => setProvider(null));
  }, [api, id, unverified]);

  if (provider === undefined) return <Screen>{null}</Screen>;
  if (provider === null) {
    return (
      <Screen>
        <Title>{t.notFound}</Title>
      </Screen>
    );
  }
  const report = (siteId: string) =>
    api.report({ siteId, reason }, (reportKeys.current[`${siteId}:${reason}`] ??= uuid())).then(
      () => setStatus(t.reportThanks),
      () => setStatus(t.reportFailed),
    );
  const claimable = user?.emailVerified && (user.role === 'doctor' || user.role === 'hospital');
  return (
    <Screen>
      <Title>{provider.name[locale]}</Title>
      <Muted>
        {t.types[provider.type]}
        {provider.languages.length
          ? ` · ${t.languages}: ${provider.languages.map((l) => t.spoken[l as 'en'] ?? l).join(', ')}`
          : ''}
      </Muted>
      {provider.synthetic ? <Notice>{t.syntheticNotice}</Notice> : null}
      {status ? <Notice>{status}</Notice> : null}
      {provider.sites.map((site) => (
        <Card key={site.siteId}>
          <Heading>{site.name[locale]}</Heading>
          <SiteDetails site={site} locale={locale} t={t} />
          <Body>{t.reportTitle}</Body>
          <Choice
            label={t.reportReason}
            options={REPORT_REASONS.map((value) => ({ value, label: t.reasons[value] }))}
            values={[reason]}
            onChange={([value]) => setReason(value as ReportReason)}
          />
          <Button secondary label={t.reportSubmit} onPress={() => void report(site.siteId)} />
        </Card>
      ))}
      {claimable ? (
        <Button
          label={t.claimExisting}
          onPress={() =>
            api.submitClaim({ kind: 'claim', providerId: provider.providerId }).then(
              () => setStatus(t.submitted),
              () => setStatus(t.actionFailed),
            )
          }
        />
      ) : null}
      <Muted>
        {t.listingId}: {provider.providerId}
      </Muted>
    </Screen>
  );
}
