/** Time-based one-time codes (RFC 6238: HMAC-SHA1, six digits, 30 seconds). */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;

export function base32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export const newSecret = (): Buffer => randomBytes(20);

export function totp(secret: Buffer, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', secret).update(counter).digest();
  const offset = mac[mac.length - 1]! & 15;
  const number = (mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(number).padStart(6, '0');
}

export const stepAt = (now = Date.now()): number => Math.floor(now / 1000 / STEP_SECONDS);

/**
 * The step a code belongs to, allowing one step of clock drift either way, or null. Steps at or
 * before `lastStep` are refused, so a code works once.
 */
export function matchStep(
  secret: Buffer,
  code: string,
  lastStep: number,
  now = Date.now(),
): number | null {
  const current = stepAt(now);
  for (const step of [current - 1, current, current + 1]) {
    const expected = Buffer.from(totp(secret, step));
    const given = Buffer.from(code);
    if (step > lastStep && given.length === expected.length && timingSafeEqual(given, expected)) {
      return step;
    }
  }
  return null;
}

/** The address an authenticator app reads. */
export function otpauthUri(secret: Buffer, account: string): string {
  const label = encodeURIComponent(`DoctorOne:${account}`);
  return `otpauth://totp/${label}?secret=${base32(secret)}&issuer=DoctorOne`;
}
