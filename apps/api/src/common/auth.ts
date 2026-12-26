import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role, SecondFactorState } from '@doctorone/contracts';
import type { Request } from 'express';
import { Database, type Actor } from '../db/database';
import { ApiException } from './errors';

export interface SignedIn extends Actor {
  email: string;
  tokenHash: Buffer;
  emailVerified: boolean;
  secondFactorEnrolled: boolean;
}

export const hashToken = (token: string): Buffer => createHash('sha256').update(token).digest();
export const newToken = (): string => randomBytes(32).toString('base64url');

export function bearer(request: Request): string | undefined {
  const match = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(request.headers.authorization ?? '');
  return match?.[1];
}

const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, 32, COST, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await derive(password, salt)).toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, key] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const ROLES = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

const UNVERIFIED = 'allow-unverified';
const BEFORE_SECOND_FACTOR = 'allow-before-second-factor';
/** Open to an account whose email address is not verified yet. */
export const AllowUnverified = () => SetMetadata(UNVERIFIED, true);
/** Open to a reviewer who has given only the password. */
export const AllowBeforeSecondFactor = () => SetMetadata(BEFORE_SECOND_FACTOR, true);

export interface SessionRow {
  account_id: string;
  role: Role;
  email: string;
  family_id: string;
  usable: boolean;
  revoked: boolean;
  email_verified: boolean;
  second_factor_enrolled: boolean;
  second_factor_at: Date | null;
  second_factor_passed: boolean;
}

/** What a client still has to do before the account is fully signed in. */
export function secondFactorState(
  role: Role,
  enrolled: boolean,
  passed: boolean,
): SecondFactorState {
  if (role !== 'reviewer') return 'not_required';
  if (!enrolled) return 'set_up';
  return passed ? 'done' : 'needed';
}

/** Resolves the session in the database on every request, so revocation is immediate. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly db: Database,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { actor?: SignedIn }>();
    const token = bearer(request);
    if (!token) throw new ApiException('UNAUTHENTICATED');
    const tokenHash = hashToken(token);
    const row = await this.db.tx(async (db) => {
      const result = await db.query('select * from identity.resolve_session($1)', [tokenHash]);
      return result.rows[0] as SessionRow | undefined;
    });
    if (!row?.usable) throw new ApiException('UNAUTHENTICATED');
    const meta = <T>(key: string) =>
      this.reflector.getAllAndOverride<T | undefined>(key, [
        context.getHandler(),
        context.getClass(),
      ]);
    const roles = meta<Role[]>(ROLES);
    if (roles && !roles.includes(row.role)) throw new ApiException('FORBIDDEN');
    // Every guarded route asks for the full sign-in unless it says otherwise.
    if (row.role === 'reviewer') {
      if (!row.second_factor_passed && !meta(BEFORE_SECOND_FACTOR)) {
        throw new ApiException('SECOND_FACTOR_REQUIRED');
      }
    } else if (!row.email_verified && !meta(UNVERIFIED)) {
      throw new ApiException('EMAIL_UNVERIFIED');
    }
    request.actor = {
      accountId: row.account_id,
      role: row.role,
      email: row.email,
      tokenHash,
      emailVerified: row.email_verified,
      secondFactorEnrolled: row.second_factor_enrolled,
      secondFactor: row.second_factor_passed,
    };
    return true;
  }
}

export const CurrentActor = createParamDecorator(
  (_: unknown, context: ExecutionContext): SignedIn =>
    context.switchToHttp().getRequest<{ actor: SignedIn }>().actor,
);
