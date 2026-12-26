import { pageLocale } from '../../../lib/locale';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { t } = await pageLocale(params);
  return (
    <>
      <h1>{t.aboutTitle}</h1>
      <p>{t.aboutVerified}</p>
      <p>{t.aboutOpenData}</p>
      <p>{t.aboutConditions}</p>
      <p>{t.disclaimer}</p>
    </>
  );
}
