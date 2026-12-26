import { Missing } from '../../../components/Missing';
import { pageLocale } from '../../../lib/locale';

export const metadata = { robots: { index: false } };

/** Every unknown address in a language ends here, inside the site's frame. */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <Missing {...await pageLocale(params)} />;
}
