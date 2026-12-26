import type { Locale, Messages } from '@doctorone/contracts';
import Link from 'next/link';

/**
 * Rendered as an ordinary page. Next draws its own `notFound()` in the browser only, which would
 * leave a visitor without JavaScript with a blank screen and no 112 line.
 */
export function Missing({ locale, t }: { locale: Locale; t: Messages }) {
  return (
    <>
      <h1>{t.pageMissing}</h1>
      <Link href={`/${locale}`}>{t.back}</Link>
    </>
  );
}
