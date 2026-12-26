import type { Condition } from '@doctorone/contracts';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Body, Muted, Notice, Screen, Title } from '../../components/ui';
import { useApp } from '../../lib/state';

export default function ConditionPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { api, locale, t } = useApp();
  const [page, setPage] = useState<Condition | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    api.condition(slug, locale).then(setPage, () => {
      setPage(null);
      setFailed(true);
    });
  }, [api, slug, locale]);
  return (
    <Screen>
      {failed ? <Body>{t.healthUnavailable}</Body> : null}
      {page ? (
        <>
          <Title>{page.title}</Title>
          <Body>{page.body}</Body>
          <Muted>{page.attribution}</Muted>
          <Notice>{t.disclaimer}</Notice>
        </>
      ) : null}
    </Screen>
  );
}
