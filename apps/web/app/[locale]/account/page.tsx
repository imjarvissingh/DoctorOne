import {
  DELEGATION_PURPOSES,
  LEGAL_BASES,
  PASSWORD_MIN,
  SIGNUP_ROLES,
  type Locale,
  type Me,
  type Messages,
} from '@doctorone/contracts';
import Link from 'next/link';
import { day } from '../../../components/Listing';
import { api, currentUser } from '../../../lib/api';
import { pageLocale } from '../../../lib/locale';
import {
  consentAction,
  delegateAction,
  deleteAccountAction,
  resendCodeAction,
  revokeAction,
  signInAction,
  signOutAction,
  signUpAction,
  verifyEmailAction,
} from './actions';
import { SecondFactor } from './SecondFactor';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ m?: string }>;
}) {
  const { locale, t } = await pageLocale(params);
  const { m } = await searchParams;
  const user = await currentUser();
  const message =
    m === 'signin'
      ? t.signInFailed
      : m === 'signup'
        ? t.signUpFailed
        : m === 'code'
          ? t.codeWrong
          : m === 'wait'
            ? t.codeWait
            : m === 'failed'
              ? t.actionFailed
              : null;
  return (
    <>
      <h1>{t.navAccount}</h1>
      {message ? (
        <p className="notice" role="alert">
          {message}
        </p>
      ) : null}
      {m === 'sent' ? <p role="status">{t.codeSent}</p> : null}
      {/* Always in this position for a reviewer, so recovery codes survive the re-render. */}
      {user?.role === 'reviewer' ? (
        <SecondFactor locale={locale} status={user.secondFactor} />
      ) : null}
      {!user ? (
        <SignedOut locale={locale} t={t} />
      ) : complete(user) ? (
        <SignedIn user={user} locale={locale} t={t} />
      ) : (
        <Pending user={user} locale={locale} t={t} />
      )}
    </>
  );
}

const complete = (user: Me) =>
  user.role === 'reviewer' ? user.secondFactor === 'done' : user.emailVerified;

/** A password alone: the email address still needs verifying, or the second step is waiting. */
function Pending({ user, locale, t }: { user: Me; locale: Locale; t: Messages }) {
  const hidden = <input type="hidden" name="locale" value={locale} />;
  return (
    <>
      <p>
        {user.email} · {t.roles[user.role]}
      </p>
      {user.role !== 'reviewer' ? (
        <>
          <h2>{t.verifyTitle}</h2>
          <p>{t.verifyIntro}</p>
          <form action={verifyEmailAction} className="stack">
            {hidden}
            <label>
              {t.codeLabel}
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
              />
            </label>
            <button type="submit">{t.verifyButton}</button>
          </form>
          <form action={resendCodeAction}>
            {hidden}
            <button type="submit" className="secondary">
              {t.resendCode}
            </button>
          </form>
        </>
      ) : null}
      <form action={signOutAction}>
        {hidden}
        <button type="submit" className="secondary">
          {t.signOut}
        </button>
      </form>
      {user.role !== 'reviewer' ? (
        <>
          <p>
            <a href={`/${locale}/account/export`} download="doctorone-data.json">
              {t.exportData}
            </a>
          </p>
          <DeleteAccount locale={locale} t={t} />
        </>
      ) : null}
    </>
  );
}

function DeleteAccount({ locale, t }: { locale: Locale; t: Messages }) {
  return (
    <>
      <h2>{t.deleteAccount}</h2>
      <form action={deleteAccountAction} className="stack">
        <input type="hidden" name="locale" value={locale} />
        <label className="check">
          <input type="checkbox" name="confirm" required />
          {t.deleteConfirm}
        </label>
        <button type="submit" className="secondary">
          {t.deleteAccount}
        </button>
      </form>
    </>
  );
}

function SignedOut({ locale, t }: { locale: Locale; t: Messages }) {
  return (
    <>
      <p className="muted">{t.accountIntro}</p>
      <h2>{t.signIn}</h2>
      <form action={signInAction} className="stack">
        <input type="hidden" name="locale" value={locale} />
        <label>
          {t.email}
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          {t.password}
          <input type="password" name="password" autoComplete="current-password" required />
        </label>
        <button type="submit">{t.signIn}</button>
      </form>
      <h2>{t.signUp}</h2>
      <form action={signUpAction} className="stack">
        <input type="hidden" name="locale" value={locale} />
        <label>
          {t.email}
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          {t.password}
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN}
            required
          />
          <span className="muted">{t.passwordHint}</span>
        </label>
        <label>
          {t.roleLabel}
          <select name="role">
            {SIGNUP_ROLES.map((role) => (
              <option key={role} value={role}>
                {t.roles[role]}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" name="adult" required />
          {t.adultConfirm}
        </label>
        <button type="submit">{t.signUp}</button>
      </form>
    </>
  );
}

async function SignedIn({ user, locale, t }: { user: Me; locale: Locale; t: Messages }) {
  const client = await api();
  const [history, delegations] = await Promise.all([client.history(), client.delegations()]);
  const hidden = <input type="hidden" name="locale" value={locale} />;
  return (
    <>
      <p>
        {user.email} · {t.roles[user.role]}
      </p>
      {user.role === 'doctor' || user.role === 'hospital' ? (
        <p>
          <Link href={`/${locale}/listing`}>{t.listingTitle}</Link>
        </p>
      ) : null}
      {user.role === 'reviewer' ? (
        <p>
          <Link href={`/${locale}/review`}>{t.reviewTitle}</Link>
        </p>
      ) : null}
      <form action={signOutAction}>
        {hidden}
        <button type="submit" className="secondary">
          {t.signOut}
        </button>
      </form>

      <h2>{t.historyTitle}</h2>
      <p>{history.consent ? t.historyOn : t.historyOff}</p>
      {history.items.length === 0 ? <p className="muted">{t.historyEmpty}</p> : null}
      <form action={consentAction}>
        {hidden}
        <input type="hidden" name="optIn" value={String(!history.consent)} />
        <button type="submit">{history.consent ? t.historyTurnOff : t.historyTurnOn}</button>
      </form>

      <h2>{t.delegationTitle}</h2>
      <p className="muted">{t.delegationIntro}</p>
      {delegations.map((d) => (
        <article className="card" key={d.id}>
          <p>
            {d.direction === 'given' ? t.given : t.received} <strong>{d.otherEmail}</strong>
          </p>
          <p className="muted">
            {t.purposes[d.purpose]} · {t.bases[d.legalBasis]} · {t.until} {day(d.expiresAt, locale)}
            {d.revokedAt ? ` · ${t.revoked}` : ''}
          </p>
          {d.direction === 'given' && !d.revokedAt ? (
            <form action={revokeAction}>
              {hidden}
              <input type="hidden" name="id" value={d.id} />
              <button type="submit" className="secondary">
                {t.revokeAccess}
              </button>
            </form>
          ) : null}
        </article>
      ))}
      <form action={delegateAction} className="stack">
        {hidden}
        <label>
          {t.delegateEmail}
          <input type="email" name="delegateEmail" required />
        </label>
        <label>
          {t.purposeLabel}
          <select name="purpose">
            {DELEGATION_PURPOSES.map((p) => (
              <option key={p} value={p}>
                {t.purposes[p]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.basisLabel}
          <select name="legalBasis">
            {LEGAL_BASES.map((b) => (
              <option key={b} value={b}>
                {t.bases[b]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.daysLabel}
          <input type="number" name="days" min={1} max={365} defaultValue={30} required />
        </label>
        <button type="submit">{t.grantAccess}</button>
      </form>

      <h2>{t.exportData}</h2>
      <p>
        <a href={`/${locale}/account/export`} download="doctorone-data.json">
          {t.exportData}
        </a>
      </p>
      <DeleteAccount locale={locale} t={t} />
    </>
  );
}
