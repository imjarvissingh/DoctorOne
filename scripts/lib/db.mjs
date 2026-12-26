import { createRequire } from 'node:module';

// pg is installed for the API workspace; resolve it from there.
const require = createRequire(new URL('../../apps/api/package.json', import.meta.url));
const { Client } = require('pg');

export function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name}. See the README.`);
  return value;
}

export async function connect(connectionString) {
  const client = new Client({ connectionString });
  await client.connect();
  return client;
}

/** Refuses to touch anything but a database on this machine. */
export function requireLocal(connectionString) {
  const { hostname } = new URL(connectionString);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
    throw new Error('This script only runs against a local database.');
  }
  return connectionString;
}
