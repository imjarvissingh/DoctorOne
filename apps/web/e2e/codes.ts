// Stands in for the reviewer's inbox and authenticator app in website tests.
import { createHmac } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

interface Mail {
  to: string;
  text: string;
}

/** The code in the newest mail written for this address by the API's `sink` mail transport. */
export function mailedCode(dir: string, to: string): string {
  const mail = readdirSync(dir)
    .sort()
    .reverse()
    .map((file) => JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as Mail)
    .find((m) => m.to === to);
  const code = /code is (\d{6})/.exec(mail?.text ?? '')?.[1];
  if (!code) throw new Error(`No code was sent to ${to}.`);
  return code;
}

/** The current code for a base32 authenticator secret (RFC 6238). */
export function authenticatorCode(secret: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret.replace(/\s/g, '')]
    .map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0'))
    .join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const mac = createHmac('sha1', key).update(counter).digest();
  const number = (mac.readUInt32BE(mac[mac.length - 1]! & 15) & 0x7fffffff) % 1_000_000;
  return String(number).padStart(6, '0');
}
