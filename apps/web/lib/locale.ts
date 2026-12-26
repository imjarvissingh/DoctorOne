import { isLocale, messages, type Locale, type Messages } from '@doctorone/contracts';
import { notFound } from 'next/navigation';

export async function pageLocale(
  params: Promise<{ locale: string }>,
): Promise<{ locale: Locale; t: Messages }> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { locale, t: messages[locale] };
}
