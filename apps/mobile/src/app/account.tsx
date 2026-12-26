import {
  DELEGATION_PURPOSES,
  DelegationRequestSchema,
  LEGAL_BASES,
  LoginSchema,
  SIGNUP_ROLES,
  SignupSchema,
  type Delegation,
  type History,
} from '@doctorone/contracts';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Share } from 'react-native';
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
      {user ? <SignedIn /> : <SignedOut />}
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
      <Button
        secondary
        label={t.exportData}
        onPress={() =>
          void attempt(async () => {
            await Share.share({ message: JSON.stringify(await api.exportAccount(), null, 2) });
          })
        }
      />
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
