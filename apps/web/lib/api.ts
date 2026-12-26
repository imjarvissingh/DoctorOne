import 'server-only';
import { ApiError, createApiClient, type Me } from '@doctorone/contracts';
import { headers } from 'next/headers';
import { sessionToken } from './session';

/** The browser never talks to the API directly; the session token stays on the server. */
export async function api() {
  const forwarded = (await headers()).get('x-forwarded-for');
  return createApiClient({
    baseUrl: process.env.API_URL ?? 'http://127.0.0.1:3001',
    token: await sessionToken(),
    headers: forwarded ? { 'x-forwarded-for': forwarded } : {},
  });
}

export async function currentUser(): Promise<Me | null> {
  if (!(await sessionToken())) return null;
  try {
    return await (await api()).me();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
