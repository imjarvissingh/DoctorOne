import type { ConditionSummary } from '@doctorone/contracts';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Body, Button, Notice, Screen, Title } from '../components/ui';
import { useApp } from '../lib/state';

export default function Health() {
  const { api, locale, t } = useApp();
  const router = useRouter();
  const [pages, setPages] = useState<ConditionSummary[]>([]);
  useEffect(() => {
    api.conditions(locale).then(setPages, () => setPages([]));
  }, [api, locale]);
  return (
    <Screen>
      <Title>{t.healthTitle}</Title>
      <Notice>{t.symptomsUnavailable}</Notice>
      {pages.length === 0 ? <Body>{t.healthUnavailable}</Body> : null}
      {pages.map((page) => (
        <Button
          key={page.slug}
          secondary
          label={page.title}
          onPress={() =>
            router.push({ pathname: '/condition/[slug]', params: { slug: page.slug } })
          }
        />
      ))}
    </Screen>
  );
}
