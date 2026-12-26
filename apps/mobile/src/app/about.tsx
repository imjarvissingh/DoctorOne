import { Body, Screen, Title } from '../components/ui';
import { useApp } from '../lib/state';

export default function About() {
  const { t } = useApp();
  return (
    <Screen>
      <Title>{t.aboutTitle}</Title>
      <Body>{t.aboutVerified}</Body>
      <Body>{t.aboutOpenData}</Body>
      <Body>{t.aboutConditions}</Body>
      <Body>{t.disclaimer}</Body>
    </Screen>
  );
}
