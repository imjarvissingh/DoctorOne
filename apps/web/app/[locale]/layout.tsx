import { isLocale, LOCALES, LOCALE_TAGS, messages } from '@doctorone/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Emergency } from '../../components/Emergency';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import '../globals.css';

export const metadata: Metadata = { title: 'DoctorOne' };
export const generateStaticParams = () => LOCALES.map((locale) => ({ locale }));

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  // An unknown address still gets this frame, so its "not found" page shows the 112 line.
  const requested = (await params).locale;
  const locale = isLocale(requested) ? requested : 'en';
  const t = messages[locale];
  return (
    <html lang={LOCALE_TAGS[locale]}>
      <body>
        <a className="skip" href="#content">
          {t.skipToContent}
        </a>
        <Emergency t={t} />
        <header>
          <Link className="brand" href={`/${locale}`}>
            {t.appName}
          </Link>
          <nav aria-label={t.appName}>
            <Link href={`/${locale}`}>{t.navSearch}</Link>
            <Link href={`/${locale}/health`}>{t.navHealth}</Link>
            <Link href={`/${locale}/account`} prefetch={false}>
              {t.navAccount}
            </Link>
            <LanguageSwitch locale={locale} label={t.languageSwitch} />
          </nav>
        </header>
        <main id="content">{children}</main>
        <footer>
          <p>{t.disclaimer}</p>
          <Link href={`/${locale}/about`}>{t.navAbout}</Link>
        </footer>
      </body>
    </html>
  );
}
