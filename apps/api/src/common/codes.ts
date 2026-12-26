/** Emailed codes and recovery codes. Only their hashes are stored. */
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { base32 } from './totp';

const sha256 = (value: string): Buffer => createHash('sha256').update(value).digest();

export const newEmailCode = (): string => String(randomInt(1_000_000)).padStart(6, '0');

export const hashEmailCode = (accountId: string, purpose: string, code: string): Buffer =>
  sha256(`${accountId}:${purpose}:${code}`);

/** Ten single-use codes of 80 random bits, shown once, for a lost authenticator. */
export const newRecoveryCodes = (): string[] =>
  Array.from({ length: 10 }, () => base32(randomBytes(10)).match(/.{4}/g)!.join('-'));

export const hashRecoveryCode = (code: string): Buffer =>
  sha256(code.replace(/[\s-]/g, '').toUpperCase());
