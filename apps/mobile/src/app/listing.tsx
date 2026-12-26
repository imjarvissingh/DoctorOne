import {
  ClaimRequestSchema,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_TYPES,
  PROVIDER_TYPES,
  SPOKEN_LANGUAGES,
  type Claim,
  type Facets,
  type ProviderProfile,
} from '@doctorone/contracts';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useState } from 'react';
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

const TEXT_FIELDS = [
  ['nameEn', 'providerNameEn'],
  ['nameHi', 'providerNameHi'],
  ['addressEn', 'addressEn'],
  ['addressHi', 'addressHi'],
  ['cityCode', 'cityCodeLabel'],
  ['cityEn', 'cityEn'],
  ['cityHi', 'cityHi'],
  ['lat', 'latitude'],
  ['lng', 'longitude'],
  ['phone', 'phone'],
] as const;

export default function Listing() {
  const { api, locale, t, user } = useApp();
  const [claims, setClaims] = useState<Claim[]>([]);
  const [facets, setFacets] = useState<Facets | null>(null);
  const [type, setType] = useState('doctor');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [government, setGovernment] = useState(false);
  const [languages, setLanguages] = useState<string[]>([]);
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [treatments, setTreatments] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [editing, setEditing] = useState<ProviderProfile | null>(null);
  const allowed = user?.emailVerified && (user.role === 'doctor' || user.role === 'hospital');

  const load = useCallback(async () => {
    const [c, f] = await Promise.all([api.myClaims(), api.facets()]);
    setClaims(c);
    setFacets(f);
  }, [api]);
  useEffect(() => {
    if (allowed) load().catch(() => setStatus(t.actionFailed));
  }, [allowed, load, t.actionFailed]);

  if (!allowed) {
    return (
      <Screen>
        <Notice>{t.accountIntro}</Notice>
      </Screen>
    );
  }

  async function submit() {
    const value = (name: string) => (fields[name] ?? '').trim();
    const site = editing?.sites[0];
    const input = ClaimRequestSchema.safeParse({
      ...(editing && site
        ? { kind: 'edit', providerId: editing.providerId, siteId: site.siteId }
        : { kind: 'new_listing' }),
      provider: { type, nameEn: value('nameEn'), nameHi: value('nameHi'), languages },
      site: {
        nameEn: site?.name.en ?? value('nameEn'),
        nameHi: site?.name.hi ?? value('nameHi'),
        addressEn: value('addressEn'),
        addressHi: value('addressHi'),
        cityCode: value('cityCode'),
        cityEn: value('cityEn'),
        cityHi: value('cityHi'),
        lat: Number(value('lat')),
        lng: Number(value('lng')),
        government,
        phone: value('phone') || null,
      },
      specialties,
      treatments,
    });
    try {
      if (!input.success) throw new Error('invalid');
      await api.submitClaim(input.data);
      setStatus(t.submitted);
      await load();
    } catch {
      setStatus(t.actionFailed);
    }
  }

  async function upload(claimId: string) {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: [...DOCUMENT_TYPES],
        copyToCacheDirectory: true,
      });
      const asset = picked.assets?.[0];
      if (picked.canceled || !asset) return;
      const file = new File(asset.uri);
      try {
        if (!asset.mimeType || (asset.size ?? 0) > DOCUMENT_MAX_BYTES) throw new Error('invalid');
        await api.uploadDocument(claimId, asset.mimeType, await file.base64());
      } finally {
        // The private copy does not stay on the phone.
        file.delete();
      }
      await load();
    } catch {
      setStatus(t.actionFailed);
    }
  }

  /** Fills the form from the published listing. The map position has to be entered again. */
  async function startEdit(providerId: string) {
    try {
      const provider = await api.provider(providerId);
      const site = provider.sites[0];
      if (!site) return;
      setEditing(provider);
      setType(provider.type);
      setLanguages(provider.languages);
      setGovernment(site.government);
      setSpecialties(site.specialties.map((s) => s.code));
      setTreatments(site.treatments.map((s) => s.code));
      setFields({
        nameEn: provider.name.en,
        nameHi: provider.name.hi,
        addressEn: site.address.en,
        addressHi: site.address.hi,
        cityCode: site.city.code,
        cityEn: site.city.name.en,
        cityHi: site.city.name.hi,
        phone: site.phone ?? '',
      });
    } catch {
      setStatus(t.actionFailed);
    }
  }
  const owned = [
    ...new Set(
      claims.flatMap((c) => (c.status === 'approved' && c.providerId ? [c.providerId] : [])),
    ),
  ];

  const coded = (list: Facets['cities'] = []) =>
    list.map((c) => ({ value: c.code, label: c.name[locale] }));
  return (
    <Screen>
      <Title>{t.listingTitle}</Title>
      <Muted>{t.listingIntro}</Muted>
      {status ? <Notice>{status}</Notice> : null}
      <Heading>{t.myRequests}</Heading>
      {claims.map((claim) => (
        <Card key={claim.id}>
          <Body>
            {t.kinds[claim.kind]} · {t.statuses[claim.status]} · {day(claim.createdAt)}
          </Body>
          {claim.status === 'pending' ? (
            <Button
              secondary
              label={`${t.uploadDocument} (${claim.documents.length})`}
              onPress={() => void upload(claim.id)}
            />
          ) : null}
        </Card>
      ))}
      {owned.map((id) => (
        <Button key={id} secondary label={t.editListing} onPress={() => void startEdit(id)} />
      ))}
      <Heading>{editing ? t.editListing : t.kinds.new_listing}</Heading>
      <Choice
        label={t.typeLabel}
        options={PROVIDER_TYPES.map((value) => ({ value, label: t.types[value] }))}
        values={[type]}
        onChange={([value]) => setType(value ?? 'doctor')}
      />
      {TEXT_FIELDS.map(([name, label]) => (
        <Field
          key={name}
          label={t[label]}
          value={fields[name] ?? ''}
          onChangeText={(value) => setFields((f) => ({ ...f, [name]: value }))}
          autoCapitalize={name === 'cityCode' ? 'none' : 'sentences'}
          keyboardType={name === 'lat' || name === 'lng' ? 'decimal-pad' : 'default'}
        />
      ))}
      <Check label={t.government} value={government} onChange={setGovernment} />
      <Choice
        multiple
        label={t.languageLabel}
        options={SPOKEN_LANGUAGES.map((value) => ({ value, label: t.spoken[value] }))}
        values={languages}
        onChange={setLanguages}
      />
      <Choice
        multiple
        label={t.specialtyLabel}
        options={coded(facets?.specialties)}
        values={specialties}
        onChange={setSpecialties}
      />
      <Choice
        multiple
        label={t.treatmentLabel}
        options={coded(facets?.treatments)}
        values={treatments}
        onChange={setTreatments}
      />
      <Button label={t.submitForReview} onPress={() => void submit()} />
    </Screen>
  );
}
