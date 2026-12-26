import { randomBytes } from 'node:crypto';
import path from 'node:path';
import type { MailConfig } from './mail/mailer';

export interface Config {
  databaseUrl: string;
  port: number;
  /** Show made-up engineering data. Never allowed in production. */
  allowSynthetic: boolean;
  /** Let people opt in to seeing imported, unverified open-directory records. */
  showUnverifiedSources: boolean;
  trustProxyHops: number;
  rateLimit: boolean;
  mail: MailConfig;
  /** Encrypts authenticator secrets. */
  mfaKey: Buffer;
}

function mailConfig(env: NodeJS.ProcessEnv, production: boolean): MailConfig {
  const transport = env.MAIL_TRANSPORT ?? (production ? undefined : 'sink');
  if (transport === 'sink') {
    if (production) throw new Error('MAIL_TRANSPORT=sink cannot be used in production.');
    return { transport, dir: path.resolve(env.MAIL_SINK_DIR ?? '.mail') };
  }
  if (transport !== 'http') {
    throw new Error('Set MAIL_TRANSPORT=http, with MAIL_HTTP_URL, MAIL_HTTP_TOKEN and MAIL_FROM.');
  }
  const { MAIL_HTTP_URL: url, MAIL_HTTP_TOKEN: token, MAIL_FROM: from } = env;
  if (!url || !token || !from) {
    throw new Error('MAIL_TRANSPORT=http needs MAIL_HTTP_URL, MAIL_HTTP_TOKEN and MAIL_FROM.');
  }
  if (new URL(url).protocol !== 'https:') throw new Error('MAIL_HTTP_URL must use https.');
  return { transport, url, token, from };
}

/** Outside production a missing key means a new one each start, so enrolments do not survive. */
function mfaKey(env: NodeJS.ProcessEnv, production: boolean): Buffer {
  if (!env.MFA_ENCRYPTION_KEY) {
    if (production) throw new Error('Set MFA_ENCRYPTION_KEY: 32 random bytes in base64.');
    return randomBytes(32);
  }
  const key = Buffer.from(env.MFA_ENCRYPTION_KEY, 'base64');
  if (key.length !== 32) throw new Error('MFA_ENCRYPTION_KEY must be 32 bytes in base64.');
  return key;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('Set DATABASE_URL (the app_user connection).');
  const production = env.NODE_ENV === 'production';
  const allowSynthetic = env.ALLOW_SYNTHETIC === 'true';
  const rateLimit = env.RATE_LIMIT !== 'off';
  if (production && allowSynthetic) {
    throw new Error('ALLOW_SYNTHETIC cannot be used in production.');
  }
  if (production && !rateLimit) throw new Error('RATE_LIMIT cannot be off in production.');
  // Rate limits count per address. A wrong value puts every website visitor in one bucket, or
  // lets a caller choose their own address, so production has to state it.
  if (production && env.TRUST_PROXY_HOPS === undefined) {
    throw new Error('Set TRUST_PROXY_HOPS: the number of proxies in front of the API.');
  }
  const trustProxyHops = Number(env.TRUST_PROXY_HOPS ?? 0);
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a whole number, 0 or more.');
  }
  return {
    databaseUrl,
    port: Number(env.PORT ?? 3001),
    allowSynthetic,
    showUnverifiedSources: env.SHOW_UNVERIFIED_SOURCES === 'true',
    trustProxyHops,
    rateLimit,
    mail: mailConfig(env, production),
    mfaKey: mfaKey(env, production),
  };
}

export const CONFIG = Symbol('CONFIG');
