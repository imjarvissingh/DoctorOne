export interface Config {
  databaseUrl: string;
  port: number;
  /** Show made-up engineering data. Never allowed in production. */
  allowSynthetic: boolean;
  /** Let people opt in to seeing imported, unverified open-directory records. */
  showUnverifiedSources: boolean;
  trustProxyHops: number;
  rateLimit: boolean;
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
  };
}

export const CONFIG = Symbol('CONFIG');
