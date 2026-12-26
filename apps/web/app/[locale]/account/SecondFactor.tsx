'use client';

import { messages, type Locale, type SecondFactorState } from '@doctorone/contracts';
import { useActionState, type ReactNode } from 'react';
import { secondFactorAction, type SecondFactorFormState } from './actions';

const START: SecondFactorFormState = {};

/** The reviewer's second sign-in step. It works without JavaScript. */
export function SecondFactor({ locale, status }: { locale: Locale; status: SecondFactorState }) {
  const t = messages[locale];
  const [state, submit, pending] = useActionState(secondFactorAction, START);

  const form = (step: string, button: string, children?: ReactNode) => (
    <form action={submit} className="stack">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="step" value={step} />
      {children}
      <button type="submit" disabled={pending}>
        {button}
      </button>
    </form>
  );
  const codeField = (
    <label>
      {t.codeLabel}
      <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
    </label>
  );

  if (state.recoveryCodes) {
    return (
      <section>
        <h2>{t.recoveryTitle}</h2>
        <p>{t.recoverySave}</p>
        <ul>
          {state.recoveryCodes.map((code) => (
            <li key={code}>
              <code>{code}</code>
            </li>
          ))}
        </ul>
        <p>
          <a href={`/${locale}/account`}>{t.recoveryDone}</a>
        </p>
      </section>
    );
  }
  if (status === 'done' || status === 'not_required') return null;
  return (
    <section>
      <h2>{t.secondTitle}</h2>
      {state.error ? (
        <p className="notice" role="alert">
          {state.error === 'wait' ? t.codeWait : t.codeWrong}
        </p>
      ) : null}
      {state.sent ? <p role="status">{t.codeSent}</p> : null}
      {status === 'set_up' ? (
        state.setup ? (
          <>
            <p>{t.secondAddKey}</p>
            <p>
              <code>{state.setup.secret.match(/.{1,4}/g)?.join(' ')}</code>
            </p>
            <p>
              <a href={state.setup.uri}>{t.secondOpenApp}</a>
            </p>
            {form('confirm', t.secondConfirm, codeField)}
          </>
        ) : (
          <>
            <p>{t.secondSetUpIntro}</p>
            {form('send', t.secondSendCode)}
            {form('setup', t.secondStartSetUp, codeField)}
          </>
        )
      ) : (
        <>
          <p>{t.secondVerifyIntro}</p>
          {form('verify', t.secondVerify, codeField)}
          <details>
            <summary>{t.recoveryIntro}</summary>
            {form(
              'recovery',
              t.recoveryUse,
              <label>
                {t.recoveryLabel}
                <input
                  name="recoveryCode"
                  autoComplete="off"
                  autoCapitalize="characters"
                  required
                />
              </label>,
            )}
          </details>
        </>
      )}
    </section>
  );
}
