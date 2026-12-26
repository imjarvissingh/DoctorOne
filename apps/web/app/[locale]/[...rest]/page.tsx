import { notFound } from 'next/navigation';

/** Sends unknown addresses to this language's "not found" page, inside the site's frame. */
export default function Missing(): never {
  notFound();
}
