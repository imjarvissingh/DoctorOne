import 'server-only';
import { cookies } from 'next/headers';
import type { Session } from '@doctorone/contracts';

const NAME = 'doctorone_session';

export async function sessionToken(): Promise<string | undefined> {
  return (await cookies()).get(NAME)?.value;
}

export async function saveSession(session: Session): Promise<void> {
  (await cookies()).set(NAME, session.token, {
    httpOnly: true,
    sameSite: 'lax',
    // Plain-HTTP local testing has to opt out explicitly.
    secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIES !== 'true',
    path: '/',
    expires: new Date(session.expiresAt),
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(NAME);
}
