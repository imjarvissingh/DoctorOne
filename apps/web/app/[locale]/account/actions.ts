'use server';

import {
  ApiError,
  CodeSchema,
  DelegationRequestSchema,
  LoginSchema,
  SecondFactorSchema,
  SignupSchema,
  type ErrorCode,
  type SecondFactorSetup,
  type Session,
} from '@doctorone/contracts';
import { redirect } from 'next/navigation';
import { api } from '../../../lib/api';
import { locale, text } from '../../../lib/form';
import { clearSession, saveSession } from '../../../lib/session';

/** Outcomes travel as fixed codes in the URL, never as anything the person typed. */
const back = (form: FormData, code?: string): never =>
  redirect(`/${locale(form)}/account${code ? `?m=${code}` : ''}`);

async function attempt(work: () => Promise<unknown>): Promise<boolean> {
  try {
    await work();
    return true;
  } catch (error) {
    if (error instanceof ApiError) return false;
    throw error;
  }
}

export async function signInAction(form: FormData): Promise<void> {
  const input = LoginSchema.safeParse({
    email: text(form, 'email'),
    password: String(form.get('password') ?? ''),
  });
  let session: Session | undefined;
  if (input.success) {
    await attempt(async () => {
      session = await (await api()).login(input.data);
    });
  }
  if (!session) back(form, 'signin');
  else await saveSession(session);
  back(form);
}

export async function signUpAction(form: FormData): Promise<void> {
  const input = SignupSchema.safeParse({
    email: text(form, 'email'),
    password: String(form.get('password') ?? ''),
    role: text(form, 'role'),
    adult: form.get('adult') === 'on',
  });
  let session: Session | undefined;
  if (input.success) {
    await attempt(async () => {
      session = await (await api()).signup(input.data);
    });
  }
  if (!session) back(form, 'signup');
  else await saveSession(session);
  back(form);
}

export async function verifyEmailAction(form: FormData): Promise<void> {
  const input = CodeSchema.safeParse({ code: text(form, 'code') });
  const ok =
    input.success && (await attempt(async () => (await api()).verifyEmail(input.data.code)));
  back(form, ok ? undefined : 'code');
}

export async function resendCodeAction(form: FormData): Promise<void> {
  const ok = await attempt(async () => (await api()).sendEmailCode());
  back(form, ok ? 'sent' : 'wait');
}

export interface SecondFactorFormState {
  error?: 'code' | 'wait';
  sent?: boolean;
  setup?: SecondFactorSetup;
  recoveryCodes?: string[];
}

const reason = (error: unknown): 'code' | 'wait' => {
  if (!(error instanceof ApiError)) throw error;
  const code: ErrorCode = error.code;
  return code === 'RATE_LIMITED' ? 'wait' : 'code';
};

/** One action for every part of the second step. Secrets stay in the response, never in a URL. */
export async function secondFactorAction(
  previous: SecondFactorFormState,
  form: FormData,
): Promise<SecondFactorFormState> {
  const step = text(form, 'step');
  const code = text(form, 'code');
  let verified = false;
  try {
    const client = await api();
    if (step === 'send') {
      await client.sendSecondFactorEmailCode();
      return { sent: true };
    }
    if (step === 'setup') return { setup: await client.setUpSecondFactor(code) };
    if (step === 'confirm') return await client.confirmSecondFactor(code);
    const proof = SecondFactorSchema.safeParse(
      step === 'recovery' ? { recoveryCode: text(form, 'recoveryCode') } : { code },
    );
    if (!proof.success) return { error: 'code' };
    await client.verifySecondFactor(proof.data);
    verified = true;
  } catch (error) {
    return { ...previous, error: reason(error) };
  }
  // Outside the try: a redirect is delivered as a thrown error.
  if (verified) back(form);
  return {};
}

export async function signOutAction(form: FormData): Promise<void> {
  await attempt(async () => (await api()).logout());
  await clearSession();
  back(form);
}

export async function consentAction(form: FormData): Promise<void> {
  const ok = await attempt(async () => (await api()).setConsent(text(form, 'optIn') === 'true'));
  back(form, ok ? undefined : 'failed');
}

export async function delegateAction(form: FormData): Promise<void> {
  const input = DelegationRequestSchema.safeParse({
    delegateEmail: text(form, 'delegateEmail'),
    purpose: text(form, 'purpose'),
    legalBasis: text(form, 'legalBasis'),
    days: Number(text(form, 'days')),
  });
  const ok = input.success && (await attempt(async () => (await api()).delegate(input.data)));
  back(form, ok ? undefined : 'failed');
}

export async function revokeAction(form: FormData): Promise<void> {
  const ok = await attempt(async () => (await api()).revokeDelegation(text(form, 'id')));
  back(form, ok ? undefined : 'failed');
}

export async function deleteAccountAction(form: FormData): Promise<void> {
  if (form.get('confirm') !== 'on') back(form, 'failed');
  const ok = await attempt(async () => (await api()).deleteAccount());
  if (ok) await clearSession();
  back(form, ok ? undefined : 'failed');
}
