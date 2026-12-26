import { isLocale, messages, type Locale, type Messages } from '@doctorone/contracts';
import { redirect } from 'next/navigation';

export async function pageLocale(
  params: Promise<{ locale: string }>,
): Promise<{ locale: Locale; t: Messages }> {
  const { locale } = await params;
  // An unknown language goes to the English "not available" page.
  if (!isLocale(locale)) redirect('/en/not-found');
  return { locale, t: messages[locale] };
}
