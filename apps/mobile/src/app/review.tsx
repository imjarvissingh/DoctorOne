import type { Claim, ReportReason, ReviewReport } from '@doctorone/contracts';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useState } from 'react';
import { day } from '../components/SiteDetails';
import { Body, Button, Card, Heading, Muted, Notice, Screen, Title } from '../components/ui';
import { useApp } from '../lib/state';

interface Draft {
  slug: string;
  locale: string;
  title: string;
  body: string;
}

export default function Review() {
  const { api, t, user } = useApp();
  const [claims, setClaims] = useState<Claim[]>([]);
  const [reports, setReports] = useState<ReviewReport[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const allowed = user?.role === 'reviewer' && user.secondFactor === 'done';

  const load = useCallback(async () => {
    const [c, r, d] = await Promise.all([
      api.reviewClaims(),
      api.reviewReports(),
      api.reviewDrafts(),
    ]);
    setClaims(c);
    setReports(r);
    setDrafts(d);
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
    if (allowed) load().catch(() => setError(t.actionFailed));
  }, [allowed, load, t.actionFailed]);

  if (!allowed) return <Screen>{null}</Screen>;

  async function open(claimId: string, documentId: string) {
    const document = await api.downloadDocument(claimId, documentId);
    const file = new File(Paths.cache, `review.${document.mediaType.split('/')[1]}`);
    if (file.exists) file.delete();
    file.create();
    try {
      file.write(document.contentBase64, { encoding: 'base64' });
      await Sharing.shareAsync(file.uri, { mimeType: document.mediaType });
    } finally {
      file.delete();
    }
  }

  return (
    <Screen>
      <Title>{t.reviewTitle}</Title>
      {error ? <Notice>{error}</Notice> : null}
      <Heading>{t.reviewClaims}</Heading>
      {claims.length === 0 ? <Body>{t.nothingToReview}</Body> : null}
      {claims.map((claim) => (
        <Card key={claim.id}>
          <Body>
            {t.kinds[claim.kind]} · {day(claim.createdAt)}
          </Body>
          <Muted>
            {JSON.stringify({ providerId: claim.providerId, ...claim.details }, null, 2)}
          </Muted>
          {claim.documents.map((doc) => (
            <Button
              key={doc.id}
              secondary
              label={`${t.openDocument} (${doc.mediaType})`}
              onPress={() => void attempt(() => open(claim.id, doc.id))}
            />
          ))}
          <Button
            label={t.approve}
            onPress={() => void attempt(() => api.decideClaim(claim.id, true))}
          />
          <Button
            secondary
            label={t.reject}
            onPress={() => void attempt(() => api.decideClaim(claim.id, false))}
          />
        </Card>
      ))}
      <Heading>{t.reviewReports}</Heading>
      {reports.length === 0 ? <Body>{t.nothingToReview}</Body> : null}
      {reports.map((report) => (
        <Card key={report.id}>
          <Body>
            {report.siteName} · {t.reasons[report.reason as ReportReason]}
          </Body>
          <Button
            secondary
            label={t.markReviewed}
            onPress={() => void attempt(() => api.decideReport(report.id, 'reviewed'))}
          />
          <Button
            secondary
            label={t.dismiss}
            onPress={() => void attempt(() => api.decideReport(report.id, 'dismissed'))}
          />
          <Button
            label={t.removeListing}
            onPress={() => void attempt(() => api.setSiteState(report.siteId, 'revoked'))}
          />
        </Card>
      ))}
      <Heading>{t.draftPages}</Heading>
      {drafts.length === 0 ? <Body>{t.nothingToReview}</Body> : null}
      {drafts.map((draft) => (
        <Card key={`${draft.slug}-${draft.locale}`}>
          <Body>
            {draft.title} ({draft.locale})
          </Body>
          <Muted>{draft.body}</Muted>
        </Card>
      ))}
    </Screen>
  );
}
