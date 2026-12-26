'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function LanguageSwitch({ locale, label }: { locale: 'en' | 'hi'; label: string }) {
  const other = locale === 'en' ? 'hi' : 'en';
  const path = usePathname().replace(/^\/(en|hi)/, `/${other}`);
  return (
    <Link href={path} hrefLang={other} lang={other} prefetch={false}>
      {label}
    </Link>
  );
}
