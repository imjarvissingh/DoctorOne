import {
  ApiError,
  CodeSchema,
  DELEGATION_PURPOSES,
  DelegationRequestSchema,
  LEGAL_BASES,
  LoginSchema,
  SecondFactorSchema,
  SIGNUP_ROLES,
  SignupSchema,
  type Delegation,
  type History,
  type SecondFactorSetup,
} from '@doctorone/contracts';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Share } from 'react-native';
import { day } from '../components/SiteDetails';
import {
  Body,
  Button,
  Card,
  Check,
  Choice,
  Field,
  Heading,
  Muted,
  Notice,
  Screen,
  Title,
} from '../components/ui';
import { useApp } from '../lib/state';

export default function Account() {
  const { user, t } = useApp();
  return (
    <Screen>
      <Title>{t.navAccount}</Title>
      {!user ? (
        <SignedOut />
      ) : user.role === 'reviewer' ? (
        <Reviewer />
      ) : user.emailVerified ? (
        <SignedIn />
      ) : (
        <VerifyEmail />
      )}
    </Screen>
  );
}

function SignedOut() {
  const { api, t, signedIn } = useApp();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('patient');
  const [adult, setAdult] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    const failed = creating ? t.signUpFailed : t.signInFailed;
    try {
      const session = creating
        ? await api.signup(SignupSchema.parse({ email, password, role, adult }))
        : await api.login(LoginSchema.parse({ email, password }));
      setPassword('');
      if (!(await signedIn(session))) setError(t.actionFailed);
    } catch {
      setError(failed);
    }
  }

  return (
    <>
      <Muted>{t.accountIntro}</Muted>
      {error ? <Notice>{error}</Notice> : null}
      <Field
        label={t.email}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <Field
        label={t.password}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete={creating ? 'new-password' : 'current-password'}
      />
      {creating ? (
        <>
          <Muted>{t.passwordHint}</Muted>
          <Choice
            label={t.roleLabel}
            options={SIGNUP_ROLES.map((value) => ({ value, label: t.roles[value] }))}
            values={[role]}
            onChange={([value]) => setRole(value ?? 'patient')}
          />
          <Check label={t.adultConfirm} value={adult} onChange={setAdult} />
        </>
      ) : null}
      <Button label={creating ? t.signUp : t.signIn} onPress={() => void submit()} />
      <Button
        secondary
        label={creating ? t.signIn : t.signUp}
        onPress={() => setCreating(!creating)}
      />
    </>
  );
}

/** Shared by the sign-in steps: runs a call and says why it failed. */
function useCodeStep() {
  const { t } = useApp();
  const [message, setMessage] = useState<string | null>(null);
  const run = async (work: () => Promise<unknown>) => {
    setMessage(null);
    try {
      await work();
    } catch (error) {
      const limited = error instanceof ApiError && error.code === 'RATE_LIMITED';
      setMessage(limited ? t.codeWait : t.codeWrong);
    }
  };
  return { message, setMessage, run };
}

function CodeField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useApp();
  return (
    <Field
      label={t.codeLabel}
      value={value}
      onChangeText={onChange}
      keyboardType="number-pad"
      autoComplete="one-time-code"
      maxLength={6}
    />
  );
}

function VerifyEmail() {
  const { api, user, t, signOut, reload } = useApp();
  const { message, setMessage, run } = useCodeStep();
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState(false);

  if (!user) return null;
  return (
    <>
      <Body>{user.email}</Body>
      <Heading>{t.verifyTitle}</Heading>
      <Muted>{t.verifyIntro}</Muted>
      {message ? <Notice>{message}</Notice> : null}
      <CodeField value={code} onChange={setCode} />
      <Button
        label={t.verifyButton}
        onPress={() =>
          void run(async () => {
            await api.verifyEmail(CodeSchema.parse({ code }).code);
            await reload();
          })
        }
      />
      <Button
        secondary
        label={t.resendCode}
        onPress={() =>
          void run(async () => {
            await api.sendEmailCode();
            setMessage(t.codeSent);
          })
        }
      />
      <Button secondary label={t.signOut} onPress={() => void signOut()} />
      <ExportData />
      <Heading>{t.deleteAccount}</Heading>
      <Check label={t.deleteConfirm} value={confirm} onChange={setConfirm} />
      <Button
        secondary
        disabled={!confirm}
        label={t.deleteAccount}
        onPress={() => void api.deleteAccount().then(signOut, () => setMessage(t.actionFailed))}
      />
    </>
  );
}

function ExportData() {
  const { api, t } = useApp();
  const [error, setError] = useState(false);
  return (
    <>
      {error ? <Notice>{t.actionFailed}</Notice> : null}
      <Button
        secondary
        label={t.exportData}
        onPress={() =>
          void (async () => {
            setError(false);
            try {
              await Share.share({ message: JSON.stringify(await api.exportAccount(), null, 2) });
            } catch {
              setError(true);
            }
          })()
        }
      />
    </>
  );
}

/** A reviewer gets nothing but the second step until it is passed. */
function Reviewer() {
  const { api, user, t, signOut, reload } = useApp();
  const { message, setMessage, run } = useCodeStep();
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState('');
  const [setup, setSetup] = useState<SecondFactorSetup | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  if (!user) return null;
  if (recoveryCodes) {
    return (
      <>
        <Heading>{t.recoveryTitle}</Heading>
        <Body>{t.recoverySave}</Body>
        {recoveryCodes.map((value) => (
          <Body key={value}>{value}</Body>
        ))}
        <Button
          label={t.recoveryDone}
          onPress={() =>
            void run(async () => {
              await reload();
              setRecoveryCodes(null);
            })
          }
        />
      </>
    );
  }
  if (user.secondFactor === 'done') return <SignedIn />;
  const verify = (proof: { code: string } | { recoveryCode: string }) =>
    run(async () => {
      await api.verifySecondFactor(SecondFactorSchema.parse(proof));
      await reload();
    });
  return (
    <>
      <Body>
        {user.email} · {t.roles[user.role]}
      </Body>
      <Heading>{t.secondTitle}</Heading>
      {message ? <Notice>{message}</Notice> : null}
      {user.secondFactor === 'needed' ? (
        <>
          <Muted>{t.secondVerifyIntro}</Muted>
          <CodeField value={code} onChange={setCode} />
          <Button label={t.secondVerify} onPress={() => void verify({ code })} />
          <Muted>{t.recoveryIntro}</Muted>
          <Field
            label={t.recoveryLabel}
            value={recovery}
            onChangeText={setRecovery}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Button
            secondary
            label={t.recoveryUse}
            onPress={() => void verify({ recoveryCode: recovery })}
          />
        </>
      ) : setup ? (
        <>
          <Muted>{t.secondAddKey}</Muted>
          <Body>{setup.secret.match(/.{1,4}/g)?.join(' ')}</Body>
          <Button
            secondary
            label={t.secondOpenApp}
            onPress={() => void run(() => Linking.openURL(setup.uri))}
          />
          <CodeField value={code} onChange={setCode} />
          <Button
            label={t.secondConfirm}
            onPress={() =>
              void run(async () => {
                const result = await api.confirmSecondFactor(CodeSchema.parse({ code }).code);
                setRecoveryCodes(result.recoveryCodes);
              })
            }
          />
        </>
      ) : (
        <>
          <Muted>{t.secondSetUpIntro}</Muted>
          <Button
            label={t.secondSendCode}
            onPress={() =>
              void run(async () => {
                await api.sendSecondFactorEmailCode();
                setMessage(t.codeSent);
              })
            }
          />
          <CodeField value={code} onChange={setCode} />
          <Button
            secondary
            label={t.secondStartSetUp}
            onPress={() =>
              void run(async () => {
                setSetup(await api.setUpSecondFactor(CodeSchema.parse({ code }).code));
                setCode('');
              })
            }
          />
        </>
      )}
      <Button secondary label={t.signOut} onPress={() => void signOut()} />
    </>
  );
}

function SignedIn() {
  const { api, user, t, signOut } = useApp();
  const router = useRouter();
  const [history, setHistory] = useState<History | null>(null);
  const [delegations, setDelegations] = useState<Delegation[]>([]);
  const [email, setEmail] = useState('');
  const [purpose, setPurpose] = useState<string>('family_support');
  const [basis, setBasis] = useState<string>('consent');
  const [days, setDays] = useState('30');
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [h, d] = await Promise.all([api.history(), api.delegations()]);
    setHistory(h);
    setDelegations(d);
  }, [api]);
  const attempt = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      await load();
    } catch {
      setError(t.actionFailed);
    }
  };
  useEffect(() => {
    load().catch(() => setError(t.actionFailed));
  }, [load, t.actionFailed]);

  if (!user) return null;
  return (
    <>
      <Body>
        {user.email} · {t.roles[user.role]}
      </Body>
      {error ? <Notice>{error}</Notice> : null}
      {user.role === 'doctor' || user.role === 'hospital' ? (
        <Button label={t.listingTitle} onPress={() => router.push('/listing')} />
      ) : null}
      {user.role === 'reviewer' ? (
        <Button label={t.reviewTitle} onPress={() => router.push('/review')} />
      ) : null}
      <Button secondary label={t.signOut} onPress={() => void signOut()} />

      <Heading>{t.historyTitle}</Heading>
      <Body>{history?.consent ? t.historyOn : t.historyOff}</Body>
      {history?.items.length === 0 ? <Muted>{t.historyEmpty}</Muted> : null}
      <Button
        secondary
        label={history?.consent ? t.historyTurnOff : t.historyTurnOn}
        onPress={() => void attempt(() => api.setConsent(!history?.consent))}
      />

      <Heading>{t.delegationTitle}</Heading>
      <Muted>{t.delegationIntro}</Muted>
      {delegations.map((d) => (
        <Card key={d.id}>
          <Body>
            {d.direction === 'given' ? t.given : t.received} {d.otherEmail}
          </Body>
          <Muted>
            {t.purposes[d.purpose]} · {t.bases[d.legalBasis]} · {t.until} {day(d.expiresAt)}
            {d.revokedAt ? ` · ${t.revoked}` : ''}
          </Muted>
          {d.direction === 'given' && !d.revokedAt ? (
            <Button
              secondary
              label={t.revokeAccess}
              onPress={() => void attempt(() => api.revokeDelegation(d.id))}
            />
          ) : null}
        </Card>
      ))}
      <Field
        label={t.delegateEmail}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <Choice
        label={t.purposeLabel}
        options={DELEGATION_PURPOSES.map((value) => ({ value, label: t.purposes[value] }))}
        values={[purpose]}
        onChange={([value]) => setPurpose(value ?? 'family_support')}
      />
      <Choice
        label={t.basisLabel}
        options={LEGAL_BASES.map((value) => ({ value, label: t.bases[value] }))}
        values={[basis]}
        onChange={([value]) => setBasis(value ?? 'consent')}
      />
      <Field label={t.daysLabel} value={days} onChangeText={setDays} keyboardType="number-pad" />
      <Button
        label={t.grantAccess}
        onPress={() =>
          void attempt(() =>
            api.delegate(
              DelegationRequestSchema.parse({
                delegateEmail: email,
                purpose,
                legalBasis: basis,
                days: Number(days),
              }),
            ),
          )
        }
      />

      <Heading>{t.exportData}</Heading>
      <ExportData />
      <Heading>{t.deleteAccount}</Heading>
      <Check label={t.deleteConfirm} value={confirm} onChange={setConfirm} />
      <Button
        secondary
        disabled={!confirm}
        label={t.deleteAccount}
        onPress={() => void api.deleteAccount().then(signOut, () => setError(t.actionFailed))}
      />
    </>
  );
}
